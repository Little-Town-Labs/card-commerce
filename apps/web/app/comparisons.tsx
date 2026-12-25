'use client';
import { useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import {
  observationInput,
  type ComparisonSummary,
  type Check,
  type Gap,
  type ComparisonState,
} from '@card/contracts';
import { Form, Dialog, field, counted, date, useStore } from './ui';
import { dollars } from './reporting';
import { downloadJSON } from './download';

function signedUSD(v: string) {
  const m = v.match(/^(-?)([0-9]{1,28})(?:\.([0-9]{1,2}))?$/);
  if (!m) throw Error('Enter a signed USD amount with up to two decimal places.');
  return String(BigInt(m[1]! + m[2]! + (m[3] ?? '').padEnd(2, '0')));
}
function CompareDialog({ value: v, source }: { value: ComparisonSummary; source: Check['source'] }) {
  const { data, mutate } = useStore();
  const location = data.locations.find((l) => l.id === v.locationId);
  const cart = source === 'Cart.com';
  return (
    <Dialog
      title={'Compare ' + source}
      subtitle={location?.name + ' · ' + v.selected + ' · ' + v.timezone}
    >
      <Form
        label="Record comparison"
        submit={async (f, key) => {
          const raw = field(f, 'stock');
          let stock: unknown;
          if (cart)
            try {
              stock = JSON.parse(raw);
            } catch {
              throw Error('Use a JSON array of SKU codes and closing counts.');
            }
          const parsed = observationInput.safeParse({
            locationId: v.locationId,
            source,
            timezone: v.timezone,
            day: v.selected,
            reference: field(f, 'reference'),
            orders: Number(field(f, 'orders')),
            netCents: signedUSD(field(f, 'net')),
            taxCents: signedUSD(field(f, 'tax')),
            stock,
          });
          if (!parsed.success)
            throw Error(
              'Check the reference and amounts. Use each SKU once and count only whole units.',
            );
          await mutate('/pilot/comparisons', parsed.data, { key, message: 'Comparison saved' });
        }}
      >
        <p>
          Record your independent fictional source totals. To correct a day, use a new reference. Earlier
          observations stay in history.
        </p>
        <label>
          Source reference
          <input name="reference" required placeholder="TEST-001" maxLength={70} />
        </label>
        <label>
          Orders placed
          <input type="number" name="orders" required step={1} min={0} />
        </label>
        <div className="grid2">
          <label>
            Net payments (USD)
            <input name="net" required placeholder="0.00" />
          </label>
          <label>
            Net tax (USD)
            <input name="tax" required placeholder="0.00" />
          </label>
        </div>
        {cart && (
          <>
            <div className="sectionBar">
              <p>{counted(v.codes.length, 'physical SKU')} expected on this day.</p>
              <button
                className="button"
                type="button"
                onClick={() =>
                  downloadJSON(
                    'count-' + v.selected,
                    v.codes.map((code) => ({ code, quantity: null })),
                  )
                }
              >
                Blank count sheet
              </button>
            </div>
            <label>
              Closing stock (JSON)
              <textarea
                className="ccJson"
                spellCheck={false}
                name="stock"
                rows={5}
                required
                placeholder={'[{"code":"TEST-SKU","quantity":2}]'}
              />
              <small>
                Paste one count per physical SKU, including zero. Use [] for a day with no physical
                catalog. Up to 10,000 SKUs.
              </small>
            </label>
          </>
        )}
        <small>Use only synthetic data. No vendor or customer files.</small>
      </Form>
    </Dialog>
  );
}
const labels: Record<ComparisonState, string> = {
  unresolved: 'Unresolved',
  missing: 'Missing',
  matched: 'Matched',
  different: 'Difference',
  stale: 'Stale',
};
export function Badge({ state }: { state: ComparisonState }) {
  const style = { unresolved: 'warn', missing: '', matched: 'good', different: 'bad', stale: 'warn' }[
    state
  ];
  return <span className={'badge ' + style}>{labels[state]}</span>;
}

const fields = {
  orders: 'Orders',
  netCents: 'Net payments',
  taxCents: 'Net tax',
  stock: 'Units',
  identity: 'SKU identity',
};
function Difference({ gap: g }: { gap: Gap }) {
  const fmt = (s: string | null) =>
    s === null ? 'Missing' : g.measure === 'netCents' || g.measure === 'taxCents' ? dollars(s) : s;
  return (
    <div className="ccGap">
      <b>
        {g.code ? g.code + ' · ' : ''}
        {fields[g.measure]}
      </b>
      <span>Store {fmt(g.local)}</span>
      <span>Source {fmt(g.observed)}</span>
    </div>
  );
}
function CheckCard({ value, comparison: c }: { value: ComparisonSummary; comparison: Check }) {
  const { modal } = useStore();
  const [limit, more] = useState(20);
  const help = {
    'Cart.com': 'Amazon, eBay, Walmart and physical stock',
    Shopify: 'Website shipping and pickup',
    Lightspeed: 'In-store register',
  };
  const t = c.expected;
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>{c.source}</h2>
        <Badge state={c.state} />
      </div>
      <p>{help[c.source]}</p>
      {c.unjournaled > 0 && (
        <p role="alert" className="ccHint">
          {counted(c.unjournaled, 'older receipt')} without a payment journal. The figures below cover
          journal entries only. Check the owner export before comparing.
        </p>
      )}
      <dl className="ccFigures">
        <div>
          <dt>Orders placed</dt>
          <dd>{t.orders}</dd>
        </div>
        <div>
          <dt>Net payments</dt>
          <dd>{dollars(t.netCents)}</dd>
        </div>
        <div>
          <dt>Net tax</dt>
          <dd>{dollars(t.taxCents)}</dd>
        </div>
        {c.source === 'Cart.com' && (
          <div>
            <dt>Physical SKUs</dt>
            <dd>{c.skuCount}</dd>
          </div>
        )}
      </dl>
      {c.reference && <small className="ccReference">{c.reference}</small>}
      {c.state === 'stale' && <p className="ccHint">Time zone changed. Recheck the day.</p>}
      {!!c.differences.length && (
        <details className="ccDiscrepancy">
          <summary>{counted(c.differences.length, 'difference')}</summary>
          {c.differences.slice(0, limit).map((g) => (
            <Difference key={g.measure + g.code} gap={g} />
          ))}
          {c.differences.length > limit && (
            <button className="button" onClick={() => more(limit + 50)}>
              More differences
            </button>
          )}
        </details>
      )}
      <button
        className="button"
        onClick={() => modal(<CompareDialog value={value} source={c.source} />)}
      >
        <Plus />
        {c.reference ? 'Correct ' : 'Compare '}
        {c.source}
      </button>
    </section>
  );
}
export function DailyView({ value: v }: { value: ComparisonSummary }) {
  return (
    <>
      <div className="ccChecks">
        {v.checks.map((c) => (
          <CheckCard key={c.source + v.selected + c.reference} comparison={c} value={v} />
        ))}
      </div>
      <section className="card section">
        <div className="sectionBar">
          <h2>Observation history</h2>
          <small>{v.selected}</small>
        </div>
        {!v.history.length && <p>No observations recorded for this day.</p>}
        {v.history.map((r) => (
          <details className="ccEntry" key={r.id}>
            <summary>
              <span className="grow">
                <b>
                  {r.source} · {r.reference}
                </b>
                <small>
                  {r.actor} · {date(r.at, v.timezone)}
                </small>
              </span>
              <span>
                {counted(r.orders, 'order')}
                <small>{dollars(r.netCents)} collected</small>
              </span>
              <ChevronRight />
            </summary>
            <p>
              {r.timezone} · {dollars(r.taxCents)} net tax
              {r.source === 'Cart.com' ? ' · ' + counted(r.skuCount, 'SKU') : ''}
            </p>
          </details>
        ))}
      </section>
    </>
  );
}
