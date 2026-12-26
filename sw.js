const CACHE_NAME = "niribili-pwa-v3";
const APP_SHELL = ["/", "/index.html", "/manifest.json"];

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

// Background Web Push Notification Receiver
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
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      // Skip OS alert if app window is already actively focused in front of the user
      const isFocused = windowClients.some((c) => c.visibilityState === "visible" && c.focused);
      if (isFocused && !data.forceShow) return;

      return self.registration.showNotification(data.title, {
        body: data.body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: data.tag || "niribili-msg",
        renotify: true,
        vibrate: [140, 60, 140],
        data: {
          chatUid: data.chatUid || "",
          url: data.url || "/"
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
