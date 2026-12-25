import { sql } from 'drizzle-orm';

// One projection for both the owner screen and the portable business export.
// Cancellation never changes whether an earlier invoice was paid.
export const subscriptionInvoices = sql`SELECT i.id,i.period,i.amount_cents,
 CASE WHEN EXISTS(SELECT FROM subscription_events e WHERE e.retailer_id=i.retailer_id
  AND e.invoice_id=i.id AND e.kind IN ('activated','renewed','recovered')) THEN 'paid' ELSE 'unpaid' END AS status
 FROM subscription_invoices i ORDER BY i.period`;
