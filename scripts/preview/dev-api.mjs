// Start both services against a disposable, private PostgreSQL fixture.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { startDatabase } from '../db.mjs';
if (process.env.VERCEL || process.env.CARD_PREVIEW_DATABASE_URL)
  throw Error('Run locally without hosted settings.');
const authority = '127.0.0.1:34891';
const db = await startDatabase();
try {
  const child = spawn('vercel', ['dev', '--local', '--listen', authority], {
    stdio: 'inherit',
    env: {
      ...process.env,
      CARD_LOCAL: 'synthetic',
      CARD_SOCKET: db.socket,
      CARD_DEV_AUTHORITY: authority,
    },
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => child.kill(signal));
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  db.stop();
}
