'use client';
import { useEffect, useRef, useState } from 'react';
import { Clock, Minus, Plus, ScanBarcode, ShoppingBasket, Trash2, X } from 'lucide-react';
import {
  basketLimits,
  quote,
  demand,
  type Receipt,
  findSku,
  matches,
  type Hold,
  type Line,
  type Sku,
} from '@card/contracts';
import { Dialog, date, Empty, Heading, Problem, usd, useStore } from './ui';
import { ShiftControl } from './shifts';
import { TenderDialog, type CounterAttempt } from './tender';
import { loadCheckout } from './checkout-storage';
import { ProductLabel, description } from './items';

export function Register() {
  const { data, mutate, notify, refresh, modal } = useStore();
  const [basket, setBasket] = useState<Line[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const slot = 'cc.sale.' + [data.retailer.id, data.member.id, data.locationId].join('.');
  const [pending, track] = useState<CounterAttempt | null>(() => loadCheckout(slot, null));
  useEffect(() => {
    const update = (e: StorageEvent) => {
      if (e.key === slot) track(loadCheckout(slot, null));
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [slot]);
  const keys = useRef(new Map<string, string>());
  const scan = useRef<HTMLInputElement>(null);
  const sellable = data.items.filter((i) => i.kind !== 'single');
  const items = sellable.filter((i) => matches(i, search));
  const byId = new Map(sellable.map((i) => [i.id, i]));
  const shortages = demand(basket, byId).filter((x) => x.quantity > byId.get(x.skuId)!.available);
  const total = basket.reduce((s, l) => s + data.counterCents[l.skuId] * l.quantity, 0);
  useEffect(() => {
    if (!data.holds.length) return;
    const until = new Date(data.holds[0].expiresAt).getTime() - Date.now();
    const t = setTimeout(() => void refresh(), Math.max(1000, until + 200));
    return () => clearTimeout(t);
  }, [data.holds, refresh]);
  function change(item: Sku, delta: number) {
    if (busy) return;
    const quantity = (basket.find((x) => x.skuId === item.id)?.quantity ?? 0) + delta;
    if (
      quantity > basketLimits.perSku ||
      (delta > 0 && quantity === 1 && basket.length >= basketLimits.lines)
    ) {
      setError('Use up to 100 products and 9,999 of each item per sale.');
      return;
    }
    if (delta > 0 && quantity > item.available) {
      setError('Only ' + item.available + ' available for ' + item.code + '.');
      return;
    }
    setError('');
    setBasket((current) => [
      ...current.filter((x) => x.skuId !== item.id),
      ...(quantity > 0 ? [{ skuId: item.id, quantity }] : []),
    ]);
  }
  function confirm(hold?: Hold) {
    const terms =
      pending?.body.quote ??
      quote(
        (hold?.items ?? basket).map((l) => ({ ...l, priceCents: data.counterCents[l.skuId] })),
        data.taxBps,
      );
    modal(
      <TenderDialog
        quote={terms}
        slot={slot}
        started={pending}
        onAttempt={track}
        holdId={pending?.body.holdId ?? hold?.id}
        onPaid={(receipt) => {
          if (!hold && !pending?.body.holdId) setBasket([]);
          modal(<TestReceipt receipt={receipt} />);
        }}
      />,
    );
  }
  async function act(action: 'hold' | 'release', hold?: Hold) {
    if (busy) return;
    setBusy(true);
    setError('');
    const body = action === 'release' ? {} : { locationId: data.locationId, items: basket };
    const identity = JSON.stringify({ action, id: hold?.id, body });
    const key = keys.current.get(identity) ?? crypto.randomUUID();
    keys.current.set(identity, key);
    try {
      if (action === 'release')
        await mutate('/holds/' + hold!.id + '/release', body, { key, message: 'Stock released' });
      else {
        await mutate('/holds', body, { key });
        setBasket([]);
        notify('Stock held for 15 minutes');
      }
      keys.current.delete(identity);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (pending)
    return (
      <div className="stack">
        <Heading title="Register" description="One counter sale is awaiting confirmation." />
        <section className="card section stack">
          <h2>Check the original sale</h2>
          <p>
            {usd(pending.body.quote.totalCents)} · {pending.body.tender.method} ·{' '}
            {pending.body.items.reduce((n, i) => n + i.quantity, 0)} units
          </p>
          <p>
            Resume with the original price and tender before starting another checkout. The sale may have
            been saved already.
          </p>
          <div>
            <button className="button primary" onClick={() => confirm()}>
              Resume checkout
            </button>
          </div>
        </section>
      </div>
    );
  return (
    <div className="stack">
      <Heading
        title="Register"
        description="Use an online test basket or issue stock for a disconnected shift."
      >
        <ShiftControl />
      </Heading>
      <div className="register">
        <section className="card section">
          <div className="search">
            <ScanBarcode />
            <input
              ref={scan}
              aria-label="Scan at register"
              placeholder="Scan barcode or find a product"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                const found = findSku(sellable, e.currentTarget.value);
                if (!found) {
                  setError('Scan an exact code or select a result.');
                  return;
                }
                change(found, 1);
                setSearch('');
              }}
            />
            {search && (
              <button className="icon" aria-label="Clear" onClick={() => setSearch('')}>
                <X />
              </button>
            )}
          </div>
          <div className="saleOptions">
            {items.slice(0, 60).map((i) => (
              <button
                className="row"
                aria-label={'Add ' + description(i) + ' · ' + i.code}
                key={i.id}
                disabled={busy || !i.available}
                onClick={() => change(i, 1)}
              >
                <ProductLabel compact item={i} />
                <div className="price">
                  <b>{usd(data.counterCents[i.id])}</b>
                  <small>{i.available} left</small>
                </div>
                <Plus />
              </button>
            ))}
          </div>
          {!items.length && <Empty title="No matching products" />}
          {items.length > 60 && <p>Search to show more products.</p>}
        </section>
        <div className="stack basketColumn">
          <section className="card section stack">
            <div className="sectionBar">
              <h2>Basket</h2>
              {basket.length > 0 && (
                <button
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    setBasket([]);
                    setError('');
                  }}
                >
                  Clear
                </button>
              )}
            </div>
            {!basket.length && (
              <Empty title="Your basket is empty">
                <ShoppingBasket size={24} />
                <p>Scan or select a product.</p>
              </Empty>
            )}
            {basket.map((line) => {
              const item = byId.get(line.skuId)!;
              return (
                <div className="basketLine" key={line.skuId}>
                  <div>
                    <b>{description(item)}</b>
                    <strong>{usd(data.counterCents[item.id] * line.quantity)}</strong>
                  </div>
                  <div>
                    <div className="stepper">
                      <button
                        className="icon"
                        aria-label={'Decrease ' + item.code}
                        disabled={busy}
                        onClick={() => change(item, -1)}
                      >
                        {line.quantity === 1 ? <Trash2 /> : <Minus />}
                      </button>
                      {line.quantity}
                      <button
                        className="icon"
                        aria-label={'Increase ' + item.code}
                        disabled={busy}
                        onClick={() => change(item, 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                    <small>
                      {item.code} · {usd(data.counterCents[item.id])} each
                    </small>
                  </div>
                </div>
              );
            })}
            <hr />
            <div className="sectionBar total">
              <b>Subtotal</b>
              <b>{usd(total)}</b>
            </div>
            {shortages.length > 0 && (
              <Problem
                text={
                  'Shared stock limit: ' +
                  shortages
                    .map(
                      (x) =>
                        byId.get(x.skuId)!.code +
                        ' needs ' +
                        x.quantity +
                        ', ' +
                        byId.get(x.skuId)!.available +
                        ' available',
                    )
                    .join(', ')
                }
              />
            )}
            <Problem text={error} />
            <button
              className="button primary"
              disabled={!basket.length || busy || !!shortages.length}
              onClick={() => confirm()}
            >
              Checkout
            </button>
            <button
              className="button"
              disabled={!basket.length || busy || !!shortages.length}
              onClick={() => act('hold')}
            >
              <Clock />
              Hold for 15 min
            </button>
          </section>
          {data.holds.length > 0 && (
            <section className="card section">
              <h2>My holds</h2>
              {data.holds.map((h) => (
                <div key={h.id} className="hold">
                  <small>Expires {date(h.expiresAt, data.retailer.timezone)}</small>
                  {h.items.map((l) => (
                    <p key={l.skuId}>
                      {l.quantity} × {description(byId.get(l.skuId)!)} · {byId.get(l.skuId)!.code}
                    </p>
                  ))}
                  <b>{usd(h.items.reduce((a, l) => a + l.quantity * data.counterCents[l.skuId], 0))}</b>
                  <div className="actions">
                    <button className="button small primary" disabled={busy} onClick={() => confirm(h)}>
                      Sell held items
                    </button>
                    <button className="button small" disabled={busy} onClick={() => act('release', h)}>
                      Release
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function TestReceipt({ receipt: r }: { receipt: Receipt }) {
  const { data, close } = useStore();
  return (
    <Dialog
      title={'Test receipt #' + r.id.slice(0, 8).toUpperCase()}
      subtitle="Inventory updated. No payment collected."
    >
      <div className="stack">
        <div>
          <b>
            {data.retailer.name} · {r.location}
          </b>
          <small>
            {date(r.createdAt, data.retailer.timezone)} · {r.actor}
          </small>
        </div>
        <div>
          {r.lines.map((l) => (
            <div className="row" key={l.skuId}>
              <div className="grow">
                <b>
                  {l.name} · {l.variant}
                </b>
                <small>
                  {l.code} · {l.quantity} × {usd(l.priceCents)}
                </small>
              </div>
              <b>{usd(l.priceCents * l.quantity)}</b>
            </div>
          ))}
        </div>
        {r.checkout && (
          <div className="totalsBlock">
            <div>
              <span>Test tax</span>
              <b>{usd(r.checkout.taxCents)}</b>
            </div>
            {r.checkout.shippingCents > 0 && (
              <div>
                <span>Shipping</span>
                <b>{usd(r.checkout.shippingCents)}</b>
              </div>
            )}
            {r.checkout.cashCents !== null && (
              <>
                <div>
                  <span>Cash received</span>
                  <b>{usd(r.checkout.cashCents)}</b>
                </div>
                <div>
                  <span>Change</span>
                  <b>{usd(r.checkout.changeCents)}</b>
                </div>
              </>
            )}
          </div>
        )}
        <hr />
        <div className="sectionBar total">
          <b>Test total</b>
          <b>{usd(r.totalCents)}</b>
        </div>
        <button className="button" onClick={() => window.print()}>
          Print test receipt
        </button>
        <button className="button primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
export function Sales() {
  const { data, modal } = useStore();
  return (
    <div className="stack">
      <p>The latest 100 test receipts for this location.</p>
      <section className="card section">
        {data.receipts.length === 0 && (
          <Empty title="No test sales yet">
            <p>Use the register to complete a test sale.</p>
          </Empty>
        )}
        {data.receipts.map((r) => (
          <button key={r.id} className="row" onClick={() => modal(<TestReceipt receipt={r} />)}>
            <span className="grow">
              <b>#{r.id.slice(0, 8).toUpperCase()}</b>
              <small>
                {date(r.createdAt, data.retailer.timezone)} · {r.actor}
              </small>
            </span>
            <span>{r.lines.reduce((sum, l) => sum + l.quantity, 0)} units</span>
            <b>{usd(r.totalCents)}</b>
          </button>
        ))}
      </section>
    </div>
  );
}
