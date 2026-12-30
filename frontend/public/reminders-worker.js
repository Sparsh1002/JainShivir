// Shows notifications, and lets the app open without internet. The browser allows one worker for the whole site, so both live here.
// A release fills this in with its version and its own files: scripts/offline-files.mjs. Without it, as in development, nothing is kept or answered here.
const build = null;

const apps = "jinalya-app-";
const sounds = "jinalya-sounds";
// Books bring their reader files along. The app itself stores and removes those.
const reader = "jinalya-reader-";
// A page that takes longer than this opens from the phone.
const patience = 4_000;

// The version before stays too, because a page that is still open may need one of its files.
const versions = async () => (await caches.keys()).filter((name) => name.startsWith(apps));

async function stored(name, key) {
  return (await caches.open(name)).match(key);
}

// Private answers say "no-store". They are never kept.
const keepable = (response) => response.ok && !response.redirected && response.type === "basic" && !/no-store/.test(response.headers.get("cache-control") ?? "");

// All files of one version or none. A version that did not arrive completely is thrown away, and the one before stays in use.
async function install() {
  if (!build) return;
  const name = apps + build.version;
  const cache = await caches.open(name);
  const older = (await versions()).filter((other) => other !== name);
  try {
    for (let from = 0; from < build.files.length; from += 8) {
      await Promise.all(build.files.slice(from, from + 8).map(async (address) => {
        if (await cache.match(address)) return;
        // Files under _next/static never change, so what the version before already has is not downloaded again.
        for (const other of address.startsWith("/_next/static/") ? older : []) {
          const same = await stored(other, address);
          if (same) return cache.put(address, same);
        }
        const response = await fetch(address, { cache: "no-cache", credentials: "omit" });
        if (!keepable(response)) throw new Error(`Not kept: ${address}`);
        await cache.put(address, response);
      }));
    }
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
}

async function tidy() {
  const kept = build ? (await versions()).filter((name) => name !== apps + build.version).slice(-1).concat(apps + build.version) : [];
  for (const name of await caches.keys()) {
    // Never touch on-device voice model caches — they are versioned and pruned by the voice store.
    if (name.startsWith("jain-voice") || name.startsWith("jain-mithi")) continue;
    const ours = name.startsWith("jinalya-") && !name.startsWith(reader) && (!build || name !== sounds);
    if (ours && !kept.includes(name)) await caches.delete(name);
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(install());
});
self.addEventListener("activate", (event) => event.waitUntil(tidy().then(() => self.clients.claim())));

// The newest page wins. When the network is away, slow, or only its gateway answers, the page of this version opens with this version's files.
async function openPage(request) {
  const { pathname } = new URL(request.url);
  const name = apps + build.version;
  const kept = await stored(name, pathname) ?? await stored(name, "/");
  let timer;
  const fresh = fetch(request);
  // It may still fail after the kept page has been given.
  fresh.catch(() => undefined);
  const late = new Promise((resolve) => { timer = setTimeout(resolve, patience); });
  try {
    const response = await (kept ? Promise.race([fresh, late]) : fresh);
    return response && !(kept && response.status >= 500) ? response : kept;
  } catch (error) {
    if (kept) return kept;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function openFile(request) {
  const { pathname } = new URL(request.url);
  // Newest first. The version before is only asked for files that this one no longer has.
  for (const name of (await versions()).reverse()) {
    const kept = await stored(name, pathname);
    if (kept) return kept;
  }
  return fetch(request);
}

// Fonts, picture decoders of the reader, and the fixed Navkar recordings (gatha uses TTS).
async function openKept(request) {
  return await caches.match(request.url) ?? fetch(request);
}

// Only the app's own pages and files. Accounts, quizzes, books, and everything else under /api always go straight to the server.
self.addEventListener("fetch", (event) => {
  if (!build) return;
  const { method, mode, url, headers } = event.request;
  const { origin, pathname } = new URL(url);
  if (method !== "GET" || origin !== self.location.origin || headers.has("range") || pathname.startsWith("/api/")) return;
  if (mode === "navigate") event.respondWith(openPage(event.request));
  else if (pathname === "/pdf/files.json" || pathname === "/app.webmanifest") return;
  else if (pathname.startsWith("/pdf/") || pathname.startsWith("/audio/")) event.respondWith(openKept(event.request));
  else if (pathname.startsWith("/_next/static/") || pathname.startsWith("/brand/") || pathname.startsWith("/patterns/")) event.respondWith(openFile(event.request));
});

// The app names the few recordings that should play without internet. A new recording replaces the old ones.
self.addEventListener("message", (event) => {
  if (!build || !Array.isArray(event.data?.keep)) return;
  event.waitUntil((async () => {
    const wanted = event.data.keep.map((address) => new URL(address, self.location.origin))
      .filter(({ origin, pathname }) => origin === self.location.origin && pathname.startsWith("/audio/")).map(({ href }) => href);
    const cache = await caches.open(sounds);
    for (const address of wanted) {
      if (await cache.match(address)) continue;
      const response = await fetch(address);
      if (keepable(response)) await cache.put(address, response);
    }
    for (const { url } of await cache.keys()) if (!wanted.includes(url)) await cache.delete(url);
  })().catch(() => undefined));
});

self.addEventListener("push", (event) => {
  const { title, body, tag, path } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { path }, icon: "/brand/icon-180.png", badge: "/brand/icon-64.png" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open) {
      await open.focus();
      open.postMessage({ open: new URL(event.notification.data?.path ?? "/#quizzes", self.location.origin).hash });
    }
    else await self.clients.openWindow(event.notification.data?.path ?? "/#quizzes");
  })());
});
