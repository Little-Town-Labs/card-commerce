'use client';
import { StaffArt } from './staff-art';
import { type StaffImage } from '@card/contracts';
import { identity, LivePicker, PreviewArt } from './live-picker';
import { cardLanguages, cardConditions, retailKind, type LiveItem } from '@card/contracts';
import { CardPicker } from './card-picker';
import { useState } from 'react';
import { Check } from 'lucide-react';
import {
  arts,
  kindLabels,
  parsePrice,
  physicalKinds,
  type Sku,
  type Art,
  type Kind,
} from '@card/contracts';
import { ArtTile, colors } from './art';
import { field, Select } from './ui';

export const description = (s: Sku) => (s.variant === 'Standard' ? s.name : s.name + ' · ' + s.variant);
export function ProductLabel({
  item,
  compact = false,
  image,
}: {
  item: Sku;
  compact?: boolean;
  image?: StaffImage;
}) {
  return (
    <span className="itemLabel">
      <StaffArt
        image={image}
        name={item.name}
        size={compact ? 39 : 47}
        fallback={<ArtTile art={item.art} kind={item.kind} size={compact ? 39 : 47} />}
      />
      <span className="grow">
        <b>{description(item)}</b>
        <small>
          {item.single && <>{item.single.number ?? 'Unnumbered'} · </>}
          {compact ? item.code : item.collection} <span>·</span> {kindLabels[item.kind]}
        </small>
      </span>
    </span>
  );
}
export function productFields(form: FormData) {
  return {
    variant: field(form, 'variant'),
    code: field(form, 'code'),
    barcode: field(form, 'barcode') || null,
    priceCents: parsePrice(field(form, 'price')),
    art: field(form, 'art'),
  };
}
function CopyDetails({ item }: { item: LiveItem }) {
  return (
    <div className="singleFacts">
      <b>{item.name}</b>
      <span>{item.number ?? 'Unnumbered'} · Private inventory</span>
      <small>Check the physical card. The catalog price is a reference only.</small>
      <div className="grid2">
        <label>
          Language
          <Select required name="language" defaultValue="">
            <option value="" disabled>
              Choose language
            </option>
            {Object.entries(cardLanguages).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Condition
          <Select required name="condition" defaultValue="">
            <option value="" disabled>
              Choose condition
            </option>
            {Object.entries(cardConditions).map(([code, label]) => (
              <option key={code} value={code}>
                {code} · {label}
              </option>
            ))}
          </Select>
        </label>
      </div>
    </div>
  );
}
export function SkuFields({
  item,
  variant = false,
  virtual = false,
}: {
  item?: Sku;
  variant?: boolean;
  virtual?: boolean;
}) {
  const [linked, link] = useState<LiveItem>();
  const [name, setName] = useState(item?.name ?? '');
  const [collection, setCollection] = useState(item?.collection ?? '');
  const [edition, setEdition] = useState('Standard');
  const [art, setArt] = useState<Art>(item?.art || arts[0]);
  const [kind, setKind] = useState<Kind>(virtual ? 'bundle' : item?.kind || 'pack');
  const single = kind === 'single';
  const linkedSingle = single && !item;
  return (
    <>
      {!item &&
        !virtual &&
        (linked ? (
          <div className="cardLookup">
            <PreviewArt item={linked} size={112} />
            <b>
              Link on save · {linked.code} · ID {linked.p} · {linked.finish}
            </b>
            {single ? (
              <CopyDetails item={linked} />
            ) : (
              <small>SKU and selling price stay under your control.</small>
            )}
            <input type="hidden" name="reference" value={JSON.stringify(identity(linked))} />
            <button
              type="button"
              className="button"
              onClick={() => {
                link(undefined);
                if (single) {
                  setKind('pack');
                  setName('');
                  setCollection('');
                  setEdition('Standard');
                }
              }}
            >
              Remove selection
            </button>
          </div>
        ) : (
          <LivePicker
            select={(row) => {
              const type = row.kind === 'printing' ? 'single' : retailKind(row);
              if (!type) return;
              link(row);
              setName(row.name.slice(0, 90));
              setCollection(row.code);
              setEdition(row.finish);
              setKind(type);
            }}
          />
        ))}
      {!item && !virtual && !linked && process.env.NEXT_PUBLIC_CARD_LOGIN !== 'email' && (
        <CardPicker
          apply={(pack) => {
            setName(pack.name);
            setCollection(pack.set);
            setEdition(pack.variant);
            setKind('pack');
          }}
        />
      )}
      {!variant && !linkedSingle && (
        <label>
          {virtual ? 'Bundle name' : 'Product name'}
          <input
            readOnly={single}
            name="name"
            maxLength={90}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder={virtual ? 'Weekend starter kit' : 'Astral Rift'}
          />
        </label>
      )}
      {!linkedSingle && (
        <div className="grid2">
          {!variant && (
            <label>
              Collection
              <input
                readOnly={single}
                name="collection"
                maxLength={90}
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
                required
                placeholder={virtual ? 'Store bundles' : 'Arcana'}
              />
            </label>
          )}
          {!item && !virtual ? (
            <label>
              Product type
              <Select
                name="kind"
                value={kind}
                onChange={(e) => {
                  link(undefined);
                  setKind(e.target.value as Kind);
                }}
              >
                {physicalKinds.map((k) => (
                  <option key={k} value={k}>
                    {kindLabels[k]}
                  </option>
                ))}
              </Select>
            </label>
          ) : (
            <label>
              Variant
              <input
                readOnly={single}
                name="variant"
                maxLength={90}
                defaultValue={variant ? '' : (item?.variant ?? 'Standard')}
                required
                placeholder="First edition"
              />
            </label>
          )}
          {variant && (
            <label>
              Price (USD)
              <input
                name="price"
                required
                inputMode="decimal"
                pattern="[0-9]{1,6}([.][0-9]{1,2})?"
                placeholder="0.00"
                defaultValue={item ? (item.priceCents / 100).toFixed(2) : undefined}
              />
            </label>
          )}
        </div>
      )}
      {!variant && (
        <div className={linkedSingle ? 'stack' : 'grid2'}>
          {!item && !virtual && !linkedSingle && (
            <label>
              Variant
              <input
                readOnly={single}
                name="variant"
                maxLength={90}
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
                required
              />
            </label>
          )}
          <label>
            Price (USD)
            <input
              name="price"
              required
              inputMode="decimal"
              pattern="[0-9]{1,6}([.][0-9]{1,2})?"
              placeholder="0.00"
              defaultValue={item ? (item.priceCents / 100).toFixed(2) : undefined}
            />
          </label>
        </div>
      )}
      <div className="grid2">
        <label>
          SKU
          <input
            name="code"
            maxLength={48}
            defaultValue={variant ? '' : item?.code}
            required
            placeholder="ARC-001"
            pattern="[a-zA-Z0-9._\/\-]+"
          />
        </label>
        <label>
          Barcode (optional)
          <input
            name="barcode"
            maxLength={48}
            defaultValue={variant ? '' : (item?.barcode ?? '')}
            placeholder="Scan or enter code"
          />
        </label>
      </div>
      <div className="artOptions">
        <ArtTile art={art} kind={kind} size={62} />
        <div>
          <strong>Illustration</strong>
          <div className="swatches">
            {arts.map((a) => (
              <button
                key={a}
                type="button"
                style={{ background: colors[a][1] }}
                title={a}
                aria-pressed={a === art}
                onClick={() => setArt(a)}
              >
                {a === art && <Check />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <input type="hidden" name="art" value={art} />
    </>
  );
}
