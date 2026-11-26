/* Only public application resources. Never cache authenticated API responses. */
const CACHE = 'wearly-shell-v4';
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const pages = [
        '/',
        '/studio',
        '/wardrobe',
        '/history',
        '/saved',
        '/planner',
        '/insights',
        '/profile',
        '/signin',
        '/signup',
      ];
      await cache.addAll(['/offline.html', '/brand/wearly-mark.svg']);
      // These are static, public HTML shells. No account is rendered by the server.
      // Preload their scripts as well, including scripts fetched before SW control.
      const assets = new Set();
      for (const path of pages) {
        const response = await fetch(path);
        if (!response.ok) continue;
        const html = await response.clone().text();
        await cache.put(path, response);
        for (const match of html.matchAll(
          /(?:src|href)="([^"\s]*\/_next\/static\/[^"\s]+\.(?:js|css)(?:\?[^"\s]*)?)"/g,
        ))
          assets.add(match[1].replaceAll('&amp;', '&'));
      }
      await Promise.all(
        [...assets].map(async (path) => {
          try {
            await cache.add(path);
          } catch {
            /* Unavailable assets can be fetched on the next online visit. */
          }
        }),
      );
    })(),
  );
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('wearly-shell-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.searchParams.has('_rsc')
  )
    return;
  const navigation = request.mode === 'navigate';
  const asset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/wardrobe/') ||
    url.pathname.startsWith('/characters/') ||
    url.pathname.startsWith('/brand/');
  if (!navigation && !asset) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (asset && cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && response.type === 'basic') {
          await cache.put(request, response.clone());
          // Cap public-resource storage; account data stays in its separate browser library.
          const keys = await cache.keys();
          if (keys.length > 240)
            await cache.delete(
              keys.find((key) => !key.url.endsWith('/offline.html')) || keys[0],
            );
        }
        return response;
      } catch {
        return (
          cached ||
          (navigation ? await cache.match('/offline.html') : Response.error())
        );
      }
    })(),
  );
});
