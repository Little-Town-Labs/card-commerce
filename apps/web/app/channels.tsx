'use client';
import { useState } from 'react';
import { Plus, ArrowLeft, ChevronRight, Search, Boxes } from 'lucide-react';
import {
  channelLabel,
  marketplaces,
  matches,
  openJob,
  type ChannelSummary,
  type Marketplace,
  type ListingView,
  type ListingDraft,
  type Preview,
} from '@card/contracts';
import { Dialog, Empty, Form, Heading, request, Select, usd, usePanel, useStore } from './ui';
import { Inbox } from './channel-events';
import { JobDialog, Outbox } from './channel-jobs';
import { ProductLabel, description } from './items';
import { examples, ProfileForm, Payload } from './channel-profiles';

function ListingEditor({
  value,
  market,
  listing,
  queued,
}: {
  value: ChannelSummary;
  market: Marketplace;
  listing?: ListingView;
  queued: (m: Marketplace) => void;
}) {
  const { data, mutate } = useStore();
  const [channel, setChannel] = useState(listing?.marketplace ?? market);
  const [query, search] = useState('');
  const used = new Set(value.listings.filter((l) => l.marketplace === channel).map((l) => l.skuId));
  const options = data.items.filter(
    (item) => value.prices[item.id] && !used.has(item.id) && matches(item, query),
  );
  const [chosen, choose] = useState('');
  const item = listing
    ? data.items.find((i) => i.id === listing.skuId)
    : (options.find((i) => i.id === chosen) ?? options[0]);
  const [reference, change] = useState(listing?.externalSku);
  const [units, setUnits] = useState(String(listing?.confirmed || 1));
  const [profile, edit] = useState(listing?.profile ?? examples[market]);
  const [review, show] = useState<{ input: ListingDraft; preview: Preview }>();
  if (review) {
    const { preview, input } = review;
    return (
      <Dialog title="Review allocation" subtitle={channelLabel[channel] + ' · ' + input.externalSku}>
        <Form
          label="Queue update"
          submit={async (_, key) => {
            await mutate(
              '/channels/listings',
              { ...input, priceCents: preview.priceCents },
              { key, message: 'Update queued in the local simulator' },
            );
            queued(channel);
          }}
        >
          {item && <ProductLabel item={item} />}
          <div className="pricePreview">
            <div>
              <small>Unit price</small>
              <b>{usd(preview.priceCents)}</b>
            </div>
            <div>
              <small>Requested</small>
              <b>{input.quantity}</b>
            </div>
            <div>
              <small>Held on queue</small>
              <b>{preview.held}</b>
            </div>
          </div>
          <div className="marketNote">
            <Boxes />
            <div>
              <b>Stock set aside</b>
              <p>{preview.parts.map((l) => l.quantity + ' × ' + l.code).join(' · ')}</p>
              <small>
                Other channels cannot sell these units. Verify a reduction before releasing stock.
              </small>
            </div>
          </div>
          <Payload message={preview.message} />
          <button type="button" className="button" onClick={() => show(undefined)}>
            <ArrowLeft />
            Edit details
          </button>
        </Form>
      </Dialog>
    );
  }
  const externalSku = reference ?? item?.code ?? '';
  return (
    <Dialog
      wide
      title={listing ? 'Update listing' : 'New listing'}
      subtitle="Preview a fictional offer without reserving stock."
    >
      <Form
        label="Preview listing"
        stay
        disabled={!item}
        submit={async () => {
          if (!item) throw Error('Choose an item.');
          const input: ListingDraft = {
            locationId: data.locationId,
            marketplace: channel,
            profile,
            externalSku,
            quantity: Number(units),
            skuId: item.id,
            version: listing?.version ?? 0,
          };
          show({ input, preview: await request<Preview>('/channels/preview', input, {}, data) });
        }}
      >
        <div className="grid2">
          <label>
            Marketplace
            <Select
              value={channel}
              disabled={!!listing}
              onChange={(e) => {
                const m = e.target.value as Marketplace;
                setChannel(m);
                edit(examples[m]);
                change(undefined);
                choose('');
              }}
            >
              {marketplaces.map((m) => (
                <option key={m} value={m}>
                  {channelLabel[m]}
                </option>
              ))}
            </Select>
          </label>
          {!listing && (
            <label>
              Filter products
              <input
                placeholder="Name or SKU"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  change(undefined);
                }}
              />
            </label>
          )}
        </div>
        {listing && item ? (
          <ProductLabel item={item} />
        ) : (
          <label>
            Store product
            <Select
              required
              value={item?.id ?? ''}
              onChange={(e) => {
                choose(e.target.value);
                change(undefined);
              }}
            >
              {!options.length && <option value="">No unlisted products found</option>}
              {options.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.code} · {description(i)}
                </option>
              ))}
            </Select>
          </label>
        )}
        {item && (
          <div className="grid2">
            <label>
              Seller SKU
              <input
                required
                pattern="[A-Z0-9._\/\-]+"
                maxLength={48}
                readOnly={!!listing}
                value={externalSku}
                onChange={(e) => change(e.target.value.toUpperCase())}
              />
              <small>
                {channelLabel[channel]} price {usd(value.prices[item.id][channel])}
              </small>
            </label>
            <label>
              Listing quantity
              <input
                required
                type="number"
                min={listing?.confirmed ? 0 : 1}
                max={9999}
                value={units}
                onChange={(e) => setUnits(e.target.value)}
              />
              <small>
                {item.available + (listing?.confirmed ?? 0)} available here
                {listing?.confirmed ? ' · Use 0 to withdraw' : ''}
              </small>
            </label>
          </div>
        )}
        {listing && listing.confirmed > 0 && listing.priceCents !== listing.currentPriceCents && (
          <p className="marketNote">
            The verified offer is still priced at {usd(listing.priceCents!)}. Queue and verify the new
            price to update it.
          </p>
        )}
        <h3>Sample listing details</h3>
        <ProfileForm values={profile} edit={edit} locked={!!listing?.confirmed} />
        {listing?.confirmed ? (
          <small>Withdraw before changing the listing details.</small>
        ) : (
          <small>Use fictional references only. No seller connection is required.</small>
        )}
      </Form>
    </Dialog>
  );
}
function Listings({
  value,
  market,
  manage,
}: {
  value: ChannelSummary;
  market: Marketplace;
  manage: (l: ListingView) => void;
}) {
  const { data } = useStore();
  const [query, search] = useState('');
  const products = new Map(data.items.map((item) => [item.id, item]));
  const listings = value.listings.filter(
    (l) =>
      l.marketplace === market &&
      products.has(l.skuId) &&
      (matches(products.get(l.skuId)!, query) ||
        l.externalSku.toLowerCase().includes(query.trim().toLowerCase())),
  );
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>{channelLabel[market]} listings</h2>
        <div className="search">
          <Search />
          <input
            aria-label="Find listing"
            placeholder="Product or seller SKU"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      {!listings.length && (
        <Empty title={query ? 'No matching listings' : 'No listings here yet'}>
          {!query && <p>Choose a product and set aside units with New listing.</p>}
        </Empty>
      )}
      {listings.map((l) => (
        <button
          key={l.id}
          className="row listingRow"
          aria-label={(l.pendingJobId ? 'Review update for ' : 'Edit listing for ') + l.externalSku}
          onClick={() => manage(l)}
        >
          <ProductLabel compact item={products.get(l.skuId)!} />
          <span className="labelPair">
            <small>Seller SKU</small>
            <b>{l.externalSku}</b>
          </span>
          <span className="labelPair">
            <small>Verified</small>
            <b>
              {l.confirmed} {l.priceCents === null ? '' : ' · ' + usd(l.priceCents)}
            </b>
            {l.confirmed > 0 && l.priceCents !== l.currentPriceCents && (
              <span className="badge warn">Local {usd(l.currentPriceCents)}</span>
            )}
          </span>
          <span className="labelPair">
            <small>Held</small>
            <b>{l.held}</b>
          </span>
          <span className={'badge ' + (l.pendingJobId ? 'warn' : l.confirmed ? 'good' : '')}>
            {l.pendingJobId ? 'Pending · ' + l.target : l.confirmed ? 'Verified' : 'Inactive'}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
export function Markets() {
  const { data, modal } = useStore();
  const { value, status } = usePanel<ChannelSummary>('/channels?locationId=' + data.locationId);
  const [market, setMarket] = useState<Marketplace>('ebay');
  const [tab, show] = useState('Listings');
  function queued(m: Marketplace) {
    setMarket(m);
    show('Outbox');
  }
  return (
    <div className="stack">
      <Heading
        title="Marketplaces"
        description="Reserve stock and test order sync. All activity stays in this simulator."
      >
        <button
          className="button primary"
          disabled={!value || !data.items.length}
          onClick={() => value && modal(<ListingEditor market={market} value={value} queued={queued} />)}
        >
          <Plus />
          New listing
        </button>
      </Heading>
      {status}
      {value && (
        <>
          <div className="markets" role="group" aria-label="Select marketplace">
            {marketplaces.map((m) => {
              const active = value.listings.filter((l) => l.marketplace === m && l.confirmed > 0).length;
              const pending = value.jobs.filter((j) => j.marketplace === m && openJob(j)).length;
              return (
                <button
                  className="card"
                  key={m}
                  aria-label={channelLabel[m]}
                  aria-pressed={market === m}
                  onClick={() => setMarket(m)}
                >
                  <b>{channelLabel[m]}</b>
                  <small>{active} active</small>
                  <small>{pending} open</small>
                </button>
              );
            })}
          </div>
          <div className="tabs" role="group" aria-label="Channel activity">
            {['Listings', 'Outbox', 'Inbox'].map((key) => (
              <button key={key} aria-pressed={tab === key} onClick={() => show(key)}>
                {key}
              </button>
            ))}
          </div>
          {tab === 'Inbox' && <Inbox key={market} market={market} value={value} />}
          {tab === 'Outbox' && <Outbox key={market} market={market} value={value} />}
          {tab === 'Listings' && (
            <Listings
              key={market}
              value={value}
              market={market}
              manage={(listing) => {
                const job = value.jobs.find((j) => j.id === listing.pendingJobId);
                modal(
                  job ? (
                    <JobDialog value={value} job={job} />
                  ) : (
                    <ListingEditor market={market} listing={listing} value={value} queued={queued} />
                  ),
                );
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
