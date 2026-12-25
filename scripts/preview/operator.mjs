// Offline only. The operator reviews the generated SQL and runs it using
// a separate direct connection. The hosted build excludes this directory.
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, realpathSync, statSync } from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import {
  installationId,
  projectId,
  deploymentHost,
  previewRevision,
} from '../../apps/api/src/preview-config.ts';

const here = dirname(fileURLToPath(import.meta.url));
const read = (file) => readFileSync(join(here, file), 'utf8');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const localOnly = new Set([
  '001-samples.sql',
  '002-samples.sql',
  '003-z-samples.sql',
  '004-samples.sql',
  '008-z-preview.sql',
]);
const role = 'CREATE ROLE card_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;\n';
function validate(id, project) {
  if (!installationId.test(id) || !projectId.test(project))
    throw Error('Use a random installation UUID and the preview project ID.');
}

export function install(id, project, directory = resolve(here, '../../db')) {
  validate(id, project);
  const manifest = read('migrations.sha256')
    .trim()
    .split('\n')
    .map((line) => line.split('  db/'));
  const names = manifest.map(([, name]) => name);
  if (JSON.stringify(names) !== JSON.stringify(readdirSync(directory).sort()))
    throw Error('Review the migration inventory before generating SQL.');
  const schema = [];
  for (const [checksum, name] of manifest) {
    let sql = readFileSync(join(directory, name), 'utf8');
    if (digest(sql) !== checksum) throw Error('A reviewed migration checksum changed.');
    if (localOnly.has(name)) continue;
    if (name === '001-foundation.sql') {
      if (!sql.startsWith(role)) throw Error('Unexpected role setup.');
      sql = sql.slice(role.length);
    }
    schema.push('-- ' + name + '\n' + sql);
  }
  return [
    read('before.sql'),
    ...schema,
    read('after.sql'),
    `
INSERT INTO preview.installation(installation,project,revision) VALUES ('${id}','${project}','${previewRevision}');
SELECT set_config('card.retailer','${id}',true);
INSERT INTO retailers(name,timezone) VALUES ('Preview Cards','America/Chicago');
INSERT INTO locations(name) VALUES ('Main store');
INSERT INTO members(name,email,role) VALUES ('Preview Owner','owner@example.test','owner');
COMMIT;`,
  ].join('\n');
}

export function issueOwner(id, project, host) {
  validate(id, project);
  if (!deploymentHost.test(host)) throw Error('Use the generated deployment hostname.');
  const secret = randomBytes(32).toString('hex');
  const hash = digest('owner:' + host + ':' + secret);
  return {
    code: 'owner.' + id + '.' + secret,
    sql: `BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '5s';
DO $check$
BEGIN
  IF current_database() <> 'card_preview' OR current_user <> 'card_install'
    OR NOT EXISTS(SELECT FROM preview.installation
      WHERE installation='${id}' AND project='${project}' AND revision='${previewRevision}')
  THEN RAISE EXCEPTION 'Wrong preview installation';
  END IF;
END;
$check$;
SELECT pg_advisory_xact_lock(hashtextextended('${id}',0));
SELECT set_config('card.retailer','${id}',true);
INSERT INTO preview.owner_entry(member_id,digest,valid_until)
  VALUES ((SELECT id FROM members WHERE role='owner' AND status='active'),
          '${hash}',clock_timestamp()+interval '15 minutes')
  ON CONFLICT(retailer_id) DO UPDATE SET member_id=excluded.member_id,
    digest=excluded.digest, valid_until=excluded.valid_until;
INSERT INTO activity(member_id,action,subject)
  SELECT member_id,'Issued preview access','Preview owner' FROM preview.owner_entry;
COMMIT;`,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, id, project, host, file] = process.argv.slice(2);
  if (command === 'install' && process.argv.length === 5) console.log(install(id, project));
  else if (command === 'owner' && process.argv.length === 7) {
    const folder = realpathSync(dirname(file));
    const stat = statSync(folder);
    const root = resolve(here, '../..');
    if (
      folder === root ||
      folder.startsWith(root + sep) ||
      stat.uid !== process.getuid() ||
      (stat.mode & 0o077) !== 0
    )
      throw Error('Use a private, owner-only directory outside the project.');
    const entry = issueOwner(id, project, host);
    writeFileSync(file, entry.code + '\n', { mode: 0o600, flag: 'wx' });
    console.log(entry.sql);
  } else
    throw Error('Use install <uuid> <project> or owner <uuid> <project> <hostname> <private-file>.');
}
