import { createHash, X509Certificate } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { createSecureContext, TLSSocket } from 'node:tls';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

export const baseEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  CI: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  DO_NOT_TRACK: '1',
};

async function listen(server, path) {
  const clients = new Set();
  server.on('connection', (client) => {
    clients.add(client);
    client.on('error', () => client.destroy());
    client.once('close', () => clients.delete(client));
  });
  if (path) server.listen(path);
  else server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    port: server.address().port,
    close: async () => {
      for (const client of clients) client.destroy();
      await new Promise((done) => server.close(done));
    },
  };
}

function certificate(dir) {
  const cert = join(dir, 'test.crt'),
    key = join(dir, 'test.key');
  const host = 'ep-fictional-000000-pooler.us-east-2.aws.neon.tech';
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-keyout',
      key,
      '-out',
      cert,
      '-subj',
      '/CN=' + host,
      '-addext',
      'subjectAltName=DNS:' + host + ',IP:127.0.0.1',
    ],
    { stdio: 'ignore' },
  );
  return { key: readFileSync(key), cert: readFileSync(cert) };
}

// The browser sees HTTPS on loopback and a simulated platform cookie gate.
// The application receives the deployment Host and exact HTTPS Origin.
export async function harness(dir, socket, fixture, root, packagedRoute) {
  const credentials = certificate(dir);
  const secureContext = createSecureContext(credentials);
  const relay = join(dir, 'relay');
  const connections = { active: 0, high: 0 };
  const database = await listen(
    net.createServer((raw) => {
      raw.once('data', (hello) => {
        if (hello.toString('hex') !== '0000000804d2162f') return raw.destroy();
        raw.write('S');
        const client = new TLSSocket(raw, { isServer: true, secureContext });
        client.on('error', () => client.destroy());
        client.once('secure', () => {
          const db = net.connect(join(socket, '.s.PGSQL.5432'));
          connections.high = Math.max(++connections.active, connections.high);
          db.once('close', () => {
            connections.active--;
            client.destroy();
          });
          db.on('error', () => client.destroy());
          client.once('close', () => db.destroy());
          client.pipe(db).pipe(client);
        });
      });
    }),
    relay,
  );

  let child, backend, address;
  const gate = { redirect: false, denied: 0, status: 0, tickets: 0, followed: 0 };
  const browser = await listen(
    https.createServer(credentials, (req, res) => {
      if (req.headers.host !== new URL(address).host) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (
        !req.headers.cookie?.includes('preview-test=allowed') ||
        (gate.redirect && req.url === '/till')
      ) {
        gate.denied++;
        if (req.url.endsWith('/status')) gate.status++;
        if (req.url.endsWith('/tickets')) gate.tickets++;
        if (req.url === '/test-login') gate.followed++;
        res.writeHead(302, { location: '/test-login' });
        res.end();
        return;
      }
      const headers = { ...req.headers, host: fixture.VERCEL_URL };
      if (headers.origin === address) headers.origin = 'https://' + fixture.VERCEL_URL;
      const upstream = http.request(
        { host: '127.0.0.1', port: backend, method: req.method, path: req.url, headers },
        (incoming) => {
          res.writeHead(incoming.statusCode, incoming.headers);
          incoming.pipe(res);
          res.on('close', () => incoming.destroy());
        },
      );
      upstream.on('error', () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
      req.pipe(upstream);
    }),
  );
  address = 'https://127.0.0.1:' + browser.port;

  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit');
      child.kill('SIGTERM');
      const guard = setTimeout(() => child.kill('SIGKILL'), 5000);
      try {
        await closed;
      } finally {
        clearTimeout(guard);
      }
    }
    child = undefined;
  }

  async function start(changes = {}, trust = true) {
    await stop();
    const temp = await listen(net.createServer());
    backend = temp.port;
    await temp.close();
    const cwd = resolve(root, 'apps/web');
    const preload = fileURLToPath(new URL('./redirect.mjs', import.meta.url));
    child = spawn(
      process.execPath,
      [
        '--import',
        preload,
        ...(packagedRoute
          ? [fileURLToPath(new URL('./launcher.cjs', import.meta.url)), packagedRoute]
          : ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p']),
        String(backend),
      ],
      {
        cwd,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: {
          ...baseEnv,
          ...fixture,
          ...changes,
          CARD_REHEARSAL: 'standalone',
          TEST_PREVIEW_SOCKET: relay,
          ...(trust ? { NODE_EXTRA_CA_CERTS: join(dir, 'test.crt') } : {}),
        },
      },
    );
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null || child.signalCode !== null) throw Error('Next server exited.');
      try {
        const r = await fetch('http://127.0.0.1:' + backend + '/', { redirect: 'error' });
        await r.body?.cancel();
        if (r.ok) return;
      } catch {
        /* wait for loopback bind */
      }
      await wait(100);
    }
    throw Error('Framework server readiness timed out.');
  }

  function call(path, options = {}) {
    const {
      body,
      cookie,
      headers,
      method = body === undefined ? 'GET' : 'POST',
      host = fixture.VERCEL_URL,
      origin = 'https://' + host,
    } = options;
    const payload = typeof body === 'string' ? body : JSON.stringify(body);
    return new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: backend,
          path: path.startsWith('/') ? path : '/api/' + path,
          method,
          headers: {
            host,
            'x-forwarded-proto': 'https',
            ...(cookie ? { cookie } : {}),
            ...(body === undefined
              ? {}
              : {
                  'content-type': 'application/json',
                  'x-card-action': '1',
                  'idempotency-key': crypto.randomUUID(),
                  ...(origin ? { origin } : {}),
                }),
            ...headers,
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (b) => chunks.push(b));
          res.on('error', reject);
          res.on('end', () => {
            const bytes = Buffer.concat(chunks);
            const setCookie = res.headers['set-cookie']?.[0];
            let data;
            try {
              data = JSON.parse(bytes);
            } catch {
              data = null;
            }
            resolve({
              status: res.statusCode,
              data,
              headers: res.headers,
              cookie: setCookie?.split(';')[0],
              bytes: bytes.length,
              chunks: chunks.length,
            });
          });
        },
      );
      req.on('error', reject);
      req.setTimeout(20000, () => req.destroy(Error('Preview request timed out')));
      req.end(payload);
    });
  }

  async function close() {
    await stop();
    await browser.close();
    await database.close();
  }

  const spki = createHash('sha256')
    .update(new X509Certificate(credentials.cert).publicKey.export({ type: 'spki', format: 'der' }))
    .digest('base64');
  return { start, close, call, connections, address, gate, spki };
}
