'use client';
import { useState } from 'react';
import { ChevronRight, Inbox as Tray, Plus } from 'lucide-react';
import {
  channelLabel,
  parsePrice,
  type ChannelSummary,
  type Marketplace,
  type InboxEntry,
  type InboundEvent,
} from '@card/contracts';
import { Dialog, Empty, Form, Select, date, field, usd, useStore } from './ui';
import { Payload } from './channel-profiles';

type Props = { value: ChannelSummary; market: Marketplace };
function TestEvent({ value, market }: Props) {
  const { mutate, data } = useStore();
  const [kind, choose] = useState('purchase');
  const active = value.listings.filter((l) => l.marketplace === market && l.confirmed > 0);
  const [eventId] = useState(() => 'TEST-' + crypto.randomUUID().slice(0, 8).toUpperCase());
  const [orderRef] = useState(() => 'ORDER-' + crypto.randomUUID().slice(0, 6).toUpperCase());
  const purchase = kind === 'purchase';
  const nodes = Array.from(new Set(active.map((l) => l.profile.shipNode).filter(Boolean)));
  const [node, setNode] = useState(nodes[0]);
  const listings = active.filter((l) => l.profile.shipNode === node);
  return (
    <Dialog
      title="Simulate order event"
      subtitle={channelLabel[market] + ' · Use fictional orders only.'}
    >
      <Form
        label="Record test event"
        disabled={purchase && !listings.length}
        submit={async (f, key) => {
          const address = {
            locationId: data.locationId,
            marketplace: market,
            eventId: field(f, 'eventId'),
            orderRef: field(f, 'orderRef'),
          };
          const items = listings
            .map((l) => ({
              externalSku: l.externalSku,
              revision: l.verifiedRevision,
              priceCents: l.priceCents!,
              lineRef: field(f, l.id + '-ref'),
              quantity: Number(f.get(l.id)),
            }))
            .filter((l) => l.quantity > 0);
          if (purchase && !items.length) throw Error('Enter a quantity on at least one line.');
          const event: InboundEvent = purchase
            ? {
                ...address,
                kind: 'purchase',
                items,
                node,
                taxBps: parsePrice(field(f, 'tax')),
                shippingCents: parsePrice(field(f, 'shipping')),
              }
            : { ...address, kind: 'cancel' };
          await mutate<InboxEntry>('/channels/events', event, {
            key,
            message: 'Event recorded. Review the inbox for its status.',
          });
        }}
      >
        <label>
          Event type
          <Select name="kind" value={kind} onChange={(e) => choose(e.target.value)}>
            <option value="purchase">Paid order</option>
            <option value="cancel">Cancel unshipped order</option>
          </Select>
        </label>
        <div className="grid2">
          <label>
            Order reference
            <input name="orderRef" defaultValue={orderRef} required maxLength={70} />
          </label>
          <label>
            Event ID
            <input name="eventId" defaultValue={eventId} required maxLength={70} />
          </label>
        </div>
        {purchase ? (
          <>
            {nodes.length > 0 && (
              <label>
                Fulfillment node
                <Select value={node} name="node" onChange={(e) => setNode(e.target.value)}>
                  {nodes.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </Select>
              </label>
            )}
            <h3>Verified offers</h3>
            {!listings.length ? (
              <p>Submit and verify a listing before testing a purchase.</p>
            ) : (
              <>
                <div className="list">
                  {listings.map((l, index) => (
                    <div key={l.id} className="row testItem">
                      <span className="labelPair">
                        <b>{l.externalSku}</b>
                        <small>
                          {usd(l.priceCents!)} · {l.confirmed} left
                        </small>
                        <small>Revision {l.verifiedRevision}</small>
                      </span>
                      <label>
                        Line reference
                        <input
                          maxLength={70}
                          name={l.id + '-ref'}
                          defaultValue={'LINE-' + (index + 1)}
                        />
                      </label>
                      <label>
                        Quantity
                        <input
                          name={l.id}
                          type="number"
                          min={0}
                          max={9999}
                          defaultValue={0}
                          aria-label={'Quantity of ' + l.externalSku}
                        />
                      </label>
                    </div>
                  ))}
                </div>
                <div className="grid2">
                  <label>
                    Test tax (%)
                    <input inputMode="decimal" name="tax" required defaultValue="0" />
                  </label>
                  <label>
                    Shipping (USD)
                    <input inputMode="decimal" name="shipping" required defaultValue="0.00" />
                  </label>
                </div>
              </>
            )}
          </>
        ) : (
          <p>
            Use the order’s original reference. If the sale has not arrived yet, retry this event after
            importing the sale.
          </p>
        )}
      </Form>
    </Dialog>
  );
}
function EventDialog({ entry }: { entry: InboxEntry }) {
  const { mutate, data } = useStore();
  const { event } = entry;
  const [exclude, setExclude] = useState(false);
  const readout = (
    <div className="stack">
      <div className="marketNote">
        <Tray />
        <div>
          <b className="capitalize">{entry.state}</b>
          <p>{entry.note}</p>
          <small>
            {event.eventId} · {date(entry.createdAt, data.retailer.timezone)}
          </small>
        </div>
      </div>
      {entry.orderId && <p>Find the original order in Orders by searching for {event.orderRef}.</p>}
      <Payload message={event} />
    </div>
  );
  return (
    <Dialog
      title={channelLabel[event.marketplace] + ' · ' + event.orderRef}
      subtitle={event.kind === 'purchase' ? 'Test purchase' : 'Test cancellation'}
    >
      {entry.state === 'waiting' ? (
        <Form
          label={exclude ? 'Confirm no test sale' : 'Retry event'}
          submit={(f, key) =>
            mutate(
              '/channels/events/' + entry.id + '/retry',
              {
                locationId: entry.event.locationId,
                ...(exclude ? { confirmNoSale: field(f, 'confirmNoSale') } : {}),
              },
              { key, message: 'Inbox checked again' },
            )
          }
        >
          {readout}
          {entry.reviewable && (
            <>
              <label className="row">
                <input
                  type="checkbox"
                  checked={exclude}
                  onChange={(e) => setExclude(e.target.checked)}
                />{' '}
                I verified no test sale occurred
              </label>
              {exclude && (
                <label>
                  Type the original order reference
                  <input name="confirmNoSale" required autoComplete="off" />
                  <small>
                    This excludes the unresolved purchase permanently. It never releases a listing by
                    itself.
                  </small>
                </label>
              )}
            </>
          )}
        </Form>
      ) : (
        readout
      )}
    </Dialog>
  );
}
export function Inbox({ value, market }: Props) {
  const { data, modal } = useStore();
  const [waiting, showWaiting] = useState(false);
  const events = value.events.filter(
    (e) =>
      e.event.marketplace === market && (!waiting || e.state === 'waiting' || e.state === 'conflict'),
  );
  return (
    <section className="card section">
      <div className="sectionBar">
        <h2>{channelLabel[market]} inbox</h2>
        <div className="actions">
          <Select
            value={waiting ? 'exceptions' : 'all'}
            aria-label="Show events"
            onChange={(e) => showWaiting(e.target.value === 'exceptions')}
          >
            <option value="all">All events</option>
            <option value="exceptions">Needs review</option>
          </Select>
          <button className="button" onClick={() => modal(<TestEvent market={market} value={value} />)}>
            <Plus />
            Test event
          </button>
        </div>
      </div>
      {!events.length && (
        <Empty title={waiting ? 'No exceptions' : 'No order events yet'}>
          {!waiting && <p>Try a test order or cancellation to inspect the result here.</p>}
        </Empty>
      )}
      {events.map((entry) => (
        <button
          className="row marketRow"
          key={entry.id}
          aria-label={'Review event ' + entry.event.eventId + ' ' + entry.state}
          onClick={() => modal(<EventDialog entry={entry} />)}
        >
          <span className="labelPair">
            <b>{entry.event.orderRef}</b>
            <small>
              {entry.event.kind === 'purchase' ? 'Purchase' : 'Cancellation'} · {entry.event.eventId}
            </small>
          </span>
          <span className="labelPair">
            <small>{date(entry.createdAt, data.retailer.timezone)}</small>
            <span>{entry.note}</span>
          </span>
          <span
            className={
              'badge capitalize ' +
              { waiting: 'warn', conflict: 'bad', applied: 'good', duplicate: '', excluded: '' }[
                entry.state
              ]
            }
          >
            {entry.state}
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
