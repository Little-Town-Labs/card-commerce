'use client';
import { privatePreview } from '../../mode';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Check,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShoppingBag,
  Sparkle,
  Truck,
  X,
} from 'lucide-react';
import {
  basketLimits,
  kindLabels,
  quote,
  testBuyers,
  testDestinations,
  totals,
  type GuestInput,
  type GuestOrder,
  type Line,
  type Shop,
  type ShopItem,
} from '@card/contracts';
import { ArtTile, colors } from '../../art';
import { Empty, Problem, Select, usd } from '../../ui';
import { loadCheckout, replaceCheckout } from '../../checkout-storage';
import './shop.css';

type Address = { orderId: string; proof: string };
type CartRecord = { items: Line[]; receipt?: Address; pending?: Address & { input: GuestInput } };
type Panel = 'cart' | 'order' | 'checkout' | 'detail';
const sections = ['All products', 'Sealed', 'Accessories', 'Bundles'] as const;
function matches(item: ShopItem, section: string, search: string) {
  const kind =
    item.kind === 'bundle'
      ? 'Bundles'
      : ['sleeves', 'accessory'].includes(item.kind)
        ? 'Accessories'
        : 'Sealed';
  return (
    (section === 'All products' || kind === section) &&
    [item.name, item.code, item.collection, item.variant, kindLabels[item.kind]]
      .join(' ')
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );
}
function Hero({ site }: { site: Shop }) {
  return (
    <section className="shopHero">
      <div className="heroCopy">
        <span className="eyebrow">
          <Sparkle size={14} fill="currentColor" /> Trading card shop
        </span>
        <h1>{site.headline}</h1>
        <p>Sealed packs, decks and accessories.</p>
        <a className="shopButton bright" href="#shop-catalog">
          Browse the shop <ArrowRight size={17} />
        </a>
      </div>
      <div className="orbit" aria-hidden>
        <div />
        <div />
        <div />
      </div>
      <div className="packFan" aria-hidden>
        <ArtTile kind="pack" art="Ocean" size={260} />
        <ArtTile kind="pack" art="Ember" size={260} />
        <ArtTile kind="pack" art="Violet" size={280} />
        <Sparkle className="spark1" fill="#fbefad" />
        <Sparkle className="spark2" fill="white" />
      </div>
    </section>
  );
}
function ProductArt({ item }: { item: ShopItem }) {
  return (
    <div className="productArt" style={{ backgroundColor: colors[item.art][1] + '0d' }}>
      <ArtTile art={item.art} kind={item.kind} size={190} />
      {!item.inStock && <span className="soldOut">Sold out</span>}
    </div>
  );
}
function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="shopSheet"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" className="icon" onClick={close}>
          <X />
        </button>
      </header>
      <div className="sheetBody">{children}</div>
    </dialog>
  );
}
function Confirmation({ receipt: r, refresh }: { receipt: GuestOrder; refresh: () => void }) {
  return (
    <>
      <section className="shopConfirmation">
        <PackageCheck size={34} />
        <div>
          <b>{r.status}</b>
          <p>
            Test order #{r.id.slice(0, 8).toUpperCase()} ·{' '}
            {r.delivery === 'pickup' ? 'Pickup' : 'Shipping'}
          </p>
        </div>
      </section>
      <p>No payment collected. No goods will be shipped or held for pickup.</p>
      <div>
        {r.lines.map((line) => (
          <div key={line.code} className="row">
            <div className="grow">
              <b>{line.name}</b>
              <small>
                {line.variant} · {line.quantity} × {usd(line.priceCents)}
              </small>
              {!!(line.handed + line.staged + line.canceled + line.returned) && (
                <small>
                  {line.handed} handed over · {line.staged} ready · {line.canceled} canceled ·{' '}
                  {line.returned} returned
                </small>
              )}
            </div>
            <b>{usd(line.priceCents * line.quantity)}</b>
          </div>
        ))}
      </div>
      {r.tracking.map((t, i) => (
        <p key={i}>
          {t.carrier} · {t.tracking}
        </p>
      ))}
      <div className="totalsBlock">
        <div>
          <span>Test tax</span>
          <b>{usd(r.taxCents)}</b>
        </div>
        <div>
          <span>Delivery</span>
          <b>{usd(r.shippingCents)}</b>
        </div>
        {!!r.refundedCents && (
          <div>
            <span>Refunded</span>
            <b>{usd(r.refundedCents)}</b>
          </div>
        )}
        <div className="amountDue">
          <span>Net total</span>
          <b>{usd(r.totalCents - r.refundedCents)}</b>
        </div>
      </div>
      <button className="shopButton" onClick={refresh}>
        Refresh status
      </button>
    </>
  );
}

