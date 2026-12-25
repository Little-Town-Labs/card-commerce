import { useId } from 'react';
import type { Art, Kind } from '@card/contracts';

// Original sample art. Every retailer can select a palette without uploading files.
export const colors: Record<Art, [string, string, string, string]> = {
  Violet: ['#241349', '#7033c1', '#fa7cfe', '#ffe7a1'],
  Ember: ['#4d1224', '#d02827', '#ff862b', '#ffe577'],
  Ocean: ['#041b47', '#0d59bf', '#0edfde', '#dcfcfa'],
  Forest: ['#003732', '#097452', '#78d045', '#fff495'],
  Solar: ['#5c2513', '#d5610b', '#ffc41d', '#ffffb3'],
  Obsidian: ['#111627', '#343d59', '#8696ae', '#f5c578'],
  Rose: ['#5d183b', '#cf2774', '#ff9392', '#fff5d9'],
  Arctic: ['#18374d', '#328cd7', '#95e4ff', '#fff9df'],
};
export function ArtTile({ art, kind, size = 46 }: { art: Art; kind: Kind; size?: number }) {
  const id = useId().replace(/:/g, '');
  const [dark, base, light, gold] = colors[art];
  const sleeves = kind === 'sleeves' || kind === 'accessory';
  const box = ['box', 'case', 'accessory', 'deck'].includes(kind);
  const pack = kind === 'pack';
  const url = (k: string) => 'url(#' + id + k + ')';
  return (
    <span
      className="art"
      style={{ width: size, height: size, backgroundColor: base + '0e' }}
      aria-hidden
    >
      <svg viewBox="0 0 100 100" fill="none">
        <defs>
          <linearGradient id={id + 'front'} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={dark} />
            <stop offset=".26" stopColor={base} />
            <stop offset=".56" stopColor={light} />
            <stop offset=".79" stopColor={base} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
          <linearGradient id={id + 'foil'}>
            <stop stopColor="#000" stopOpacity=".35" />
            <stop offset=".08" stopColor="white" stopOpacity=".35" />
            <stop offset=".22" stopColor="white" stopOpacity="0" />
            <stop offset=".82" stopColor="white" stopOpacity=".03" />
            <stop offset=".94" stopColor="white" stopOpacity=".35" />
            <stop offset="1" stopColor={dark} stopOpacity=".6" />
          </linearGradient>
          <radialGradient id={id + 'shadow'}>
            <stop stopColor={dark} stopOpacity=".44" />
            <stop offset="1" stopColor={dark} stopOpacity="0" />
          </radialGradient>
          <g id={id + 'print'}>
            <rect width="60" height="82" rx={box ? 0 : 2} fill={url('front')} />
            {sleeves ? (
              <>
                <path d="M0 0h60v20L0 38Z" fill={dark} />
                <path d="M0 36l60-17v5L0 41Z" fill={gold} />
                <path d="M30 31L47 47 30 67 13 47Z" stroke="white" strokeWidth="3" />
                <path fill="white" d="M30 39l6 8-6 12-6-12Z" />
                <rect y="68" width="60" height="14" fill={dark} />
                <text x="30" y="78" fill="white" textAnchor="middle" fontSize="8" fontWeight="800">
                  ATLAS
                </text>
              </>
            ) : (
              <>
                <circle cx="35" cy="38" r="22" fill={gold} opacity=".85" />
                <circle cx="35" cy="38" r="25" stroke={gold} opacity=".6" strokeWidth="1" />
                <path d="M0 55l13-13 9 8 18-10 20 13v29H0Z" fill={base} />
                <path d="M0 61l11-6 10 1 18-4 14 4 7-6v32H0Z" fill={dark} />
                {['Violet', 'Ember', 'Solar', 'Rose'].includes(art) ? (
                  <g>
                    <path
                      d="M16 63q27-6 16-18l-6-5-10 3-9-2 9-8-3-7 8 4 7-4-3-10 12 9 13-5-8 11 12-3-6 9 8 6-9-1q13 12-6 23Z"
                      fill={dark}
                    />
                    <path
                      d="M11 40l18-9 7-3 10-3-8 9 12-2-9 7 9 2-11 1q11 10-4 17 6-10-4-18l-4-6-10 5Z"
                      fill={base}
                    />
                    <path d="M19 34l7-2-4 4Z" fill="#fff" />
                    <path d="M4 58l19-9-9 8 14-3-13 7Z" fill={light} />
                  </g>
                ) : (
                  <>
                    <path fill={dark} d="M2 56l17-22 3 5 11-19 26 39-19-11-11 2-16-1Z" />
                    <path fill="white" d="M33 20L22 40l10-8 5 9-1-10 9 8Z" />
                    <path d="M0 50l14-5 23 9 23-10v10l-28 5Z" fill={light} />
                  </>
                )}
                <path
                  d="M5 14l19-3 5-5 7 4 19 1-8 8-18 4-17-3Z"
                  fill={dark}
                  stroke={gold}
                  strokeWidth="1"
                />
                <text x="30" y="18" fontSize="7.1" fill="#fff" textAnchor="middle" fontWeight="900">
                  ARCANA
                </text>
                <path d="M6 67l24-3 24 3-24 2Z" fill={gold} />
                <path d="M17 72h26" stroke="#fff" strokeWidth="1.6" />
                <path
                  d="M9 22l1 4 3 1-3 1-1 4-1-4-3-1 3-1ZM48 43l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"
                  fill="white"
                />
              </>
            )}
            {pack &&
              [0, 75].map((y) => (
                <g key={y}>
                  <rect y={y} width="60" height="7" fill={base} />
                  <path
                    stroke={gold}
                    opacity=".67"
                    strokeWidth="5"
                    strokeDasharray="1 2"
                    d={'M0 ' + (y + 3.5) + 'H60'}
                  />
                </g>
              ))}
            <rect width="60" height="82" fill={url('foil')} />
          </g>
        </defs>
        <ellipse cx="50" cy="89" rx="44" ry="8" fill={url('shadow')} />
        {kind === 'bundle' ? (
          <>
            <use href={'#' + id + 'print'} transform="translate(7 26) rotate(-12) scale(.73)" />
            <use href={'#' + id + 'print'} transform="translate(51 15) rotate(12) scale(.73)" />
            <use href={'#' + id + 'print'} transform="translate(23 17) scale(.88)" />
            <rect x="14" y="54" width="72" height="12" fill={gold} rx="1" />
            <path d="M14 60h72" stroke={base} strokeWidth="3" />
          </>
        ) : box ? (
          <>
            <path d="M10 24L33 11l57 6-21 14Z" fill={light} />
            <path d="M17 23l15-8 49 4-14 9Z" fill={base} />
            <path d="M27 21l8-4 34 3-6 4Z" fill={gold} />
            <path d="M69 31l21-14v58L69 89Z" fill={dark} />
            <path d="M71 33L88 21v33L71 67Z" fill={base} />
            <path d="M73 70l13-9v5l-13 9Z" fill={gold} />
            <use href={'#' + id + 'print'} transform="matrix(.99 .12 0 .71 10 24)" />
          </>
        ) : (
          <use
            href={'#' + id + 'print'}
            transform={
              pack
                ? 'rotate(6 50 50) translate(21 8) scale(.97 1.02)'
                : 'rotate(-5 50 50) translate(20 9)'
            }
          />
        )}
      </svg>
    </span>
  );
}
