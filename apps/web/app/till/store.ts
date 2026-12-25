import {
  appendTicket,
  sealShift,
  startDevice,
  type CountResult,
  type DeviceData,
  type OpenShift,
  type Shift,
  type Ticket,
} from '@card/contracts';

// Browser storage holds only the operator's issued demo catalog and journal.
// One strict read/write transaction checks and modifies the entire device record.
type Base = { proof: string; key: string };
type Draft = Base & { stage: 'draft'; input: OpenShift };
export type Active = Base & {
  stage: 'active';
  data: DeviceData;
  locked?: boolean;
  denialVersion?: number;
};
type Closed = Base & { stage: 'closed'; result: CountResult };
export type Device = Draft | Active | Closed;
export const activeScope = () => localStorage.getItem('cc.deviceScope');
function verify(scope: string) {
  if (scope !== activeScope())
    throw Error('Select the original operator and retailer before using this register.');
}
const proofs = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
function store(scope: string, change?: (value: Device | undefined) => Device | undefined) {
  verify(scope);
  return new Promise<Device | undefined>((resolve, reject) => {
    const request = indexedDB.open('card-register-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('devices');
    request.onerror = () => reject(Error('Cannot open local register storage.'));
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(
        'devices',
        change ? 'readwrite' : 'readonly',
        change ? { durability: 'strict' } : undefined,
      );
      const devices = tx.objectStore('devices'),
        read = devices.get(scope);
      let output: Device | undefined;
      read.onsuccess = () => {
        try {
          verify(scope);
          output = change ? change(read.result) : read.result;
          if (change) {
            if (output) devices.put(output, scope);
            else devices.delete(scope);
          }
        } catch (e) {
          tx.abort();
          reject(e);
        }
      };
      tx.oncomplete = () => {
        db.close();
        if (change) {
          try {
            localStorage.setItem('cc.deviceChanged', crypto.randomUUID());
          } catch {
            /* The journal is committed. Cross-tab refresh is best effort. */
          }
        }
        resolve(output);
      };
      tx.onabort = () => {
        db.close();
        reject(Error('Could not commit to the local register. Check available space.'));
      };
    };
  });
}
export const readDevice = (scope: string) => store(scope);
// A platform sign-in redirect is an explicit refusal. Do not follow it with
// device credentials or confuse it with losing network connectivity.
export async function registerRequest(path: string, options: RequestInit) {
  const response = await fetch('/api/register/' + path, {
    ...options,
    cache: 'no-store',
    mode: 'same-origin',
    redirect: 'manual',
  });
  if (
    response.type === 'opaqueredirect' ||
    (response.status >= 300 && response.status < 400) ||
    (response.ok && !/^application\/json\b/i.test(response.headers.get('content-type') ?? ''))
  )
    throw Object.assign(Error('Restore access to the register, then sync again.'), { status: 403 });
  return response;
}

