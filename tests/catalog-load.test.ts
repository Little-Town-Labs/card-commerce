import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, fixtureEdit } from './support.ts';
import { seedLookup } from './volume.ts';
const app = await fixture();

test('fresh tenant catalog loads within the existing statement deadline after the previous retailer was analyzed', async () => {
  const a = await app.store();
  const { retailer } = await a.owner.workspace();
  await seedLookup(retailer);
  const first = await a.owner.workspace();
  assert.equal(first.items.length, 10000);
  await fixtureEdit('ANALYZE', []);
  const b = await app.store();
  const second = await b.owner.workspace();
  await seedLookup(second.retailer);
  const started = performance.now();
  const data = await b.owner.workspace();
  const duration = performance.now() - started;
  assert.equal(data.items.length, 10000);
  const ids = new Set(first.items.map((i) => i.id));
  assert.ok(data.items.every((i) => !ids.has(i.id) && i.code === 'LOAD-' + i.barcode!.slice(4)));
  console.log(
    'First read after loading second 10,000-offer retailer under previous statistics',
    Math.round(duration),
    'ms',
  );
  // These bulk views also read the whole catalog. Both should work before
  // ANALYZE has collected statistics on the second retailer.
  const path = '?locationId=' + b.locationId;
  const [setup, report, pilot, snapshot] = await Promise.all([
    b.owner.get('/setup' + path),
    b.owner.get('/reports' + path),
    b.owner.get('/pilot' + path),
    b.owner.post('/reports/export', {}),
  ]);
  assert.equal(setup.steps.catalog, true);
  assert.equal(report.stock.items.length, 10000);
  assert.equal(pilot.days.length, 30);
  assert.equal(snapshot.retailerId, second.retailer.id);
  assert.equal(snapshot.datasets.catalog.length, 10000);
  assert.equal(snapshot.datasets.stock.length, 10000);
  const visible = new Set(data.items.map((i) => i.id));
  assert.ok(snapshot.datasets.catalog.every((r: { id: string }) => visible.has(r.id)));
  assert.ok(snapshot.datasets.stock.every((r: { sku_id: string }) => visible.has(r.sku_id)));
  console.log(
    'Second retailer setup, reports, comparisons and export completed in',
    Math.round(performance.now() - started - duration),
    'ms',
  );
});
