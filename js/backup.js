// Niribili Encrypted Google Drive (drive.appdata) + Firebase Cloud + Local Phone Backup
export function initNiribiliBackup(deps) {
  const {
    $,
    E2EE_META_KEY,
    SAVED_CHAT_UID,
    STATUS_RANK,
    db,
    els,
    formatBytesCompact,
    getActiveTimeFormat,
    getDeletedChatsMap,
    getSettingsPref,
    loadMessages,
    refreshContacts,
    renderPerChatNotifList,
    setSettingsPref,
    showToast,
    state,
    updateDbStats
  } = deps;

    // =========================================================================
    // PHASE 5: ROCK-SOLID ENCRYPTED GOOGLE DRIVE (drive.appdata) + PHONE BACKUP
    // =========================================================================
    const DRIVE_BACKUP_FILENAME = "niribili-cloud-backup.json";
    const DRIVE_LEGACY_PREFIX = "niribili-backup-";
    let driveAccessToken = null;
    let driveTokenExpiresAt = 0;

    function setDriveStatus(msg, tone = "") {
      const el = $("drive-status-msg");
      if (!el) return;
      if (!msg) {
        el.classList.add("hidden");
        el.textContent = "";
        el.className = "backup-status-msg hidden";
        return;
      }
      el.textContent = msg;
      el.className = "backup-status-msg" + (tone ? " " + tone : "");
    }

    function uint8ToBase64(bytes) {
      let bin = "";
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(bin);
    }

    function base64ToUint8(b64) {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    function normalizeBackupEmail(email) {
      return (email || "").toLowerCase().trim();
    }

    function getBackupSecretSeed(emailOverride) {
      const em = normalizeBackupEmail(
        emailOverride ||
        getSettingsPref("niribili_drive_email", "") ||
        (state.user && state.user.email) ||
        (state.user && state.user.uid) ||
        "niribili-local"
      );
      return `niribili-e2ee-v3::${em}`;
    }

    function getBackupV4SecretSeed(emailOverride) {
      const uid = (state.user && state.user.uid) ? String(state.user.uid) : "";
      const em = normalizeBackupEmail(
        emailOverride ||
        (state.user && state.user.email) ||
        getSettingsPref("niribili_drive_email", "") ||
        ""
      );
      return `niribili-e2ee-v4::${uid}::${em}`;
    }

    async function deriveAesKey(secret, salt, iterations = 100000) {
      const enc = new TextEncoder();
      const keyMat = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
        keyMat,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
      );
    }

    async function buildEncryptedBackupEnvelope(ownerEmail, options = {}) {
      let [contacts, messages, meta] = await Promise.all([
        db.contacts.toArray(),
        db.messages.toArray(),
        db.meta.toArray()
      ]);

      // Security: NEVER export E2EE private keys or temporary voice chunk buffers into cloud/file backups
      meta = meta.filter((item) => {
        if (!item || !item.key) return false;
        const k = String(item.key);
        if (k === E2EE_META_KEY || k.startsWith("niribili_e2ee_keypair_") || k.startsWith("voice_chunks_v1_")) {
          return false;
        }
        return true;
      });

      // Never include legacy demo contacts/messages in backups
      contacts = contacts.filter((c) => !(c.uid && (String(c.uid).startsWith("demo_") || String(c.uid).startsWith("grp_demo_"))));
      messages = messages.filter((m) => !(m.chatUid && (String(m.chatUid).startsWith("demo_") || String(m.chatUid).startsWith("grp_demo_"))));

      // Gradual per-message 24h Firebase pruning: ONLY remove an individual message older than 24h
      // if we have verified it is ALREADY safely backed up in Google Drive!
      const maxAgeMs = Number(options.maxAgeMs) || 0;
      const verifiedDriveTs = Number(options.verifiedDriveBackupTs) || 0;
      if (maxAgeMs > 0) {
        const cutoff = Date.now() - maxAgeMs;
        messages = messages.filter((m) => {
          const ts = Number(m && m.timestamp) || 0;
          if (ts >= cutoff) return true; // Under 24h -> keep in Firebase for fast sync
          if (verifiedDriveTs > 0 && ts <= verifiedDriveTs) return false; // Older than 24h AND verified in Drive -> gradually prune!
          return true; // Not yet backed up in Drive -> keep safe in Firebase until Drive confirms!
        });
      }
      if (options.excludeMedia) {
        messages = messages.map((m) => {
          if (!m || (!m.mediaData && !m.audioData && !m.imageData)) return m;
          const { mediaData, audioData, imageData, ...textOnly } = m;
          return textOnly;
        });
      }

      messages = messages.map((m) => (m && m.status === "sending" ? { ...m, status: "sent" } : m));
      const normEmail = normalizeBackupEmail(ownerEmail);
      const rawObj = { app: "Niribili", version: 4, scope: maxAgeMs > 0 ? "24h" : "full", exportedAt: new Date().toISOString(), contacts, messages, meta };

      if (window.crypto && window.crypto.subtle) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const v4Iterations = 210000;
        const key = await deriveAesKey(getBackupV4SecretSeed(normEmail), salt, v4Iterations);
        const plainBytes = new TextEncoder().encode(JSON.stringify(rawObj));
        const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes);
        return {
          app: "Niribili",
          version: 4,
          encrypted: true,
          alg: "AES-256-GCM",
          kdf: "PBKDF2-SHA256",
          iterations: v4Iterations,
          // Never embed ownerEmail/secret seed in plaintext inside the backup envelope
          salt: uint8ToBase64(salt),
          iv: uint8ToBase64(iv),
          ciphertext: uint8ToBase64(new Uint8Array(cipherBuf)),
          stats: { chats: contacts.length, messages: messages.length },
          exportedAt: rawObj.exportedAt
        };
      }
      return rawObj;
    }

    async function parseAndDecryptBackup(parsed, emailOverride) {
      if (!parsed || parsed.app !== "Niribili") {
        throw new Error("Not a valid Niribili backup file.");
      }
      if (!parsed.encrypted) {
        if (!Array.isArray(parsed.contacts) || !Array.isArray(parsed.messages)) {
          throw new Error("Corrupted backup structure.");
        }
        return parsed;
      }
      if (!window.crypto || !window.crypto.subtle) {
        throw new Error("Browser Web Crypto API is required to decrypt.");
      }
      const salt = base64ToUint8(parsed.salt);
      const iv = base64ToUint8(parsed.iv);
      const cipher = base64ToUint8(parsed.ciphertext);

      const candidates = [];
      const v4Iter = Number(parsed.iterations) || 210000;
      const uid = (state.user && state.user.uid) ? String(state.user.uid) : "";
      const userEmails = [
        emailOverride ? normalizeBackupEmail(emailOverride) : "",
        state.user && state.user.email ? normalizeBackupEmail(state.user.email) : "",
        getSettingsPref("niribili_drive_email", "") ? normalizeBackupEmail(getSettingsPref("niribili_drive_email", "")) : "",
        ""
      ];
      // Try v4 account-bound seeds first (never trusts any plaintext seed from the file)
      if (Number(parsed.version) >= 4) {
        for (const em of [...new Set(userEmails)]) {
          candidates.push({ seed: `niribili-e2ee-v4::${uid}::${em}`, iterations: v4Iter });
        }
      }
      // Backward-compatible legacy v3 restore using authenticated account identity (never untrusted ownerEmail for another account)
      const legacySeeds = [
        getBackupSecretSeed(emailOverride),
        getBackupSecretSeed(""),
        state.user && state.user.email ? `niribili-e2ee-v3::${normalizeBackupEmail(state.user.email)}` : "",
        state.user && state.user.uid ? `niribili-e2ee-v3::${normalizeBackupEmail(state.user.uid)}` : "",
        "niribili-e2ee-v3::niribili-local"
      ].filter(Boolean);
      for (const seed of [...new Set(legacySeeds)]) {
        candidates.push({ seed, iterations: 100000 });
      }

      for (const c of candidates) {
        try {
          const key = await deriveAesKey(c.seed, salt, c.iterations);
          const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
          return JSON.parse(new TextDecoder().decode(plainBuf));
        } catch (_) {}
      }
      throw new Error("Could not decrypt backup. Sign in with the same account / Backup Gmail used to create it.");
    }

    async function mergeRestoredBackupData(data) {
      let contacts = Array.isArray(data.contacts) ? data.contacts : [];
      let messages = Array.isArray(data.messages) ? data.messages : [];
      contacts = contacts.filter((c) => !(c.uid && (String(c.uid).startsWith("demo_") || String(c.uid).startsWith("grp_demo_"))));
      messages = messages.filter((m) => !(m.chatUid && (String(m.chatUid).startsWith("demo_") || String(m.chatUid).startsWith("grp_demo_"))));

      // Merge deletedChats tombstones from local + remote backup so deleted chats NEVER resurrect
      const localDelMap = await getDeletedChatsMap();
      const remoteMeta = Array.isArray(data.meta) ? data.meta : [];
      const remoteDelEntry = remoteMeta.find((item) => item && item.key === "deletedChats");
      const remoteDelMap = (remoteDelEntry && remoteDelEntry.value && typeof remoteDelEntry.value === "object")
        ? remoteDelEntry.value
        : {};
      const mergedDelMap = { ...localDelMap };
      for (const [dUid, dTs] of Object.entries(remoteDelMap)) {
        mergedDelMap[dUid] = Math.max(Number(mergedDelMap[dUid]) || 0, Number(dTs) || 0);
      }
      if (Object.keys(mergedDelMap).length > 0) {
        await db.meta.put({ key: "deletedChats", value: mergedDelMap });
      }

      // Remove any local chats that were deleted on another device
      for (const [dUid, dTs] of Object.entries(mergedDelMap)) {
        if (!dTs || dUid === SAVED_CHAT_UID) continue;
        const localC = await db.contacts.get(dUid);
        if (localC && (Number(localC.lastMessageAt) || 0) <= dTs) {
          await db.messages.where("chatUid").equals(dUid).delete();
          await db.contacts.delete(dUid);
          if (state.activeChatUid === dUid) {
            state.activeChatUid = null;
            els.activeChat.classList.add("hidden");
            els.emptyChatState.classList.remove("hidden");
            els.viewApp.setAttribute("data-mobile-view", "list");
          }
        }
      }

      // Filter out deleted chats and messages older than their deletion timestamp
      contacts = contacts.filter((c) => {
        const dTs = Number(mergedDelMap[c.uid]) || 0;
        if (!dTs) return true;
        return (Number(c.lastMessageAt) || 0) > dTs;
      });
      messages = messages.filter((m) => {
        const dTs = Number(mergedDelMap[m.chatUid]) || 0;
        if (!dTs) return true;
        return (Number(m.timestamp) || 0) > dTs;
      });

      if (contacts.length) {
        for (const remoteC of contacts) {
          if (!remoteC || !remoteC.uid) continue;
          const localC = await db.contacts.get(remoteC.uid);
          if (!localC) {
            await db.contacts.put(remoteC);
            continue;
          }
          const localTs = Number(localC.lastMessageAt) || 0;
          const remoteTs = Number(remoteC.lastMessageAt) || 0;
          const localUnread = Number(localC.unreadCount) || 0;
          const remoteUnread = Number(remoteC.unreadCount) || 0;

          // Preserve local unreadCount when local has newer messages than the cloud snapshot;
          // only take Math.min when both snapshots are at the exact same latest message timestamp.
          const mergedUnread = (remoteTs > localTs)
            ? remoteUnread
            : (localTs > remoteTs ? localUnread : Math.min(localUnread, remoteUnread));

          const isViewedNow = state.activeChatUid === remoteC.uid
            && !document.hidden
            && (!els.activeChat || !els.activeChat.classList.contains("hidden"))
            && !(window.innerWidth <= 768 && els.viewApp && els.viewApp.getAttribute("data-mobile-view") !== "chat");

          const reqRank = (st) => st === "accepted" ? 3 : (st === "incoming_pending" ? 2 : (st === "outgoing_pending" ? 1 : 0));
          const mergedReqStatus = reqRank(remoteC.requestStatus || "accepted") > reqRank(localC.requestStatus || "accepted")
            ? (remoteC.requestStatus || "accepted")
            : (localC.requestStatus || remoteC.requestStatus || "accepted");
          await db.contacts.put({
            ...remoteC,
            ...localC,
            requestStatus: mergedReqStatus,
            username: remoteC.username || localC.username,
            displayName: remoteC.displayName || localC.displayName,
            photoURL: remoteC.photoURL !== undefined ? remoteC.photoURL : localC.photoURL,
            lastMessage: remoteTs > localTs ? remoteC.lastMessage : localC.lastMessage,
            lastMessageAt: Math.max(localTs, remoteTs),
            unreadCount: isViewedNow ? 0 : mergedUnread
          });
        }
      }
      let addedMsgs = 0;
      for (const m of messages) {
        if (!m.clientMsgId) continue;
        const existing = await db.messages.where("clientMsgId").equals(m.clientMsgId).first();
        if (!existing) {
          const { id, ...cleanMsg } = m;
          // Never restore a remote message stuck in "sending" — treat synced cloud messages as at least "sent"
          if (cleanMsg.status === "sending") cleanMsg.status = "sent";
          await db.messages.add(cleanMsg);
          addedMsgs++;
        } else {
          const curRank = STATUS_RANK[existing.status] ?? 0;
          const incStatus = m.status === "sending" ? "sent" : (m.status || existing.status);
          const incRank = STATUS_RANK[incStatus] ?? 0;
          const patch = {};
          if (incRank > curRank) patch.status = incStatus;
          if (m.edited && !existing.edited && typeof m.text === "string") {
            patch.text = m.text;
            patch.edited = true;
          }
          if (m.unsent && !existing.unsent) {
            patch.unsent = true;
            patch.text = "";
            patch.reactions = {};
            patch.edited = false;
          }
          if (Object.keys(patch).length) {
            await db.messages.where("clientMsgId").equals(m.clientMsgId).modify(patch);
          }
        }
      }
      await refreshContacts();
      if (state.activeChatUid) {
        await loadMessages(state.activeChatUid);
      }
      await updateDbStats();
      renderPerChatNotifList();
      return { chats: contacts.length, messages: addedMsgs || messages.length };
    }

    // Restore cached Google Drive token from localStorage (survives reloads & reopened tabs within Google's 55m window)
    try {
      const cachedTok = localStorage.getItem("niribili_drive_tok") || sessionStorage.getItem("niribili_drive_tok");
      const cachedExp = Number(localStorage.getItem("niribili_drive_exp") || sessionStorage.getItem("niribili_drive_exp") || "0");
      if (cachedTok && cachedExp > Date.now() + 30000) {
        driveAccessToken = cachedTok;
        driveTokenExpiresAt = cachedExp;
      }
    } catch (_) {}

    const CLOUD_DEVICE_ID = "dev_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
    let cloudBackupInFlight = false;
    let cloudBackupQueued = false;
    let lastAutoCloudSyncUid = null;
    let cloudMetaUnsub = null;
    let lastAppliedCloudTs = 0;

    function isCloudAutoSyncEnabled() {
      return getSettingsPref("niribili_cloud_auto_sync", "1") === "1";
    }

    function setCloudStatus(text, tone = "") {
      const el = $("cloud-status-msg");
      if (!el) return;
      if (!text) {
        el.classList.add("hidden");
        el.textContent = "";
        return;
      }
      el.textContent = text;
      el.classList.remove("hidden", "ok", "err");
      if (tone === "ok" || tone === "err") el.classList.add(tone);
    }

    function syncBackupSettingsUI() {
      // 1. Niribili Cloud Sync (Firebase) UI
      const cloudTs = Number(getSettingsPref("niribili_last_cloud_backup", "0"));
      const cloudSize = Number(getSettingsPref("niribili_last_cloud_size", "0"));
      const cloudChats = Number(getSettingsPref("niribili_last_cloud_chats", "0"));
      const cloudMsgs = Number(getSettingsPref("niribili_last_cloud_msgs", "0"));
      const cloudLastEl = $("cloud-last-backup-label");
      const cloudSizeEl = $("cloud-backup-size-label");
      const cloudCountsEl = $("cloud-backup-counts-label");
      const cloudToggleEl = $("toggle-cloud-auto-sync");

      if (cloudToggleEl) cloudToggleEl.checked = isCloudAutoSyncEnabled();
      if (cloudLastEl) {
        cloudLastEl.textContent = cloudTs
          ? `Last backup: ${new Date(cloudTs).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" })}`
          : "Last backup: Never";
      }
      if (cloudSizeEl) {
        cloudSizeEl.textContent = cloudSize > 0 ? formatBytesCompact(cloudSize) : "";
      }
      if (cloudCountsEl) {
        cloudCountsEl.textContent = cloudTs
          ? `${cloudChats} chats · ${cloudMsgs} messages (last 24h) synced`
          : "No cloud snapshot yet";
      }

      // 2. Optional Google Drive Backup UI
      const email = getSettingsPref("niribili_drive_email", "");
      const lastTs = Number(getSettingsPref("niribili_last_drive_backup", "0"));
      const lastSize = Number(getSettingsPref("niribili_last_drive_size", "0"));

      const emailEl = $("drive-backup-email");
      const connectBtn = $("btn-connect-drive");
      const lastEl = $("drive-last-backup-label");
      const sizeEl = $("drive-backup-size-label");
      if (emailEl) emailEl.textContent = email || "Not connected";
      if (connectBtn) connectBtn.textContent = email ? "Change Gmail" : "Add Gmail";
      if (lastEl) {
        lastEl.textContent = lastTs
          ? `Last backup: ${new Date(lastTs).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" })}`
          : "Last backup: Never";
      }
      if (sizeEl) {
        sizeEl.textContent = lastSize > 0 ? formatBytesCompact(lastSize) : "";
      }
      renderDriveBackupHistory();
      if (typeof syncDriveStickersBackupUI === "function") syncDriveStickersBackupUI();
    }

    function getSavedDriveHistory() {
      try {
        const raw = localStorage.getItem("niribili_drive_history");
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_) {
        return [];
      }
    }

    function saveDriveHistory(items) {
      try {
        const trimmed = (Array.isArray(items) ? items : []).slice(0, 6);
        localStorage.setItem("niribili_drive_history", JSON.stringify(trimmed));
      } catch (_) {}
      renderDriveBackupHistory();
    }

    function renderDriveBackupHistory() {
      const wrap = $("drive-backup-history");
      if (!wrap) return;
      const items = getSavedDriveHistory();
      if (!items.length) {
        wrap.classList.add("hidden");
        wrap.innerHTML = "";
        return;
      }
      wrap.classList.remove("hidden");
      const rows = items.slice(0, 6).map((item, idx) => {
        const dt = item.ts
          ? new Date(item.ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" })
          : "Unknown date";
        const sz = item.size ? formatBytesCompact(Number(item.size)) : "";
        const tag = idx === 0 ? `<span class="drive-history-tag">Latest</span>` : (item.type === "auto" ? `<span class="drive-history-tag">Auto</span>` : "");
        return `<div class="drive-history-row"><span>${dt}${tag}</span><span>${sz}</span></div>`;
      }).join("");
      wrap.innerHTML = `<div class="drive-history-title">Backup History (Last ${Math.min(items.length, 6)} of 6)</div>${rows}`;
    }

    async function uploadBackupToFirebaseCloud(mode = "manual", silent = false) {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) {
        throw new Error("Sign in with your Niribili account to use Cloud Sync.");
      }
      if (cloudBackupInFlight) {
        cloudBackupQueued = true;
        return;
      }
      cloudBackupInFlight = true;
      try {
        const ownerKey = state.user.email || state.user.uid;
        const verifiedDriveBackupTs = Number(getSettingsPref("niribili_last_drive_backup", "0"));
        const envelope = await buildEncryptedBackupEnvelope(ownerKey, {
          maxAgeMs: 24 * 60 * 60 * 1000,
          verifiedDriveBackupTs,
          excludeMedia: true
        });
        const jsonBody = JSON.stringify(envelope);
        const sizeBytes = new Blob([jsonBody]).size;
        if (sizeBytes > 4.5 * 1024 * 1024) {
          throw new Error("Backup exceeds 4.5 MB text cloud limit. Use Phone or Drive backup.");
        }
        const nowTs = Date.now();
        const chatCount = envelope.stats ? envelope.stats.chats : 0;
        const msgCount = envelope.stats ? envelope.stats.messages : 0;
        const { rtdb, ref, set } = state.firebase;

        await set(ref(rtdb, `backups/${state.user.uid}`), {
          meta: {
            uid: state.user.uid,
            username: state.user.username || "",
            displayName: state.user.displayName || "",
            deviceId: CLOUD_DEVICE_ID,
            lastBackupAt: nowTs,
            sizeBytes,
            chatCount,
            msgCount,
            mode
          },
          snapshot: envelope
        });

        lastAppliedCloudTs = Math.max(lastAppliedCloudTs, nowTs);
        setSettingsPref("niribili_last_cloud_backup", nowTs);
        setSettingsPref("niribili_last_cloud_size", sizeBytes);
        setSettingsPref("niribili_last_cloud_chats", chatCount);
        setSettingsPref("niribili_last_cloud_msgs", msgCount);
        syncBackupSettingsUI();

        const dt = new Date(nowTs).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" });
        const summary = `Backed up ${dt} · ${chatCount} chats · ${msgCount} msgs (${formatBytesCompact(sizeBytes)})`;
        setCloudStatus(summary, "ok");
        if (!silent) showToast(`Cloud backup saved (${formatBytesCompact(sizeBytes)})`);
      } catch (err) {
        const isPerm = err && (String(err.code || "").includes("PERMISSION_DENIED") || String(err.message || "").toLowerCase().includes("permission_denied"));
        const msg = isPerm
          ? "Firebase rule needed: allow auth.uid read/write on /backups/$uid."
          : (err && err.message) || "Cloud backup failed.";
        if (!silent) {
          setCloudStatus(msg, "err");
          showToast(msg);
        } else {
          console.warn("Auto cloud backup skipped:", msg);
        }
        if (!silent) throw new Error(msg);
      } finally {
        cloudBackupInFlight = false;
        if (cloudBackupQueued) {
          cloudBackupQueued = false;
          uploadBackupToFirebaseCloud("auto", true).catch(() => {});
        }
      }
    }

    async function restoreBackupFromFirebaseCloud(silent = false) {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) {
        throw new Error("Sign in with your Niribili account to restore from Cloud.");
      }
      const { rtdb, ref, get } = state.firebase;
      const snap = await get(ref(rtdb, `backups/${state.user.uid}`));
      if (!snap.exists()) {
        const msg = "No cloud backup found yet. Tap Manual Backup first.";
        if (!silent) {
          setCloudStatus(msg, "err");
          showToast(msg);
        }
        return false;
      }
      const val = snap.val();
      if (!val || !val.snapshot) {
        throw new Error("Cloud backup snapshot is empty.");
      }
      const ownerKey = state.user.email || state.user.uid;
      const decrypted = await parseAndDecryptBackup(val.snapshot, ownerKey);
      const result = await mergeRestoredBackupData(decrypted);
      const meta = val.meta || {};
      const savedTs = Number(meta.lastBackupAt) || Date.now();
      const sizeBytes = Number(meta.sizeBytes) || 0;
      lastAppliedCloudTs = Math.max(lastAppliedCloudTs, savedTs);

      setSettingsPref("niribili_last_cloud_backup", savedTs);
      if (sizeBytes) setSettingsPref("niribili_last_cloud_size", sizeBytes);
      setSettingsPref("niribili_last_cloud_chats", Number(meta.chatCount) || result.chats);
      setSettingsPref("niribili_last_cloud_msgs", Number(meta.msgCount) || result.messages);
      syncBackupSettingsUI();

      const msg = `Synced ${result.chats} chats · ${result.messages} messages`;
      setCloudStatus(msg, "ok");
      if (silent) {
        if (typeof window.setHeaderSyncVisual === "function") window.setHeaderSyncVisual("done");
      } else {
        showToast(msg);
      }
      return true;
    }

    function scheduleCloudAutoBackup(mode = "auto") {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) return;
      if (!isCloudAutoSyncEnabled()) return;
      uploadBackupToFirebaseCloud(mode, true).catch(() => {});
    }

    async function autoSyncCloudBackupOnLogin() {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) return;
      if (lastAutoCloudSyncUid === state.user.uid) return;
      lastAutoCloudSyncUid = state.user.uid;
      try {
        const { rtdb, ref, get } = state.firebase;
        const metaSnap = await get(ref(rtdb, `backups/${state.user.uid}/meta`));
        const localMsgCount = await db.messages.count();
        const localLastTs = Number(getSettingsPref("niribili_last_cloud_backup", "0"));

        if (metaSnap.exists()) {
          const meta = metaSnap.val() || {};
          const cloudTs = Number(meta.lastBackupAt) || 0;
          if (cloudTs) setSettingsPref("niribili_last_cloud_backup", cloudTs);
          if (meta.sizeBytes) setSettingsPref("niribili_last_cloud_size", Number(meta.sizeBytes));
          if (meta.chatCount != null) setSettingsPref("niribili_last_cloud_chats", Number(meta.chatCount));
          if (meta.msgCount != null) setSettingsPref("niribili_last_cloud_msgs", Number(meta.msgCount));
          syncBackupSettingsUI();

          if (isCloudAutoSyncEnabled() && cloudTs > 0 && (localMsgCount === 0 || cloudTs > localLastTs + 2000)) {
            await restoreBackupFromFirebaseCloud(true);
          }
          if (cloudTs > 0) {
            lastAppliedCloudTs = Math.max(lastAppliedCloudTs, cloudTs);
          }
        } else if (isCloudAutoSyncEnabled() && localMsgCount > 0) {
          scheduleCloudAutoBackup("auto");
        }
      } catch (err) {
        console.warn("Cloud meta check skipped:", err && err.message ? err.message : err);
      }
      startCloudBackupListener();
    }

    function stopCloudBackupListener() {
      if (typeof cloudMetaUnsub === "function") {
        try { cloudMetaUnsub(); } catch (_) {}
      }
      cloudMetaUnsub = null;
      lastAutoCloudSyncUid = null;
    }

    function startCloudBackupListener() {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !state.user.uid) return;
      if (typeof cloudMetaUnsub === "function") return;
      const { rtdb, ref, onValue } = state.firebase;
      const metaRef = ref(rtdb, `backups/${state.user.uid}/meta`);
      cloudMetaUnsub = onValue(metaRef, async (snap) => {
        if (!snap.exists()) return;
        const meta = snap.val() || {};
        const cloudTs = Number(meta.lastBackupAt) || 0;
        if (cloudTs) setSettingsPref("niribili_last_cloud_backup", cloudTs);
        if (meta.sizeBytes) setSettingsPref("niribili_last_cloud_size", Number(meta.sizeBytes));
        if (meta.chatCount != null) setSettingsPref("niribili_last_cloud_chats", Number(meta.chatCount));
        if (meta.msgCount != null) setSettingsPref("niribili_last_cloud_msgs", Number(meta.msgCount));
        syncBackupSettingsUI();

        // Ignore our own upload echo or already-applied timestamp
        if (!isCloudAutoSyncEnabled()) return;
        if (!cloudTs || cloudTs <= lastAppliedCloudTs) return;
        if (meta.deviceId && meta.deviceId === CLOUD_DEVICE_ID) {
          lastAppliedCloudTs = cloudTs;
          return;
        }
        lastAppliedCloudTs = cloudTs;
        try {
          if (typeof window.setHeaderSyncVisual === "function") window.setHeaderSyncVisual("syncing");
          await restoreBackupFromFirebaseCloud(true);
        } catch (err) {
          if (typeof window.setHeaderSyncVisual === "function") window.setHeaderSyncVisual("idle");
          console.warn("Live cross-browser sync error:", err);
        }
      });
    }

    function saveDriveTokens({ accessToken, refreshToken, expiresIn, email }) {
      const expMs = Date.now() + Math.max(60, (Number(expiresIn) || 3500) - 120) * 1000;
      driveAccessToken = accessToken;
      driveTokenExpiresAt = expMs;
      try {
        localStorage.setItem("niribili_drive_tok", accessToken);
        localStorage.setItem("niribili_drive_exp", String(expMs));
        sessionStorage.setItem("niribili_drive_tok", accessToken);
        sessionStorage.setItem("niribili_drive_exp", String(expMs));
        if (refreshToken) {
          localStorage.setItem("niribili_drive_refresh_tok", refreshToken);
        }
      } catch (_) {}
      const normEmail = normalizeBackupEmail(email || "");
      if (normEmail) setSettingsPref("niribili_drive_email", normEmail);
      setSettingsPref("niribili_drive_connected", "1");
      syncBackupSettingsUI();
      return { token: accessToken, email: normEmail || getSettingsPref("niribili_drive_email", "") };
    }

    function getSavedDriveRefreshToken() {
      try {
        return localStorage.getItem("niribili_drive_refresh_tok") || "";
      } catch (_) {
        return "";
      }
    }

    async function silentRefreshDriveToken() {
      const refreshToken = getSavedDriveRefreshToken();
      if (!refreshToken) return null;
      const resp = await fetch("/api/drive-refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.accessToken) {
        if (resp.status === 401) {
          try { localStorage.removeItem("niribili_drive_refresh_tok"); } catch (_) {}
        }
        throw new Error((data && data.error) || "Could not silently refresh Google Drive token.");
      }
      return saveDriveTokens({
        accessToken: data.accessToken,
        expiresIn: data.expiresIn || 3500,
        email: getSettingsPref("niribili_drive_email", "")
      });
    }

    function openVercelDriveOAuthPopup() {
      return new Promise((resolve, reject) => {
        const w = 460;
        const h = 620;
        const left = Math.max(0, Math.round((window.screen.width - w) / 2));
        const top = Math.max(0, Math.round((window.screen.height - h) / 2));
        const popup = window.open(
          "/api/drive-auth",
          "niribili_drive_oauth",
          `width=${w},height=${h},left=${left},top=${top},popup=yes`
        );

        // Mobile fallback: if popup is blocked, navigate in the same tab and return via hash
        if (!popup) {
          window.location.href = "/api/drive-auth";
          return;
        }

        let settled = false;
        const cleanup = () => {
          window.removeEventListener("message", onMsg);
          clearInterval(pollTimer);
        };

        const onMsg = (ev) => {
          if (ev.origin !== window.location.origin) return;
          if (!ev.data || ev.data.type !== "niribili-drive-oauth") return;
          settled = true;
          cleanup();
          const p = ev.data.payload || {};
          if (p.ok && p.accessToken) {
            resolve(saveDriveTokens(p));
          } else {
            reject(new Error(p.error || "Google Drive connection failed."));
          }
        };

        window.addEventListener("message", onMsg);

        const pollTimer = setInterval(() => {
          if (popup.closed && !settled) {
            settled = true;
            cleanup();
            reject(new Error("Google sign-in window was closed before completing."));
          }
        }, 500);
      });
    }

    // Handle same-tab mobile OAuth redirect return (#niribili_drive_cb=...)
    (function handleDriveOAuthHashRedirect() {
      try {
        const hash = window.location.hash || "";
        if (!hash.startsWith("#niribili_drive_cb=")) return;
        const b64 = hash.slice("#niribili_drive_cb=".length).replace(/-/g, "+").replace(/_/g, "/");
        const padded = b64 + "===".slice((b64.length + 3) % 4);
        const payload = JSON.parse(atob(padded));
        try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (_) {}
        if (payload && payload.ok && payload.accessToken) {
          const saved = saveDriveTokens(payload);
          setTimeout(() => {
            showToast(`Connected 24/7 Drive: ${saved.email || "Google Drive"}`);
            if (typeof checkDriveBackupAfterConnect === "function") {
              checkDriveBackupAfterConnect(saved.token);
            }
          }, 600);
        } else if (payload && payload.error) {
          setTimeout(() => showToast(payload.error), 600);
        }
      } catch (err) {
        console.warn("Drive redirect hash parse error:", err);
      }
    })();

    async function ensureDriveAccessToken(forceSelectAccount = false) {
      // 1. Reuse valid cached access token (0ms, ZERO popup)
      if (!forceSelectAccount) {
        if (driveAccessToken && Date.now() < driveTokenExpiresAt) {
          return { token: driveAccessToken, email: getSettingsPref("niribili_drive_email", "") };
        }
        try {
          const cachedTok = localStorage.getItem("niribili_drive_tok") || sessionStorage.getItem("niribili_drive_tok");
          const cachedExp = Number(localStorage.getItem("niribili_drive_exp") || sessionStorage.getItem("niribili_drive_exp") || "0");
          if (cachedTok && cachedExp > Date.now() + 30000) {
            driveAccessToken = cachedTok;
            driveTokenExpiresAt = cachedExp;
            return { token: driveAccessToken, email: getSettingsPref("niribili_drive_email", "") };
          }
        } catch (_) {}

        // 2. Silently refresh via /api/drive-refresh using permanent Refresh Token (24/7 ZERO POPUP!)
        if (getSavedDriveRefreshToken()) {
          return await silentRefreshDriveToken();
        }

        // 3. Never unexpectedly open Gmail popup on Manual Backup / Restore when never connected
        throw new Error("Tap 'Add Gmail' once to connect Google Drive for 24/7 automatic backups.");
      }

      // Force connect / change Gmail via Vercel OAuth flow (grants permanent Refresh Token)
      if (!window.location.hostname || window.location.protocol === "file:") {
        throw new Error("Open the live site (niribilichat.vercel.app) to connect Google Drive.");
      }
      return await openVercelDriveOAuthPopup();
    }

    const DRIVE_AUTO_INTERVAL_MS = 1 * 60 * 60 * 1000; // Every 1 hour (Chat-only auto-sync)
    const DRIVE_MAX_HISTORY = 6; // Keep latest 6 backups, auto-delete older ones
    let driveAutoIntervalId = null;

    async function autoCheckDailyDriveBackup() {
      if (!getSavedDriveRefreshToken()) return;
      if (!driveAutoIntervalId) {
        driveAutoIntervalId = setInterval(() => {
          autoCheckDailyDriveBackup().catch(() => {});
        }, 10 * 60 * 1000); // Re-check every 10 minutes while app is open
      }
      try {
        const lastTs = Number(getSettingsPref("niribili_last_drive_backup", "0"));
        if (Date.now() - lastTs < DRIVE_AUTO_INTERVAL_MS) return;
        const msgCount = await db.messages.count();
        if (msgCount <= 0) return;
        await uploadBackupToGoogleDrive(true, "auto");
      } catch (err) {
        console.warn("Silent 6h Drive backup skipped:", err && err.message ? err.message : err);
      }
    }

    async function listDriveBackups(token) {
      const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=20&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,size)`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) {
        let errDetail = "";
        try {
          const j = await resp.json();
          errDetail = (j && j.error && j.error.message) || "";
        } catch (_) {}
        if (resp.status === 401) {
          driveAccessToken = null;
          driveTokenExpiresAt = 0;
          try {
            localStorage.removeItem("niribili_drive_tok");
            localStorage.removeItem("niribili_drive_exp");
            sessionStorage.removeItem("niribili_drive_tok");
            sessionStorage.removeItem("niribili_drive_exp");
          } catch (_) {}
          throw new Error("Session expired. Tap Add/Change Gmail to reconnect.");
        }
        if (resp.status === 403) {
          throw new Error(errDetail || "Google Drive API permission denied. Check Drive API in Cloud Console.");
        }
        throw new Error(errDetail || `Google Drive error (${resp.status})`);
      }
      const json = await resp.json();
      const files = Array.isArray(json.files) ? json.files : [];
      return files.filter((f) => f.name === DRIVE_BACKUP_FILENAME || (f.name && f.name.startsWith(DRIVE_LEGACY_PREFIX)));
    }

    async function uploadBackupToGoogleDrive(silent = false, triggerType = "manual") {
      const { token, email } = await ensureDriveAccessToken(false);
      const envelope = await buildEncryptedBackupEnvelope(email);
      const jsonBody = JSON.stringify(envelope);

      // Step 1: Create a new timestamped backup file so Drive keeps a rolling history of the latest 6 backups
      const backupFileName = `niribili-backup-${Date.now()}.json`;
      const createResp = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: backupFileName,
          parents: ["appDataFolder"],
          mimeType: "application/json"
        })
      });
      if (!createResp.ok) {
        throw new Error(`Could not create Drive backup (${createResp.status})`);
      }
      const created = await createResp.json();
      const fileId = created.id;

      // Step 2: Upload raw encrypted JSON directly via simple uploadType=media (100% UTF-8 safe)
      const uploadResp = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime,size`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: jsonBody
      });

      if (!uploadResp.ok) {
        throw new Error(`Drive upload failed (${uploadResp.status})`);
      }

      const savedMeta = await uploadResp.json();
      const sizeBytes = Number(savedMeta.size) || new Blob([jsonBody]).size;
      const savedTs = savedMeta.modifiedTime ? new Date(savedMeta.modifiedTime).getTime() : Date.now();
      setSettingsPref("niribili_last_drive_backup", savedTs);
      setSettingsPref("niribili_last_drive_size", sizeBytes);

      // Refresh Drive file list, record latest 6 in history, and auto-delete older backups beyond 6
      let allFiles = [];
      try {
        allFiles = await listDriveBackups(token);
      } catch (_) {}

      const historyItems = allFiles.length
        ? allFiles.slice(0, DRIVE_MAX_HISTORY).map((f, idx) => ({
            id: f.id,
            ts: f.modifiedTime ? new Date(f.modifiedTime).getTime() : savedTs,
            size: Number(f.size) || sizeBytes,
            type: idx === 0 ? triggerType : "auto"
          }))
        : [{ id: fileId, ts: savedTs, size: sizeBytes, type: triggerType }, ...getSavedDriveHistory()].slice(0, DRIVE_MAX_HISTORY);
      saveDriveHistory(historyItems);
      syncBackupSettingsUI();

      // Auto-delete backups older than the latest 6 so storage stays super lean
      if (allFiles.length > DRIVE_MAX_HISTORY) {
        for (const oldF of allFiles.slice(DRIVE_MAX_HISTORY)) {
          fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(oldF.id)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => {});
        }
      }

      const dtStr = new Date(savedTs).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" });
      const summary = `Backed up ${dtStr} · ${envelope.stats ? envelope.stats.chats : 0} chats · ${envelope.stats ? envelope.stats.messages : 0} msgs (${formatBytesCompact(sizeBytes)})`;
      setDriveStatus(summary, "ok");
      if (!silent) showToast(summary);
      // Now that Drive has confirmed this backup, safely prune individual >24h messages from Firebase
      if (state.mode === "firebase" && isCloudAutoSyncEnabled()) {
        uploadBackupToFirebaseCloud("auto", true).catch(() => {});
      }
    }

    async function restoreBackupFromGoogleDrive() {
      const { token, email } = await ensureDriveAccessToken(false);
      const files = await listDriveBackups(token);
      if (!files.length) {
        setDriveStatus(`No backup found on ${email || "this Google Drive"}. Back up from your first device first.`, "err");
        showToast("No backup found on this Google Drive.");
        return;
      }
      const latest = files[0];
      const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(latest.id)}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error(`Could not download backup (${resp.status})`);
      const parsed = await resp.json();
      const decrypted = await parseAndDecryptBackup(parsed, email);
      const result = await mergeRestoredBackupData(decrypted);

      const savedTs = latest.modifiedTime ? new Date(latest.modifiedTime).getTime() : Date.now();
      const sizeBytes = Number(latest.size) || 0;
      setSettingsPref("niribili_last_drive_backup", savedTs);
      if (sizeBytes) setSettingsPref("niribili_last_drive_size", sizeBytes);
      syncBackupSettingsUI();

      const promptEl = $("drive-restore-prompt");
      if (promptEl) promptEl.classList.add("hidden");
      const msg = `Restored ${result.chats} chats & ${result.messages} messages from Drive!`;
      setDriveStatus(msg, "ok");
      showToast(msg);
    }

    async function checkDriveBackupAfterConnect(token) {
      try {
        const files = await listDriveBackups(token);
        const promptEl = $("drive-restore-prompt");
        const promptText = $("drive-restore-prompt-text");
        if (files.length) {
          const latest = files[0];
          const dt = new Date(latest.modifiedTime).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: getActiveTimeFormat() !== "24h" });
          const sz = latest.size ? ` · ${formatBytesCompact(Number(latest.size))}` : "";
          setSettingsPref("niribili_last_drive_backup", new Date(latest.modifiedTime).getTime());
          if (latest.size) setSettingsPref("niribili_last_drive_size", Number(latest.size));
          saveDriveHistory(files.slice(0, DRIVE_MAX_HISTORY).map((f) => ({
            id: f.id,
            ts: f.modifiedTime ? new Date(f.modifiedTime).getTime() : Date.now(),
            size: Number(f.size) || 0,
            type: "auto"
          })));
          syncBackupSettingsUI();
          if (promptEl && promptText) {
            promptText.textContent = `Backup found (${dt}${sz})`;
            promptEl.classList.remove("hidden");
          }
          setDriveStatus(`Cloud backup ready (${dt}${sz}). Tap Restore to load your chats.`, "ok");
        } else {
          if (promptEl) promptEl.classList.add("hidden");
          setDriveStatus("Connected! No cloud backup yet — tap Back Up to Drive to create one.", "");
        }

        // Automatic daily backup check (once every 24h when local messages exist)
        const lastTs = Number(getSettingsPref("niribili_last_drive_backup", "0"));
        const msgCount = await db.messages.count();
        if (msgCount > 0 && Date.now() - lastTs >= DRIVE_AUTO_INTERVAL_MS) {
          await uploadBackupToGoogleDrive(true, "auto");
        }
        if (typeof refreshDriveStickersBackupMeta === "function") {
          refreshDriveStickersBackupMeta(token).catch(() => {});
        }
      } catch (err) {
        setDriveStatus(err.message || "Connected, but could not check Drive backups.", "err");
      }
    }

    // Niribili Cloud Sync (Firebase — Instant Auto-Backup & Zero-Popup Manual Backup/Restore)
    const toggleCloudAutoSync = $("toggle-cloud-auto-sync");
    if (toggleCloudAutoSync) {
      toggleCloudAutoSync.addEventListener("change", () => {
        const enabled = toggleCloudAutoSync.checked;
        setSettingsPref("niribili_cloud_auto_sync", enabled ? "1" : "0");
        showToast(enabled ? "Instant Auto-Backup & Restore ON" : "Instant Auto-Backup paused");
        if (enabled) scheduleCloudAutoBackup("auto");
      });
    }

    const btnCloudBackupNow = $("btn-cloud-backup-now");
    if (btnCloudBackupNow) {
      btnCloudBackupNow.addEventListener("click", async () => {
        btnCloudBackupNow.disabled = true;
        btnCloudBackupNow.textContent = "Backing up...";
        setCloudStatus("Encrypting & saving backup to Niribili Cloud...", "");
        try {
          await uploadBackupToFirebaseCloud("manual", false);
        } catch (err) {
          console.error("Cloud backup error:", err);
        } finally {
          btnCloudBackupNow.disabled = false;
          btnCloudBackupNow.textContent = "Sync Now";
        }
      });
    }

    const btnCloudRestoreNow = $("btn-cloud-restore-now");
    if (btnCloudRestoreNow) {
      btnCloudRestoreNow.addEventListener("click", async () => {
        btnCloudRestoreNow.disabled = true;
        btnCloudRestoreNow.textContent = "Restoring...";
        setCloudStatus("Downloading & decrypting latest backup from Niribili Cloud...", "");
        try {
          await restoreBackupFromFirebaseCloud(false);
        } catch (err) {
          console.error("Cloud restore error:", err);
          setCloudStatus(err.message || "Cloud restore failed.", "err");
          showToast(err.message || "Cloud restore failed.");
        } finally {
          btnCloudRestoreNow.disabled = false;
          btnCloudRestoreNow.textContent = "Restore Text";
        }
      });
    }

    // Connect / Change Backup Gmail (WhatsApp-style independent picker)
    const btnConnectDrive = $("btn-connect-drive");
    if (btnConnectDrive) {
      btnConnectDrive.addEventListener("click", async () => {
        btnConnectDrive.disabled = true;
        btnConnectDrive.textContent = "Connecting...";
        setDriveStatus("Opening Google account picker...", "");
        try {
          const { token, email } = await ensureDriveAccessToken(true);
          showToast(`Connected: ${email || "Google Drive"}`);
          await checkDriveBackupAfterConnect(token);
        } catch (err) {
          console.error("Drive connect error:", err);
          setDriveStatus(err.message || "Could not connect Google Drive.", "err");
          showToast(err.message || "Could not connect Google Drive.");
        } finally {
          btnConnectDrive.disabled = false;
          syncBackupSettingsUI();
        }
      });
    }

    const btnDriveBackupNow = $("btn-drive-backup-now");
    if (btnDriveBackupNow) {
      btnDriveBackupNow.addEventListener("click", async () => {
        btnDriveBackupNow.disabled = true;
        btnDriveBackupNow.textContent = "Backing up...";
        setDriveStatus("Encrypting & uploading chats to Google Drive...", "");
        try {
          await uploadBackupToGoogleDrive(false);
          if (typeof window.syncAllPendingDrivePhotos === "function") {
            await window.syncAllPendingDrivePhotos(true);
          }
        } catch (err) {
          console.error("Drive backup error:", err);
          setDriveStatus(err.message || "Drive backup failed.", "err");
          showToast(err.message || "Drive backup failed.");
        } finally {
          btnDriveBackupNow.disabled = false;
          btnDriveBackupNow.textContent = "Manual Backup";
        }
      });
    }

    const btnDriveRestoreNow = $("btn-drive-restore-now");
    if (btnDriveRestoreNow) {
      btnDriveRestoreNow.addEventListener("click", async () => {
        btnDriveRestoreNow.disabled = true;
        btnDriveRestoreNow.textContent = "Restoring...";
        setDriveStatus("Checking Google Drive for your encrypted backup...", "");
        try {
          await restoreBackupFromGoogleDrive();
        } catch (err) {
          console.error("Drive restore error:", err);
          setDriveStatus(err.message || "Drive restore failed.", "err");
          showToast(err.message || "Drive restore failed.");
        } finally {
          btnDriveRestoreNow.disabled = false;
          btnDriveRestoreNow.textContent = "Restore from Drive";
        }
      });
    }

    const btnQuickDriveRestore = $("btn-quick-drive-restore");
    if (btnQuickDriveRestore) {
      btnQuickDriveRestore.addEventListener("click", async () => {
        btnQuickDriveRestore.disabled = true;
        btnQuickDriveRestore.textContent = "...";
        try {
          await restoreBackupFromGoogleDrive();
        } catch (err) {
          setDriveStatus(err.message || "Drive restore failed.", "err");
          showToast(err.message || "Drive restore failed.");
        } finally {
          btnQuickDriveRestore.disabled = false;
          btnQuickDriveRestore.textContent = "Restore";
        }
      });
    }

    // Auto-Backup Frequency Pills (Daily / Weekly / Manual)
    const backupFreqPills = $("backup-freq-pills");
    if (backupFreqPills) {
      backupFreqPills.querySelectorAll(".backup-freq-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const freq = btn.dataset.backupFreq || "daily";
          setSettingsPref("niribili_auto_backup_freq", freq);
          syncBackupSettingsUI();
          showToast(freq === "off" ? "Auto-backup set to Manual" : `Auto-backup set to ${freq}`);
        });
      });
    }

    // Phone Local Encrypted Backup (.niribili)
    const btnExportBackup = $("btn-export-backup");
    if (btnExportBackup) {
      btnExportBackup.addEventListener("click", async () => {
        try {
          const envelope = await buildEncryptedBackupEnvelope("");
          const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `niribili-phone-backup-${new Date().toISOString().slice(0, 10)}.niribili`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          showToast("Encrypted backup saved to phone (.niribili)");
        } catch (err) {
          console.error("Phone backup export error:", err);
          showToast("Could not save phone backup.");
        }
      });
    }

    // Restore from Phone (.niribili or legacy .json)
    const btnImportBackup = $("btn-import-backup");
    const inputImportBackup = $("input-import-backup");
    if (btnImportBackup && inputImportBackup) {
      btnImportBackup.addEventListener("click", () => inputImportBackup.click());
      inputImportBackup.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          const data = await parseAndDecryptBackup(parsed, "");
          const result = await mergeRestoredBackupData(data);
          showToast(`Restored ${result.chats} chats & ${result.messages} messages.`);
        } catch (err) {
          console.error("Phone backup restore error:", err);
          showToast(err.message || "Could not read backup file.");
        } finally {
          inputImportBackup.value = "";
        }
      });
    }

    // =========================================================================
    // STICKERS + CUSTOM EMOJI GOOGLE DRIVE AUTO-BACKUP & ONE-CLICK IMPORT
    // =========================================================================
    const DRIVE_STICKERS_FILENAME = "niribili-stickers-emoji-backup.json";
    const DRIVE_STICKERS_META_KEY = "niribili_drive_stickers_meta_v1";
    const DRIVE_STICKERS_AUTO_KEY = "niribili_drive_stickers_auto";
    let driveStickersAutoTimer = null;
    let driveStickersUploadInFlight = false;

    function isDriveStickersAutoEnabled() {
      return getSettingsPref(DRIVE_STICKERS_AUTO_KEY, "1") !== "0";
    }

    function getSavedDriveStickersMeta() {
      try {
        const raw = localStorage.getItem(DRIVE_STICKERS_META_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }

    function saveDriveStickersMeta(meta) {
      try {
        if (!meta) localStorage.removeItem(DRIVE_STICKERS_META_KEY);
        else localStorage.setItem(DRIVE_STICKERS_META_KEY, JSON.stringify(meta));
      } catch {}
    }

    function setDriveStickersStatus(msg, tone = "") {
      const el = $("drive-stickers-status-msg");
      if (!el) return;
      if (!msg) {
        el.textContent = "";
        el.className = "backup-status-msg hidden";
        return;
      }
      el.textContent = msg;
      el.className = "backup-status-msg" + (tone ? " " + tone : "");
    }

    async function syncDriveStickersBackupUI() {
      const toggleEl = $("toggle-drive-stickers-backup");
      const qtyEl = $("drive-stickers-qty-label");
      const sizeEl = $("drive-stickers-size-label");
      const lastEl = $("drive-stickers-last-label");
      if (toggleEl) toggleEl.checked = isDriveStickersAutoEnabled();

      const cloudMeta = getSavedDriveStickersMeta();
      let localStats = null;
      try {
        if (window.NiribiliStickersBackup && typeof window.NiribiliStickersBackup.getLocalStats === "function") {
          localStats = await window.NiribiliStickersBackup.getLocalStats();
        }
      } catch {}

      if (cloudMeta && cloudMeta.ts) {
        const stkCnt = Number(cloudMeta.stickers || 0);
        const packCnt = Number(cloudMeta.packs || 0);
        const ceCnt = Number(cloudMeta.customEmojis || 0);
        const parts = [`${stkCnt} sticker${stkCnt === 1 ? "" : "s"}`];
        if (packCnt > 0) parts.push(`${packCnt} pack${packCnt === 1 ? "" : "s"}`);
        parts.push(`${ceCnt} custom emoji${ceCnt === 1 ? "" : "s"}`);
        if (qtyEl) qtyEl.textContent = parts.join(" · ");
        if (sizeEl) sizeEl.textContent = cloudMeta.size ? formatBytesCompact(cloudMeta.size) : "";
        if (lastEl) {
          const dt = new Date(cloudMeta.ts).toLocaleString([], {
            month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
            hour12: getActiveTimeFormat() !== "24h"
          });
          lastEl.textContent = `Cloud backup: ${dt}`;
        }
      } else {
        const stkCnt = localStats ? localStats.stickers : 0;
        const packCnt = localStats ? localStats.packs : 0;
        const ceCnt = localStats ? localStats.customEmojis : 0;
        const parts = [`Local: ${stkCnt} sticker${stkCnt === 1 ? "" : "s"}`];
        if (packCnt > 0) parts.push(`${packCnt} pack${packCnt === 1 ? "" : "s"}`);
        parts.push(`${ceCnt} custom emoji${ceCnt === 1 ? "" : "s"}`);
        if (qtyEl) qtyEl.textContent = parts.join(" · ");
        if (sizeEl) sizeEl.textContent = localStats && localStats.bytes ? formatBytesCompact(localStats.bytes) : "";
        if (lastEl) lastEl.textContent = "Cloud backup: Not synced yet";
      }
    }

    async function findDriveStickersFile(token) {
      const q = encodeURIComponent(`name='${DRIVE_STICKERS_FILENAME}' and trashed=false`);
      const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&pageSize=5&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime,size)`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!resp.ok) return null;
      const json = await resp.json();
      const files = Array.isArray(json.files) ? json.files : [];
      return files[0] || null;
    }

    async function encryptStickersEnvelope(payload, ownerEmail) {
      const normEmail = normalizeBackupEmail(ownerEmail);
      const stats = {
        stickers: Array.isArray(payload.stickers) ? payload.stickers.length : 0,
        packs: Array.isArray(payload.packs) ? payload.packs.length : 0,
        customEmojis: Array.isArray(payload.customEmojis) ? payload.customEmojis.length : 0
      };
      if (window.crypto && window.crypto.subtle) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const v4Iterations = 210000;
        const key = await deriveAesKey(getBackupV4SecretSeed(normEmail), salt, v4Iterations);
        const plainBytes = new TextEncoder().encode(JSON.stringify(payload));
        const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes);
        return {
          app: "NiribiliStickers",
          version: 4,
          encrypted: true,
          alg: "AES-256-GCM",
          kdf: "PBKDF2-SHA256",
          iterations: v4Iterations,
          salt: uint8ToBase64(salt),
          iv: uint8ToBase64(iv),
          ciphertext: uint8ToBase64(new Uint8Array(cipherBuf)),
          stats,
          exportedAt: new Date().toISOString()
        };
      }
      return { app: "NiribiliStickers", version: 4, encrypted: false, payload, stats, exportedAt: new Date().toISOString() };
    }

    async function decryptStickersEnvelope(parsed, emailOverride) {
      if (!parsed || parsed.app !== "NiribiliStickers") {
        throw new Error("Invalid Stickers + Emoji backup file.");
      }
      if (!parsed.encrypted) return parsed.payload || parsed;
      const salt = base64ToUint8(parsed.salt);
      const iv = base64ToUint8(parsed.iv);
      const cipher = base64ToUint8(parsed.ciphertext);
      const v4Iter = Number(parsed.iterations) || 210000;
      const uid = (state.user && state.user.uid) ? String(state.user.uid) : "";
      const emails = [
        emailOverride ? normalizeBackupEmail(emailOverride) : "",
        state.user && state.user.email ? normalizeBackupEmail(state.user.email) : "",
        getSettingsPref("niribili_drive_email", "") ? normalizeBackupEmail(getSettingsPref("niribili_drive_email", "")) : "",
        ""
      ];
      for (const em of [...new Set(emails)]) {
        try {
          const key = await deriveAesKey(`niribili-e2ee-v4::${uid}::${em}`, salt, v4Iter);
          const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
          return JSON.parse(new TextDecoder().decode(plainBuf));
        } catch {}
      }
      throw new Error("Could not decrypt Stickers + Emoji backup. Sign in with the same account.");
    }

    async function uploadStickersBackupToGoogleDrive(silent = false) {
      if (driveStickersUploadInFlight) return;
      if (!window.NiribiliStickersBackup || typeof window.NiribiliStickersBackup.exportPayload !== "function") return;
      driveStickersUploadInFlight = true;
      try {
        const { token, email } = await ensureDriveAccessToken(false);
        const payload = await window.NiribiliStickersBackup.exportPayload();
        const envelope = await encryptStickersEnvelope(payload, email);
        const jsonBody = JSON.stringify(envelope);

        const existing = await findDriveStickersFile(token);
        let fileId = existing ? existing.id : "";
        if (!fileId) {
          const createResp = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              name: DRIVE_STICKERS_FILENAME,
              parents: ["appDataFolder"],
              mimeType: "application/json"
            })
          });
          if (!createResp.ok) throw new Error(`Could not create stickers backup (${createResp.status})`);
          const created = await createResp.json();
          fileId = created.id;
        }

        const upResp = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,modifiedTime,size`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: jsonBody
        });
        if (!upResp.ok) throw new Error(`Stickers backup upload failed (${upResp.status})`);
        const savedMeta = await upResp.json();
        const sizeBytes = Number(savedMeta.size) || new Blob([jsonBody]).size;
        const savedTs = savedMeta.modifiedTime ? new Date(savedMeta.modifiedTime).getTime() : Date.now();
        saveDriveStickersMeta({
          fileId,
          ts: savedTs,
          size: sizeBytes,
          stickers: envelope.stats.stickers,
          packs: envelope.stats.packs,
          customEmojis: envelope.stats.customEmojis
        });
        await syncDriveStickersBackupUI();
        const summary = `Backed up ${envelope.stats.stickers} stickers & ${envelope.stats.customEmojis} emojis (${formatBytesCompact(sizeBytes)})`;
        setDriveStickersStatus(summary, "ok");
        if (!silent) showToast(summary);
      } catch (err) {
        if (!silent) {
          const msg = (err && err.message) || "Stickers backup failed.";
          setDriveStickersStatus(msg, "err");
          showToast(msg);
        }
      } finally {
        driveStickersUploadInFlight = false;
      }
    }

    async function importStickersBackupFromGoogleDrive() {
      if (!window.NiribiliStickersBackup || typeof window.NiribiliStickersBackup.importPayload !== "function") return;
      const { token, email } = await ensureDriveAccessToken(false);
      const file = await findDriveStickersFile(token);
      if (!file) {
        setDriveStickersStatus("No Stickers + Emoji backup found on Google Drive.", "err");
        showToast("No Stickers + Emoji backup found on Drive.");
        return;
      }
      const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error(`Could not download stickers backup (${resp.status})`);
      const parsed = await resp.json();
      const payload = await decryptStickersEnvelope(parsed, email);
      const res = await window.NiribiliStickersBackup.importPayload(payload);
      const savedTs = file.modifiedTime ? new Date(file.modifiedTime).getTime() : Date.now();
      saveDriveStickersMeta({
        fileId: file.id,
        ts: savedTs,
        size: Number(file.size) || 0,
        stickers: res.stickers,
        packs: res.packs,
        customEmojis: res.customEmojis
      });
      await syncDriveStickersBackupUI();
      const msg = `Imported ${res.stickers} stickers, ${res.packs} packs & ${res.customEmojis} custom emojis!`;
      setDriveStickersStatus(msg, "ok");
      showToast(msg);
    }

    async function deleteStickersBackupFromGoogleDrive() {
      const { token } = await ensureDriveAccessToken(false);
      const file = await findDriveStickersFile(token);
      if (!file) {
        saveDriveStickersMeta(null);
        await syncDriveStickersBackupUI();
        showToast("No Stickers + Emoji cloud backup to delete.");
        return;
      }
      const resp = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok && resp.status !== 404) {
        throw new Error(`Could not delete stickers backup (${resp.status})`);
      }
      saveDriveStickersMeta(null);
      await syncDriveStickersBackupUI();
      setDriveStickersStatus("Stickers + Emoji backup deleted from Google Drive.", "ok");
      showToast("Stickers + Emoji backup deleted from Drive.");
    }

    async function refreshDriveStickersBackupMeta(token) {
      try {
        const file = await findDriveStickersFile(token);
        if (file) {
          const prev = getSavedDriveStickersMeta() || {};
          saveDriveStickersMeta({
            ...prev,
            fileId: file.id,
            ts: file.modifiedTime ? new Date(file.modifiedTime).getTime() : Date.now(),
            size: Number(file.size) || prev.size || 0
          });
          await syncDriveStickersBackupUI();
        } else if (isDriveStickersAutoEnabled() && window.NiribiliStickersBackup) {
          const localStats = await window.NiribiliStickersBackup.getLocalStats();
          if (localStats && (localStats.stickers > 0 || localStats.customEmojis > 0)) {
            await uploadStickersBackupToGoogleDrive(true);
          }
        }
      } catch {}
    }

    window.scheduleDriveStickersAutoBackup = function scheduleDriveStickersAutoBackup() {
      if (!isDriveStickersAutoEnabled()) return;
      if (!getSavedDriveRefreshToken() && !(driveAccessToken && Date.now() < driveTokenExpiresAt)) return;
      if (driveStickersAutoTimer) clearTimeout(driveStickersAutoTimer);
      driveStickersAutoTimer = setTimeout(() => {
        driveStickersAutoTimer = null;
        uploadStickersBackupToGoogleDrive(true).catch(() => {});
      }, 800);
    };

    const toggleDriveStickers = $("toggle-drive-stickers-backup");
    if (toggleDriveStickers) {
      toggleDriveStickers.addEventListener("change", () => {
        const on = toggleDriveStickers.checked;
        setSettingsPref(DRIVE_STICKERS_AUTO_KEY, on ? "1" : "0");
        showToast(on ? "Stickers + Emoji instant Drive backup ON" : "Stickers + Emoji auto-backup paused");
        if (on && typeof window.scheduleDriveStickersAutoBackup === "function") {
          window.scheduleDriveStickersAutoBackup();
        }
      });
    }

    const btnDriveStickersImport = $("btn-drive-stickers-import");
    if (btnDriveStickersImport) {
      btnDriveStickersImport.addEventListener("click", async () => {
        btnDriveStickersImport.disabled = true;
        btnDriveStickersImport.textContent = "Importing...";
        setDriveStickersStatus("Importing Stickers, Packs & Custom Emojis from Drive...", "");
        try {
          await importStickersBackupFromGoogleDrive();
        } catch (err) {
          const msg = (err && err.message) || "Import failed.";
          setDriveStickersStatus(msg, "err");
          showToast(msg);
        } finally {
          btnDriveStickersImport.disabled = false;
          btnDriveStickersImport.textContent = "One-Click Import";
        }
      });
    }

    const btnDriveStickersSync = $("btn-drive-stickers-sync");
    if (btnDriveStickersSync) {
      btnDriveStickersSync.addEventListener("click", async () => {
        btnDriveStickersSync.disabled = true;
        btnDriveStickersSync.textContent = "Syncing...";
        setDriveStickersStatus("Backing up Stickers & Custom Emojis to Drive...", "");
        try {
          await uploadStickersBackupToGoogleDrive(false);
        } finally {
          btnDriveStickersSync.disabled = false;
          btnDriveStickersSync.textContent = "Sync Now";
        }
      });
    }

    const btnDriveStickersDelete = $("btn-drive-stickers-delete");
    if (btnDriveStickersDelete) {
      btnDriveStickersDelete.addEventListener("click", async () => {
        btnDriveStickersDelete.disabled = true;
        btnDriveStickersDelete.textContent = "Deleting...";
        try {
          await deleteStickersBackupFromGoogleDrive();
        } catch (err) {
          const msg = (err && err.message) || "Delete failed.";
          setDriveStickersStatus(msg, "err");
          showToast(msg);
        } finally {
          btnDriveStickersDelete.disabled = false;
          btnDriveStickersDelete.textContent = "Delete";
        }
      });
    }

    syncBackupSettingsUI();

  return {
    autoCheckDailyDriveBackup,
    autoSyncCloudBackupOnLogin,
    ensureDriveAccessToken,
    getSavedDriveRefreshToken,
    restoreBackupFromFirebaseCloud,
    scheduleCloudAutoBackup,
    stopCloudBackupListener,
    syncBackupSettingsUI,
    uploadBackupToFirebaseCloud,
    uploadBackupToGoogleDrive
  };
}
