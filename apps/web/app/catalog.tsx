'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Boxes,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CircleAlert,
  PackageX,
  Plus,
  Search,
  SlidersHorizontal,
  PackageOpen,
  Pencil,
  Copy,
  X,
} from 'lucide-react';
import { can, findSku, kindLabels, matches, type Sku } from '@card/contracts';
import { useInventoryArt, StaffArt } from './staff-art';
import { SkuReference } from './live-picker';
import { ArtTile } from './art';
import { count, Dialog, Empty, field, Form, Heading, usd, useStore } from './ui';

import { ProductLabel, description, productFields, SkuFields } from './items';
import { BundleEditor, OfferDetails } from './offers';
import { StockEditor } from './stock';
export function ProductEditor({ item, variant = false }: { item?: Sku; variant?: boolean }) {
  const { mutate } = useStore();
  const editing = item && !variant;
  const title = variant ? 'Add variant' : editing ? 'Edit product' : 'Add product';
  return (
    <Dialog
      title={title}
      subtitle={
        variant
          ? item?.name
          : editing
            ? 'Name and collection apply to all variants.'
            : 'New SKUs start with zero stock. Receive items after saving.'
      }
    >
      <Form
        label={editing ? 'Save changes' : title}
        submit={async (form) => {
          const sku = productFields(form);
          if (form.has('language')) {
            return mutate(
              '/products/single',
              {
                code: sku.code,
                barcode: sku.barcode,
                art: sku.art,
                priceCents: sku.priceCents,
                reference: {
                  ...JSON.parse(field(form, 'reference')),
                  language: field(form, 'language'),
                  condition: field(form, 'condition'),
                },
              },
              { message: 'Single added to private inventory' },
            );
          }
          if (variant && item)
            return mutate('/products/' + item.productId + '/variants', sku, {
              message: 'Variant added',
            });
          const details = { ...sku, name: field(form, 'name'), collection: field(form, 'collection') };
          if (editing)
            return mutate('/skus/' + item.id, details, { method: 'PATCH', message: 'Product updated' });
          return mutate(
            '/products',
            {
              ...details,
              kind: field(form, 'kind'),
              ...(form.has('reference') ? { reference: JSON.parse(field(form, 'reference')) } : {}),
            },
            { message: 'Product added' },
          );
        }}
      >
        <SkuFields item={item} variant={variant} virtual={item?.kind === 'bundle'} />
      </Form>
    </Dialog>
  );
}

