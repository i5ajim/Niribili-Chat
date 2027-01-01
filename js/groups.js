// Niribili Groups V1 Engine (ES Module)
export function initNiribiliGroupsV1(deps) {
  const {
    $,
    SAVED_CHAT_UID,
    appendSingleMessageToDom,
    closeAuthModal,
    db,
    els,
    formatSharedContactPreview,
    formatTime,
    getAccurateNow,
    getContactDisplayName,
    getInitials,
    isContactAccepted,
    isMuteAllEnabled,
    loadMessages,
    makeClientId,
    openChat,
    openInChatSearch,
    patchMessageStatusInDom,
    playNotificationPing,
    pushControlEnvelope,
    refreshContacts,
    refreshPeerProfilePage,
    renderMessages,
    scheduleCloudAutoBackup,
    scheduleRefreshContacts,
    setAvatar,
    showToast,
    state,
    syncBlockedComposerUI,
    syncShellState,
    updateActivePeerStatus
  } = deps;

      const SENDER_COLORS = ["#60a5fa", "#a78bfa", "#fb7185", "#34d399", "#fbbf24", "#22d3ee", "#f97316", "#818cf8"];
      const SENDER_GRADIENTS = [
        "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)",
        "linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)",
        "linear-gradient(135deg, #f43f5e 0%, #ec4899 100%)",
        "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)",
        "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
        "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)",
        "linear-gradient(135deg, #fb7185 0%, #f97316 100%)",
        "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)"
      ];
      function hashSeed(uid) {
        let h = 0;
        const s = String(uid || "u");
        for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        return Math.abs(h);
      }
      function pickSenderColor(uid) {
        return SENDER_COLORS[hashSeed(uid) % SENDER_COLORS.length];
      }
      function pickSenderGradient(uid) {
        return SENDER_GRADIENTS[hashSeed(uid) % SENDER_GRADIENTS.length];
      }
      function resolveSenderInfo(groupId, msg) {
        const grp = state.contacts.find((c) => c.uid === groupId);
        const member = grp && Array.isArray(grp.groupMembers)
          ? grp.groupMembers.find((m) => m.uid === msg.senderUid)
          : null;
        const isMe = Boolean(state.user && msg.senderUid === state.user.uid);
        const name = (member && member.displayName) || msg.senderName || msg.senderUsername || (isMe ? "You" : "Member");
        const photoURL = (member && member.photoURL) || msg.senderPhoto || "";
        const seed = msg.senderUid || name;
        return {
          uid: msg.senderUid || "",
          name,
          photoURL,
          isMe,
          color: pickSenderColor(seed),
          gradient: pickSenderGradient(seed)
        };
      }
      function makeToken(len = 10) {
        const chars = "abcdefghjkmnpqrstuvwxyz23456789";
        let out = "";
        for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
      }
      function getMyRole(grp) {
        if (!grp || !state.user || !Array.isArray(grp.groupMembers)) return "none";
        if (grp.groupOwnerUid === state.user.uid) return "owner";
        const m = grp.groupMembers.find((x) => x && x.uid === state.user.uid);
        return m ? (m.role || "member") : "none";
      }
      function isAdminOrOwner(grp) {
        const r = getMyRole(grp);
        return r === "owner" || r === "admin";
      }
      function getDefaultSettings() {
        return {
          sendMessages: "everyone",
          addMembers: "admins",
          editInfo: "admins",
          pinMessages: "admins",
          joinApproval: false
        };
      }
      function canSendMessage(grp) {
        if (!grp) return false;
        const role = getMyRole(grp);
        if (role === "none") return false;
        const s = grp.groupSettings || getDefaultSettings();
        if (s.sendMessages === "admins") return role === "owner" || role === "admin";
        return true;
      }
      function getComposerRestriction(grp) {
        if (!grp) return "";
        const role = getMyRole(grp);
        if (role === "none") return "You are no longer a member of this group.";
        const s = grp.groupSettings || getDefaultSettings();
        if (s.sendMessages === "admins" && role !== "owner" && role !== "admin") {
          return "Only group admins can send messages.";
        }
        return "";
      }

      async function addSystemMsg(groupId, text, ts = Date.now()) {
        if (!db || !db.messages) return;
        const sysMsg = {
          clientMsgId: "sys_" + makeClientId(),
          chatUid: groupId,
          senderUid: "__system__",
          isSystem: true,
          text,
          timestamp: ts,
          status: "seen",
          reactions: {}
        };
        await db.messages.add(sysMsg);
        if (state.activeChatUid === groupId) {
          appendSingleMessageToDom(sysMsg);
        }
      }

      function buildGroupSnapshot(grp) {
        return {
          groupId: grp.uid,
          name: grp.displayName || "Group",
          description: grp.groupDescription || "",
          photoURL: grp.photoURL || "",
          ownerUid: grp.groupOwnerUid || "",
          createdAt: grp.groupCreatedAt || Date.now(),
          inviteToken: grp.groupInviteToken || makeToken(),
          members: Array.isArray(grp.groupMembers) ? grp.groupMembers : [],
          settings: grp.groupSettings || getDefaultSettings(),
          bannedUids: Array.isArray(grp.groupBannedUids) ? grp.groupBannedUids : []
        };
      }

      async function broadcastGroupMeta(grp, systemNoticeText = "", extraTargetUids = []) {
        if (state.mode !== "firebase" || !state.firebase || !state.user) return;
        const snap = buildGroupSnapshot(grp);
        const uidSet = new Set();
        for (const m of snap.members) {
          if (m && m.uid && m.uid !== state.user.uid) uidSet.add(m.uid);
        }
        for (const u of extraTargetUids) {
          if (u && u !== state.user.uid) uidSet.add(u);
        }
        const payload = {
          type: "group_meta_sync",
          groupId: grp.uid,
          groupSnap: snap,
          systemNotice: systemNoticeText || ""
        };
        await Promise.all(Array.from(uidSet).map((uid) => pushControlEnvelope(uid, payload)));
      }

      function stripUndefinedDeep(v) {
        if (Array.isArray(v)) return v.filter((x) => x !== undefined).map(stripUndefinedDeep);
        if (v && typeof v === "object") {
          const out = {};
          for (const [k, val] of Object.entries(v)) {
            if (val !== undefined) out[k] = stripUndefinedDeep(val);
          }
          return out;
        }
        return v;
      }

      async function fanoutGroupMessage(groupId, msgPayload) {
        if (state.mode !== "firebase" || !state.firebase || !state.user) return false;
        const grp = (Array.isArray(state.contacts) ? state.contacts.find((c) => c && c.uid === groupId) : null) || await db.contacts.get(groupId);
        if (!grp || !Array.isArray(grp.groupMembers)) return false;
        const targets = grp.groupMembers.filter((m) => m && m.uid && m.uid !== state.user.uid);
        if (targets.length === 0) return true;
        const { rtdb, ref, push, serverTimestamp } = state.firebase;
        const isWeakNet = Boolean(window.NiribiliTurboNet && window.NiribiliTurboNet.isLowBandwidth());
        const safeText = (msgPayload && typeof msgPayload.text === "string" && msgPayload.text.trim().length > 0)
          ? msgPayload.text
          : (msgPayload && (msgPayload.mediaType === "sticker" || msgPayload.stickerData) ? "Sticker" : (msgPayload && msgPayload.imageUrl ? "📷 Photo" : "[message]"));
        const msgId = (msgPayload && msgPayload.clientMsgId) || makeClientId();
        const msgTs = Number((msgPayload && msgPayload.timestamp) || getAccurateNow());
        const envelope = stripUndefinedDeep({
          type: "group_msg",
          groupId,
          groupName: grp.displayName || "Group",
          groupFallback: buildGroupSnapshot(grp),
          senderUid: state.user.uid,
          senderUsername: state.user.username || "",
          senderName: state.user.displayName || state.user.username || "User",
          senderPhoto: isWeakNet ? "" : (state.user.photoURL || ""),
          timestamp: msgTs,
          serverTs: typeof serverTimestamp === "function" ? serverTimestamp() : msgTs,
          ...msgPayload,
          clientMsgId: msgId,
          text: safeText
        });
        const pushTitle = grp.displayName || "Group";
        const pushTag = `grp-${groupId}`;
        const useTurbo = Boolean(window.NiribiliTurboNet && typeof window.NiribiliTurboNet.enqueueAndSend === "function");
        let anyOk = false;
        await Promise.all(targets.map(async (m) => {
          try {
            let ok = false;
            if (useTurbo) {
              ok = await window.NiribiliTurboNet.enqueueAndSend({
                clientMsgId: msgId,
                outboxId: `${msgId}__${m.uid}`,
                safeKey: `g_${msgId}`,
                receiverUid: m.uid,
                chatUid: groupId,
                payload: envelope,
                previewText: safeText,
                pushTitle,
                pushTag,
                pushChatUid: groupId,
                pushIsGroup: true,
                pushSenderName: envelope.senderName || "",
                timestamp: msgTs
              });
            } else {
              await push(ref(rtdb, `inbox/${m.uid}`), envelope);
              ok = true;
            }
            if (ok) {
              anyOk = true;
              if (typeof triggerBackgroundPush === "function") {
                Promise.resolve(triggerBackgroundPush(m.uid, pushTitle, safeText, pushTag, groupId, {
                  isGroup: true,
                  senderName: envelope.senderName || "",
                  timestamp: msgTs
                })).catch(() => {});
              }
            }
          } catch (err) {
            console.warn("Group fanout error for", m.uid, err);
          }
        }));
        return anyOk;
      }

      async function handleEnvelope(env) {
        if (!env || !env.type) return;
        const groupId = env.groupId;
        if (!groupId) return;

        if (env.type === "group_meta_sync" && env.groupSnap) {
          const snap = env.groupSnap;
          const existing = await db.contacts.get(groupId);
          const senderUid = env.senderUid || "";
          const snapMembers = Array.isArray(snap.members) ? snap.members : [];
          if (!existing) {
            const senderContact = senderUid ? await db.contacts.get(senderUid) : null;
            if (senderContact && senderContact.blocked) return;
            if (!senderUid || !snapMembers.some((m) => m && m.uid === senderUid)) return;
          } else {
            const existingMembers = Array.isArray(existing.groupMembers) ? existing.groupMembers : [];
            const senderEntry = existingMembers.find((m) => m && m.uid === senderUid);
            const senderIsOwner = Boolean(senderUid && (existing.groupOwnerUid === senderUid || (senderEntry && senderEntry.role === "owner")));
            const senderIsAdmin = Boolean(senderEntry && senderEntry.role === "admin");
            const existingSettings = existing.groupSettings || getDefaultSettings();
            if (!senderEntry && !senderIsOwner) return;
            if (!senderIsOwner && !senderIsAdmin) {
              const canEditInfo = existingSettings.editInfo === "everyone";
              const canAddMembers = existingSettings.addMembers === "everyone";
              if (!canEditInfo && !canAddMembers) return;
              const ts = env.timestamp || Date.now();
              const safePatch = {
                lastMessage: env.systemNotice || existing.lastMessage,
                lastMessageAt: Math.max(existing.lastMessageAt || 0, ts)
              };
              if (canEditInfo) {
                if (snap.name) safePatch.displayName = snap.name;
                if (typeof snap.photoURL === "string") safePatch.photoURL = snap.photoURL;
                if (typeof snap.description === "string") safePatch.groupDescription = snap.description;
              }
              if (canAddMembers) {
                const existingIds = new Set(existingMembers.map((m) => m && m.uid));
                const existingBanned = new Set(Array.isArray(existing.groupBannedUids) ? existing.groupBannedUids : []);
                const addedOnly = snapMembers
                  .filter((m) => m && m.uid && !existingIds.has(m.uid) && !existingBanned.has(m.uid))
                  .map((m) => ({ ...m, role: "member" }));
                if (addedOnly.length > 0) {
                  safePatch.groupMembers = [...existingMembers, ...addedOnly];
                }
              }
              await db.contacts.update(groupId, safePatch);
              if (env.systemNotice) await addSystemMsg(groupId, env.systemNotice, ts);
              await refreshContacts();
              if (state.activeChatUid === groupId) {
                const refreshed = await db.contacts.get(groupId);
                setAvatar(els.peerAvatar, refreshed);
                els.peerName.textContent = refreshed.displayName;
                syncBlockedComposerUI(refreshed);
                updateActivePeerStatus();
              }
              if (!$("group-info-page").classList.contains("hidden") && currentInfoGroupId === groupId) {
                renderGroupInfoPage(groupId);
              }
              return;
            }
            if (!senderIsOwner) {
              snap.ownerUid = existing.groupOwnerUid || snap.ownerUid;
              if (existing.groupOwnerUid && !snapMembers.some((m) => m && m.uid === existing.groupOwnerUid)) {
                const origOwner = existingMembers.find((m) => m && m.uid === existing.groupOwnerUid);
                if (origOwner) snap.members = [origOwner, ...snapMembers];
              }
            }
          }
          const finalMembers = Array.isArray(snap.members) ? snap.members : [];
          const amMember = state.user && finalMembers.some((m) => m && m.uid === state.user.uid);
          const ts = env.timestamp || Date.now();
          const record = {
            uid: groupId,
            isGroup: true,
            username: groupId,
            displayName: snap.name || "Group",
            photoURL: snap.photoURL || "",
            groupDescription: snap.description || "",
            groupOwnerUid: snap.ownerUid || "",
            groupCreatedAt: snap.createdAt || ts,
            groupInviteToken: snap.inviteToken || makeToken(),
            groupMembers: finalMembers,
            groupSettings: snap.settings || getDefaultSettings(),
            groupBannedUids: snap.bannedUids || [],
            requestStatus: "accepted",
            archived: existing ? Boolean(existing.archived) : false,
            pinned: existing ? Boolean(existing.pinned) : false,
            muted: existing ? Boolean(existing.muted) : false,
            unreadCount: existing ? (existing.unreadCount || 0) : (amMember ? 1 : 0),
            lastMessage: env.systemNotice || (existing ? existing.lastMessage : `${env.senderName || "Someone"} created the group`),
            lastMessageAt: Math.max(existing ? (existing.lastMessageAt || 0) : 0, ts)
          };
          await db.contacts.put(record);
          if (env.systemNotice) {
            await addSystemMsg(groupId, env.systemNotice, ts);
          }
          await refreshContacts();
          if (state.activeChatUid === groupId) {
            const refreshed = await db.contacts.get(groupId);
            setAvatar(els.peerAvatar, refreshed);
            els.peerName.textContent = refreshed.displayName;
            syncBlockedComposerUI(refreshed);
            updateActivePeerStatus();
          }
          if (!$("group-info-page").classList.contains("hidden") && currentInfoGroupId === groupId) {
            renderGroupInfoPage(groupId);
          }
          return;
        }

        if (env.type === "group_msg") {
          let grp = await db.contacts.get(groupId);
          if (!grp && env.groupFallback) {
            const senderContact = env.senderUid ? await db.contacts.get(env.senderUid) : null;
            if (senderContact && senderContact.blocked) return;
            const fb = env.groupFallback;
            const fbMembers = Array.isArray(fb.members) ? fb.members : [];
            if (!env.senderUid || !fbMembers.some((m) => m && m.uid === env.senderUid)) return;
            grp = {
              uid: groupId,
              isGroup: true,
              username: groupId,
              displayName: fb.name || env.groupName || "Group",
              photoURL: fb.photoURL || "",
              groupDescription: fb.description || "",
              groupOwnerUid: fb.ownerUid || "",
              groupCreatedAt: fb.createdAt || Date.now(),
              groupInviteToken: fb.inviteToken || makeToken(),
              groupMembers: fbMembers,
              groupSettings: fb.settings || getDefaultSettings(),
              groupBannedUids: Array.isArray(fb.bannedUids) ? fb.bannedUids : [],
              requestStatus: "accepted",
              deletedAccount: false,
              archived: false,
              pinned: false,
              muted: false,
              unreadCount: 0,
              lastMessage: "",
              lastMessageAt: env.timestamp || Date.now()
            };
            await db.contacts.put(grp);
          }
          if (!grp) return;
          if (Array.isArray(grp.groupBannedUids) && grp.groupBannedUids.includes(env.senderUid)) return;
          if (Array.isArray(grp.groupMembers) && grp.groupMembers.length > 0 && !grp.groupMembers.some((m) => m && m.uid === env.senderUid)) return;
          if (env.clientMsgId) {
            const dup = await db.messages.where("clientMsgId").equals(env.clientMsgId).first();
            if (dup) return;
          }
          const nowAcc = getAccurateNow();
          const rawGrpTs = Number(env.serverTs || env.timestamp || 0);
          const ts = rawGrpTs > 0 ? Math.min(rawGrpTs, nowAcc) : nowAcc;
          const msgObj = {
            clientMsgId: env.clientMsgId || makeClientId(),
            chatUid: groupId,
            senderUid: env.senderUid,
            senderName: env.senderName || env.senderUsername || "Member",
            senderUsername: env.senderUsername || "",
            senderPhoto: env.senderPhoto || "",
            text: env.text || "",
            timestamp: ts,
            status: "delivered",
            reactions: {},
            replyTo: env.replyTo || null,
            forwarded: Boolean(env.forwarded),
            type: env.mediaType === "sticker" || env.stickerData ? "sticker" : (env.mediaType === "voice" ? "voice" : (env.mediaType === "image" || env.imageUrl ? "image" : undefined)),
            mediaType: env.mediaType || (env.stickerData ? "sticker" : undefined),
            imageUrl: env.imageUrl || undefined,
            imageCaption: env.imageCaption || undefined,
            imageWidth: env.imageWidth || undefined,
            imageHeight: env.imageHeight || undefined,
            isHd: Boolean(env.isHd),
            voiceDuration: env.mediaType === "voice" ? Number(env.voiceDuration || 0) : undefined,
            voiceMime: env.mediaType === "voice" ? (env.voiceMime || "audio/webm") : undefined,
            voicePeaks: env.mediaType === "voice" && Array.isArray(env.voicePeaks) ? env.voicePeaks : undefined,
            voiceAnc: env.mediaType === "voice" ? Boolean(env.voiceAnc) : undefined,
            stickerId: (env.mediaType === "sticker" || env.stickerData) ? (env.stickerId || "") : undefined,
            stickerData: (env.mediaType === "sticker" || env.stickerData) ? (env.stickerData || "") : undefined,
            stickerMime: (env.mediaType === "sticker" || env.stickerData) ? (env.stickerMime || "image/webp") : undefined
          };
          if (msgObj.type === "voice" && env.voiceData && typeof window.saveIncomingVoiceBase64 === "function") {
            await window.saveIncomingVoiceBase64(msgObj.clientMsgId, groupId, env.voiceData, msgObj.voiceMime, ts);
          }
          if (typeof window.markPeerLiveActivity === "function" && env.senderUid) window.markPeerLiveActivity(env.senderUid);
          await db.messages.add(msgObj);
          const rawPreviewText = msgObj.type === "sticker"
            ? "Sticker"
            : (msgObj.text || (msgObj.imageUrl ? "📷 Photo" : ""));
          const cleanPreviewBody = (typeof formatSharedContactPreview === "function")
            ? formatSharedContactPreview(rawPreviewText)
            : rawPreviewText;
          const preview = `${msgObj.senderName}: ${cleanPreviewBody}`;
          const isGroupViewed = state.activeChatUid === groupId
            && !document.hidden
            && (!els.activeChat || !els.activeChat.classList.contains("hidden"))
            && !(window.innerWidth <= 768 && els.viewApp && els.viewApp.getAttribute("data-mobile-view") !== "chat");
          const isNewerGrp = ts >= (Number(grp.lastMessageAt) || 0);
          const grpPatch = {
            unreadCount: isGroupViewed ? 0 : (grp.unreadCount || 0) + 1
          };
          if (isNewerGrp) {
            if (typeof window.clearChatListOutStatus === "function") {
              window.clearChatListOutStatus(groupId);
            }
            grpPatch.lastMessage = preview;
            grpPatch.lastMessageAt = ts;
            grpPatch.lastMsgFromMe = false;
            grpPatch.lastOutStatus = "";
            grpPatch.lastPreviewIsReaction = false;
          }
          await db.contacts.update(groupId, grpPatch);
          scheduleRefreshContacts();
          if (state.activeChatUid === groupId) {
            const lastLoadedTs = state.messages.length > 0 ? (Number(state.messages[state.messages.length - 1].timestamp) || 0) : 0;
            if (ts >= lastLoadedTs) {
              appendSingleMessageToDom(msgObj);
            } else {
              await loadMessages(groupId);
            }
          }
          if (isGroupViewed) {
            if (typeof window.triggerWordEffectForMessage === "function") {
              window.triggerWordEffectForMessage(groupId, msgObj.text || "", { coalesce: true, onlyIfMatched: true });
            }
          } else if (typeof window.recordPendingWordEffectForChat === "function") {
            window.recordPendingWordEffectForChat(groupId, msgObj.text || "", ts, { onlyIfMatched: true });
          }
          if (!isGroupViewed && !grp.muted && !isMuteAllEnabled()) {
            playNotificationPing();
            if (state.activeChatUid && state.activeChatUid !== groupId && typeof window.showInChatIncomingBanner === "function") {
              const rawGrpText = cleanPreviewBody || (msgObj.imageUrl ? "📷 Photo" : "");
              window.showInChatIncomingBanner({
                chatUid: groupId,
                title: grp.displayName || "Group",
                subtitle: msgObj.senderName || "Member",
                text: grp.notifEncrypt ? "🔒 Encrypted message" : rawGrpText,
                photoURL: grp.photoURL || "",
                isGroup: true,
                timestamp: ts
              });
            }
          }
          // Send group_delivered receipt immediately back to the sender (and group_seen if currently viewed)
          if (state.mode === "firebase" && state.user && env.senderUid && env.senderUid !== state.user.uid) {
            pushControlEnvelope(env.senderUid, {
              type: "group_delivered",
              groupId,
              clientMsgId: msgObj.clientMsgId,
              senderUid: state.user.uid,
              timestamp: Date.now()
            }).catch(() => {});
            if (isGroupViewed) {
              sendGroupSeenReceipts(groupId).catch(() => {});
            }
          }
          return;
        }

        if (env.type === "group_member_leave") {
          const grp = await db.contacts.get(groupId);
          if (!grp || !Array.isArray(grp.groupMembers)) return;
          const leaving = grp.groupMembers.find((m) => m.uid === env.senderUid);
          if (!leaving) return;
          const nextMembers = grp.groupMembers.filter((m) => m.uid !== env.senderUid);
          const isOwnerLeaving = env.senderUid === grp.groupOwnerUid || leaving.role === "owner";
          const nextOwner = (isOwnerLeaving && env.newOwnerUid && nextMembers.some((m) => m.uid === env.newOwnerUid))
            ? env.newOwnerUid
            : grp.groupOwnerUid;
          if (nextOwner !== grp.groupOwnerUid) {
            nextMembers.forEach((m) => { if (m.uid === nextOwner) m.role = "owner"; });
          }
          const notice = `${(leaving && leaving.displayName) || env.senderName || "A member"} left the group`;
          await db.contacts.update(groupId, {
            groupMembers: nextMembers,
            groupOwnerUid: nextOwner,
            lastMessage: notice,
            lastMessageAt: Date.now()
          });
          await addSystemMsg(groupId, notice);
          await refreshContacts();
          if (state.activeChatUid === groupId) updateActivePeerStatus();
          if (!$("group-info-page").classList.contains("hidden") && currentInfoGroupId === groupId) {
            renderGroupInfoPage(groupId);
          }
          return;
        }

        if (env.type === "group_join_req") {
          const grp = await db.contacts.get(groupId);
          if (!grp || !isAdminOrOwner(grp)) return;
          if (!env.token || env.token !== grp.groupInviteToken) return;
          const banned = Array.isArray(grp.groupBannedUids) ? grp.groupBannedUids : [];
          if (banned.includes(env.senderUid)) return;
          const already = (grp.groupMembers || []).some((m) => m.uid === env.senderUid);
          if (already) {
            await broadcastGroupMeta(grp, "", [env.senderUid]);
            return;
          }
          const settings = grp.groupSettings || getDefaultSettings();
          const applicant = {
            uid: env.senderUid,
            username: env.senderUsername || "user",
            displayName: env.senderName || env.senderUsername || "User",
            photoURL: env.senderPhoto || "",
            role: "member",
            joinedAt: Date.now()
          };
          if (settings.joinApproval) {
            const pending = Array.isArray(grp.pendingJoinRequests) ? [...grp.pendingJoinRequests] : [];
            if (!pending.some((p) => p.uid === applicant.uid)) {
              pending.push(applicant);
              await db.contacts.update(groupId, { pendingJoinRequests: pending });
              await refreshContacts();
              showToast(`${applicant.displayName} requested to join ${grp.displayName}. Open Group Info to approve.`);
              if (!$("group-info-page").classList.contains("hidden") && currentInfoGroupId === groupId) {
                renderGroupInfoPage(groupId);
              }
            }
          } else {
            const nextMembers = [...(grp.groupMembers || []), applicant];
            const notice = `${applicant.displayName} joined via invite link`;
            await db.contacts.update(groupId, {
              groupMembers: nextMembers,
              lastMessage: notice,
              lastMessageAt: Date.now()
            });
            const updated = await db.contacts.get(groupId);
            await addSystemMsg(groupId, notice);
            await broadcastGroupMeta(updated, notice);
            await refreshContacts();
            if (state.activeChatUid === groupId) updateActivePeerStatus();
            if (!$("group-info-page").classList.contains("hidden") && currentInfoGroupId === groupId) {
              renderGroupInfoPage(groupId);
            }
          }
          return;
        }

        if (env.type === "group_delivered" && env.clientMsgId && env.senderUid) {
          const existingMsg = await db.messages.where("clientMsgId").equals(env.clientMsgId).first();
          if (existingMsg && existingMsg.chatUid === groupId) {
            const delivered = Array.isArray(existingMsg.deliveredTo) ? [...existingMsg.deliveredTo] : [];
            const deliveredAtMap = (existingMsg.deliveredAtMap && typeof existingMsg.deliveredAtMap === "object")
              ? { ...existingMsg.deliveredAtMap }
              : {};
            const delivTs = Number(env.timestamp) || Date.now();
            let changed = false;
            if (!delivered.includes(env.senderUid)) {
              delivered.push(env.senderUid);
              changed = true;
            }
            if (!deliveredAtMap[env.senderUid]) {
              deliveredAtMap[env.senderUid] = delivTs;
              changed = true;
            }
            if (changed) {
              const grp = await db.contacts.get(groupId);
              const nextStatus = resolveGroupTickStatusForRecord(grp, { ...existingMsg, deliveredTo: delivered });
              await db.messages.update(existingMsg.id, { deliveredTo: delivered, deliveredAtMap, status: nextStatus });
              if (state.activeChatUid === groupId) {
                const mem = state.messages.find((m) => m.clientMsgId === env.clientMsgId);
                if (mem) {
                  mem.deliveredTo = delivered;
                  mem.deliveredAtMap = deliveredAtMap;
                  mem.status = nextStatus;
                }
                patchMessageStatusInDom(env.clientMsgId, nextStatus);
              }
            }
          }
          return;
        }

        if (env.type === "group_seen" && env.clientMsgId && env.senderUid) {
          const existingMsg = await db.messages.where("clientMsgId").equals(env.clientMsgId).first();
          const grp = await db.contacts.get(groupId);
          const cutoffTs = existingMsg && existingMsg.chatUid === groupId
            ? (existingMsg.timestamp || Date.now())
            : (env.timestamp || Date.now());
          const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
          const allGrpMsgs = await db.messages
            .where("[chatUid+timestamp]")
            .between([groupId, minKey], [groupId, cutoffTs], true, true)
            .toArray();
          const seenTs = Number(env.timestamp) || Date.now();
          const entry = {
            uid: env.senderUid,
            displayName: env.senderName || "Member",
            photoURL: env.senderPhoto || "",
            seenAt: seenTs
          };
          let changed = false;
          for (const m of allGrpMsgs) {
            if (!m || m.isSystem || m.senderUid === env.senderUid) continue;
            const seenBy = Array.isArray(m.seenBy) ? [...m.seenBy] : [];
            const delivered = Array.isArray(m.deliveredTo) ? [...m.deliveredTo] : [];
            const deliveredAtMap = (m.deliveredAtMap && typeof m.deliveredAtMap === "object")
              ? { ...m.deliveredAtMap }
              : {};
            const alreadySeen = seenBy.some((s) => (typeof s === "string" ? s : (s && s.uid)) === env.senderUid);
            if (alreadySeen && m.clientMsgId !== env.clientMsgId) continue;
            if (!delivered.includes(env.senderUid)) delivered.push(env.senderUid);
            if (!deliveredAtMap[env.senderUid]) deliveredAtMap[env.senderUid] = seenTs;
            const idx = seenBy.findIndex((s) => (typeof s === "string" ? s : (s && s.uid)) === env.senderUid);
            if (idx >= 0) seenBy[idx] = entry; else seenBy.push(entry);
            const nextStatus = resolveGroupTickStatusForRecord(grp, { ...m, deliveredTo: delivered, seenBy });
            await db.messages.update(m.id, { deliveredTo: delivered, deliveredAtMap, seenBy, status: nextStatus });
            if (state.activeChatUid === groupId) {
              const mem = state.messages.find((x) => x && x.clientMsgId === m.clientMsgId);
              if (mem) {
                mem.deliveredTo = delivered;
                mem.deliveredAtMap = deliveredAtMap;
                mem.status = nextStatus;
                mem.seenBy = seenBy;
              }
            }
            changed = true;
          }
          if (changed && state.activeChatUid === groupId) {
            renderMessages();
          }
          return;
        }

        if (env.type === "group_deleted") {
          const grp = await db.contacts.get(groupId);
          if (!grp) return;
          if (grp.groupOwnerUid && env.senderUid !== grp.groupOwnerUid) return;
          await db.contacts.update(groupId, {
            groupMembers: [],
            lastMessage: "This group was deleted by the owner",
            lastMessageAt: Date.now()
          });
          await addSystemMsg(groupId, "This group was deleted by the owner");
          await refreshContacts();
          if (state.activeChatUid === groupId) {
            const updated = await db.contacts.get(groupId);
            syncBlockedComposerUI(updated);
          }
        }
      }

      function resolveGroupTickStatusForRecord(grp, msg) {
        if (!msg) return "sent";
        const myUid = (state.user && state.user.uid) ? state.user.uid : "";
        const members = grp && Array.isArray(grp.groupMembers) ? grp.groupMembers : [];
        const otherUids = members.map((m) => m.uid).filter((u) => u && u !== myUid);

        const seenSet = new Set();
        if (Array.isArray(msg.seenBy)) {
          for (const s of msg.seenBy) {
            const uid = typeof s === "string" ? s : (s && s.uid);
            if (uid && (otherUids.length === 0 || otherUids.includes(uid))) seenSet.add(uid);
          }
        }
        const delivSet = new Set(seenSet);
        if (Array.isArray(msg.deliveredTo)) {
          for (const uid of msg.deliveredTo) {
            if (uid && (otherUids.length === 0 || otherUids.includes(uid))) delivSet.add(uid);
          }
        }

        // If at least one member already received/seen the message, NEVER show clock (sending) or failed!
        if (otherUids.length > 0 && seenSet.size >= otherUids.length) return "seen";
        if (otherUids.length > 0 && delivSet.size >= otherUids.length) return "delivered";
        if (seenSet.size > 0 || delivSet.size > 0) return "sent";

        if (msg.status === "sending" || msg.status === "failed") return msg.status;
        if (otherUids.length === 0) return msg.status || "sent";
        return "sent";
      }

      function getImplicitMemberActivityMap(msgs) {
        // Any member who sent a message at timestamp T has implicitly seen all earlier messages (<= T)
        const latestSentByUid = new Map();
        if (!Array.isArray(msgs)) return latestSentByUid;
        for (const m of msgs) {
          if (!m || m.isSystem || !m.senderUid) continue;
          const prev = latestSentByUid.get(m.senderUid) || 0;
          if ((m.timestamp || 0) > prev) latestSentByUid.set(m.senderUid, m.timestamp || 0);
        }
        return latestSentByUid;
      }

      function resolveGroupTickStatus(groupId, msg) {
        const grp = state.contacts.find((c) => c.uid === groupId);
        if (!msg) return "sent";
        // Merge implicit seen from any member who replied/sent after this message
        const myUid = (state.user && state.user.uid) ? state.user.uid : "";
        const mergedSeen = Array.isArray(msg.seenBy) ? [...msg.seenBy] : [];
        const seenUids = new Set(mergedSeen.map((s) => (typeof s === "string" ? s : (s && s.uid))));
        if (state.activeChatUid === groupId && Array.isArray(state.messages)) {
          const activityMap = getImplicitMemberActivityMap(state.messages);
          for (const [uid, maxTs] of activityMap.entries()) {
            if (uid && uid !== myUid && uid !== msg.senderUid && maxTs >= (msg.timestamp || 0) && !seenUids.has(uid)) {
              mergedSeen.push({ uid, seenAt: maxTs });
              seenUids.add(uid);
            }
          }
        }
        return resolveGroupTickStatusForRecord(grp, { ...msg, seenBy: mergedSeen });
      }

      function buildSeenAvatarsMap(groupId, msgs) {
        const result = new Map();
        if (!Array.isArray(msgs) || msgs.length === 0) return result;
        const grp = state.contacts.find((c) => c.uid === groupId);
        const members = grp && Array.isArray(grp.groupMembers) ? grp.groupMembers : [];
        const memberMap = new Map(members.map((m) => [m.uid, m]));
        const myUid = (state.user && state.user.uid) ? state.user.uid : "";
        const activityMap = getImplicitMemberActivityMap(msgs);

        // Messenger behavior: show each member's circular mini avatar under the latest message they saw
        const lastSeenByUid = new Map();
        for (let i = 0; i < msgs.length; i++) {
          const m = msgs[i];
          if (!m || m.isSystem || !m.clientMsgId) continue;
          const mTs = m.timestamp || 0;

          // 1. Explicit seenBy receipts
          if (Array.isArray(m.seenBy)) {
            for (const s of m.seenBy) {
              const uid = typeof s === "string" ? s : (s && s.uid);
              if (!uid || uid === myUid) continue;
              const mem = memberMap.get(uid);
              lastSeenByUid.set(uid, {
                msgId: m.clientMsgId,
                msgIndex: i,
                msgSenderUid: m.senderUid || "",
                uid,
                displayName: (typeof s === "object" && s.displayName) || (mem && mem.displayName) || "Member",
                photoURL: (typeof s === "object" && s.photoURL) || (mem && mem.photoURL) || "",
                seenAt: (typeof s === "object" && s.seenAt) || mTs
              });
            }
          }

          // 2. Implicit seen (Messenger-style): if a member sent a message at/after mTs (including this message itself), they have seen up to here!
          for (const [uid, maxTs] of activityMap.entries()) {
            if (!uid || uid === myUid) continue;
            if (maxTs >= mTs) {
              const prev = lastSeenByUid.get(uid);
              if (!prev || i > prev.msgIndex) {
                const mem = memberMap.get(uid);
                lastSeenByUid.set(uid, {
                  msgId: m.clientMsgId,
                  msgIndex: i,
                  msgSenderUid: m.senderUid || "",
                  uid,
                  displayName: (mem && mem.displayName) || (m.senderUid === uid ? m.senderName : "") || "Member",
                  photoURL: (mem && mem.photoURL) || (m.senderUid === uid ? m.senderPhoto : "") || "",
                  seenAt: maxTs
                });
              }
            }
          }
        }

        for (const info of lastSeenByUid.values()) {
          if (!result.has(info.msgId)) result.set(info.msgId, []);
          result.get(info.msgId).push(info);
        }
        return result;
      }

      const grpSeenModal = $("grp-seen-modal");
      const grpSeenClose = $("grp-seen-close");
      if (grpSeenClose && grpSeenModal) {
        grpSeenClose.addEventListener("click", () => grpSeenModal.classList.add("hidden"));
        grpSeenModal.addEventListener("click", (e) => {
          if (e.target === grpSeenModal) grpSeenModal.classList.add("hidden");
        });
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && !grpSeenModal.classList.contains("hidden")) {
            grpSeenModal.classList.add("hidden");
          }
        });
      }

      function formatGrpDetailDateTime(ts, includeTodayWord = false) {
        const n = Number(ts || 0);
        if (!n || !Number.isFinite(n)) return "";
        const d = new Date(n);
        const now = new Date();
        const timeStr = formatTime(n);
        const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
        if (sameDay) return includeTodayWord ? `Today, ${timeStr}` : timeStr;
        const yest = new Date(now);
        yest.setDate(now.getDate() - 1);
        const isYest = d.getFullYear() === yest.getFullYear() && d.getMonth() === yest.getMonth() && d.getDate() === yest.getDate();
        if (isYest) return `Yesterday, ${timeStr}`;
        const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
        return `${dateStr}, ${timeStr}`;
      }

      function getGrpMsgPreviewLabel(m) {
        if (!m) return "";
        if (m.unsent) return "Unsent message";
        if (m.type === "sticker" || m.mediaType === "sticker" || m.stickerData) return "Sticker";
        if (m.type === "voice" || m.mediaType === "voice" || m.voiceData) return "Voice message";
        if (m.type === "video" || m.mediaType === "video") return m.text ? `Video · ${m.text}` : "Video";
        if (m.type === "image" || m.mediaType === "image" || m.imageUrl) {
          const cap = String(m.imageCaption || m.text || "").trim();
          return cap ? `Photo · ${cap}` : "Photo";
        }
        const txt = String(m.text || "").trim();
        return txt.length > 96 ? txt.slice(0, 96) + "…" : (txt || "Message");
      }

      async function openSeenInfoModal(groupId, rawMsg) {
        if (!grpSeenModal || !rawMsg) return;
        // Always resolve freshest message record so live delivered/seen updates are never stale
        let msg = rawMsg;
        if (rawMsg.clientMsgId && Array.isArray(state.messages)) {
          const mem = state.messages.find((x) => x && x.clientMsgId === rawMsg.clientMsgId);
          if (mem) msg = mem;
        }
        if (rawMsg.clientMsgId && db && db.messages) {
          try {
            const dbRec = await db.messages.where("clientMsgId").equals(rawMsg.clientMsgId).first();
            if (dbRec) msg = dbRec;
          } catch {}
        }

        const grp = state.contacts.find((c) => c.uid === groupId);
        const members = grp && Array.isArray(grp.groupMembers) ? grp.groupMembers : [];
        const myUid = (state.user && state.user.uid) ? state.user.uid : "";
        const others = members.filter((m) => m && m.uid && m.uid !== msg.senderUid && m.uid !== myUid);

        const deliveredAtMap = (msg.deliveredAtMap && typeof msg.deliveredAtMap === "object")
          ? msg.deliveredAtMap
          : {};

        const seenMap = new Map();
        if (Array.isArray(msg.seenBy)) {
          for (const s of msg.seenBy) {
            const uid = typeof s === "string" ? s : (s && s.uid);
            if (!uid || uid === msg.senderUid || uid === myUid) continue;
            seenMap.set(uid, typeof s === "object" ? s : { uid, seenAt: msg.timestamp });
          }
        }
        if (state.activeChatUid === groupId && Array.isArray(state.messages)) {
          const activityMap = getImplicitMemberActivityMap(state.messages);
          for (const [uid, maxTs] of activityMap.entries()) {
            if (uid && uid !== msg.senderUid && uid !== myUid && maxTs >= (msg.timestamp || 0) && !seenMap.has(uid)) {
              seenMap.set(uid, { uid, seenAt: maxTs, implicit: true });
            }
          }
        }
        const delivSet = new Set(Array.isArray(msg.deliveredTo) ? msg.deliveredTo : []);

        const seenPeople = [];
        const deliveredOnly = [];
        const pendingPeople = [];

        for (const m of others) {
          const delivAt = Number(deliveredAtMap[m.uid] || 0);
          if (seenMap.has(m.uid)) {
            const sObj = seenMap.get(m.uid);
            seenPeople.push({
              ...m,
              seenAt: Number(sObj.seenAt || msg.timestamp || 0),
              deliveredAt: delivAt,
              implicit: Boolean(sObj.implicit)
            });
          } else if (delivSet.has(m.uid)) {
            deliveredOnly.push({ ...m, deliveredAt: delivAt });
          } else {
            pendingPeople.push(m);
          }
        }

        seenPeople.sort((a, b) => (b.seenAt || 0) - (a.seenAt || 0));
        deliveredOnly.sort((a, b) => (b.deliveredAt || 0) - (a.deliveredAt || 0));

        const subEl = $("grp-seen-sheet-sub");
        const statsEl = $("grp-seen-stats-bar");
        const fillEl = $("grp-seen-progress-fill");
        const bodyEl = $("grp-seen-sheet-body");

        const sentStr = formatGrpDetailDateTime(msg.timestamp, true) || "--:--";
        const senderLabel = msg.senderUid === myUid
          ? "You"
          : (resolveSenderInfo(groupId, msg).name || msg.senderName || "Member");
        if (subEl) {
          subEl.textContent = `Sent ${sentStr}`;
        }

        if (statsEl) {
          statsEl.innerHTML = `
            <div class="grp-seen-stat-pill is-seen">
              <span class="grp-seen-stat-num">${seenPeople.length}</span>
              <span class="grp-seen-stat-lbl">Seen</span>
            </div>
            <div class="grp-seen-stat-pill is-deliv">
              <span class="grp-seen-stat-num">${deliveredOnly.length}</span>
              <span class="grp-seen-stat-lbl">Delivered</span>
            </div>
            <div class="grp-seen-stat-pill is-off">
              <span class="grp-seen-stat-num">${pendingPeople.length}</span>
              <span class="grp-seen-stat-lbl">Pending</span>
            </div>
          `;
        }
        if (fillEl) {
          const pct = others.length > 0 ? Math.round((seenPeople.length / others.length) * 100) : 0;
          fillEl.style.width = `${pct}%`;
        }
        if (!bodyEl) return;
        bodyEl.innerHTML = "";

        // Message summary & delivery timeline card
        const previewCard = document.createElement("div");
        previewCard.className = "grp-seen-preview-card";
        const previewTop = document.createElement("div");
        previewTop.className = "grp-seen-preview-top";
        const senderSpan = document.createElement("span");
        senderSpan.className = "grp-seen-preview-sender";
        senderSpan.textContent = senderLabel;
        const sentSpan = document.createElement("span");
        sentSpan.className = "grp-seen-preview-time";
        sentSpan.textContent = sentStr;
        previewTop.append(senderSpan, sentSpan);

        const previewTxt = document.createElement("div");
        previewTxt.className = "grp-seen-preview-text";
        previewTxt.textContent = getGrpMsgPreviewLabel(msg);

        const totalDelivered = seenPeople.length + deliveredOnly.length;
        const previewMeta = document.createElement("div");
        previewMeta.className = "grp-seen-preview-meta";
        previewMeta.textContent = others.length > 0
          ? `Seen by ${seenPeople.length}/${others.length} · Delivered to ${totalDelivered}/${others.length}`
          : "Only you in this group";

        previewCard.append(previewTop, previewTxt, previewMeta);
        bodyEl.appendChild(previewCard);

        const makePersonRow = (p, badgeText, badgeCls, metaLines) => {
          const row = document.createElement("div");
          row.className = "grp-seen-person";
          const av = document.createElement("span");
          av.className = "grp-seen-person-av";
          av.style.background = pickSenderGradient(p.uid || p.displayName);
          if (p.photoURL) {
            const im = document.createElement("img");
            im.src = p.photoURL;
            im.alt = "";
            im.referrerPolicy = "no-referrer";
            im.onerror = () => { av.textContent = getInitials(p.displayName, ""); };
            av.appendChild(im);
          } else {
            av.textContent = getInitials(p.displayName, "");
          }
          const info = document.createElement("div");
          info.className = "grp-seen-person-info";
          const nm = document.createElement("div");
          nm.className = "grp-seen-person-name";
          nm.textContent = p.displayName || "Member";
          info.appendChild(nm);
          const lines = Array.isArray(metaLines) ? metaLines.filter(Boolean) : (metaLines ? [metaLines] : []);
          for (const line of lines) {
            const mt = document.createElement("div");
            mt.className = "grp-seen-person-meta";
            mt.textContent = line;
            info.appendChild(mt);
          }
          const badge = document.createElement("span");
          badge.className = `grp-seen-badge ${badgeCls}`;
          badge.textContent = badgeText || "";
          row.append(av, info, badge);
          return row;
        };

        const addSection = (titleHtml, list, fn) => {
          if (list.length === 0) return;
          const sec = document.createElement("div");
          sec.className = "grp-seen-sec-card";
          const h = document.createElement("div");
          h.className = "grp-seen-sec-title";
          h.innerHTML = titleHtml;
          sec.appendChild(h);
          for (const item of list) sec.appendChild(fn(item));
          bodyEl.appendChild(sec);
        };

        addSection(
          `<span style="color:#38bdf8;">✓✓</span> Seen by (${seenPeople.length})`,
          seenPeople,
          (p) => {
            const seenStr = p.seenAt ? formatGrpDetailDateTime(p.seenAt, false) : "Seen";
            const meta = [];
            if (p.deliveredAt && p.seenAt && Math.abs(p.seenAt - p.deliveredAt) >= 15000) {
              meta.push(`Delivered ${formatGrpDetailDateTime(p.deliveredAt, false)}`);
            } else if (p.deliveredAt) {
              meta.push(`Delivered ${formatGrpDetailDateTime(p.deliveredAt, false)}`);
            } else if (p.username) {
              meta.push(`@${p.username}`);
            }
            if (p.username && p.deliveredAt) {
              meta[0] = `@${p.username} · ${meta[0]}`;
            }
            return makePersonRow(p, seenStr, "seen", meta);
          }
        );
        addSection(
          `<span>✓✓</span> Delivered (${deliveredOnly.length})`,
          deliveredOnly,
          (p) => {
            const delivStr = p.deliveredAt ? formatGrpDetailDateTime(p.deliveredAt, false) : "Delivered";
            const pr = state.presenceMap && state.presenceMap.get(p.uid);
            const presenceHint = pr && pr.online ? "Online" : "";
            const metaText = [p.username ? `@${p.username}` : "", presenceHint].filter(Boolean).join(" · ");
            return makePersonRow(p, delivStr, "delivered", metaText);
          }
        );
        addSection(
          `<span style="color:#fbbf24;">✓</span> Offline / Pending (${pendingPeople.length})`,
          pendingPeople,
          (p) => {
            const pr = state.presenceMap && state.presenceMap.get(p.uid);
            let st = "Pending";
            if (pr && pr.online) st = "Online";
            else if (pr && pr.lastSeen) {
              const mins = Math.max(1, Math.round((Date.now() - pr.lastSeen) / 60000));
              if (mins < 60) st = `Offline · ${mins}m`;
              else if (mins < 1440) st = `Offline · ${Math.round(mins / 60)}h`;
              else st = "Offline";
            } else {
              st = "Offline";
            }
            return makePersonRow(p, st, "offline", p.username ? `@${p.username}` : "");
          }
        );

        if (seenPeople.length === 0 && deliveredOnly.length === 0 && pendingPeople.length === 0) {
          const emptyEl = document.createElement("div");
          emptyEl.style.cssText = "font-size:13px;color:var(--text-muted);text-align:center;padding:12px 0;";
          emptyEl.textContent = "No read receipts yet.";
          bodyEl.appendChild(emptyEl);
        }
        grpSeenModal.classList.remove("hidden");
      }

      async function sendGroupSeenReceipts(groupId) {
        if (!state.user || state.mode !== "firebase") return;
        if (!groupId || state.activeChatUid !== groupId || document.hidden) return;
        if (els.activeChat && els.activeChat.classList.contains("hidden")) return;
        if (window.innerWidth <= 768 && els.viewApp && els.viewApp.getAttribute("data-mobile-view") !== "chat") return;
        const grp = await db.contacts.get(groupId);
        if (!grp || !Array.isArray(grp.groupMembers)) return;
        const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
        const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
        const msgs = await db.messages
          .where("[chatUid+timestamp]")
          .between([groupId, minKey], [groupId, maxKey])
          .toArray();
        const unseen = msgs.filter((m) => m && !m.isSystem && m.senderUid !== state.user.uid && !m._sentGroupSeen);
        if (unseen.length === 0) return;
        const latest = unseen[unseen.length - 1];
        for (const m of unseen) {
          await db.messages.update(m.id, { _sentGroupSeen: true }).catch(() => {});
        }
        const targets = grp.groupMembers.map((m) => m.uid).filter((u) => u && u !== state.user.uid);
        await Promise.allSettled(targets.map((uid) => pushControlEnvelope(uid, {
          type: "group_seen",
          groupId,
          clientMsgId: latest.clientMsgId,
          senderUid: state.user.uid,
          senderName: state.user.displayName || state.user.username || "Member",
          senderPhoto: state.user.photoURL || "",
          timestamp: Date.now()
        })));
      }

      function buildSeenAvatarsRowEl(groupId, msg, seenList) {
        if (!Array.isArray(seenList) || seenList.length === 0) return null;
        const wrap = document.createElement("div");
        wrap.className = "grp-seen-avatars-row";
        wrap.setAttribute("role", "button");
        wrap.setAttribute("tabindex", "0");
        const namesSummary = seenList.map((s) => s.displayName).join(", ");
        wrap.title = `Seen by ${namesSummary} · Tap for details`;

        const stack = document.createElement("div");
        stack.className = "grp-seen-stack";
        const maxShow = 7;
        const shown = seenList.slice(0, maxShow);
        for (const person of shown) {
          const av = document.createElement("span");
          av.className = "grp-seen-av";
          if (person.photoURL) {
            av.style.background = "transparent";
            const im = document.createElement("img");
            im.src = person.photoURL;
            im.alt = "";
            im.referrerPolicy = "no-referrer";
            im.onerror = () => {
              av.style.background = pickSenderGradient(person.uid || person.displayName);
              av.textContent = getInitials(person.displayName, "");
            };
            av.appendChild(im);
          } else {
            av.style.background = pickSenderGradient(person.uid || person.displayName);
            av.textContent = getInitials(person.displayName, "");
          }
          stack.appendChild(av);
        }
        wrap.appendChild(stack);

        if (seenList.length > maxShow) {
          const more = document.createElement("span");
          more.className = "grp-seen-more";
          more.textContent = `+${seenList.length - maxShow}`;
          wrap.appendChild(more);
        }

        wrap.addEventListener("click", (e) => {
          e.stopPropagation();
          openSeenInfoModal(groupId, msg);
        });
        return wrap;
      }

      function buildSideAvatarEl(groupId, msg) {
        const sInfo = resolveSenderInfo(groupId, msg);
        const av = document.createElement("span");
        av.className = "grp-side-av";
        av.title = sInfo.name;
        if (sInfo.photoURL) {
          av.style.background = "transparent";
          const im = document.createElement("img");
          im.src = sInfo.photoURL;
          im.alt = "";
          im.referrerPolicy = "no-referrer";
          im.onerror = () => {
            av.style.background = sInfo.gradient;
            av.textContent = getInitials(sInfo.name, "");
          };
          av.appendChild(im);
        } else {
          av.style.background = sInfo.gradient;
          av.textContent = getInitials(sInfo.name, "");
        }
        av.addEventListener("click", (e) => {
          e.stopPropagation();
          openGroupInfo(groupId);
        });
        return av;
      }

      function buildSenderLabelEl(groupId, msg) {
        const sInfo = resolveSenderInfo(groupId, msg);
        const bar = document.createElement("div");
        bar.className = "grp-inbubble-sender";

        const nm = document.createElement("span");
        nm.className = "grp-msg-sender-name";
        nm.style.color = sInfo.color;
        nm.textContent = sInfo.name;
        bar.appendChild(nm);
        return bar;
      }

      /* ---------------- CREATE GROUP MODAL ---------------- */
      const cgModal = $("create-group-modal");
      const cgStep1 = $("cg-step-1");
      const cgStep2 = $("cg-step-2");
      const cgSub = $("cg-sub");
      const cgSearch = $("cg-member-search");
      const cgChips = $("cg-selected-chips");
      const cgList = $("cg-member-list");
      const cgCount = $("cg-count-label");
      const cgBack = $("cg-back-btn");
      const cgNext = $("cg-next-btn");
      const cgCreate = $("cg-create-btn");
      const cgPhotoPreview = $("cg-photo-preview");
      const cgPhotoInput = $("cg-photo-input");
      const cgPhotoStatus = $("cg-photo-status");
      const cgNameInput = $("cg-name-input");
      const cgDescInput = $("cg-desc-input");
      const cgApprovalToggle = $("cg-approval-toggle");

      let cgSelectedMap = new Map();
      let cgExtraUsers = [];
      let cgUploadedPhotoUrl = "";

      function getSelectableFriends(excludeUids = new Set()) {
        const map = new Map();
        for (const c of state.contacts) {
          if (!c || !c.uid || c.uid === SAVED_CHAT_UID || c.uid === "__ny2027_official__" || c.isGroup || String(c.uid).startsWith("grp_")) continue;
          if (c.deletedAccount || c.blocked || !isContactAccepted(c)) continue;
          if (excludeUids.has(c.uid)) continue;
          map.set(c.uid, {
            uid: c.uid,
            username: c.username || "",
            displayName: getContactDisplayName(c),
            photoURL: c.photoURL || ""
          });
        }
        for (const u of cgExtraUsers) {
          if (u && u.uid && !excludeUids.has(u.uid) && !map.has(u.uid)) {
            map.set(u.uid, u);
          }
        }
        return Array.from(map.values());
      }

      async function lookupUsernameForGroup(rawQuery) {
        const clean = String(rawQuery || "").trim().toLowerCase().replace(/^@/, "");
        if (!clean) return null;
        if (state.mode !== "firebase" || !state.firebase) {
          showToast("Sign in to find users by @username.");
          return null;
        }
        try {
          const { rtdb, ref, get } = state.firebase;
          const uSnap = await get(ref(rtdb, `usernames/${clean}`));
          if (!uSnap.exists()) {
            showToast(`@${clean} not found.`);
            return null;
          }
          const uid = uSnap.val();
          if (state.user && uid === state.user.uid) {
            showToast("You are automatically the group owner.");
            return null;
          }
          const pSnap = await get(ref(rtdb, `users/${uid}`));
          const p = pSnap.exists() ? pSnap.val() : {};
          return {
            uid,
            username: p.username || clean,
            displayName: p.displayName || p.username || clean,
            photoURL: p.photoURL || ""
          };
        } catch (err) {
          console.warn("Group username lookup error:", err);
          return null;
        }
      }

      function renderCreateGroupMembers() {
        const q = (cgSearch.value || "").trim().toLowerCase().replace(/^@/, "");
        const friends = getSelectableFriends().filter((u) =>
          !q || u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
        );
        cgChips.innerHTML = "";
        for (const u of cgSelectedMap.values()) {
          const chip = document.createElement("span");
          chip.className = "grp-member-chip";
          const nm = document.createElement("span");
          nm.textContent = u.displayName;
          const rm = document.createElement("button");
          rm.type = "button";
          rm.textContent = "×";
          rm.addEventListener("click", () => {
            cgSelectedMap.delete(u.uid);
            renderCreateGroupMembers();
          });
          chip.append(nm, rm);
          cgChips.appendChild(chip);
        }
        cgCount.textContent = `${cgSelectedMap.size} selected`;
        cgList.innerHTML = "";
        if (friends.length === 0) {
          const emp = document.createElement("div");
          emp.style.cssText = "text-align:center;padding:18px 8px;font-size:12.5px;color:var(--text-secondary);";
          emp.textContent = "No matching friends. Type a @username and tap Find.";
          cgList.appendChild(emp);
          return;
        }
        for (const u of friends) {
          const isSel = cgSelectedMap.has(u.uid);
          const row = document.createElement("div");
          row.className = "grp-pick-row" + (isSel ? " selected" : "");
          const av = document.createElement("div");
          av.className = "avatar";
          av.style.cssText = "width:36px;height:36px;font-size:13px;";
          setAvatar(av, u);
          const info = document.createElement("div");
          info.style.cssText = "min-width:0;flex:1;";
          const dn = document.createElement("div");
          dn.style.cssText = "font-size:13.5px;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
          dn.textContent = u.displayName;
          const un = document.createElement("div");
          un.style.cssText = "font-size:11.5px;color:var(--text-secondary);";
          un.textContent = "@" + (u.username || "user");
          info.append(dn, un);
          const chk = document.createElement("span");
          chk.className = "grp-pick-check";
          chk.textContent = isSel ? "✓" : "";
          row.append(av, info, chk);
          row.addEventListener("click", () => {
            if (cgSelectedMap.has(u.uid)) cgSelectedMap.delete(u.uid);
            else cgSelectedMap.set(u.uid, u);
            renderCreateGroupMembers();
          });
          cgList.appendChild(row);
        }
      }

      function setCreateStep(step) {
        const isStep2 = step === 2;
        cgStep1.classList.toggle("hidden", isStep2);
        cgStep2.classList.toggle("hidden", !isStep2);
        cgBack.classList.toggle("hidden", !isStep2);
        cgNext.classList.toggle("hidden", isStep2);
        cgCreate.classList.toggle("hidden", !isStep2);
        cgCount.classList.toggle("hidden", isStep2);
        cgSub.textContent = isStep2
          ? `Step 2 of 2 · Group info (${cgSelectedMap.size + 1} members)`
          : "Step 1 of 2 · Select members";
        if (isStep2) cgNameInput.focus();
      }

      function openCreateGroupModal() {
        if (!state.user) {
          showToast("Please sign in first.");
          return;
        }
        cgSelectedMap = new Map();
        cgExtraUsers = [];
        cgUploadedPhotoUrl = "";
        cgSearch.value = "";
        cgNameInput.value = "";
        cgDescInput.value = "";
        cgApprovalToggle.checked = false;
        cgPhotoStatus.textContent = "Tap photo to upload (optional)";
        cgPhotoPreview.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>`;
        setCreateStep(1);
        renderCreateGroupMembers();
        cgModal.classList.remove("hidden");
      }

      const btnFabNewGrp = $("btn-fab-new-group");
      if (btnFabNewGrp) btnFabNewGrp.addEventListener("click", openCreateGroupModal);
      $("cg-close").addEventListener("click", () => cgModal.classList.add("hidden"));
      cgModal.addEventListener("click", (e) => { if (e.target === cgModal) cgModal.classList.add("hidden"); });
      cgSearch.addEventListener("input", renderCreateGroupMembers);
      $("cg-find-username").addEventListener("click", async () => {
        const found = await lookupUsernameForGroup(cgSearch.value);
        if (found) {
          cgExtraUsers.push(found);
          cgSelectedMap.set(found.uid, found);
          cgSearch.value = "";
          renderCreateGroupMembers();
          showToast(`Added @${found.username} to selection.`);
        }
      });
      cgNext.addEventListener("click", () => {
        if (cgSelectedMap.size === 0) {
          showToast("Select at least 1 member to create a group.");
          return;
        }
        setCreateStep(2);
      });
      cgBack.addEventListener("click", () => setCreateStep(1));
      cgPhotoPreview.addEventListener("click", () => cgPhotoInput.click());
      cgPhotoInput.addEventListener("change", async () => {
        const file = cgPhotoInput.files && cgPhotoInput.files[0];
        if (!file) return;
        cgPhotoStatus.textContent = "Uploading photo...";
        try {
          const uploaded = await window.uploadToCloudinary(file, "niribili_groups", file.name);
          cgUploadedPhotoUrl = uploaded.url;
          cgPhotoPreview.innerHTML = "";
          const im = document.createElement("img");
          im.src = uploaded.url;
          cgPhotoPreview.appendChild(im);
          cgPhotoStatus.textContent = "Photo ready ✓";
        } catch (err) {
          cgPhotoStatus.textContent = "Upload failed. Try again.";
          showToast("Group photo upload failed.");
        }
        cgPhotoInput.value = "";
      });

      cgCreate.addEventListener("click", async () => {
        const name = cgNameInput.value.trim();
        if (!name) {
          showToast("Please enter a group name.");
          cgNameInput.focus();
          return;
        }
        cgCreate.disabled = true;
        try {
          const now = Date.now();
          const groupId = "grp_" + makeClientId();
          const ownerMember = {
            uid: state.user.uid,
            username: state.user.username || "",
            displayName: state.user.displayName || state.user.username || "Owner",
            photoURL: state.user.photoURL || "",
            role: "owner",
            joinedAt: now
          };
          const otherMembers = Array.from(cgSelectedMap.values()).map((u) => ({
            uid: u.uid,
            username: u.username || "",
            displayName: u.displayName || u.username || "Member",
            photoURL: u.photoURL || "",
            role: "member",
            joinedAt: now
          }));
          const settings = getDefaultSettings();
          settings.joinApproval = Boolean(cgApprovalToggle.checked);
          const grpRecord = {
            uid: groupId,
            isGroup: true,
            username: groupId,
            displayName: name,
            photoURL: cgUploadedPhotoUrl || "",
            groupDescription: cgDescInput.value.trim(),
            groupOwnerUid: state.user.uid,
            groupCreatedAt: now,
            groupInviteToken: makeToken(10),
            groupMembers: [ownerMember, ...otherMembers],
            groupSettings: settings,
            groupBannedUids: [],
            pendingJoinRequests: [],
            requestStatus: "accepted",
            lastMessage: `${ownerMember.displayName} created the group`,
            lastMessageAt: now,
            unreadCount: 0,
            pinned: false,
            muted: false,
            archived: false
          };
          await db.contacts.put(grpRecord);
          await addSystemMsg(groupId, `${ownerMember.displayName} created the group "${name}"`, now);
          await broadcastGroupMeta(grpRecord, `${ownerMember.displayName} created the group "${name}"`);
          await refreshContacts();
          cgModal.classList.add("hidden");
          await openChat(groupId);
          if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          showToast(`Group "${name}" created!`);
        } finally {
          cgCreate.disabled = false;
        }
      });

      /* ---------------- GROUP INFO PAGE & MANAGEMENT ---------------- */
      const giPage = $("group-info-page");
      const giScroll = $("gi-scroll");
      const giPhotoInput = $("gi-photo-input");
      let currentInfoGroupId = null;

      $("gi-back").addEventListener("click", () => {
        giPage.classList.add("hidden");
        currentInfoGroupId = null;
      });

      giPhotoInput.addEventListener("change", async () => {
        const file = giPhotoInput.files && giPhotoInput.files[0];
        if (!file || !currentInfoGroupId) return;
        const grp = await db.contacts.get(currentInfoGroupId);
        if (!grp) return;
        showToast("Uploading group photo...");
        try {
          const uploaded = await window.uploadToCloudinary(file, "niribili_groups", file.name);
          const notice = `${state.user.displayName || "Admin"} updated the group photo`;
          await db.contacts.update(currentInfoGroupId, { photoURL: uploaded.url, lastMessage: notice, lastMessageAt: Date.now() });
          const updated = await db.contacts.get(currentInfoGroupId);
          await addSystemMsg(currentInfoGroupId, notice);
          await broadcastGroupMeta(updated, notice);
          await refreshContacts();
          if (state.activeChatUid === currentInfoGroupId) setAvatar(els.peerAvatar, updated);
          renderGroupInfoPage(currentInfoGroupId);
          showToast("Group photo updated!");
        } catch {
          showToast("Photo upload failed.");
        }
        giPhotoInput.value = "";
      });

      async function openGroupInfo(groupId) {
        currentInfoGroupId = groupId;
        giPage.classList.remove("hidden");
        await renderGroupInfoPage(groupId);
      }

      async function renderGroupInfoPage(groupId) {
        const grp = await db.contacts.get(groupId);
        if (!grp) {
          giPage.classList.add("hidden");
          return;
        }
        const myRole = getMyRole(grp);
        const settings = grp.groupSettings || getDefaultSettings();
        const canEditInfo = myRole === "owner" || (myRole === "admin" && settings.editInfo === "admins") || (myRole !== "none" && settings.editInfo === "everyone");
        const canAddMem = myRole === "owner" || myRole === "admin" || (myRole !== "none" && settings.addMembers === "everyone");
        const members = Array.isArray(grp.groupMembers) ? [...grp.groupMembers] : [];
        const roleRank = { owner: 0, admin: 1, member: 2 };
        members.sort((a, b) => (roleRank[a.uid === grp.groupOwnerUid ? "owner" : (a.role || "member")] ?? 2) - (roleRank[b.uid === grp.groupOwnerUid ? "owner" : (b.role || "member")] ?? 2));

        giScroll.innerHTML = "";

        // A. Hero Card
        const hero = document.createElement("div");
        hero.className = "grp-info-hero";
        const av = document.createElement("div");
        av.className = "avatar grp-info-avatar";
        setAvatar(av, grp);
        if (canEditInfo) {
          av.title = "Tap to change group photo";
          av.addEventListener("click", () => giPhotoInput.click());
        }
        const nameRow = document.createElement("div");
        nameRow.className = "grp-info-name";
        nameRow.style.justifyContent = "center";
        const nameSpan = document.createElement("span");
        nameSpan.textContent = grp.displayName || "Group";
        nameRow.appendChild(nameSpan);

        const descEl = document.createElement("div");
        descEl.className = "grp-info-desc";
        descEl.textContent = grp.groupDescription || (canEditInfo ? "Tap to add a group bio" : "Private Niribili Group");
        if (canEditInfo) {
          descEl.style.cursor = "pointer";
          descEl.addEventListener("click", async () => {
            const nextDesc = prompt("Group bio / description:", grp.groupDescription || "");
            if (nextDesc === null) return;
            const clean = nextDesc.trim().slice(0, 200);
            await db.contacts.update(groupId, { groupDescription: clean });
            const updated = await db.contacts.get(groupId);
            await broadcastGroupMeta(updated, "");
            renderGroupInfoPage(groupId);
            showToast("Group bio updated.");
          });
        }

        const createdDateStr = grp.groupCreatedAt ? new Date(grp.groupCreatedAt).toLocaleDateString() : "";
        const metaEl = document.createElement("div");
        metaEl.className = "grp-info-meta";
        metaEl.textContent = `Private Group · ${members.length} members${createdDateStr ? " · Created " + createdDateStr : ""}`;
        hero.append(av, nameRow, descEl, metaEl);

        if (canEditInfo) {
          const editNameBtn = document.createElement("button");
          editNameBtn.type = "button";
          editNameBtn.className = "grp-edit-hero-btn";
          editNameBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg><span>Edit Group</span>`;
          editNameBtn.addEventListener("click", async () => {
            const nextName = prompt("Enter new group name:", grp.displayName || "");
            if (!nextName || !nextName.trim() || nextName.trim() === grp.displayName) return;
            const clean = nextName.trim().slice(0, 50);
            const notice = `${state.user.displayName || "Admin"} renamed the group to "${clean}"`;
            await db.contacts.update(groupId, { displayName: clean, lastMessage: notice, lastMessageAt: Date.now() });
            const updated = await db.contacts.get(groupId);
            await addSystemMsg(groupId, notice);
            await broadcastGroupMeta(updated, notice);
            await refreshContacts();
            if (state.activeChatUid === groupId) els.peerName.textContent = clean;
            renderGroupInfoPage(groupId);
          });
          hero.appendChild(editNameBtn);
        }
        giScroll.appendChild(hero);

        // B. Quick Actions Grid
        const quickGrid = document.createElement("div");
        quickGrid.className = "grp-quick-grid";
        const quickItems = [
          {
            label: "Search",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>`,
            onClick: () => {
              giPage.classList.add("hidden");
              if (typeof openInChatSearch === "function") openInChatSearch();
            }
          },
          {
            label: grp.muted ? "Unmute" : "Mute",
            icon: grp.muted
              ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><path d="M18 8a6 6 0 0 0-9.33-5"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
              : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`,
            active: Boolean(grp.muted),
            onClick: async () => {
              await db.contacts.update(groupId, { muted: !grp.muted });
              await refreshContacts();
              renderGroupInfoPage(groupId);
              showToast(!grp.muted ? "Group muted." : "Group unmuted.");
            }
          },
          {
            label: grp.pinned ? "Unpin" : "Pin Group",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>`,
            active: Boolean(grp.pinned),
            onClick: async () => {
              await db.contacts.update(groupId, { pinned: !grp.pinned });
              await refreshContacts();
              renderGroupInfoPage(groupId);
              showToast(!grp.pinned ? "Group pinned." : "Group unpinned.");
            }
          },
          {
            label: grp.notifEncrypt ? "Encrypted On" : "Encrypt Notif",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
            active: Boolean(grp.notifEncrypt),
            onClick: async () => {
              if (typeof window.toggleChatNotifEncrypt === "function") {
                await window.toggleChatNotifEncrypt(groupId);
                renderGroupInfoPage(groupId);
              }
            }
          },
          {
            label: "Theme",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"></circle><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"></circle><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"></circle><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"></circle><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"></path></svg>`,
            onClick: () => {
              giPage.classList.add("hidden");
              els.peerProfilePage.classList.remove("hidden");
              refreshPeerProfilePage();
              if (els.panelProfTheme) els.panelProfTheme.classList.remove("hidden");
            }
          },
          {
            label: "Media & Files",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
            onClick: () => {
              giPage.classList.add("hidden");
              els.peerProfilePage.classList.remove("hidden");
              refreshPeerProfilePage();
              if (els.panelProfMedia) els.panelProfMedia.classList.remove("hidden");
            }
          },
          {
            label: "Pinned Msgs",
            icon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`,
            onClick: () => {
              giPage.classList.add("hidden");
              els.peerProfilePage.classList.remove("hidden");
              refreshPeerProfilePage();
              if (els.panelProfPinned) els.panelProfPinned.classList.remove("hidden");
            }
          }
        ];
        for (const item of quickItems) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "grp-quick-btn" + (item.active ? " active" : "");
          b.innerHTML = `<span class="grp-quick-ico">${item.icon}</span><span></span>`;
          b.querySelectorAll("span")[1].textContent = item.label;
          b.addEventListener("click", item.onClick);
          quickGrid.appendChild(b);
        }
        giScroll.appendChild(quickGrid);

        // C. Invite Link & Pending Join Approvals Card
        if (myRole !== "none") {
          const invCard = document.createElement("div");
          invCard.className = "grp-section-card";
          const token = grp.groupInviteToken || makeToken(10);
          const baseOrigin = window.location.origin + window.location.pathname;
          const inviteUrl = `${baseOrigin}#join-group=${encodeURIComponent(groupId)}&owner=${encodeURIComponent(grp.groupOwnerUid || "")}&token=${encodeURIComponent(token)}&name=${encodeURIComponent(grp.displayName || "Group")}`;
          const compactRow = document.createElement("div");
          compactRow.className = "grp-invite-compact-row";

          const leftMeta = document.createElement("div");
          leftMeta.className = "grp-invite-meta-left";
          leftMeta.innerHTML = `<span class="grp-invite-ico-box"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg></span><div style="min-width:0;"><div style="font-size:13px;font-weight:700;color:var(--text-primary);line-height:1.2;">Invite Link</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Private link ready</div></div>`;

          const invBtns = document.createElement("div");
          invBtns.className = "grp-invite-actions-mini";
          const copyBtn = document.createElement("button");
          copyBtn.type = "button";
          copyBtn.className = "grp-inv-pill-btn copy";
          copyBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><span>Copy</span>`;
          copyBtn.addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(inviteUrl); showToast("Group invite link copied!"); }
            catch { showToast("Copy failed on this browser."); }
          });
          invBtns.appendChild(copyBtn);
          if (myRole === "owner" || myRole === "admin") {
            const resetBtn = document.createElement("button");
            resetBtn.type = "button";
            resetBtn.className = "grp-inv-pill-btn revoke";
            resetBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg><span>Revoke</span>`;
            resetBtn.addEventListener("click", async () => {
              const newTok = makeToken(10);
              await db.contacts.update(groupId, { groupInviteToken: newTok });
              const updated = await db.contacts.get(groupId);
              await broadcastGroupMeta(updated, "");
              renderGroupInfoPage(groupId);
              showToast("Previous invite link revoked!");
            });
            invBtns.appendChild(resetBtn);
          }
          compactRow.append(leftMeta, invBtns);
          invCard.appendChild(compactRow);

          const pendingReqs = Array.isArray(grp.pendingJoinRequests) ? grp.pendingJoinRequests : [];
          if (pendingReqs.length > 0 && (myRole === "owner" || myRole === "admin")) {
            const pTitle = document.createElement("div");
            pTitle.style.cssText = "font-size:12px;font-weight:700;color:var(--accent);margin-top:4px;";
            pTitle.textContent = `Pending Join Requests (${pendingReqs.length})`;
            invCard.appendChild(pTitle);
            for (const req of pendingReqs) {
              const prow = document.createElement("div");
              prow.style.cssText = "display:flex;align-items:center;gap:8px;padding:6px 0;";
              const pnm = document.createElement("div");
              pnm.style.cssText = "flex:1;font-size:13px;font-weight:700;color:var(--text-primary);";
              pnm.textContent = `${req.displayName} (@${req.username})`;
              const appBtn = document.createElement("button");
              appBtn.type = "button";
              appBtn.className = "btn btn-primary btn-sm";
              appBtn.textContent = "Approve";
              appBtn.addEventListener("click", async () => {
                const nextPending = (grp.pendingJoinRequests || []).filter((p) => p.uid !== req.uid);
                const nextMembers = [...(grp.groupMembers || []), { ...req, role: "member", joinedAt: Date.now() }];
                const notice = `${req.displayName} was approved to join the group`;
                await db.contacts.update(groupId, { pendingJoinRequests: nextPending, groupMembers: nextMembers, lastMessage: notice, lastMessageAt: Date.now() });
                const updated = await db.contacts.get(groupId);
                await addSystemMsg(groupId, notice);
                await broadcastGroupMeta(updated, notice);
                await refreshContacts();
                renderGroupInfoPage(groupId);
              });
              const rejBtn = document.createElement("button");
              rejBtn.type = "button";
              rejBtn.className = "btn btn-secondary btn-sm";
              rejBtn.textContent = "Decline";
              rejBtn.addEventListener("click", async () => {
                const nextPending = (grp.pendingJoinRequests || []).filter((p) => p.uid !== req.uid);
                await db.contacts.update(groupId, { pendingJoinRequests: nextPending });
                renderGroupInfoPage(groupId);
              });
              prow.append(pnm, appBtn, rejBtn);
              invCard.appendChild(prow);
            }
          }
          giScroll.appendChild(invCard);
        }

        // D. Members List Card
        const memCard = document.createElement("div");
        memCard.className = "grp-section-card";
        const memHdr = document.createElement("div");
        memHdr.className = "grp-section-hdr";
        const memTitle = document.createElement("span");
        memTitle.textContent = `Members (${members.length})`;
        memHdr.appendChild(memTitle);
        if (canAddMem) {
          const addBtn = document.createElement("button");
          addBtn.type = "button";
          addBtn.className = "btn btn-primary btn-sm";
          addBtn.style.cssText = "padding:4px 10px;font-size:11.5px;";
          addBtn.textContent = "+ Add Member";
          addBtn.addEventListener("click", () => openAddMembersModal(groupId));
          memHdr.appendChild(addBtn);
        }
        memCard.appendChild(memHdr);

        for (const m of members) {
          const mRole = m.uid === grp.groupOwnerUid ? "owner" : (m.role || "member");
          const isMe = state.user && m.uid === state.user.uid;
          const row = document.createElement("div");
          row.className = "grp-member-row";
          const mav = document.createElement("div");
          mav.className = "avatar";
          mav.style.cssText = "width:38px;height:38px;font-size:13px;";
          setAvatar(mav, m);
          const minfo = document.createElement("div");
          minfo.style.cssText = "flex:1;min-width:0;";
          const mnm = document.createElement("div");
          mnm.style.cssText = "font-size:13.5px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:6px;";
          const nmTxt = document.createElement("span");
          nmTxt.textContent = (m.displayName || m.username || "Member") + (isMe ? " (You)" : "");
          mnm.appendChild(nmTxt);
          if (mRole === "owner") {
            const p = document.createElement("span");
            p.className = "grp-role-pill owner";
            p.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M3 18h18v2.2H3V18zm1.2-2.4L2.4 7.5l5.4 4.1L12 4.5l4.2 7.1 5.4-4.1-1.8 8.1H4.2z"/></svg><span>Owner</span>`;
            mnm.appendChild(p);
          } else if (mRole === "admin") {
            const p = document.createElement("span");
            p.className = "grp-role-pill admin";
            p.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M12 2.5L4.5 5.8v5.5c0 4.6 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.6 7.5-10.2V5.8L12 2.5z" fill="currentColor" fill-opacity="0.22"></path><path d="M12 8.2l1 2.2 2.4.2-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.2 1-2.2z" fill="currentColor" stroke="none"></path></svg><span>Admin</span>`;
            mnm.appendChild(p);
          }
          const mun = document.createElement("div");
          mun.style.cssText = "font-size:11.5px;color:var(--text-secondary);";
          const pres = state.presenceMap.get(m.uid);
          mun.textContent = `@${m.username || "user"}${(isMe || (pres && pres.online)) ? " · Online" : ""}`;
          minfo.append(mnm, mun);
          row.append(mav, minfo);

          if (!isMe && ((myRole === "owner") || (myRole === "admin" && mRole === "member"))) {
            const chevron = document.createElement("span");
            chevron.style.cssText = "color:var(--text-muted);font-size:16px;";
            chevron.textContent = "›";
            row.appendChild(chevron);
            row.addEventListener("click", () => openMemberActionModal(groupId, m, mRole, myRole));
          }
          memCard.appendChild(row);
        }
        giScroll.appendChild(memCard);

        // E. Group Settings (Owner Only)
        if (myRole === "owner") {
          const setCard = document.createElement("div");
          setCard.className = "grp-section-card";
          const setHdr = document.createElement("div");
          setHdr.className = "grp-section-hdr";
          setHdr.textContent = "Group Permissions (Owner)";
          setCard.appendChild(setHdr);

          const makeSelectRow = (label, key, opts) => {
            const r = document.createElement("div");
            r.className = "grp-setting-row";
            const lbl = document.createElement("div");
            lbl.className = "grp-setting-label";
            lbl.textContent = label;
            const sel = document.createElement("select");
            sel.className = "grp-setting-select";
            opts.forEach(([val, txt]) => {
              const o = document.createElement("option");
              o.value = val;
              o.textContent = txt;
              if ((settings[key] || opts[0][0]) === val) o.selected = true;
              sel.appendChild(o);
            });
            sel.addEventListener("change", async () => {
              const nextSettings = { ...settings, [key]: sel.value };
              await db.contacts.update(groupId, { groupSettings: nextSettings });
              const updated = await db.contacts.get(groupId);
              await broadcastGroupMeta(updated, "");
              if (state.activeChatUid === groupId) syncBlockedComposerUI(updated);
              showToast("Group permission updated.");
            });
            r.append(lbl, sel);
            return r;
          };

          setCard.append(
            makeSelectRow("Send Messages", "sendMessages", [["everyone", "Everyone"], ["admins", "Admins Only"]]),
            makeSelectRow("Add Members", "addMembers", [["admins", "Admins Only"], ["everyone", "Everyone"]]),
            makeSelectRow("Edit Group Info", "editInfo", [["admins", "Admins Only"], ["everyone", "Everyone"]]),
            makeSelectRow("Pin Messages", "pinMessages", [["admins", "Admins Only"], ["everyone", "Everyone"]])
          );

          const appRow = document.createElement("div");
          appRow.className = "grp-setting-row";
          const appLbl = document.createElement("div");
          appLbl.className = "grp-setting-label";
          appLbl.textContent = "Admin Join Approval";
          const appChk = document.createElement("input");
          appChk.type = "checkbox";
          appChk.checked = Boolean(settings.joinApproval);
          appChk.style.cssText = "width:18px;height:18px;";
          appChk.addEventListener("change", async () => {
            const nextSettings = { ...settings, joinApproval: appChk.checked };
            await db.contacts.update(groupId, { groupSettings: nextSettings });
            const updated = await db.contacts.get(groupId);
            await broadcastGroupMeta(updated, "");
            showToast(appChk.checked ? "Join approval enabled." : "Join approval disabled.");
          });
          appRow.append(appLbl, appChk);
          setCard.appendChild(appRow);
          giScroll.appendChild(setCard);
        }

        // F. Danger Zone (Leave / Delete Group)
        const dangerCard = document.createElement("div");
        dangerCard.className = "grp-section-card";
        if (myRole !== "none") {
          const leaveBtn = document.createElement("button");
          leaveBtn.type = "button";
          leaveBtn.className = "btn btn-secondary";
          leaveBtn.style.cssText = "width:100%;color:#ef4444;border-color:rgba(239,68,68,0.3);";
          leaveBtn.textContent = "Leave Group";
          leaveBtn.addEventListener("click", async () => {
            if (!confirm(`Leave "${grp.displayName}"?`)) return;
            const remaining = (grp.groupMembers || []).filter((m) => m.uid !== state.user.uid);
            let newOwnerUid = grp.groupOwnerUid;
            if (myRole === "owner" && remaining.length > 0) {
              const nextAdmin = remaining.find((m) => m.role === "admin") || remaining[0];
              newOwnerUid = nextAdmin.uid;
            }
            await Promise.all(remaining.map((m) => pushControlEnvelope(m.uid, {
              type: "group_member_leave",
              groupId,
              newOwnerUid
            })));
            await db.contacts.update(groupId, {
              groupMembers: remaining,
              groupOwnerUid: newOwnerUid,
              lastMessage: "You left the group",
              lastMessageAt: Date.now()
            });
            await addSystemMsg(groupId, "You left the group");
            await refreshContacts();
            giPage.classList.add("hidden");
            if (state.activeChatUid === groupId) {
              const updated = await db.contacts.get(groupId);
              syncBlockedComposerUI(updated);
              updateActivePeerStatus();
            }
            showToast("You left the group.");
          });
          dangerCard.appendChild(leaveBtn);
        }
        if (myRole === "owner") {
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn btn-secondary";
          delBtn.style.cssText = "width:100%;background:rgba(239,68,68,0.12);color:#ef4444;border-color:rgba(239,68,68,0.35);";
          delBtn.textContent = "Delete Group for Everyone";
          delBtn.addEventListener("click", async () => {
            if (!confirm(`Permanently delete "${grp.displayName}" for all members?`)) return;
            const others = (grp.groupMembers || []).filter((m) => m.uid !== state.user.uid);
            await Promise.all(others.map((m) => pushControlEnvelope(m.uid, { type: "group_deleted", groupId })));
            await db.contacts.delete(groupId);
            await db.messages.where("chatUid").equals(groupId).delete();
            giPage.classList.add("hidden");
            if (state.activeChatUid === groupId) {
              state.activeChatUid = null;
              els.activeChat.classList.add("hidden");
              els.emptyChatState.classList.remove("hidden");
              els.viewApp.setAttribute("data-mobile-view", "list");
            }
            await refreshContacts();
            showToast("Group deleted.");
          });
          dangerCard.appendChild(delBtn);
        }
        if (dangerCard.children.length > 0) giScroll.appendChild(dangerCard);
      }

      /* ---------------- MEMBER ACTION MODAL ---------------- */
      const gmaModal = $("group-member-action-modal");
      $("gma-close").addEventListener("click", () => gmaModal.classList.add("hidden"));
      gmaModal.addEventListener("click", (e) => { if (e.target === gmaModal) gmaModal.classList.add("hidden"); });

      function openMemberActionModal(groupId, member, targetRole, myRole) {
        $("gma-name").textContent = member.displayName || member.username || "Member";
        $("gma-sub").textContent = `@${member.username || "user"} · ${targetRole.toUpperCase()}`;
        const box = $("gma-actions");
        box.innerHTML = "";

        const addBtn = (label, danger, handler) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "btn btn-secondary";
          b.style.cssText = "width:100%;" + (danger ? "color:#ef4444;border-color:rgba(239,68,68,0.35);" : "");
          b.textContent = label;
          b.addEventListener("click", async () => {
            gmaModal.classList.add("hidden");
            await handler();
          });
          box.appendChild(b);
        };

        if (myRole === "owner") {
          if (targetRole === "member") {
            addBtn("Make Group Admin", false, async () => {
              const grp = await db.contacts.get(groupId);
              const nextMembers = grp.groupMembers.map((m) => m.uid === member.uid ? { ...m, role: "admin" } : m);
              const notice = `${member.displayName} is now a Group Admin`;
              await db.contacts.update(groupId, { groupMembers: nextMembers, lastMessage: notice, lastMessageAt: Date.now() });
              const updated = await db.contacts.get(groupId);
              await addSystemMsg(groupId, notice);
              await broadcastGroupMeta(updated, notice);
              renderGroupInfoPage(groupId);
            });
          } else if (targetRole === "admin") {
            addBtn("Dismiss as Admin", false, async () => {
              const grp = await db.contacts.get(groupId);
              const nextMembers = grp.groupMembers.map((m) => m.uid === member.uid ? { ...m, role: "member" } : m);
              const notice = `${member.displayName} is no longer an Admin`;
              await db.contacts.update(groupId, { groupMembers: nextMembers, lastMessage: notice, lastMessageAt: Date.now() });
              const updated = await db.contacts.get(groupId);
              await addSystemMsg(groupId, notice);
              await broadcastGroupMeta(updated, notice);
              renderGroupInfoPage(groupId);
            });
          }
          addBtn("Transfer Group Ownership", false, async () => {
            if (!confirm(`Transfer ownership of this group to ${member.displayName}?`)) return;
            const grp = await db.contacts.get(groupId);
            const nextMembers = grp.groupMembers.map((m) => {
              if (m.uid === member.uid) return { ...m, role: "owner" };
              if (m.uid === state.user.uid) return { ...m, role: "admin" };
              return m;
            });
            const notice = `${member.displayName} is now the Group Owner`;
            await db.contacts.update(groupId, { groupOwnerUid: member.uid, groupMembers: nextMembers, lastMessage: notice, lastMessageAt: Date.now() });
            const updated = await db.contacts.get(groupId);
            await addSystemMsg(groupId, notice);
            await broadcastGroupMeta(updated, notice);
            renderGroupInfoPage(groupId);
          });
        }

        if (myRole === "owner" || (myRole === "admin" && targetRole === "member")) {
          addBtn("Remove from Group", true, async () => {
            const grp = await db.contacts.get(groupId);
            const nextMembers = grp.groupMembers.filter((m) => m.uid !== member.uid);
            const banned = Array.from(new Set([...(grp.groupBannedUids || []), member.uid]));
            const notice = `${state.user.displayName || "Admin"} removed ${member.displayName}`;
            await db.contacts.update(groupId, { groupMembers: nextMembers, groupBannedUids: banned, lastMessage: notice, lastMessageAt: Date.now() });
            const updated = await db.contacts.get(groupId);
            await addSystemMsg(groupId, notice);
            await broadcastGroupMeta(updated, notice, [member.uid]);
            await refreshContacts();
            if (state.activeChatUid === groupId) updateActivePeerStatus();
            renderGroupInfoPage(groupId);
            showToast(`Removed ${member.displayName} from group.`);
          });
        }

        gmaModal.classList.remove("hidden");
      }

      /* ---------------- ADD MEMBERS MODAL ---------------- */
      const gamModal = $("group-add-members-modal");
      const gamSearch = $("gam-search");
      const gamList = $("gam-list");
      const gamCount = $("gam-count");
      let gamGroupId = null;
      let gamSelected = new Map();

      $("gam-close").addEventListener("click", () => gamModal.classList.add("hidden"));
      gamModal.addEventListener("click", (e) => { if (e.target === gamModal) gamModal.classList.add("hidden"); });

      async function renderAddMembersList() {
        const grp = await db.contacts.get(gamGroupId);
        if (!grp) return;
        const existingSet = new Set((grp.groupMembers || []).map((m) => m.uid));
        const q = (gamSearch.value || "").trim().toLowerCase().replace(/^@/, "");
        const candidates = getSelectableFriends(existingSet).filter((u) =>
          !q || u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
        );
        gamCount.textContent = `${gamSelected.size} selected`;
        gamList.innerHTML = "";
        if (candidates.length === 0) {
          gamList.innerHTML = `<div style="text-align:center;padding:16px;font-size:12.5px;color:var(--text-secondary);">No available friends. Search by @username and tap Find.</div>`;
          return;
        }
        for (const u of candidates) {
          const isSel = gamSelected.has(u.uid);
          const row = document.createElement("div");
          row.className = "grp-pick-row" + (isSel ? " selected" : "");
          const av = document.createElement("div");
          av.className = "avatar";
          av.style.cssText = "width:34px;height:34px;font-size:12px;";
          setAvatar(av, u);
          const inf = document.createElement("div");
          inf.style.cssText = "flex:1;min-width:0;";
          inf.innerHTML = `<div style="font-size:13.5px;font-weight:700;color:var(--text-primary);"></div><div style="font-size:11.5px;color:var(--text-secondary);"></div>`;
          inf.children[0].textContent = u.displayName;
          inf.children[1].textContent = "@" + (u.username || "user");
          const chk = document.createElement("span");
          chk.className = "grp-pick-check";
          chk.textContent = isSel ? "✓" : "";
          row.append(av, inf, chk);
          row.addEventListener("click", () => {
            if (gamSelected.has(u.uid)) gamSelected.delete(u.uid);
            else gamSelected.set(u.uid, u);
            renderAddMembersList();
          });
          gamList.appendChild(row);
        }
      }

      async function openAddMembersModal(groupId) {
        gamGroupId = groupId;
        gamSelected = new Map();
        gamSearch.value = "";
        gamModal.classList.remove("hidden");
        await renderAddMembersList();
      }
      gamSearch.addEventListener("input", renderAddMembersList);
      $("gam-find-username").addEventListener("click", async () => {
        const found = await lookupUsernameForGroup(gamSearch.value);
        if (found) {
          cgExtraUsers.push(found);
          gamSelected.set(found.uid, found);
          gamSearch.value = "";
          renderAddMembersList();
        }
      });
      $("gam-confirm").addEventListener("click", async () => {
        if (gamSelected.size === 0) return;
        const grp = await db.contacts.get(gamGroupId);
        if (!grp) return;
        const addedList = Array.from(gamSelected.values()).map((u) => ({
          uid: u.uid,
          username: u.username || "",
          displayName: u.displayName || u.username || "Member",
          photoURL: u.photoURL || "",
          role: "member",
          joinedAt: Date.now()
        }));
        const addedUids = new Set(addedList.map((u) => u.uid));
        const nextMembers = [...(grp.groupMembers || []), ...addedList];
        const nextBanned = (grp.groupBannedUids || []).filter((uid) => !addedUids.has(uid));
        const names = addedList.map((u) => u.displayName).join(", ");
        const notice = `${state.user.displayName || "Admin"} added ${names}`;
        await db.contacts.update(gamGroupId, {
          groupMembers: nextMembers,
          groupBannedUids: nextBanned,
          lastMessage: notice,
          lastMessageAt: Date.now()
        });
        const updated = await db.contacts.get(gamGroupId);
        await addSystemMsg(gamGroupId, notice);
        await broadcastGroupMeta(updated, notice);
        await refreshContacts();
        if (state.activeChatUid === gamGroupId) updateActivePeerStatus();
        gamModal.classList.add("hidden");
        renderGroupInfoPage(gamGroupId);
        showToast(`Added ${names} to group!`);
      });

      /* ---------------- JOIN VIA INVITE LINK HASH ---------------- */
      const gjmModal = $("group-join-modal");
      let pendingInviteParams = null;

      function checkInviteHash() {
        const h = window.location.hash || "";
        if (!h.startsWith("#join-group=")) return;
        const qs = new URLSearchParams(h.slice(1));
        const groupId = qs.get("join-group");
        const ownerUid = qs.get("owner");
        const token = qs.get("token");
        const name = qs.get("name") || "Private Group";
        if (!groupId || !ownerUid || !token) return;
        pendingInviteParams = { groupId, ownerUid, token, name };
        $("gjm-name").textContent = name;
        gjmModal.classList.remove("hidden");
      }
      const closeJoinModal = () => {
        gjmModal.classList.add("hidden");
        pendingInviteParams = null;
        if (window.location.hash.startsWith("#join-group=")) {
          try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch {}
        }
      };
      $("gjm-close").addEventListener("click", closeJoinModal);
      $("gjm-cancel").addEventListener("click", closeJoinModal);
      $("gjm-confirm").addEventListener("click", async () => {
        if (!pendingInviteParams) return;
        if (!state.user || state.mode !== "firebase") {
          showToast("Please sign in to join this group.");
          return;
        }
        const { groupId, ownerUid, token, name } = pendingInviteParams;
        const existing = await db.contacts.get(groupId);
        if (existing && (existing.groupMembers || []).some((m) => m.uid === state.user.uid)) {
          closeJoinModal();
          await openChat(groupId);
          return;
        }
        const ok = await pushControlEnvelope(ownerUid, {
          type: "group_join_req",
          groupId,
          token
        });
        closeJoinModal();
        showToast(ok ? `Join request sent for "${name}"! You'll be added as soon as the owner syncs.` : "Could not send join request.");
      });
      window.addEventListener("hashchange", checkInviteHash);
      setTimeout(checkInviteHash, 1200);

      // Auto-heal any existing group that was falsely marked deletedAccount before this fix
      setTimeout(async () => {
        try {
          if (!db || !db.contacts) return;
          const all = await db.contacts.toArray();
          let healed = false;
          for (const c of all) {
            if (c && (c.isGroup || String(c.uid || "").startsWith("grp_")) && c.deletedAccount) {
              await db.contacts.update(c.uid, { deletedAccount: false, deletedAt: null });
              healed = true;
            }
          }
          if (healed && typeof refreshContacts === "function") await refreshContacts();
        } catch {}
      }, 600);


      window.NiribiliGroups = {
        canSendMessage,
        getComposerRestriction,
        fanoutGroupMessage,
        handleEnvelope,
        buildSenderLabelEl,
        buildSideAvatarEl,
        resolveGroupTickStatus,
        buildSeenAvatarsMap,
        buildSeenAvatarsRowEl,
        openSeenInfoModal,
        sendGroupSeenReceipts,
        resolveSenderInfo,
        pickSenderColor,
        openCreateGroupModal,
        openGroupInfo,
        renderGroupInfoPage
      };
}
