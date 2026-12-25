'use client';
import {
  ebayExample,
  amazonExample,
  walmartExample,
  type Marketplace,
  type ProfileFields,
  type ExampleMessage,
} from '@card/contracts';

export const examples: Record<Marketplace, ProfileFields> = {
  ebay: ebayExample,
  amazon: amazonExample,
  walmart: walmartExample,
};
const labels: Record<string, string> = {
  gtin: 'Sample GTIN-14',
  shipNode: 'Shipping node',
  asin: 'Sample ASIN',
  productType: 'Product type',
  marketplaceId: 'Marketplace ID',
  format: 'Offer format',
  categoryId: 'Category number',
  merchantLocationKey: 'Merchant location',
  paymentPolicyId: 'Payment policy',
  fulfillmentPolicyId: 'Fulfillment policy',
  returnPolicyId: 'Return policy',
};
export function ProfileForm({
  values,
  edit,
  locked,
}: {
  values: ProfileFields;
  edit: (v: ProfileFields) => void;
  locked: boolean;
}) {
  return (
    <div className="grid2">
      {Object.entries(values).map(([key, value]) => (
        <label key={key}>
          {labels[key] ?? key}
          <input
            required
            maxLength={70}
            value={value}
            readOnly={locked || ['format', 'marketplaceId'].includes(key)}
            onChange={(e) => edit({ ...values, [key]: e.target.value })}
          />
        </label>
      ))}
    </div>
  );
}
export function Payload({ message }: { message: ExampleMessage }) {
  return (
    <details className="marketSample">
      <summary>Example payload</summary>
      <pre>{JSON.stringify(message, null, 2)}</pre>
      <small>For testing only. Nothing is sent to a seller account.</small>
    </details>
  );
}
