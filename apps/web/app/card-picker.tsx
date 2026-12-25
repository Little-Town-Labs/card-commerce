'use client';
import { useState } from 'react';
import { type CardPage, type CardPack } from '@card/contracts';
import { request, usd, useStore } from './ui';

function quote(row: CardPage['products'][number]) {
  if (row.stale) return 'Stale · price unavailable';
  if (!row.marketCents) return 'Price unavailable';
  const bps = row.change7dBps;
  const movement =
    bps === null ? 'No 7d comparison' : (bps > 0 ? '+' : '') + (bps / 100).toFixed(2) + '% over 7d';
  return usd(row.marketCents) + ' · ' + movement;
}

export function CardPicker({ apply }: { apply: (pack: CardPack) => void }) {
  const { data } = useStore();
  const [page, setPage] = useState<CardPage>();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const [used, setUsed] = useState('');
  async function load() {
    setPending(true);
    setError(false);
    try {
      setPage(await request<CardPage>('/card-data', undefined, {}, data));
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }
  const words = query.toLowerCase().trim().split(/\s+/);
  const results = page?.products.filter((p) => {
    const text = [p.name, p.number, p.variant, p.id, p.set, p.finish].join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
  return (
    <div className="cardLookup">
      <button
        type="button"
        className="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open && !page && !pending) void load();
        }}
      >
        {open ? 'Close Card Data' : 'Find in Card Data'}
      </button>
      {used && !open && (
        <small role="status">Copied {used}. Verify details and enter your own price.</small>
      )}
      {open && (
        <div className="stack">
          {pending && <p role="status">Loading One Piece…</p>}
          {error && (
            <div role="alert">
              Card Data unavailable. Enter details manually or{' '}
              <button type="button" className="button" onClick={load}>
                Retry lookup
              </button>
            </div>
          )}
          {page && (
            <>
              <small>
                One Piece · Synthetic examples from {page.asOf}. Singles are for research only. Using a
                pack replaces name, collection, type and variant.
              </small>
              <input
                aria-label="Search Card Data"
                type="search"
                placeholder="Name, number, finish or ID"
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                }}
              />
              <div className="referenceResults">
                {!results?.length && <p role="status">No matches in the OP18 sample.</p>}
                {results?.map((p) => (
                  <div key={p.id}>
                    <b>
                      {p.name} · {p.variant}
                    </b>
                    <small>
                      {p.number ?? p.set} · {p.finish} · {p.id}
                    </small>
                    <span>{quote(p)}</span>
                    {p.kind === 'sealed' && p.variant === 'Booster Pack' && (
                      <button
                        className="button"
                        type="button"
                        onClick={() => {
                          apply(p);
                          setUsed(p.set + ' · ' + p.id + ' · ' + p.finish);
                          setOpen(false);
                        }}
                      >
                        Use booster pack
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
