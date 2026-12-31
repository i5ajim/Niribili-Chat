const CACHE_NAME = "niribili-pwa-v14";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.json",
  "/css/base.css",
  "/css/chat.css",
  "/css/modals-settings.css",
  "/css/features.css",
  "/css/calling.css",
  "/css/groups.css",
  "/js/app.js",
  "/js/calling.js",
  "/js/groups.js",
  "/js/media.js",
  "/js/admin.js",
  "/js/ui-features.js",
  "/js/backup.js",
  "/js/system-controls.js",
  "/js/network-pwa.js",
  "/js/crypto.js",
  "/js/messaging.js",
  "/js/firebase-core.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("/index.html")))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

// Background Web Push Notification Receiver with Unread Message Stacking
self.addEventListener("push", (event) => {
  let data = {
    title: "Niribili Chat",
    body: "You have a new message",
    chatUid: "",
    tag: "niribili-msg",
    url: "/"
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        data = { ...data, ...parsed };
      }
    } catch {
      try {
        data.body = event.data.text() || data.body;
      } catch {}
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windowClients) => {
      // Skip OS alert if app window is already actively focused in front of the user
      const isFocused = windowClients.some((c) => c.visibilityState === "visible" && c.focused);
      if (isFocused && !data.forceShow) return;

      const tag = data.tag || "niribili-msg";
      const baseTitle = data.title || "Niribili Chat";
      const incomingBody = String(data.body || "New message").trim();

      let prevCount = 0;
      let prevLines = [];
      try {
        const existing = await self.registration.getNotifications({ tag });
        if (existing && existing.length > 0) {
          const last = existing[existing.length - 1];
          const prevData = (last && last.data) || {};
          prevCount = Number(prevData.count) || 1;
          prevLines = Array.isArray(prevData.lines)
            ? prevData.lines
            : (last.body ? [String(last.body)] : []);
        }
      } catch {}

      const nextCount = prevCount + 1;
      const nextLines = [...prevLines, incomingBody].slice(-5);
      const displayTitle = nextCount > 1 ? `${baseTitle} (${nextCount} messages)` : baseTitle;
      const displayBody = nextCount > 5
        ? `+${nextCount - 5} earlier…\n${nextLines.join("\n")}`
        : nextLines.join("\n");

      return self.registration.showNotification(displayTitle, {
        body: displayBody,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag,
        renotify: true,
        vibrate: [140, 60, 140],
        data: {
          chatUid: data.chatUid || "",
          url: data.url || "/",
          baseTitle,
          count: nextCount,
          lines: nextLines
        }
      });
    })
  );
});

// Tap Notification -> Open exact chat
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const notifData = (event.notification && event.notification.data) || {};
  const chatUid = notifData.chatUid || "";
  const targetUrl = notifData.url || (chatUid ? `/?chat=${encodeURIComponent(chatUid)}` : "/");

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.focus();
          if (chatUid) {
            client.postMessage({ type: "OPEN_CHAT", chatUid });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});