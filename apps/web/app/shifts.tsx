'use client';
import { useState, useEffect } from 'react';
import { CloudOff, MonitorSmartphone, Search } from 'lucide-react';
import { can, matches, parsePrice, type ShiftDetails } from '@card/contracts';
import { date, Dialog, field, Form, Problem, usd, usePanel, useStore } from './ui';
import { prepareDevice, readDevice, finishOpening, type Device } from './till/store';

function OpenRegister({ scope }: { scope: string }) {
  const { data } = useStore();
  const [reader, enable] = useState(false),
    [search, filter] = useState('');
  const [units, set] = useState<Record<string, string>>({});
  const eligible = data.items.filter(
    (i) => i.kind !== 'bundle' && i.kind !== 'single' && i.available > 0,
  );
  return (
    <Dialog
      title="Open register"
      subtitle="Set aside stock for this device. Other channels cannot sell those units."
    >
      <Form
        label="Issue stock & open"
        stay
        submit={async (f, key) => {
          const lines = Object.entries(units)
            .map(([skuId, v]) => ({ skuId, quantity: Number(v) }))
            .filter((l) => l.quantity > 0);
          if (!lines.length || lines.length > 100)
            throw Error('Choose between 1 and 100 physical SKUs.');
          await prepareDevice(scope, key, {
            name: field(f, 'name'),
            locationId: data.locationId,
            openingCents: parsePrice(field(f, 'opening')),
            units: lines,
            reader: reader ? { perTicketCents: 5000, totalCents: 10000, count: 3 } : null,
          });
          window.location.assign('/till');
        }}
      >
        <div className="grid2">
          <label>
            Register name
            <input name="name" required defaultValue="Front counter" maxLength={70} />
          </label>
          <label>
            Opening cash (USD)
            <input name="opening" required inputMode="decimal" defaultValue="0.00" />
          </label>
        </div>
        <div>
          <div className="search">
            <Search />
            <input
              type="search"
              name="search"
              value={search}
              onChange={(e) => filter(e.target.value)}
              placeholder="Find stock to issue"
              aria-label="Find stock to issue"
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
            />
          </div>
          <div className="quotaList">
            {eligible
              .filter((i) => matches(i, search))
              .slice(0, 60)
              .map((i) => (
                <label key={i.id} className="row unitField">
                  <span className="grow">
                    <b>{i.name}</b>
                    <small>
                      {i.code} · {i.available} available
                    </small>
                  </span>
                  <input
                    type="number"
                    name={i.id}
                    aria-label={'Allocate ' + i.code}
                    min="0"
                    max={Math.min(9999, i.available)}
                    placeholder="0"
                    value={units[i.id] ?? ''}
                    onChange={(e) => set({ ...units, [i.id]: e.target.value })}
                  />
                </label>
              ))}
          </div>
          <small>
            {Object.values(units).filter((n) => Number(n) > 0).length} selected · Search to find more
            SKUs.
          </small>
        </div>
        {can(data.member.role, 'refunds') && (
          <label className="checkLine">
            <input
              type="checkbox"
              name="reader"
              checked={reader}
              onChange={(e) => enable(e.target.checked)}
            />
            Enable pending card simulation
          </label>
        )}
        {reader && (
          <p>Demo only. Up to three card receipts, $50 each and $100 total. Resolve each in Orders.</p>
        )}
        <small>
          Keep this browser profile until the shift is synced and closed. Clearing site data can lose
          unsent receipts and leave stock locked.
        </small>
      </Form>
    </Dialog>
  );
}

export function ShiftControl() {
  const { data, modal } = useStore();
  const scope = data.retailer.id + ':' + data.member.id;
  const [device, set] = useState<Device>();
  const [error, report] = useState('');
  const { value: history } = usePanel<ShiftDetails[]>('/register?locationId=' + data.locationId);
  useEffect(() => {
    let stale = false;
    const update = () =>
      readDevice(scope)
        .then((d) => {
          if (!stale) set(d);
        })
        .catch((e) => {
          if (!stale) report(e.message);
        });
    void update();
    window.addEventListener('storage', update);
    return () => {
      stale = true;
      window.removeEventListener('storage', update);
    };
  }, [scope, data]);
  const open = history?.find((s) => s.own && !s.closedAt);
  return (
    <div className="shiftActions">
      {device?.stage === 'draft' ? (
        <button
          className="button"
          onClick={async () => {
            try {
              await finishOpening(scope, device);
              window.location.assign('/till');
            } catch (e) {
              report((e as Error).message);
              set(await readDevice(scope));
            }
          }}
        >
          Resume opening
        </button>
      ) : device?.stage === 'active' ? (
        <a className="button" href="/till">
          <MonitorSmartphone />
          Resume shift
        </a>
      ) : (
        <button
          className="button"
          onClick={() => modal(<OpenRegister scope={scope} />)}
          disabled={!!open}
        >
          <CloudOff />
          Open register
        </button>
      )}
      {history && history.length > 0 && (
        <button className="button" onClick={() => modal(<ShiftHistory rows={history} />)}>
          Shifts
        </button>
      )}
      {open && !device && <small>Use the original shift device.</small>}
      <Problem text={error} />
    </div>
  );
}
function ShiftHistory({ rows }: { rows: ShiftDetails[] }) {
  const { data } = useStore();
  return (
    <Dialog title="Register shifts" subtitle="Cash totals include synchronized sales only.">
      {rows.map((s) => (
        <div key={s.id} className="row">
          <div className="grow">
            <b>
              {s.name} · {s.closedAt ? 'Closed' : 'Open'}
            </b>
            <small>
              {s.operator} · {date(s.openedAt, data.retailer.timezone)}
            </small>
            <small>
              {s.sequence} receipts · {s.outstanding} unresolved
            </small>
          </div>
          <div className="price">
            <b>{usd(s.expectedCents)} expected</b>
            {s.varianceCents !== null && <small>Variance {usd(s.varianceCents)}</small>}
          </div>
        </div>
      ))}
    </Dialog>
  );
}
