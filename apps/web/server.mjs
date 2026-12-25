import { createServer } from 'node:http';
import next from 'next';
import { createApi } from '../api/dist/application.js';

const dev = process.argv[2] === 'dev';
const port = Number(process.env.CARD_PORT);
const api = await createApi();
const web = next({ dev, webpack: true, hostname: '127.0.0.1', port });
await web.prepare();
const ui = web.getRequestHandler();
const handler = api.getHttpAdapter().getInstance();
const server = createServer((req, res) => {
  if (!['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host)) {
    res.writeHead(403);
    res.end();
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.url.startsWith('/api/')) return handler(req, res);
  return ui(req, res);
});
server.listen(port, '127.0.0.1', () =>
  console.log('Card Commerce · synthetic demo · http://127.0.0.1:' + port),
);
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  server.close();
  server.closeAllConnections();
  await api.close();
  await web.close();
  process.exit(0);
}
process.on('SIGTERM', close);
process.on('SIGINT', close);
