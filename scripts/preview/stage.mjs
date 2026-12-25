// Prepare a clean, unlinked source directory. The installer, SQL, test
// fixtures, operator machine state and local database must stay outside it.
import { copyFileSync, lstatSync, mkdirSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = fileURLToPath(new URL('../../', import.meta.url));
const files = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  '.vercelignore',
  'vercel.json',
  'apps/api/index.mjs',
  'apps/web/next.config.mjs',
  'apps/web/proxy.ts',
  'apps/web/public/till-worker.js',
  'scripts/preview/build.mjs',
  ...['apps/api', 'apps/web', 'packages/contracts'].flatMap((dir) => [
    dir + '/package.json',
    dir + '/tsconfig.json',
  ]),
];
const sources = ['apps/api/src', 'apps/web/app', 'apps/web/pages', 'packages/contracts/src'];

function safeFile(root, path) {
  const source = join(root, path);
  if (realpathSync(source) !== source || !lstatSync(source).isFile())
    throw Error('Expected a regular project file.');
}

export function stage(destination, root = project) {
  const original = realpathSync(root);
  const target = resolve(destination);
  const outside = resolve(realpathSync(dirname(target)), basename(target));
  if (outside !== target || target === original || target.startsWith(original + sep))
    throw Error('Choose a new directory outside the source tree.');
  const selected = [...files];
  for (const dir of sources) {
    if (realpathSync(join(original, dir)) !== join(original, dir))
      throw Error('Unexpected source directory.');
    for (const file of readdirSync(join(original, dir), { recursive: true, withFileTypes: true })) {
      if (file.isSymbolicLink()) throw Error('Unexpected link in source tree.');
      if (file.isDirectory()) {
        if (
          !/^[a-zA-Z0-9[\]._-]+$/.test(file.name) ||
          file.name.startsWith('.') ||
          ['node_modules', 'dist'].includes(file.name)
        )
          throw Error('Unexpected source directory.');
        continue;
      }
      if (
        !file.isFile() ||
        !/^[a-zA-Z0-9[\]._-]+\.(?:tsx?|cts|svg|css)$/.test(file.name) ||
        file.name.startsWith('.')
      )
        throw Error('Unexpected source file. Review preview contents.');
      selected.push(join(file.parentPath, file.name).slice(original.length + 1));
    }
  }
  for (const file of selected) safeFile(original, file);
  mkdirSync(target, { mode: 0o700 });
  for (const file of selected) {
    mkdirSync(join(target, dirname(file)), { recursive: true });
    copyFileSync(join(original, file), join(target, file));
  }
  return selected.sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) throw Error('Specify a new directory outside the checkout.');
  const staged = stage(process.argv[2]);
  console.log(`Prepared ${staged.length} source files. No linking or uploading performed.`);
}
