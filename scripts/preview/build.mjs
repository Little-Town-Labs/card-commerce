import { readFileSync, realpathSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { previewConfig } from '../../apps/api/src/preview-config.ts';

if (process.versions.node.split('.')[0] !== '24') throw Error('Build this preview with Node 24.');
previewConfig(process.env);

if (process.argv[2] === 'trace') {
  for (const file of [
    'apps/web/.next/server/pages/api/[...path].js.nft.json',
    'apps/web/.next/server/app/api/reports/export/route.js.nft.json',
  ]) {
    const traced = JSON.parse(readFileSync(file, 'utf8')).files.map((path) =>
      realpathSync(resolve(dirname(file), path)),
    );
    for (const required of [
      'apps/api/dist/handler.cjs',
      'apps/api/dist/hosted.js',
      'apps/api/dist/application.js',
      'apps/api/dist/preview-export.js',
      'packages/contracts/dist/index.js',
    ]) {
      if (!traced.includes(resolve(required)))
        throw Error('Missing traced workspace dependency: ' + required);
    }
    for (const dependency of [
      '@nestjs/platform-express',
      '@nestjs/core',
      'express',
      'pg',
      'drizzle-orm',
      'reflect-metadata',
    ]) {
      if (!traced.some((path) => path.includes('/node_modules/' + dependency + '/')))
        throw Error('Missing traced package: ' + dependency);
    }
    if (
      traced.some((path) =>
        /\/(?:\.local|\.vercel|\.git|tests|scripts\/preview)\/|\/\.env(?:\.|$)|\.sql$/.test(
          '/' + relative(process.cwd(), path),
        ),
      )
    )
      throw Error('Unexpected local state in API trace.');
  }
  console.log('Preview runtime traces checked.');
}
