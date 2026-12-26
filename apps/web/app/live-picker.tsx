'use client';
import { StaffArt } from './staff-art';
import { useEffect, useState } from 'react';
import {
  kindLabels,
  cardLanguages,
  cardConditions,
  retailKind,
  type LiveItem,
  type LiveKey,
  type MarketPage,
  type Sku,
} from '@card/contracts';
import { Dialog, request, usd, useStore } from './ui';

export function identity({ g, p, finish }: LiveKey) {
  return { g, p, finish };
}

function Details({ item }: { item: LiveItem }) {
  const bps = item.bps;
  return (
    <div className="marketQuote">
      <b>{item.name}</b>
      <small>
        {item.code} · {item.number && item.number + ' · '}
        {item.finish} · ID {item.p}
      </small>
      <span>
        {item.cents ? usd(item.cents) : 'Price unavailable'}
        {bps !== null && ' · ' + (bps > 0 ? '+' : '') + (bps / 100).toFixed(2) + '% over 7d'}
      </span>
    </div>
  );
}

function Inspection({ items, close }: { items: [LiveItem] | [LiveItem, LiveItem]; close: () => void }) {
  const pair = items.length === 2;
  return (
    <Dialog
      title={pair ? 'Compare variants' : 'Artwork preview'}
      wide={pair}
      onDismiss={close}
      subtitle="One Piece · Catalog reference"
    >
      <div className={pair ? 'artInspection pair' : 'artInspection'}>
        {items.map((item) => (
          <section key={JSON.stringify(identity(item))}>
            <div className="artFrame">
              <StaffArt
                image={item}
                name={item.name + ' · ' + item.finish}
                size={260}
                fallback={<small>Artwork unavailable</small>}
              />
            </div>
            <Details item={item} />
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function PreviewArt({ item, size }: { item: LiveItem; size: number }) {
  const [open, setOpen] = useState(false);
  if (!item.imageUrl) return null;
  return (
    <>
      <button
        type="button"
        className="previewArt"
        aria-haspopup="dialog"
        aria-label={'Preview artwork · ' + item.name + ' · ' + item.finish + ' · ID ' + item.p}
        onClick={() => setOpen(true)}
      >
        <StaffArt
          image={item}
          name={item.name + ' · ' + item.finish}
          size={size}
          fallback={<small>Artwork unavailable</small>}
        />
      </button>
      {open && <Inspection items={[item]} close={() => setOpen(false)} />}
    </>
  );
}

function Quote({ item, size = 72 }: { item: LiveItem; size?: number }) {
  return (
    <div className="staffQuote">
      <PreviewArt item={item} size={size} />
      <Details item={item} />
    </div>
  );
}

function AsOf({ page }: { page: MarketPage }) {
  return (
    <small>
      {page.stamp
        ? (page.stale ? 'Stale · prices hidden' : 'Reference only') +
          ' · ' +
          page.stamp.slice(0, 19).replace('T', ' ') +
          ' UTC'
        : 'Waiting for the first Aegis publication.'}
    </small>
  );
}
export function LivePicker({ select, kind }: { select: (row: LiveItem) => void; kind?: Sku['kind'] }) {
  const { data } = useStore();
  const [open, toggle] = useState(false);
  const [query, search] = useState('');
  const [offset, skip] = useState(0);
  const [page, show] = useState<MarketPage>();
  const [pin, setPin] = useState<{ item: LiveItem; publication: string; workspace: typeof data }>();
  const [second, compare] = useState<LiveItem>();
  const publication = JSON.stringify([page?.stamp, page?.stale]);
  const first = pin?.workspace === data && pin.publication === publication ? pin.item : undefined;
  function clearComparison() {
    setPin(undefined);
    compare(undefined);
  }
  const [error, failed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(() => {
      request<MarketPage>(
        '/card-data/live?' + new URLSearchParams({ q: query, offset: String(offset) }),
        undefined,
        {},
        data,
      )
        .then((r) => {
          if (active) show(r);
        })
        .catch(() => {
          if (active) failed(true);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, offset, open, data]);
  function reset() {
    show(undefined);
    failed(false);
  }
  return (
    <div className="cardLookup">
      <button
        className="button"
        type="button"
        aria-expanded={open}
        onClick={() => {
          reset();
          clearComparison();
          toggle(!open);
        }}
      >
        {open ? 'Close live catalog' : 'Search live One Piece catalog'}
      </button>
      {open && (
        <div className="stack">
          <input
            type="search"
            aria-label="Search live catalog"
            maxLength={100}
            value={query}
            placeholder="Name, set, number, finish or product ID"
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
            onChange={(e) => {
              reset();
              skip(0);
              search(e.target.value);
            }}
          />
          {error ? (
            <p role="alert">Catalog unavailable. Close and retry or continue manually.</p>
          ) : !page ? (
            <small role="status">Searching…</small>
          ) : (
            <>
              <AsOf page={page} />
              <small>
                {page.total.toLocaleString('en-US')} finishes ·{' '}
                {kind
                  ? 'Only matching sealed items can be linked.'
                  : 'Singles are for private inventory only.'}
              </small>
              {first && (
                <div className="comparisonPin">
                  <div role="status">
                    <b>Choose a second variant</b>
                    <small>
                      {first.name} · {first.finish} · ID {first.p}
                    </small>
                  </div>
                  <button type="button" className="button" onClick={clearComparison}>
                    Clear
                  </button>
                </div>
              )}
              {first && second && (
                <Inspection items={[first, second]} close={() => compare(undefined)} />
              )}
              <div className="referenceResults" key={offset}>
                {!page.items.length && <p role="status">No matching products.</p>}
                {page.items.map((item) => {
                  const type = !kind && item.kind === 'printing' ? 'single' : retailKind(item);
                  const pinned =
                    first && JSON.stringify(identity(first)) === JSON.stringify(identity(item));
                  return (
                    <div key={JSON.stringify(identity(item))}>
                      <Quote item={item} />
                      <div className="actions">
                        <button
                          type="button"
                          className="button"
                          aria-pressed={!!pinned}
                          onClick={() => {
                            if (pinned) clearComparison();
                            else if (first) compare(item);
                            else setPin({ item, publication, workspace: data });
                          }}
                        >
                          {pinned ? 'Selected' : first ? 'Compare now' : 'Compare'}
                        </button>
                        {type && (!kind || type === kind) ? (
                          <button
                            className="button"
                            type="button"
                            onClick={() => {
                              select(item);
                              toggle(false);
                            }}
                          >
                            {kind ? 'Choose' : 'Use'} {kindLabels[type]}
                          </button>
                        ) : (
                          <small>Research only</small>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="actions">
                {offset > 0 && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      reset();
                      skip(offset - 25);
                    }}
                  >
                    Previous results
                  </button>
                )}
                {page.more && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      reset();
                      skip(offset + 25);
                    }}
                  >
                    More results
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
type Status = { key: null } | (MarketPage & { key: LiveKey });
export function SkuReference({ item }: { item: Sku }) {
  const { data, mutate } = useStore();
  const path = '/skus/' + item.id + '/reference';
  const [status, set] = useState<Status>();
  const [choice, choose] = useState<LiveItem>();
  const [busy, lock] = useState(false);
  const [error, fail] = useState('');
  const [version, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    set(undefined);
    request<Status>(path, undefined, {}, data)
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => {
        if (active) fail('Reference unavailable.');
      });
    return () => {
      active = false;
    };
  }, [data, path, version]);
  async function update(action: 'attach' | 'detach', key: LiveKey) {
    lock(true);
    fail('');
    try {
      await mutate(
        path,
        { action, key: identity(key) },
        { message: action === 'attach' ? 'Catalog linked' : 'Catalog link removed' },
      );
      choose(undefined);
      refresh((n) => n + 1);
    } catch {
      fail('Could not confirm the change. Reload the reference.');
    } finally {
      lock(false);
    }
  }
  return (
    <section className="cardLookup">
      <b>One Piece reference</b>
      {item.single && (
        <div className="singleFacts">
          <b>
            {item.single.number ?? 'Unnumbered'} · {item.single.finish}
          </b>
          <span>
            {cardLanguages[item.single.language]} · {cardConditions[item.single.condition]}
          </span>
          <small>
            Group {item.single.g} · Product {item.single.p} · Inventory only
          </small>
          <small>Reference prices do not adjust for language or condition.</small>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {item.kind !== 'single' && status && !status.key && !choice && (
        <LivePicker select={choose} kind={item.kind} />
      )}
      {status && !status.key && choice && (
        <>
          <Quote item={choice} size={120} />
          <button className="button" disabled={busy} onClick={() => update('attach', choice)}>
            Confirm link to {item.code}
          </button>
          <button className="button" disabled={busy} onClick={() => choose(undefined)}>
            Cancel link
          </button>
        </>
      )}
      {status?.key && (
        <>
          <AsOf page={status} />
          {status.items[0] ? (
            <Quote item={status.items[0]} size={120} />
          ) : (
            <span>
              Unavailable · {status.key.g}/{status.key.p} · {status.key.finish}
            </span>
          )}
          {item.kind !== 'single' && (
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Remove the catalog link for ' +
                      item.code +
                      '? Stock and selling price stay unchanged.',
                  )
                )
                  void update('detach', status.key);
              }}
            >
              Remove catalog link
            </button>
          )}
        </>
      )}
      {(status?.key || error) && (
        <button
          className="button"
          disabled={busy}
          onClick={() => {
            fail('');
            refresh((n) => n + 1);
          }}
        >
          Refresh reference
        </button>
      )}
    </section>
  );
}
