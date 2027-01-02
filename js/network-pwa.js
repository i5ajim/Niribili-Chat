// Niribili Network & PWA (Turbo-Net Zero-Drop Delivery Engine, PWA Install Support, Background Web Push)

export function initNiribiliTurboNet(deps) {
  const {
    $,
    FIREBASE_CONFIG,
    patchMessageStatusInDom,
    showToast,
    state,
    upgradeMessageStatus
  } = deps;

      /* =========================================================================
         NIRIBILI TURBO-NET: ZERO-DROP ULTRA-LOW-BANDWIDTH DELIVERY ENGINE
         Dual-Path Race (RTDB WebSocket + Tiny HTTP/2 REST PUT Fast-Lane),
         Persistent Outbox Queue, Zombie-Socket Revival & Weak-Net REST Poll
         ========================================================================= */
      (function initNiribiliTurboNet() {
        const OUTBOX_KEY = "nb_turbo_outbox_v1";
        const netPill = $("nb-net-pill");
        const netPillText = $("nb-net-pill-text");
        let rtdbConnected = true;
        let connUnsub = null;
        let flushing = false;
        let retryTimer = null;
        let restPollTimer = null;
        let cachedIdToken = "";
        let cachedIdTokenAt = 0;
        let lastSocketReviveAt = 0;
        const inflightIds = new Set();

        function loadOutbox() {
          try {
            const raw = localStorage.getItem(OUTBOX_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
          } catch {
            return [];
          }
        }

        function saveOutbox(list) {
          try {
            localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-60)));
          } catch {}
        }

        function isLowBandwidth() {
          if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
          if (!rtdbConnected) return true;
          try {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (!conn) return false;
            if (conn.saveData) return true;
            const eff = String(conn.effectiveType || "").toLowerCase();
            if (eff === "slow-2g" || eff === "2g" || eff === "3g") return true;
            if (typeof conn.rtt === "number" && conn.rtt >= 450) return true;
            if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 1.2) return true;
          } catch {}
          return false;
        }

        function updateNetPillUI() {
          if (!netPill || !netPillText) return;
          const outbox = loadOutbox();
          const now = Date.now();
          const stuckCount = outbox.filter((x) => x && (now - (x.queuedAt || x.timestamp || now)) >= 3500).length;
          const offline = typeof navigator !== "undefined" && navigator.onLine === false;

          netPill.classList.remove("is-offline", "is-queued");
          if (offline) {
            netPill.classList.add("is-offline");
            netPillText.textContent = outbox.length > 0 ? `Offline · ${outbox.length} queued` : "Offline";
            netPill.classList.remove("hidden");
          } else if (stuckCount > 0) {
            netPill.classList.add("is-queued");
            netPillText.textContent = `Retrying · ${stuckCount} pending`;
            netPill.classList.remove("hidden");
          } else {
            netPill.classList.add("hidden");
          }
        }

        async function getFastIdToken(forceRefresh = false) {
          if (!state.firebase || !state.firebase.auth || !state.firebase.auth.currentUser) return "";
          const now = Date.now();
          if (!forceRefresh && cachedIdToken && (now - cachedIdTokenAt) < 40 * 60 * 1000) {
            return cachedIdToken;
          }
          try {
            const tok = await state.firebase.auth.currentUser.getIdToken(forceRefresh);
            if (tok) {
              cachedIdToken = tok;
              cachedIdTokenAt = now;
            }
            return tok || "";
          } catch {
            return cachedIdToken || "";
          }
        }

        function buildSafeKey(clientMsgId) {
          return "m_" + String(clientMsgId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
        }

        function buildSlimRestPayload(payload) {
          const slim = { ...payload };
          if (slim.senderPhoto && slim.senderPhoto.length > 0) slim.senderPhoto = "";
          if (slim.serverTs && typeof slim.serverTs === "object") {
            slim.serverTs = { ".sv": "timestamp" };
          }
          return slim;
        }

        let lastWsLatencyMs = 0;

        async function sendViaRestFastLane(receiverUid, safeKey, payload) {
          const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
          if (!dbUrl) throw new Error("No databaseURL");
          const token = await getFastIdToken(false);
          if (!token) throw new Error("No auth token");
          // POST + text/plain is a CORS Simple Request (ZERO OPTIONS preflight roundtrip!)
          // &print=silent returns 204 No Content (0-byte response body) for ultra-weak networks
          const base = dbUrl.replace(/\/+$/, "");
          const url = `${base}/inbox/${encodeURIComponent(receiverUid)}.json?auth=${encodeURIComponent(token)}&print=silent`;
          const bodyStr = JSON.stringify(buildSlimRestPayload(payload));
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
          try {
            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "text/plain;charset=UTF-8" },
              body: bodyStr,
              keepalive: true,
              signal: ctrl ? ctrl.signal : undefined
            });
            if (res.status === 401) {
              const freshToken = await getFastIdToken(true);
              if (freshToken) {
                const retryUrl = `${base}/inbox/${encodeURIComponent(receiverUid)}.json?auth=${encodeURIComponent(freshToken)}&print=silent`;
                const retryRes = await fetch(retryUrl, {
                  method: "POST",
                  headers: { "Content-Type": "text/plain;charset=UTF-8" },
                  body: bodyStr,
                  keepalive: true
                });
                if (!retryRes.ok) throw new Error("REST retry " + retryRes.status);
                return true;
              }
            }
            if (!res.ok) throw new Error("REST HTTP " + res.status);
            return true;
          } finally {
            if (timer) clearTimeout(timer);
          }
        }

        async function sendViaWebSocket(receiverUid, safeKey, payload) {
          if (!state.firebase || !state.firebase.rtdb) throw new Error("No RTDB");
          const { rtdb, ref, set } = state.firebase;
          await set(ref(rtdb, `inbox/${receiverUid}/${safeKey}`), payload);
          return true;
        }

        async function deliverSingleItem(item) {
          if (!item || !item.clientMsgId || !item.receiverUid || !item.payload) return true;
          if (state.mode !== "firebase" || !state.firebase || !state.user) return false;
          const trackId = item.outboxId || item.clientMsgId;
          if (inflightIds.has(trackId)) return false;
          inflightIds.add(trackId);

          const safeKey = buildSafeKey(item.safeKey || item.clientMsgId);
          const weak = isLowBandwidth() || (item.attempts || 0) > 0 || lastWsLatencyMs >= 450;
          const startedAt = Date.now();

          try {
            const delivered = await new Promise((resolve) => {
              let settled = false;
              let restStarted = false;
              let wsFailed = false;
              let restFailed = false;
              let fallbackTimer = null;
              let hardTimeout = null;

              const done = (ok, winner) => {
                if (settled) return;
                settled = true;
                if (fallbackTimer) clearTimeout(fallbackTimer);
                if (hardTimeout) clearTimeout(hardTimeout);
                const elapsed = Date.now() - startedAt;
                if (ok && winner === "ws") {
                  lastWsLatencyMs = elapsed;
                } else if (ok && winner === "rest" && rtdbConnected) {
                  // WS was slower than REST (possibly half-open/zombie); keep REST racing at 0ms
                  lastWsLatencyMs = Math.max(elapsed, 650);
                }
                resolve(ok);
              };

              const startRest = () => {
                if (restStarted || settled) return;
                restStarted = true;
                sendViaRestFastLane(item.receiverUid, safeKey, item.payload)
                  .then(() => done(true, "rest"))
                  .catch(() => {
                    restFailed = true;
                    if (wsFailed) done(false, "none");
                  });
              };

              if (rtdbConnected) {
                sendViaWebSocket(item.receiverUid, safeKey, item.payload)
                  .then(() => done(true, "ws"))
                  .catch(() => {
                    wsFailed = true;
                    lastWsLatencyMs = 1200;
                    startRest();
                    if (restFailed) done(false, "none");
                  });
              } else {
                wsFailed = true;
              }

              if (weak || !rtdbConnected) {
                // Weak net or sluggish WS: race WS + zero-preflight REST simultaneously at 0ms!
                startRest();
              } else {
                // Healthy WS: fire zero-preflight REST fallback after just 280ms
                fallbackTimer = setTimeout(startRest, 280);
              }

              hardTimeout = setTimeout(() => done(false, "timeout"), 6500);
            });

            return delivered;
          } finally {
            inflightIds.delete(trackId);
          }
        }

        function removeFromOutbox(idOrOutboxId) {
          const list = loadOutbox().filter((x) => x && (x.outboxId || x.clientMsgId) !== idOrOutboxId);
          saveOutbox(list);
          updateNetPillUI();
        }

        function scheduleNextRetry(delayMs = 2000) {
          if (retryTimer) clearTimeout(retryTimer);
          const pending = loadOutbox();
          if (!pending.length) return;
          retryTimer = setTimeout(() => {
            flushOutbox(false);
          }, delayMs);
        }

        function reviveZombieSocketIfNeeded() {
          const now = Date.now();
          if (!state.firebase || !state.firebase.rtdb || (now - lastSocketReviveAt) < 10000) return;
          if (typeof navigator !== "undefined" && navigator.onLine === false) return;
          if (!rtdbConnected && typeof state.firebase.goOffline === "function" && typeof state.firebase.goOnline === "function") {
            lastSocketReviveAt = now;
            try {
              state.firebase.goOffline(state.firebase.rtdb);
              setTimeout(() => {
                try { state.firebase.goOnline(state.firebase.rtdb); } catch (_) {}
              }, 250);
            } catch (_) {}
          }
        }

        async function flushOutbox(force = false) {
          if (flushing) return;
          if (state.mode !== "firebase" || !state.firebase || !state.user) {
            updateNetPillUI();
            return;
          }
          const list = loadOutbox();
          if (!list.length) {
            updateNetPillUI();
            return;
          }
          if (!force && typeof navigator !== "undefined" && navigator.onLine === false) {
            updateNetPillUI();
            return;
          }

          flushing = true;
          updateNetPillUI();
          let anyRemaining = false;

          try {
            const BATCH = 4;
            for (let i = 0; i < list.length; i += BATCH) {
              const slice = list.slice(i, i + BATCH);
              await Promise.all(slice.map(async (item) => {
                const trackId = item.outboxId || item.clientMsgId;
                const ok = await deliverSingleItem(item);
                if (ok) {
                  removeFromOutbox(trackId);
                  try {
                    const targetChatUid = item.chatUid || item.receiverUid;
                    const upgraded = await upgradeMessageStatus(item.clientMsgId, "sent");
                    if (upgraded && state.activeChatUid === targetChatUid) {
                      patchMessageStatusInDom(item.clientMsgId, "sent");
                    }
                    if (typeof triggerBackgroundPush === "function" && item.previewText) {
                      const pushTitle = item.pushTitle || (state.user.displayName || ("@" + (state.user.username || "User")));
                      const pushTag = item.pushTag || `chat-${state.user.uid}`;
                      const isGrpItem = Boolean(item.pushIsGroup || String(pushTag).startsWith("grp-") || String(item.chatUid || "").startsWith("grp_"));
                      const explicitUid = item.pushChatUid || (isGrpItem ? (item.chatUid || String(pushTag).replace(/^grp-/, "")) : state.user.uid);
                      Promise.resolve(triggerBackgroundPush(item.receiverUid, pushTitle, item.previewText, pushTag, explicitUid, {
                        isGroup: isGrpItem,
                        senderName: item.pushSenderName || "",
                        timestamp: item.timestamp || Date.now()
                      })).catch(() => {});
                    }
                  } catch (_) {}
                } else {
                  anyRemaining = true;
                  const current = loadOutbox().map((x) =>
                    x && (x.outboxId || x.clientMsgId) === trackId
                      ? { ...x, attempts: (x.attempts || 0) + 1 }
                      : x
                  );
                  saveOutbox(current);
                }
              }));
            }
          } finally {
            flushing = false;
            updateNetPillUI();
            if (anyRemaining) {
              reviveZombieSocketIfNeeded();
              const maxAtt = loadOutbox().reduce((m, x) => Math.max(m, x.attempts || 0), 0);
              const nextDelay = Math.min(14000, 1800 + maxAtt * 2000);
              scheduleNextRetry(nextDelay);
            }
          }
        }

        async function enqueueAndSend({ clientMsgId, outboxId, safeKey, receiverUid, chatUid, payload, previewText, pushTitle, pushTag, timestamp }) {
          const trackId = outboxId || clientMsgId;
          const item = {
            clientMsgId,
            outboxId: trackId,
            safeKey: safeKey || clientMsgId,
            receiverUid,
            chatUid: chatUid || receiverUid,
            payload,
            previewText: previewText || "",
            pushTitle: pushTitle || "",
            pushTag: pushTag || "",
            timestamp: timestamp || Date.now(),
            queuedAt: Date.now(),
            attempts: 0
          };
          const list = loadOutbox().filter((x) => x && (x.outboxId || x.clientMsgId) !== trackId);
          list.push(item);
          saveOutbox(list);
          setTimeout(updateNetPillUI, 2400);

          const ok = await deliverSingleItem(item);
          if (ok) {
            removeFromOutbox(trackId);
            return true;
          }
          reviveZombieSocketIfNeeded();
          scheduleNextRetry(900);
          return false;
        }

        async function restPollInboxOnWeakNet() {
          if (state.mode !== "firebase" || !state.firebase || !state.user) return;
          if (typeof navigator !== "undefined" && navigator.onLine === false) return;
          if (!isLowBandwidth() && rtdbConnected) return;
          const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
          if (!dbUrl) return;
          try {
            const token = await getFastIdToken(false);
            if (!token) return;
            const url = `${dbUrl.replace(/\/+$/, "")}/inbox/${encodeURIComponent(state.user.uid)}.json?auth=${encodeURIComponent(token)}`;
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) return;
            const data = await res.json();
            if (!data || typeof data !== "object") return;
            const { rtdb, ref } = state.firebase;
            for (const [key, val] of Object.entries(data)) {
              if (!val || typeof val !== "object") continue;
              const entryRef = ref(rtdb, `inbox/${state.user.uid}/${key}`);
              if (typeof window.processInboxEntry === "function") {
                await window.processInboxEntry(key, val, entryRef).catch(() => {});
              }
            }
          } catch (_) {}
        }

        function startConnectionWatcher() {
          if (!state.firebase || !state.firebase.rtdb || connUnsub) return;
          // Pre-warm Firebase ID token immediately so REST fast-lane has 0ms auth overhead
          getFastIdToken(false).catch(() => {});
          try {
            const { rtdb, ref, onValue } = state.firebase;
            connUnsub = onValue(ref(rtdb, ".info/connected"), (snap) => {
              rtdbConnected = Boolean(snap.val());
              if (rtdbConnected) lastWsLatencyMs = 0;
              updateNetPillUI();
              if (rtdbConnected) {
                flushOutbox(false);
              }
            });
          } catch (_) {}
          if (!restPollTimer) {
            let _bsPollSkip = 0;
            restPollTimer = setInterval(() => {
              if (document.visibilityState !== "visible") return;
              const _bsLvl = typeof window.getBatterySaverLevel === "function" ? window.getBatterySaverLevel() : "off";
              if (_bsLvl === "ultra") {
                _bsPollSkip = (_bsPollSkip + 1) % 10;
                if (_bsPollSkip !== 0) return;
              } else if (_bsLvl === "normal") {
                _bsPollSkip = (_bsPollSkip + 1) % 4;
                if (_bsPollSkip !== 0) return;
              }
              restPollInboxOnWeakNet();
            }, 5500);
          }
        }

        if (netPill) {
          netPill.addEventListener("click", () => {
            showToast("Reconnecting & flushing queue...");
            reviveZombieSocketIfNeeded();
            flushOutbox(true);
            restPollInboxOnWeakNet();
          });
        }

        window.addEventListener("online", () => {
          updateNetPillUI();
          reviveZombieSocketIfNeeded();
          flushOutbox(true);
          restPollInboxOnWeakNet();
        });
        window.addEventListener("offline", updateNetPillUI);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            updateNetPillUI();
            flushOutbox(false);
            restPollInboxOnWeakNet();
            if (state.activeChatUid && String(state.activeChatUid).startsWith("grp_") && window.NiribiliGroups && typeof window.NiribiliGroups.sendGroupSeenReceipts === "function") {
              window.NiribiliGroups.sendGroupSeenReceipts(state.activeChatUid).catch(() => {});
            }
          }
        });
        try {
          const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
          if (conn && typeof conn.addEventListener === "function") {
            conn.addEventListener("change", () => {
              updateNetPillUI();
              flushOutbox(false);
            });
          }
        } catch (_) {}

        window.NiribiliTurboNet = {
          enqueueAndSend,
          flushOutbox,
          isLowBandwidth,
          startConnectionWatcher,
          updateNetPillUI,
          hasPending: (id) => loadOutbox().some((x) => x && x.clientMsgId === id),
          getPendingCount: () => loadOutbox().length
        };

        setTimeout(() => {
          startConnectionWatcher();
          updateNetPillUI();
          flushOutbox(false);
        }, 1200);
      })();

}

