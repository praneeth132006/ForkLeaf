/**
 * Lets the editor open with no connection.
 *
 * Pages come from the network whenever it answers, and the copy kept here is
 * used only when it does not, so nobody runs last week's build while online.
 * Built files carry their contents in their name and never change, so those
 * are answered from here at once. Notes never pass through: they are in
 * IndexedDB already, and nothing under /api is kept.
 */
const PAGES = "forkleaf-pages-v1";
const FILES = "forkleaf-files-v1";
const APP_PAGES = ["/editor", "/dashboard"];
const UNCHANGING = /^\/_next\/static\//;
const SHIPPED = /^\/(brand|dictionaries|pdfjs|ocr)\//;
const KEEP_FILES = 700;
const PATIENCE_MS = 6000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("forkleaf-") && name !== PAGES && name !== FILES)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    if (APP_PAGES.includes(url.pathname)) event.respondWith(page(event, url.pathname));
    return;
  }
  if (UNCHANGING.test(url.pathname)) event.respondWith(kept(event, request));
  else if (SHIPPED.test(url.pathname)) event.respondWith(fresh(event, request));
});

/** The page tells us what it had already loaded before this was running. */
self.addEventListener("message", (event) => {
  if (event.data?.type !== "keep") return;
  const urls = event.data.urls.filter((address) => {
    const { origin, pathname } = new URL(address);
    return origin === self.location.origin && (UNCHANGING.test(pathname) || SHIPPED.test(pathname));
  });
  event.waitUntil(
    (async () => {
      const files = await caches.open(FILES);
      for (const url of urls) {
        if (!(await files.match(url))) await files.add(url).catch(() => undefined);
      }
      const pages = await caches.open(PAGES);
      for (const path of APP_PAGES) {
        if (await pages.match(path)) continue;
        const answer = await fetch(path).catch(() => null);
        if (answer?.ok && !answer.redirected) await pages.put(path, answer);
      }
    })(),
  );
});

async function page(event, path) {
  const pages = await caches.open(PAGES);
  const asked = fetch(event.request).then((answer) => {
    if (answer.ok && !answer.redirected) event.waitUntil(pages.put(path, answer.clone()));
    return answer;
  });
  event.waitUntil(asked.catch(() => undefined));
  const copy = await pages.match(path);
  if (!copy) return asked;
  const slow = new Promise((resolve) => setTimeout(() => resolve(copy), PATIENCE_MS));
  return Promise.race([asked.catch(() => copy), slow]);
}

async function kept(event, request) {
  const files = await caches.open(FILES);
  const copy = await files.match(request);
  if (copy) return copy;
  const answer = await fetch(request);
  if (answer.ok) event.waitUntil(keep(files, request, answer.clone()));
  return answer;
}

async function fresh(event, request) {
  const files = await caches.open(FILES);
  try {
    const answer = await fetch(request);
    if (answer.status === 200) event.waitUntil(keep(files, request, answer.clone()));
    return answer;
  } catch (error) {
    const copy = await files.match(request);
    if (copy) return copy;
    throw error;
  }
}

/** Old builds leave files behind; the ones kept longest go first. */
async function keep(files, request, answer) {
  await files.put(request, answer);
  const all = await files.keys();
  for (const old of all.slice(0, Math.max(0, all.length - KEEP_FILES))) await files.delete(old);
}
