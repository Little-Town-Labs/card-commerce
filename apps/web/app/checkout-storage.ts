// The browser lock covers only local compare-and-swap, never the network.
// A second tab can retry the same immutable request. It cannot erase a newer
// request or a receipt it has not seen, even with delayed storage events.
export function loadCheckout<T>(slot: string, initial: T): T {
  const raw = localStorage.getItem(slot);
  return raw === null ? initial : JSON.parse(raw);
}
export async function replaceCheckout<T>(slot: string, initial: T, expected: T, next: T) {
  if (!navigator.locks)
    throw Error('This browser cannot safely save checkout. Use a browser with Web Locks.');
  return navigator.locks.request(slot, () => {
    const current = loadCheckout(slot, initial);
    if (JSON.stringify(current) !== JSON.stringify(expected)) return { changed: false, current };
    if (next === null) localStorage.removeItem(slot);
    else localStorage.setItem(slot, JSON.stringify(next));
    return { changed: true, current: next };
  });
}
