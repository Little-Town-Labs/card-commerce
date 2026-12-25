'use client';

import { PackageCheck, Printer, Truck } from 'lucide-react';
import {
  can,
  carriers,
  fulfillmentStatus,
  orderQuantities,
  paidState,
  type Fulfill,
  type Order,
} from '@card/contracts';
import { date, Dialog, Form, field, Select, useStore } from './ui';
import { chosenUnits, UnitFields } from './line-picker';

type Action = Fulfill['action'];
const actions = {
  prepare: ['Prepare items', 'Confirm preparation', 'Items prepared'],
  ship: ['Record shipment', 'Confirm shipment', 'Test shipment recorded'],
  collect: ['Collect pickup', 'Confirm collection', 'Test pickup recorded'],
  cancel: ['Cancel units', 'Cancel & refund', 'Units restocked and test refund recorded'],
} satisfies Record<Action, string[]>;

function Step({ order, action }: { order: Order; action: Action }) {
  const { mutate } = useStore();
  const [title, label, message] = actions[action];
  const lines = orderQuantities(order).map((line) => ({
    ...line,
    max: action === 'cancel' ? line.remaining : action === 'prepare' ? line.unprepared : line.staged,
  }));
  return (
    <Dialog
      title={title}
      subtitle={
        action === 'cancel'
          ? 'Return unfulfilled items to stock and refund the original amount. Cancel unpacked units first.'
          : 'Choose units for this step. Use fictional details only.'
      }
    >
      <Form
        label={label}
        submit={(form, key) =>
          mutate(
            '/orders/' + order.id + '/fulfillment',
            {
              locationId: order.locationId,
              action,
              items: chosenUnits(form, order.lines),
              ...(action === 'ship'
                ? { carrier: field(form, 'carrier'), tracking: field(form, 'tracking') }
                : action === 'cancel'
                  ? { reason: field(form, 'reason') }
                  : {}),
            },
            { key, message },
          )
        }
      >
        <UnitFields lines={lines} />
        {action === 'ship' && (
          <>
            <label>
              Carrier
              <Select name="carrier" defaultValue="Test carrier">
                {carriers.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </label>
            <label>
              Test tracking number
              <input
                name="tracking"
                required
                minLength={3}
                maxLength={50}
                pattern="[a-zA-Z0-9\-]+"
                title="Use letters, numbers and hyphens"
                placeholder="e.g. TEST-101"
              />
            </label>
          </>
        )}
        {action === 'cancel' && (
          <label>
            Cancellation reason
            <input name="reason" maxLength={90} required />
          </label>
        )}
      </Form>
    </Dialog>
  );
}

function PackingList({ order }: { order: Order }) {
  const { data } = useStore();
  return (
    <Dialog
      title={'Packing list · #' + order.id.slice(0, 8).toUpperCase()}
      subtitle={data.retailer.name + ' · ' + order.location}
    >
      <div className="packingList stack">
        <p>Test order · {order.checkout.delivery === 'shipping' ? 'Shipping' : 'Local pickup'}</p>
        <div>
          <b>{order.buyer}</b>
          {order.destination && <p>{order.destination}</p>}
        </div>
        {orderQuantities(order)
          .filter((l) => l.remaining > 0)
          .map((l) => (
            <div key={l.skuId} className="row">
              <div className="grow">
                <b>{l.name}</b>
                <small>
                  {l.code} · {l.variant}
                </small>
              </div>
              <div>
                <b>{l.unprepared} to pack</b>
                <small>{l.staged} ready</small>
              </div>
            </div>
          ))}
        <button className="button primary" onClick={() => window.print()}>
          <Printer /> Print list
        </button>
      </div>
    </Dialog>
  );
}

export function FulfillmentActions({ order }: { order: Order }) {
  const { data, modal } = useStore();
  const lines = orderQuantities(order);
  const open = lines.some((l) => l.remaining > 0);
  const paid = paidState(order);
  const ready = paid.settled;
  const step = (action: Action) => (
    <button className="button small" onClick={() => modal(<Step order={order} action={action} />)}>
      {actions[action][0]}
    </button>
  );
  return (
    <section className="dispatch">
      <div className="actions">
        <h3>{fulfillmentStatus(order)}</h3>
        <span>{order.buyer}</span>
      </div>
      {order.destination && <p>{order.destination}</p>}
      {order.fulfillments.map((e) => (
        <div key={e.op} className="row">
          {e.kind === 'ship' ? <Truck /> : <PackageCheck />}
          <div className="grow">
            <b>
              {e.kind === 'ship' ? 'Shipped' : e.kind === 'prepare' ? 'Prepared' : 'Collected'} ·{' '}
              {e.items
                .map((i) => i.quantity + ' × ' + order.lines.find((l) => l.skuId === i.skuId)?.code)
                .join(', ')}
            </b>
            {e.carrier && (
              <small>
                {e.carrier} · {e.tracking}
              </small>
            )}
            <small>
              {e.actor} · {date(e.at, data.retailer.timezone)}
            </small>
          </div>
        </div>
      ))}
      {open && can(data.member.role, 'fulfill') && (
        <div className="actions">
          {ready && lines.some((l) => l.unprepared > 0) && step('prepare')}
          {ready &&
            lines.some((l) => l.staged > 0) &&
            step(order.checkout.delivery === 'shipping' ? 'ship' : 'collect')}
          {can(data.member.role, 'refunds') && step('cancel')}
          <button className="button small" onClick={() => modal(<PackingList order={order} />)}>
            <Printer /> Packing list
          </button>
        </div>
      )}
    </section>
  );
}
