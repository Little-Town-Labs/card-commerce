'use client';
import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CheckCircle2,
  PackagePlus,
  ScanBarcode,
  ShieldCheck,
} from 'lucide-react';
import { can, findSku, matches, type Reconciliation, type Sku } from '@card/contracts';
import { ProductLabel } from './items';
import {
  count,
  date,
  Dialog,
  Empty,
  field,
  Form,
  Heading,
  Problem,
  request,
  Select,
  useStore,
} from './ui';

type StockAction = 'receive' | 'count' | 'transfer';
const titles: Record<StockAction, string> = {
  receive: 'Receive stock',
  count: 'Adjust count',
  transfer: 'Transfer stock',
};
export function PhysicalPicker({
  itemId,
  onChange,
  allowSingles = false,
  exclude = [],
  title = 'Product',
}: {
  itemId: string;
  onChange: (id: string) => void;
  allowSingles?: boolean;
  exclude?: string[];
  title?: string;
}) {
  const { data } = useStore();
  const [search, setSearch] = useState('');
  const physical = data.items.filter(
    (x) => x.kind !== 'bundle' && (allowSingles || x.kind !== 'single') && !exclude.includes(x.id),
  );
  const results = physical.filter((x) => matches(x, search));
  const chosen = physical.find((x) => x.id === itemId);
  function choose(id: string) {
    onChange(id);
    setSearch('');
  }
  return (
    <div className="picker">
      {chosen ? (
        <div className="selectedItem">
          <ProductLabel item={chosen} compact />
          <button type="button" className="link" onClick={() => choose('')}>
            Change
          </button>
        </div>
      ) : (
        <>
          <label>
            {title}
            <span className="search">
              <ScanBarcode />
              <input
                aria-label={title + ' search'}
                placeholder="Search or scan barcode"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  const match = findSku(physical, e.currentTarget.value);
                  if (match) choose(match.id);
                }}
              />
            </span>
          </label>
          <div className="pickList">
            {results.slice(0, 40).map((x) => (
              <button key={x.id} type="button" className="row" onClick={() => choose(x.id)}>
                <ProductLabel item={x} compact />
                <small>{x.code}</small>
              </button>
            ))}
            {!results.length && <p>No physical products match.</p>}
            {results.length > 40 && <p>Refine your search for more products.</p>}
          </div>
        </>
      )}
    </div>
  );
}
export function StockEditor({ item, initial = 'receive' }: { item?: Sku; initial?: StockAction }) {
  const { data, mutate } = useStore();
  const [action, setAction] = useState(initial);
  const [skuId, setSku] = useState(item?.id ?? '');
  const selected = data.items.find((i) => i.id === skuId);
  const current = data.locations.find((l) => l.id === data.locationId)!;
  const others = data.locations.filter((l) => l.id !== data.locationId);
  return (
    <Dialog title={titles[action]} subtitle={'Stock at ' + current.name}>
      <Form
        label={titles[action]}
        disabled={!selected || (action === 'transfer' && !others.length)}
        submit={(f, key) => {
          const reason = field(f, 'reason');
          return mutate(
            '/stock',
            {
              locationId: current.id,
              action,
              skuId,
              quantity: Number(field(f, 'quantity')),
              ...(action === 'transfer'
                ? { destinationId: field(f, 'destinationId') }
                : reason
                  ? { reason }
                  : {}),
            },
            {
              key,
              message:
                action === 'transfer'
                  ? 'Stock transferred'
                  : action === 'count'
                    ? 'Count adjusted'
                    : 'Stock received',
            },
          );
        }}
      >
        <input type="hidden" name="skuId" value={skuId} />
        <label>
          Movement
          <Select
            name="action"
            value={action}
            onChange={(e) => setAction(e.target.value as StockAction)}
          >
            {(Object.keys(titles) as StockAction[]).map((a) => (
              <option key={a} value={a}>
                {titles[a]}
              </option>
            ))}
          </Select>
        </label>
        <PhysicalPicker allowSingles itemId={skuId} onChange={setSku} />
        {selected && (
          <div className="stockSummary">
            <span>
              On hand <b>{count(selected.onHand)}</b>
            </span>
            <span>
              Reserved <b>{count(selected.reserved)}</b>
            </span>
            <span>
              Available <b>{count(selected.available)}</b>
            </span>
          </div>
        )}
        <label key={action + skuId}>
          {action === 'count' ? 'Counted total' : 'Quantity'}
          <input
            type="number"
            name="quantity"
            inputMode="numeric"
            required
            min={action === 'count' ? 0 : 1}
            max={action === 'transfer' ? selected?.available : 1000000}
            defaultValue={action === 'count' ? selected?.onHand : 1}
          />
        </label>
        {action === 'transfer' ? (
          others.length ? (
            <label>
              Destination
              <Select name="destinationId">
                {others.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : (
            <p>Add another location in Settings before transferring.</p>
          )
        ) : (
          <label>
            {action === 'count' ? 'Reason' : 'Reference (optional)'}
            <input
              key={action}
              name="reason"
              maxLength={90}
              required={action === 'count'}
              placeholder={action === 'count' ? 'Why is the count changing?' : 'Purchase order or note'}
            />
          </label>
        )}
      </Form>
    </Dialog>
  );
}
export function StockHistory() {
  const { data, modal } = useStore();
  const [check, setCheck] = useState<Reconciliation | null>(null),
    [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const history = data.history.filter((x) => filter === 'all' || x.action === filter);
  return (
    <div className="stack">
      <Heading title="Stock history" description="Your 100 most recent movements at this location.">
        <button
          className="button"
          onClick={async () => {
            setError('');
            setCheck(null);
            try {
              setCheck(await request('/reconciliation', undefined, {}, data));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <ShieldCheck />
          Reconcile
        </button>
        {can(data.member.role, 'stock') && (
          <button className="button primary" onClick={() => modal(<StockEditor />)}>
            <PackagePlus />
            Receive stock
          </button>
        )}
      </Heading>
      <Problem text={error} />
      {check && (
        <div className="card section">
          {check.differences.length ? (
            <>
              <h3>Stock differences</h3>
              {check.differences.map((d) => (
                <p key={d.skuId + d.locationId}>
                  {data.locations.find((l) => l.id === d.locationId)?.name} ·{' '}
                  {data.items.find((s) => s.id === d.skuId)?.code} · balance {d.balance ?? 'missing'},
                  ledger {d.ledger ?? 'missing'}
                </p>
              ))}
            </>
          ) : (
            <div className="actions">
              <CheckCircle2 />
              All location balances match their ledgers.
            </div>
          )}
        </div>
      )}
      <section className="card section">
        <div className="sectionBar">
          <h2>Movements</h2>
          <Select
            aria-label="Filter movements"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All movements</option>
            {['receive', 'count', 'transfer', 'open', 'sale'].map((a) => (
              <option key={a} value={a}>
                {a[0].toUpperCase() + a.slice(1)}
              </option>
            ))}
          </Select>
        </div>
        {!history.length && <Empty title="No movements here yet" />}
        {history.map((h) => (
          <div className="row movement" key={h.id}>
            <div className={h.delta > 0 ? 'movementIcon good' : 'movementIcon'}>
              {h.action === 'transfer' ? (
                <ArrowLeftRight />
              ) : h.delta > 0 ? (
                <ArrowDownLeft />
              ) : (
                <ArrowUpRight />
              )}
            </div>
            <div className="grow">
              <b>{h.name}</b>
              <small>
                {h.code} · {h.reason}
              </small>
            </div>
            <div className="moveInfo">
              <span className="capitalize">{h.action}</span>
              <small>
                {date(h.createdAt, data.retailer.timezone)} · {h.actor}
              </small>
            </div>
            <b className={h.delta > 0 ? 'positive' : ''}>
              {h.delta > 0 ? '+' : ''}
              {count(h.delta)}
            </b>
          </div>
        ))}
      </section>
    </div>
  );
}
