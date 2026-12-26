'use client';
import { useState } from 'react';
import { PackageOpen, Plus, Trash2, Layers3 } from 'lucide-react';
import { can, capacity, type Sku, type Line } from '@card/contracts';
import { Dialog, field, Form, useStore, usd } from './ui';
import { description, productFields, ProductLabel, SkuFields } from './items';
import { PhysicalPicker } from './stock';

export function BundleEditor() {
  const { data, mutate } = useStore();
  const [parts, setParts] = useState<Line[]>([]);
  const [picking, setPicking] = useState(true);
  const items = new Map(data.items.map((x) => [x.id, x]));
  const number = capacity(parts, items);
  const unitPrice = parts.reduce((v, c) => v + items.get(c.skuId)!.priceCents * c.quantity, 0);
  function add(skuId: string) {
    setParts([...parts, { skuId, quantity: 1 }]);
    setPicking(false);
  }
  return (
    <Dialog
      title="Create bundle"
      subtitle="Sell one or more products together. Only the components carry stock."
      wide
    >
      <Form
        label="Create bundle"
        disabled={!parts.length || picking}
        submit={(form) =>
          mutate(
            '/bundles',
            {
              name: field(form, 'name'),
              collection: field(form, 'collection'),
              ...productFields(form),
              components: parts,
            },
            { message: 'Bundle created' },
          )
        }
      >
        <SkuFields virtual />
        <hr />
        <div className="sectionBar">
          <h3>Components</h3>
          {!picking &&
            parts.length <
              Math.min(
                50,
                data.items.filter((x) => x.kind !== 'bundle' && x.kind !== 'single').length,
              ) && (
              <button className="link" type="button" onClick={() => setPicking(true)}>
                <Plus />
                Add component
              </button>
            )}
        </div>
        {parts.map((p, k) => (
          <div className="part" key={p.skuId}>
            <ProductLabel item={items.get(p.skuId)!} compact />
            <input
              aria-label={'Units of ' + items.get(p.skuId)!.code}
              type="number"
              inputMode="numeric"
              min={1}
              max={9999}
              required
              value={p.quantity || ''}
              onChange={(e) =>
                setParts(parts.map((x, i) => (i === k ? { ...x, quantity: Number(e.target.value) } : x)))
              }
            />
            <button
              type="button"
              className="icon"
              aria-label={'Remove ' + items.get(p.skuId)!.code}
              onClick={() => {
                setParts(parts.filter((x) => x !== p));
                if (parts.length === 1) setPicking(true);
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {picking && (
          <>
            <PhysicalPicker
              title="Component"
              itemId=""
              onChange={add}
              exclude={parts.map((p) => p.skuId)}
            />
            {!!parts.length && (
              <button type="button" className="link" onClick={() => setPicking(false)}>
                Done choosing
              </button>
            )}
          </>
        )}
        {!!parts.length && (
          <div className="stockSummary">
            <span>
              Can build <b>{Number.isFinite(number) ? number : 0}</b>
            </span>
            <span>
              Separate price <b>{usd(unitPrice)}</b>
            </span>
          </div>
        )}
      </Form>
    </Dialog>
  );
}

function DefinePackage({ parent }: { parent: Sku }) {
  const { mutate } = useStore();
  const [child, setChild] = useState('');
  return (
    <Dialog
      title="Define package"
      subtitle="Choose the physical product inside one intact package. This definition will be fixed."
    >
      <Form
        label="Save definition"
        disabled={!child}
        submit={(f) =>
          mutate(
            '/packaging',
            { parentId: parent.id, childId: child, units: Number(field(f, 'units')) },
            { message: 'Packaging defined' },
          )
        }
      >
        <ProductLabel item={parent} />
        <PhysicalPicker itemId={child} onChange={setChild} exclude={[parent.id]} title="Contents" />
        <label>
          Units per package
          <input
            type="number"
            name="units"
            required
            min={1}
            max={1000000}
            inputMode="numeric"
            defaultValue={1}
          />
        </label>
      </Form>
    </Dialog>
  );
}

function OpenPackage({ parentId }: { parentId: string }) {
  const { data, mutate } = useStore();
  const [amount, setAmount] = useState(1);
  const item = data.items.find((s) => s.id === parentId)!;
  const child = data.items.find((x) => x.id === item.opensTo!.skuId)!;
  const units = amount * item.opensTo!.quantity;
  return (
    <Dialog title="Open package" subtitle="Only record this after physically opening the sealed stock.">
      <Form
        label="Confirm opening"
        disabled={amount < 1 || amount > item.available}
        submit={(_, key) =>
          mutate(
            '/openings',
            { parentId, locationId: data.locationId, quantity: amount },
            { key, message: units + ' units added to ' + child.code },
          )
        }
      >
        <ProductLabel item={item} />
        <label>
          Packages to open
          <input
            name="quantity"
            inputMode="numeric"
            required
            min={1}
            max={item.available}
            type="number"
            value={amount || ''}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
        <div className="facts">
          <div>
            <small>Intact after opening</small>
            <b>{item.onHand - amount}</b>
          </div>
          <div>
            <small>Units received</small>
            <b>
              +{units} {child.code}
            </b>
          </div>
        </div>
        <ProductLabel item={child} compact />
      </Form>
    </Dialog>
  );
}

export function OfferDetails({ item }: { item: Sku }) {
  const { data, modal } = useStore();
  const role = data.member.role;
  const items = new Map(data.items.map((x) => [x.id, x]));
  if (item.kind === 'bundle')
    return (
      <div className="recipe">
        <h3>Bundle components</h3>
        {item.components.map((c) => {
          const part = items.get(c.skuId)!;
          return (
            <div className="row" key={part.id}>
              <ProductLabel item={part} compact />
              <span className="grow" />
              <div>
                <b>× {c.quantity}</b>
                <small>{part.available} available</small>
              </div>
            </div>
          );
        })}
      </div>
    );
  if (item.opensTo)
    return (
      <div className="stack">
        <p>
          Each intact package contains{' '}
          <b>
            {item.opensTo.quantity} × {description(items.get(item.opensTo.skuId)!)}
          </b>
          .
        </p>
        {can(role, 'stock') && (
          <button
            className="button"
            disabled={!item.available}
            onClick={() => modal(<OpenPackage parentId={item.id} />)}
          >
            <PackageOpen />
            Open package
          </button>
        )}
      </div>
    );
  if (['box', 'case'].includes(item.kind) && can(role, 'catalog'))
    return (
      <button className="button" onClick={() => modal(<DefinePackage parent={item} />)}>
        <Layers3 />
        Define package
      </button>
    );
  return null;
}
