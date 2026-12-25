'use client';
import { privatePreview } from '../mode';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Cloud,
  CloudOff,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  ScanBarcode,
} from 'lucide-react';
import {
  deviceQuote,
  findSku,
  issuedAvailability,
  matches,
  parsePrice,
  type Line,
  type Ticket,
  type ShiftDetails,
} from '@card/contracts';
import { Empty, Mark, optionalAmount, Problem, usd } from '../ui';
import { ProductLabel } from '../items';
import {
  activeScope,
  addTicket,
  finishSales,
  prepareOfflineShell,
  readDevice,
  registerRequest,
  sendTickets,
  salesLock,
  type Device,
} from './store';

export default function Till() {
  const [state, install] = useState<Device>(),
    [ready, load] = useState(false);
  const [online, connect] = useState(false),
    [cached, setCached] = useState(false);
  const [error, report] = useState(''),
    [syncError, setSyncError] = useState('');
  const [scope, selectScope] = useState(''),
    [search, filter] = useState('');
  const [basket, update] = useState<Line[]>([]),
    [cash, setCash] = useState(''),
    [card, setCard] = useState(false);
  const [closing, close] = useState(false),
    [count, setCount] = useState('');
  const [last, receipt] = useState<Ticket>(),
    [busy, setBusy] = useState(false);
  const [drawer, details] = useState<ShiftDetails>();
  const syncing = useRef(false),
    processing = useRef(false);
  const scanner = useRef<HTMLInputElement>(null);
  const data = state?.stage === 'active' ? state.data : null;
  const key = state?.key;
  const currentKey = useRef<string | undefined>(undefined);
  const [denied, deny] = useState(false);
  const locked = denied || (state?.stage === 'active' && state.locked);
  // Apply identity and transient controls in the same render, before computing prices.
  function set(record: Device | undefined) {
    const next = record?.stage === 'active' ? record.key : undefined;
    if (currentKey.current !== next) {
      currentKey.current = next;
      update([]);
      setCash('');
      setCard(false);
      close(false);
      setCount('');
      receipt(undefined);
      filter('');
      details(undefined);
      report('');
      setSyncError('');
      deny(false);
    }
    install(record);
  }
  useEffect(() => {
    let active = true;
    const local = activeScope();
    if (local) selectScope(local);
    const refresh = async () => {
      if (!active) return;
      if (!local || local !== activeScope()) {
        set(undefined);
        receipt(undefined);
        load(true);
        return;
      }
      try {
        const stored = await readDevice(local);
        if (active) {
          set(stored);
          load(true);
        }
      } catch (e) {
        if (active) {
          report((e as Error).message);
          load(true);
        }
      }
    };
    const offline = () => connect(false);
    const online = () => {
      connect(true);
      void prepareOfflineShell()
        .then(() => {
          if (active) setCached(true);
        })
        .catch(() => {
          if (active) setCached(false);
        });
    };
    const changed = (e: StorageEvent) => {
      if (e.key === 'cc.deviceScope' || e.key === 'cc.deviceChanged') void refresh();
    };
    if (navigator.onLine) online();
    else if ('caches' in window) void caches.match('/till').then((result) => setCached(!!result));
    void refresh();
    window.addEventListener('storage', changed);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    window.addEventListener('pageshow', refresh);
    return () => {
      active = false;
      window.removeEventListener('storage', changed);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  async function sync() {
    if (!scope || !key || !data || syncing.current || !navigator.onLine) return;
    syncing.current = true;
    try {
      const result = await sendTickets(scope, key);
      if (activeScope() !== scope || currentKey.current !== key) return;
      setSyncError('');
      if (result?.stage === 'active') {
        const response = await registerRequest(key + '/status', {
          headers: { 'x-card-context': scope, 'x-card-device': result.proof },
        });
        if (!response.ok)
          throw Object.assign(
            Error('Choose the original operator in the workspace to continue syncing.'),
            { status: response.status },
          );
        const verified: ShiftDetails = await response.json();
        if (currentKey.current !== key || activeScope() !== scope) return;
        if (result.locked) {
          const latest = await salesLock(scope, key, { verifiedAt: result.denialVersion ?? 0 });
          if (latest?.stage !== 'active' || latest.key !== key || latest.locked) return;
        }
        if (currentKey.current === key) {
          details(verified);
          deny(false);
        }
      }
    } catch (e) {
      if (currentKey.current !== key || activeScope() !== scope) return;
      if ([400, 401, 403, 404, 409].includes((e as { status?: number }).status ?? 0)) {
        deny(true);
        try {
          await salesLock(scope, key, 'deny');
        } catch {
          setSyncError('Cannot save the lock. Keep the device offline and reconcile.');
          return;
        }
      }
      setSyncError(
        e instanceof TypeError
          ? 'Connection interrupted. Receipts are saved on this device.'
          : (e as Error).message,
      );
    } finally {
      if (scope === activeScope())
        try {
          set(await readDevice(scope));
        } catch {
          setSyncError('Cannot read device storage.');
        }
      syncing.current = false;
    }
  }
  const ack = data?.ack,
    sequence = data?.progress.sequence,
    sealed = !!data?.sealed;
  useEffect(() => {
    if (!online || !key) return;
    void sync();
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') void sync();
    }, 15000);
    return () => clearInterval(tick);
  }, [key, online, sequence, ack, sealed]);

  if (!ready)
    return (
      <main className="loading" data-card-till="static">
        <Mark />
      </main>
    );
  if (!state || state.stage !== 'active' || !data) {
    const result = state?.stage === 'closed' ? state.result : null;
    return (
      <main className="login">
        <section className="card section stack">
          <Mark />
          {privatePreview && <small>Private preview · Test transactions only</small>}
          <h1>{result ? 'Shift closed' : 'No local shift'}</h1>
          {result ? (
            <div className="totalsBlock">
              <div>
                <span>Expected</span>
                <b>{usd(result.expectedCents)}</b>
              </div>
              <div>
                <span>Counted</span>
                <b>{usd(result.countedCents)}</b>
              </div>
              <div>
                <span>Variance</span>
                <b>{usd(result.varianceCents)}</b>
              </div>
            </div>
          ) : (
            <p>Open a shift from Register using the same browser and operator.</p>
          )}
          <Problem text={error} />
          <a href="/" className="button primary">
            Return to workspace
          </a>
        </section>
      </main>
    );
  }
  const products = issuedAvailability(data),
    shift = data.shift;
  const price = deviceQuote(shift, basket),
    due = price.totalCents;
  const remaining = products.filter((i) => matches(i, search));
  const status = data.tickets.length - data.ack;
  function add(skuId: string, delta = 1) {
    if (processing.current) return;
    const current = basket.find((i) => i.skuId === skuId);
    const quantity = (current?.quantity ?? 0) + delta;
    if (quantity > products.find((i) => i.id === skuId)!.available) {
      report('Quantity exceeds stock issued to this register.');
      return;
    }
    if (!current && basket.length >= 100) {
      report('Use up to 100 different items.');
      return;
    }
    const next = basket.filter((i) => i.skuId !== skuId);
    if (quantity > 0) next.push({ skuId, quantity });
    update(next);
    report('');
    setCash('');
    filter('');
    receipt(undefined);
  }
  async function sell() {
    if (locked || processing.current || !data || !key || !basket.length) return;
    processing.current = true;
    setBusy(true);
    report('');
    try {
      const tender: Ticket['tender'] = card
        ? { method: 'card', simulation: 'pending' }
        : { method: 'cash', cashCents: cash ? parsePrice(cash) : due };
      const ticket: Ticket = {
        shiftId: key,
        operationId: crypto.randomUUID(),
        sequence: data.progress.sequence + 1,
        soldAt: new Date().toISOString(),
        items: basket,
        quote: price,
        tender,
      };
      const saved = await addTicket(scope, key, ticket);
      set(saved);
      receipt(ticket);
      update([]);
      setCash('');
      setCard(false);
      filter('');
      scanner.current?.focus();
    } catch (e) {
      report((e as Error).message);
    } finally {
      processing.current = false;
      setBusy(false);
    }
  }
  const closeReady =
    online &&
    !syncError &&
    !status &&
    drawer?.sequence === sequence &&
    !drawer?.outstanding &&
    !basket.length;
  return (
    <main className="tillPage">
      <header className="tillHeader">
        <a className="button" href="/" aria-label="Workspace">
          <ArrowLeft />
          Workspace
        </a>
        <div className="grow">
          <b>{shift.retailer}</b>
          <small>
            {shift.location} · {shift.cashier}
          </small>
        </div>
        <span className={'network ' + (online ? 'online' : '')}>
          {online ? <Cloud size={17} /> : <CloudOff size={17} />}
          {online ? 'Online' : 'Offline'}
        </span>
      </header>
      <div className="stack">
        <div className="heading">
          <div>
            <h1>{shift.name}</h1>
            <p>
              {privatePreview ? 'Private preview · ' : ''}Training shift ·{' '}
              {cached ? 'Offline reload ready' : 'Keep this tab open until offline reload is ready'}
            </p>
          </div>
          <div className="actions">
            <button className="button" onClick={() => void sync()} disabled={!online}>
              <RefreshCw />
              {status ? 'Sync ' + status : 'Sync now'}
            </button>
            {!sealed && !locked && (
              <button
                className="button"
                onClick={() => {
                  close(!closing);
                  receipt(undefined);
                  report('');
                }}
              >
                {closing ? 'Back to sale' : 'Close shift'}
              </button>
            )}
          </div>
        </div>
        <div className="tillNotice">
          <span>
            {data.progress.sequence} receipts · <b>{status} unsent</b>
          </span>
          <span>
            {shift.reader ? 'Reader simulation · pending only' : 'Cash only'} ·{' '}
            {data.progress.remaining.reduce((sum, u) => sum + u.quantity, 0)} units left
          </span>
        </div>
        <Problem text={syncError} />
        {locked ? (
          <section className="card section stack">
            <h2>Sales locked</h2>
            <p>
              The server could not verify this operator or shift. Your device receipts are preserved.
              Open the workspace with the original operator and sync before taking another payment.
            </p>
          </section>
        ) : sealed ? (
          <section className="card section stack">
            <h2>Shift sealed</h2>
            <p>
              Sales are locked. Keep this browser profile and sync again to confirm the closing count.
            </p>
          </section>
        ) : closing ? (
          <section className="card section stack">
            <h2>Count cash</h2>
            <p>
              Opening {usd(shift.openingCents)} · Cash sales {usd(data.progress.cashSalesCents)}
              {drawer ? ' · Expected ' + usd(drawer.expectedCents) : ''}
            </p>
            {!!drawer?.outstanding && (
              <p>Resolve {drawer.outstanding} outstanding payments in Orders, then sync again.</p>
            )}
            {!closeReady && (
              <p>Clear the basket, reconnect and confirm all payments and receipts before closing.</p>
            )}
            <label>
              Counted cash (USD)
              <input inputMode="decimal" value={count} onChange={(e) => setCount(e.target.value)} />
            </label>
            <Problem text={error} />
            <button
              className="button primary"
              disabled={!closeReady || !count}
              onClick={async () => {
                try {
                  set(await finishSales(scope, state.key, parsePrice(count), data.progress.sequence));
                } catch (e) {
                  report((e as Error).message);
                }
              }}
            >
              Confirm count & close
            </button>
          </section>
        ) : (
          <div className="register">
            <section className="card section">
              <div className="search">
                <ScanBarcode />
                <input
                  ref={scanner}
                  aria-label="Scan issued stock"
                  autoComplete="off"
                  placeholder="Scan or search issued stock"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const sku = findSku(products, e.currentTarget.value);
                      if (sku) add(sku.id);
                      else report('Scan an exact code or select an item.');
                    }
                  }}
                />
              </div>
              <div className="saleOptions">
                {remaining.map((item) => (
                  <button
                    type="button"
                    disabled={busy || !item.available}
                    className="row"
                    key={item.id}
                    aria-label={'Add issued ' + item.code}
                    onClick={() => add(item.id)}
                  >
                    <ProductLabel item={item} compact />
                    <div className="price">
                      <b>{usd(item.priceCents)}</b>
                      <small>{item.available} left</small>
                    </div>
                    <Plus />
                  </button>
                ))}
              </div>
              {!remaining.length && <Empty title="No issued products match" />}
            </section>
            <div className="stack">
              <section className="card section stack">
                <div className="sectionBar">
                  <h2>Basket</h2>
                  {basket.length > 0 && (
                    <button
                      className="link"
                      onClick={() => {
                        update([]);
                        setCash('');
                        report('');
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                {basket.length === 0 ? (
                  <p>Scan a barcode or select an issued product.</p>
                ) : (
                  basket.map((line) => {
                    const item = products.find((p) => p.id === line.skuId)!;
                    return (
                      <div key={line.skuId}>
                        <b>{item.name}</b>
                        <small>
                          {item.code} · {usd(item.priceCents)} each
                        </small>
                        <div className="stepper">
                          <button
                            className="icon"
                            aria-label={'Remove one ' + item.code}
                            onClick={() => add(item.id, -1)}
                          >
                            <Minus />
                          </button>
                          {line.quantity}
                          <button
                            className="icon"
                            aria-label={'Add one ' + item.code}
                            onClick={() => add(item.id)}
                          >
                            <Plus />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
                <div className="sectionBar">
                  <b>Due with test tax</b>
                  <b>{usd(due)}</b>
                </div>
                {shift.reader && (
                  <label className="checkLine">
                    <input type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} />
                    Simulate pending card
                  </label>
                )}
                {card ? (
                  <p>Test only. Collection remains pending until explicitly resolved in Orders.</p>
                ) : (
                  <label>
                    Cash received (USD)
                    <input
                      inputMode="decimal"
                      value={cash}
                      onChange={(e) => setCash(e.target.value)}
                      placeholder={optionalAmount(due)}
                    />
                    <small>Leave blank for exact change.</small>
                  </label>
                )}
                <Problem text={error} />
                <button
                  className="button primary"
                  disabled={busy || !basket.length}
                  onClick={() => void sell()}
                >
                  {card ? 'Record pending test card' : 'Record test cash'}
                </button>
              </section>
              {!!data.tickets.length && (
                <section className="card section">
                  <h2>Device receipts</h2>
                  {data.tickets
                    .slice()
                    .reverse()
                    .map((t) => (
                      <button className="row" key={t.operationId} onClick={() => receipt(t)}>
                        <div className="grow">
                          <b>Receipt #{t.sequence}</b>
                          <small>
                            {t.tender.method === 'card' ? 'Card · check Orders' : 'Cash'} ·{' '}
                            {t.sequence <= data.ack ? 'Sent' : 'Unsent'}
                          </small>
                        </div>
                        <b>{usd(t.quote.totalCents)}</b>
                      </button>
                    ))}
                </section>
              )}
            </div>
          </div>
        )}
        {last && !locked && (
          <section className="card section stack deviceReceipt" role="status">
            <div className="sectionBar">
              <h2>
                <Check size={16} /> Saved on device · #{last.sequence}
              </h2>
              <button className="button" onClick={() => window.print()}>
                <Printer />
                Print
              </button>
            </div>
            <small>
              {shift.retailer} · {shift.name} · {new Date(last.soldAt).toLocaleString()} · Test receipt
            </small>
            {last.quote.lines.map((line) => (
              <div key={line.skuId}>
                {products.find((i) => i.id === line.skuId)?.code} · {line.quantity} ×{' '}
                {usd(line.priceCents)}
              </div>
            ))}
            <b>
              Total {usd(last.quote.totalCents)} ·{' '}
              {last.tender.method === 'cash'
                ? 'Change ' + usd(last.tender.cashCents - last.quote.totalCents)
                : 'Recorded pending · check Orders'}
            </b>
          </section>
        )}
      </div>
    </main>
  );
}
