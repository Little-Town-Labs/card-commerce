'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  ChartNoAxesCombined,
  CircleDollarSign,
  Wallet,
  TrendingUp,
  ChevronRight,
} from 'lucide-react';
import {
  unitValue,
  cardLanguages,
  cardConditions,
  type MarketDashboard,
  type MarketFilter,
  type MarketMetric,
  valuePageSize,
  type Holding,
} from '@card/contracts';
import { count, Heading, Select, usd, usePanel, useStore } from './ui';
import { StaffArt } from './staff-art';
import { PreviewArt } from './live-picker';
import { dollars } from './reporting';
import { Spark, ValueChart } from './value-chart';

const metrics = {
  market: ['Market estimate', ChartNoAxesCombined],
  cost: ['Cost basis', Wallet],
  gain: ['Unrealized gain', TrendingUp],
  retail: ['Retail value', CircleDollarSign],
} as const;
const titles: Record<MarketFilter, string> = {
  movers: 'Biggest movers',
  market: 'Market estimate',
  cost: 'Cost basis',
  gain: 'Unrealized gain',
  retail: 'Retail value',
  unpriced: 'Missing or stale prices',
  uncosted: 'Missing costs',
};
const colors = ['#10b981', '#526af3', '#ffad45', '#a78bfa', '#49b6cd', '#afb9c9'];
function Change({ bps }: { bps: number | null }) {
  return bps === null ? (
    <span>—</span>
  ) : (
    <b className={bps < 0 ? 'valLoss' : bps > 0 ? 'valUp' : ''}>
      {bps > 0 ? '+' : ''}
      {(bps / 100).toFixed(2)}%
    </b>
  );
}
function Metrics({
  report,
  select,
  active,
}: {
  report: MarketDashboard;
  select?: (m: MarketMetric) => void;
  active?: MarketFilter;
}) {
  return (
    <div className="valMetrics">
      {(Object.keys(metrics) as MarketMetric[]).map((m) => {
        const [title, Icon] = metrics[m],
          { units, cents } = report.totals[m];
        const content = (
          <>
            <span>
              <Icon size={18} />
              {title}
            </span>
            <strong
              className={m === 'gain' && cents !== null ? (BigInt(cents) < 0 ? 'valLoss' : 'valUp') : ''}
            >
              {m === 'gain' && cents !== null && BigInt(cents) > 0n ? '+' : ''}
              {dollars(cents)}
            </strong>
            <small>
              {count(units)} of {count(report.units)} copies
            </small>
          </>
        );
        return select ? (
          <button key={m} className="card" aria-pressed={active === m} onClick={() => select(m)}>
            {content}
          </button>
        ) : (
          <div className="card" key={m}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
function Allocation({ report, select }: { report: MarketDashboard; select: (s: string) => void }) {
  const total = Number(report.totals.market.cents);
  const slices = report.allocation.slice(0, 5);
  const parts = slices.map((s) => ({ set: s.set, value: Number(s.cents) }));
  if (report.allocation.length > 5)
    parts.push({
      set: 'Other sets',
      value: report.allocation.slice(5).reduce((s, p) => s + Number(p.cents), 0),
    });
  let cursor = 0;
  const wedges = parts.map((p, i) => {
    const start = cursor;
    cursor += (p.value / total) * 100;
    return colors[i] + ' ' + start + '% ' + cursor + '%';
  });
  return (
    <section className="card valAllocation">
      <h2>Value by set</h2>
      {total > 0 ? (
        <div className="valMix">
          <div className="valRing" style={{ background: 'conic-gradient(' + wedges.join(',') + ')' }}>
            <div>
              <b>{count(report.totals.market.units)}</b>
              <small>valued copies</small>
            </div>
          </div>
          <div>
            {parts.map((p, i) => (
              <button key={i} disabled={i === 5} onClick={() => select(p.set)}>
                <i style={{ background: colors[i] }} />
                {p.set}
                <b>{((100 * p.value) / total).toFixed(1)}%</b>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p>No current market values</p>
      )}
    </section>
  );
}
function Copies({ row }: { row: Holding }) {
  return (
    <small>
      {row.set} · {row.number ?? 'Unnumbered'} · {row.finish} · {cardLanguages[row.language]} ·{' '}
      {cardConditions[row.condition]}
    </small>
  );
}
function Detail({
  report,
  days,
  range,
  back,
}: {
  report: MarketDashboard;
  days: number;
  range: (n: number) => void;
  back: () => void;
}) {
  const row = report.rows[0]!;
  return (
    <>
      <button className="link valBack" onClick={back}>
        <ArrowLeft size={16} />
        Inventory valuation
      </button>
      <div>
        <h1>{row.name}</h1>
        <Copies row={row} />
      </div>
      <div className="valGrid valDetail">
        <section className="card valIdentity">
          <StaffArt
            image={row}
            name={row.name}
            size={264}
            fallback={<div className="valNoChart">Artwork unavailable</div>}
          />
          <h2>
            {count(row.units)} {row.units === 1 ? 'copy' : 'copies'} on hand
          </h2>
          <small>
            SKU {row.code} · ID {row.p}
          </small>
        </section>
        <div className="card valResearch">
          <div className="valPrice">
            <strong>{row.cents === null ? 'Price unavailable' : usd(row.cents)}</strong>
            {row.bps !== null && (
              <span>
                <Change bps={row.bps} /> over 7d
              </span>
            )}
          </div>
          <ValueChart
            detail
            series={report.history}
            days={days}
            range={range}
            price={row.retail}
            cost={row.cost === null ? null : String(row.cost)}
          />
          <small>TCGCSV reference · No adjustment for language or condition</small>
        </div>
      </div>
      <h2>Your inventory</h2>
      <Metrics report={report} />
      {report.alternatives.length > 0 && (
        <section className="card valOthers">
          <h2>Other printings</h2>
          <div>
            {report.alternatives.map((a, i) => (
              <div key={i}>
                <PreviewArt item={a} size={56} />
                <div>
                  <b>{a.name}</b>
                  <small>
                    {a.finish} · ID {a.p}
                  </small>
                  <strong>{a.cents === null ? 'Unavailable' : usd(a.cents)}</strong>
                </div>
                <Spark points={a.trend} down={(a.bps ?? 0) < 0} />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
export function MarketValuation() {
  const { data } = useStore();
  const [set, chooseSet] = useState(''),
    [condition, chooseCondition] = useState(''),
    [days, range] = useState(90);
  const [sku, open] = useState(''),
    [metric, choose] = useState<MarketFilter>('movers'),
    [offset, page] = useState(0),
    [query, search] = useState(''),
    [term, submit] = useState('');
  const params = new URLSearchParams({ locationId: data.locationId });
  if (sku) params.set('sku', sku);
  else {
    if (set) params.set('set', set);
    if (condition) params.set('condition', condition);
    params.set('metric', metric);
    params.set('offset', String(offset));
    params.set('search', term);
  }
  const { value: report, status } = usePanel<MarketDashboard>('/reports/valuation?' + params);
  const table = useRef<HTMLElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (report && pending.current && table.current) {
      table.current.focus({ preventScroll: true });
      table.current.scrollIntoView({ block: 'start' });
      pending.current = false;
    }
  }, [report]);
  function focusHoldings() {
    pending.current = true;
  }
  function drill(m: MarketFilter) {
    if (m === metric && offset === 0 && !term) table.current?.scrollIntoView();
    else focusHoldings();
    filter(m);
  }
  function filter(m: MarketFilter) {
    choose(m);
    page(0);
    search('');
    submit('');
  }
  function select(s: string) {
    chooseSet(s);
    filter('movers');
  }
  const location = data.locations.find((l) => l.id === data.locationId);
  const updated = report?.stamp
    ? ' · ' + (report.stale ? 'Stale · ' : '') + report.stamp.slice(0, 16).replace('T', ' ') + ' UTC'
    : ' · Awaiting snapshot';
  const missing = report ? report.units - report.totals.market.units : 0;
  const unknown = report ? report.units - report.totals.cost.units : 0;
  const totalMetric =
    metric === 'market' || metric === 'retail' || metric === 'cost' || metric === 'gain' ? metric : null;
  const back = () => {
    focusHoldings();
    open('');
  };
  const navigate = (id: string) => {
    open(id);
    window.scrollTo(0, 0);
  };
  return (
    <div className="valView">
      {sku ? (
        report ? (
          <>
            <Detail report={report} days={days} range={range} back={back} />
            <small>TCGCSV{updated}</small>
          </>
        ) : (
          <>
            <button className="link" onClick={back}>
              Back to valuation
            </button>
            {status}
          </>
        )
      ) : (
        <>
          <Heading
            title="Inventory valuation"
            description={'One Piece singles · ' + location?.name + (report ? updated : '')}
          >
            <Select aria-label="Filter by set" value={set} onChange={(e) => select(e.target.value)}>
              <option value="">All sets</option>
              {(report?.sets ?? (set ? [set] : [])).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Select
              aria-label="Filter by condition"
              value={condition}
              onChange={(e) => {
                chooseCondition(e.target.value);
                filter('movers');
              }}
            >
              <option value="">All conditions</option>
              {Object.entries(cardConditions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Heading>
          {status}
          {report &&
            (report.units === 0 ? (
              <section className="card section">
                <h2>No singles on hand</h2>
                <p>
                  {set || condition
                    ? 'Try a different set or condition.'
                    : 'Link a printing in Inventory and receive stock at this location.'}
                </p>
              </section>
            ) : (
              <>
                <small>
                  TCGCSV estimates use current quantities, without adjustments for language or condition.
                  Gain includes only copies with a price and a recorded cost.
                </small>
                <Metrics report={report} select={drill} active={metric} />
                <div className="valGrid">
                  <ValueChart
                    series={report.history}
                    days={days}
                    range={range}
                    cost={
                      report.totals.cost.units === report.units && !missing
                        ? report.totals.cost.cents
                        : null
                    }
                  />
                  <Allocation report={report} select={select} />
                </div>
                {(missing > 0 || unknown > 0) && (
                  <div className="valAlert">
                    <AlertTriangle size={18} />
                    {missing > 0 && (
                      <button onClick={() => drill('unpriced')}>
                        {count(missing)} excluded from market · Missing or stale prices
                      </button>
                    )}
                    {unknown > 0 && (
                      <button onClick={() => drill('uncosted')}>
                        {count(unknown)} missing unit cost
                      </button>
                    )}
                  </div>
                )}
                <section ref={table} tabIndex={-1} aria-label={titles[metric]} className="card valTable">
                  <div className="valBar">
                    <h2>{titles[metric]}</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (offset || query.trim() !== term) focusHoldings();
                        page(0);
                        submit(query.trim());
                      }}
                    >
                      <input
                        type="search"
                        aria-label="Search holdings"
                        placeholder="Card, number or SKU"
                        maxLength={100}
                        value={query}
                        onChange={(e) => {
                          search(e.target.value);
                          if (!e.target.value) {
                            submit('');
                            page(0);
                          }
                        }}
                      />
                      <button className="button">Search</button>
                    </form>
                  </div>
                  <div className="valBar">
                    <small>
                      {count(report.matches)} SKUs ·{' '}
                      {totalMetric ? 'Ranked by total per SKU' : 'Ranked by absolute 7-day change'}
                    </small>
                    {metric !== 'movers' && (
                      <button className="link" onClick={() => drill('movers')}>
                        All movers
                      </button>
                    )}
                  </div>
                  <div className="valRow valLabels">
                    <span>Card</span>
                    <span>On hand</span>
                    <span>{totalMetric ? 'SKU total' : 'Market each'}</span>
                    <span>7d change</span>
                    <span>Trend</span>
                    <span />
                  </div>
                  {report.rows.map((row) => (
                    <button key={row.id} className="valRow" onClick={() => navigate(row.id)}>
                      <span className="valName">
                        <StaffArt image={row} name={row.name} size={48} />
                        <span>
                          <b>{row.name}</b>
                          <Copies row={row} />
                          <small>{row.code}</small>
                        </span>
                      </span>
                      <span>
                        {count(row.units)}
                        <small> copies</small>
                      </span>
                      <span>
                        {totalMetric
                          ? dollars(String(BigInt(unitValue(row, totalMetric)!) * BigInt(row.units)))
                          : row.cents === null
                            ? 'Unavailable'
                            : usd(row.cents)}
                      </span>
                      <Change bps={row.bps} />
                      <Spark points={row.trend} down={(row.bps ?? 0) < 0} />
                      <ChevronRight size={16} />
                    </button>
                  ))}
                  {!report.rows.length && <p className="section">No matching holdings.</p>}
                  {(offset > 0 || report.matches > valuePageSize) && (
                    <div className="valBar">
                      <button
                        className="button"
                        disabled={!offset}
                        onClick={() => {
                          focusHoldings();
                          page(offset - valuePageSize);
                        }}
                      >
                        Previous
                      </button>
                      <button
                        className="button"
                        disabled={offset + valuePageSize >= report.matches}
                        onClick={() => {
                          focusHoldings();
                          page(offset + valuePageSize);
                        }}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </section>
              </>
            ))}
        </>
      )}
    </div>
  );
}
