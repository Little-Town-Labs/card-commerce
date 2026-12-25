import pg from 'pg';
import { after } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import type { Profile, Workspace } from '@card/contracts';

export async function fixture() {
  const path = '../apps/api/dist/application.js';
  const { createApi } = await import(path);
  const server = await createApi();
  await server.listen(0, '127.0.0.1');
  const url = (await server.getUrl()) + '/api';
  after(async () => server.close());
  return {
    url,
    client: () => new Client(url),
    async store() {
      const owner = new Client(url);
      await owner.login();
      await owner.post('/retailers', {
        name: 'Test ' + randomUUID(),
        timezone: 'America/Chicago',
        location: 'Main store',
      });
      return { owner, locationId: (await owner.workspace()).locationId };
    },
  };
}

export class Client {
  cookie = '';
  url: string;
  constructor(url: string) {
    this.url = url;
  }
  async request(
    method: string,
    path: string,
    body?: unknown,
    status?: number,
    key: string = randomUUID(),
  ) {
    const response = await fetch(this.url + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-card-action': '1',
        'idempotency-key': key,
        cookie: this.cookie,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const cookie = response.headers.get('set-cookie');
    if (cookie) this.cookie = cookie.split(';')[0]!;
    const json = await response.json();
    if (status !== undefined)
      assert.equal(response.status, status, method + ' ' + path + ' ' + JSON.stringify(json.message));
    else
      assert.ok(
        response.ok,
        method + ' ' + path + ' ' + response.status + ' ' + JSON.stringify(json.message),
      );
    return json;
  }
  async login(profile: Profile = 'owner') {
    return this.post('/demo/session', { profile });
  }
  async post(path: string, body: unknown, status?: number, key?: string) {
    return this.request('POST', path, body, status, key);
  }
  async patch(path: string, body: unknown, status?: number) {
    return this.request('PATCH', path, body, status);
  }
  async get(path: string, status?: number) {
    return this.request('GET', path, undefined, status);
  }
  async workspace(locationId?: string): Promise<Workspace> {
    return this.get('/workspace' + (locationId ? '?locationId=' + locationId : ''));
  }
}

export async function stockItem(
  client: Client,
  locationId: string,
  code: string,
  units = 0,
  priceCents = 499,
  kind = 'pack',
) {
  const { id } = await client.post('/products', {
    name: 'Sample ' + code,
    variant: 'Standard',
    collection: 'Test',
    kind,
    art: 'Violet',
    code,
    barcode: null,
    priceCents,
  });
  if (units) await client.post('/stock', { action: 'receive', locationId, skuId: id, quantity: units });
  return id as string;
}
export async function race(client: Client, attempts: [string, unknown][], key?: string) {
  return Promise.all(
    attempts.map(async ([path, body]) => {
      const r = await fetch(client.url + path, {
        method: 'POST',
        headers: {
          cookie: client.cookie,
          'content-type': 'application/json',
          'x-card-action': '1',
          'idempotency-key': key ?? randomUUID(),
        },
        body: JSON.stringify(body),
      });
      return { status: r.status, data: await r.json() };
    }),
  );
}

export async function fixtureEdit(query: string, params: string[]) {
  const client = new pg.Client({
    host: process.env.CARD_SOCKET!,
    port: 5432,
    database: 'postgres',
    user: 'postgres',
    ssl: false,
  });
  await client.connect();
  try {
    await client.query(query, params);
  } finally {
    await client.end();
  }
}
