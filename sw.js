const CACHE_NAME = "niribili-pwa-v54";
const SHARE_STICKER_CACHE = "niribili-shared-sticker-v1";
const SVG_EMOJI_CACHE = "niribili-svg-emoji-v1";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.json",
  "/icon-192.png?v=2",
  "/badge-96.png?v=3",
  "/css/base.css",
  "/css/chat.css",
  "/css/modals-settings.css",
  "/css/features.css",
  "/css/calling.css",
  "/css/groups.css",
  "/css/stickers.css",
  "/css/p2p-drop.css",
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
  "/js/firebase-core.js",
  "/js/gif-codec.js",
  "/js/stickers.js",
  "/js/emoji-catalog.js",
  "/js/svg-emoji-packs.js",
  "/js/reactions.js",
  "/js/p2p-drop.js",
  "/js/vendor/mp4-muxer.mjs",
  "/js/vendor/lame.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        APP_SHELL.map((assetUrl) =>
          fetch(new Request(assetUrl, { cache: "reload" }))
            .then((res) => {
              if (res && res.ok) return cache.put(assetUrl, res);
            })
            .catch(() => {})
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== SHARE_STICKER_CACHE && k !== SVG_EMOJI_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // PWA Web Share Target: receive GIF/Sticker shared from Android Gboard or Gallery
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname === "/share-sticker") {
    event.respondWith((async () => {
      try {
        const formData = await req.formData();
        const mediaFile = formData.get("media");
        const sharedUrl = String(formData.get("url") || formData.get("text") || "").trim();
        const cache = await caches.open(SHARE_STICKER_CACHE);
        if (mediaFile && typeof mediaFile.arrayBuffer === "function" && mediaFile.size > 0) {
          const buf = await mediaFile.arrayBuffer();
          await cache.put("/__shared_sticker_payload", new Response(buf, {
            headers: {
              "Content-Type": mediaFile.type || "image/gif",
              "X-Shared-Name": encodeURIComponent(mediaFile.name || "shared-sticker.gif")
            }
          }));
        } else if (sharedUrl) {
          await cache.put("/__shared_sticker_url", new Response(sharedUrl, {
            headers: { "Content-Type": "text/plain" }
          }));
        }
      } catch {}
      return Response.redirect("/?shared_sticker=1", 303);
    })());
    return;
  }

  if (req.method !== "GET") return;

  // Cache-First for Fluent SVG emojis (Iconify & UniSVG) -> 0ms instant load with zero lag
  if (url.hostname === "api.iconify.design" || url.hostname === "api.unisvg.com") {
    event.respondWith(
      caches.open(SVG_EMOJI_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && (res.ok || res.type === "opaque")) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html") {
    const fetchTarget = url.searchParams.has("__nb_refresh") ? "/index.html" : req.url;
    const cacheMode = url.searchParams.has("__nb_refresh") ? "no-store" : "no-cache";
    event.respondWith(
      fetch(new Request(fetchTarget, { cache: cacheMode }))
        .then((res) => {
          if (res && res.ok) {
            const copy1 = res.clone();
            const copy2 = res.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put("/", copy1).catch(() => {});
              cache.put("/index.html", copy2).catch(() => {});
            }).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match("/index.html").then((cached) => cached || caches.match("/")))
    );
    return;
  }

  const isCodeAsset = url.pathname.startsWith("/css/") || url.pathname.startsWith("/js/");
  const assetReq = isCodeAsset ? new Request(req.url, { cache: "no-cache" }) : req;
  event.respondWith(
    fetch(assetReq)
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

function formatNotifTime(ts) {
  try {
    const d = new Date(Number(ts) || Date.now());
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    }).format(d);
  } catch {
    return "";
  }
}

// Background Web Push Notification Receiver with Clean Timestamp & Unread Stacking
self.addEventListener("push", (event) => {
  let data = {
    title: "Niribili Chat",
    body: "New message",
    chatUid: "",
    isGroup: false,
    senderName: "",
    timestamp: Date.now(),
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

      const rawChatUid = String(data.chatUid || "").trim();
      const isGroup = Boolean(data.isGroup || rawChatUid.startsWith("grp_") || String(data.tag || "").startsWith("grp-"));
      const tag = String(data.tag || (rawChatUid ? (isGroup ? `grp-${rawChatUid}` : `chat-${rawChatUid}`) : "niribili-msg"));
      const baseTitle = String(data.title || "Niribili Chat").trim();
      const incomingBody = String(data.body || "New message").trim();
      const senderName = String(data.senderName || "").trim();
      const msgTs = Number(data.timestamp) || Date.now();
      const timeStr = formatNotifTime(msgTs);

      // Build clean single-line entry: message + compact time (with sender prefix for groups)
      const coreText = (isGroup && senderName && !incomingBody.startsWith(`${senderName}:`))
        ? `${senderName}: ${incomingBody}`
        : incomingBody;
      const formattedLine = timeStr ? `${coreText}  · ${timeStr}` : coreText;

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
      const nextLines = [...prevLines, formattedLine].slice(-5);
      const displayTitle = nextCount > 1 ? `${baseTitle} (${nextCount})` : baseTitle;
      const displayBody = nextCount > 5
        ? `+${nextCount - 5} earlier…\n${nextLines.join("\n")}`
        : nextLines.join("\n");

      return self.registration.showNotification(displayTitle, {
        body: displayBody,
        icon: data.icon || "/icon-192.png?v=2",
        badge: data.badge || "/badge-96.png?v=3",
        tag,
        timestamp: msgTs,
        renotify: true,
        vibrate: [120, 50, 120],
        data: {
          chatUid: rawChatUid,
          isGroup,
          url: rawChatUid ? `/?chat=${encodeURIComponent(rawChatUid)}` : (data.url || "/"),
          baseTitle,
          count: nextCount,
          lines: nextLines
        }
      });
    })
  );
});

// Tap Notification -> Open exact DM inbox or Group chat
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const notifData = (event.notification && event.notification.data) || {};
  const chatUid = String(notifData.chatUid || "").trim();
  const isGroup = Boolean(notifData.isGroup || chatUid.startsWith("grp_"));
  const targetUrl = chatUid ? `/?chat=${encodeURIComponent(chatUid)}` : (notifData.url || "/");

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          client.focus();
          if (chatUid) {
            client.postMessage({ type: "OPEN_CHAT", chatUid, isGroup });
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