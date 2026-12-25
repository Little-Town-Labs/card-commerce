'use client';
import { useState, type FormEvent } from 'react';
import {
  ChartNoAxesCombined,
  ReceiptText,
  Wallet,
  Landmark,
  ChevronRight,
  Download,
} from 'lucide-react';
import {
  channelLabel,
  can,
  type RetailerExport,
  type FinancialReport,
  type Report,
  type InventoryValue,
  type Summary,
} from '@card/contracts';
import { downloadJSON } from './download';
import { Heading, Dialog, Form, Problem, count, counted, field, usePanel, useStore } from './ui';

export function dollars(value: string | null) {
  if (value === null) return 'Unknown';
  const n = BigInt(value);
  const magnitude = n < 0n ? -n : n;
  return (
    (n < 0n ? '−$' : '$') +
    (magnitude / 100n).toLocaleString('en-US') +
    '.' +
    String(magnitude % 100n).padStart(2, '0')
  );
}

function Details({ summary: s }: { summary: Summary }) {
  const rows = [
    ['Gross merchandise', dollars(s.gross)],
    ['Discounts', dollars(s.discount)],
    ['Returned or canceled', dollars(s.reversed)],
    ['Net merchandise', dollars(s.merchandise)],
    ['Cost of goods sold', dollars(s.cost)],
    ['Gross margin', dollars(s.margin)],
    ['Net shipping', dollars(s.shipping)],
    ['Net tax', dollars(s.tax)],
    ['Sales with tax', dollars(s.sales)],
    ['Captured', dollars(s.captured)],
    ['Refunded', dollars(s.refunded)],
    ['Net collected', dollars(s.collected)],
    [count(s.pendingCount) + ' submitted offline', dollars(s.pending)],
    [counted(s.declines, 'declined attempt'), dollars(s.declined)],
  ];
  return (
    <dl className="ccFigures">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Entry({ name, value }: { name: string; value: Summary }) {
  return (
    <details className="ccEntry">
      <summary>
        <span className="grow">
          <b>{name}</b>
          <small>
            {counted(value.orders, 'order')} · {counted(value.reversals, 'reversal')}
          </small>
        </span>
        <span>
          <b>{dollars(value.collected)}</b>
          <small>Collected</small>
        </span>
        <ChevronRight />
      </summary>
      <Details summary={value} />
    </details>
  );
}

function SalesReport({ report: r }: { report: FinancialReport }) {
  const [daily, setDaily] = useState(false);
  const t = r.totals;
  const stats = [
    { name: 'Orders placed', value: count(t.orders), icon: ReceiptText, color: '' },
    { name: 'Net merchandise', value: dollars(t.merchandise), icon: ChartNoAxesCombined, color: 'teal' },
    { name: 'Net tax', value: dollars(t.tax), icon: Landmark, color: 'amber' },
    { name: 'Net collected', value: dollars(t.collected), icon: Wallet, color: 'red' },
  ];
  return (
    <>
      <div className="metrics">
        {stats.map(({ name, value, icon: Icon, color }) => (
          <section key={name} className="card stat">
            <div className="statTitle">
              <span className={'statIcon ' + color}>
                <Icon />
              </span>
              {name}
            </div>
            <strong>{value}</strong>
          </section>
        ))}
      </div>
      <div className="ccReportGrid">
        <section className="card section">
          <div className="sectionBar">
            <h2>Sales activity</h2>
            <div className="ccTabs" role="group" aria-label="Group activity">
              <button aria-pressed={!daily} onClick={() => setDaily(false)}>
                By channel
              </button>
              <button aria-pressed={daily} onClick={() => setDaily(true)}>
                By day
              </button>
            </div>
          </div>
          {daily ? (
            r.activity.length ? (
              [...r.activity]
                .reverse()
                .map((s) => (
                  <Entry
                    key={s.day + s.channel}
                    name={s.day + ' · ' + channelLabel[s.channel]}
                    value={s}
                  />
                ))
            ) : (
              <p>
                {r.unjournaled.length
                  ? 'No journal entries on these dates.'
                  : 'No activity on these dates.'}
              </p>
            )
          ) : (
            r.channels.map((s) => <Entry key={s.channel} name={channelLabel[s.channel]} value={s} />)
          )}
        </section>
        <section className="card section">
          <div className="sectionBar">
            <h2>Reconciliation</h2>
            <small>USD</small>
          </div>
          <Details summary={t} />
          {t.margin === null && (
            <p className="ccHint">
              Some costs were missing at the time of sale. Margin cannot be calculated for this period.
            </p>
          )}
          <p className="ccHint">
            Offline submissions and declines are attempts. Collections count captures less refunds on
            their posting dates.
          </p>
        </section>
      </div>
    </>
  );
}
function ExportDialog() {
  const { data, mutate } = useStore();
  return (
    <Dialog title="Export retailer records" subtitle={data.retailer.name + ' · All locations'}>
      <Form
        label="Download JSON"
        submit={async () => {
          const snapshot = await mutate<RetailerExport>('/reports/export', {});
          if (snapshot.retailerId !== data.retailer.id)
            throw Error('Check the active retailer and try again.');
          downloadJSON(
            'card-commerce-' + snapshot.retailerId + '-' + snapshot.generatedAt.slice(0, 10),
            snapshot,
          );
        }}
      >
        <p>
          Download the full business history, including guest references, order destinations, stock,
          costs and payments. The current report dates do not limit this file.
        </p>
        <p>
          Keep the file private. Access credentials and device proofs are excluded. The export is
          recorded in store activity.
        </p>
      </Form>
    </Dialog>
  );
}
export function Reports() {
  const { data, modal } = useStore();
  const [assets, setAssets] = useState(false);
  const [range, setRange] = useState(''),
    [error, setError] = useState('');
  const { status, value } = usePanel<Report>('/reports?locationId=' + data.locationId + range);
  const location = data.locations.find((l) => l.id === data.locationId);
  function apply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const from = field(form, 'from'),
      to = field(form, 'to');
    if (from > to) {
      setError('Choose an end date on or after the start date.');
      return;
    }
    setError('');
    setRange('&' + new URLSearchParams({ from, to }));
  }
  return (
    <div className="stack">
      <Heading
        title="Reports"
        description={
          location?.name + ' · USD · Posted in ' + (value?.timezone ?? data.retailer.timezone)
        }
      >
        {can(data.member.role, 'settings') && (
          <button className="button" onClick={() => modal(<ExportDialog />)}>
            <Download />
            Export records
          </button>
        )}
      </Heading>
      <div className="ccTabs" role="group" aria-label="Report type">
        <button aria-pressed={!assets} onClick={() => setAssets(false)}>
          Sales & payments
        </button>
        <button aria-pressed={assets} onClick={() => setAssets(true)}>
          Stock value
        </button>
      </div>
      {status}
      {value && assets && <StockReport stock={value.stock} />}
      {value && !assets && (
        <>
          <form className="card ccPeriod" key={value.from + value.to} onSubmit={apply}>
            <label>
              From date
              <input type="date" name="from" defaultValue={value.from} required />
            </label>
            <label>
              To date
              <input type="date" name="to" defaultValue={value.to} required />
            </label>
            <button className="button primary">Apply dates</button>
            <button
              className="button"
              type="button"
              onClick={(e) => {
                e.currentTarget.form?.reset();
                setRange('');
                setError('');
              }}
            >
              Today
            </button>
            <small className="grow">
              Showing {value.from === value.to ? value.from : value.from + ' to ' + value.to}
            </small>
          </form>
          {error && <Problem text={error} />}
          {value.unjournaled.length > 0 && (
            <section role="alert" className="card section">
              <h2>Incomplete payment history</h2>
              <p>
                Totals below cover journal entries only. These earlier counter receipts have no recorded
                tender, tax or cost breakdown. Check the original receipts in the owner export. The face
                amounts cannot establish payment.
              </p>
              <dl className="ccFigures">
                {value.unjournaled.map((item) => (
                  <div key={item.day}>
                    <dt>
                      {item.day} · {counted(item.receipts, 'older receipt')}
                    </dt>
                    <dd>{dollars(item.faceCents)} face value</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <SalesReport report={value} />
        </>
      )}
    </div>
  );
}

function StockReport({ stock: s }: { stock: InventoryValue }) {
  const [filter, setFilter] = useState(''),
    [limit, setLimit] = useState(30);
  const matches = s.items.filter((x) =>
    [x.code, x.name, x.variant].join(' ').toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <>
      <div className="metrics">
        {[
          ['On hand', count(s.onHand)],
          ['Held units', count(s.reserved)],
          ['Available', count(s.available)],
          ['Known value', dollars(s.knownValue)],
        ].map(([key, value]) => (
          <section key={key} className="card stat">
            <div className="statTitle">{key}</div>
            <strong>{value}</strong>
          </section>
        ))}
      </div>
      <section className="card section">
        <div className="sectionBar">
          <h2>Physical inventory now</h2>
          <input
            aria-label="Filter inventory value"
            placeholder="Search items or SKUs"
            value={filter}
            onChange={(e) => {
              setLimit(30);
              setFilter(e.target.value);
            }}
          />
        </div>
        <p>Current unit costs, including held stock. Virtual bundles draw from the items below.</p>
        {s.unpricedUnits > 0 && (
          <p className="ccHint">
            {counted(s.unpricedUnits, 'unit')} without a recorded cost. Known value excludes these units.
          </p>
        )}
        {matches.slice(0, limit).map((x) => (
          <div className="ccAsset" key={x.skuId}>
            <div className="grow">
              <b>
                {x.name} · {x.variant}
              </b>
              <small>{x.code}</small>
            </div>
            <span>
              {count(x.onHand)} on hand
              <small>
                {count(x.reserved)} held · {count(x.available)} available
              </small>
            </span>
            <span>
              <b>{dollars(x.value)}</b>
              <small>{x.cost === null ? 'Cost missing' : dollars(x.cost) + ' each'}</small>
            </span>
          </div>
        ))}
        {!matches.length && <p className="ccHint">No matching physical items.</p>}
        {matches.length > limit && (
          <button className="button" onClick={() => setLimit(limit + 30)}>
            Load more items
          </button>
        )}
      </section>
    </>
  );
}
