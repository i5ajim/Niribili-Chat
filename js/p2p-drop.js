/* ============================================================================
   Niribili Chat — P2P Original-Quality Drop (WebRTC RTCDataChannel + OPFS)
   - Direct device-to-device original-quality file transfer (max 500 MB)
   - 1-on-1 chats only; zero bytes transferred until receiver clicks Accept
   - Temporary Firebase RTDB signaling at p2p_signals/{chatId}/{transferId}
   - Instant RTDB node deletion on dataChannel.onopen / error / cancel / disconnect
   - 32 KB chunks + backpressure (256 KB low threshold / 1 MB high watermark)
   - OPFS disk streaming on receiver (150 MB in-memory Blob fallback if no OPFS)
   - Lightweight receipt card in Dexie chat history (never stores file bytes)
   ============================================================================ */

export function initNiribiliP2PDrop(deps) {
  const {
    $,
    SAVED_CHAT_UID,
    appendSingleMessageToDom,
    db,
    els,
    getAccurateNow,
    getContactDisplayName,
    makeClientId,
    renderChatList,
    showToast,
    state
  } = deps;

  const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500 MB strict limit (sender & receiver)
  const MEMORY_FALLBACK_MAX_SIZE = 150 * 1024 * 1024; // 150 MB fallback when OPFS unavailable
  const CHUNK_SIZE = 32 * 1024; // 32 KB chunks
  const BUFFER_LOW_THRESHOLD = 256 * 1024; // 256 KB
  const BUFFER_HIGH_WATERMARK = 1024 * 1024; // 1 MB backpressure pause
  const HANDSHAKE_TIMEOUT_MS = 60 * 1000; // 60s auto-cancel if no response
  const CONNECT_TIMEOUT_MS = 22 * 1000; // 22s ICE/DataChannel open timeout
  const STALE_OFFER_MS = 65 * 1000;

  const ICE_SERVERS = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ];

  const P2P_FAIL_MSG = "Direct P2P connection failed — দুজন অনলাইন আছে কি না দেখো বা নেটওয়ার্ক বদলে চেষ্টা করো";

  const p2pBtn = $("p2pDropBtn");
  const fileInput = $("p2p-file-input");
  const dockEl = $("p2p-drop-dock");
  const inputWrapEl = $("composer-input-wrap");

  // Active chat RTDB listener for incoming offers
  let chatSignalsUnsub = null;
  let listeningChatId = null;

  // Current transfer session (one active P2P transfer at a time to protect mobile RAM/radio)
  let session = null;

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function formatBytes(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function formatMB(bytes) {
    return `${(Math.max(0, Number(bytes) || 0) / (1024 * 1024)).toFixed(1)} MB`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getP2PChatId(uidA, uidB) {
    return [String(uidA || ""), String(uidB || "")].sort().join("__");
  }

  function isGroupOrInvalidChatUid(uid, contactObj) {
    if (!uid) return true;
    const s = String(uid);
    if (s === SAVED_CHAT_UID || s === "__ny2027_official__" || s.startsWith("grp_")) return true;
    if (contactObj && (contactObj.isGroup || contactObj.blocked || contactObj.deletedAccount)) return true;
    if (contactObj && contactObj.requestStatus && contactObj.requestStatus !== "accepted") return true;
    return false;
  }

  function getActiveContact() {
    if (!state.activeChatUid || !Array.isArray(state.contacts)) return null;
    return state.contacts.find((c) => c && c.uid === state.activeChatUid) || null;
  }

  function supportsOPFS() {
    return Boolean(
      typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.getDirectory === "function"
    );
  }

  function safeToast(msg) {
    if (typeof showToast === "function") showToast(msg);
  }

  /* --------------------------------------------------------------------------
     Inline Button Smart Visibility (Hide when typing, Hide in Group Chats)
     -------------------------------------------------------------------------- */
  function syncP2PDropButton(contactOverride) {
    if (!p2pBtn) return;
    const contact = contactOverride !== undefined ? contactOverride : getActiveContact();
    const uid = contact ? contact.uid : state.activeChatUid;
    const isHiddenChat = isGroupOrInvalidChatUid(uid, contact);
    const hasText = Boolean(els.composerInput && els.composerInput.value.length > 0);
    const isEditing = Boolean(state.editingMsg);
    const hideForTyping = hasText || isEditing;

    p2pBtn.classList.toggle("is-chat-hidden", isHiddenChat);
    p2pBtn.classList.toggle("is-typing-hidden", !isHiddenChat && hideForTyping);

    if (inputWrapEl) {
      inputWrapEl.classList.toggle("has-p2p-btn", !isHiddenChat && !hideForTyping);
    }

    // Keep incoming signal listener in sync with active 1-on-1 chat
    if (!isHiddenChat && state.mode === "firebase" && state.firebase && state.user && state.user.uid) {
      subscribeActiveChatSignals(uid);
    } else {
      unsubscribeActiveChatSignals();
    }

    // Hide/show dock if switching to a different chat than the active session
    syncDockVisibilityForActiveChat();
  }

  function syncDockVisibilityForActiveChat() {
    if (!dockEl) return;
    if (!session || (state.activeChatUid && session.peerUid !== state.activeChatUid)) {
      dockEl.classList.add("hidden");
    } else {
      dockEl.classList.remove("hidden");
    }
  }

  /* --------------------------------------------------------------------------
     Firebase RTDB Temporary Signaling Helpers
     Path: p2p_signals/{chatId}/{transferId}
     -------------------------------------------------------------------------- */
  function getSignalRef(chatId, transferId) {
    if (!state.firebase || !state.firebase.rtdb) return null;
    const { rtdb, ref } = state.firebase;
    return ref(rtdb, `p2p_signals/${chatId}/${transferId}`);
  }

  async function removeSignalNode(chatId, transferId) {
    try {
      if (!state.firebase || !chatId || !transferId) return;
      const { remove, onDisconnect } = state.firebase;
      const sRef = getSignalRef(chatId, transferId);
      if (!sRef) return;
      try { await onDisconnect(sRef).cancel(); } catch (_) {}
      await remove(sRef);
    } catch (_) {}
  }

  function unsubscribeActiveChatSignals() {
    if (typeof chatSignalsUnsub === "function") {
      try { chatSignalsUnsub(); } catch (_) {}
    }
    chatSignalsUnsub = null;
    listeningChatId = null;
  }

  function subscribeActiveChatSignals(peerUid) {
    if (!state.firebase || !state.user || !state.user.uid || !peerUid) return;
    const chatId = getP2PChatId(state.user.uid, peerUid);
    if (listeningChatId === chatId && typeof chatSignalsUnsub === "function") return;

    unsubscribeActiveChatSignals();
    listeningChatId = chatId;

    const { rtdb, ref, onChildAdded } = state.firebase;
    const chatSignalsRef = ref(rtdb, `p2p_signals/${chatId}`);

    chatSignalsUnsub = onChildAdded(chatSignalsRef, (snap) => {
      const val = snap.val();
      if (!val || typeof val !== "object") return;
      if (!state.user || val.toUid !== state.user.uid) return;
      if (val.status !== "offered") return;

      const tid = val.transferId || snap.key;
      const age = Date.now() - (Number(val.createdAt) || 0);
      if (age > STALE_OFFER_MS) {
        removeSignalNode(chatId, tid);
        return;
      }

      handleIncomingOffer(chatId, tid, val);
    });
  }

  /* --------------------------------------------------------------------------
     Lightweight Chat History Receipt Card (Zero File Bytes in Dexie)
     -------------------------------------------------------------------------- */
  async function saveP2PReceiptMessage(peerUid, info) {
    try {
      if (!db || !db.messages || !peerUid || !state.user) return;
      const now = typeof getAccurateNow === "function" ? getAccurateNow() : Date.now();
      const statusLabel = info.status === "completed"
        ? (info.direction === "out" ? "Sent via P2P" : "Received via P2P")
        : (info.status === "failed" ? "P2P Failed" : "P2P Cancelled");
      const preview = `P2P Drop · ${info.fileName} (${formatBytes(info.fileSize)}) · ${statusLabel}`;

      const msg = {
        chatUid: peerUid,
        clientMsgId: typeof makeClientId === "function" ? makeClientId() : `p2p_${now}_${Math.random().toString(36).slice(2, 7)}`,
        senderUid: info.direction === "out" ? state.user.uid : peerUid,
        type: "p2p_drop",
        text: preview,
        p2pMeta: {
          fileName: String(info.fileName || "file"),
          fileSize: Number(info.fileSize) || 0,
          status: String(info.status || "completed"),
          direction: String(info.direction || "out")
        },
        timestamp: now,
        status: "seen"
      };

      await db.messages.add(msg);

      try {
        const c = await db.contacts.get(peerUid);
        if (c) {
          c.lastMessage = preview;
          c.lastTimestamp = now;
          await db.contacts.put(c);
        }
        const memC = Array.isArray(state.contacts) ? state.contacts.find((x) => x && x.uid === peerUid) : null;
        if (memC) {
          memC.lastMessage = preview;
          memC.lastTimestamp = now;
        }
      } catch (_) {}

      if (state.activeChatUid === peerUid && typeof appendSingleMessageToDom === "function") {
        appendSingleMessageToDom(msg, { forceScroll: true });
      }
      if (typeof renderChatList === "function") renderChatList();
    } catch (err) {
      console.warn("saveP2PReceiptMessage error:", err);
    }
  }

  function renderP2PDropMessageContent(container, msg) {
    const meta = (msg && msg.p2pMeta) || {};
    const fileName = meta.fileName || "File";
    const fileSizeStr = formatBytes(meta.fileSize || 0);
    const isCompleted = meta.status === "completed";
    const isFailed = meta.status === "failed";
    const statusText = isCompleted
      ? (meta.direction === "out" ? "Original Sent" : "Original Saved")
      : (isFailed ? "Connection Failed" : "Cancelled");

    const iconSvg = isCompleted
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`;

    container.innerHTML = `
      <div class="p2p-receipt-card">
        <div class="p2p-receipt-ico" aria-hidden="true">${iconSvg}</div>
        <div class="p2p-receipt-body">
          <div class="p2p-receipt-name" title="${escapeHtml(fileName)}">${escapeHtml(fileName)}</div>
          <div class="p2p-receipt-meta">
            <span>${escapeHtml(fileSizeStr)}</span>
            <span class="p2p-receipt-pill">P2P · ${escapeHtml(statusText)}</span>
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     Dock UI Rendering (Waiting / Incoming / Connecting / Transferring)
     -------------------------------------------------------------------------- */
  function renderDock() {
    if (!dockEl) return;
    if (!session) {
      dockEl.innerHTML = "";
      dockEl.classList.add("hidden");
      return;
    }

    const s = session;
    const fileNameEsc = escapeHtml(s.fileName);
    const totalStr = formatBytes(s.fileSize);
    const badgeLabel = s.role === "sender" ? "P2P Drop" : "Incoming P2P";

    let subText = "";
    let actionsHtml = "";
    let progressHtml = "";

    if (s.phase === "waiting") {
      subText = `Waiting for accept · ${totalStr} · 0 B sent`;
      actionsHtml = `<button type="button" class="p2p-btn p2p-btn-cancel" data-p2p-act="cancel">Cancel</button>`;
    } else if (s.phase === "offered") {
      subText = `${escapeHtml(s.peerName || "Peer")} wants to send · ${totalStr}`;
      actionsHtml = `
        <button type="button" class="p2p-btn p2p-btn-decline" data-p2p-act="decline">Decline</button>
        <button type="button" class="p2p-btn p2p-btn-accept" data-p2p-act="accept">Accept</button>
      `;
    } else if (s.phase === "connecting") {
      subText = `Establishing direct P2P link · ${totalStr}`;
      actionsHtml = `<button type="button" class="p2p-btn p2p-btn-cancel" data-p2p-act="cancel">Cancel</button>`;
    } else if (s.phase === "transferring") {
      const pct = s.fileSize > 0 ? Math.min(100, (s.transferredBytes / s.fileSize) * 100) : 0;
      const verb = s.role === "sender" ? "Sending" : "Receiving";
      const speedStr = s.speedMBps > 0 ? `${s.speedMBps.toFixed(1)} MB/s` : "Calculating...";
      subText = `${verb} original quality`;
      actionsHtml = `<button type="button" class="p2p-btn p2p-btn-cancel" data-p2p-act="cancel">Cancel</button>`;
      progressHtml = `
        <div class="p2p-progress-wrap">
          <div class="p2p-progress-track">
            <div class="p2p-progress-fill" id="p2p-progress-fill" style="width:${pct.toFixed(1)}%"></div>
          </div>
          <div class="p2p-progress-stats">
            <span id="p2p-progress-bytes">${formatMB(s.transferredBytes)} / ${formatMB(s.fileSize)}</span>
            <span id="p2p-progress-speed">${speedStr} · ${Math.round(pct)}%</span>
          </div>
        </div>
      `;
    }

    dockEl.innerHTML = `
      <div class="p2p-card">
        <div class="p2p-card-top">
          <div class="p2p-card-icon" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
            </svg>
          </div>
          <div class="p2p-card-info">
            <div class="p2p-card-title-row">
              <span class="p2p-card-badge">${badgeLabel}</span>
              <span class="p2p-card-filename" title="${fileNameEsc}">${fileNameEsc}</span>
            </div>
            <div class="p2p-card-sub">
              <span>${subText}</span>
            </div>
          </div>
          <div class="p2p-card-actions">${actionsHtml}</div>
        </div>
        ${progressHtml}
      </div>
    `;

    syncDockVisibilityForActiveChat();

    const btnCancel = dockEl.querySelector('[data-p2p-act="cancel"]');
    if (btnCancel) btnCancel.addEventListener("click", () => cancelCurrentTransfer("Transfer cancelled."));

    const btnDecline = dockEl.querySelector('[data-p2p-act="decline"]');
    if (btnDecline) btnDecline.addEventListener("click", () => declineIncomingOffer());

    const btnAccept = dockEl.querySelector('[data-p2p-act="accept"]');
    if (btnAccept) btnAccept.addEventListener("click", () => acceptIncomingOffer());
  }

  function updateProgressUI(s) {
    if (!s || s !== session || !dockEl) return;
    const now = performance.now();
    if (now - s.lastUiUpdateAt < 100 && s.transferredBytes < s.fileSize) return;

    const dtSec = Math.max(0.05, (now - s.lastSpeedSampleAt) / 1000);
    const deltaBytes = s.transferredBytes - s.lastSpeedSampleBytes;
    if (dtSec >= 0.35) {
      const instantMBps = (deltaBytes / (1024 * 1024)) / dtSec;
      s.speedMBps = s.speedMBps > 0 ? (s.speedMBps * 0.65 + instantMBps * 0.35) : instantMBps;
      s.lastSpeedSampleAt = now;
      s.lastSpeedSampleBytes = s.transferredBytes;
    }
    s.lastUiUpdateAt = now;

    const pct = s.fileSize > 0 ? Math.min(100, (s.transferredBytes / s.fileSize) * 100) : 0;
    const fillEl = $("p2p-progress-fill");
    const bytesEl = $("p2p-progress-bytes");
    const speedEl = $("p2p-progress-speed");
    if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
    if (bytesEl) bytesEl.textContent = `${formatMB(s.transferredBytes)} / ${formatMB(s.fileSize)}`;
    if (speedEl) {
      const speedStr = s.speedMBps > 0 ? `${s.speedMBps.toFixed(1)} MB/s` : "Starting...";
      speedEl.textContent = `${speedStr} · ${Math.round(pct)}%`;
    }
  }

  /* --------------------------------------------------------------------------
     Session Teardown & OPFS Temp File Cleanup
     -------------------------------------------------------------------------- */
  async function cleanupOPFSTemp(s) {
    if (!s) return;
    try {
      if (s.opfsWritable) {
        const w = s.opfsWritable;
        s.opfsWritable = null;
        try { await w.abort(); } catch (_) {
          try { await w.close(); } catch (__) {}
        }
      }
      if (s.opfsRoot && s.opfsTempName) {
        const root = s.opfsRoot;
        const name = s.opfsTempName;
        s.opfsRoot = null;
        s.opfsTempName = null;
        try { await root.removeEntry(name); } catch (_) {}
      }
    } catch (_) {}
  }

  function detachSessionSignalListener(s) {
    if (s && typeof s.signalUnsub === "function") {
      try { s.signalUnsub(); } catch (_) {}
      s.signalUnsub = null;
    }
  }

  async function teardownSession(s, opts = {}) {
    if (!s || s.closed) return;
    s.closed = true;

    if (s.handshakeTimer) { clearTimeout(s.handshakeTimer); s.handshakeTimer = null; }
    if (s.connectTimer) { clearTimeout(s.connectTimer); s.connectTimer = null; }
    if (s.ackTimer) { clearTimeout(s.ackTimer); s.ackTimer = null; }

    detachSessionSignalListener(s);

    if (opts.notifyPeerCancel && s.dc && s.dc.readyState === "open") {
      try { s.dc.send(JSON.stringify({ __p2p_ctrl: "cancel" })); } catch (_) {}
    }

    if (s.dc) {
      try { s.dc.onopen = null; s.dc.onmessage = null; s.dc.onclose = null; s.dc.onerror = null; } catch (_) {}
      try { s.dc.close(); } catch (_) {}
      s.dc = null;
    }

    if (s.pc) {
      try { s.pc.onicecandidate = null; s.pc.oniceconnectionstatechange = null; s.pc.onconnectionstatechange = null; s.pc.ondatachannel = null; } catch (_) {}
      try { s.pc.close(); } catch (_) {}
      s.pc = null;
    }

    if (opts.removeSignal !== false) {
      removeSignalNode(s.chatId, s.transferId);
    }

    if (!opts.keepOpfs) {
      await cleanupOPFSTemp(s);
    }
    s.memoryChunks = null;

    if (session === s) {
      session = null;
      renderDock();
    }
  }

  async function failTransfer(s, reasonMsg, saveReceipt = true) {
    if (!s || s.closed) return;
    const peerUid = s.peerUid;
    const receiptInfo = {
      fileName: s.fileName,
      fileSize: s.fileSize,
      status: "failed",
      direction: s.role === "sender" ? "out" : "in"
    };
    await teardownSession(s, { removeSignal: true });
    safeToast(reasonMsg || P2P_FAIL_MSG);
    if (saveReceipt) {
      await saveP2PReceiptMessage(peerUid, receiptInfo);
    }
  }

  async function cancelCurrentTransfer(toastText) {
    const s = session;
    if (!s) return;
    const wasTransferring = s.phase === "transferring" || s.phase === "connecting";
    const peerUid = s.peerUid;
    const receiptInfo = {
      fileName: s.fileName,
      fileSize: s.fileSize,
      status: "cancelled",
      direction: s.role === "sender" ? "out" : "in"
    };
    await teardownSession(s, { removeSignal: true, notifyPeerCancel: true });
    if (toastText) safeToast(toastText);
    if (wasTransferring) {
      await saveP2PReceiptMessage(peerUid, receiptInfo);
    }
  }

  /* --------------------------------------------------------------------------
     WebRTC PeerConnection Factory (Free Google STUN Only)
     -------------------------------------------------------------------------- */
  function createPeerConnection(s, iceOutKey) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    s.pc = pc;
    s.pendingIce = [];
    s.remoteDescSet = false;
    s.processedIceKeys = new Set();

    pc.onicecandidate = (ev) => {
      if (!ev.candidate || s.closed || s.signalDeleted) return;
      if (!state.firebase) return;
      try {
        const { rtdb, ref, push, set } = state.firebase;
        const candRef = push(ref(rtdb, `p2p_signals/${s.chatId}/${s.transferId}/${iceOutKey}`));
        set(candRef, ev.candidate.toJSON()).catch(() => {});
      } catch (_) {}
    };

    const handleStateChange = () => {
      if (s.closed || s.completed) return;
      const iceState = pc.iceConnectionState;
      const connState = pc.connectionState;
      if (iceState === "failed" || connState === "failed") {
        failTransfer(s, P2P_FAIL_MSG, true);
      } else if ((iceState === "disconnected" || connState === "disconnected") && s.phase === "transferring") {
        // Give brief 4s grace for transient jitter, then fail cleanly
        setTimeout(() => {
          if (s.closed || s.completed || !s.pc) return;
          if (s.pc.iceConnectionState === "disconnected" || s.pc.iceConnectionState === "failed" || s.pc.connectionState === "failed") {
            failTransfer(s, P2P_FAIL_MSG, true);
          }
        }, 4000);
      }
    };

    pc.oniceconnectionstatechange = handleStateChange;
    pc.onconnectionstatechange = handleStateChange;

    return pc;
  }

  async function ingestRemoteIceCandidates(s, iceMap) {
    if (!iceMap || typeof iceMap !== "object" || !s.pc || s.closed) return;
    for (const [key, cand] of Object.entries(iceMap)) {
      if (!cand || s.processedIceKeys.has(key)) continue;
      s.processedIceKeys.add(key);
      if (s.remoteDescSet) {
        try { await s.pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (_) {}
      } else {
        s.pendingIce.push(cand);
      }
    }
  }

  async function flushPendingIce(s) {
    if (!s.pc || s.closed || !Array.isArray(s.pendingIce)) return;
    const list = s.pendingIce.splice(0, s.pendingIce.length);
    for (const cand of list) {
      try { await s.pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (_) {}
    }
  }

  /* --------------------------------------------------------------------------
     SENDER FLOW
     -------------------------------------------------------------------------- */
  function openFilePicker() {
    if (session) {
      safeToast("A P2P transfer is already in progress.");
      return;
    }
    const contact = getActiveContact();
    if (isGroupOrInvalidChatUid(state.activeChatUid, contact)) {
      safeToast("P2P Drop is only available in 1-on-1 chats.");
      return;
    }
    if (state.mode !== "firebase" || !state.firebase || !state.user) {
      safeToast("Sign in online to use P2P Original Drop.");
      return;
    }
    if (String(state.activeChatUid).startsWith("demo_")) {
      safeToast("P2P Drop requires a real online peer.");
      return;
    }
    if (!fileInput) return;
    fileInput.value = "";
    fileInput.click();
  }

  async function handleFileSelected(file) {
    if (!file) return;

    // Strict 500 MB check on sender side
    if (file.size > MAX_FILE_SIZE) {
      safeToast("File too large! Maximum P2P Original Drop size is 500 MB.");
      return;
    }
    if (file.size <= 0) {
      safeToast("Cannot send an empty file.");
      return;
    }

    const peerUid = state.activeChatUid;
    const contact = getActiveContact();
    if (isGroupOrInvalidChatUid(peerUid, contact)) {
      safeToast("P2P Drop is only available in 1-on-1 chats.");
      return;
    }
    if (!state.firebase || !state.user) {
      safeToast("Firebase signaling is offline.");
      return;
    }

    const chatId = getP2PChatId(state.user.uid, peerUid);
    const transferId = `p2p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const peerName = contact && typeof getContactDisplayName === "function"
      ? getContactDisplayName(contact)
      : "Peer";

    const s = {
      role: "sender",
      phase: "waiting",
      chatId,
      transferId,
      peerUid,
      peerName,
      file,
      fileName: file.name || "file",
      fileSize: file.size,
      fileType: file.type || "application/octet-stream",
      transferredBytes: 0,
      speedMBps: 0,
      lastUiUpdateAt: 0,
      lastSpeedSampleAt: performance.now(),
      lastSpeedSampleBytes: 0,
      pc: null,
      dc: null,
      signalUnsub: null,
      signalDeleted: false,
      offerSent: false,
      answerApplied: false,
      completed: false,
      closed: false,
      handshakeTimer: null,
      connectTimer: null,
      ackTimer: null
    };
    session = s;
    renderDock();

    try {
      const { set, onValue, onDisconnect } = state.firebase;
      const sRef = getSignalRef(chatId, transferId);

      // Register auto-cleanup on disconnect BEFORE writing metadata
      try { await onDisconnect(sRef).remove(); } catch (_) {}

      // Write ONLY lightweight metadata (zero file bytes!)
      await set(sRef, {
        transferId,
        fromUid: state.user.uid,
        fromName: state.user.displayName || state.user.username || "Someone",
        toUid: peerUid,
        fileName: s.fileName,
        fileSize: s.fileSize,
        fileType: s.fileType,
        status: "offered",
        createdAt: Date.now()
      });

      // 60-second auto-cancel timeout if receiver does not respond
      s.handshakeTimer = setTimeout(() => {
        if (s.closed || s.phase !== "waiting") return;
        teardownSession(s, { removeSignal: true });
        safeToast("P2P Drop timed out (no response in 60s).");
      }, HANDSHAKE_TIMEOUT_MS);

      // Listen for receiver Accept / Decline / Answer / ICE
      s.signalUnsub = onValue(sRef, async (snap) => {
        if (s.closed || s.signalDeleted) return;
        const val = snap.val();
        if (!val) {
          // Node was removed by peer before DataChannel opened
          if (s.phase === "waiting" || s.phase === "connecting") {
            await teardownSession(s, { removeSignal: false });
            safeToast("Transfer declined or cancelled by peer.");
          }
          return;
        }

        if (val.status === "declined") {
          await teardownSession(s, { removeSignal: true });
          safeToast(`${s.peerName} declined the file transfer.`);
          return;
        }

        if (val.status === "accepted" && !s.offerSent) {
          s.offerSent = true;
          if (s.handshakeTimer) { clearTimeout(s.handshakeTimer); s.handshakeTimer = null; }
          await startSenderWebRTC(s);
          return;
        }

        if (val.answer && !s.answerApplied && s.pc) {
          s.answerApplied = true;
          try {
            await s.pc.setRemoteDescription(new RTCSessionDescription(val.answer));
            s.remoteDescSet = true;
            await flushPendingIce(s);
          } catch (err) {
            console.warn("P2P setRemoteDescription(answer) error:", err);
            failTransfer(s, P2P_FAIL_MSG, true);
          }
        }

        if (val.receiverIce && s.pc) {
          await ingestRemoteIceCandidates(s, val.receiverIce);
        }
      });
    } catch (err) {
      console.error("P2P offer error:", err);
      await teardownSession(s, { removeSignal: true });
      safeToast("Could not send P2P offer. Check your connection.");
    }
  }

  async function startSenderWebRTC(s) {
    if (s.closed) return;
    s.phase = "connecting";
    renderDock();

    s.connectTimer = setTimeout(() => {
      if (s.closed || s.phase === "transferring" || s.completed) return;
      failTransfer(s, P2P_FAIL_MSG, true);
    }, CONNECT_TIMEOUT_MS);

    try {
      const pc = createPeerConnection(s, "senderIce");
      const dc = pc.createDataChannel("p2p-drop", { ordered: true });
      dc.binaryType = "arraybuffer";
      dc.bufferedAmountLowThreshold = BUFFER_LOW_THRESHOLD;
      s.dc = dc;

      dc.onopen = () => {
        if (s.closed) return;
        if (s.connectTimer) { clearTimeout(s.connectTimer); s.connectTimer = null; }

        // Immediately delete Firebase RTDB signaling node now that P2P tunnel is open
        s.signalDeleted = true;
        detachSessionSignalListener(s);
        removeSignalNode(s.chatId, s.transferId);

        s.phase = "transferring";
        s.lastSpeedSampleAt = performance.now();
        s.lastSpeedSampleBytes = 0;
        renderDock();

        streamFileOverDataChannel(s);
      };

      dc.onmessage = async (ev) => {
        if (s.closed || typeof ev.data !== "string") return;
        try {
          const ctrl = JSON.parse(ev.data);
          if (ctrl && ctrl.__p2p_ctrl === "ack") {
            s.completed = true;
            if (s.ackTimer) { clearTimeout(s.ackTimer); s.ackTimer = null; }
            const peerUid = s.peerUid;
            const info = { fileName: s.fileName, fileSize: s.fileSize, status: "completed", direction: "out" };
            await teardownSession(s, { removeSignal: false });
            safeToast(`Sent "${info.fileName}" in original quality!`);
            await saveP2PReceiptMessage(peerUid, info);
          } else if (ctrl && ctrl.__p2p_ctrl === "cancel") {
            const peerUid = s.peerUid;
            const info = { fileName: s.fileName, fileSize: s.fileSize, status: "cancelled", direction: "out" };
            await teardownSession(s, { removeSignal: false });
            safeToast(`${s.peerName} cancelled the transfer.`);
            await saveP2PReceiptMessage(peerUid, info);
          }
        } catch (_) {}
      };

      dc.onerror = () => {
        if (!s.closed && !s.completed) failTransfer(s, P2P_FAIL_MSG, true);
      };

      dc.onclose = () => {
        if (!s.closed && !s.completed) failTransfer(s, P2P_FAIL_MSG, true);
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const { update } = state.firebase;
      const sRef = getSignalRef(s.chatId, s.transferId);
      await update(sRef, {
        offer: { type: offer.type, sdp: offer.sdp }
      });
    } catch (err) {
      console.error("P2P sender WebRTC error:", err);
      failTransfer(s, P2P_FAIL_MSG, true);
    }
  }

  function waitForBufferDrain(dc, s) {
    return new Promise((resolve) => {
      if (!dc || s.closed || dc.readyState !== "open" || dc.bufferedAmount <= BUFFER_LOW_THRESHOLD) {
        resolve();
        return;
      }
      const onLow = () => {
        cleanup();
        resolve();
      };
      const onClose = () => {
        cleanup();
        resolve();
      };
      const timer = setInterval(() => {
        if (s.closed || !dc || dc.readyState !== "open" || dc.bufferedAmount <= BUFFER_LOW_THRESHOLD) {
          cleanup();
          resolve();
        }
      }, 60);
      function cleanup() {
        clearInterval(timer);
        try { dc.removeEventListener("bufferedamountlow", onLow); } catch (_) {}
        try { dc.removeEventListener("close", onClose); } catch (_) {}
      }
      dc.addEventListener("bufferedamountlow", onLow, { once: true });
      dc.addEventListener("close", onClose, { once: true });
    });
  }

  async function streamFileOverDataChannel(s) {
    const dc = s.dc;
    const file = s.file;
    let offset = 0;

    try {
      while (offset < file.size) {
        if (s.closed || !dc || dc.readyState !== "open") return;

        // Backpressure control: pause if bufferedAmount exceeds 1 MB
        if (dc.bufferedAmount > BUFFER_HIGH_WATERMARK) {
          await waitForBufferDrain(dc, s);
          if (s.closed || !dc || dc.readyState !== "open") return;
        }

        const slice = file.slice(offset, offset + CHUNK_SIZE);
        const buf = await slice.arrayBuffer();
        if (s.closed || !dc || dc.readyState !== "open") return;

        dc.send(buf);
        offset += buf.byteLength;
        s.transferredBytes = offset;
        updateProgressUI(s);
      }

      // Wait for buffer to drain before sending EOF control frame
      if (dc.bufferedAmount > 0) {
        await waitForBufferDrain(dc, s);
      }
      if (s.closed || !dc || dc.readyState !== "open") return;

      dc.send(JSON.stringify({ __p2p_ctrl: "eof", totalBytes: file.size }));

      // Wait for receiver ACK (with 8s fallback if ACK packet is lost after full send)
      s.ackTimer = setTimeout(async () => {
        if (s.closed || s.completed) return;
        s.completed = true;
        const peerUid = s.peerUid;
        const info = { fileName: s.fileName, fileSize: s.fileSize, status: "completed", direction: "out" };
        await teardownSession(s, { removeSignal: false });
        safeToast(`Sent "${info.fileName}" in original quality!`);
        await saveP2PReceiptMessage(peerUid, info);
      }, 8000);
    } catch (err) {
      console.error("P2P chunk stream error:", err);
      if (!s.closed && !s.completed) {
        failTransfer(s, P2P_FAIL_MSG, true);
      }
    }
  }

  /* --------------------------------------------------------------------------
     RECEIVER FLOW
     -------------------------------------------------------------------------- */
  async function handleIncomingOffer(chatId, transferId, data) {
    // Ignore if already handling this transfer or another transfer is active
    if (session && session.transferId === transferId) return;
    if (session) return;

    const fileSize = Number(data.fileSize) || 0;
    const fileName = String(data.fileName || "file");

    // Strict 500 MB check on receiver side
    if (fileSize <= 0 || fileSize > MAX_FILE_SIZE) {
      try {
        const { update } = state.firebase;
        const sRef = getSignalRef(chatId, transferId);
        await update(sRef, { status: "declined" }).catch(() => {});
      } catch (_) {}
      setTimeout(() => removeSignalNode(chatId, transferId), 400);
      safeToast("Blocked incoming P2P file: exceeds 500 MB limit.");
      return;
    }

    const s = {
      role: "receiver",
      phase: "offered",
      chatId,
      transferId,
      peerUid: data.fromUid,
      peerName: data.fromName || "Peer",
      fileName,
      fileSize,
      fileType: data.fileType || "application/octet-stream",
      transferredBytes: 0,
      speedMBps: 0,
      lastUiUpdateAt: 0,
      lastSpeedSampleAt: performance.now(),
      lastSpeedSampleBytes: 0,
      pc: null,
      dc: null,
      signalUnsub: null,
      signalDeleted: false,
      offerApplied: false,
      completed: false,
      closed: false,
      useOpfs: false,
      opfsRoot: null,
      opfsHandle: null,
      opfsWritable: null,
      opfsTempName: null,
      memoryChunks: null,
      writeQueue: Promise.resolve(),
      handshakeTimer: null,
      connectTimer: null
    };

    session = s;
    renderDock();

    // 60-second auto-cancel if receiver ignores the prompt
    s.handshakeTimer = setTimeout(() => {
      if (s.closed || s.phase !== "offered") return;
      teardownSession(s, { removeSignal: true });
    }, HANDSHAKE_TIMEOUT_MS);

    // Watch if sender cancels before we accept
    const { onValue } = state.firebase;
    const sRef = getSignalRef(chatId, transferId);
    s.signalUnsub = onValue(sRef, async (snap) => {
      if (s.closed || s.signalDeleted) return;
      const val = snap.val();
      if (!val) {
        if (s.phase === "offered" || s.phase === "connecting") {
          await teardownSession(s, { removeSignal: false });
          safeToast("Sender cancelled the P2P transfer.");
        }
        return;
      }

      if (s.phase === "connecting" && val.offer && !s.offerApplied && s.pc) {
        s.offerApplied = true;
        try {
          await s.pc.setRemoteDescription(new RTCSessionDescription(val.offer));
          s.remoteDescSet = true;
          await flushPendingIce(s);

          const answer = await s.pc.createAnswer();
          await s.pc.setLocalDescription(answer);

          const { update } = state.firebase;
          await update(sRef, {
            answer: { type: answer.type, sdp: answer.sdp }
          });
        } catch (err) {
          console.error("P2P receiver answer error:", err);
          failTransfer(s, P2P_FAIL_MSG, true);
        }
      }

      if (s.phase === "connecting" && val.senderIce && s.pc) {
        await ingestRemoteIceCandidates(s, val.senderIce);
      }
    });
  }

  async function declineIncomingOffer() {
    const s = session;
    if (!s || s.role !== "receiver") return;
    try {
      const { update } = state.firebase;
      const sRef = getSignalRef(s.chatId, s.transferId);
      await update(sRef, { status: "declined" }).catch(() => {});
    } catch (_) {}
    const { chatId, transferId } = s;
    await teardownSession(s, { removeSignal: false });
    setTimeout(() => removeSignalNode(chatId, transferId), 500);
    safeToast("P2P transfer declined.");
  }

  async function prepareReceiverStorage(s) {
    if (supportsOPFS()) {
      try {
        const root = await navigator.storage.getDirectory();
        const tmpName = `p2p_tmp_${s.transferId}`;
        const handle = await root.getFileHandle(tmpName, { create: true });
        if (typeof handle.createWritable === "function") {
          const writable = await handle.createWritable();
          s.useOpfs = true;
          s.opfsRoot = root;
          s.opfsHandle = handle;
          s.opfsWritable = writable;
          s.opfsTempName = tmpName;
          return true;
        }
        // Clean up unused handle if createWritable is missing (e.g. older Safari)
        try { await root.removeEntry(tmpName); } catch (_) {}
      } catch (err) {
        console.warn("OPFS unavailable, falling back to memory Blob:", err);
      }
    }

    // Fallback: in-memory Blob capped at 150 MB to prevent mobile browser RAM crash
    if (s.fileSize > MEMORY_FALLBACK_MAX_SIZE) {
      safeToast("Browser lacks OPFS disk streaming — max 150 MB supported on this browser.");
      return false;
    }
    s.useOpfs = false;
    s.memoryChunks = [];
    return true;
  }

  async function acceptIncomingOffer() {
    const s = session;
    if (!s || s.role !== "receiver" || s.phase !== "offered") return;

    // Double-check strict 500 MB limit
    if (s.fileSize > MAX_FILE_SIZE) {
      await declineIncomingOffer();
      safeToast("Blocked incoming P2P file: exceeds 500 MB limit.");
      return;
    }

    if (s.handshakeTimer) { clearTimeout(s.handshakeTimer); s.handshakeTimer = null; }

    const storageReady = await prepareReceiverStorage(s);
    if (!storageReady) {
      await declineIncomingOffer();
      return;
    }

    s.phase = "connecting";
    renderDock();

    s.connectTimer = setTimeout(() => {
      if (s.closed || s.phase === "transferring" || s.completed) return;
      failTransfer(s, P2P_FAIL_MSG, true);
    }, CONNECT_TIMEOUT_MS);

    try {
      const pc = createPeerConnection(s, "receiverIce");

      pc.ondatachannel = (ev) => {
        if (s.closed) return;
        const dc = ev.channel;
        dc.binaryType = "arraybuffer";
        s.dc = dc;

        dc.onopen = () => {
          if (s.closed) return;
          if (s.connectTimer) { clearTimeout(s.connectTimer); s.connectTimer = null; }

          // Immediately delete Firebase RTDB signaling node now that P2P tunnel is open
          s.signalDeleted = true;
          detachSessionSignalListener(s);
          removeSignalNode(s.chatId, s.transferId);

          s.phase = "transferring";
          s.lastSpeedSampleAt = performance.now();
          s.lastSpeedSampleBytes = 0;
          renderDock();
        };

        dc.onmessage = (msgEv) => {
          if (s.closed) return;
          const payload = msgEv.data;

          if (typeof payload === "string") {
            try {
              const ctrl = JSON.parse(payload);
              if (ctrl && ctrl.__p2p_ctrl === "eof") {
                s.writeQueue = s.writeQueue.then(() => finalizeReceiverDownload(s));
              } else if (ctrl && ctrl.__p2p_ctrl === "cancel") {
                const peerUid = s.peerUid;
                const info = { fileName: s.fileName, fileSize: s.fileSize, status: "cancelled", direction: "in" };
                teardownSession(s, { removeSignal: false }).then(() => {
                  safeToast(`${s.peerName} cancelled the transfer.`);
                  saveP2PReceiptMessage(peerUid, info);
                });
              }
            } catch (_) {}
            return;
          }

          // Binary chunk: serialize writes so OPFS chunks are strictly ordered
          s.writeQueue = s.writeQueue.then(async () => {
            if (s.closed) return;
            const buf = payload instanceof ArrayBuffer
              ? payload
              : (payload && typeof payload.arrayBuffer === "function" ? await payload.arrayBuffer() : null);
            if (!buf) return;

            const nextTotal = s.transferredBytes + buf.byteLength;
            // Hard safety guard: never accept more than MAX_FILE_SIZE (500 MB)
            if (nextTotal > MAX_FILE_SIZE) {
              await failTransfer(s, "Transfer aborted: incoming data exceeded 500 MB limit.", true);
              return;
            }

            if (s.useOpfs && s.opfsWritable) {
              await s.opfsWritable.write(buf);
            } else if (s.memoryChunks) {
              if (nextTotal > MEMORY_FALLBACK_MAX_SIZE) {
                await failTransfer(s, "Transfer aborted: exceeded 150 MB memory fallback limit.", true);
                return;
              }
              s.memoryChunks.push(buf);
            }

            s.transferredBytes = nextTotal;
            updateProgressUI(s);
          }).catch((err) => {
            console.error("P2P receiver write error:", err);
            if (!s.closed && !s.completed) {
              failTransfer(s, "Storage write failed during P2P transfer.", true);
            }
          });
        };

        dc.onerror = () => {
          if (!s.closed && !s.completed) failTransfer(s, P2P_FAIL_MSG, true);
        };

        dc.onclose = () => {
          if (!s.closed && !s.completed) failTransfer(s, P2P_FAIL_MSG, true);
        };
      };

      const { update, onDisconnect } = state.firebase;
      const sRef = getSignalRef(s.chatId, s.transferId);
      try { await onDisconnect(sRef).remove(); } catch (_) {}
      await update(sRef, { status: "accepted" });
    } catch (err) {
      console.error("P2P receiver accept error:", err);
      failTransfer(s, P2P_FAIL_MSG, true);
    }
  }

  async function finalizeReceiverDownload(s) {
    if (s.closed || s.completed) return;
    s.completed = true;

    // Notify sender that all bytes were received cleanly
    if (s.dc && s.dc.readyState === "open") {
      try { s.dc.send(JSON.stringify({ __p2p_ctrl: "ack" })); } catch (_) {}
    }

    let downloadBlob = null;
    try {
      if (s.useOpfs && s.opfsWritable && s.opfsHandle) {
        await s.opfsWritable.close();
        s.opfsWritable = null;
        downloadBlob = await s.opfsHandle.getFile();
      } else if (s.memoryChunks) {
        downloadBlob = new Blob(s.memoryChunks, { type: s.fileType || "application/octet-stream" });
        s.memoryChunks = null;
      }

      if (downloadBlob) {
        const url = URL.createObjectURL(downloadBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = s.fileName || "niribili-file";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();

        // Revoke object URL and delete temporary OPFS file shortly after download triggers
        const opfsRoot = s.opfsRoot;
        const opfsTempName = s.opfsTempName;
        s.opfsRoot = null;
        s.opfsTempName = null;
        setTimeout(async () => {
          try { URL.revokeObjectURL(url); } catch (_) {}
          if (opfsRoot && opfsTempName) {
            try { await opfsRoot.removeEntry(opfsTempName); } catch (_) {}
          }
        }, 12000);
      }
    } catch (err) {
      console.error("P2P finalize download error:", err);
      safeToast("File received, but automatic download could not be triggered.");
    }

    const peerUid = s.peerUid;
    const info = { fileName: s.fileName, fileSize: s.fileSize, status: "completed", direction: "in" };

    // Small delay so ACK flushes before closing DataChannel
    setTimeout(async () => {
      await teardownSession(s, { removeSignal: false, keepOpfs: true });
      safeToast(`Received "${info.fileName}" in original quality!`);
      await saveP2PReceiptMessage(peerUid, info);
    }, 150);
  }

  /* --------------------------------------------------------------------------
     Event Listeners & Lifecycle Hooks
     -------------------------------------------------------------------------- */
  if (p2pBtn) {
    p2pBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openFilePicker();
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (file) handleFileSelected(file);
    });
  }

  if (els.composerInput) {
    els.composerInput.addEventListener("input", () => syncP2PDropButton());
    els.composerInput.addEventListener("change", () => syncP2PDropButton());
  }

  if (els.composerForm) {
    els.composerForm.addEventListener("submit", () => {
      setTimeout(() => syncP2PDropButton(), 0);
    });
  }

  // Cleanup on tab close / reload
  window.addEventListener("beforeunload", () => {
    if (session) {
      const s = session;
      if (!s.signalDeleted) {
        removeSignalNode(s.chatId, s.transferId);
      }
      if (s.dc && s.dc.readyState === "open") {
        try { s.dc.send(JSON.stringify({ __p2p_ctrl: "cancel" })); } catch (_) {}
      }
      try { if (s.dc) s.dc.close(); } catch (_) {}
      try { if (s.pc) s.pc.close(); } catch (_) {}
      if (s.opfsRoot && s.opfsTempName) {
        try { s.opfsRoot.removeEntry(s.opfsTempName).catch(() => {}); } catch (_) {}
      }
    }
  });

  function stopP2PDropListeners() {
    unsubscribeActiveChatSignals();
    if (session) {
      teardownSession(session, { removeSignal: true });
    }
  }

  // Expose minimal cross-module hooks matching Niribili conventions
  window.syncP2PDropButton = syncP2PDropButton;
  window.stopP2PDropListeners = stopP2PDropListeners;
  window.renderP2PDropMessageContent = renderP2PDropMessageContent;
  window.NiribiliP2PDrop = {
    MAX_FILE_SIZE,
    MEMORY_FALLBACK_MAX_SIZE,
    CHUNK_SIZE,
    syncButton: syncP2PDropButton,
    cancel: () => cancelCurrentTransfer("Transfer cancelled."),
    stop: stopP2PDropListeners
  };

  // Initial sync
  syncP2PDropButton();

  return {
    syncP2PDropButton,
    stopP2PDropListeners,
    renderP2PDropMessageContent
  };
}
