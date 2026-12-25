import { HttpException } from '@nestjs/common';
import { ZodError } from 'zod';
import type { RetailerExport } from '@card/contracts';
import { Db, fail } from './db.js';
import { ownerExport } from './export.js';
import { access } from './session.js';
import { previewConfig, permits } from './preview-config.js';

// Stream the existing committed snapshot, preserving the exact JSON format.
// Chunk bytes rather than UTF-16 code units so surrogate pairs survive.
function* encodeExport({ datasets, ...header }: RetailerExport) {
  let block = JSON.stringify(header).slice(0, -1) + ',"datasets":{';
  let first = true;
  for (const [name, entries] of Object.entries(datasets)) {
    block += (first ? '' : ',') + JSON.stringify(name) + ':[';
    first = false;
    for (const [index, entry] of entries.entries()) {
      block += (index === 0 ? '' : ',') + JSON.stringify(entry);
      if (block.length >= 16384) {
        const bytes = Buffer.from(block);
        for (let offset = 0; offset < bytes.length; offset += 65536)
          yield bytes.subarray(offset, offset + 65536);
        block = '';
      }
    }
    block += ']';
  }
  yield Buffer.from(block + '}}');
}

async function input(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Invalid JSON.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 65536) {
      await reader.cancel();
      fail(413, 'Request too large.');
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    fail(400, 'Invalid JSON.');
  }
}

let database: Db | undefined;
export async function streamExport(request: Request) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/json; charset=utf-8',
  };
  try {
    const config = previewConfig(process.env);
    const read = (key: string) => request.headers.get(key) ?? undefined;
    if (request.method !== 'POST' || !permits(config.host, request.method, read))
      fail(403, 'Use this app to submit changes.');
    const body = await input(request);
    const session = access(true, read('cookie'), read('x-card-context'));
    // The same membership, transaction checks and export logic serve both entry points.
    const data = await ownerExport((database ??= new Db(config)), session, body);
    const iterator = encodeExport(data);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        const result = iterator.next();
        if (result.done) controller.close();
        else controller.enqueue(result.value);
      },
      cancel() {
        iterator.return();
      },
    });
    return new Response(stream, { status: 201, headers });
  } catch (error) {
    const status =
      error instanceof HttpException ? error.getStatus() : error instanceof ZodError ? 400 : 503;
    const message =
      error instanceof HttpException && status < 500
        ? error.message
        : status === 400
          ? 'Check the export request.'
          : 'Private preview unavailable.';
    return Response.json({ message }, { status, headers });
  }
}