async function devicePost<T>(
  scope: string,
  proof: string,
  key: string,
  path: string,
  body: unknown,
): Promise<T> {
  verify(scope);
  const r = await registerRequest(path, {
    method: 'POST',
    headers: {
      'x-card-action': '1',
      'content-type': 'application/json',
      'idempotency-key': key,
      'x-card-device': proof,
      'x-card-context': scope,
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const reason = (await r.json().catch(() => ({}))).message;
    throw Object.assign(Error(reason || 'Could not verify this receipt.'), {
      status: r.status,
      verified: r.headers.get('x-register-workspace') === scope,
    });
  }
  return r.json();
}

export async function prepareDevice(scope: string, key: string, input: OpenShift) {
  const draft = await store(scope, (prev) => {
    if (prev?.stage === 'active') throw Error('Close this device shift before opening another.');
    if (prev?.stage === 'draft') throw Error('Resume the pending shift first.');
    return { stage: 'draft', proof: prev?.proof ?? proofs(), key, input };
  });
  if (draft?.stage === 'draft') await finishOpening(scope, draft);
}
export async function finishOpening(scope: string, draft: Draft) {
  const { proof, key, input } = draft;
  let shift: Shift;
  try {
    shift = await devicePost<Shift>(scope, proof, key, 'open', input);
  } catch (e) {
    // Keep ambiguous attempts durable. Definite inventory/input rejections can be edited.
    const rejection = e as { status?: number; verified?: boolean };
    if (rejection.verified && [400, 404, 409].includes(rejection.status ?? 0)) {
      await store(scope, (prev) => (prev?.stage === 'draft' && prev.key === key ? undefined : prev));
    }
    throw e;
  }
  await store(scope, (prev) => {
    if (prev?.key !== key) throw Error('Shift has changed. Return to the register.');
    return prev.stage === 'draft' ? { stage: 'active', proof, key, data: startDevice(shift) } : prev;
  });
}

function active(record: Device | undefined, key: string) {
  if (record?.stage !== 'active' || record.key !== key) throw Error('This shift is no longer active.');
  return record;
}
export async function salesLock(scope: string, key: string, decision: 'deny' | { verifiedAt: number }) {
  return store(scope, (prev) => {
    if (prev?.stage !== 'active' || prev.key !== key) return prev;
    const version = prev.denialVersion ?? 0;
    // Each refusal supersedes every status request already in flight, even
    // while locked. Clearing the lock compares and writes atomically.
    if (decision === 'deny') return { ...prev, locked: true, denialVersion: version + 1 };
    return version === decision.verifiedAt ? { ...prev, locked: false } : prev;
  });
}
export async function addTicket(scope: string, key: string, ticket: Ticket) {
  return store(scope, (prev) => {
    const state = active(prev, key);
    if (state.locked) throw Error('Sales locked. Verify access before continuing.');
    return { ...state, data: appendTicket(state.data, ticket) };
  });
}
export async function finishSales(scope: string, key: string, countedCents: number, sequence: number) {
  return store(scope, (prev) => {
    const state = active(prev, key);
    if (state.locked) throw Error('Sales locked. Verify access before continuing.');
    if (state.data.progress.sequence !== sequence)
      throw Error('Another sale was added. Recount the drawer.');
    return { ...state, data: sealShift(state.data, crypto.randomUUID(), countedCents) };
  });
}
export async function sendTickets(scope: string, key: string) {
  for (;;) {
    const record = await readDevice(scope);
    if (record?.stage === 'closed' && record.key === key) return record;
    const { data, proof } = active(record, key);
    const current = data.tickets[data.ack];
    if (current) {
      await devicePost(scope, proof, current.operationId, key + '/tickets', current);
      await store(scope, (prev) => {
        if (prev?.stage === 'closed' && prev.key === key) return prev;
        const latest = active(prev, key);
        if (latest.data.ack >= current.sequence) return latest;
        if (latest.data.tickets[latest.data.ack]?.operationId !== current.operationId)
          throw Error('Unexpected receipt order.');
        return { ...latest, data: { ...latest.data, ack: current.sequence } };
      });
      continue;
    }
    if (!data.sealed) return record;
    const { operationId, ...input } = data.sealed;
    const result = await devicePost<CountResult>(scope, proof, operationId, key + '/close', input);
    return store(scope, (prev) => {
      if (prev?.key !== key) throw Error('Shift changed.');
      return { stage: 'closed', proof, key, result };
    });
  }
}

export async function prepareOfflineShell() {
  if (!('serviceWorker' in navigator) || !('caches' in window))
    throw Error('Offline reload is unavailable in this browser.');
  await navigator.serviceWorker.register('/till-worker.js', { scope: '/till' });
  const registration = await navigator.serviceWorker.ready;
  const files = performance
    .getEntriesByType('resource')
    .map((entry) => entry.name)
    .filter((url) => url.startsWith(location.origin + '/_next/static/'));
  await new Promise<void>((resolve, reject) => {
    const port = new MessageChannel();
    const timer = setTimeout(() => reject(Error('Offline reload setup timed out.')), 15000);
    port.port1.onmessage = (e) => {
      clearTimeout(timer);
      port.port1.close();
      if (e.data === true) resolve();
      else reject(Error('Offline reload is unavailable.'));
    };
    registration.active!.postMessage({ files }, [port.port2]);
  });
}