export function ItemDetail({ id }: { id: string }) {
  const { data, modal } = useStore();
  const cover = useInventoryArt([id]);
  const item = data.items.find((x) => x.id === id);
  if (!item)
    return (
      <Dialog title="Product unavailable">
        <p>Refresh inventory and try again.</p>
      </Dialog>
    );
  const { role } = data.member;
  const other = data.items.filter((x) => x.productId === item.productId && x.id !== item.id);
  return (
    <Dialog title="Product details">
      <div className="stack">
        <div className="detailHero">
          <StaffArt
            name={item.name}
            image={cover[id]}
            size={86}
            fallback={<ArtTile art={item.art} kind={item.kind} size={86} />}
          />
          <div>
            <h2>{description(item)}</h2>
            <p>
              {item.collection} · {kindLabels[item.kind]}
            </p>
            <b>{usd(item.priceCents)}</b>
          </div>
        </div>
        <div className="facts">
          <div>
            <small>SKU</small>
            <b>{item.code}</b>
          </div>
          <div>
            <small>Barcode</small>
            <b>{item.barcode || '—'}</b>
          </div>
        </div>
        <div className="facts">
          <div>
            <small>Available</small>
            <b>{count(item.available)}</b>
          </div>
          {item.kind !== 'bundle' && (
            <>
              <div>
                <small>On hand</small>
                <b>{count(item.onHand)}</b>
              </div>
              <div>
                <small>Reserved</small>
                <b>{count(item.reserved)}</b>
              </div>
            </>
          )}
        </div>
        {can(role, 'catalog') && ['pack', 'box', 'case', 'single'].includes(item.kind) && (
          <SkuReference item={item} key={item.id} />
        )}
        <OfferDetails item={item} />
        {other.length > 0 && (
          <div>
            <h3>Other variants</h3>
            {other.map((v) => (
              <button className="row" key={v.id} onClick={() => modal(<ItemDetail id={v.id} />)}>
                <ArtTile art={v.art} kind={v.kind} size={32} />
                <span className="grow">{v.variant}</span>
                {usd(v.priceCents)}
                <ChevronRight />
              </button>
            ))}
          </div>
        )}
        {can(role, 'stock') && item.kind !== 'bundle' && (
          <div className="actions">
            <button className="button primary" onClick={() => modal(<StockEditor item={item} />)}>
              Receive stock
            </button>
            <button
              className="button"
              onClick={() => modal(<StockEditor item={item} initial="count" />)}
            >
              Adjust count
            </button>
            <button
              className="button"
              onClick={() => modal(<StockEditor item={item} initial="transfer" />)}
            >
              Transfer
            </button>
          </div>
        )}
        {can(role, 'catalog') && (
          <div className="actions">
            <button className="button" onClick={() => modal(<ProductEditor item={item} />)}>
              <Pencil />
              Edit product
            </button>
            {item.kind !== 'bundle' && item.kind !== 'single' && (
              <button className="button" onClick={() => modal(<ProductEditor item={item} variant />)}>
                <Copy />
                Add variant
              </button>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
export function Status({ available }: { available: number }) {
  const state = available === 0 ? 'bad' : available <= 5 ? 'warn' : 'good';
  return (
    <span className={'stockStatus badge ' + state}>
      {state === 'good' ? 'In stock' : state === 'warn' ? 'Low stock' : 'Out of stock'}
    </span>
  );
}
type StatusFilter = 'All stock' | 'In stock' | 'Low stock' | 'Out of stock';
const statuses: StatusFilter[] = ['All stock', 'In stock', 'Low stock', 'Out of stock'];
function byStatus(s: Sku, status: StatusFilter) {
  return (
    status === 'All stock' ||
    (status === 'In stock'
      ? s.available > 5
      : status === 'Low stock'
        ? s.available > 0 && s.available <= 5
        : s.available === 0)
  );
}
function Metrics({ filter, setFilter }: { filter: StatusFilter; setFilter: (s: StatusFilter) => void }) {
  const { data } = useStore();
  const physical = data.items.filter((i) => i.kind !== 'bundle');
  const stats = [
    {
      title: 'Units on hand',
      value: count(physical.reduce((s, x) => s + x.onHand, 0)),
      icon: Boxes,
      color: 'violet',
      hint: count(physical.length) + (physical.length === 1 ? ' physical SKU' : ' physical SKUs'),
    },
    {
      title: 'Retail value',
      value: usd(physical.reduce((s, x) => s + x.onHand * x.priceCents, 0)),
      icon: CircleDollarSign,
      color: 'teal',
      hint: 'At current prices',
    },
    {
      title: 'Low stock',
      value: count(physical.filter((x) => byStatus(x, 'Low stock')).length),
      icon: CircleAlert,
      color: 'amber',
      hint: '1–5 available',
      key: 'Low stock' as const,
    },
    {
      title: 'Out of stock',
      value: count(physical.filter((x) => byStatus(x, 'Out of stock')).length),
      icon: PackageX,
      color: 'red',
      hint: 'No units available',
      key: 'Out of stock' as const,
    },
  ];
  return (
    <div className="metrics">
      {stats.map((s) => {
        const content = (
          <>
            <div className="statTitle">
              <span className={'statIcon ' + s.color}>
                <s.icon />
              </span>
              {s.title}
            </div>
            <strong>{s.value}</strong>
            <small>{s.hint}</small>
          </>
        );
        return s.key ? (
          <button
            key={s.title}
            className="card stat"
            aria-pressed={filter === s.key}
            onClick={() => setFilter(filter === s.key ? 'All stock' : s.key!)}
          >
            {content}
          </button>
        ) : (
          <div className="card stat" key={s.title}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

const categories = ['All products', 'Singles', 'Sealed', 'Accessories', 'Bundles'] as const;
export function CatalogView({ bundles = false }: { bundles?: boolean }) {
  const { data, modal, navigate } = useStore();
  const [term, setTerm] = useState(''),
    [kind, setKind] = useState<string>(bundles ? 'Bundles' : categories[0]);
  const [status, setStatus] = useState<StatusFilter>('All stock'),
    [sort, setSort] = useState('Recently added');
  const [cursor, setCursor] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        search.current?.focus();
      }
    }
    document.addEventListener('keydown', focus);
    return () => document.removeEventListener('keydown', focus);
  }, []);
  const rows = data.items.filter(
    (i) =>
      matches(i, term) &&
      byStatus(i, status) &&
      (kind === 'All products' ||
        (kind === 'Singles'
          ? i.kind === 'single'
          : kind === 'Bundles'
            ? i.kind === 'bundle'
            : kind === 'Physical'
              ? i.kind !== 'bundle'
              : kind === 'Accessories'
                ? ['sleeves', 'accessory'].includes(i.kind)
                : ['box', 'pack', 'case', 'deck'].includes(i.kind))),
  );
  if (sort === 'Product name') rows.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'Price: high first') rows.sort((a, b) => b.priceCents - a.priceCents);
  if (sort === 'Fewest available') rows.sort((a, b) => a.available - b.available);
  const pageSize = 12;
  const start = Math.min(cursor, Math.max(0, (Math.ceil(rows.length / pageSize) - 1) * pageSize));
  const artwork = useInventoryArt(
    rows
      .slice(start, start + pageSize)
      .filter((i) => ['pack', 'box', 'case', 'single'].includes(i.kind))
      .map((i) => i.id),
  );
  function changeStatus(value: StatusFilter) {
    setTerm('');
    setKind('All products');
    setStatus(value);
    setCursor(0);
  }
  function clear() {
    changeStatus('All stock');
    if (bundles) setKind('Bundles');
  }
  function inspect(item: Sku) {
    modal(<ItemDetail id={item.id} />);
  }
  return (
    <div className="stack">
      <Heading
        title={bundles ? 'Bundles' : 'Inventory'}
        description={
          bundles
            ? 'Virtual offers draw from your physical stock.'
            : 'Manage products and stock at this location.'
        }
      >
        {can(data.member.role, 'catalog') && kind === 'Bundles' && (
          <button
            className="button primary"
            disabled={!data.items.some((x) => x.kind !== 'bundle' && x.kind !== 'single')}
            onClick={() => modal(<BundleEditor />)}
          >
            <Plus />
            Create bundle
          </button>
        )}
        {can(data.member.role, 'stock') && kind !== 'Bundles' && (
          <button
            className="button"
            disabled={!data.items.some((x) => x.kind !== 'bundle')}
            onClick={() => modal(<StockEditor />)}
          >
            <PackageOpen />
            Receive stock
          </button>
        )}
        {can(data.member.role, 'catalog') && kind !== 'Bundles' && (
          <button className="button primary" onClick={() => modal(<ProductEditor />)}>
            <Plus />
            Add product
          </button>
        )}
      </Heading>
      {!bundles && (
        <Metrics
          filter={kind === 'Physical' ? status : 'All stock'}
          setFilter={(s) => {
            changeStatus(s);
            if (s !== 'All stock') setKind('Physical');
          }}
        />
      )}
      <section className="card tableCard">
        {!bundles && (
          <div className="tabs">
            {categories.map((c) => (
              <button
                key={c}
                aria-pressed={kind === c || (kind === 'Physical' && c === 'All products')}
                onClick={() => {
                  setKind(c);
                  setCursor(0);
                  if (kind === 'Physical') setStatus('All stock');
                }}
              >
                {c}
                {c === 'All products' && <span>{data.items.length}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="tools">
          <div className="search">
            <Search />
            <input
              ref={search}
              aria-label="Search inventory"
              placeholder="Search products, SKU or barcode"
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                setCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const match = findSku(
                    bundles ? data.items.filter((x) => x.kind === 'bundle') : data.items,
                    e.currentTarget.value,
                  );
                  if (match) inspect(match);
                }
              }}
            />
            {term ? (
              <button className="icon" onClick={() => setTerm('')} aria-label="Clear search">
                <X />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          <div className="filters">
            <label className="selectTool">
              <SlidersHorizontal />
              <select
                value={status}
                aria-label="Stock filter"
                onChange={(e) => {
                  if (kind === 'Physical') setKind('All products');
                  setStatus(e.target.value as StatusFilter);
                  setCursor(0);
                }}
              >
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <label className="selectTool">
              <ArrowDownUp />
              <select
                value={sort}
                aria-label="Sort products"
                onChange={(e) => {
                  setSort(e.target.value);
                  setCursor(0);
                }}
              >
                {['Recently added', 'Product name', 'Price: high first', 'Fewest available'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        {kind === 'Physical' && (
          <div className="selection">
            <button className="link" onClick={clear}>
              Physical SKUs only <X />
            </button>
          </div>
        )}
        {rows.length === 0 ? (
          <Empty
            title={
              bundles && !data.items.some((x) => x.kind === 'bundle')
                ? 'No bundles yet'
                : data.items.length
                  ? 'No matching products'
                  : 'Your catalog is empty'
            }
          >
            {bundles && !data.items.some((x) => x.kind === 'bundle') ? (
              <p>Add physical products in Inventory, then combine them here.</p>
            ) : data.items.length ? (
              <button className="button" onClick={clear}>
                Clear filters
              </button>
            ) : (
              <>
                <p>Add a product to start tracking stock.</p>
                {can(data.member.role, 'settings') && (
                  <button className="button" onClick={() => navigate('Setup')}>
                    View setup steps
                  </button>
                )}
              </>
            )}
          </Empty>
        ) : (
          <>
            <table className="inventory">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="skuCol">SKU</th>
                  <th className="num">Price</th>
                  <th className="num">Available</th>
                  <th>Status</th>
                  <th aria-label="Open product" />
                </tr>
              </thead>
              <tbody>
                {rows.slice(start, start + pageSize).map((i) => (
                  <tr key={i.id} onClick={() => inspect(i)}>
                    <td>
                      <button className="itemButton" aria-label={'View ' + description(i)}>
                        <ProductLabel item={i} image={artwork[i.id]} />
                      </button>
                    </td>
                    <td className="skuCol">{i.code}</td>
                    <td className="num">{usd(i.priceCents)}</td>
                    <td className="num">
                      <b>{count(i.available)}</b>
                    </td>
                    <td>
                      <Status available={i.available} />
                    </td>
                    <td>
                      <ChevronRight />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mobileItems">
              {rows.slice(start, start + pageSize).map((i) => (
                <button key={i.id} onClick={() => inspect(i)} aria-label={'View ' + description(i)}>
                  <ProductLabel item={i} image={artwork[i.id]} />
                  <div className="right">
                    <b>{usd(i.priceCents)}</b>
                    <small
                      className={'units ' + (i.available === 0 ? 'zero' : i.available <= 5 ? 'few' : '')}
                    >
                      {i.available === 0 ? 'Out of stock' : count(i.available) + ' available'}
                    </small>
                  </div>
                </button>
              ))}
            </div>
            <div className="pager">
              <span>
                {start + 1}–{Math.min(start + pageSize, rows.length)} of {count(rows.length)} items
              </span>
              <div className="actions">
                <button
                  className="icon"
                  disabled={start === 0}
                  aria-label="Previous page"
                  onClick={() => setCursor(start - pageSize)}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="icon"
                  aria-label="Next page"
                  disabled={start + pageSize >= rows.length}
                  onClick={() => setCursor(start + pageSize)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
