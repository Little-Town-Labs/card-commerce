'use client';
import { privatePreview } from './mode';
import { ExternalLink, Search, Store } from 'lucide-react';
import { useState } from 'react';
import { matches, parsePrice, themes, type ShopConfig } from '@card/contracts';
import { Empty, field, Form, Heading, optionalAmount, Select, usePanel, useStore } from './ui';
import { ProductLabel } from './items';
function ShopEditor({ config }: { config: ShopConfig | null }) {
  const { data, mutate } = useStore();
  const [selected, choose] = useState(config?.skuIds ?? []),
    [query, search] = useState('');
  const items = data.items.filter((i) => i.kind !== 'single' && matches(i, query));
  const initials = data.retailer.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 52);
  return (
    <Form
      label="Save storefront"
      cancel=""
      stay
      submit={async (f, key) => {
        if (!selected.length && f.has('enabled'))
          throw Error('Choose at least one offer to open the preview.');
        return mutate(
          '/storefront',
          {
            version: config?.version ?? 0,
            locationId: field(f, 'location'),
            name: field(f, 'name'),
            slug: field(f, 'slug'),
            theme: field(f, 'theme'),
            headline: field(f, 'headline'),
            shippingCents: parsePrice(field(f, 'shipping')),
            enabled: f.has('enabled'),
            skuIds: selected,
          },
          { key, message: 'Storefront saved' },
        );
      }}
    >
      <div className="storeConfig">
        <section className="card section stack">
          <h2>Store details</h2>
          <label>
            Storefront name
            <input
              name="name"
              required
              defaultValue={config?.name ?? data.retailer.name}
              maxLength={90}
            />
          </label>
          <label>
            {privatePreview ? 'Shop address' : 'Local shop address'}
            <input
              name="slug"
              required
              minLength={3}
              maxLength={52}
              defaultValue={config?.slug ?? initials}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
            />
            <small>
              Use lowercase letters, numbers and hyphens. Keep this address after the first order.
            </small>
          </label>
          <label>
            Headline
            <input
              name="headline"
              required
              defaultValue={config?.headline ?? 'Build your next deck.'}
              maxLength={90}
            />
          </label>
          <label>
            Color theme
            <Select name="theme" defaultValue={config?.theme ?? 'violet'}>
              {themes.map((t) => (
                <option key={t} value={t}>
                  {t[0].toUpperCase() + t.slice(1)}
                </option>
              ))}
            </Select>
          </label>
          <div className="grid2">
            <label>
              Fulfill from
              <Select name="location" defaultValue={config?.locationId ?? data.locationId}>
                {data.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              US shipping (USD)
              <input
                name="shipping"
                inputMode="decimal"
                required
                defaultValue={optionalAmount(config?.shippingCents ?? 595)}
              />
            </label>
          </div>
          <label className="checkLine">
            <input type="checkbox" name="enabled" defaultChecked={config?.enabled ?? false} />
            {privatePreview ? 'Enable private preview' : 'Enable local preview'}
          </label>
          <small>
            Customers can try shipping or free pickup. Orders use simulated payments and change demo
            stock.
          </small>
        </section>
        <section className="card section">
          <div className="sectionBar">
            <h2>Visible offers</h2>
            <span>{selected.length} selected</span>
          </div>
          <input type="hidden" name="items" value={JSON.stringify(selected)} />
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Find offers"
              placeholder="Filter products or scan a SKU"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
          </div>
          <div className="sectionBar selectionActions">
            <button
              type="button"
              className="link"
              onClick={() =>
                choose(Array.from(new Set([...selected, ...items.map((i) => i.id)])).slice(0, 1000))
              }
            >
              Select matches
            </button>
            <button type="button" className="link" onClick={() => choose([])}>
              Clear all
            </button>
          </div>
          <div className="shopList">
            {!items.length && <Empty title="No matching offers" />}
            {items.slice(0, 150).map((i) => (
              <label className="row checkLine" key={i.id}>
                <input
                  type="checkbox"
                  aria-label={'Show ' + i.code}
                  checked={selected.includes(i.id)}
                  onChange={(e) =>
                    choose(e.target.checked ? [...selected, i.id] : selected.filter((id) => id !== i.id))
                  }
                />
                <ProductLabel compact item={i} />
              </label>
            ))}
          </div>
          {items.length > 150 && (
            <small>Showing the first 150 matches. Search to narrow the selection.</small>
          )}
        </section>
      </div>
    </Form>
  );
}
export function StorefrontView() {
  const { value, status } = usePanel<{ config: ShopConfig | null }>('/storefront');
  const config = value?.config;
  return (
    <div className="stack">
      <Heading
        title="Storefront"
        description="Choose how your web shop looks and which products customers can buy."
      >
        {config?.enabled && (
          <a href={'/shop/' + config.slug} className="button primary" target="_blank" rel="noreferrer">
            <ExternalLink />
            Open shop
          </a>
        )}
      </Heading>
      {status}
      {value && (
        <>
          <div className="row card section shopAddress">
            <Store />
            <div className="grow">
              <b>{config?.enabled ? 'Preview enabled' : 'Preview disabled'}</b>
              <small>{config ? '/shop/' + config.slug : 'Set up the shop below.'}</small>
            </div>
            <span className="badge">{privatePreview ? 'Private preview' : 'Local only'}</span>
          </div>
          <ShopEditor key={config?.version ?? 0} config={config ?? null} />
        </>
      )}
    </div>
  );
}
