'use client';
import { CheckCircle2, CircleDashed, ChevronRight, Flag, RotateCcw } from 'lucide-react';
import type { Boundary, Effect, PilotReport } from '@card/contracts';
import { Dialog, Form, date, counted, useStore } from './ui';
import { dollars } from './reporting';

function Action({ value: v, create }: { value: PilotReport; create: boolean }) {
  const { mutate, data } = useStore();
  const title = create ? 'Save checkpoint' : 'Run rehearsal';
  return (
    <Dialog
      title={title}
      subtitle={data.locations.find((l) => l.id === v.locationId)?.name + ' · Simulation only'}
    >
      <Form
        label={title}
        submit={async (_, key) => {
          const body = create
            ? { locationId: v.locationId }
            : { locationId: v.locationId, checkpointId: v.checkpoint!.id };
          await mutate('/pilot/' + (create ? 'checkpoints' : 'rehearsals'), body, {
            key,
            message: create ? 'Checkpoint saved' : 'Rehearsal recorded',
          });
        }}
      >
        {create ? (
          <p>
            Save a new starting point for all four journals. Earlier checkpoints stay in the export.
            Rehearse with at least one new order or refund after saving.
          </p>
        ) : (
          <p>
            Read all activity since checkpoint {v.checkpoint?.id.slice(0, 8).toUpperCase()} and compare
            the reconstructed balances and events with current records.
          </p>
        )}
        <p>
          This exercise records evidence only. It cannot restore a database, change inventory, contact
          providers or replay payments.
        </p>
      </Form>
    </Dialog>
  );
}
const labels: Record<keyof Boundary, string> = {
  movements: 'Stock movements',
  orders: 'Orders',
  payments: 'Payments',
  fulfillments: 'Fulfillment',
};
function Entry({ event: e }: { event: Effect }) {
  return (
    <div className="ccGap">
      <b className="capitalize">
        {e.kind} · #{e.sequence}
      </b>
      <span>
        {e.code ?? e.skuId}
        {e.units !== undefined ? ' · ' + (e.units > 0 && e.kind === 'stock' ? '+' : '') + e.units : ''}
      </span>
      {e.amountCents !== undefined && (
        <span>
          {e.method} {dollars(e.amountCents)}
        </span>
      )}
      {e.orderId && <small>Order {e.orderId}</small>}
      {e.tracking && (
        <small>
          {e.carrier} · {e.tracking}
        </small>
      )}
    </div>
  );
}
export function Rollback({ value: v }: { value: PilotReport }) {
  const { modal } = useStore();
  const { checkpoint: start, rehearsal: last } = v;
  const fresh = () => modal(<Action value={v} create />);
  return (
    <>
      <section className="card section">
        <div className="sectionBar">
          <h2>Rollback rehearsal</h2>
          <button className="button" onClick={fresh}>
            <Flag />
            {start ? 'New checkpoint' : 'Create checkpoint'}
          </button>
        </div>
        {!start ? (
          <p>
            Capture the current location, record a test transaction, then return to verify the stock,
            orders, payments and fulfillment recorded since the checkpoint.
          </p>
        ) : (
          <>
            <p>
              Starting point {start.id.slice(0, 8).toUpperCase()} · {start.actor} ·{' '}
              {date(start.at, start.timezone)} · {start.timezone}
            </p>
            <dl className="ccFigures">
              {(Object.keys(labels) as (keyof Boundary)[]).map((key) => (
                <div key={key}>
                  <dt>{labels[key]}</dt>
                  <dd>
                    #{start.boundary[key]} {last && ' → #' + last.boundary[key]}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="ccDay ccHint">
              <p className="grow">
                Journal positions at the checkpoint{last ? ' and latest replay' : ''}. These are sequence
                numbers.
              </p>
              {start.timezone !== v.timezone ? (
                <p>Create a new checkpoint after a time zone change.</p>
              ) : (
                <button
                  className="button primary"
                  onClick={() => modal(<Action value={v} create={false} />)}
                >
                  <RotateCcw />
                  Rehearse rollback
                </button>
              )}
            </div>
          </>
        )}
      </section>
      {last && (
        <section className="card section">
          <div className="sectionBar">
            <h2>Replayed activity</h2>
            <span
              className={
                'badge ' +
                (last.stale ? 'warn' : last.matched && last.operations.length ? 'good' : 'bad')
              }
            >
              {last.stale
                ? 'Stale'
                : !last.matched
                  ? 'Difference'
                  : !last.operations.length
                    ? 'No activity'
                    : 'Reconciled'}
            </span>
          </div>
          <p>
            {counted(last.operations.length, 'operation')} · {date(last.at, v.timezone)} · {last.actor}
          </p>
          {last.stale && (
            <p className="ccHint">
              Records changed after this rehearsal. Check the journals and run it again.
            </p>
          )}
          {!last.operations.length && (
            <p className="ccHint">
              Record a test transaction after the checkpoint, then run the rehearsal again.
            </p>
          )}
          {last.differences.map((x) => (
            <p key={x} className="ccGap">
              Investigate {x}
            </p>
          ))}
          {last.operations.map((op) => (
            <details className="ccEntry" key={op.operationId}>
              <summary>
                <span className="grow">
                  <b>
                    {op.operationId.slice(0, 8).toUpperCase()} · {date(op.at, v.timezone)}
                  </b>
                  <small>{op.effects.map((e) => e.kind).join(' · ')}</small>
                </span>
                <ChevronRight />
              </summary>
              <small className="ccReference">Operation {op.operationId}</small>
              {op.effects.map((e, i) => (
                <Entry event={e} key={i} />
              ))}
            </details>
          ))}
          <div className="ccDay ccHint">
            {last.matched && !last.stale && last.operations.length ? <CheckCircle2 /> : <CircleDashed />}
            <p className="grow">
              Compare these rows with the full owner export. The existing systems remain authoritative.
            </p>
          </div>
        </section>
      )}
    </>
  );
}
