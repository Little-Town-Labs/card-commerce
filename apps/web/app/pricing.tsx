'use client';
import { useState } from 'react';
import { Search, ChevronRight, Percent } from 'lucide-react';
import {
  standardRule,
  channelLabel,
  channels,
  type Channel,
  matches,
  type PriceBook,
  type PriceEntry,
  type Sku,
  parsePrice,
  unitPrice,
} from '@card/contracts';
import {
  Dialog,
  Empty,
  field,
  Form,
  Heading,
  optionalAmount,
  Select,
  usd,
  usePanel,
  useStore,
} from './ui';
import { ProductLabel, description } from './items';

function localTime(iso: string | null) {
  if (!iso) return '';
  const value = new Date(iso);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function instant(f: FormData, name: string) {
  const value = field(f, name);
  return value ? new Date(value).toISOString() : null;
}
function priceOrNull(value: string) {
  return value ? parsePrice(value) : null;
}

function EditPrice({ item, channel, entry }: { item: Sku; channel: Channel; entry: PriceEntry }) {
  const { mutate } = useStore();
  const rule = entry.rules[channel] ?? standardRule;
  const [price, update] = useState(optionalAmount(rule.overrideCents));
  const [discount, rate] = useState(String(rule.discountBps / 100));
  const [from, setFrom] = useState(localTime(rule.startsAt));
  const [to, setTo] = useState(localTime(rule.endsAt));
  let preview = 'Check amounts';
  try {
    const final = unitPrice(
      item.priceCents,
      {
        overrideCents: priceOrNull(price),
        discountBps: parsePrice(discount || '0'),
        startsAt: from || null,
        endsAt: to || null,
      },
      Date.now(),
    );
    preview = usd(final);
  } catch {
    /* The form shows a specific error on save. */
  }
  return (
    <Dialog title={channelLabel[channel] + ' pricing'} subtitle={description(item) + ' · ' + item.code}>
      <Form
        label="Save pricing"
        submit={(f, key) => {
          const startsAt = instant(f, 'from'),
            endsAt = instant(f, 'to');
          if (startsAt && endsAt && startsAt >= endsAt)
            throw Error('End the promotion after it starts.');
          const discountBps = parsePrice(discount || '0');
          if (discountBps > 10000) throw Error('Use a discount between 0 and 100%.');
          return mutate(
            '/pricing',
            {
              skuId: item.id,
              version: entry.version,
              channel,
              rule: { overrideCents: priceOrNull(price), discountBps, startsAt, endsAt },
              ...(item.kind === 'bundle' ? {} : { costCents: priceOrNull(field(f, 'cost')) }),
            },
            { key, message: 'Pricing saved' },
          );
        }}
      >
        <div className="pricePreview">
          <div>
            <small>Catalog</small>
            <b>{usd(item.priceCents)}</b>
          </div>
          <div>
            <small>Effective now</small>
            <b>{preview}</b>
          </div>
        </div>
        <div className="grid2">
          <label>
            Channel price (USD)
            <input
              inputMode="decimal"
              name="price"
              placeholder="Use catalog"
              value={price}
              onChange={(e) => update(e.target.value)}
            />
          </label>
          <label>
            Discount (%)
            <input
              inputMode="decimal"
              name="discount"
              value={discount}
              onChange={(e) => rate(e.target.value)}
            />
          </label>
        </div>
        <details className="timing" open={!!rule.startsAt || !!rule.endsAt}>
          <summary>Promotion dates (optional)</summary>
          <div className="stack">
            <label>
              Starts
              <input
                type="datetime-local"
                name="from"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Ends
              <input
                type="datetime-local"
                name="to"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>
          <small>Dates use this device’s time zone. Blank dates have no limit.</small>
        </details>
        <hr />
        {item.kind === 'bundle' ? (
          <p>Component cost · {entry.costCents == null ? 'Unknown' : usd(entry.costCents)}</p>
        ) : (
          <label>
            Standard cost (USD)
            <input
              name="cost"
              inputMode="decimal"
              placeholder="Unknown"
              defaultValue={optionalAmount(entry.costCents)}
            />
            <small>Applies to every channel. Leave empty for unknown cost.</small>
          </label>
        )}
      </Form>
    </Dialog>
  );
}

export function PricingView() {
  const { data, modal } = useStore();
  const { value: book, status } = usePanel<PriceBook>('/pricing');
  const [channel, setChannel] = useState<Channel>('counter');
  const [query, setQuery] = useState('');
  const items = data.items.filter((item) => book?.[item.id] && matches(item, query));
  return (
    <div className="stack">
      <Heading
        title="Pricing"
        description="Set prices and promotions per channel. Changes apply to test transactions only."
      >
        <Select
          aria-label="Price channel"
          value={channel}
          onChange={(e) => setChannel(e.target.value as Channel)}
        >
          {channels.map((key) => (
            <option value={key} key={key}>
              {channelLabel[key]}
            </option>
          ))}
        </Select>
      </Heading>
      <section className="card section">
        <div className="sectionBar">
          <div className="search">
            <Search />
            <input
              aria-label="Search prices"
              placeholder="Filter by name or SKU"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <p>{items.length} offers</p>
        </div>
        {status}
        {book && items.length === 0 && <Empty title="No matching offers" />}
        {book &&
          items.map((item) => {
            const entry = book[item.id],
              rule = entry.rules[channel],
              price = entry.selling[channel];
            return (
              <button
                className="row pricingRow"
                aria-label={'Edit pricing for ' + item.code}
                key={item.id}
                onClick={() => modal(<EditPrice item={item} channel={channel} entry={entry} />)}
              >
                <ProductLabel compact item={item} />
                <span className="priceColumn">
                  <small>Cost</small>
                  <b>{entry.costCents == null ? 'Unknown' : usd(entry.costCents)}</b>
                </span>
                <span className="priceColumn">
                  <small>Catalog</small>
                  <b>{usd(item.priceCents)}</b>
                </span>
                <span className="priceColumn effective">
                  <small>{channelLabel[channel]}</small>
                  <b>
                    {!!rule?.discountBps && <Percent size={12} />}
                    {usd(price)}
                  </b>
                </span>
                <ChevronRight size={16} />
              </button>
            );
          })}
      </section>
    </div>
  );
}
