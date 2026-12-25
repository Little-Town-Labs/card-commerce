// The standalone register caches its static shell only. Never intercept API replies.
const name = 'card-till-shell-v1';
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
const asset = (url) => url.origin === self.location.origin && url.pathname.startsWith('/_next/static/');
// Vercel Authentication cookies are needed on the private deployment. Only
// accept this origin's static till page and typed assets, never a login page.
async function fetchShell(url, type) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    mode: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok || response.redirected || !type.test(response.headers.get('content-type') ?? ''))
    throw Error('Unavailable shell');
  return response;
}
self.addEventListener('message', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const urls = event.data.files
          .map((f) => new URL(f))
          .filter(asset)
          .map((u) => u.href);
        const html = await fetchShell('/till', /^text\/html\b/i);
        const body = await html.clone().text();
        if (!body.includes('data-card-till="static"')) throw Error('Unexpected till shell');
        for (const match of body.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g)) {
          const file = new URL(match[1], self.location.origin);
          if (asset(file)) urls.push(file.href);
        }
        const files = Array.from(new Set(urls));
        if (!files.some((f) => f.includes('.js')) || !files.some((f) => f.includes('.css')))
          throw Error('Incomplete shell');
        const cache = await caches.open(name);
        await Promise.all(
          files.map(async (f) => {
            const type = /\.css$/i.test(new URL(f).pathname)
              ? /^text\/css\b/i
              : /\.js$/i.test(new URL(f).pathname)
                ? /^(text|application)\/(java|ecma)script\b/i
                : /^(font\/|application\/(font-|octet-stream)|image\/)/i;
            const response = await fetchShell(f, type);
            await cache.put(f, response);
          }),
        );
        await cache.put('/till', html);
        event.ports[0].postMessage(true);
      } catch {
        event.ports[0].postMessage(false);
      }
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  const page =
    event.request.mode === 'navigate' && url.origin === self.location.origin && url.pathname === '/till';
  if (!page && !asset(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      if (!page) return (await cache.match(event.request)) ?? fetch(event.request);
      try {
        return await fetch(event.request);
      } catch {
        return (await cache.match('/till')) ?? Response.error();
      }
    })(),
  );
});
