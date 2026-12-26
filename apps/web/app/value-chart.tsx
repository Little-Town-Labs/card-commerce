'use client';
import { useId, useState } from 'react';
import type { TrendPoint } from '@card/contracts';
import { dollars } from './reporting';

const date = (day: string) =>
  new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
function scale(points: TrendPoint[], lines: number[] = []) {
  const values = points.flatMap((p) => (p.cents === null ? [] : [Number(p.cents)])).concat(lines);
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const pad = Math.max(1, (hi - lo) * 0.15, hi * 0.03);
  const min = Math.max(0, lo - pad),
    max = hi + pad;
  return {
    y: (n: number) => 100 * (1 - (n - min) / (max - min)),
    axis: (v: number) => max - (v * (max - min)) / 100,
  };
}
function paths(points: TrendPoint[], y: (n: number) => number) {
  const groups: { x: number; y: number }[][] = [];
  let next = true;
  points.forEach(({ cents }, i) => {
    if (cents === null) {
      next = true;
      return;
    }
    if (next) groups.push([]);
    groups.at(-1)!.push({ x: (i * 100) / Math.max(1, points.length - 1), y: y(Number(cents)) });
    next = false;
  });
  return groups;
}
export function Spark({ points, down }: { points: TrendPoint[]; down: boolean }) {
  const color = down ? '#c43b35' : '#11946a';
  if (points.filter((p) => p.cents !== null).length < 2) return <small>—</small>;
  return (
    <svg className="valSpark" aria-hidden viewBox="-3 -6 106 112" preserveAspectRatio="none">
      {paths(points, scale(points).y).map((g) => (
        <polyline
          key={g[0]!.x}
          fill="none"
          vectorEffect="non-scaling-stroke"
          strokeWidth="2"
          stroke={color}
          points={g.map((p) => p.x + ',' + p.y).join(' ')}
        />
      ))}
    </svg>
  );
}
export function ValueChart({
  series,
  detail = false,
  cost,
  price,
  days,
  range,
}: {
  series: TrendPoint[];
  detail?: boolean;
  cost?: string | null;
  price?: number;
  days: number;
  range: (n: number) => void;
}) {
  const uid = useId();
  const [hover, setHover] = useState<number>();
  const points = series.slice(-days);
  const known = points.filter((p) => p.cents !== null);
  const refs = [
    ...(price === undefined ? [] : [{ label: 'Store price', cents: String(price), color: '#e44720' }]),
    ...(cost == null
      ? []
      : [{ label: detail ? 'Unit cost' : 'Current cost', cents: cost, color: '#67758b' }]),
  ];
  const { y, axis } = scale(
    points,
    refs.map((r) => Number(r.cents)),
  );
  const active = hover === undefined ? undefined : points[hover];
  return (
    <section className="card valChart">
      <div className="valBar">
        <h2>{detail ? 'Market price history' : 'Value history'}</h2>
        <div className="valRanges">
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => {
                range(n);
                setHover(undefined);
              }}
            >
              {n}D
            </button>
          ))}
        </div>
      </div>
      <p>
        {detail ? 'TCGCSV reference per copy' : 'Today’s priced holdings at historical prices'} ·{' '}
        {known.length} of {days} days
      </p>
      <div className="valLegend">
        {known.length > 0 && <span>Market estimate</span>}
        {detail && cost == null && (
          <span>
            Unit cost <b>Unknown</b>
          </span>
        )}
        {refs.map((r) => (
          <span key={r.label} style={{ borderColor: r.color }}>
            {r.label} <b>{dollars(r.cents)}</b>
          </span>
        ))}
      </div>
      {known.length === 1 && (
        <small>One observation so far. The trend will appear as daily prices arrive.</small>
      )}
      {known.length === 0 ? (
        <div className="valNoChart">No complete observations for this period.</div>
      ) : (
        <>
          <div
            className="valPlot"
            role="img"
            aria-label={
              'Market history, ' +
              known.length +
              ' observations. Open daily values below for exact amounts.'
            }
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              setHover(
                Math.round(
                  Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * (points.length - 1),
                ),
              );
            }}
            onPointerLeave={() => setHover(undefined)}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={uid} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#11aa78" stopOpacity=".21" />
                  <stop offset="1" stopColor="#11aa78" stopOpacity=".02" />
                </linearGradient>
              </defs>
              {[0, 25, 50, 75, 100].map((v) => (
                <line
                  key={v}
                  x1={0}
                  x2={100}
                  y1={v}
                  y2={v}
                  stroke="#e5eaef"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {refs.map((r) => (
                <line
                  key={r.label}
                  x1="0"
                  x2="100"
                  y1={y(Number(r.cents))}
                  y2={y(Number(r.cents))}
                  stroke={r.color}
                  strokeDasharray="6 4"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {paths(points, y).map((g) => {
                const path = g.map((v) => v.x + ',' + v.y).join(' ');
                return (
                  <g key={g[0]!.x}>
                    <polygon
                      fill={'url(#' + uid + ')'}
                      points={g[0]!.x + ',100 ' + path + ' ' + g.at(-1)!.x + ',100'}
                    />
                    <polyline
                      points={path}
                      vectorEffect="non-scaling-stroke"
                      stroke="#079468"
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </g>
                );
              })}
            </svg>
            {[0, 25, 50, 75, 100].map((v) => (
              <small className="valAxis" key={v} style={{ top: v + '%' }}>
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: 'USD',
                  notation: 'compact',
                  maximumFractionDigits: 2,
                }).format(axis(v) / 100)}
              </small>
            ))}
            {points.map((p, i) =>
              p.cents !== null &&
              (i === points.length - 1 ||
                points[i - 1]?.cents == null ||
                points[i + 1]?.cents == null) ? (
                <i
                  key={i}
                  style={{ left: (100 * i) / (points.length - 1) + '%', top: y(Number(p.cents)) + '%' }}
                />
              ) : null,
            )}
            {active && (
              <div className="valCursor" style={{ left: (100 * hover!) / (points.length - 1) + '%' }}>
                <span style={hover! > points.length / 2 ? { right: 0 } : { left: 0 }}>
                  {date(active.day)} · {active.cents === null ? 'No quote' : dollars(active.cents)}
                </span>
              </div>
            )}
          </div>
          <div className="valDates">
            {[points[0]!, points[Math.floor(points.length / 2)]!, points.at(-1)!].map((p) => (
              <small key={p.day}>{date(p.day)}</small>
            ))}
          </div>
          <details>
            <summary>Daily values (UTC)</summary>
            <div className="valDaily">
              {points
                .slice()
                .reverse()
                .map((p) => (
                  <div key={p.day}>
                    {p.day}
                    <b>{p.cents === null ? 'Unavailable' : dollars(p.cents)}</b>
                  </div>
                ))}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
