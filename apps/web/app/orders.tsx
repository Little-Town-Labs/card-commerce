'use client';
import { useState } from 'react';
import { ChevronRight, CreditCard, Package, RotateCcw, Search } from 'lucide-react';
import {
  can,
  channelLabel,
  orderQuantities,
  paidState,
  fulfillmentStatus,
  type Order,
  type OrderList,
} from '@card/contracts';
import { date, Dialog, Empty, field, Form, Heading, Select, usd, usePanel, useStore } from './ui';
import { UnitFields, chosenUnits } from './line-picker';
import { FulfillmentActions } from './fulfillment';
import { Sales } from './register';

const orderNo = (o: Order) => '#' + o.id.slice(0, 8).toUpperCase();
const deliveryLabel = { counter: 'Counter', pickup: 'Pickup', shipping: 'Shipping' } as const;
function ReturnEditor({ order }: { order: Order }) {
  const { mutate } = useStore();
  return (
    <Dialog
      title={'Return · ' + orderNo(order)}
      subtitle="Choose quantities to refund at the original price, including tax."
    >
      <Form
        label="Record test refund"
        submit={(f, key) =>
          mutate(
            '/orders/' + order.id + '/returns',
            {
              items: chosenUnits(f, order.lines),
              restock: field(f, 'disposition') === 'restock',
              reason: field(f, 'reason'),
            },
            { key, message: 'Test refund recorded' },
          )
        }
      >
        <UnitFields lines={orderQuantities(order).map((l) => ({ ...l, max: l.returnable }))} />
        <label>
          Inventory decision
          <Select name="disposition" required defaultValue="">
            <option value="" disabled>
              Choose a disposition
            </option>
            <option value="restock">Return to available stock</option>
            <option value="damaged">Keep out of stock</option>
          </Select>
        </label>
        <label>
          Reason
          <input name="reason" maxLength={90} required placeholder="e.g. Returned unopened" />
        </label>
      </Form>
    </Dialog>
  );
}
export function OrderDetail({ order: o }: { order: Order }) {
  const { data, modal, close, mutate } = useStore();
  const amounts = paidState(o),
    lines = orderQuantities(o);
  const canReturn =
    can(data.member.role, 'refunds') && amounts.settled && lines.some((l) => l.returnable > 0);
  return (
    <Dialog
      title={'Order ' + orderNo(o)}
      subtitle={channelLabel[o.checkout.channel] + ' · ' + date(o.createdAt, data.retailer.timezone)}
    >
      <div className="stack">
        <div className="actions">
          <span className={'badge ' + (amounts.state === 'paid' ? 'good' : '')}>{amounts.state}</span>
          <span>
            {deliveryLabel[o.checkout.delivery]} · {o.location}
          </span>
        </div>
        {o.checkout.delivery !== 'counter' && <FulfillmentActions order={o} />}
        <div>
          {lines.map((l) => (
            <div className="row" key={l.skuId}>
              <div className="grow">
                <b>{l.name}</b>
                <small>
                  {l.code} · {l.quantity} × {usd(l.priceCents)}
                </small>
                {o.checkout.delivery !== 'counter' && (
                  <small>
                    {l.unprepared} to prepare · {l.staged} ready · {l.handed} handed over
                  </small>
                )}
                {l.returned > 0 && <small>{l.returned} returned</small>}
                {l.canceled > 0 && <small>{l.canceled} canceled</small>}
              </div>
              <b>{usd(l.priceCents * l.quantity)}</b>
            </div>
          ))}
        </div>
        <div className="totalsBlock">
          <div>
            <span>Merchandise</span>
            <b>{usd(o.checkout.subtotalCents)}</b>
          </div>
          <div>
            <span>Test tax</span>
            <b>{usd(o.checkout.taxCents)}</b>
          </div>
          {!!o.checkout.shippingCents && (
            <div>
              <span>Shipping</span>
              <b>{usd(o.checkout.shippingCents)}</b>
            </div>
          )}
          <div>
            <span>Order total</span>
            <b>{usd(o.totalCents)}</b>
          </div>
          {amounts.refundedCents > 0 && (
            <div>
              <span>Refunded</span>
              <b>−{usd(amounts.refundedCents)}</b>
            </div>
          )}
          <div className="amountDue">
            <span>Net paid</span>
            <b>{usd(amounts.netCents)}</b>
          </div>
          {!!amounts.dueCents && (
            <div>
              <span>Outstanding</span>
              <b>{usd(amounts.dueCents)}</b>
            </div>
          )}
        </div>
        {o.shiftId &&
          can(data.member.role, 'refunds') &&
          ['pending', 'declined'].includes(amounts.state) && (
            <Form
              label="Update test payment"
              submit={(f, key) =>
                mutate(
                  '/register/' + o.shiftId + '/settle',
                  { orderId: o.id, decision: field(f, 'decision') },
                  { key, message: 'Test payment updated' },
                )
              }
            >
              <label>
                Reader simulation
                <Select required name="decision" defaultValue="">
                  <option disabled value="">
                    Choose outcome
                  </option>
                  {amounts.state === 'pending' ? (
                    <>
                      <option value="approve">Simulate approval</option>
                      <option value="decline">Simulate decline</option>
                    </>
                  ) : (
                    <option value="replace-cash">Record replacement cash</option>
                  )}
                </Select>
              </label>
            </Form>
          )}
        {canReturn && (
          <button className="button" onClick={() => modal(<ReturnEditor order={o} />)}>
            <RotateCcw />
            Record return
          </button>
        )}
        <div>
          <h3>Payment history</h3>
          {o.payments.map((e) => (
            <div className="row" key={e.op}>
              <CreditCard />
              <div className="grow">
                <b className="capitalize">
                  {e.method} · {e.kind}
                </b>
                <small>
                  {e.actor} · {date(e.at, data.retailer.timezone)}
                </small>
              </div>
              <span>{usd(e.amountCents)}</span>
            </div>
          ))}
        </div>
        <div>
          <h3>Order history</h3>
          {o.events.map((e) => (
            <div className="row" key={e.op}>
              <Package />
              <div className="grow">
                <b className="capitalize">
                  {e.kind} · {e.items.reduce((s, i) => s + i.quantity, 0)} units
                </b>
                <small>
                  {e.actor} · {date(e.at, data.retailer.timezone)}
                </small>
                {e.reason && (
                  <small>
                    {e.reason} · {e.restock ? 'Restocked' : 'Kept out of stock'}
                  </small>
                )}
              </div>
            </div>
          ))}
        </div>
        <button className="button" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  );
}

