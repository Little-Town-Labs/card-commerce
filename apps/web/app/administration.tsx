'use client';
import { privatePreview, emailLogin } from './mode';
import { EmailLogin } from './email-login';
import { PreviewLogin } from './preview-login';
import { TestTaxSettings } from './tender';
import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  MapPin,
  Pencil,
  Plus,
  Store as Shop,
  UserPlus,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { can, profiles, staffRole, type Member, type Named, type Profile } from '@card/contracts';
import {
  date,
  Dialog,
  Empty,
  field,
  Form,
  Heading,
  initials,
  Mark,
  Problem,
  request,
  Select,
  useStore,
} from './ui';

const names: Record<Profile, string> = {
  owner: 'Alex Morgan',
  manager: 'Jordan Lee',
  inventory: 'Cam Reyes',
  cashier: 'Riley Bell',
  fulfillment: 'Taylor Day',
  second: 'Sage West',
};
function Profiles({ onLogin }: { onLogin: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function enter(path: string, body: unknown) {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await request(path, body);
      await onLogin();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="stack">
      <div className="list">
        {profiles.map((profile) => (
          <button
            className="row"
            key={profile}
            disabled={pending}
            onClick={() => enter('/demo/session', { profile })}
          >
            <span className="avatar">{initials(names[profile])}</span>
            <span className="grow">
              <b>{names[profile]}</b>
              <small>
                {profile === 'second' ? 'Lantern Games · owner' : 'Northstar Cards · ' + profile}
              </small>
            </span>
            <ArrowRight />
          </button>
        ))}
      </div>
      <details>
        <summary>Use a local invitation code</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void enter('/invitations/accept', { code: field(new FormData(e.currentTarget), 'code') });
          }}
        >
          <label>
            Invitation code
            <input name="code" required autoComplete="off" />
          </label>
          <button className="button primary" disabled={pending}>
            Accept invitation
          </button>
        </form>
      </details>
      <Problem text={error} />
    </div>
  );
}
export function Login({ onLogin }: { onLogin: () => Promise<void> }) {
  if (emailLogin) return <EmailLogin onLogin={onLogin} />;
  if (privatePreview) return <PreviewLogin onLogin={onLogin} />;
  return (
    <main className="login">
      <div className="card stack">
        <Mark />
        <h1>Choose a demo profile</h1>
        <p>Local workspace with sample data. Use fictional details only.</p>
        <Profiles onLogin={onLogin} />
      </div>
    </main>
  );
}
export function ProfilePicker() {
  const { data, close, refresh } = useStore();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <Dialog
      title={privatePreview ? 'Account' : 'Demo profiles'}
      subtitle={
        privatePreview
          ? 'Private preview · Test transactions only'
          : 'Local access only. Use fictional data.'
      }
    >
      <div className="stack">
        {privatePreview ? (
          <div>
            <b>{data.member.name}</b>
            <small>
              {data.retailer.name} · {data.member.role}
            </small>
            <p>Finish any open shift on this device first.</p>
          </div>
        ) : (
          <Profiles
            onLogin={async () => {
              await refresh('');
              close();
            }}
          />
        )}
        <Problem text={error} />
        <button
          className="button"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            try {
              await request('/session/end', {}, {}, data);
              localStorage.setItem('cc.signout', '1');
              localStorage.removeItem('cc.deviceScope');
              window.location.reload();
            } catch {
              setError('Could not confirm sign-out. Check your connection and try again.');
              setPending(false);
              await refresh('');
            }
          }}
        >
          <LogOut />
          Sign out
        </button>
      </div>
    </Dialog>
  );
}
export function RetailerPicker() {
  const { data, mutate, modal, close } = useStore();
  const [error, setError] = useState('');
  return (
    <Dialog title="Switch retailer">
      <div className="stack">
        <div className="list">
          {data.retailers.map((r) => (
            <button
              className="row"
              key={r.id}
              onClick={async () => {
                if (r.id === data.retailer.id) {
                  close();
                  return;
                }
                try {
                  await mutate('/session/switch', { retailerId: r.id }, { reset: true });
                  close();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <Shop />
              <b className="grow">{r.name}</b>
              {r.id === data.retailer.id && <Check />}
            </button>
          ))}
        </div>
        <Problem text={error} />
        {can(data.member.role, 'settings') && (
          <button className="button" onClick={() => modal(<RetailerEdit create />)}>
            <Plus />
            New retailer
          </button>
        )}
      </div>
    </Dialog>
  );
}
function RetailerEdit({ create = false }: { create?: boolean }) {
  const { data, mutate } = useStore();
  const zones = [
    'America/Chicago',
    'America/New_York',
    'America/Denver',
    'America/Los_Angeles',
    'America/Phoenix',
    'America/Anchorage',
    'Pacific/Honolulu',
    'UTC',
  ];
  return (
    <Dialog
      title={create ? 'New retailer' : 'Retailer settings'}
      subtitle={
        create ? 'Start with an empty catalog and your first location.' : 'Prices are in US dollars.'
      }
    >
      <Form
        label={create ? 'Create retailer' : 'Save changes'}
        submit={(f) =>
          mutate(create ? '/retailers' : '/retailer', Object.fromEntries(f), {
            method: create ? 'POST' : 'PATCH',
            reset: create,
            message: create ? 'Retailer created' : 'Settings saved',
          })
        }
      >
        <label>
          Retailer name
          <input required name="name" maxLength={90} defaultValue={create ? '' : data.retailer.name} />
        </label>
        {create && (
          <label>
            First location
            <input required name="location" defaultValue="Main store" maxLength={90} />
          </label>
        )}
        <label>
          Time zone
          <Select name="timezone" defaultValue={data.retailer.timezone}>
            {Array.from(new Set([...zones, data.retailer.timezone])).map((z) => (
              <option key={z}>{z}</option>
            ))}
          </Select>
        </label>
      </Form>
    </Dialog>
  );
}
function LocationEdit({ item }: { item?: Named }) {
  const { mutate } = useStore();
  return (
    <Dialog title={item ? 'Rename location' : 'Add location'}>
      <Form
        label={item ? 'Save changes' : 'Add location'}
        submit={(f) =>
          mutate(
            '/locations' + (item ? '/' + item.id : ''),
            { name: field(f, 'name') },
            { method: item ? 'PATCH' : 'POST', message: 'Location saved' },
          )
        }
      >
        <label>
          Location name
          <input
            name="name"
            required
            maxLength={90}
            defaultValue={item?.name}
            placeholder="West store"
          />
        </label>
      </Form>
    </Dialog>
  );
}
export function Settings() {
  const { data, modal } = useStore(),
    role = data.member.role;
  return (
    <div className="stack">
      <Heading title="Settings" description="Manage your retail workspace." />
      <section className="card section">
        <div className="row headingRow">
          <Shop />
          <div className="grow">
            <h2>{data.retailer.name}</h2>
            <p>{data.retailer.timezone} · USD</p>
          </div>
          {can(role, 'settings') && (
            <button className="button" onClick={() => modal(<RetailerEdit />)}>
              <Pencil />
              Edit settings
            </button>
          )}
        </div>
      </section>
      <section className="card section">
        <div className="sectionBar">
          <h2>Locations</h2>
          {can(role, 'locations') && (
            <button className="button" onClick={() => modal(<LocationEdit />)}>
              <Plus />
              Add location
            </button>
          )}
        </div>
        {data.locations.map((l) => (
          <div className="row" key={l.id}>
            <MapPin />
            <b className="grow">{l.name}</b>
            {data.locationId === l.id && <span className="badge good">Selected</span>}
            {can(role, 'locations') && (
              <button
                className="icon"
                aria-label={'Rename ' + l.name}
                onClick={() => modal(<LocationEdit item={l} />)}
              >
                <Pencil />
              </button>
            )}
          </div>
        ))}
      </section>
      {can(role, 'settings') && <TestTaxSettings />}
      {can(role, 'team') && (
        <section className="card section">
          <h2>Recent activity</h2>
          {data.activity.length === 0 && <Empty title="No changes yet" />}
          {data.activity.map((a) => (
            <div className="row" key={a.id}>
              <ShieldCheck />
              <div className="grow">
                <b>
                  {a.action} · {a.subject}
                </b>
                <small>{a.actor}</small>
              </div>
              <small>{date(a.createdAt, data.retailer.timezone)}</small>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function Code({ code, returning = false }: { code: string; returning?: boolean }) {
  const { notify } = useStore();
  return (
    <Dialog
      title={returning ? 'Return code ready' : 'Invitation ready'}
      subtitle={
        returning
          ? 'Use once within 15 minutes. Previous return codes no longer work.'
          : 'This one-time code expires in 24 hours. Nothing has been emailed.'
      }
    >
      <div className="stack">
        <label>
          Invitation code
          <textarea readOnly rows={3} value={code} onFocus={(e) => e.target.select()} />
        </label>
        <p>
          {privatePreview
            ? 'Paste the code on the sign-in screen for this preview '
            : 'Choose “Use a local invitation code” under Demo profiles '}
          {returning ? 'on the original device to resume the same membership.' : 'to try the new role.'}
        </p>
        <button
          className="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              notify('Invitation copied');
            } catch {
              notify('Select and copy the code manually');
            }
          }}
        >
          <Copy />
          Copy code
        </button>
      </div>
    </Dialog>
  );
}
function EditMember({ person }: { person?: Member }) {
  const { modal, mutate, close } = useStore();
  const [disable, setDisable] = useState(false);
  return (
    <Dialog
      title={person ? 'Manage ' + person.name : 'Invite staff'}
      subtitle={
        person
          ? person.email
          : emailLogin
            ? 'Add a pre-registered Neon Auth user. Share the store URL privately within 24 hours. No invitation email is sent.'
            : 'Use a fictional address. This generates a one-time code.'
      }
    >
      <Form
        stay
        label={person ? (disable ? 'Disable access' : 'Save role') : 'Create invitation'}
        variant={disable ? 'danger' : 'primary'}
        submit={async (f) => {
          if (person) {
            await mutate(
              '/members/' + person.id,
              disable ? { disable: true } : { role: field(f, 'role') },
              { method: 'PATCH', message: 'Access updated' },
            );
            close();
            return;
          }
          const result = await mutate<{ code: string }>('/invitations', Object.fromEntries(f));
          if (emailLogin) close();
          else modal(<Code code={result.code} />);
        }}
      >
        {!person && (
          <>
            <label>
              Full name
              <input name="name" required maxLength={90} />
            </label>
            <label>
              Email address
              <input name="email" type="email" required placeholder="staff@example.test" />
            </label>
          </>
        )}
        {disable ? (
          <p>Disable this membership? Their current sessions will lose access.</p>
        ) : (
          <label>
            Role
            <Select name="role" defaultValue={person?.role ?? 'cashier'}>
              {staffRole.options.map((r) => (
                <option key={r} value={r}>
                  {r[0].toUpperCase() + r.slice(1)}
                </option>
              ))}
            </Select>
          </label>
        )}
        {person && (
          <button type="button" className="link" onClick={() => setDisable(!disable)}>
            {disable ? 'Keep access' : 'Disable membership'}
          </button>
        )}
      </Form>
      {!emailLogin && person?.status === 'active' && !disable && (
        <Form
          label="Issue return code"
          cancel=""
          stay
          submit={async () => {
            const result = await mutate<{ code: string }>('/members/' + person.id + '/reentry', {});
            modal(<Code code={result.code} returning />);
          }}
        >
          <p>
            Restore this staff member’s access after a session expires. The original register is still
            required to resume a shift.
          </p>
        </Form>
      )}
    </Dialog>
  );
}
export function Team() {
  const { data, modal } = useStore();
  return (
    <div className="stack">
      <Heading title="Team" description="Assign roles and manage access.">
        <button className="button primary" onClick={() => modal(<EditMember />)}>
          <UserPlus />
          Invite staff
        </button>
      </Heading>
      <div className="card section">
        {data.members.map((m) => (
          <div className="row" key={m.id}>
            <span className="avatar">{initials(m.name)}</span>
            <div className="grow">
              <b>{m.name}</b>
              <small>{m.email}</small>
            </div>
            <span className="capitalize">{m.role}</span>
            <span className={'badge ' + (m.status === 'active' ? 'good' : '')}>{m.status}</span>
            {m.role !== 'owner' && m.status !== 'disabled' && (
              <button
                className="icon"
                aria-label={'Manage ' + m.name}
                onClick={() => modal(<EditMember person={m} />)}
              >
                <Pencil />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
