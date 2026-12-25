'use client';
import { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { parsePrice, type Setup, type SimulationInput } from '@card/contracts';
import { date, Dialog, Form, Heading, usd, useStore, usePanel, type Page } from './ui';

const core = [
  ['location', 'Name your location', 'Check the store name and local time zone.', 'Settings'],
  [
    'catalog',
    'Add a product',
    'Create a sealed product or accessory, or open Imports for a sample file.',
    'Inventory',
  ],
  ['received', 'Receive stock', 'Open a physical SKU and receive units at this location.', 'Inventory'],
  [
    'sale',
    'Finish a test sale',
    'Complete payment and hand over the items. A cash sale works here.',
    'Register',
  ],
] as const;
const extras = [
  ['team', 'Add a teammate', 'Invite a member and accept the demo invitation.', 'Team'],
  ['register', 'Open a shift', 'Allocate stock to a register for offline sales.', 'Register'],
  [
    'storefront',
    'Enable your shop',
    'Offer shipping and local pickup from this location.',
    'Storefront',
  ],
  [
    'rehearsal',
    'Rehearse rollback',
    'Create a checkpoint and replay a test operation. Check the result in Pilot.',
    'Pilot',
  ],
] as const;

function Step({
  done,
  title,
  detail,
  page,
}: {
  done: boolean;
  title: string;
  detail: string;
  page: Page;
}) {
  const { navigate } = useStore();
  return (
    <button
      className="ccStep"
      aria-label={title + ' · ' + (done ? 'Done' : 'To do') + ' · Open ' + page}
      onClick={() => navigate(page)}
    >
      <span className={done ? 'ccStepIcon done' : 'ccStepIcon'}>{done && <Check />}</span>
      <span className="grow">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      <ChevronRight />
    </button>
  );
}

function Steps({ value }: { value: Setup }) {
  const complete = core.filter(([name]) => value.steps[name]).length;
  return (
    <div className="ccReportGrid">
      <section className="card section">
        <div className="sectionBar">
          <h2>First sale</h2>
          <span className={'badge ' + (complete === core.length ? 'good' : '')}>
            {complete} of {core.length} done
          </span>
        </div>
        <progress
          className="ccProgress"
          value={complete}
          max={core.length}
          aria-label="First sale steps"
        />
        {core.map(([name, title, detail, page]) => (
          <Step key={name} done={value.steps[name]} title={title} detail={detail} page={page} />
        ))}
      </section>
      <section className="card section">
        <div className="sectionBar">
          <h2>More to try</h2>
          <small>Optional</small>
        </div>
        {extras.map(([name, title, detail, page]) => (
          <Step key={name} done={value.optional[name]} title={title} detail={detail} page={page} />
        ))}
      </section>
    </div>
  );
}

export function SetupView() {
  const { data } = useStore();
  const [tab, setTab] = useState('First steps');
  const { value, status } = usePanel<Setup>('/setup?locationId=' + data.locationId);
  return (
    <div className="stack">
      <Heading
        title="Setup"
        description={
          data.retailer.name +
          ' · ' +
          data.locations.find((l) => l.id === data.locationId)?.name +
          ' · ' +
          data.retailer.timezone
        }
      />
      <div className="ccTabs" role="group" aria-label="Setup sections">
        {['First steps', 'Test subscription'].map((name) => (
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {status}
      {value && (tab === 'First steps' ? <Steps value={value} /> : <TestPlan value={value} />)}
    </div>
  );
}

const stateNames = { trial: 'Trial', active: 'Active', past_due: 'Past due', canceled: 'Canceled' };
function PlanDialog({
  input,
  title,
  detail,
  submit,
}: {
  input: SimulationInput;
  title: string;
  detail: string;
  submit: string;
}) {
  const { data, mutate } = useStore();
  return (
    <Dialog title={title} subtitle={data.retailer.name + ' · Simulation only'}>
      <Form
        label={submit}
        variant={input.action === 'cancel' ? 'danger' : 'primary'}
        cancel="Go back"
        submit={(_, key) => mutate('/setup/subscription', input, { key, message: 'Test plan updated.' })}
      >
        <div className="stack">
          <b>{detail}</b>
          <p>This affects the fictional subscription for all locations. No charge will be made.</p>
        </div>
      </Form>
    </Dialog>
  );
}

function TestPlan({ value }: { value: Setup }) {
  const { retailerId, simulation: plan } = value;
  const { modal } = useStore();
  const [amount, setAmount] = useState('');
  const target = { retailerId, version: plan.version };
  let cents = 0;
  try {
    cents = parsePrice(amount.trim());
  } catch {
    /* Invalid input stays local. */
  }
  const latest = plan.invoices.at(-1);
  const open = (input: SimulationInput, title: string, detail: string, submit: string) =>
    modal(<PlanDialog input={input} title={title} detail={detail} submit={submit} />);
  const monthly = plan.monthlyCents === null ? '' : usd(plan.monthlyCents);
  function renew(outcome: 'paid' | 'decline') {
    const paid = outcome === 'paid';
    open(
      { ...target, action: 'renew', outcome },
      paid ? 'Test a renewal' : 'Test a failed renewal',
      'Record month ' +
        ((latest?.period ?? 0) + 1) +
        ' for ' +
        monthly +
        ' as ' +
        (paid ? 'paid.' : 'unpaid. Retry the same invoice later.'),
      paid ? 'Confirm renewal' : 'Confirm decline',
    );
  }
  return (
    <>
      <div className="ccNotice">
        <b>Simulation only</b>
        <p>
          Choose a fictional amount for this retailer. Each renewal is manual. Test invoices never affect
          sales, access or reporting.
        </p>
      </div>
      <section className="card section">
        <div className="sectionBar">
          <h2>Monthly plan</h2>
          <span
            className={
              'badge ' + (plan.status === 'active' ? 'good' : plan.status === 'past_due' ? 'warn' : '')
            }
          >
            {stateNames[plan.status]}
          </span>
        </div>
        {plan.status === 'trial' && (
          <div className="stack">
            <label className="ccTestAmount">
              Test amount per month (USD)
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                maxLength={9}
                autoComplete="off"
                onChange={(e) => setAmount(e.target.value)}
              />
              {amount && !cents ? (
                <small>Enter $0.01 to $999,999.99 with up to two decimal places.</small>
              ) : null}
            </label>
            <div className="actions">
              <button
                className="button primary"
                disabled={!cents}
                onClick={() =>
                  open(
                    { ...target, action: 'activate', monthlyCents: cents, confirmed: true },
                    'Review activation',
                    'Record the first month as paid at ' + usd(cents) + ' per month.',
                    'Activate test plan',
                  )
                }
              >
                Review amount
              </button>
            </div>
          </div>
        )}
        {latest && (
          <div className="stack">
            <p>
              <b>{monthly}</b> per month · Month {latest.period} is {latest.status}.
            </p>
            <div className="actions ccPlanActions">
              {plan.status === 'active' && (
                <>
                  <button className="button primary" onClick={() => renew('paid')}>
                    Renew one month
                  </button>
                  <button className="button" onClick={() => renew('decline')}>
                    Simulate decline
                  </button>
                </>
              )}
              {plan.status === 'past_due' && (
                <button
                  className="button primary"
                  onClick={() =>
                    open(
                      { ...target, action: 'retry', invoiceId: latest.id },
                      'Retry test invoice',
                      'Record ' +
                        monthly +
                        ' for month ' +
                        latest.period +
                        ' as paid. No new invoice will be created.',
                      'Confirm retry',
                    )
                  }
                >
                  Retry invoice
                </button>
              )}
              {plan.status !== 'canceled' && (
                <button
                  className="button"
                  onClick={() =>
                    open(
                      { ...target, action: 'cancel' },
                      'Cancel test plan?',
                      'This ends the simulation for this retailer. Invoices, sales and access stay available.' +
                        (latest.status === 'unpaid'
                          ? ' Month ' + latest.period + ' will remain unpaid.'
                          : ''),
                      'Confirm cancellation',
                    )
                  }
                >
                  Cancel test plan
                </button>
              )}
            </div>
            {plan.status === 'canceled' && (
              <p>The simulation has ended. All sales tools and the owner export are still available.</p>
            )}
          </div>
        )}
      </section>
      {latest && <InvoiceHistory plan={plan} />}
    </>
  );
}

function InvoiceHistory({ plan }: { plan: Setup['simulation'] }) {
  const { data } = useStore();
  const events = {
    activated: 'Activated',
    renewed: 'Renewed',
    declined: 'Declined',
    recovered: 'Retry paid',
    canceled: 'Canceled',
  };
  const periods = new Map(plan.invoices.map((i) => [i.id, i.period]));
  return (
    <div className="ccReportGrid">
      <section className="card section">
        <div className="sectionBar">
          <h2>Test invoices</h2>
          <small>Newest first</small>
        </div>
        {plan.invoices
          .slice()
          .reverse()
          .map((invoice) => (
            <details className="ccEntry" key={invoice.id}>
              <summary>
                <span className="grow">
                  <b>Month {invoice.period}</b>
                </span>
                <span>
                  <b>{usd(invoice.amountCents)}</b>
                  <small className="capitalize">{invoice.status}</small>
                </span>
                <ChevronRight />
              </summary>
              <small className="ccReference">Invoice {invoice.id}</small>
            </details>
          ))}
      </section>
      <section className="card section">
        <div className="sectionBar">
          <h2>Plan history</h2>
          <small>{data.retailer.timezone}</small>
        </div>
        {plan.events
          .slice()
          .reverse()
          .map((event) => (
            <details className="ccEntry" key={event.id}>
              <summary>
                <span className="grow">
                  <b>{events[event.kind]}</b>
                  <small>{event.actor}</small>
                </span>
                <span>
                  <b>{event.invoiceId ? 'Month ' + periods.get(event.invoiceId) : 'All locations'}</b>
                  <small>{date(event.createdAt, data.retailer.timezone)}</small>
                </span>
                <ChevronRight />
              </summary>
              <small className="ccReference">
                Version {event.version} · {new Date(event.createdAt).toISOString()}
              </small>
              <small className="ccReference">Operation {event.id}</small>
              {event.invoiceId && <small className="ccReference">Invoice {event.invoiceId}</small>}
            </details>
          ))}
      </section>
    </div>
  );
}