export function OrderView() {
  const { data, modal } = useStore();
  const { value, status } = usePanel<OrderList>('/orders?locationId=' + data.locationId);
  const [tab, choose] = useState('Orders'),
    [query, search] = useState('');
  const [queue, setQueue] = useState('all');
  const orders = (value?.orders || [])
    .filter(
      (o) =>
        queue === 'all' ||
        (queue === 'open'
          ? o.checkout.delivery !== 'counter' && orderQuantities(o).some((l) => l.remaining > 0)
          : queue === o.checkout.delivery),
    )
    .filter((o) =>
      [orderNo(o), o.buyer, ...o.lines.map((l) => l.name + ' ' + l.code)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  return (
    <div className="stack">
      <Heading title="Orders" description="Review sales, test payments and returns at this location." />
      {can(data.member.role, 'sell') && (
        <div className="actions tabChoices">
          {['Orders', 'Receipts', 'Declines'].map((t) => (
            <button className="button small" key={t} aria-pressed={t === tab} onClick={() => choose(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {status}
      {tab === 'Receipts' ? (
        <Sales />
      ) : tab === 'Declines' ? (
        <section className="card section">
          {value && !value.declines.length && <Empty title="No declined attempts" />}
          {value?.declines.map((e) => (
            <div className="row" key={e.op}>
              <CreditCard />
              <div className="grow">
                <b>Declined test card</b>
                <small>
                  {e.actor} · {date(e.at, data.retailer.timezone)}
                </small>
              </div>
              <b>{usd(e.amountCents)}</b>
            </div>
          ))}
        </section>
      ) : (
        <section className="card section">
          <div className="sectionBar">
            <div className="search">
              <Search />
              <input
                aria-label="Search orders"
                placeholder="Order number, name or SKU"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <div className="actions">
              <Select
                aria-label="Fulfillment filter"
                value={queue}
                onChange={(e) => setQueue(e.target.value)}
              >
                <option value="all">All orders</option>
                <option value="open">To fulfill</option>
                <option value="shipping">Shipping</option>
                <option value="pickup">Pickup</option>
              </Select>
              <p>{orders.length} orders</p>
            </div>
          </div>
          {value && !orders.length && (
            <Empty title={query ? 'No matching orders' : 'No orders yet'}>
              <p>Orders will appear here after checkout.</p>
            </Empty>
          )}
          {orders.map((o) => {
            const amount = paidState(o);
            return (
              <button
                key={o.id}
                className="row orderRow"
                onClick={() => modal(<OrderDetail order={o} />)}
                aria-label={'View order ' + orderNo(o)}
              >
                <div className="grow">
                  <b>
                    {orderNo(o)} · {o.buyer ?? o.actor}
                  </b>
                  <small>
                    {date(o.createdAt, data.retailer.timezone)} · {deliveryLabel[o.checkout.delivery]} ·{' '}
                    {fulfillmentStatus(o)}
                  </small>
                </div>
                <span className={'badge ' + (amount.state === 'paid' ? 'good' : '')}>
                  {amount.state}
                </span>
                <div className="priceColumn">
                  <b>{usd(o.totalCents)}</b>
                  <small>{o.lines.reduce((s, l) => s + l.quantity, 0)} units</small>
                </div>
                <ChevronRight size={16} />
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