export function initPwaSupport(deps) {
  const {
    $,
    closeSettingsModal,
    db,
    openChat,
    refreshContacts,
    showToast,
    state
  } = deps;

    // =========================================================================
    // PWA INSTALLABLE APP SUPPORT (Service Worker + Chrome Install Prompt)
    // =========================================================================
    (function initPwaSupport() {
      if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
        const hadController = Boolean(navigator.serviceWorker.controller);
        let swReloading = false;
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!hadController || swReloading) return;
          swReloading = true;
          window.location.reload();
        });
        window.addEventListener("load", () => {
          navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
            .then((reg) => { try { reg.update(); } catch {} })
            .catch(() => {});
        });
      }

      let deferredInstallPrompt = null;
      const btnInstall = $("btn-install-pwa");
      const subEl = $("settings-install-pwa-sub");
      const badgeEl = $("settings-install-pwa-badge");

      const isStandalone = () =>
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true;

      function syncInstallUi() {
        if (!btnInstall) return;
        if (isStandalone()) {
          if (subEl) subEl.textContent = "Installed on this device";
          if (badgeEl) {
            badgeEl.textContent = "Installed ✓";
            badgeEl.className = "settings-pill-badge is-active";
          }
          return;
        }
        if (deferredInstallPrompt) {
          if (subEl) subEl.textContent = "Ready to install on this device";
          if (badgeEl) {
            badgeEl.textContent = "Install";
            badgeEl.className = "settings-pill-badge is-accent";
          }
        }
      }

      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        syncInstallUi();
      });

      window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        syncInstallUi();
        showToast("Niribili installed on your home screen!");
      });

      if (btnInstall) {
        btnInstall.addEventListener("click", async () => {
          if (isStandalone()) {
            showToast("Niribili is already installed as an app.");
            return;
          }
          if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            try {
              const choice = await deferredInstallPrompt.userChoice;
              if (choice && choice.outcome === "accepted") {
                deferredInstallPrompt = null;
                syncInstallUi();
              }
            } catch {}
          } else {
            showToast("Tap Chrome menu (⋮) → Install app");
          }
        });
      }

      syncInstallUi();

      // --- Background Web Push Notifications (VAPID + Vercel /api/send-push) ---
      const VAPID_PUBLIC_KEY = "BJZ_epus3gqRclPAmCSOPK0QiKJFpi2Eh2n1pu-aPq_StOF94DgQDw3eIX1A0-9StClc_DsGPXQ8qdFCeIg35zs";
      const btnPush = $("btn-toggle-push-notif");
      const pushSubEl = $("settings-push-notif-sub");
      const pushBadgeEl = $("settings-push-notif-badge");
      const btnTestPush = $("btn-test-push-notif");
      const testPushSubEl = $("settings-test-push-sub");

      function urlBase64ToUint8Array(base64String) {
        const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
        const raw = atob(base64);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return out;
      }

      function getSubKey(endpoint) {
        let h = 0;
        for (let i = 0; i < endpoint.length; i++) {
          h = ((h << 5) - h + endpoint.charCodeAt(i)) | 0;
        }
        return "sub_" + Math.abs(h).toString(36);
      }

      let _lastSavedPushSubSig = "";
      async function savePushSubToRtdb(sub, force = false) {
        if (!sub || state.mode !== "firebase" || !state.user || !state.firebase) return;
        try {
          const { rtdb, ref, set } = state.firebase;
          const json = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
          if (!json || !json.endpoint) return;
          const keys = json.keys || {};
          const sig = `${state.user.uid}|${json.endpoint}|${keys.p256dh || ""}|${keys.auth || ""}`;
          if (!force && _lastSavedPushSubSig === sig) return;
          const subKey = getSubKey(json.endpoint);
          await set(ref(rtdb, `pushSubs/${state.user.uid}/${subKey}`), {
            subscription: json,
            updatedAt: Date.now()
          });
          _lastSavedPushSubSig = sig;
        } catch (err) {
          console.warn("Push sub RTDB save error:", err);
        }
      }

      async function removePushSubFromRtdb(endpoint) {
        _lastSavedPushSubSig = "";
        if (!endpoint || state.mode !== "firebase" || !state.user || !state.firebase) return;
        try {
          const { rtdb, ref, remove } = state.firebase;
          const subKey = getSubKey(endpoint);
          await remove(ref(rtdb, `pushSubs/${state.user.uid}/${subKey}`));
        } catch {}
      }

      async function refreshPushNotifUI() {
        if (!btnPush) return;
        if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
          if (pushSubEl) pushSubEl.textContent = "Unavailable in this browser";
          if (pushBadgeEl) {
            pushBadgeEl.textContent = "Unavailable";
            pushBadgeEl.className = "settings-pill-badge";
          }
          return;
        }
        if (Notification.permission === "denied") {
          if (pushSubEl) pushSubEl.textContent = "Blocked in browser site settings";
          if (pushBadgeEl) {
            pushBadgeEl.textContent = "Blocked";
            pushBadgeEl.className = "settings-pill-badge is-danger";
          }
          return;
        }
        try {
          const reg = await navigator.serviceWorker.ready;
          const existing = await reg.pushManager.getSubscription();
          if (existing && Notification.permission === "granted") {
            if (pushSubEl) pushSubEl.textContent = "Background alerts active";
            if (pushBadgeEl) {
              pushBadgeEl.textContent = "Enabled ✓";
              pushBadgeEl.className = "settings-pill-badge is-active";
            }
            if (btnTestPush) btnTestPush.classList.remove("hidden");
            await savePushSubToRtdb(existing);
            return;
          }
        } catch {}
        if (btnTestPush) btnTestPush.classList.add("hidden");
        if (pushSubEl) pushSubEl.textContent = "Receive alerts even when app is closed";
        if (pushBadgeEl) {
          pushBadgeEl.textContent = "Enable";
          pushBadgeEl.className = "settings-pill-badge is-accent";
        }
      }

      if (btnPush) {
        btnPush.addEventListener("click", async () => {
          if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
            showToast("Push notifications require Chrome or an installed PWA.");
            return;
          }
          if (Notification.permission === "denied") {
            showToast("Notifications are blocked. Enable them in Chrome site settings.");
            return;
          }
          try {
            const reg = await navigator.serviceWorker.ready;
            const existing = await reg.pushManager.getSubscription();
            if (existing) {
              const ep = existing.endpoint;
              await existing.unsubscribe();
              await removePushSubFromRtdb(ep);
              await refreshPushNotifUI();
              showToast("Push notifications turned off.");
              return;
            }
            const perm = await Notification.requestPermission();
            if (perm !== "granted") {
              await refreshPushNotifUI();
              showToast("Notification permission not granted.");
              return;
            }
            const sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
            await savePushSubToRtdb(sub);
            await refreshPushNotifUI();
            showToast("Background notifications enabled!");
          } catch (err) {
            console.warn("Push toggle error:", err);
            showToast("Could not enable notifications on this device.");
          }
        });
      }

      if (btnTestPush) {
        btnTestPush.addEventListener("click", async () => {
          if (testPushSubEl) testPushSubEl.textContent = "Sending test push...";
          try {
            const reg = await navigator.serviceWorker.ready;
            try { await reg.update(); } catch {}
            const sub = await reg.pushManager.getSubscription();
            if (!sub) {
              if (testPushSubEl) testPushSubEl.textContent = "No active subscription — toggle Push off & on";
              showToast("No push subscription found.");
              return;
            }
            const json = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
            const res = await fetch("/api/send-push", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                subscriptions: [{ id: "self_test", subscription: json }],
                title: "Niribili Chat",
                body: "Push notifications are working! 🎉",
                chatUid: "",
                tag: "niribili-test",
                forceShow: true
              })
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.sent > 0) {
              if (testPushSubEl) testPushSubEl.textContent = "Delivered · Check your notification bar";
              showToast("Test push sent!");
            } else {
              const reason = data.error || (Array.isArray(data.errors) && data.errors[0]) || `HTTP ${res.status}`;
              if (testPushSubEl) testPushSubEl.textContent = `Error: ${reason}`;
              showToast(`Push error: ${reason}`);
            }
          } catch (err) {
            const msg = (err && err.message) || "Network error";
            if (testPushSubEl) testPushSubEl.textContent = `Error: ${msg}`;
            showToast(`Push failed: ${msg}`);
          }
        });
      }

      window.triggerBackgroundPush = async function(targetUid, title, body, tag, explicitChatUid, opts = {}) {
        if (!targetUid || state.mode !== "firebase" || !state.user || !state.firebase) return;
        try {
          const { rtdb, ref, get, remove } = state.firebase;
          const snap = await get(ref(rtdb, `pushSubs/${targetUid}`));
          if (!snap.exists()) return;
          const raw = snap.val() || {};
          const subscriptions = Object.entries(raw)
            .filter(([k, v]) => k !== "_privacy" && v && v.subscription && v.subscription.endpoint)
            .map(([id, v]) => ({ id, subscription: v.subscription }));
          if (subscriptions.length === 0) return;

          // Resolve exact chatUid so group & 1-on-1 notification clicks ALWAYS open the right inbox
          let resolvedChatUid = String(explicitChatUid || "").trim();
          const tagStr = String(tag || "").trim();
          if (!resolvedChatUid) {
            if (tagStr.startsWith("grp-")) resolvedChatUid = tagStr.slice(4);
            else if (tagStr.startsWith("chat-")) resolvedChatUid = tagStr.slice(5);
            else if (tagStr.startsWith("req-")) resolvedChatUid = tagStr.slice(4);
            else resolvedChatUid = state.user.uid;
          }
          const isGroupPush = Boolean(opts.isGroup || tagStr.startsWith("grp-") || resolvedChatUid.startsWith("grp_"));

          // Per-chat Notification Encryption Privacy: only mask preview if recipient turned it ON for this chat
          const privacyMap = (raw._privacy && typeof raw._privacy === "object") ? raw._privacy : {};
          const encryptNotif = Boolean(privacyMap[resolvedChatUid]);
          const finalBody = encryptNotif ? "🔒 Encrypted message" : String(body || "New message");

          const res = await fetch("/api/send-push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              subscriptions,
              title: String(title || "Niribili Chat"),
              body: finalBody,
              chatUid: resolvedChatUid,
              isGroup: isGroupPush,
              senderName: opts.senderName ? String(opts.senderName) : "",
              timestamp: Number(opts.timestamp) || Date.now(),
              tag: tagStr || (isGroupPush ? `grp-${resolvedChatUid}` : `chat-${resolvedChatUid}`)
            })
          });
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            if (Array.isArray(data.expiredIds)) {
              for (const expId of data.expiredIds) {
                remove(ref(rtdb, `pushSubs/${targetUid}/${expId}`)).catch(() => {});
              }
            }
          }
        } catch {}
      };

      async function openChatFromNotificationSafe(rawUid) {
        if (!rawUid) return;
        let normUid = String(rawUid).trim();
        if (normUid.startsWith("grp-")) normUid = normUid.slice(4);
        else if (normUid.startsWith("chat-")) normUid = normUid.slice(5);
        else if (normUid.startsWith("req-")) normUid = normUid.slice(4);
        if (!normUid) return;

        try { sessionStorage.removeItem("nb_reopen_chat_after_reload"); } catch {}
        if (typeof closeSettingsModal === "function") {
          try { closeSettingsModal(); } catch {}
        }
        try {
          const gi = document.getElementById("group-info-page");
          if (gi) gi.classList.add("hidden");
          const pp = document.getElementById("peer-profile-page");
          if (pp) pp.classList.add("hidden");
        } catch {}

        const existsInMem = Array.isArray(state.contacts) && state.contacts.some((c) => c && c.uid === normUid);
        if (!existsInMem && typeof refreshContacts === "function") {
          try { await refreshContacts(); } catch {}
        }
        const found = (Array.isArray(state.contacts) && state.contacts.some((c) => c && c.uid === normUid))
          || Boolean(await db.contacts.get(normUid).catch(() => null));
        if (found && typeof openChat === "function") {
          await openChat(normUid);
        }
      }

      // Auto-sync push subscription once signed in + open chat from notification click / ?chat= param
      setTimeout(refreshPushNotifUI, 1800);
      setInterval(() => {
        if (document.visibilityState !== "visible") return;
        if (state.user && Notification.permission === "granted") refreshPushNotifUI();
      }, 5 * 60 * 1000);

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("message", (event) => {
          if (event.data && event.data.type === "OPEN_CHAT" && event.data.chatUid) {
            openChatFromNotificationSafe(event.data.chatUid).catch(() => {});
          }
        });
      }

      try {
        const urlChat = new URLSearchParams(location.search).get("chat");
        if (urlChat) {
          let openedNotif = false;
          const tryOpenUrlChat = setInterval(async () => {
            if (openedNotif || !state.user) return;
            const norm = String(urlChat).replace(/^(grp-|chat-|req-)/, "");
            const hasTarget = (Array.isArray(state.contacts) && state.contacts.some((c) => c && c.uid === norm))
              || Boolean(await db.contacts.get(norm).catch(() => null));
            if (hasTarget) {
              openedNotif = true;
              clearInterval(tryOpenUrlChat);
              await openChatFromNotificationSafe(norm);
              try { history.replaceState(null, "", "/"); } catch {}
            }
          }, 350);
          setTimeout(() => clearInterval(tryOpenUrlChat), 10000);
        }
      } catch {}
    })();

}
