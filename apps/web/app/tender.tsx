'use client';
import { useState } from 'react';
import { Banknote, CreditCard, Percent } from 'lucide-react';
import {
  parsePrice,
  totals,
  type Quote,
  type Receipt,
  type Decline,
  type PosTender,
  type Line,
  posTender,
} from '@card/contracts';
import { Dialog, Form, RequestError, Select, field, optionalAmount, usd, useStore } from './ui';

import { replaceCheckout } from './checkout-storage';

export function TestTax() {
  const { data, mutate } = useStore();
  return (
    <Dialog title="Test tax rate" subtitle="One illustrative rate on merchandise. Shipping is excluded.">
      <Form
        label="Save test rate"
        submit={(f, key) => {
          const taxBps = parsePrice(field(f, 'tax'));
          if (taxBps > 10000) throw Error('Enter a rate from 0 to 100%.');
          return mutate('/checkout-settings', { taxBps }, { key, message: 'Test tax updated' });
        }}
      >
        <label>
          Tax rate (%)
          <input name="tax" required inputMode="decimal" defaultValue={String(data.taxBps / 100)} />
        </label>
        <p>Use fictional rates for testing. This demo does not calculate jurisdictional taxes.</p>
      </Form>
    </Dialog>
  );
}
export function TestTaxSettings() {
  const { data, modal } = useStore();
  return (
    <section className="card section">
      <div className="row headingRow">
        <Percent />
        <div className="grow">
          <h2>Checkout</h2>
          <p>Test tax rate · {data.taxBps / 100}% on merchandise</p>
        </div>
        <button className="button" onClick={() => modal(<TestTax />)}>
          Edit test tax
        </button>
      </div>
    </section>
  );
}
export type CounterAttempt = {
  key: string;
  body: { locationId: string; holdId?: string; items: Line[]; quote: Quote; tender: PosTender };
};
export function TenderDialog({
  slot,
  started,
  onAttempt,
  quote,
  holdId,
  onPaid,
}: {
  slot: string;
  started: CounterAttempt | null;
  onAttempt: (value: CounterAttempt | null) => void;
  quote: Quote;
  holdId?: string;
  onPaid: (receipt: Receipt) => void;
}) {
  const { data, mutate, close, notify } = useStore();
  const { subtotalCents, taxCents, totalCents } = totals(quote.lines, quote.taxBps);
  const [pending, track] = useState(started);
  const [cash, update] = useState(optionalAmount(totalCents));
  const [method, setMethod] = useState<'cash' | 'card'>('cash');
  let cashCents: number | null = null;
  try {
    cashCents = parsePrice(cash);
  } catch {
    /* Incomplete drawer entry. */
  }
  return (
    <Dialog title="Checkout" subtitle="Training mode · No funds will move.">
      <Form
        label={pending ? 'Check the original sale' : 'Confirm test sale'}
        stay
        submit={async (f, key) => {
          const attempt = pending ?? {
            key,
            body: {
              locationId: data.locationId,
              holdId,
              items: quote.lines.map(({ skuId, quantity }) => ({ skuId, quantity })),
              quote,
              tender: posTender.parse(
                method === 'cash'
                  ? { method, cashCents: parsePrice(cash) }
                  : { method, simulation: field(f, 'simulation') },
              ),
            },
          };
          async function change(expected: CounterAttempt | null, next: CounterAttempt | null) {
            const result = await replaceCheckout<CounterAttempt | null>(slot, null, expected, next);
            onAttempt(result.current);
            if (!result.changed) {
              // Never bind someone else's pending request to this dialog's totals.
              close();
              const message = 'Checkout changed in another tab. Review the original sale in Register.';
              notify(message);
              throw Error(message);
            }
            track(result.current);
          }
          await change(pending, attempt);
          let result: Receipt | Decline;
          try {
            result = await mutate<Receipt | Decline>('/sales', attempt.body, { key: attempt.key });
          } catch (error) {
            if (
              error instanceof RequestError &&
              error.verifiedSale &&
              [400, 404, 409].includes(error.status)
            ) {
              await change(attempt, null);
              throw error;
            }
            throw Error('No confirmation received. Resume this checkout with the original tender.');
          }
          await change(attempt, null);
          if ('declined' in result)
            throw Error('Test card declined. Your basket is unchanged. Choose another tender.');
          onPaid(result);
        }}
      >
        <div className="totalsBlock">
          <div>
            <span>Merchandise</span>
            <b>{usd(subtotalCents)}</b>
          </div>
          <div>
            <span>Test tax ({quote.taxBps / 100}%)</span>
            <b>{usd(taxCents)}</b>
          </div>
          <div className="amountDue">
            <b>Total due</b>
            <b>{usd(totalCents)}</b>
          </div>
        </div>
        {pending ? (
          <div className="stack">
            <b>
              {pending.body.tender.method === 'cash'
                ? 'Cash received · ' + usd(pending.body.tender.cashCents)
                : 'Test card'}
            </b>
            <p>The original checkout is saved here. Confirm it again to recover its result.</p>
          </div>
        ) : (
          <>
            <input type="hidden" name="method" value={method} />
            <div className="grid2">
              <button
                type="button"
                className="button"
                aria-pressed={method === 'cash'}
                onClick={() => setMethod('cash')}
              >
                <Banknote />
                Test cash
              </button>
              <button
                type="button"
                className="button"
                aria-pressed={method === 'card'}
                onClick={() => setMethod('card')}
              >
                <CreditCard />
                Test card
              </button>
            </div>
            {method === 'cash' ? (
              <>
                <label>
                  Cash received (USD)
                  <input
                    required
                    inputMode="decimal"
                    name="cash"
                    value={cash}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => update(e.target.value)}
                  />
                </label>
                <div className="sectionBar">
                  <span>{cashCents !== null && cashCents < totalCents ? 'Still due' : 'Change'}</span>
                  <b>{cashCents === null ? '—' : usd(Math.abs(cashCents - totalCents))}</b>
                </div>
              </>
            ) : (
              <label>
                Simulated response
                <Select name="simulation">
                  <option value="approve">Approve</option>
                  <option value="decline">Decline</option>
                </Select>
              </label>
            )}
          </>
        )}
      </Form>
    </Dialog>
  );
}
