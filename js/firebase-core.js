// Niribili Firebase Core (Auth + RTDB Engine, Presence & Typing, Chat Actions, Account Management, Post Office Pipeline)

export function initNiribiliFirebaseCore(deps) {
  const {
    $,
    FIREBASE_CONFIG,
    SAVED_CHAT_UID,
    cancelEditingMessage,
    closeAuthModal,
    closeSettingsModal,
    closeUsernameModal,
    db,
    els,
    flashPostOfficeBadge,
    formatDeletedDateTime,
    formatLastSeen,
    getSavedDriveRefreshToken,
    handleIncomingChatNickname,
    handleIncomingChatTheme,
    handleIncomingEdit,
    handleIncomingMsgRequest,
    handleIncomingMsgRequestAccept,
    handleIncomingMsgRequestCancel,
    handleIncomingMsgRequestDecline,
    handleIncomingPin,
    handleIncomingReaction,
    handleIncomingReceipt,
    handleIncomingUnsend,
    ingestIncomingEnvelope,
    isFirebaseConfigured,
    isValidHandle,
    makeClientId,
    normalizeHandle,
    openAuthModal,
    openUsernameModal,
    publishMyE2eePublicKey,
    refreshContacts,
    renderChatList,
    resetE2eeMemoryCaches,
    resyncOutgoingPendingRequests,
    setAvatar,
    showToast,
    state,
    stopCloudBackupListener,
    syncShellState,
    updateDbStats,
    uploadBackupToFirebaseCloud,
    uploadBackupToGoogleDrive
  } = deps;

    /* =========================================================================
       6. FIREBASE ENGINE (Auth + RTDB + Presence + Typing)
       ========================================================================= */
    async function initFirebaseIfReady() {
      if (!isFirebaseConfigured()) {
        if (els.firebaseStatusPill) {
          els.firebaseStatusPill.textContent = "Firebase config pending";
          els.firebaseStatusPill.className = "pill pill-warning";
        }
        return false;
      }

      try {
        const [appMod, authMod, dbMod] = await Promise.all([
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js")
        ]);

        const app = appMod.initializeApp(FIREBASE_CONFIG);
        const auth = authMod.getAuth(app);
        const rtdb = dbMod.getDatabase(app);
        let backupAuth = auth;
        try {
          const backupApp = appMod.initializeApp(FIREBASE_CONFIG, "niribili-drive-backup");
          backupAuth = authMod.getAuth(backupApp);
        } catch (_) {}

        state.firebase = {
          app,
          auth,
          backupAuth,
          rtdb,
          GoogleAuthProvider: authMod.GoogleAuthProvider,
          signInWithPopup: authMod.signInWithPopup,
          reauthenticateWithPopup: authMod.reauthenticateWithPopup,
          deleteUser: authMod.deleteUser,
          signOut: authMod.signOut,
          onAuthStateChanged: authMod.onAuthStateChanged,
          ref: dbMod.ref,
          get: dbMod.get,
          set: dbMod.set,
          push: dbMod.push,
          update: dbMod.update,
          remove: dbMod.remove,
          onChildAdded: dbMod.onChildAdded,
          onValue: dbMod.onValue,
          onDisconnect: dbMod.onDisconnect,
          serverTimestamp: dbMod.serverTimestamp,
          goOnline: dbMod.goOnline,
          goOffline: dbMod.goOffline
        };

        if (els.firebaseStatusPill) {
          els.firebaseStatusPill.textContent = "Firebase RTDB connected";
          els.firebaseStatusPill.className = "pill pill-success";
        }
        return true;
      } catch (err) {
        console.error("Firebase init error:", err);
        if (els.firebaseStatusPill) {
          els.firebaseStatusPill.textContent = "Firebase offline in preview";
          els.firebaseStatusPill.className = "pill pill-warning";
        }
        return false;
      }
    }

    async function handleGoogleSignIn() {
      if (!state.firebase) {
        showToast("Firebase is currently offline. Please check your connection and try again.");
        return;
      }
      try {
        const provider = new state.firebase.GoogleAuthProvider();
        await state.firebase.signInWithPopup(state.firebase.auth, provider);
        closeAuthModal();
      } catch (err) {
        console.error("Google Sign-In error:", err);
        showToast(err.message || "Google Sign-In cancelled.");
      }
    }

    async function purgeDemoDataFromLocalDB() {
      try {
        const isDemoId = (val) => {
          const s = String(val || "");
          return s.startsWith("demo_") || s.startsWith("grp_demo_");
        };
        const allContacts = await db.contacts.toArray();
        const demoUids = allContacts.filter((c) => c && isDemoId(c.uid)).map((c) => c.uid);
        for (const duid of demoUids) {
          await db.messages.where("chatUid").equals(duid).delete();
          await db.contacts.delete(duid);
        }
        // Also remove any stray demo messages
        const allMsgs = await db.messages.toArray();
        for (const m of allMsgs) {
          if (m && (isDemoId(m.chatUid) || isDemoId(m.senderUid) || isDemoId(m.clientMsgId))) {
            if (m.clientMsgId) await db.messages.where("clientMsgId").equals(m.clientMsgId).delete();
            else if (m.id != null) await db.messages.delete(m.id);
          }
        }
        // Clean up any stale demo session metadata
        if (db && db.meta) {
          const savedMode = await db.meta.get("appMode").catch(() => null);
          if (savedMode && savedMode.value === "demo") {
            await db.meta.delete("appMode").catch(() => {});
          }
          const savedUser = await db.meta.get("currentUser").catch(() => null);
          if (savedUser && savedUser.value && isDemoId(savedUser.value.uid)) {
            await db.meta.delete("currentUser").catch(() => {});
          }
        }
      } catch (_) {}
    }

    async function resolveFirebaseProfile(fbUser) {
      const { rtdb, ref, get } = state.firebase;
      await purgeDemoDataFromLocalDB();
      const snap = await get(ref(rtdb, `users/${fbUser.uid}`));
      closeAuthModal();
      if (snap.exists() && snap.val().username) {
        const data = snap.val();
        state.mode = "firebase";
        state.user = {
          uid: fbUser.uid,
          email: fbUser.email || "",
          username: data.username,
          displayName: data.displayName || fbUser.displayName || data.username,
          photoURL: data.photoURL !== undefined ? data.photoURL : (fbUser.photoURL || "")
        };
        await db.meta.put({ key: "currentUser", value: state.user });
        await db.meta.put({ key: "appMode", value: "firebase" });
        await syncShellState();
      } else {
        state.mode = "firebase";
        state.user = {
          uid: fbUser.uid,
          email: fbUser.email || "",
          username: "",
          displayName: fbUser.displayName || "Niribili User",
          photoURL: fbUser.photoURL || ""
        };
        openUsernameModal();
      }
    }

    async function claimUsername(handle, customDisplayName) {
      const finalName = (customDisplayName || (state.user && state.user.displayName) || handle).trim().slice(0, 40);
      if (state.mode === "firebase" && state.firebase) {
        const { rtdb, ref, get, update } = state.firebase;
        const existing = await get(ref(rtdb, `usernames/${handle}`));
        if (existing.exists()) {
          throw new Error(`@${handle} is already taken. Try another.`);
        }
        const updates = {};
        updates[`usernames/${handle}`] = state.user.uid;
        updates[`users/${state.user.uid}`] = {
          username: handle,
          displayName: finalName,
          photoURL: state.user.photoURL,
          createdAt: Date.now()
        };
        await update(ref(rtdb), updates);
      }

      state.user.displayName = finalName;
      state.user.username = handle;
      await db.meta.put({ key: "currentUser", value: state.user });
      await db.meta.put({ key: "appMode", value: state.mode });
      closeUsernameModal();
      await syncShellState();
    }

    /* =========================================================================
       7. PRESENCE (Online / Last Seen) & TYPING INDICATORS
       ========================================================================= */
    function isActiveStatusEnabled() {
      try {
        return localStorage.getItem("niribili_hide_active_status") !== "1";
      } catch {
        return true;
      }
    }

    function syncActiveStatusUI() {
      const enabled = isActiveStatusEnabled();
      const toggle = document.getElementById("toggle-active-status");
      const sub = document.getElementById("active-status-sub");
      if (toggle) toggle.checked = enabled;
      if (sub) {
        sub.textContent = enabled
          ? "Show when you're online or last seen"
          : "Hidden — you & others can't see online status";
      }
      const myHeaderDot = document.querySelector(".sidebar-header .online-dot, .me-avatar-wrap .online-dot");
      if (myHeaderDot) {
        myHeaderDot.classList.toggle("presence-is-hidden", !enabled);
      }
    }

    function startMyPresence() {
      if (typeof state.connectedUnsubscribe === "function") {
        state.connectedUnsubscribe();
        state.connectedUnsubscribe = null;
      }
      syncActiveStatusUI();
      if (state.mode !== "firebase" || !state.firebase || !state.user) return;

      const { rtdb, ref, onValue, set, onDisconnect, serverTimestamp } = state.firebase;
      const myPresRef = ref(rtdb, `presence/${state.user.uid}`);

      if (!isActiveStatusEnabled()) {
        set(myPresRef, {
          online: false,
          hidden: true,
          lastSeen: null
        }).catch(() => {});
        return;
      }

      let _cachedPresToken = "";
      let _cachedPresTokenAt = 0;
      const refreshPresToken = (force = false) => {
        try {
          const now = Date.now();
          if (!force && _cachedPresToken && (now - _cachedPresTokenAt) < 25 * 60 * 1000) return;
          const curUser = state.firebase && state.firebase.auth && state.firebase.auth.currentUser;
          if (curUser && typeof curUser.getIdToken === "function") {
            curUser.getIdToken(false).then((tok) => {
              if (tok) {
                _cachedPresToken = tok;
                _cachedPresTokenAt = Date.now();
              }
            }).catch(() => {});
          }
        } catch {}
      };
      refreshPresToken(true);
      window._nbGetCachedPresToken = () => _cachedPresToken;

      const writePresenceViaRestSync = (isOnline) => {
        try {
          const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
          const uid = state.user && state.user.uid;
          if (!dbUrl || !uid || !_cachedPresToken) return;
          const url = `${dbUrl.replace(/\/+$/, "")}/presence/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(_cachedPresToken)}`;
          const body = isOnline
            ? { online: true, lastSeen: { ".sv": "timestamp" }, heartbeat: { ".sv": "timestamp" } }
            : { online: false, lastSeen: { ".sv": "timestamp" } };
          fetch(url, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            keepalive: true
          }).catch(() => {});
        } catch {}
      };

      let _disconnectRegistered = false;
      const writeOnlineNow = async (registerDisconnect = true) => {
        if (state.mode !== "firebase" || !state.firebase || !state.user || !isActiveStatusEnabled()) return;
        if (document.visibilityState === "hidden") return;
        refreshPresToken(false);
        if (registerDisconnect || !_disconnectRegistered) {
          try {
            await onDisconnect(myPresRef).set({
              online: false,
              lastSeen: serverTimestamp()
            });
            _disconnectRegistered = true;
          } catch {}
        }
        if (document.visibilityState === "hidden") return;
        const activeVoiceRoom = (window.NiribiliCall && typeof window.NiribiliCall.getMyRoomPresence === "function")
          ? window.NiribiliCall.getMyRoomPresence()
          : null;
        const presPayload = {
          online: true,
          lastSeen: serverTimestamp(),
          heartbeat: serverTimestamp()
        };
        if (activeVoiceRoom) presPayload.voiceRoom = activeVoiceRoom;
        set(myPresRef, presPayload).catch(() => {
          writePresenceViaRestSync(true);
        });
      };

      const writeOfflineNow = () => {
        clearMyTyping(true);
        _disconnectRegistered = false;
        if (state.mode !== "firebase" || !state.firebase || !state.user || !isActiveStatusEnabled()) return;
        // Synchronous keepalive REST PUT guarantees instant offline even if mobile OS freezes tab in RAM immediately
        writePresenceViaRestSync(false);
        set(myPresRef, {
          online: false,
          lastSeen: serverTimestamp()
        }).catch(() => {});
      };

      const connectedRef = ref(rtdb, ".info/connected");
      state.connectedUnsubscribe = onValue(connectedRef, (snap) => {
        if (!isActiveStatusEnabled()) return;
        if (snap.val() === true) {
          _disconnectRegistered = false;
          if (document.visibilityState === "visible") {
            writeOnlineNow(true);
          } else {
            writeOfflineNow();
          }
        }
      });

      // Expose presence controls so leaving app -> instant offline, returning -> instant online
      let _lastPresAssertTs = 0;
      window.assertMyPresenceOnline = (force = false) => {
        if (document.visibilityState !== "visible") return;
        const now = Date.now();
        if (!force && now - _lastPresAssertTs < 12000) return;
        _lastPresAssertTs = now;
        writeOnlineNow(Boolean(force));
      };
      window.assertMyPresenceOffline = () => {
        _lastPresAssertTs = 0;
        writeOfflineNow();
      };

      if (!window._nbPresenceHealBound) {
        window._nbPresenceHealBound = true;
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState !== "visible") {
            if (typeof window.assertMyPresenceOffline === "function") window.assertMyPresenceOffline();
          } else {
            if (typeof window.assertMyPresenceOnline === "function") window.assertMyPresenceOnline(true);
          }
        });
        document.addEventListener("freeze", () => {
          if (typeof window.assertMyPresenceOffline === "function") window.assertMyPresenceOffline();
        });
        window.addEventListener("pagehide", () => {
          if (typeof window.assertMyPresenceOffline === "function") window.assertMyPresenceOffline();
        });
        window.addEventListener("beforeunload", () => {
          if (typeof window.assertMyPresenceOffline === "function") window.assertMyPresenceOffline();
        });
        window.addEventListener("pageshow", () => {
          if (document.visibilityState === "visible" && typeof window.assertMyPresenceOnline === "function") {
            window.assertMyPresenceOnline(true);
          }
        });
        window.addEventListener("focus", () => {
          if (document.visibilityState === "visible" && typeof window.assertMyPresenceOnline === "function") {
            window.assertMyPresenceOnline(true);
          }
        });
        window.addEventListener("online", () => {
          if (document.visibilityState === "visible" && typeof window.assertMyPresenceOnline === "function") {
            window.assertMyPresenceOnline(true);
          }
        });
        // 15s foreground-only heartbeat + 10s stale-peer UI check (only re-renders chat list when status actually changes or every 60s)
        setInterval(() => {
          if (document.visibilityState === "visible") {
            if (typeof window.assertMyPresenceOnline === "function") window.assertMyPresenceOnline(false);
          }
        }, 15000);
        let _lastOnlineSnapshot = "";
        let _lastFullListRefreshAt = 0;
        const refreshPresenceUiIfNeeded = (forceRender = false) => {
          if (document.visibilityState !== "visible") return;
          // Avoid tearing down/rebuilding the chat list during active calls or while sidebar is offscreen on mobile
          if (window.__niribiliVoiceRecordingActive) return;
          if (state.activeChatUid) updateActivePeerStatus();
          const sidebarHiddenMobile = Boolean(state.activeChatUid && window.innerWidth <= 860);
          if (!sidebarHiddenMobile) {
            let snap = "";
            if (Array.isArray(state.contacts)) {
              for (const c of state.contacts) {
                if (c && c.uid && !c.isGroup && c.uid !== SAVED_CHAT_UID) {
                  const p = state.presenceMap.get(c.uid);
                  const onlineBit = isPeerEffectivelyOnline(c.uid) ? 1 : 0;
                  const seenBucket = p && p.lastSeen ? Math.floor((Date.now() - p.lastSeen) / 60000) : -1;
                  const hiddenBit = p && p.hidden ? 1 : 0;
                  snap += `${c.uid}:${onlineBit}:${hiddenBit}:${seenBucket};`;
                }
              }
            }
            const now = Date.now();
            if (forceRender || snap !== _lastOnlineSnapshot || (now - _lastFullListRefreshAt) >= 60000) {
              _lastOnlineSnapshot = snap;
              _lastFullListRefreshAt = now;
              renderChatList();
            }
          }
        };
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            refreshPresenceUiIfNeeded(true);
          }
        });
        setInterval(() => {
          refreshPresenceUiIfNeeded(false);
        }, 10000);
      }
    }

    function stopMyPresence(forceHidden = false) {
      if (typeof state.connectedUnsubscribe === "function") {
        state.connectedUnsubscribe();
        state.connectedUnsubscribe = null;
      }
      if (state.mode === "firebase" && state.firebase && state.user) {
        const { rtdb, ref, set, serverTimestamp } = state.firebase;
        const hide = forceHidden || !isActiveStatusEnabled();
        set(ref(rtdb, `presence/${state.user.uid}`), hide
          ? { online: false, hidden: true, lastSeen: null }
          : { online: false, lastSeen: serverTimestamp() }
        ).catch(() => {});
      }
    }

    const _typingExpireTimers = new Map();
    function clearPeerTypingLocal(uid) {
      if (_typingExpireTimers.has(uid)) {
        clearTimeout(_typingExpireTimers.get(uid));
        _typingExpireTimers.delete(uid);
      }
      state.typingMap.delete(uid);
    }

    function startTypingListener() {
      stopTypingListener();
      if (state.mode !== "firebase" || !state.firebase || !state.user) return;

      const { rtdb, ref, onValue } = state.firebase;
      const myTypingRef = ref(rtdb, `typing/${state.user.uid}`);

      let _typingInitialSnapDone = false;
      if (!state.groupTypingMap) state.groupTypingMap = new Map();
      state.typingUnsubscribe = onValue(myTypingRef, (snap) => {
        const val = snap.val() || {};
        const isInitialSnap = !_typingInitialSnapDone;
        _typingInitialSnapDone = true;
        for (const t of _typingExpireTimers.values()) clearTimeout(t);
        _typingExpireTimers.clear();
        state.typingMap.clear();
        state.groupTypingMap.clear();
        const nowAcc = typeof getAccurateNow === "function" ? getAccurateNow() : Date.now();
        for (const [senderUid, rawVal] of Object.entries(val)) {
          if (!rawVal) continue;
          // Never show typing/recording for an offline peer
          if (!isPeerEffectivelyOnline(senderUid)) continue;
          // Ignore stale legacy `true` entries already sitting in RTDB on first load
          if (isInitialSnap && rawVal === true) continue;
          const isObj = Boolean(rawVal && typeof rawVal === "object");
          const isRecMode = Boolean(isObj && rawVal.mode === "recording");
          const rawTs = isObj ? Number(rawVal.ts || 0) : (typeof rawVal === "number" ? rawVal : 0);
          if (rawTs > 1000000000000 && (nowAcc - rawTs) > (isRecMode ? 12000 : 8000)) continue;
          const gid = (isObj && rawVal.groupId && String(rawVal.groupId).startsWith("grp_")) ? String(rawVal.groupId) : "";
          const modeStr = isRecMode ? "recording" : "typing";
          if (gid) {
            if (!state.groupTypingMap.has(gid)) state.groupTypingMap.set(gid, new Map());
            const senderContact = state.contacts.find((c) => c.uid === senderUid);
            const sName = (rawVal.senderName || (senderContact && (senderContact.nickname || senderContact.displayName || senderContact.username)) || "Someone").trim().split(/\s+/)[0];
            state.groupTypingMap.get(gid).set(senderUid, { mode: modeStr, name: sName });
            _typingExpireTimers.set(`${gid}:${senderUid}`, setTimeout(() => {
              _typingExpireTimers.delete(`${gid}:${senderUid}`);
              const gm = state.groupTypingMap.get(gid);
              if (gm && gm.delete(senderUid)) {
                if (gm.size === 0) state.groupTypingMap.delete(gid);
                renderChatList();
                if (state.activeChatUid === gid) updateActivePeerStatus();
              }
            }, isRecMode ? 9000 : 6000));
          } else {
            state.typingMap.set(senderUid, modeStr);
            _typingExpireTimers.set(senderUid, setTimeout(() => {
              _typingExpireTimers.delete(senderUid);
              if (state.typingMap.delete(senderUid)) {
                renderChatList();
                if (state.activeChatUid === senderUid) updateActivePeerStatus();
              }
            }, isRecMode ? 9000 : 6000));
          }
        }
        renderChatList();
        updateActivePeerStatus();
      });
    }

    function stopTypingListener() {
      if (typeof state.typingUnsubscribe === "function") {
        state.typingUnsubscribe();
        state.typingUnsubscribe = null;
      }
      for (const t of _typingExpireTimers.values()) clearTimeout(t);
      _typingExpireTimers.clear();
      state.typingMap.clear();
      if (state.groupTypingMap) state.groupTypingMap.clear();
    }

    function syncPeerPresenceListeners(contacts) {
      if (state.mode !== "firebase" || !state.firebase) return;
      const { rtdb, ref, onValue } = state.firebase;

      const myUid = state.user && state.user.uid ? state.user.uid : "";
      const activeUids = new Set();
      for (const c of contacts) {
        if (!c || !c.uid || c.uid === SAVED_CHAT_UID) continue;
        if (c.isGroup || String(c.uid).startsWith("grp_")) {
          if (Array.isArray(c.groupMembers)) {
            for (const m of c.groupMembers) {
              if (m && m.uid && m.uid !== myUid) activeUids.add(m.uid);
            }
          }
        } else {
          activeUids.add(c.uid);
        }
      }

      for (const [uid, unsub] of state.presenceUnsubs.entries()) {
        if (!activeUids.has(uid)) {
          unsub();
          state.presenceUnsubs.delete(uid);
          state.presenceMap.delete(uid);
        }
      }

      let _presenceListRaf = 0;
      const schedulePresenceChatListRender = () => {
        if (_presenceListRaf) return;
        _presenceListRaf = requestAnimationFrame(() => {
          _presenceListRaf = 0;
          const sidebarHiddenMobile = Boolean(state.activeChatUid && window.innerWidth <= 860);
          if (!sidebarHiddenMobile && !window.__niribiliVoiceRecordingActive) {
            renderChatList();
          }
        });
      };

      for (const uid of activeUids) {
        if (!state.presenceUnsubs.has(uid)) {
          const pRef = ref(rtdb, `presence/${uid}`);
          let _prevVoiceRoomSig = "";
          const unsub = onValue(pRef, (snap) => {
            const data = snap.val();
            const wasOnline = isPeerEffectivelyOnline(uid);
            const prevPres = state.presenceMap.get(uid);
            const prevHidden = Boolean(prevPres && prevPres.hidden);
            const prevSeen = prevPres ? Number(prevPres.lastSeen || 0) : -1;
            if (data) {
              const isNowOnline = Boolean(data.online) && !data.hidden;
              const seenTs = data.hidden ? 0 : Number(data.lastSeen || 0);
              const hbTs = data.hidden ? 0 : Number(data.heartbeat || data.lastSeen || 0);
              state.presenceMap.set(uid, {
                online: isNowOnline,
                hidden: Boolean(data.hidden),
                lastSeen: seenTs,
                heartbeat: hbTs,
                updatedAt: Date.now()
              });
              // Respect explicit offline immediately: never let stale live-activity override an explicit exit!
              if (!isNowOnline) {
                clearPeerTypingLocal(uid);
                _peerLiveActivityMap.delete(uid);
                if (_peerLiveTimers.has(uid)) {
                  clearTimeout(_peerLiveTimers.get(uid));
                  _peerLiveTimers.delete(uid);
                }
              }
            } else {
              state.presenceMap.delete(uid);
            }
            const nextVoiceRoom = data && data.voiceRoom ? data.voiceRoom : null;
            const nextVoiceRoomSig = nextVoiceRoom ? JSON.stringify(nextVoiceRoom) : "";
            const voiceRoomChanged = nextVoiceRoomSig !== _prevVoiceRoomSig;
            _prevVoiceRoomSig = nextVoiceRoomSig;
            if (voiceRoomChanged && window.NiribiliCall && typeof window.NiribiliCall.syncPeerPresenceRoom === "function") {
              window.NiribiliCall.syncPeerPresenceRoom(uid, nextVoiceRoom);
            }
            const nextPres = state.presenceMap.get(uid);
            const nowOnline = isPeerEffectivelyOnline(uid);
            const nextHidden = Boolean(data && data.hidden);
            const nextSeen = nextPres ? Number(nextPres.lastSeen || 0) : -1;
            const isInitialLoad = !prevPres && Boolean(nextPres);
            const visualStatusChanged = isInitialLoad || (wasOnline !== nowOnline) || (prevHidden !== nextHidden) || (prevSeen !== nextSeen) || voiceRoomChanged;
            if (visualStatusChanged) {
              schedulePresenceChatListRender();
              if (state.activeChatUid === uid || (state.activeChatUid && String(state.activeChatUid).startsWith("grp_"))) {
                updateActivePeerStatus();
              }
            }
          });
          state.presenceUnsubs.set(uid, unsub);
        }
      }
    }

    function clearAllPeerPresenceListeners() {
      for (const unsub of state.presenceUnsubs.values()) {
        unsub();
      }
      state.presenceUnsubs.clear();
      state.presenceMap.clear();
    }

    function _resolveTypingRecipientUids(targetUid) {
      if (!targetUid || targetUid === SAVED_CHAT_UID) return [];
      if (String(targetUid).startsWith("grp_")) {
        const grp = state.contacts.find((c) => c && c.uid === targetUid);
        if (!grp || !Array.isArray(grp.groupMembers)) return [];
        const myUid = state.user && state.user.uid;
        return grp.groupMembers
          .map((m) => m && m.uid)
          .filter((u) => u && u !== myUid && !String(u).startsWith("demo_"));
      }
      return [targetUid];
    }

    function _removeTypingPaths(recipientUids, useKeepalive = false) {
      if (!recipientUids || !recipientUids.length || state.mode !== "firebase" || !state.firebase || !state.user) return;
      const { rtdb, ref, remove } = state.firebase;
      const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
      const tok = useKeepalive && typeof window._nbGetCachedPresToken === "function" ? window._nbGetCachedPresToken() : "";
      for (const rUid of recipientUids) {
        if (useKeepalive && dbUrl && tok) {
          try {
            const url = `${dbUrl.replace(/\/+$/, "")}/typing/${encodeURIComponent(rUid)}/${encodeURIComponent(state.user.uid)}.json?auth=${encodeURIComponent(tok)}`;
            fetch(url, { method: "DELETE", keepalive: true }).catch(() => {});
          } catch {}
        }
        remove(ref(rtdb, `typing/${rUid}/${state.user.uid}`)).catch(() => {});
      }
    }

    function getGroupActivitySummary(groupId) {
      if (!groupId || !state.groupTypingMap) return null;
      const gm = state.groupTypingMap.get(groupId);
      if (!gm || gm.size === 0) return null;
      const recNames = [];
      const typNames = [];
      for (const [uid, info] of gm.entries()) {
        if (!isPeerEffectivelyOnline(uid)) continue;
        if (info.mode === "recording") recNames.push(info.name || "Someone");
        else typNames.push(info.name || "Someone");
      }
      if (recNames.length > 0) {
        const text = recNames.length === 1
          ? `${recNames[0]} is recording audio...`
          : `${recNames.length} recording audio...`;
        return { mode: "recording", text };
      }
      if (typNames.length > 0) {
        const text = typNames.length === 1
          ? `${typNames[0]} is typing...`
          : `${typNames.length} typing...`;
        return { mode: "typing", text };
      }
      return null;
    }

    let _lastTypingWriteTs = 0;
    let _myTypingRecipients = [];
    function signalMyTyping(receiverUid) {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !receiverUid || receiverUid === SAVED_CHAT_UID) return;
      if (document.visibilityState !== "visible") return;
      if (typeof window.getBatterySaverLevel === "function" && window.getBatterySaverLevel() === "ultra") return;
      const { rtdb, ref, set, onDisconnect } = state.firebase;
      const recipients = _resolveTypingRecipientUids(receiverUid);
      if (!recipients.length) return;
      const isGrp = String(receiverUid).startsWith("grp_");
      if (typeof window.assertMyPresenceOnline === "function") window.assertMyPresenceOnline(false);
      const now = Date.now();
      const writeAll = (attachDisconnect) => {
        const payload = isGrp
          ? {
              mode: "typing",
              groupId: receiverUid,
              senderName: state.user.displayName || state.user.username || "Member",
              ts: typeof getAccurateNow === "function" ? getAccurateNow() : now
            }
          : (typeof getAccurateNow === "function" ? getAccurateNow() : now);
        for (const rUid of recipients) {
          const tRef = ref(rtdb, `typing/${rUid}/${state.user.uid}`);
          if (attachDisconnect) onDisconnect(tRef).remove().catch(() => {});
          set(tRef, payload).catch(() => {});
        }
      };
      if (state.myTypingTarget !== receiverUid) {
        clearMyTyping(false);
        state.myTypingTarget = receiverUid;
        _myTypingRecipients = recipients;
        _lastTypingWriteTs = now;
        writeAll(true);
      } else if (now - _lastTypingWriteTs >= 2000) {
        _lastTypingWriteTs = now;
        writeAll(false);
      }

      if (state.myTypingTimer) clearTimeout(state.myTypingTimer);
      state.myTypingTimer = setTimeout(() => {
        clearMyTyping(false);
      }, 2400);
    }

    function clearMyTyping(useKeepalive = false) {
      if (state.myTypingTimer) {
        clearTimeout(state.myTypingTimer);
        state.myTypingTimer = null;
      }
      const prevRecs = _myTypingRecipients.length
        ? _myTypingRecipients.slice()
        : (state.myTypingTarget ? _resolveTypingRecipientUids(state.myTypingTarget) : []);
      state.myTypingTarget = null;
      _myTypingRecipients = [];
      _lastTypingWriteTs = 0;
      _removeTypingPaths(prevRecs, useKeepalive);
    }

    let _myRecSignalTarget = null;
    let _myRecRecipients = [];
    let _myRecSignalInterval = 0;
    function signalMyRecording(receiverUid) {
      if (!receiverUid || receiverUid === SAVED_CHAT_UID) return;
      if (state.mode !== "firebase" || !state.firebase || !state.user) return;
      if (document.visibilityState !== "visible") return;
      const recipients = _resolveTypingRecipientUids(receiverUid);
      if (!recipients.length) return;
      clearMyRecording(false);
      clearMyTyping(false);
      _myRecSignalTarget = receiverUid;
      _myRecRecipients = recipients;
      const isGrp = String(receiverUid).startsWith("grp_");
      const pushRec = (attachDisconnect) => {
        if (!_myRecSignalTarget || state.mode !== "firebase" || !state.firebase || !state.user) return;
        const { rtdb, ref, set, onDisconnect } = state.firebase;
        const payload = {
          mode: "recording",
          ts: typeof getAccurateNow === "function" ? getAccurateNow() : Date.now()
        };
        if (isGrp) {
          payload.groupId = _myRecSignalTarget;
          payload.senderName = state.user.displayName || state.user.username || "Member";
        }
        for (const rUid of _myRecRecipients) {
          const tRef = ref(rtdb, `typing/${rUid}/${state.user.uid}`);
          if (attachDisconnect) onDisconnect(tRef).remove().catch(() => {});
          set(tRef, payload).catch(() => {});
        }
      };
      pushRec(true);
      _myRecSignalInterval = setInterval(() => pushRec(false), 2400);
    }
    function clearMyRecording(useKeepalive = false) {
      if (_myRecSignalInterval) {
        clearInterval(_myRecSignalInterval);
        _myRecSignalInterval = 0;
      }
      const prevRecs = _myRecRecipients.length
        ? _myRecRecipients.slice()
        : (_myRecSignalTarget ? _resolveTypingRecipientUids(_myRecSignalTarget) : []);
      _myRecSignalTarget = null;
      _myRecRecipients = [];
      _removeTypingPaths(prevRecs, useKeepalive);
    }
    window.signalMyRecording = signalMyRecording;
    window.clearMyRecording = clearMyRecording;

    const _peerLiveActivityMap = new Map();
    const _peerLiveTimers = new Map();
    function markPeerLiveActivity(uid) {
      if (!uid) return;
      _peerLiveActivityMap.set(uid, Date.now());
      if (_peerLiveTimers.has(uid)) clearTimeout(_peerLiveTimers.get(uid));
      _peerLiveTimers.set(uid, setTimeout(() => {
        _peerLiveTimers.delete(uid);
        if (state.activeChatUid === uid) updateActivePeerStatus();
        renderChatList();
      }, 46000));
    }
    function isPeerEffectivelyOnline(uid) {
      if (!uid || !isActiveStatusEnabled()) return false;
      const pres = state.presenceMap.get(uid);
      if (!pres || pres.hidden === true || pres.online !== true) return false;
      // Strict foreground-only presence: MUST have a valid fresh heartbeat (<= 35s); missing/stale hb -> offline
      const hb = Number(pres.heartbeat || pres.lastSeen || 0);
      if (!hb || hb <= 0) return false;
      const age = getAccurateNow() - hb;
      if (age > 35000) return false;
      return true;
    }
    window.markPeerLiveActivity = markPeerLiveActivity;
    window.isPeerEffectivelyOnline = isPeerEffectivelyOnline;

    function updateActivePeerStatus() {
      if (!state.activeChatUid) return;
      const contact = state.contacts.find((c) => c.uid === state.activeChatUid);
      if (!contact) return;

      const pres = isActiveStatusEnabled() ? state.presenceMap.get(contact.uid) : null;
      const isOnline = isPeerEffectivelyOnline(contact.uid);
      const typingVal = isOnline ? state.typingMap.get(contact.uid) : null;
      const isRecordingAudio = typingVal === "recording";
      const isTyping = Boolean(typingVal) && !isRecordingAudio;

      els.peerStatus.classList.remove("status-online", "status-typing", "status-recording", "status-deleted");
      if (contact.uid === "__ny2027_official__") {
        els.peerOnlineDot.classList.add("hidden");
        if (els.peerAvatar) els.peerAvatar.classList.remove("avatar-deleted");
        if (els.peerName) els.peerName.classList.remove("peer-name-deleted");
        els.peerStatus.textContent = "Niribili Team · Official";
        return;
      }
      if (contact.isGroup || String(contact.uid || "").startsWith("grp_")) {
        els.peerOnlineDot.classList.add("hidden");
        if (els.peerAvatar) els.peerAvatar.classList.remove("avatar-deleted");
        if (els.peerName) els.peerName.classList.remove("peer-name-deleted");
        const members = Array.isArray(contact.groupMembers) ? contact.groupMembers : [];
        let onlineCnt = 0;
        if (isActiveStatusEnabled()) {
          for (const m of members) {
            if (m.uid === state.user?.uid) { onlineCnt++; continue; }
            if (isPeerEffectivelyOnline(m.uid)) onlineCnt++;
          }
        }
        const grpAct = getGroupActivitySummary(contact.uid);
        if (grpAct) {
          els.peerStatus.textContent = grpAct.text;
          els.peerStatus.classList.add(grpAct.mode === "recording" ? "status-recording" : "status-typing");
        } else {
          els.peerStatus.textContent = onlineCnt > 1
            ? `${members.length} members · ${onlineCnt} online`
            : `${members.length} ${members.length === 1 ? "member" : "members"}`;
          if (onlineCnt > 1) els.peerStatus.classList.add("status-online");
        }
        return;
      }
      if (els.peerAvatar) els.peerAvatar.classList.toggle("avatar-deleted", Boolean(contact.deletedAccount));
      if (els.peerName) els.peerName.classList.toggle("peer-name-deleted", Boolean(contact.deletedAccount));
      if (contact.deletedAccount) {
        els.peerOnlineDot.classList.add("hidden");
        const delFmt = formatDeletedDateTime(contact.deletedAt);
        els.peerStatus.textContent = delFmt ? `Deleted · ${delFmt}` : "Deleted Account";
        els.peerStatus.classList.add("status-deleted");
        return;
      }

      els.peerOnlineDot.classList.toggle("hidden", !isOnline);

      if (isRecordingAudio) {
        els.peerStatus.textContent = "recording audio...";
        els.peerStatus.classList.add("status-recording");
      } else if (isTyping) {
        els.peerStatus.textContent = "typing...";
        els.peerStatus.classList.add("status-typing");
      } else if (isOnline) {
        els.peerStatus.textContent = "Online";
        els.peerStatus.classList.add("status-online");
      } else if (pres && pres.lastSeen) {
        els.peerStatus.textContent = formatLastSeen(pres.lastSeen);
      } else {
        els.peerStatus.textContent = "@" + contact.username;
      }
    }

    /* =========================================================================
       8. CHAT ACTIONS (Pin, Mute, Archive, Delete Chat)
       ========================================================================= */
    async function togglePinChat(uid) {
      if (uid === SAVED_CHAT_UID) {
        showToast("Saved Messages stays pinned at the top.");
        return;
      }
      const c = await db.contacts.get(uid);
      if (!c) return;
      const next = !c.pinned;
      await db.contacts.update(uid, { pinned: next });
      await refreshContacts();
      showToast(next ? "Chat pinned to top." : "Chat unpinned.");
    }

    async function toggleMuteChat(uid) {
      const c = await db.contacts.get(uid);
      if (!c) return;
      const next = !c.muted;
      await db.contacts.update(uid, { muted: next });
      await refreshContacts();
      showToast(next ? "Notifications muted for this chat." : "Notifications unmuted.");
    }

    async function toggleArchiveChat(uid) {
      if (uid === SAVED_CHAT_UID) {
        showToast("Saved Messages cannot be archived.");
        return;
      }
      const c = await db.contacts.get(uid);
      if (!c) return;
      const next = !c.archived;

      // Animate the chat row smoothly flying upward into Archived Chats
      if (next && !state.showArchived) {
        const cardEl = els.chatList.querySelector(`.chat-card-row[data-chat-uid="${uid}"]`);
        if (cardEl) {
          cardEl.classList.add("archive-flying-up");
          await new Promise((r) => setTimeout(r, 230));
        }
        state.archiveJustUpdated = true;
        if (!state.archivePinned) state.archiveRevealed = true;
      }

      await db.contacts.update(uid, { archived: next, pinned: next ? false : c.pinned });
      if (next && state.activeChatUid === uid && !state.showArchived) {
        state.activeChatUid = null;
        els.activeChat.classList.add("hidden");
        els.emptyChatState.classList.remove("hidden");
        els.viewApp.setAttribute("data-mobile-view", "list");
      }
      if (!next && state.showArchived) {
        const remainingArchived = (await db.contacts.toArray()).filter((x) => x.archived).length;
        if (remainingArchived === 0) {
          state.showArchived = false;
          state.archiveRevealed = false;
        }
      }
      await refreshContacts();
      showToast(next ? "Moved to Archived Chats" : "Restored to main chat list");
    }

    async function getDeletedChatsMap() {
      try {
        const rec = await db.meta.get("deletedChats");
        if (rec && rec.value && typeof rec.value === "object") return { ...rec.value };
      } catch (_) {}
      return {};
    }

    async function markDeletedChatTombstone(uid, ts = Date.now()) {
      if (!uid || uid === SAVED_CHAT_UID) return;
      const map = await getDeletedChatsMap();
      map[uid] = Math.max(Number(map[uid]) || 0, Number(ts) || Date.now());
      await db.meta.put({ key: "deletedChats", value: map });
    }

    async function clearDeletedChatTombstone(uid) {
      if (!uid) return;
      const map = await getDeletedChatsMap();
      if (uid in map) {
        delete map[uid];
        await db.meta.put({ key: "deletedChats", value: map });
      }
    }

    async function deleteSingleChat(uid) {
      if (uid === SAVED_CHAT_UID) {
        showToast("Saved Messages cannot be deleted.");
        return;
      }
      await db.messages.where("chatUid").equals(uid).delete();
      await db.contacts.delete(uid);
      await markDeletedChatTombstone(uid, Date.now());
      if (state.activeChatUid === uid) {
        clearMyTyping();
        cancelEditingMessage();
        state.activeChatUid = null;
        els.activeChat.classList.add("hidden");
        els.emptyChatState.classList.remove("hidden");
        els.viewApp.setAttribute("data-mobile-view", "list");
      }
      await refreshContacts();
      await updateDbStats();

      // Immediately update Firebase Cloud Sync so deleted chat never comes back
      if (state.mode === "firebase" && state.firebase && state.user) {
        uploadBackupToFirebaseCloud("delete", true).catch((err) => {
          console.warn("Firebase backup update after chat delete failed:", err);
        });
      }
      // Immediately update Google Drive backup if connected
      if (typeof getSavedDriveRefreshToken === "function" && getSavedDriveRefreshToken()) {
        uploadBackupToGoogleDrive(true, "auto").catch((err) => {
          console.warn("Drive backup update after chat delete failed:", err);
        });
      }
      showToast("Chat permanently deleted & synced.");
    }

    /* =========================================================================
       9. ACCOUNT MANAGEMENT (Update Name, Change @username, Delete Account)
       ========================================================================= */
    async function updateDisplayName(newName) {
      const cleaned = newName.trim();
      if (!cleaned || !state.user) return;

      if (state.mode === "firebase" && state.firebase) {
        const { rtdb, ref, update } = state.firebase;
        await update(ref(rtdb, `users/${state.user.uid}`), { displayName: cleaned });
      }

      state.user.displayName = cleaned;
      await db.meta.put({ key: "currentUser", value: state.user });
      await syncShellState();
      setAvatar(els.settingsAvatar, state.user);
      els.settingsDisplayName.textContent = cleaned;
      if (typeof syncProfilePhotoUI === "function") syncProfilePhotoUI();
      showToast("Display name updated.");
    }

    function syncProfilePhotoUI() {
      const preview = $("edit-photo-preview");
      const removeBtn = $("btn-remove-profile-photo");
      const subEl = $("edit-photo-sub");
      if (!state.user) return;
      if (preview) setAvatar(preview, state.user);
      const hasPhoto = Boolean(state.user.photoURL && state.user.photoURL.trim());
      if (removeBtn) removeBtn.classList.toggle("hidden", !hasPhoto);
      if (subEl) subEl.textContent = hasPhoto ? "Tap Change to update photo" : "Add a photo from your device";
    }

    function compressProfilePhotoFile(file) {
      return new Promise((resolve, reject) => {
        if (!file || !file.type || !file.type.startsWith("image/")) {
          reject(new Error("Please choose a valid image file."));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("Unsupported or corrupted image."));
          img.onload = () => {
            try {
              const size = 512;
              const canvas = document.createElement("canvas");
              canvas.width = size;
              canvas.height = size;
              const ctx = canvas.getContext("2d");
              const minSide = Math.min(img.width, img.height);
              const sx = Math.round((img.width - minSide) / 2);
              const sy = Math.round((img.height - minSide) / 2);
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = "high";
              ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

              canvas.toBlob(async (blob) => {
                if (!blob) {
                  reject(new Error("Could not prepare profile picture."));
                  return;
                }
                try {
                  if (typeof window.uploadToCloudinary === "function") {
                    const uploaded = await window.uploadToCloudinary(blob, "niribili_avatars", "avatar.webp");
                    resolve(uploaded.url);
                  } else {
                    const fallbackReader = new FileReader();
                    fallbackReader.onload = () => resolve(fallbackReader.result);
                    fallbackReader.onerror = () => reject(new Error("Upload helper unavailable."));
                    fallbackReader.readAsDataURL(blob);
                  }
                } catch (uploadErr) {
                  reject(uploadErr);
                }
              }, "image/webp", 0.9);
            } catch (err) {
              reject(err);
            }
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    function extractCloudinaryPublicIdFromUrl(url) {
      if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
        return "";
      }
      try {
        const afterUpload = url.split("/image/upload/")[1] || "";
        const cleanPath = afterUpload.split("?")[0];
        const parts = cleanPath.split("/").filter(Boolean);
        // Strip optional transformation segments and version segment (e.g. v1735280000)
        const vIdx = parts.findIndex((p) => /^v\d+$/.test(p));
        const relevant = vIdx >= 0 ? parts.slice(vIdx + 1) : parts;
        if (relevant.length === 0) return "";
        const joined = relevant.join("/");
        return joined.replace(/\.[a-z0-9]+$/i, "");
      } catch {
        return "";
      }
    }

    async function updateProfilePhoto(nextPhotoUrl, nextPublicId = "") {
      if (!state.user) return;
      const value = typeof nextPhotoUrl === "string" ? nextPhotoUrl : "";
      const newPubId = (typeof nextPublicId === "string" && nextPublicId.trim())
        ? nextPublicId.trim()
        : extractCloudinaryPublicIdFromUrl(value);
      const oldPubId = (state.user.photoPublicId && String(state.user.photoPublicId).trim())
        || extractCloudinaryPublicIdFromUrl(state.user.photoURL || "");

      if (state.mode === "firebase" && state.firebase) {
        const { rtdb, ref, update } = state.firebase;
        await update(ref(rtdb, `users/${state.user.uid}`), {
          photoURL: value,
          photoPublicId: newPubId
        });
      }

      state.user.photoURL = value;
      state.user.photoPublicId = newPubId;
      await db.meta.put({ key: "currentUser", value: state.user });
      await syncShellState();
      setAvatar(els.settingsAvatar, state.user);
      syncProfilePhotoUI();
      showToast(value ? "Profile picture updated." : "Profile picture removed.");

      // Auto-delete previous profile picture from Cloudinary so old avatars never pile up
      if (oldPubId && oldPubId !== newPubId) {
        fetch("/api/cloudinary-delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ publicIds: [oldPubId] })
        }).catch(() => {});
      }
    }

    async function changeUsername(newHandle) {
      if (!state.user) return;
      const cleaned = normalizeHandle(newHandle);
      if (!isValidHandle(cleaned)) {
        throw new Error("Use 3–20 lowercase letters, numbers, or underscores only.");
      }
      const oldHandle = normalizeHandle(state.user.username || "");
      if (cleaned === oldHandle) {
        showToast("That's already your current @username.");
        return;
      }

      if (state.mode === "firebase" && state.firebase) {
        const { rtdb, ref, get, set, update, remove } = state.firebase;
        const newHandleRef = ref(rtdb, `usernames/${cleaned}`);
        const existing = await get(newHandleRef);
        if (existing.exists() && existing.val() !== state.user.uid) {
          throw new Error(`@${cleaned} is already taken.`);
        }

        // Write per-path directly (avoids root-level multi-path PERMISSION_DENIED on strict RTDB rules)
        await set(newHandleRef, state.user.uid);
        try {
          await update(ref(rtdb, `users/${state.user.uid}`), { username: cleaned });
        } catch (userErr) {
          if (!existing.exists()) {
            remove(newHandleRef).catch(() => {});
          }
          throw userErr;
        }
        if (oldHandle && oldHandle !== cleaned) {
          remove(ref(rtdb, `usernames/${oldHandle}`)).catch(() => {});
        }
      }

      state.user.username = cleaned;
      await db.meta.put({ key: "currentUser", value: state.user });
      await syncShellState();
      if (els.meHandle) els.meHandle.textContent = "@" + cleaned;
      if (els.settingsHandleLabel) els.settingsHandleLabel.textContent = "@" + cleaned;
      if (els.deleteHandlePreview) els.deleteHandlePreview.textContent = "@" + cleaned;
      if (els.inputEditUsername) els.inputEditUsername.value = cleaned;
      showToast(`Username changed to @${cleaned}`);
    }

    async function deleteAccountPermanently() {
      if (!state.user) return;
      stopAllRealtimeListeners();

      if (state.mode === "firebase" && state.firebase) {
        const { auth, rtdb, ref, set, remove, signOut, deleteUser, reauthenticateWithPopup, GoogleAuthProvider } = state.firebase;
        const uid = state.user.uid;
        const oldHandle = state.user.username;

        // Clean up each RTDB node independently so one strict rule never blocks account deletion
        const cleanupTasks = [
          oldHandle ? remove(ref(rtdb, `usernames/${oldHandle}`)).catch(() => {}) : Promise.resolve(),
          remove(ref(rtdb, `backups/${uid}`)).catch(() => {}),
          remove(ref(rtdb, `inbox/${uid}`)).catch(() => {}),
          remove(ref(rtdb, `presence/${uid}`)).catch(() => {}),
          remove(ref(rtdb, `typing/${uid}`)).catch(() => {})
        ];
        // Try writing an anonymized tombstone with deletedAt; fall back to removing users/{uid} if rules reject
        cleanupTasks.push(
          set(ref(rtdb, `users/${uid}`), {
            deleted: true,
            deletedAt: Date.now(),
            username: "",
            displayName: "Deleted Account"
          }).catch(() => remove(ref(rtdb, `users/${uid}`)).catch(() => {}))
        );
        await Promise.allSettled(cleanupTasks);

        if (auth.currentUser) {
          try {
            await deleteUser(auth.currentUser);
          } catch (err) {
            if (err && err.code === "auth/requires-recent-login") {
              try {
                const provider = new GoogleAuthProvider();
                await reauthenticateWithPopup(auth.currentUser, provider);
                await deleteUser(auth.currentUser);
              } catch (_) {
                await signOut(auth).catch(() => {});
              }
            } else {
              await signOut(auth).catch(() => {});
            }
          }
        }
      }

      if (typeof window.clearAllMediaObjectUrls === "function") {
        window.clearAllMediaObjectUrls();
      }
      if (typeof resetE2eeMemoryCaches === "function") {
        resetE2eeMemoryCaches();
      }
      await Promise.all([
        db.messages.clear(),
        db.contacts.clear(),
        db.meta.clear(),
        db.mediaBlobs ? db.mediaBlobs.clear() : Promise.resolve()
      ]).catch(() => {});
      try {
        [
          "nb_turbo_outbox_v1",
          "niribili_admin_passcode_v1",
          "niribili_usage_totals_v1",
          "niribili_link_preview_cache_v1",
          "niribili_badges_cache_v1",
          "niribili_drive_refresh_token",
          "niribili_drive_access_token",
          "niribili_drive_token_exp",
          "niribili_drive_email"
        ].forEach((k) => { try { localStorage.removeItem(k); } catch {} });
        try { sessionStorage.removeItem("niribili_admin_passcode_v1"); } catch {}
      } catch {}
      state.mode = "guest";
      state.user = null;
      state.activeChatUid = null;
      state.contacts = [];
      state.messages = [];
      closeSettingsModal();
      await syncShellState();
      showToast("Account and local data permanently deleted.");
    }

    async function lookupUsername(handle) {
      if (!state.user || !state.user.username) {
        openAuthModal();
        return { error: "Sign in first to search @usernames." };
      }

      if (handle === state.user.username) {
        return { error: "That's your own @username." };
      }

      if (state.mode === "firebase" && state.firebase) {
        const { rtdb, ref, get } = state.firebase;
        const uidSnap = await get(ref(rtdb, `usernames/${handle}`));
        if (!uidSnap.exists()) {
          return { error: `No user found with @${handle}` };
        }
        const uid = uidSnap.val();
        const profileSnap = await get(ref(rtdb, `users/${uid}`));
        const profile = profileSnap.exists() ? profileSnap.val() : {};
        return {
          user: {
            uid,
            username: handle,
            displayName: profile.displayName || "@" + handle,
            photoURL: profile.photoURL || ""
          }
        };
      } else {
        return { error: "Sign in online to search for @usernames." };
      }
    }

    /* =========================================================================
       10. "POST OFFICE" ZERO-STORAGE PIPELINE
           Handles: text messages, delivered/seen receipts, reactions, edit, unsend
       ========================================================================= */
    async function pushControlEnvelope(receiverUid, payload) {
      if (state.mode !== "firebase" || !state.firebase || !state.user) return false;
      if (receiverUid === "__ny2027_official__") return false;
      if (String(receiverUid || "").startsWith("grp_")) {
        try {
          const grp = await db.contacts.get(receiverUid);
          if (!grp || !Array.isArray(grp.groupMembers)) return false;
          const targets = grp.groupMembers.filter((m) => m && m.uid && m.uid !== state.user.uid);
          if (targets.length === 0) return true;
          const grpPayload = { ...payload, groupId: receiverUid };
          const results = await Promise.all(targets.map((m) => pushControlEnvelope(m.uid, grpPayload)));
          return results.some(Boolean);
        } catch (err) {
          console.error("Group control envelope error:", err);
          return false;
        }
      }
      try {
        const { rtdb, ref, push } = state.firebase;
        const safeText = (payload && typeof payload.text === "string" && payload.text.trim().length > 0)
          ? payload.text
          : `[${(payload && payload.type) || "ctrl"}]`;
        const cleanObj = (v) => {
          if (Array.isArray(v)) return v.filter((x) => x !== undefined).map(cleanObj);
          if (v && typeof v === "object") {
            const out = {};
            for (const [k, val] of Object.entries(v)) {
              if (val !== undefined) out[k] = cleanObj(val);
            }
            return out;
          }
          return v;
        };
        const rawEnv = cleanObj({
          clientMsgId: makeClientId(),
          senderUid: state.user.uid,
          senderUsername: state.user.username || "",
          senderName: state.user.displayName || state.user.username || "User",
          senderPhoto: state.user.photoURL || "",
          timestamp: Date.now(),
          ...payload,
          text: safeText
        });
        await push(ref(rtdb, `inbox/${receiverUid}`), rawEnv);
        return true;
      } catch (err) {
        console.error("Control envelope error:", err);
        return false;
      }
    }

    function startInboxListener() {
      stopInboxListener();
      if (state.mode !== "firebase" || !state.firebase || !state.user) return;

      startServerTimeOffsetSync();
      publishMyE2eePublicKey();
      if (typeof window.onScheduledAuthReady === "function") {
        window.onScheduledAuthReady();
      }
      if (typeof window.hydrateChatListSeenStatuses === "function") {
        window.hydrateChatListSeenStatuses(true);
      }
      if (typeof window.startLiveBadgesListener === "function") {
        window.startLiveBadgesListener();
      }
      if (typeof resyncOutgoingPendingRequests === "function") {
        resyncOutgoingPendingRequests();
      }
      const { rtdb, ref, onChildAdded, remove } = state.firebase;
      const myInboxRef = ref(rtdb, `inbox/${state.user.uid}`);

      const _processingInboxKeys = new Set();
      let _inboxQueue = Promise.resolve();
      async function runInboxEntry(key, envelope, entryRef) {
        try {
          if (!envelope || !envelope.senderUid) {
            await remove(entryRef).catch(() => {});
            return;
          }
          let handledOk = true;
          try {
            if (envelope.type === "receipt") {
              await handleIncomingReceipt(envelope);
            } else if (envelope.type && (String(envelope.type).startsWith("call_") || String(envelope.type).startsWith("grp_call_"))) {
              if (window.NiribiliCall && typeof window.NiribiliCall.handleSignal === "function") {
                await window.NiribiliCall.handleSignal(envelope);
              }
            } else if (envelope.type === "reaction") {
              await handleIncomingReaction(envelope);
            } else if (envelope.type === "edit") {
              await handleIncomingEdit(envelope);
            } else if (envelope.type === "unsend") {
              await handleIncomingUnsend(envelope);
            } else if (envelope.type === "pin") {
              await handleIncomingPin(envelope);
            } else if (envelope.type === "chat_theme") {
              await handleIncomingChatTheme(envelope);
            } else if (envelope.type === "chat_nickname") {
              await handleIncomingChatNickname(envelope);
            } else if (envelope.type === "msg_request") {
              await handleIncomingMsgRequest(envelope);
            } else if (envelope.type === "msg_request_accept") {
              await handleIncomingMsgRequestAccept(envelope);
            } else if (envelope.type === "msg_request_decline") {
              await handleIncomingMsgRequestDecline(envelope);
            } else if (envelope.type === "msg_request_cancel") {
              await handleIncomingMsgRequestCancel(envelope);
            } else if (envelope.type === "sched_msg") {
              if (typeof window.handleIncomingScheduledEnvelope === "function") {
                await window.handleIncomingScheduledEnvelope(envelope);
              }
            } else if (envelope.type === "sched_cancel") {
              if (typeof window.handleIncomingScheduledCancel === "function") {
                await window.handleIncomingScheduledCancel(envelope);
              }
            } else if (envelope.type === "sched_release") {
              if (typeof window.handleIncomingScheduledRelease === "function") {
                await window.handleIncomingScheduledRelease(envelope);
              }
            } else if (envelope.type && String(envelope.type).startsWith("group_")) {
              if (window.NiribiliGroups && typeof window.NiribiliGroups.handleEnvelope === "function") {
                await window.NiribiliGroups.handleEnvelope(envelope);
              }
            } else if (envelope.type === "voice_chunk") {
              if (typeof window.handleIncomingVoiceChunk === "function") {
                await window.handleIncomingVoiceChunk(envelope);
              }
            } else if (envelope.type === "ny_firework_tap") {
              if (typeof window.handleIncomingNyFireworkTap === "function") {
                window.handleIncomingNyFireworkTap(envelope);
              }
            } else if (envelope.type === "sticker" || envelope.mediaType === "sticker" || envelope.stickerData || envelope.type === "voice" || envelope.mediaType === "voice" || envelope.voiceData || envelope.type === "image" || envelope.mediaType === "image" || envelope.imageUrl || (envelope.text && !envelope.type)) {
              await ingestIncomingEnvelope(envelope);
            }
          } catch (inboxErr) {
            handledOk = false;
            console.error("Inbox envelope handling error (kept in cloud to retry):", inboxErr);
          } finally {
            if (handledOk) {
              await remove(entryRef).catch(() => {});
              if (!envelope.type || envelope.type === "image" || envelope.type === "sticker") {
                flashPostOfficeBadge("Delivered & deleted from cloud");
              }
            }
          }
        } finally {
          if (key) _processingInboxKeys.delete(key);
        }
      }

      async function processInboxEntry(key, envelope, entryRef) {
        if (key && _processingInboxKeys.has(key)) return;
        if (key) _processingInboxKeys.add(key);
        const envType = envelope && envelope.type ? String(envelope.type) : "";
        const isRealtimeBypass = envType.startsWith("call_") || envType.startsWith("grp_call_") || envType === "ny_firework_tap";
        if (isRealtimeBypass) {
          return runInboxEntry(key, envelope, entryRef);
        }
        const task = _inboxQueue.then(() => runInboxEntry(key, envelope, entryRef));
        _inboxQueue = task.catch(() => {});
        return task;
      }

      window.processInboxEntry = processInboxEntry;

      window.pollInboxNow = async function pollInboxNow() {
        if (state.mode !== "firebase" || !state.firebase || !state.user) return;
        try {
          const { rtdb: _rtdb, ref: _ref, get: _get } = state.firebase;
          const snap = await _get(_ref(_rtdb, `inbox/${state.user.uid}`));
          if (!snap.exists()) return;
          const val = snap.val();
          if (!val || typeof val !== "object") return;
          for (const [k, env] of Object.entries(val)) {
            await processInboxEntry(k, env, _ref(_rtdb, `inbox/${state.user.uid}/${k}`));
          }
        } catch (err) {
          console.warn("pollInboxNow error:", err);
        }
      };

      const unsub = onChildAdded(myInboxRef, async (snapshot) => {
        await processInboxEntry(snapshot.key, snapshot.val(), snapshot.ref);
      });
      // Also run an immediate direct read so any queued requests/messages arrive even if onChildAdded lags
      window.pollInboxNow();

      state.inboxUnsubscribe = unsub;
    }

    function stopInboxListener() {
      window.processInboxEntry = null;
      if (typeof state.inboxUnsubscribe === "function") {
        state.inboxUnsubscribe();
        state.inboxUnsubscribe = null;
      }
    }

    function stopAllRealtimeListeners() {
      clearMyTyping();
      stopInboxListener();
      stopTypingListener();
      stopMyPresence();
      clearAllPeerPresenceListeners();
      if (typeof stopCloudBackupListener === "function") stopCloudBackupListener();
      if (typeof window.stopP2PDropListeners === "function") window.stopP2PDropListeners();
    }

    let firebaseServerTimeOffset = 0;
    let serverOffsetUnsub = null;
    function startServerTimeOffsetSync() {
      if (state.mode !== "firebase" || !state.firebase || serverOffsetUnsub) return;
      try {
        const { rtdb, ref, onValue } = state.firebase;
        serverOffsetUnsub = onValue(ref(rtdb, ".info/serverTimeOffset"), (snap) => {
          const val = Number(snap.val());
          if (Number.isFinite(val)) firebaseServerTimeOffset = val;
        });
      } catch {}
    }
    function getAccurateNow() {
      return Date.now() + (Number.isFinite(firebaseServerTimeOffset) ? firebaseServerTimeOffset : 0);
    }
    function getMonotonicChatTimestamp(chatUid) {
      const now = getAccurateNow();
      let lastTs = 0;
      if (state.activeChatUid === chatUid && Array.isArray(state.messages) && state.messages.length > 0) {
        for (let i = state.messages.length - 1; i >= Math.max(0, state.messages.length - 5); i--) {
          const m = state.messages[i];
          if (m && Number(m.timestamp) > lastTs) lastTs = Number(m.timestamp);
        }
      }
      const c = Array.isArray(state.contacts) ? state.contacts.find((x) => x && x.uid === chatUid) : null;
      if (c && Number(c.lastMessageAt) > lastTs) lastTs = Number(c.lastMessageAt);
      return Math.max(now, lastTs + 1);
    }

  return {
    initFirebaseIfReady,
    handleGoogleSignIn,
    purgeDemoDataFromLocalDB,
    resolveFirebaseProfile,
    claimUsername,
    isActiveStatusEnabled,
    syncActiveStatusUI,
    startMyPresence,
    stopMyPresence,
    startTypingListener,
    syncPeerPresenceListeners,
    getGroupActivitySummary,
    signalMyTyping,
    clearMyTyping,
    signalMyRecording,
    clearMyRecording,
    markPeerLiveActivity,
    isPeerEffectivelyOnline,
    updateActivePeerStatus,
    togglePinChat,
    toggleMuteChat,
    toggleArchiveChat,
    getDeletedChatsMap,
    clearDeletedChatTombstone,
    deleteSingleChat,
    updateDisplayName,
    syncProfilePhotoUI,
    compressProfilePhotoFile,
    updateProfilePhoto,
    changeUsername,
    deleteAccountPermanently,
    lookupUsername,
    pushControlEnvelope,
    startInboxListener,
    stopAllRealtimeListeners,
    getAccurateNow,
    getMonotonicChatTimestamp
  };
}