const newProof = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  );
export default function ShopPage() {
  const slug = useParams<{ slug: string }>()?.slug;
  if (!slug) return null;
  return <ShopView key={slug} slug={slug} />;
}
function ShopView({ slug }: { slug: string }) {
  const path = '/api/shops/' + encodeURIComponent(slug),
    storage = 'cc.shop.' + slug;
  const [site, load] = useState<Shop>();
  const [panel, show] = useState<Panel | null>(null),
    [detail, inspect] = useState<ShopItem>();
  const [query, search] = useState(''),
    [section, choose] = useState<string>(sections[0]);
  const [cart, setCart] = useState<CartRecord>({ items: [] }),
    [order, setOrder] = useState<GuestOrder>();
  const [method, selectMethod] = useState<'pickup' | 'shipping'>('pickup');
  const [buyer, alias] = useState<GuestInput['buyer']>(testBuyers[0]);
  const [destination, deliver] = useState<(typeof testDestinations)[number]>(testDestinations[0]);
  const [busy, lock] = useState(false),
    [error, report] = useState(''),
    [unavailable, disable] = useState(false);
  async function persist(next: CartRecord, expected: CartRecord = cart) {
    try {
      const result = await replaceCheckout<CartRecord>(storage, { items: [] }, expected, next);
      setCart(result.current);
      if (result.changed) return true;
      if (result.current.pending) show('checkout');
      else if (result.current.receipt && result.current.receipt.orderId !== expected.receipt?.orderId)
        await recent(result.current.receipt);
      else {
        report('Your basket changed in another tab. Review the updated items.');
        show('cart');
      }
      return false;
    } catch {
      report('Checkout needs Web Locks and local storage. Use a supported browser to save your order.');
      return false;
    }
  }
  async function refresh() {
    const response = await fetch(path, {
      cache: 'no-store',
      credentials: privatePreview ? 'same-origin' : 'omit',
      redirect: 'error',
    });
    if (!response.ok) {
      disable(true);
      return;
    }
    const data: Shop = await response.json();
    load(data);
    disable(false);
    document.title = data.name + ' · Shop';
  }
  async function recent(address: Address) {
    report('');
    try {
      const response = await fetch(path + '/orders/' + address.orderId, {
        credentials: privatePreview ? 'same-origin' : 'omit',
        redirect: 'error',
        cache: 'no-store',
        headers: { 'x-order-proof': address.proof },
      });
      if (!response.ok) throw Error('This confirmation is unavailable.');
      setOrder(await response.json());
      show('order');
    } catch (e) {
      report((e as Error).message);
    }
  }
  useEffect(() => {
    const syncCart = (event?: StorageEvent) => {
      if (event && event.key !== storage) return;
      try {
        const record = loadCheckout<CartRecord>(storage, { items: [] });
        if (!Array.isArray(record.items)) throw Error();
        setCart(record);
        if (record.pending) show('checkout');
        else if (event) {
          show(null);
          report('Basket updated in another tab.');
        }
      } catch {
        report('Local basket storage is unavailable.');
      }
    };
    syncCart();
    window.addEventListener('storage', syncCart);
    void refresh().catch(() => disable(true));
    return () => window.removeEventListener('storage', syncCart);
  }, [path, storage]);
  if (unavailable)
    return (
      <main className="loading">
        <h1>Shop unavailable</h1>
        <p>Check the address or try again later.</p>
        <button className="button" onClick={() => window.location.reload()}>
          Retry
        </button>
      </main>
    );
  if (!site)
    return (
      <main className="loading" role="status">
        Opening shop…
      </main>
    );
  const index = new Map(site.items.map((i) => [i.id, i]));
  const display = site.items.filter((item) => matches(item, section, query));
  const count = cart.items.reduce((s, l) => s + l.quantity, 0);
  const lines = cart.items.map((l) => ({ ...l, priceCents: index.get(l.skuId)?.priceCents ?? 0 }));
  const missing = lines.some((l) => !index.get(l.skuId)?.inStock);
  const shipping = panel === 'checkout' && method === 'shipping' ? site.shippingCents : 0;
  const calc = totals(lines, site.taxBps, shipping);
  function change(skuId: string, delta: number) {
    if (cart.pending || busy) {
      show('checkout');
      return;
    }
    const prev = cart.items.find((l) => l.skuId === skuId);
    if (!prev && cart.items.length >= basketLimits.lines) {
      report('Basket is full. Complete this order before adding another item.');
      return;
    }
    const quantity = (prev?.quantity ?? 0) + delta;
    if (quantity > basketLimits.perSku) return;
    const items = cart.items.filter((l) => l.skuId !== skuId);
    if (quantity > 0) items.push({ skuId, quantity });
    report('');
    void persist({ ...cart, items });
  }
  function openBasket() {
    report('');
    show(cart.pending ? 'checkout' : 'cart');
  }
  async function purchase() {
    if (!site || busy) return;
    const pending = cart.pending ?? {
      orderId: crypto.randomUUID(),
      proof: newProof(),
      input: {
        items: cart.items,
        quote: quote(lines, site.taxBps, shipping),
        version: site.version,
        buyer,
        delivery: method,
        destination: method === 'shipping' ? destination : null,
      },
    };
    const active = { ...cart, pending };
    lock(true);
    report('');
    try {
      if (!(await persist(active))) return;
      const response = await fetch(path + '/checkout', {
        method: 'POST',
        credentials: privatePreview ? 'same-origin' : 'omit',
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          'x-card-action': '1',
          'x-order-proof': pending.proof,
          'idempotency-key': pending.orderId,
        },
        body: JSON.stringify(pending.input),
      });
      if (!response.ok) {
        if (response.status === 409 || response.status === 400) {
          if (!(await persist({ ...cart, pending: undefined }, active))) return;
          show('cart');
          report(
            'Availability or pricing changed. Check quantities and review your basket before retrying.',
          );
          await refresh();
        } else report('Cannot confirm the result. Retry to check the same purchase.');
        return;
      }
      const receipt: GuestOrder = await response.json();
      if (
        !(await persist({ items: [], receipt: { orderId: receipt.id, proof: pending.proof } }, active))
      )
        return;
      setOrder(receipt);
      show('order');
      await refresh().catch(() => {});
    } catch {
      report('Connection interrupted. Retry this checkout to confirm the same order.');
    } finally {
      lock(false);
    }
  }
  return (
    <main className={'storeShop theme-' + site.theme}>
      <div className="previewStrip">
        {privatePreview ? 'Private preview' : 'Local store preview'} · Test orders only
      </div>
      <header className="shopNav shopWidth">
        <a className="merchant" href={'/shop/' + site.slug}>
          <span>
            <Sparkle fill="currentColor" />
          </span>
          {site.name}
        </a>
        <div className="navTools">
          {cart.receipt && <button onClick={() => void recent(cart.receipt!)}>My order</button>}
          <button className="bagButton" onClick={openBasket} aria-label={'Basket, ' + count + ' items'}>
            <ShoppingBag size={19} />
            <span>Basket</span>
            <b>{count}</b>
          </button>
        </div>
      </header>
      {!panel && <Problem text={error} />}
      <div className="shopWidth">
        <Hero site={site} />
        <div className="shopPerks">
          <div>
            <Truck />
            US shipping · {usd(site.shippingCents)}
          </div>
          <div>
            <MapPin />
            Free pickup · {site.location}
          </div>
        </div>
        <section id="shop-catalog">
          <div className="shopToolbar">
            <h2>Shop the collection</h2>
            <div className="search">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                aria-label="Search the shop"
                placeholder="Search products"
              />
            </div>
          </div>
          <div className="shopFilters">
            {sections.map((k) => (
              <button key={k} aria-pressed={section === k} onClick={() => choose(k)}>
                {k}
              </button>
            ))}
          </div>
          <div className="productGrid">
            {display.map((i) => (
              <article key={i.id}>
                <button
                  className="shopProduct"
                  aria-label={'View ' + i.name + ' ' + i.code}
                  onClick={() => {
                    inspect(i);
                    show('detail');
                  }}
                >
                  <ProductArt item={i} />
                  <small>
                    {i.collection} · {kindLabels[i.kind]}
                  </small>
                  <h3>{i.name}</h3>
                  <p>{i.variant === 'Standard' ? i.code : i.variant}</p>
                </button>
                <div className="shopPrice">
                  <b>{usd(i.priceCents)}</b>
                  <button
                    disabled={!i.inStock}
                    className="shopAdd"
                    aria-label={'Add ' + i.code}
                    onClick={() => {
                      change(i.id, 1);
                      openBasket();
                    }}
                  >
                    <Plus size={17} />
                    Add
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!display.length && (
            <Empty title="No products found">
              <button
                className="link"
                onClick={() => {
                  search('');
                  choose(sections[0]);
                }}
              >
                Reset filters
              </button>
            </Empty>
          )}
        </section>
        <footer className="shopFooter">
          <Sparkle size={15} />
          {site.name} · {privatePreview ? 'Private preview' : 'Local preview'}
        </footer>
      </div>
      {panel && (
        <Sheet
          title={
            {
              detail: 'Product details',
              cart: 'Your basket',
              checkout: 'Checkout',
              order: 'Your order',
            }[panel]
          }
          close={() => {
            if (!busy) {
              show(null);
              report('');
            }
          }}
        >
          {panel === 'detail' && detail && (
            <>
              <ProductArt item={detail} />
              <h2>{detail.name}</h2>
              <p>
                {detail.collection} · {kindLabels[detail.kind]} · {detail.variant}
              </p>
              <small>{detail.code}</small>
              <button
                className="shopButton"
                disabled={!detail.inStock}
                onClick={() => {
                  change(detail.id, 1);
                  openBasket();
                }}
              >
                <Plus size={18} />
                Add to basket · {usd(detail.priceCents)}
              </button>
            </>
          )}
          {panel === 'cart' && (
            <>
              {!count && (
                <Empty title="Your basket is empty">
                  <button className="link" onClick={() => show(null)}>
                    Continue shopping
                  </button>
                </Empty>
              )}
              {lines.map((line) => {
                const i = index.get(line.skuId);
                return (
                  <div className="row shopLine" key={line.skuId}>
                    {i && <ArtTile art={i.art} kind={i.kind} size={55} />}
                    <div className="grow">
                      <b>{i?.name ?? 'Unavailable item'}</b>
                      <small>
                        {i?.variant} · {i?.code}
                      </small>
                      <div className="stepper">
                        <button
                          className="icon"
                          aria-label={'Decrease ' + (i?.code ?? 'item')}
                          onClick={() => change(line.skuId, -1)}
                        >
                          <Minus />
                        </button>
                        {line.quantity}
                        <button
                          className="icon"
                          disabled={!i?.inStock}
                          aria-label={'Increase ' + (i?.code ?? 'item')}
                          onClick={() => change(line.skuId, 1)}
                        >
                          <Plus />
                        </button>
                      </div>
                    </div>
                    <div className="price">
                      <b>{i?.inStock ? usd(line.priceCents * line.quantity) : 'Unavailable'}</b>
                      <button className="link" onClick={() => change(line.skuId, -line.quantity)}>
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
              {count > 0 && (
                <>
                  <div className="sectionBar">
                    <b>Subtotal</b>
                    <b>{usd(calc.subtotalCents)}</b>
                  </div>
                  <p>Choose shipping or pickup at checkout.</p>
                  <button
                    className="shopButton"
                    disabled={missing}
                    onClick={() => {
                      report('');
                      show('checkout');
                    }}
                  >
                    Checkout <ArrowRight size={18} />
                  </button>
                  <button className="textLink" onClick={() => show(null)}>
                    Continue shopping
                  </button>
                </>
              )}
            </>
          )}
          {panel === 'checkout' && (
            <>
              {cart.pending ? (
                <p>This purchase is awaiting confirmation. Retry to check its original result.</p>
              ) : (
                <>
                  <div className="grid2">
                    <button
                      className="method"
                      aria-pressed={method === 'pickup'}
                      onClick={() => selectMethod('pickup')}
                    >
                      <MapPin size={18} />
                      Pickup
                    </button>
                    <button
                      className="method"
                      aria-pressed={method === 'shipping'}
                      onClick={() => selectMethod('shipping')}
                    >
                      <Truck size={18} />
                      US shipping
                    </button>
                  </div>
                  <label>
                    Sample customer
                    <Select value={buyer} onChange={(e) => alias(e.target.value as GuestInput['buyer'])}>
                      {testBuyers.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </Select>
                  </label>
                  {method === 'shipping' ? (
                    <label>
                      Sample destination
                      <Select
                        value={destination}
                        onChange={(e) => deliver(e.target.value as typeof destination)}
                      >
                        {testDestinations.map((a) => (
                          <option key={a}>{a}</option>
                        ))}
                      </Select>
                    </label>
                  ) : (
                    <p>Collect at {site.location} · Free</p>
                  )}
                  <div className="totalsBlock">
                    <div>
                      <span>Merchandise</span>
                      <b>{usd(calc.subtotalCents)}</b>
                    </div>
                    <div>
                      <span>Shipping</span>
                      <b>{usd(shipping)}</b>
                    </div>
                    <div>
                      <span>Test tax</span>
                      <b>{usd(calc.taxCents)}</b>
                    </div>
                    <div className="amountDue">
                      <span>Total</span>
                      <b>{usd(calc.totalCents)}</b>
                    </div>
                  </div>
                </>
              )}
              <p>Test checkout uses a simulated payment. No payment details needed.</p>
              <button
                className="shopButton"
                disabled={busy || (!cart.pending && missing)}
                onClick={() => void purchase()}
              >
                {busy ? 'Checking order…' : cart.pending ? 'Retry confirmation' : 'Place test order'}
                <Check size={18} />
              </button>
              {!cart.pending && (
                <button className="textLink" onClick={openBasket}>
                  Back to basket
                </button>
              )}
            </>
          )}
          {panel === 'order' && order && cart.receipt && (
            <Confirmation receipt={order} refresh={() => void recent(cart.receipt!)} />
          )}
          <Problem text={error} />
        </Sheet>
      )}
    </main>
  );
}
