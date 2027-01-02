// Niribili Messaging & Post-Office Sync Engine (Receipts, Reactions, Edits, Unsend, Pins, Requests, Send/Ingest, Blocking)

export function initNiribiliMessaging(deps) {
  const {
    $,
    CHAT_THEMES,
    SAVED_CHAT_UID,
    appendSingleMessageToDom,
    appendTextWithCustomEmojis,
    applyChatBubbleTheme,
    cancelEditingMessage,
    cancelReplyingToMessage,
    clearDeletedChatTombstone,
    clearMyTyping,
    db,
    decryptFromPeer,
    els,
    encodeSharedContactMessage,
    encryptForPeer,
    formatDateLabel,
    formatDeletedDateTime,
    formatReactionChatListPreview,
    formatReactionNotifBody,
    formatSharedContactPreview,
    formatTime,
    getAccurateNow,
    getContactDisplayName,
    getInitials,
    getMonotonicChatTimestamp,
    isMuteAllEnabled,
    jumpToMessageBubble,
    loadMessages,
    makeClientId,
    markPeerLiveActivity,
    normalizeReactionKey,
    openChat,
    patchMessageStatusInDom,
    playNotificationPing,
    pushControlEnvelope,
    refreshContacts,
    refreshPeerProfilePage,
    renderChatList,
    resolveUserForContactShare,
    scheduleCloudAutoBackup,
    showToast,
    state,
    updateDbStats
  } = deps;

    const STATUS_RANK = { failed: -1, sending: 0, sent: 1, delivered: 2, seen: 3 };

    // Monotonic status upgrade: prevents race conditions where 'sent' overwrites 'delivered'/'seen'
    async function upgradeMessageStatus(clientMsgId, nextStatus, receiptTimestamp = 0) {
      const msg = await db.messages.where("clientMsgId").equals(clientMsgId).first();
      if (!msg) return false;
      const curRank = STATUS_RANK[msg.status] ?? 0;
      const nextRank = STATUS_RANK[nextStatus] ?? 0;
      if (nextStatus === "failed" || nextRank > curRank) {
        const nowTs = Number(receiptTimestamp) || getAccurateNow();
        const patch = { status: nextStatus };
        if (nextStatus === "seen") {
          patch.seenAt = msg.seenAt || nowTs;
          if (!msg.deliveredAt) patch.deliveredAt = nowTs;
        } else if (nextStatus === "delivered") {
          patch.deliveredAt = msg.deliveredAt || nowTs;
        }
        await db.messages.where("clientMsgId").equals(clientMsgId).modify(patch);
        if (Array.isArray(state.messages)) {
          const mem = state.messages.find((m) => m && m.clientMsgId === clientMsgId);
          if (mem) Object.assign(mem, patch);
        }
        try {
          const escId = (typeof CSS !== "undefined" && CSS.escape)
            ? CSS.escape(clientMsgId)
            : String(clientMsgId).replace(/"/g, '\\"');
          const bubbleEl = document.querySelector(`.msg-bubble[data-msg-id="${escId}"]`);
          const rowEl = bubbleEl && bubbleEl.closest ? bubbleEl.closest(".msg-row") : null;
          if (rowEl) {
            rowEl.dataset.msgStatus = nextStatus;
            if (patch.seenAt) rowEl.dataset.seenAt = String(patch.seenAt);
            if (patch.deliveredAt) rowEl.dataset.deliveredAt = String(patch.deliveredAt);
          }
        } catch {}
        if (msg.chatUid && state.user && msg.senderUid === state.user.uid && typeof window.updateChatListOutStatus === "function") {
          window.updateChatListOutStatus(msg.chatUid, clientMsgId, nextStatus, msg.timestamp || 0);
        }
        return true;
      }
      return false;
    }

    function isChatCurrentlyViewed(senderUid) {
      if (document.hidden) return false;
      if (!senderUid || state.activeChatUid !== senderUid) return false;
      if (!els.activeChat || els.activeChat.classList.contains("hidden")) return false;
      if (window.innerWidth <= 768 && els.viewApp.getAttribute("data-mobile-view") !== "chat") {
        return false;
      }
      return true;
    }

    // Handle delivered / seen receipts sent back by the receiver
    async function handleIncomingReceipt(env) {
      const rawIds = env.targetMsgIds
        ? (Array.isArray(env.targetMsgIds) ? env.targetMsgIds : Object.values(env.targetMsgIds))
        : (env.targetMsgId ? [env.targetMsgId] : []);
      if (rawIds.length === 0) return;

      const receiptTs = Number(env.timestamp) || getAccurateNow();
      for (const id of rawIds) {
        const updated = await upgradeMessageStatus(id, env.receiptType, receiptTs);
        if (updated && state.activeChatUid === env.senderUid) {
          patchMessageStatusInDom(id, env.receiptType);
        }
      }
    }

    // Handle incoming reaction toggle + Messenger-style reaction notification
    async function handleIncomingReaction(env) {
      if (!env.targetMsgId) return;
      const msg = await db.messages.where("clientMsgId").equals(env.targetMsgId).first();
      if (!msg) return;

      const reactions = { ...(msg.reactions || {}) };
      const prevEmoji = reactions[env.senderUid] || "";
      if (env.emoji) {
        reactions[env.senderUid] = env.emoji;
      } else {
        delete reactions[env.senderUid];
      }

      const targetChatUid = env.groupId || env.senderUid;
      await db.messages.where("clientMsgId").equals(env.targetMsgId).modify({ reactions });
      if (state.activeChatUid === targetChatUid) {
        await loadMessages(targetChatUid);
      }

      // Update Home Chat List preview (Messenger style: "Reacted ❤️ to your message") + floating banner
      const isNewReaction = Boolean(env.emoji) && env.emoji !== prevEmoji;
      const isMyMessage = Boolean(state.user && msg.senderUid === state.user.uid);
      const isFromOther = Boolean(state.user && env.senderUid && env.senderUid !== state.user.uid);
      const chatContact = await db.contacts.get(targetChatUid);
      const isGrp = Boolean(env.groupId || String(targetChatUid).startsWith("grp_") || (chatContact && chatContact.isGroup));

      let reactorName = env.senderName || "";
      let reactorPhoto = env.senderPhoto || "";
      if (isGrp && chatContact && Array.isArray(chatContact.groupMembers)) {
        const member = chatContact.groupMembers.find((m) => m && m.uid === env.senderUid);
        if (member) {
          if (!reactorName) reactorName = member.displayName || member.username || "Member";
          if (!reactorPhoto) reactorPhoto = member.photoURL || "";
        }
      } else if (chatContact) {
        if (!reactorName) reactorName = getContactDisplayName(chatContact);
        if (!reactorPhoto) reactorPhoto = chatContact.photoURL || "";
      }
      if (!reactorName) reactorName = "Someone";

      if (isNewReaction && isFromOther && chatContact) {
        const reactTs = Math.max(getAccurateNow(), (Number(chatContact.lastMessageAt) || 0) + 1);
        const listPreview = formatReactionChatListPreview(env.emoji, msg, {
          byMe: false,
          isGroup: isGrp,
          isMyMessage,
          reactorName
        });
        if (typeof window.clearChatListOutStatus === "function") {
          window.clearChatListOutStatus(targetChatUid);
        }
        await db.contacts.update(targetChatUid, {
          lastMessage: listPreview,
          lastMessageAt: reactTs,
          lastMsgFromMe: false,
          lastOutStatus: "",
          lastPreviewIsReaction: true
        });
        scheduleRefreshContacts();
      } else if (!env.emoji && chatContact && chatContact.lastPreviewIsReaction) {
        await syncContactLastMessage(targetChatUid);
        scheduleRefreshContacts();
      }

      if (isNewReaction && isMyMessage && isFromOther && !isChatCurrentlyViewed(targetChatUid)) {
        const isMuted = Boolean(chatContact && chatContact.muted);
        if (!isMuted && !isMuteAllEnabled()) {
          const bodyText = formatReactionNotifBody(env.emoji, msg, { rich: true });
          playNotificationPing();
          if (typeof window.showInChatIncomingBanner === "function") {
            window.showInChatIncomingBanner({
              chatUid: targetChatUid,
              title: isGrp ? ((chatContact && chatContact.displayName) || "Group") : reactorName,
              subtitle: isGrp ? reactorName : "",
              text: bodyText,
              photoURL: isGrp ? ((chatContact && chatContact.photoURL) || reactorPhoto) : reactorPhoto,
              isGroup: isGrp
            });
          } else {
            showToast(`${reactorName}: ${bodyText}`);
          }
        }
      }
    }

    // Handle incoming message edit from peer
    async function handleIncomingEdit(rawEnv) {
      const env = rawEnv && rawEnv.e2ee ? await decryptFromPeer(rawEnv) : rawEnv;
      if (!env || !env.targetMsgId || typeof env.text !== "string") return;
      const msg = await db.messages.where("clientMsgId").equals(env.targetMsgId).first();
      if (!msg || msg.senderUid !== env.senderUid) return;
      const targetChatUid = env.groupId || env.senderUid;
      if (msg.chatUid !== targetChatUid) return;

      await db.messages.where("clientMsgId").equals(env.targetMsgId).modify({
        text: env.text,
        edited: true
      });
      await syncContactLastMessage(targetChatUid);
      await refreshContacts();
      if (state.activeChatUid === targetChatUid) {
        await loadMessages(targetChatUid);
      }
    }

    // Scrub quoted reply snapshots whenever an original message is unsent
    async function scrubRepliesForUnsentMessage(chatUid, targetClientMsgId) {
      if (!chatUid || !targetClientMsgId) return;
      if (state.replyingToMsg && state.replyingToMsg.clientMsgId === targetClientMsgId) {
        cancelReplyingToMessage();
      }
      try {
        const chatMsgs = await db.messages.where("chatUid").equals(chatUid).toArray();
        const affected = chatMsgs.filter((m) => m && m.replyTo && m.replyTo.clientMsgId === targetClientMsgId);
        for (const replyMsg of affected) {
          await db.messages.update(replyMsg.id, {
            replyTo: {
              clientMsgId: replyMsg.replyTo.clientMsgId,
              senderName: replyMsg.replyTo.senderName || "",
              text: "Message unsent",
              unsent: true
            }
          });
        }
      } catch (err) {
        console.warn("Scrub unsent replies error:", err);
      }
    }

    // Handle incoming unsend from peer (replace with unsent tombstone)
    async function handleIncomingUnsend(env) {
      if (!env.targetMsgId) return;
      const msg = await db.messages.where("clientMsgId").equals(env.targetMsgId).first();
      if (!msg || msg.senderUid !== env.senderUid) return;
      const targetChatUid = env.groupId || env.senderUid;
      if (msg.chatUid !== targetChatUid) return;

      await db.messages.where("clientMsgId").equals(env.targetMsgId).modify({
        unsent: true,
        text: "",
        imageUrl: "",
        imagePublicId: "",
        mediaData: "",
        stickerData: "",
        stickerId: "",
        reactions: {},
        edited: false,
        pinned: false
      });
      if (typeof window.revokeLocalMediaBlob === "function") {
        await window.revokeLocalMediaBlob(env.targetMsgId).catch(() => {});
      } else if (db && db.mediaBlobs) {
        await db.mediaBlobs.delete(env.targetMsgId).catch(() => {});
      }
      await scrubRepliesForUnsentMessage(targetChatUid, env.targetMsgId);
      await syncContactLastMessage(targetChatUid);
      await refreshContacts();
      if (state.activeChatUid === targetChatUid) {
        await loadMessages(targetChatUid);
      }
      await updateDbStats();
    }

    async function handleIncomingPin(env) {
      if (!env || !env.targetMsgId || !env.senderUid) return;
      const msg = await db.messages.where("clientMsgId").equals(env.targetMsgId).first();
      if (!msg) return;
      const targetChatUid = env.groupId || env.senderUid;
      if (msg.chatUid !== targetChatUid) return;
      if (env.groupId) {
        const grp = await db.contacts.get(env.groupId);
        if (!grp || !Array.isArray(grp.groupMembers)) return;
        const senderMem = grp.groupMembers.find((m) => m && m.uid === env.senderUid);
        if (!senderMem) return;
        if (Array.isArray(grp.groupBannedUids) && grp.groupBannedUids.includes(env.senderUid)) return;
        const pinSetting = grp.groupSettings && grp.groupSettings.pinMessages;
        if (pinSetting === "admins" && senderMem.role !== "owner" && senderMem.role !== "admin" && grp.groupOwnerUid !== env.senderUid) {
          return;
        }
      }
      await db.messages.where("clientMsgId").equals(env.targetMsgId).modify({ pinned: Boolean(env.pinned) });
      if (state.activeChatUid === targetChatUid) {
        await loadMessages(targetChatUid);
      }
    }

    async function addChatSystemNotice(chatUid, text, ts = Date.now()) {
      if (!chatUid || !text) return;
      const clientMsgId = `sys_${ts}_${Math.random().toString(36).slice(2, 8)}`;
      await db.messages.add({
        clientMsgId,
        chatUid,
        senderUid: "__system__",
        text,
        timestamp: ts,
        status: "read",
        isSystem: true
      });
      if (state.activeChatUid === chatUid) {
        await loadMessages(chatUid);
      }
    }

    async function handleIncomingChatTheme(env) {
      const senderUid = env.senderUid;
      if (!senderUid || !env.chatTheme) return;
      const existing = await db.contacts.get(senderUid);
      if (!existing || existing.blocked) return;
      const actorName = existing.displayName || ("@" + existing.username);

      if (env.chatTheme === "custom" && env.customTheme && typeof env.customTheme === "object") {
        const syncedCfg = {
          imageDataUrl: typeof env.customTheme.imageDataUrl === "string" ? env.customTheme.imageDataUrl : "",
          posX: Number(env.customTheme.posX ?? 50),
          posY: Number(env.customTheme.posY ?? 50),
          zoom: Number(env.customTheme.zoom ?? 106),
          opacity: Number(env.customTheme.opacity ?? 100),
          blur: Number(env.customTheme.blur ?? 0),
          fade: Number(env.customTheme.fade ?? 25),
          bgColor: env.customTheme.bgColor || "#090d16",
          outColor: env.customTheme.outColor || "#3b6ef5",
          inColor: env.customTheme.inColor || "#1a2130",
          barColor: env.customTheme.barColor || "#0f1523",
          barOpacity: Number(env.customTheme.barOpacity ?? 86),
          updatedAt: Date.now()
        };
        await db.meta.put({ key: `custom_theme_${senderUid}`, value: syncedCfg });
        if (typeof window.invalidateCustomThemeCache === "function") window.invalidateCustomThemeCache(senderUid, syncedCfg);
        await db.contacts.update(senderUid, { chatTheme: "custom" });
        await refreshContacts();
        await addChatSystemNotice(senderUid, `${actorName} updated the custom chat theme`, env.timestamp || Date.now());
        if (state.activeChatUid === senderUid) {
          if (typeof window.loadAndApplyCustomChatTheme === "function") {
            await window.loadAndApplyCustomChatTheme(senderUid);
          }
          await refreshPeerProfilePage();
        }
        if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        showToast(`${getContactDisplayName(existing)} updated the custom theme`);
        return;
      }

      await db.contacts.update(senderUid, { chatTheme: env.chatTheme });
      await refreshContacts();
      const applied = CHAT_THEMES.find((t) => t.key === env.chatTheme) || CHAT_THEMES[0];
      await addChatSystemNotice(senderUid, `${actorName} changed the theme to ${applied.label}`, env.timestamp || Date.now());
      if (state.activeChatUid === senderUid) {
        applyChatBubbleTheme(applied.key);
        await refreshPeerProfilePage();
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast(`${getContactDisplayName(existing)} changed theme to ${applied.label}`);
    }

    async function handleIncomingChatNickname(env) {
      const senderUid = env.senderUid;
      if (!senderUid || !state.user) return;
      const existing = await db.contacts.get(senderUid);
      if (!existing || existing.blocked) return;
      const nick = typeof env.nickname === "string" ? env.nickname.trim().slice(0, 32) : "";
      const isForMe = env.targetUid === state.user.uid;
      if (isForMe) {
        await db.contacts.update(senderUid, { myNickname: nick });
      } else {
        await db.contacts.update(senderUid, { nickname: nick });
      }
      const who = existing.displayName || ("@" + existing.username);
      const noticeText = isForMe
        ? (nick ? `${who} set your nickname to ${nick}` : `${who} cleared your nickname`)
        : (nick ? `${who} set their nickname to ${nick}` : `${who} cleared their nickname`);
      await addChatSystemNotice(senderUid, noticeText, env.timestamp || Date.now());
      await refreshContacts();
      const updated = await db.contacts.get(senderUid);
      if (state.activeChatUid === senderUid && updated) {
        els.peerName.textContent = getContactDisplayName(updated);
        await refreshPeerProfilePage();
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast(
        isForMe
          ? (nick ? `${who} set your nickname to "${nick}"` : `${who} cleared your nickname`)
          : (nick ? `${who} set their nickname to "${nick}"` : `${who} cleared their nickname`)
      );
    }

    function isContactAccepted(contact) {
      if (!contact) return false;
      if (contact.uid === SAVED_CHAT_UID) return true;
      return !contact.requestStatus || contact.requestStatus === "accepted";
    }

    async function sendMessageRequest(targetUid) {
      if (!targetUid || !state.user) return;
      const contact = await db.contacts.get(targetUid);
      if (!contact) return;
      const ok = await pushControlEnvelope(targetUid, {
        type: "msg_request",
        senderUsername: state.user.username || "",
        senderName: state.user.displayName || state.user.username || "User",
        senderPhoto: state.user.photoURL || ""
      });
      if (state.mode === "firebase" && !ok) {
        showToast("Could not send request. Check connection or Firebase rules.");
        return;
      }
      if (typeof clearDeletedChatTombstone === "function") {
        await clearDeletedChatTombstone(targetUid);
      }
      const now = Date.now();
      await db.contacts.update(targetUid, {
        requestStatus: "outgoing_pending",
        requestSentAt: now,
        lastMessage: "Message request sent",
        lastMessageAt: now
      });
      await refreshContacts();
      const updated = await db.contacts.get(targetUid);
      if (state.activeChatUid === targetUid) {
        syncBlockedComposerUI(updated);
      }
      if (typeof triggerBackgroundPush === "function") {
        const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
        triggerBackgroundPush(targetUid, "New Message Request", `${senderLabel} wants to message you`, `req-${state.user.uid}`);
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
    }

    async function cancelMessageRequest(targetUid) {
      if (!targetUid || !state.user) return;
      await pushControlEnvelope(targetUid, { type: "msg_request_cancel" });
      await db.contacts.update(targetUid, {
        requestStatus: "none",
        lastMessage: ""
      });
      await refreshContacts();
      const updated = await db.contacts.get(targetUid);
      if (state.activeChatUid === targetUid) {
        syncBlockedComposerUI(updated);
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
    }

    async function acceptMessageRequest(senderUid) {
      if (!senderUid || !state.user) return;
      const contact = await db.contacts.get(senderUid);
      if (!contact) return;
      const now = Date.now();
      await db.contacts.update(senderUid, {
        requestStatus: "accepted",
        unreadCount: 0,
        lastMessage: contact.lastMessage && contact.lastMessage !== "Sent you a message request"
          ? contact.lastMessage
          : "Request accepted · Say hi!",
        lastMessageAt: now
      });
      await pushControlEnvelope(senderUid, {
        type: "msg_request_accept",
        senderUsername: state.user.username || "",
        senderName: state.user.displayName || state.user.username || "User",
        senderPhoto: state.user.photoURL || ""
      });
      state.showRequests = false;
      await refreshContacts();
      await openChat(senderUid);
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast(`Accepted ${getContactDisplayName(contact)}'s request.`);
    }

    async function declineMessageRequest(senderUid) {
      if (!senderUid || !state.user) return;
      await pushControlEnvelope(senderUid, { type: "msg_request_decline" });
      await db.contacts.delete(senderUid);
      if (state.activeChatUid === senderUid) {
        state.activeChatUid = null;
        els.activeChat.classList.add("hidden");
        els.emptyChatState.classList.remove("hidden");
        els.viewApp.setAttribute("data-mobile-view", "list");
      }
      await refreshContacts();
      const remaining = state.contacts.filter((c) => c.requestStatus === "incoming_pending");
      if (remaining.length === 0) state.showRequests = false;
      renderChatList();
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast("Message request declined.");
    }

    const _resyncOutgoingTsMap = new Map();
    const RESYNC_OUTGOING_COOLDOWN_MS = 180000;
    async function resyncOutgoingPendingRequests(forceAll = false) {
      if (state.mode !== "firebase" || !state.firebase || !state.user || !db || !db.contacts) return 0;
      let count = 0;
      const now = Date.now();
      try {
        const all = await db.contacts.toArray();
        const pendingOut = all.filter((c) => c && c.uid && c.uid !== SAVED_CHAT_UID && c.requestStatus === "outgoing_pending" && !c.deletedAccount && !c.blocked);
        for (const c of pendingOut) {
          const lastTs = _resyncOutgoingTsMap.get(c.uid) || 0;
          if (!forceAll && (now - lastTs) < RESYNC_OUTGOING_COOLDOWN_MS) continue;
          _resyncOutgoingTsMap.set(c.uid, now);
          const ok = await pushControlEnvelope(c.uid, {
            type: "msg_request",
            senderUsername: state.user.username || "",
            senderName: state.user.displayName || state.user.username || "User",
            senderPhoto: state.user.photoURL || "",
            isResync: true
          });
          if (ok) count++;
        }
      } catch (err) {
        console.warn("Outgoing request resync error:", err);
      }
      return count;
    }

    async function handleIncomingMsgRequest(env) {
      const senderUid = env.senderUid;
      if (!senderUid || !state.user || senderUid === state.user.uid) return;
      if (typeof clearDeletedChatTombstone === "function") {
        await clearDeletedChatTombstone(senderUid).catch(() => {});
      }
      const existing = await db.contacts.get(senderUid);
      if (existing && existing.blocked) return;
      if (existing && isContactAccepted(existing)) {
        // Already accepted — auto-sync acceptance back so peer unlocks immediately
        await pushControlEnvelope(senderUid, {
          type: "msg_request_accept",
          senderUsername: state.user.username || "",
          senderName: state.user.displayName || state.user.username || "User",
          senderPhoto: state.user.photoURL || ""
        });
        return;
      }
      const ts = env.timestamp || Date.now();
      // Mutual request: both users sent requests to each other -> auto-accept both sides!
      if (existing && existing.requestStatus === "outgoing_pending") {
        await db.contacts.update(senderUid, {
          username: env.senderUsername || existing.username,
          displayName: env.senderName || existing.displayName,
          photoURL: env.senderPhoto || existing.photoURL || "",
          archived: false,
          deletedAccount: false,
          requestStatus: "accepted",
          lastMessage: "Request accepted · You can now chat",
          lastMessageAt: Math.max(existing.lastMessageAt || 0, ts)
        });
        await pushControlEnvelope(senderUid, {
          type: "msg_request_accept",
          senderUsername: state.user.username || "",
          senderName: state.user.displayName || state.user.username || "User",
          senderPhoto: state.user.photoURL || ""
        });
        await refreshContacts();
        if (state.activeChatUid === senderUid) {
          const updated = await db.contacts.get(senderUid);
          syncBlockedComposerUI(updated);
        }
        showToast(`${env.senderName || ("@" + (env.senderUsername || "User"))} also requested you — chat unlocked!`);
        return;
      }
      const alreadyPending = Boolean(existing && existing.requestStatus === "incoming_pending");
      if (!existing) {
        await db.contacts.put({
          uid: senderUid,
          username: env.senderUsername || "unknown",
          displayName: env.senderName || env.senderUsername || "Unknown",
          photoURL: env.senderPhoto || "",
          lastMessage: "Sent you a message request",
          lastMessageAt: ts,
          unreadCount: 1,
          pinned: false,
          muted: false,
          archived: false,
          deletedAccount: false,
          requestStatus: "incoming_pending",
          requestReceivedAt: ts
        });
      } else {
        await db.contacts.update(senderUid, {
          username: env.senderUsername || existing.username,
          displayName: env.senderName || existing.displayName,
          photoURL: env.senderPhoto || existing.photoURL || "",
          lastMessage: "Sent you a message request",
          lastMessageAt: Math.max(existing.lastMessageAt || 0, ts),
          unreadCount: 1,
          archived: false,
          deletedAccount: false,
          requestStatus: "incoming_pending",
          requestReceivedAt: Math.max(existing.requestReceivedAt || 0, ts)
        });
      }
      if (!alreadyPending && !isMuteAllEnabled()) playNotificationPing();
      await refreshContacts();
      if (state.activeChatUid === senderUid) {
        const updated = await db.contacts.get(senderUid);
        syncBlockedComposerUI(updated);
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      if (!alreadyPending || !env.isResync) {
        showToast(`New message request from @${env.senderUsername || "someone"}`);
      }
    }

    async function handleIncomingMsgRequestAccept(env) {
      const senderUid = env.senderUid;
      if (!senderUid) return;
      const existing = await db.contacts.get(senderUid);
      const ts = env.timestamp || Date.now();
      if (!existing) {
        await db.contacts.put({
          uid: senderUid,
          username: env.senderUsername || ("user_" + String(senderUid).slice(0, 12)),
          displayName: env.senderName || env.senderUsername || "Unknown",
          photoURL: env.senderPhoto || "",
          lastMessage: "Request accepted · You can now chat",
          lastMessageAt: ts,
          unreadCount: 0,
          pinned: false,
          muted: false,
          archived: false,
          requestStatus: "accepted"
        });
      } else {
        await db.contacts.update(senderUid, {
          requestStatus: "accepted",
          username: env.senderUsername || existing.username,
          displayName: env.senderName || existing.displayName,
          photoURL: env.senderPhoto || existing.photoURL || "",
          lastMessage: existing.lastMessage === "Message request sent" ? "Request accepted · You can now chat" : existing.lastMessage,
          lastMessageAt: Math.max(existing.lastMessageAt || 0, ts)
        });
      }
      await refreshContacts();
      if (state.activeChatUid === senderUid) {
        const updated = await db.contacts.get(senderUid);
        syncBlockedComposerUI(updated);
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast(`${env.senderName || ("@" + (env.senderUsername || "User"))} accepted your request!`);
    }

    async function handleIncomingMsgRequestDecline(env) {
      const senderUid = env.senderUid;
      if (!senderUid) return;
      const existing = await db.contacts.get(senderUid);
      if (!existing) return;
      await db.contacts.update(senderUid, {
        requestStatus: "none",
        lastMessage: "Message request declined"
      });
      await refreshContacts();
      if (state.activeChatUid === senderUid) {
        const updated = await db.contacts.get(senderUid);
        syncBlockedComposerUI(updated);
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
    }

    async function handleIncomingMsgRequestCancel(env) {
      const senderUid = env.senderUid;
      if (!senderUid) return;
      const existing = await db.contacts.get(senderUid);
      if (!existing || existing.requestStatus !== "incoming_pending") return;
      await db.contacts.delete(senderUid);
      if (state.activeChatUid === senderUid) {
        state.activeChatUid = null;
        els.activeChat.classList.add("hidden");
        els.emptyChatState.classList.remove("hidden");
        els.viewApp.setAttribute("data-mobile-view", "list");
      }
      await refreshContacts();
      const remaining = state.contacts.filter((c) => c.requestStatus === "incoming_pending");
      if (remaining.length === 0) state.showRequests = false;
      renderChatList();
    }

    async function syncContactLastMessage(chatUid) {
      if (!chatUid) return;
      const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
      const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
      const msgs = await db.messages
        .where("[chatUid+timestamp]")
        .between([chatUid, minKey], [chatUid, maxKey])
        .toArray();
      msgs.sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0) || (Number(a && a.id) || 0) - (Number(b && b.id) || 0));
      const last = msgs[msgs.length - 1];
      const isSaved = chatUid === SAVED_CHAT_UID;
      const isGrp = String(chatUid).startsWith("grp_");
      if (last) {
        const isMine = Boolean(state.user && last.senderUid === state.user.uid);
        const rawBody = last.unsent
          ? (isMine ? "You unsent a message" : "This message was unsent")
          : (typeof formatSharedContactPreview === "function"
              ? formatSharedContactPreview(last.text || (last.imageUrl ? "📷 Photo" : ""))
              : (last.text || (last.imageUrl ? "📷 Photo" : "")));
        let preview = rawBody;
        if (!last.unsent) {
          if (isSaved) preview = "Note: " + rawBody;
          else if (isMine) preview = (last.forwarded ? "Forwarded: " : "You: ") + rawBody;
          else if (isGrp && last.senderName && !last.isSystem) preview = `${last.senderName}: ${rawBody}`;
        }
        const resolvedOutStatus = (isMine && !isSaved && !last.unsent)
          ? (isGrp && window.NiribiliGroups && typeof window.NiribiliGroups.resolveGroupTickStatus === "function"
              ? window.NiribiliGroups.resolveGroupTickStatus(chatUid, last)
              : (last.status || "sent"))
          : "";
        await db.contacts.update(chatUid, {
          lastMessage: preview,
          lastMessageAt: last.timestamp,
          lastMsgFromMe: Boolean(isMine && !isSaved),
          lastOutStatus: resolvedOutStatus,
          lastPreviewIsReaction: false
        });
      } else {
        await db.contacts.update(chatUid, { lastMessage: "", lastMsgFromMe: false, lastOutStatus: "" });
      }
    }

    function clearChatOsNotifications(chatUid) {
      if (!chatUid || !("serviceWorker" in navigator)) return;
      const cid = String(chatUid).trim();
      navigator.serviceWorker.ready.then((reg) => {
        if (!reg || !reg.getNotifications) return;
        reg.getNotifications().then((list) => {
          list.forEach((n) => {
            try {
              const nTag = String(n.tag || "");
              const nChat = String((n.data && n.data.chatUid) || "");
              if (nTag === `chat-${cid}` || nTag === `grp-${cid}` || nTag === `req-${cid}` || nChat === cid) {
                n.close();
              }
            } catch {}
          });
        }).catch(() => {});
      }).catch(() => {});
    }

    async function markChatReadCompletely(chatUid) {
      if (!chatUid) return;
      clearChatOsNotifications(chatUid);
      try {
        const c = await db.contacts.get(chatUid);
        if (c && c.unreadCount > 0) {
          await db.contacts.update(chatUid, { unreadCount: 0 });
          await refreshContacts();
          if (typeof scheduleCloudAutoBackup === "function") {
            scheduleCloudAutoBackup("auto");
          }
        }
      } catch {}
    }

    async function sendSeenReceiptsForChat(chatUid) {
      if (!isChatCurrentlyViewed(chatUid)) return;
      await markChatReadCompletely(chatUid);
      if (!state.user || state.mode !== "firebase") return;
      if (String(chatUid || "").startsWith("grp_")) {
        if (window.NiribiliGroups && typeof window.NiribiliGroups.sendGroupSeenReceipts === "function") {
          await window.NiribiliGroups.sendGroupSeenReceipts(chatUid);
        }
        return;
      }
      const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
      const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
      const msgs = await db.messages
        .where("[chatUid+timestamp]")
        .between([chatUid, minKey], [chatUid, maxKey])
        .toArray();

      const unseenIncoming = msgs.filter((m) => m.senderUid === chatUid && m.status !== "seen");
      if (unseenIncoming.length === 0) return;

      const ids = unseenIncoming.map((m) => m.clientMsgId);
      for (const id of ids) {
        await db.messages.where("clientMsgId").equals(id).modify({ status: "seen" });
      }
      await pushControlEnvelope(chatUid, {
        type: "receipt",
        receiptType: "seen",
        targetMsgIds: ids
      });
    }

    async function ingestIncomingEnvelope(rawEnvelope) {
      const envelope = rawEnvelope && rawEnvelope.e2ee ? await decryptFromPeer(rawEnvelope) : rawEnvelope;
      const clientMsgId = envelope.clientMsgId || makeClientId();
      const nowAccurate = getAccurateNow();
      const schedTs = Number(envelope.scheduledDeliverAt || 0);
      const rawTs = Number(envelope.serverTs || envelope.timestamp || 0);
      // Preserve original send timestamp (even if receiver was offline for minutes/hours), only clamping future clock skew
      const timestamp = (schedTs > 0 && schedTs <= nowAccurate + 120000)
        ? Math.min(schedTs, nowAccurate)
        : (rawTs > 0 ? Math.min(rawTs, nowAccurate) : nowAccurate);
      const senderUid = envelope.senderUid;

      const existingContact = await db.contacts.get(senderUid);
      if (existingContact && existingContact.blocked) return;
      const isCurrentChat = isChatCurrentlyViewed(senderUid);
      const isMuted = Boolean(existingContact && existingContact.muted);

      if (!existingContact) {
        await db.contacts.put({
          uid: senderUid,
          username: envelope.senderUsername || ("user_" + String(senderUid).slice(0, 12)),
          displayName: envelope.senderName || envelope.senderUsername || "Unknown",
          photoURL: envelope.senderPhoto || "",
          lastMessage: "Sent you a message request",
          lastMessageAt: timestamp,
          unreadCount: 1,
          pinned: false,
          muted: false,
          archived: false,
          requestStatus: "incoming_pending",
          requestReceivedAt: timestamp
        });
        await refreshContacts();
        if (!isMuteAllEnabled()) playNotificationPing();
        showToast(`New message request from @${envelope.senderUsername || "someone"}`);
        if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        return;
      }
      if (!isContactAccepted(existingContact)) {
        return;
      }
      if (typeof markPeerLiveActivity === "function") markPeerLiveActivity(senderUid);
      const exists = await db.messages.where("clientMsgId").equals(clientMsgId).first();
      if (exists) return;

      {
        const isNewerThanLast = timestamp >= (Number(existingContact.lastMessageAt) || 0);
        const contactPatch = {
          username: envelope.senderUsername || existingContact.username,
          displayName: envelope.senderName || existingContact.displayName,
          unreadCount: isCurrentChat ? 0 : (existingContact.unreadCount || 0) + 1
        };
        if (isNewerThanLast) {
          if (typeof window.clearChatListOutStatus === "function") {
            window.clearChatListOutStatus(senderUid);
          }
          const isIncomingSticker = Boolean(envelope.type === "sticker" || envelope.mediaType === "sticker" || envelope.stickerData);
          contactPatch.lastMessage = isIncomingSticker ? "Sticker" : envelope.text;
          contactPatch.lastMessageAt = timestamp;
          contactPatch.lastMsgFromMe = false;
          contactPatch.lastOutStatus = "";
          contactPatch.lastPreviewIsReaction = false;
        }
        await db.contacts.update(senderUid, contactPatch);
      }

      if (!exists) {
        try {
          const isIncSticker = Boolean(envelope.type === "sticker" || envelope.mediaType === "sticker" || envelope.stickerData);
          const isIncImage = Boolean(envelope.type === "image" || envelope.mediaType === "image" || envelope.imageUrl);
          const isIncVoice = Boolean(envelope.type === "voice" || envelope.mediaType === "voice" || envelope.voiceData);
          const envBytes = new Blob([JSON.stringify(envelope)]).size;
          if (isIncSticker && typeof window.recordUserStickerUsage === "function") {
            window.recordUserStickerUsage({ bytes: envBytes, count: 1 });
          } else if (!isIncImage && !isIncVoice && typeof window.recordUserFirebaseTextUsage === "function") {
            window.recordUserFirebaseTextUsage({ bytes: envBytes, count: 1 });
          }
        } catch {}

        const msgRecord = {
          clientMsgId,
          chatUid: senderUid,
          senderUid,
          text: envelope.text,
          timestamp,
          status: isCurrentChat ? "seen" : "delivered",
          reactions: {},
          replyTo: envelope.replyTo || null,
          forwarded: Boolean(envelope.forwarded)
        };
        if (envelope.type === "image" || envelope.mediaType === "image" || envelope.imageUrl) {
          msgRecord.type = "image";
          msgRecord.imageUrl = envelope.imageUrl || "";
          msgRecord.imagePublicId = envelope.imagePublicId || "";
          msgRecord.imageCaption = envelope.imageCaption || "";
          msgRecord.imageWidth = envelope.imageWidth || 0;
          msgRecord.imageHeight = envelope.imageHeight || 0;
          msgRecord.isHd = envelope.isHd !== false;
        }
        if (envelope.type === "voice" || envelope.mediaType === "voice" || envelope.voiceData) {
          msgRecord.type = "voice";
          msgRecord.mediaType = "voice";
          msgRecord.voiceDuration = Number(envelope.voiceDuration || 0);
          msgRecord.voiceMime = envelope.voiceMime || "audio/webm";
          msgRecord.voicePeaks = Array.isArray(envelope.voicePeaks) ? envelope.voicePeaks : [];
          msgRecord.voiceAnc = Boolean(envelope.voiceAnc);
          if (envelope.voiceData && typeof window.saveIncomingVoiceBase64 === "function") {
            await window.saveIncomingVoiceBase64(clientMsgId, senderUid, envelope.voiceData, msgRecord.voiceMime, timestamp);
          }
        }
        if (envelope.type === "sticker" || envelope.mediaType === "sticker" || envelope.stickerData) {
          msgRecord.type = "sticker";
          msgRecord.mediaType = "sticker";
          msgRecord.stickerId = envelope.stickerId || "";
          msgRecord.stickerData = envelope.stickerData || "";
          msgRecord.stickerMime = envelope.stickerMime || "image/webp";
          if (envelope.stickerCreatorUsername) msgRecord.stickerCreatorUsername = String(envelope.stickerCreatorUsername);
          if (envelope.stickerCreatorUid) msgRecord.stickerCreatorUid = String(envelope.stickerCreatorUid);
          if (envelope.stickerCreatorName) msgRecord.stickerCreatorName = String(envelope.stickerCreatorName);
          if (!msgRecord.text || msgRecord.text === "🔒 Encrypted message") {
            msgRecord.text = "Sticker";
          }
        }
        let appendedInPlace = false;
        if (state.activeChatUid === senderUid) {
          const lastTs = state.messages.length > 0 ? (state.messages[state.messages.length - 1].timestamp || 0) : 0;
          if (timestamp >= lastTs) {
            appendSingleMessageToDom(msgRecord, { forceScroll: false });
            appendedInPlace = true;
          }
        }
        if (isCurrentChat) {
          if (typeof window.triggerWordEffectForMessage === "function") {
            window.triggerWordEffectForMessage(senderUid, msgRecord.text || "", { coalesce: true });
          }
        } else if (typeof window.recordPendingWordEffectForChat === "function") {
          window.recordPendingWordEffectForChat(senderUid, msgRecord.text || "", timestamp);
        }

        await db.messages.add(msgRecord);
        if (msgRecord.imageUrl && typeof window.cacheIncomingHdPhoto === "function" && !(typeof window.getBatterySaverLevel === "function" && window.getBatterySaverLevel() === "ultra")) {
          window.cacheIncomingHdPhoto(msgRecord).catch(() => {});
        }

        // Send delivered or seen receipt in background (non-blocking)
        if (state.mode === "firebase") {
          pushControlEnvelope(senderUid, {
            type: "receipt",
            receiptType: isCurrentChat ? "seen" : "delivered",
            targetMsgId: clientMsgId
          }).catch(() => {});
        }

        if (!isCurrentChat && !isMuted && !isMuteAllEnabled()) {
          playNotificationPing();
          if (state.activeChatUid && state.activeChatUid !== senderUid && typeof window.showInChatIncomingBanner === "function") {
            const _rawBgText = msgRecord.imageUrl
              ? (msgRecord.imageCaption ? `📷 ${msgRecord.imageCaption}` : "📷 Photo")
              : (msgRecord.text || "");
            const _bgText = existingContact.notifEncrypt ? "🔒 Encrypted message" : _rawBgText;
            window.showInChatIncomingBanner({
              chatUid: senderUid,
              title: envelope.senderName || existingContact.displayName || envelope.senderUsername || "New Message",
              subtitle: "",
              text: _bgText,
              photoURL: envelope.senderPhoto || existingContact.photoURL || "",
              isGroup: false,
              timestamp
            });
          }
        }

        if (state.activeChatUid === senderUid && !appendedInPlace) {
          await loadMessages(senderUid);
        }
      }

      scheduleRefreshContacts();
      scheduleDbStatsUpdate();
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
    }

    let _refreshContactsTimer = null;
    function scheduleRefreshContacts() {
      if (_refreshContactsTimer) return;
      _refreshContactsTimer = setTimeout(() => {
        _refreshContactsTimer = null;
        refreshContacts().catch(() => {});
      }, 180);
    }

    let _dbStatsTimer = null;
    function scheduleDbStatsUpdate() {
      if (_dbStatsTimer) return;
      _dbStatsTimer = setTimeout(() => {
        _dbStatsTimer = null;
        updateDbStats(false).catch(() => {});
      }, 1500);
    }

    async function sendMessage(text) {
      const expandedText = (typeof window.expandComposerCustomEmojis === "function")
        ? window.expandComposerCustomEmojis(String(text || ""))
        : String(text || "");
      const cleanText = expandedText.trim();
      if (!cleanText || !state.activeChatUid || !state.user) return;

      // If currently editing an existing message, save edit instead of sending new
      if (state.editingMsg) {
        const target = state.editingMsg;
        cancelEditingMessage();
        await commitEditMessage(target, cleanText);
        return;
      }

      // Intercept /share <username> command -> resolve profile & send structured Contact Card
      let outgoingText = cleanText;
      let outgoingPreview = cleanText;
      const shareCmdMatch = cleanText.match(/^\/share\s+@?([a-zA-Z0-9_]{2,30})$/i);
      if (shareCmdMatch) {
        const targetHandle = shareCmdMatch[1].toLowerCase();
        const resolved = await resolveUserForContactShare(targetHandle);
        if (!resolved) {
          showToast(`No user found with username "${targetHandle}"`);
          return;
        }
        outgoingText = encodeSharedContactMessage(resolved);
        outgoingPreview = `👤 Contact: ${resolved.displayName || resolved.username} (@${resolved.username})`;
      }

      const receiverUid = state.activeChatUid;
      const isSavedChat = receiverUid === SAVED_CHAT_UID;

      // 0ms synchronous in-memory acceptance & group permission check
      const memContact = state.contacts.find((c) => c.uid === receiverUid);
      const isGrp = Boolean(String(receiverUid).startsWith("grp_") || (memContact && memContact.isGroup));
      if (!isSavedChat && !isGrp && memContact && !isContactAccepted(memContact)) {
        showToast("Send a message request and wait for acceptance first.");
        return;
      }
      if (isGrp && window.NiribiliGroups && !window.NiribiliGroups.canSendMessage(memContact)) {
        showToast("Only group admins can send messages right now.");
        return;
      }

      clearMyTyping();
      const clientMsgId = makeClientId();
      const timestamp = getMonotonicChatTimestamp(receiverUid);
      const replyPayload = state.replyingToMsg ? { ...state.replyingToMsg } : null;
      cancelReplyingToMessage();

      const msgObj = {
        clientMsgId,
        chatUid: receiverUid,
        senderUid: state.user.uid,
        text: outgoingText,
        timestamp,
        status: isSavedChat ? "seen" : "sending",
        reactions: {},
        replyTo: replyPayload,
        ...(isGrp ? { deliveredTo: [], seenBy: [] } : {})
      };

      // 0ms INSTANT OPTIMISTIC UI: append ONLY this 1 bubble synchronously (zero full DOM rebuild!)
      appendSingleMessageToDom(msgObj);
      if (!shareCmdMatch && typeof window.triggerWordEffectForMessage === "function") {
        window.triggerWordEffectForMessage(receiverUid, outgoingText);
      }
      if (memContact) {
        memContact.lastMessage = (isSavedChat ? "Note: " : "You: ") + outgoingPreview;
        memContact.lastMessageAt = timestamp;
        memContact.lastMsgFromMe = true;
        memContact.lastOutStatus = isSavedChat ? "seen" : "sending";
      }
      if (!isSavedChat && typeof window.updateChatListOutStatus === "function") {
        window.updateChatListOutStatus(receiverUid, clientMsgId, "sending", timestamp);
      }

      // Persist to IndexedDB in background (parallel, non-blocking)
      const persistPromise = Promise.all([
        db.messages.add(msgObj),
        db.contacts.update(receiverUid, {
          lastMessage: (isSavedChat ? "Note: " : "You: ") + outgoingPreview,
          lastMessageAt: timestamp,
          lastMsgFromMe: !isSavedChat,
          lastOutStatus: isSavedChat ? "" : "sending",
          lastPreviewIsReaction: false
        })
      ]).catch((err) => console.warn("Local persist error:", err));

      scheduleRefreshContacts();
      scheduleDbStatsUpdate();

      if (isSavedChat) {
        await persistPromise;
        if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        return;
      }

      if (state.mode === "firebase" && state.firebase) {
        if (isGrp && window.NiribiliGroups) {
          try {
            const grpPayload = {
              clientMsgId,
              text: outgoingText,
              timestamp
            };
            if (replyPayload) grpPayload.replyTo = replyPayload;
            const ok = await window.NiribiliGroups.fanoutGroupMessage(receiverUid, grpPayload);
            await persistPromise;
            if (ok) {
              try {
                if (typeof window.recordUserFirebaseTextUsage === "function") {
                  window.recordUserFirebaseTextUsage({ bytes: new Blob([JSON.stringify(grpPayload)]).size, count: 1 });
                }
              } catch {}
              const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
              if (upgraded && state.activeChatUid === receiverUid) {
                patchMessageStatusInDom(clientMsgId, "sent");
              }
              if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
            } else if (!(window.NiribiliTurboNet && window.NiribiliTurboNet.hasPending(clientMsgId))) {
              await upgradeMessageStatus(clientMsgId, "failed");
              if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "failed");
            }
          } catch (err) {
            console.error("Group send error:", err);
            await persistPromise;
            if (!(window.NiribiliTurboNet && window.NiribiliTurboNet.hasPending(clientMsgId))) {
              await upgradeMessageStatus(clientMsgId, "failed");
              if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "failed");
            }
          }
          return;
        }
        try {
          const isWeakNet = Boolean(window.NiribiliTurboNet && window.NiribiliTurboNet.isLowBandwidth());
          const payload = {
            clientMsgId,
            senderUid: state.user.uid,
            senderUsername: state.user.username,
            senderName: state.user.displayName,
            senderPhoto: isWeakNet ? "" : (state.user.photoURL || ""),
            text: outgoingText,
            timestamp,
            serverTs: state.firebase.serverTimestamp ? state.firebase.serverTimestamp() : timestamp
          };
          if (replyPayload) payload.replyTo = replyPayload;
          const secretFields = { text: outgoingText };
          if (replyPayload) secretFields.replyTo = replyPayload;
          const enc = await encryptForPeer(receiverUid, secretFields);
          if (enc) {
            payload.text = "🔒 Encrypted message";
            delete payload.replyTo;
            Object.assign(payload, enc);
          }
          const pushPreviewText = outgoingPreview;
          const payloadBytes = JSON.stringify(payload).length;

          if (window.NiribiliTurboNet && typeof window.NiribiliTurboNet.enqueueAndSend === "function") {
            const sentOk = await window.NiribiliTurboNet.enqueueAndSend({
              clientMsgId,
              receiverUid,
              payload,
              previewText: pushPreviewText,
              timestamp
            });
            if (sentOk) {
              // Instant 0ms checkmark update on server ACK (don't wait for IndexedDB write!)
              if (state.activeChatUid === receiverUid) {
                patchMessageStatusInDom(clientMsgId, "sent");
              }
              if (typeof triggerBackgroundPush === "function") {
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, pushPreviewText, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
              }
              try {
                if (typeof window.recordUserFirebaseTextUsage === "function") {
                  window.recordUserFirebaseTextUsage({ bytes: payloadBytes, count: 1 });
                }
              } catch {}
              await persistPromise;
              await upgradeMessageStatus(clientMsgId, "sent");
              if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
            } else {
              await persistPromise;
            }
          } else {
            const { rtdb, ref, push } = state.firebase;
            await push(ref(rtdb, `inbox/${receiverUid}`), payload);
            try {
              if (typeof window.recordUserFirebaseTextUsage === "function") {
                window.recordUserFirebaseTextUsage({ bytes: payloadBytes, count: 1 });
              }
            } catch {}
            if (typeof triggerBackgroundPush === "function") {
              const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
              Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, pushPreviewText, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
            }
            await persistPromise;
            const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
            if (upgraded && state.activeChatUid === receiverUid) {
              patchMessageStatusInDom(clientMsgId, "sent");
            }
            if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          }
        } catch (err) {
          console.error("Send error:", err);
          await persistPromise;
          if (!(window.NiribiliTurboNet && window.NiribiliTurboNet.hasPending(clientMsgId))) {
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" }).catch(() => {});
            if (state.activeChatUid === receiverUid) {
              patchMessageStatusInDom(clientMsgId, "failed");
            }
            showToast("Weak network — queued for auto-send.");
          }
        }
      } else {
        await persistPromise;
        await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "sent" });
        if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "sent");
        flashPostOfficeBadge("Saved locally");
      }
    }

    // Reactions, Edit, Unsend
    async function toggleReaction(msg, emoji) {
      if (!state.user || !msg) return;
      const key = normalizeReactionKey(emoji);
      const reactions = { ...(msg.reactions || {}) };
      const curKey = normalizeReactionKey(reactions[state.user.uid]);
      const nextEmoji = curKey === key ? "" : key;
      if (nextEmoji) {
        reactions[state.user.uid] = nextEmoji;
      } else {
        delete reactions[state.user.uid];
      }

      await db.messages.where("clientMsgId").equals(msg.clientMsgId).modify({ reactions });
      if (msg.chatUid && msg.chatUid !== SAVED_CHAT_UID) {
        if (nextEmoji) {
          const c = await db.contacts.get(msg.chatUid);
          const reactTs = Math.max(getAccurateNow(), (Number(c && c.lastMessageAt) || 0) + 1);
          const myPreview = formatReactionChatListPreview(nextEmoji, msg, { byMe: true });
          if (typeof window.clearChatListOutStatus === "function") {
            window.clearChatListOutStatus(msg.chatUid);
          }
          await db.contacts.update(msg.chatUid, {
            lastMessage: myPreview,
            lastMessageAt: reactTs,
            lastMsgFromMe: false,
            lastOutStatus: "",
            lastPreviewIsReaction: true
          });
          scheduleRefreshContacts();
        } else {
          const c = await db.contacts.get(msg.chatUid);
          if (c && c.lastPreviewIsReaction) {
            await syncContactLastMessage(msg.chatUid);
            scheduleRefreshContacts();
          }
        }
      }
      if (state.activeChatUid === msg.chatUid) {
        await loadMessages(msg.chatUid);
      }

      const reactorName = state.user.displayName || ("@" + (state.user.username || "User"));
      await pushControlEnvelope(msg.chatUid, {
        type: "reaction",
        targetMsgId: msg.clientMsgId,
        emoji: nextEmoji,
        senderName: reactorName,
        senderPhoto: state.user.photoURL || ""
      });

      // Messenger-style OS Push Notification to the message author when adding/changing a reaction
      if (nextEmoji && msg.senderUid && msg.senderUid !== state.user.uid && msg.senderUid !== "__ny2027_official__" && msg.chatUid !== "__ny2027_official__" && typeof triggerBackgroundPush === "function") {
        const isGrp = String(msg.chatUid || "").startsWith("grp_");
        const grpContact = isGrp ? state.contacts.find((c) => c && c.uid === msg.chatUid) : null;
        const pushTitle = isGrp && grpContact ? (grpContact.displayName || "Group") : reactorName;
        const pushBody = formatReactionNotifBody(nextEmoji, msg);
        const pushTag = isGrp ? `grp-${msg.chatUid}` : `chat-${state.user.uid}`;
        const explicitUid = isGrp ? msg.chatUid : state.user.uid;
        Promise.resolve(triggerBackgroundPush(msg.senderUid, pushTitle, pushBody, pushTag, explicitUid, {
          isGroup: isGrp,
          senderName: isGrp ? reactorName : "",
          timestamp: Date.now()
        })).catch(() => {});
      }
    }

    async function commitEditMessage(msg, newText) {
      if (!msg || newText === msg.text) return;
      await db.messages.where("clientMsgId").equals(msg.clientMsgId).modify({
        text: newText,
        edited: true
      });
      await syncContactLastMessage(msg.chatUid);
      await refreshContacts();
      if (state.activeChatUid === msg.chatUid) {
        await loadMessages(msg.chatUid);
      }

      const editEnvelope = {
        type: "edit",
        targetMsgId: msg.clientMsgId,
        text: newText
      };
      if (!String(msg.chatUid || "").startsWith("grp_") && msg.chatUid !== SAVED_CHAT_UID) {
        const enc = await encryptForPeer(msg.chatUid, { text: newText });
        if (enc) {
          editEnvelope.text = "🔒 Encrypted edit";
          Object.assign(editEnvelope, enc);
        }
      }
      await pushControlEnvelope(msg.chatUid, editEnvelope);
      showToast("Message edited.");
    }

    async function unsendMessageForBoth(msg) {
      if (!msg) return;
      await db.messages.where("clientMsgId").equals(msg.clientMsgId).modify({
        unsent: true,
        text: "",
        imageUrl: "",
        imagePublicId: "",
        mediaData: "",
        stickerData: "",
        stickerId: "",
        reactions: {},
        edited: false,
        pinned: false
      });
      if (typeof window.revokeLocalMediaBlob === "function") {
        await window.revokeLocalMediaBlob(msg.clientMsgId).catch(() => {});
      } else if (db && db.mediaBlobs) {
        await db.mediaBlobs.delete(msg.clientMsgId).catch(() => {});
      }
      await scrubRepliesForUnsentMessage(msg.chatUid, msg.clientMsgId);
      await syncContactLastMessage(msg.chatUid);
      await refreshContacts();
      if (state.activeChatUid === msg.chatUid) {
        await loadMessages(msg.chatUid);
      }
      await updateDbStats();

      await pushControlEnvelope(msg.chatUid, {
        type: "unsend",
        targetMsgId: msg.clientMsgId
      });
      showToast("Message unsent for both.");
    }

    async function deleteMessageForMe(msg) {
      if (!msg) return;
      await db.messages.where("clientMsgId").equals(msg.clientMsgId).delete();
      await syncContactLastMessage(msg.chatUid);
      await refreshContacts();
      if (state.activeChatUid === msg.chatUid) {
        await loadMessages(msg.chatUid);
      }
      await updateDbStats();
      showToast("Deleted for you.");
    }

    let pinnedCycleIndex = 0;

    async function togglePinMessage(msg) {
      if (!msg || msg.unsent) return;
      const nextPinned = !Boolean(msg.pinned);
      await db.messages.where("clientMsgId").equals(msg.clientMsgId).modify({ pinned: nextPinned });
      if (state.activeChatUid === msg.chatUid) {
        await loadMessages(msg.chatUid);
      }
      await pushControlEnvelope(msg.chatUid, {
        type: "pin",
        targetMsgId: msg.clientMsgId,
        pinned: nextPinned
      });
      showToast(nextPinned ? "Message pinned." : "Message unpinned.");
    }

    function updatePinnedMsgBanner() {
      const pinned = state.messages.filter((m) => !m.unsent && m.pinned);
      if (pinned.length === 0) {
        els.pinnedMsgBar.classList.add("hidden");
        els.activeChat.classList.remove("has-pinned-bar");
        pinnedCycleIndex = 0;
        if (els.pinnedMessagesPage && !els.pinnedMessagesPage.classList.contains("hidden")) {
          renderPinnedMessagesPage();
        }
        return;
      }
      if (pinnedCycleIndex >= pinned.length) pinnedCycleIndex = pinned.length - 1;
      const current = pinned[pinnedCycleIndex];
      const isGrpPinned = String(state.activeChatUid || "").startsWith("grp_") && Boolean(window.NiribiliGroups);
      const pinAvEl = $("pinned-author-av");
      if (isGrpPinned && typeof window.NiribiliGroups.resolveSenderInfo === "function") {
        const sInfo = window.NiribiliGroups.resolveSenderInfo(state.activeChatUid, current);
        const baseLbl = pinned.length > 1
          ? `Pinned (${pinnedCycleIndex + 1}/${pinned.length})`
          : "Pinned";
        els.pinnedMsgLabelText.innerHTML = "";
        const baseSpan = document.createElement("span");
        baseSpan.textContent = baseLbl + " · ";
        const authorSpan = document.createElement("span");
        authorSpan.className = "pinned-author-badge";
        authorSpan.style.color = sInfo.isMe ? "var(--chat-accent, #60a5fa)" : sInfo.color;
        authorSpan.textContent = sInfo.isMe ? "You" : sInfo.name;
        els.pinnedMsgLabelText.append(baseSpan, authorSpan);
        if (pinAvEl) {
          pinAvEl.classList.remove("hidden");
          pinAvEl.innerHTML = "";
          pinAvEl.style.background = sInfo.gradient;
          if (sInfo.photoURL) {
            const im = document.createElement("img");
            im.src = sInfo.photoURL;
            im.alt = "";
            im.referrerPolicy = "no-referrer";
            im.onerror = () => { pinAvEl.textContent = getInitials(sInfo.name, ""); };
            pinAvEl.appendChild(im);
          } else {
            pinAvEl.textContent = getInitials(sInfo.name, "");
          }
        }
      } else {
        els.pinnedMsgLabelText.textContent = pinned.length > 1
          ? `Pinned Message (${pinnedCycleIndex + 1}/${pinned.length})`
          : "Pinned Message";
        if (pinAvEl) pinAvEl.classList.add("hidden");
      }
      els.pinnedMsgPreview.textContent = current.text;
      els.pinnedMsgBar.dataset.targetMsgId = current.clientMsgId;

      const segTrack = $("pinned-seg-track");
      if (segTrack) {
        const segCount = Math.min(4, Math.max(1, pinned.length));
        const activeSeg = pinned.length > 1 ? (pinnedCycleIndex % segCount) : 0;
        segTrack.innerHTML = "";
        for (let i = 0; i < segCount; i++) {
          const dot = document.createElement("span");
          dot.className = "pinned-seg-dot" + (i === activeSeg ? " active" : "");
          segTrack.appendChild(dot);
        }
      }

      els.pinnedMsgBar.classList.remove("hidden");
      els.activeChat.classList.add("has-pinned-bar");
      if (els.pinnedMessagesPage && !els.pinnedMessagesPage.classList.contains("hidden")) {
        renderPinnedMessagesPage();
      }
    }

    function openPinnedMessagesPage() {
      if (!state.activeChatUid || !els.pinnedMessagesPage) return;
      if (els.pinnedUnpinAllConfirm) els.pinnedUnpinAllConfirm.classList.add("hidden");
      renderPinnedMessagesPage();
      els.pinnedMessagesPage.classList.remove("hidden");
    }

    function closePinnedMessagesPage() {
      if (els.pinnedMessagesPage) els.pinnedMessagesPage.classList.add("hidden");
      if (els.pinnedUnpinAllConfirm) els.pinnedUnpinAllConfirm.classList.add("hidden");
    }

    function formatPinnedDateTime(ts) {
      if (!ts) return "";
      const d = new Date(ts);
      const now = new Date();
      const timeStr = formatTime(ts);
      const sameDay = d.toDateString() === now.toDateString();
      if (sameDay) return `Today · ${timeStr}`;
      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      if (d.toDateString() === yesterday.toDateString()) return `Yesterday · ${timeStr}`;
      const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
      return `${dateStr} · ${timeStr}`;
    }

    function renderPinnedMessagesPage() {
      if (!els.pinnedPageList) return;
      const pinned = state.messages.filter((m) => !m.unsent && m.pinned).slice().reverse();
      if (els.pinnedPageCount) els.pinnedPageCount.textContent = String(pinned.length);
      if (els.btnPinnedUnpinAll) {
        els.btnPinnedUnpinAll.classList.toggle("hidden", pinned.length === 0);
      }
      if (els.pinnedPageHint) {
        els.pinnedPageHint.classList.toggle("hidden", pinned.length === 0);
      }
      if (pinned.length === 0 && els.pinnedUnpinAllConfirm) {
        els.pinnedUnpinAllConfirm.classList.add("hidden");
      }

      els.pinnedPageList.innerHTML = "";

      if (pinned.length === 0) {
        const empty = document.createElement("div");
        empty.className = "pinned-page-empty";
        empty.innerHTML = `
          <div class="pinned-page-empty-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.7 4.4a1.7 1.7 0 0 1 2.4 0l1.9 1.9a1.7 1.7 0 0 1 0 2.4l-1.2 1.2a1.6 1.6 0 0 0-.45 1.35l.12.78a1.15 1.15 0 0 1-1.95.98L5.4 7.88a1.15 1.15 0 0 1 .98-1.95l.78.12a1.6 1.6 0 0 0 1.35-.45l1.19-1.2z"></path>
              <path d="M7.7 11.4L4.2 14.9"></path>
              <line x1="16" y1="8.5" x2="20.5" y2="8.5"></line>
              <line x1="15.2" y1="13" x2="20.5" y2="13"></line>
              <line x1="12.8" y1="17.5" x2="20.5" y2="17.5"></line>
            </svg>
          </div>
          <div class="pinned-page-empty-title">No pinned messages</div>
          <div class="pinned-page-empty-sub">Long-press any message in chat to pin it here.</div>
        `;
        els.pinnedPageList.appendChild(empty);
        return;
      }

      const activeContact = state.contacts.find((c) => c.uid === state.activeChatUid);
      const peerLabel = activeContact ? getContactDisplayName(activeContact) : "Contact";
      const myLabel = (activeContact && activeContact.myNickname && activeContact.myNickname.trim())
        ? activeContact.myNickname.trim()
        : "You";

      const frag = document.createDocumentFragment();
      let lastDateGroup = "";

      for (const pm of pinned) {
        const dateGroup = formatDateLabel(pm.timestamp);
        if (dateGroup && dateGroup !== lastDateGroup) {
          const sep = document.createElement("div");
          sep.className = "date-separator";
          sep.style.margin = "4px 0 2px";
          sep.textContent = dateGroup;
          frag.appendChild(sep);
          lastDateGroup = dateGroup;
        }

        const rowItem = document.createElement("div");
        rowItem.className = "pinned-row-item";

        const wrap = document.createElement("div");
        wrap.className = "pinned-swipe-wrap";

        const bg = document.createElement("div");
        bg.className = "pinned-swipe-bg";
        bg.innerHTML = `
          <span class="pinned-swipe-cue">
            Unpin
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 17v5"></path>
              <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>
              <line x1="3" y1="3" x2="21" y2="21"></line>
            </svg>
          </span>
        `;

        const isMe = pm.senderUid === state.user?.uid;
        const card = document.createElement("div");
        card.className = "pinned-card " + (isMe ? "is-out" : "is-in");
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        const top = document.createElement("div");
        top.className = "pinned-card-top";

        const meta = document.createElement("div");
        meta.className = "pinned-card-meta";

        const senderSpan = document.createElement("span");
        senderSpan.className = "pinned-card-sender" + (isMe ? " is-me" : "");
        if (String(state.activeChatUid || "").startsWith("grp_") && window.NiribiliGroups && typeof window.NiribiliGroups.resolveSenderInfo === "function") {
          const sInfo = window.NiribiliGroups.resolveSenderInfo(state.activeChatUid, pm);
          senderSpan.textContent = sInfo.isMe ? myLabel : sInfo.name;
          if (!sInfo.isMe) senderSpan.style.color = sInfo.color;
        } else {
          senderSpan.textContent = isMe ? myLabel : peerLabel;
        }

        const dot = document.createElement("span");
        dot.className = "pinned-card-dot";
        dot.textContent = "·";

        const timeSpan = document.createElement("span");
        timeSpan.className = "pinned-card-time";
        timeSpan.textContent = formatTime(pm.timestamp);

        meta.appendChild(senderSpan);
        meta.appendChild(dot);
        meta.appendChild(timeSpan);
        top.appendChild(meta);

        const body = document.createElement("div");
        body.className = "pinned-card-text";
        appendTextWithCustomEmojis(body, pm.text || "");

        card.appendChild(top);
        card.appendChild(body);

        const triggerUnpin = async () => {
          rowItem.style.maxHeight = rowItem.offsetHeight + "px";
          card.style.transform = "translateX(-105%)";
          requestAnimationFrame(() => {
            rowItem.classList.add("removing");
          });
          setTimeout(async () => {
            await togglePinMessage(pm);
          }, 185);
        };

        // Swipe LEFT ONLY to unpin + Tap to jump
        let startX = 0;
        let startY = 0;
        let deltaX = 0;
        let swiping = false;
        let horizontalLocked = false;
        let verticalLocked = false;
        let suppressClick = false;

        card.addEventListener("pointerdown", (e) => {
          startX = e.clientX;
          startY = e.clientY;
          deltaX = 0;
          swiping = true;
          horizontalLocked = false;
          verticalLocked = false;
          suppressClick = false;
        });

        card.addEventListener("pointermove", (e) => {
          if (!swiping) return;
          const dx = e.clientX - startX;
          const dy = e.clientY - startY;
          if (!horizontalLocked && !verticalLocked) {
            if (dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              horizontalLocked = true;
              wrap.classList.add("is-swiping");
              card.classList.add("swiping");
              try { card.setPointerCapture(e.pointerId); } catch {}
            } else if (Math.abs(dy) > 10 || dx > 14) {
              verticalLocked = true;
            }
          }
          if (horizontalLocked) {
            deltaX = Math.min(0, dx);
            card.style.transform = `translateX(${deltaX}px)`;
          }
        });

        const finishSwipe = (e) => {
          if (!swiping) return;
          swiping = false;
          card.classList.remove("swiping");
          if (horizontalLocked) {
            suppressClick = true;
            if (deltaX <= -72) {
              triggerUnpin();
            } else {
              card.style.transform = "translateX(0)";
              setTimeout(() => wrap.classList.remove("is-swiping"), 200);
            }
            try { card.releasePointerCapture(e.pointerId); } catch {}
          }
          horizontalLocked = false;
          verticalLocked = false;
        };

        card.addEventListener("pointerup", finishSwipe);
        card.addEventListener("pointercancel", finishSwipe);

        const jumpToThisPinned = () => {
          closePinnedMessagesPage();
          jumpToMessageBubble(pm.clientMsgId);
        };

        card.addEventListener("click", () => {
          if (suppressClick) {
            suppressClick = false;
            return;
          }
          jumpToThisPinned();
        });

        // Direct Jump-to-Message Circular Button
        const jumpBtn = document.createElement("button");
        jumpBtn.type = "button";
        jumpBtn.className = "pinned-jump-btn";
        jumpBtn.title = "Go to message";
        jumpBtn.setAttribute("aria-label", "Go to message");
        jumpBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path><polyline points="12 9 15 12 12 15"></polyline><line x1="9" y1="12" x2="15" y2="12"></line></svg>`;
        jumpBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          jumpToThisPinned();
        });

        wrap.appendChild(bg);
        wrap.appendChild(card);
        rowItem.appendChild(wrap);
        rowItem.appendChild(jumpBtn);
        frag.appendChild(rowItem);
      }

      els.pinnedPageList.appendChild(frag);
    }

    function syncBlockedComposerUI(contact) {
      const isOfficialNy = Boolean(contact && contact.uid === "__ny2027_official__");
      const isGrp = Boolean(contact && (contact.isGroup || String(contact.uid || "").startsWith("grp_")));
      const isDeleted = !isGrp && !isOfficialNy && Boolean(contact && contact.deletedAccount);
      const isBlocked = !isGrp && !isOfficialNy && Boolean(contact && contact.blocked);
      const grpRestriction = isOfficialNy
        ? "✦ Official New Year Greeting · Niribili Team"
        : ((isGrp && window.NiribiliGroups) ? window.NiribiliGroups.getComposerRestriction(contact) : "");
      const reqStatus = (contact && contact.uid !== SAVED_CHAT_UID && !isOfficialNy && !isGrp) ? (contact.requestStatus || "accepted") : "accepted";
      const isReqNone = !isDeleted && !isBlocked && !isGrp && !isOfficialNy && reqStatus === "none";
      const isReqOut = !isDeleted && !isBlocked && !isGrp && !isOfficialNy && reqStatus === "outgoing_pending";
      const isReqIn = !isDeleted && !isBlocked && !isGrp && !isOfficialNy && reqStatus === "incoming_pending";
      const hideComposer = isOfficialNy || isBlocked || isDeleted || isReqNone || isReqOut || isReqIn || Boolean(grpRestriction);
      const headerRight = document.querySelector(".chat-header-right");
      if (headerRight) headerRight.classList.toggle("hidden", isOfficialNy);
      const grpRestBanner = $("group-restricted-banner");
      if (grpRestBanner) {
        grpRestBanner.classList.toggle("hidden", !grpRestriction);
        grpRestBanner.classList.toggle("ny2027-official-footer", isOfficialNy);
        if (isOfficialNy) {
          grpRestBanner.innerHTML = `<span class="ny2027-footer-inner"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="#FDE047"/></svg><span>Official New Year Greeting · Niribili Team</span></span>`;
        } else if (grpRestriction) {
          grpRestBanner.textContent = grpRestriction;
        }
      }

      const delBanner = $("deleted-account-banner");
      const delBannerText = $("deleted-account-banner-text");
      const reqSendBanner = $("request-send-banner");
      const reqOutBanner = $("request-outgoing-banner");
      const reqInBanner = $("request-incoming-banner");

      els.composerForm.classList.toggle("hidden", hideComposer);
      els.blockedBanner.classList.toggle("hidden", !isBlocked || isDeleted);

      if (delBanner) {
        delBanner.classList.toggle("hidden", !isDeleted);
        if (isDeleted && delBannerText) {
          const delFmt = formatDeletedDateTime(contact.deletedAt);
          delBannerText.textContent = delFmt
            ? `Account deleted on ${delFmt}. Past messages & links remain readable.`
            : "This account has been deleted. Past messages & links remain readable.";
        }
      }
      if (reqSendBanner) {
        reqSendBanner.classList.toggle("hidden", !isReqNone);
        const t = $("request-send-title");
        if (isReqNone && t && contact) {
          t.textContent = `Send a message request to ${getContactDisplayName(contact)}`;
        }
      }
      if (reqOutBanner) {
        reqOutBanner.classList.toggle("hidden", !isReqOut);
        const s = $("request-outgoing-sub");
        if (isReqOut && s && contact) {
          s.textContent = `Waiting for ${getContactDisplayName(contact)} to accept before you can send messages.`;
        }
      }
      if (reqInBanner) {
        reqInBanner.classList.toggle("hidden", !isReqIn);
        const t = $("request-incoming-title");
        if (isReqIn && t && contact) {
          t.textContent = `${getContactDisplayName(contact)} sent a message request`;
        }
      }
      if (typeof window.syncP2PDropButton === "function") {
        window.syncP2PDropButton(contact);
      }
    }

    async function setContactBlocked(uid, blocked) {
      const contact = await db.contacts.get(uid);
      if (!contact) return;
      await db.contacts.update(uid, { blocked: Boolean(blocked) });
      const updated = await db.contacts.get(uid);
      if (state.activeChatUid === uid) {
        syncBlockedComposerUI(updated);
      }
      await refreshContacts();
      await refreshPeerProfilePage();
      showToast(blocked ? "User blocked." : "User unblocked.");
    }

    function flashPostOfficeBadge(label) {
      els.postOfficeBadge.textContent = label;
      setTimeout(() => {
        els.postOfficeBadge.textContent = "0 in cloud · Local DB";
      }, 2200);
    }

  return {
    STATUS_RANK,
    upgradeMessageStatus,
    isChatCurrentlyViewed,
    handleIncomingReceipt,
    handleIncomingReaction,
    handleIncomingEdit,
    handleIncomingUnsend,
    handleIncomingPin,
    addChatSystemNotice,
    handleIncomingChatTheme,
    handleIncomingChatNickname,
    isContactAccepted,
    sendMessageRequest,
    cancelMessageRequest,
    acceptMessageRequest,
    declineMessageRequest,
    resyncOutgoingPendingRequests,
    handleIncomingMsgRequest,
    handleIncomingMsgRequestAccept,
    handleIncomingMsgRequestDecline,
    handleIncomingMsgRequestCancel,
    syncContactLastMessage,
    clearChatOsNotifications,
    markChatReadCompletely,
    sendSeenReceiptsForChat,
    ingestIncomingEnvelope,
    scheduleRefreshContacts,
    scheduleDbStatsUpdate,
    sendMessage,
    toggleReaction,
    commitEditMessage,
    unsendMessageForBoth,
    deleteMessageForMe,
    getPinnedCycleIndex: () => pinnedCycleIndex,
    setPinnedCycleIndex: (v) => { pinnedCycleIndex = v; },
    togglePinMessage,
    updatePinnedMsgBanner,
    openPinnedMessagesPage,
    closePinnedMessagesPage,
    renderPinnedMessagesPage,
    syncBlockedComposerUI,
    setContactBlocked,
    flashPostOfficeBadge
  };
}
