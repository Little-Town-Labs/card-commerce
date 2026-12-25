import { sql } from 'drizzle-orm';
import {
  sourceSystems,
  physicalKinds,
  importLimit,
  type Batch,
  type Observation,
  type ImportPreview,
  type Choice,
  type SelectedItem,
  type ProposedGroup,
} from '@card/contracts';
import { rows, digest, fail, type Context } from './db.js';
import { location } from './session.js';

type Identity = Pick<Observation, 'kind' | 'name' | 'collection'>;
const product = (r: Identity) =>
  JSON.stringify([r.name.toLowerCase(), r.collection.toLowerCase(), r.kind]);
const sourceKey = (r: Pick<Observation, 'source' | 'sourceId'>) => r.source + '|' + r.sourceId;
const definition = (r: Observation) =>
  JSON.stringify([r.productKey, r.kind, r.name, r.collection, r.variant, r.barcode]);
const groupBy = <T>(values: T[], key: (v: T) => string) => {
  const map = new Map<string, T[]>();
  for (const entry of values) {
    const k = key(entry);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(entry);
  }
  return map;
};
const differs = (values: unknown[]) => new Set(values).size > 1;
function describe(code: string, entries: Observation[]): ProposedGroup {
  const blockers: string[] = [],
    issues: string[] = [];
  for (const system of sourceSystems) {
    const count = entries.filter((e) => e.source === system).length;
    if (!count) issues.push('Missing ' + system);
    if (count > 1) blockers.push('Duplicate source row from ' + system);
  }
  if (differs(entries.map((e) => e.priceCents))) issues.push('Different prices');
  if (differs(entries.map((e) => e.quantity))) issues.push('Different counts');
  if (differs(entries.map(definition))) blockers.push('Product details differ across sources');
  if (entries.some((e) => !physicalKinds.some((k) => k === e.kind)))
    blockers.push('Unsupported type. Use sealed products and accessories only.');
  return { code, rows: entries, issues, blockers };
}

function conflictKeys(groups: ProposedGroup[]) {
  // Each physical SKU and its optional barcode share the same namespace.
  const claimed = new Map<string, ProposedGroup>();
  for (const g of groups) {
    const item = g.rows[0]!;
    for (const code of [item.code, item.barcode]) {
      if (!code) continue;
      const prior = claimed.get(code);
      if (prior) {
        const issue = 'Barcode or SKU repeated in this batch: ' + code;
        prior.blockers.push(issue);
        if (g !== prior) g.blockers.push(issue);
      } else claimed.set(code, g);
    }
  }
  for (const family of groupBy(groups, (g) => g.rows[0]!.productKey).values()) {
    const products = family.map((g) => g.rows[0]!);
    if (differs(products.map((r) => JSON.stringify([r.kind, r.name, r.collection]))))
      for (const g of family) g.blockers.push('Product key shared by inconsistent products');
    for (const sameVariant of groupBy(family, (g) => g.rows[0]!.variant.toLowerCase()).values())
      if (sameVariant.length > 1)
        for (const g of sameVariant) g.blockers.push('Duplicate variant within a product');
  }
  for (const family of groupBy(groups, (g) => product(g.rows[0]!)).values())
    if (differs(family.map((g) => g.rows[0]!.productKey)))
      for (const g of family) g.blockers.push('Use one product key for the same product');
}

export async function preflight(ctx: Context, input: Batch): Promise<ImportPreview> {
  const { locationId, rows: entries } = input;
  await location(ctx, locationId);
  if (Buffer.byteLength(JSON.stringify(entries)) > importLimit)
    fail(413, 'Choose a sample under 40 KiB.');
  const groups = Array.from(
    groupBy(entries, (r) => r.code),
    ([code, lines]) => describe(code, lines),
  );
  conflictKeys(groups);
  const sources = groupBy(entries, sourceKey);
  const knownCodes = new Set(
    (
      await rows<{ code: string }>(
        ctx.tx,
        sql`SELECT code FROM sku_codes UNION SELECT original_code AS code FROM import_links`,
      )
    ).map((x) => x.code),
  );
  const products = new Set(
    (await rows<Identity>(ctx.tx, sql`SELECT name,collection,kind FROM products`)).map(product),
  );
  const imported = new Set(
    (
      await rows<Pick<Observation, 'source' | 'sourceId'>>(
        ctx.tx,
        sql`SELECT source,source_id AS "sourceId" FROM import_links`,
      )
    ).map(sourceKey),
  );
  const keys = new Set(
    (await rows<{ key: string }>(ctx.tx, sql`SELECT product_key AS key FROM import_products`)).map(
      (r) => r.key,
    ),
  );
  for (const g of groups) {
    if (g.rows.some((r) => sources.get(sourceKey(r))!.length > 1))
      g.blockers.push('Duplicate source ID within one system');
    if (g.rows.some((r) => imported.has(sourceKey(r)))) g.blockers.push('Source ID already imported');
    if (g.rows.some((r) => keys.has(r.productKey))) g.blockers.push('Product key already imported');
    if (
      g.rows.some(
        (r) =>
          knownCodes.has(r.code) || (r.barcode && knownCodes.has(r.barcode)) || products.has(product(r)),
      )
    )
      g.blockers.push('Already in the catalog. Review the codes and product.');
  }
  const preview = digest(JSON.stringify([ctx.retailerId, locationId, entries]));
  return { groups, blocked: groups.some((g) => g.blockers.length > 0), preview };
}

export function selectItems(summary: ImportPreview, choices: Choice[]): SelectedItem[] {
  if (summary.blocked)
    fail(409, 'This batch has conflicts. Check the current catalog and run the preview again.');
  const selected = new Map(choices.map((c) => [c.code, c]));
  const expected = summary.groups.filter((g) => g.issues.length > 0);
  if (
    choices.length !== expected.length ||
    selected.size !== choices.length ||
    expected.some((g) => !selected.has(g.code))
  )
    fail(409, 'Choose one source for each discrepancy.');
  return summary.groups.map((g) => {
    const decision = selected.get(g.code);
    const observation = decision ? g.rows.find((r) => r.source === decision.source) : g.rows[0];
    if (!observation) fail(409, 'Choose a source present in this batch.');
    return {
      ...observation,
      reason: decision?.reason ?? 'All three sources agree',
      differences: g.issues,
    };
  });
}
