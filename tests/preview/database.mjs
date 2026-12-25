import pg from 'pg';
import { startDatabase } from '../../scripts/db.mjs';

export async function database() {
  const instance = await startDatabase({ ephemeral: true });
  const clients = new Set();
  async function connect(user, name = 'card_preview') {
    const client = new pg.Client({
      host: instance.socket,
      user,
      database: name,
      port: 5432,
      ssl: false,
    });
    clients.add(client);
    await client.connect();
    return client;
  }
  async function stop() {
    try {
      await Promise.all([...clients].map((client) => client.end()));
    } finally {
      instance.stop();
    }
  }
  try {
    // card_app exists in the throwaway cluster from the loopback boot check.
    const admin = await connect('postgres', 'postgres');
    await admin.query(`CREATE ROLE card_install LOGIN NOINHERIT;
      CREATE ROLE card_identity NOLOGIN NOINHERIT;
      CREATE ROLE card_routing NOLOGIN NOINHERIT;
      GRANT card_identity, card_routing TO card_install WITH INHERIT FALSE, SET TRUE;`);
    await admin.query('CREATE DATABASE card_preview OWNER card_install');
    const installer = await connect('card_install');
    return { socket: instance.socket, admin, installer, connect, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
