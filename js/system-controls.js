// Niribili System Controls (In-Chat Background Alerts, Battery Saver Mode, Composer @mention /share Popup)

export function initInChatBackgroundAlertSystem(deps) {
  const {
    $,
    closeSettingsModal,
    db,
    formatSharedContactPreview,
    getInitials,
    makeClientId,
    openChat,
    playNotificationPing,
    refreshContacts,
    state
  } = deps;

    /* =========================================================================
       IN-CHAT BACKGROUND MESSAGE ALERT & BUILT-IN TEST SYSTEM
       ========================================================================= */
    (function initInChatBackgroundAlertSystem() {
      const bannerEl = $("nb-inchat-banner");
      const avatarEl = $("nb-inchat-banner-avatar");
      const titleEl = $("nb-inchat-banner-title");
      const subEl = $("nb-inchat-banner-sub");
      const timeEl = $("nb-inchat-banner-time");
      const previewEl = $("nb-inchat-banner-preview");
      const closeBtn = $("nb-inchat-banner-close");
      const backBadgeEl = $("back-unread-badge");
      const demoBgBtn = $("btn-test-bg-notif");
      const settingsTestBtn = $("btn-settings-test-bg-alert");

      let _bannerTimer = null;
      let _activeBannerChatUid = null;
      let _lastBackUnread = 0;
      let _touchStartY = 0;
      let _touchDeltaY = 0;
      let _isDraggingBanner = false;
      let _demoBgCycle = 0;

      function hideBanner(immediate = false) {
        if (_bannerTimer) {
          clearTimeout(_bannerTimer);
          _bannerTimer = null;
        }
        _activeBannerChatUid = null;
        if (!bannerEl) return;
        if (immediate) {
          bannerEl.style.transition = "none";
          bannerEl.classList.remove("is-visible");
          bannerEl.style.transform = "";
          bannerEl.setAttribute("aria-hidden", "true");
          requestAnimationFrame(() => { bannerEl.style.transition = ""; });
        } else {
          bannerEl.style.transform = "";
          bannerEl.classList.remove("is-visible");
          bannerEl.setAttribute("aria-hidden", "true");
        }
      }

      function showBanner(opts = {}) {
        if (!bannerEl) return;
        const {
          chatUid = "",
          title = "New Message",
          subtitle = "",
          text = "",
          photoURL = "",
          isGroup = false,
          durationMs = 4200
        } = opts;

        _activeBannerChatUid = chatUid || null;

        // Avatar
        if (avatarEl) {
          avatarEl.innerHTML = "";
          if (photoURL) {
            const img = document.createElement("img");
            img.src = photoURL;
            img.alt = title;
            img.onerror = () => {
              avatarEl.textContent = typeof getInitials === "function" ? getInitials(title) : (title[0] || "N").toUpperCase();
            };
            avatarEl.appendChild(img);
          } else {
            avatarEl.textContent = typeof getInitials === "function" ? getInitials(title) : (title[0] || "N").toUpperCase();
          }
        }

        // Title & group sender subtitle
        if (titleEl) titleEl.textContent = title;
        if (subEl) {
          if (isGroup && subtitle) {
            subEl.textContent = `· ${subtitle}`;
            subEl.classList.remove("hidden");
          } else {
            subEl.textContent = "";
            subEl.classList.add("hidden");
          }
        }
        if (timeEl) timeEl.textContent = "now";

        // Format preview cleanly (shared contact card or plain text)
        let cleanText = String(text || "").trim();
        if (typeof formatSharedContactPreview === "function") {
          cleanText = formatSharedContactPreview(cleanText);
        }
        if (!cleanText) cleanText = "New message";
        if (previewEl) previewEl.textContent = cleanText;

        if (_bannerTimer) clearTimeout(_bannerTimer);
        bannerEl.style.transform = "";
        bannerEl.setAttribute("aria-hidden", "false");
        // Trigger smooth re-entrance if already visible
        if (bannerEl.classList.contains("is-visible")) {
          bannerEl.classList.remove("is-visible");
          void bannerEl.offsetWidth;
        }
        bannerEl.classList.add("is-visible");

        _bannerTimer = setTimeout(() => {
          hideBanner(false);
        }, durationMs);
      }

      function updateBackBadge() {
        if (!backBadgeEl) return;
        const activeUid = state.activeChatUid;
        if (!activeUid || !Array.isArray(state.contacts)) {
          backBadgeEl.classList.add("hidden");
          _lastBackUnread = 0;
          return;
        }
        let totalOtherUnread = 0;
        for (const c of state.contacts) {
          if (!c || c.uid === activeUid) continue;
          if (c.archived || c.blocked) continue;
          if (c.requestStatus && c.requestStatus !== "accepted") continue;
          const cnt = Number(c.unreadCount || 0);
          if (cnt > 0) totalOtherUnread += cnt;
        }
        if (totalOtherUnread <= 0) {
          backBadgeEl.classList.add("hidden");
          _lastBackUnread = 0;
          return;
        }
        backBadgeEl.textContent = totalOtherUnread > 99 ? "99+" : String(totalOtherUnread);
        backBadgeEl.classList.remove("hidden");
        if (totalOtherUnread > _lastBackUnread) {
          backBadgeEl.classList.remove("nb-badge-pop");
          void backBadgeEl.offsetWidth;
          backBadgeEl.classList.add("nb-badge-pop");
        }
        _lastBackUnread = totalOtherUnread;
      }

      // Tap banner -> jump straight to that chat
      if (bannerEl) {
        bannerEl.addEventListener("click", (e) => {
          if (closeBtn && (e.target === closeBtn || closeBtn.contains(e.target))) return;
          const targetUid = _activeBannerChatUid;
          hideBanner(false);
          if (targetUid && targetUid !== state.activeChatUid) {
            if (typeof closeSettingsModal === "function") {
              try { closeSettingsModal(); } catch {}
            }
            const settingsModal = $("settings-modal");
            if (settingsModal && !settingsModal.classList.contains("hidden")) {
              settingsModal.classList.add("hidden");
            }
            openChat(targetUid).catch(() => {});
          }
        });

        // Swipe up to dismiss
        bannerEl.addEventListener("touchstart", (e) => {
          if (!e.touches || !e.touches[0]) return;
          _touchStartY = e.touches[0].clientY;
          _touchDeltaY = 0;
          _isDraggingBanner = true;
          if (_bannerTimer) { clearTimeout(_bannerTimer); _bannerTimer = null; }
          bannerEl.style.transition = "none";
        }, { passive: true });

        bannerEl.addEventListener("touchmove", (e) => {
          if (!_isDraggingBanner || !e.touches || !e.touches[0]) return;
          const dy = e.touches[0].clientY - _touchStartY;
          _touchDeltaY = dy;
          if (dy < 0) {
            bannerEl.style.transform = `translate3d(-50%, ${dy}px, 0)`;
          } else {
            bannerEl.style.transform = `translate3d(-50%, ${Math.min(dy * 0.25, 14)}px, 0)`;
          }
        }, { passive: true });

        bannerEl.addEventListener("touchend", () => {
          if (!_isDraggingBanner) return;
          _isDraggingBanner = false;
          bannerEl.style.transition = "";
          if (_touchDeltaY < -24) {
            hideBanner(false);
          } else {
            bannerEl.style.transform = "";
            _bannerTimer = setTimeout(() => hideBanner(false), 3200);
          }
        }, { passive: true });
      }

      if (closeBtn) {
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          hideBanner(false);
        });
      }

      // Built-in Demo Mode 1-tap Background Message Simulator
      const DEMO_BG_SAMPLES = [
        { text: "এই শোনো, ফ্রি আছো নাকি একটু? 👀", isGroup: false },
        { text: "ভাই আজকের ক্লাস নোটটা দিও তো একটু!", isGroup: true, senderName: "Rafi" },
        { text: "কই হারাইলি? মেসেজ দেখস না কেন 😂", isGroup: false },
        { text: "সন্ধ্যায় চা খাইতে বের হবি নাকি সবাই মিলে? ☕", isGroup: true, senderName: "Maya" }
      ];

      async function simulateBackgroundIncomingMessage() {
        if (state.mode !== "demo") return;
        const activeUid = state.activeChatUid;
        const allContacts = await db.contacts.toArray();
        const others = allContacts.filter((c) =>
          c && c.uid !== activeUid && !c.isSavedMessages && !c.archived && !c.blocked &&
          (!c.requestStatus || c.requestStatus === "accepted")
        );

        const sample = DEMO_BG_SAMPLES[_demoBgCycle % DEMO_BG_SAMPLES.length];
        _demoBgCycle++;

        let target = null;
        if (sample.isGroup) {
          target = others.find((c) => c.isGroup);
        } else {
          target = others.find((c) => !c.isGroup);
        }
        if (!target) target = others[0] || null;

        // If no other contact exists yet in demo mode, create a clean demo friend on the fly
        if (!target) {
          target = {
            uid: "demo_maya",
            username: "maya",
            displayName: "Maya Rahman",
            photoURL: "",
            lastMessage: "",
            lastMessageAt: Date.now(),
            unreadCount: 0,
            requestStatus: "accepted"
          };
          await db.contacts.put(target);
        }

        const ts = Date.now();
        const isGrp = Boolean(target.isGroup);
        const senderLabel = isGrp ? (sample.senderName || "Member") : (target.displayName || target.username || "Friend");
        const msgObj = {
          clientMsgId: makeClientId(),
          chatUid: target.uid,
          senderUid: isGrp ? `demo_member_${_demoBgCycle}` : target.uid,
          senderName: senderLabel,
          senderUsername: isGrp ? senderLabel.toLowerCase() : (target.username || "friend"),
          text: sample.text,
          timestamp: ts,
          status: "delivered",
          reactions: {},
          replyTo: null,
          forwarded: false
        };

        await db.messages.add(msgObj);
        const listPreview = isGrp ? `${senderLabel}: ${sample.text}` : sample.text;
        await db.contacts.update(target.uid, {
          lastMessage: listPreview,
          lastMessageAt: ts,
          unreadCount: (target.unreadCount || 0) + 1,
          lastMsgFromMe: false,
          lastOutStatus: ""
        });

        await refreshContacts();
        playNotificationPing();
        showBanner({
          chatUid: target.uid,
          title: target.displayName || target.username || "Friend",
          subtitle: isGrp ? senderLabel : "",
          text: sample.text,
          photoURL: target.photoURL || "",
          isGroup: isGrp
        });
        updateBackBadge();
      }

      if (demoBgBtn) {
        demoBgBtn.addEventListener("click", () => {
          simulateBackgroundIncomingMessage().catch(() => {});
        });
      }

      // Live/Settings preview button (no DB write, safe on real Firebase accounts too!)
      if (settingsTestBtn) {
        settingsTestBtn.addEventListener("click", () => {
          const realOther = Array.isArray(state.contacts)
            ? state.contacts.find((c) => c && c.uid !== state.activeChatUid && !c.isSavedMessages && !c.blocked)
            : null;
          playNotificationPing();
          showBanner({
            chatUid: realOther ? realOther.uid : "",
            title: realOther ? (realOther.displayName || realOther.username || "Friend") : "Maya Rahman",
            subtitle: realOther && realOther.isGroup ? "Member" : "",
            text: "এভাবেই অন্য চ্যাট থেকে মেসেজ আসলে উপরে নোটিফিকেশন দেখাবে! Tap to open ✨",
            photoURL: realOther ? (realOther.photoURL || "") : "",
            isGroup: Boolean(realOther && realOther.isGroup),
            durationMs: 4800
          });
        });
      }

      window.showInChatIncomingBanner = showBanner;
      window.hideInChatIncomingBanner = hideBanner;
      window.updateBackUnreadBadge = updateBackBadge;
      window.simulateBackgroundIncomingMessage = simulateBackgroundIncomingMessage;
    })();

}

export function initBatterySaverMode(deps) {
  const {
    $,
    showToast
  } = deps;

    /* =========================================================================
       BATTERY SAVER MODE CONTROLLER (Off / Normal / Ultra + Auto Low-Battery)
       ========================================================================= */
    (function initBatterySaverMode() {
      const BS_MODE_KEY = "niribili_battery_saver_mode_v2";
      const BS_LEGACY_KEY = "niribili_battery_saver_v1";
      const BS_AUTO_KEY = "niribili_battery_saver_auto_v1";

      const segGroup = $("bs-segment-group");
      const segButtons = segGroup ? Array.from(segGroup.querySelectorAll(".bs-seg-btn")) : [];
      const iconEl = $("battery-saver-icon");
      const autoToggleEl = $("toggle-battery-saver-auto");
      const subEl = $("battery-saver-sub");
      const autoSubEl = $("battery-saver-auto-sub");
      const headerBtn = $("btn-header-battery-saver");

      // Migrate legacy v1 boolean if present
      let savedMode = localStorage.getItem(BS_MODE_KEY);
      if (!savedMode) {
        savedMode = localStorage.getItem(BS_LEGACY_KEY) === "1" ? "normal" : "off";
      }
      if (!["off", "normal", "ultra"].includes(savedMode)) savedMode = "off";

      let manualMode = savedMode; // "off" | "normal" | "ultra"
      let autoEnabled = localStorage.getItem(BS_AUTO_KEY) === "1";
      let autoMode = "off"; // "off" | "normal" (<=20%) | "ultra" (<=10%)
      let deviceBatteryInfo = null;

      function getEffectiveLevel() {
        const rank = { off: 0, normal: 1, ultra: 2 };
        const effectiveAuto = autoEnabled ? autoMode : "off";
        return rank[manualMode] >= rank[effectiveAuto] ? manualMode : effectiveAuto;
      }

      function isEffectiveActive() {
        return getEffectiveLevel() !== "off";
      }

      function syncUI() {
        const level = getEffectiveLevel();
        const isNormalOrUltra = level === "normal" || level === "ultra";
        const isUltra = level === "ultra";

        document.documentElement.classList.toggle("battery-saver", isNormalOrUltra);
        document.documentElement.classList.toggle("battery-saver-ultra", isUltra);

        for (const btn of segButtons) {
          const isMatch = btn.getAttribute("data-bs-mode") === level;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-checked", isMatch ? "true" : "false");
        }

        if (iconEl) {
          iconEl.style.color = isUltra ? "#f59e0b" : "#10b981";
        }
        if (autoToggleEl) autoToggleEl.checked = autoEnabled;

        if (headerBtn) {
          headerBtn.classList.toggle("hidden", !isNormalOrUltra);
          headerBtn.classList.toggle("is-ultra", isUltra);
          headerBtn.title = isUltra
            ? "Ultra Battery Saver ON (tap to turn off)"
            : "Normal Battery Saver ON (tap to turn off)";
        }

        if (subEl) {
          const levelTag = deviceBatteryInfo
            ? ` · Device ${deviceBatteryInfo.level}%${deviceBatteryInfo.charging ? " ⚡" : ""}`
            : "";
          if (level === "ultra") {
            subEl.textContent = `Ultra ON · Pure OLED black, zero FX, typing & HD preload off${levelTag}`;
          } else if (level === "normal") {
            subEl.textContent = `Normal ON · Cuts blur, animations, word effects & polling${levelTag}`;
          } else {
            subEl.textContent = `Off · Full effects & glass visuals active${levelTag}`;
          }
        }
        if (autoSubEl) {
          if (!("getBattery" in navigator)) {
            autoSubEl.textContent = "Supported on Android Chrome & Chromium browsers";
          } else {
            autoSubEl.textContent = "Normal at ≤ 20% · Ultra at ≤ 10% (auto-off when charging)";
          }
        }
      }

      function setBatterySaverLevel(nextMode, silent = false) {
        if (!["off", "normal", "ultra"].includes(nextMode)) nextMode = "off";
        manualMode = nextMode;
        if (manualMode === "off") autoMode = "off";
        try { localStorage.setItem(BS_MODE_KEY, manualMode); } catch {}
        syncUI();
        if (!silent && typeof showToast === "function") {
          if (manualMode === "ultra") showToast("Ultra Battery Saver ON · Pure OLED Black");
          else if (manualMode === "normal") showToast("Normal Battery Saver ON");
          else showToast("Battery Saver OFF");
        }
      }

      for (const btn of segButtons) {
        btn.addEventListener("click", () => {
          const next = btn.getAttribute("data-bs-mode") || "off";
          setBatterySaverLevel(next, false);
        });
      }

      if (autoToggleEl) {
        autoToggleEl.addEventListener("change", () => {
          autoEnabled = Boolean(autoToggleEl.checked);
          try { localStorage.setItem(BS_AUTO_KEY, autoEnabled ? "1" : "0"); } catch {}
          evaluateAutoBattery(false);
          syncUI();
          if (typeof showToast === "function") {
            showToast(autoEnabled ? "Auto Battery Saver enabled (≤20% Normal, ≤10% Ultra)" : "Auto Battery Saver disabled");
          }
        });
      }

      if (headerBtn) {
        headerBtn.addEventListener("click", () => {
          setBatterySaverLevel("off", false);
        });
      }

      function evaluateAutoBattery(notifyOnAuto) {
        if (!deviceBatteryInfo || !autoEnabled) {
          autoMode = "off";
          return;
        }
        const prevLevel = getEffectiveLevel();
        if (!deviceBatteryInfo.charging && deviceBatteryInfo.level <= 10) {
          autoMode = "ultra";
        } else if (!deviceBatteryInfo.charging && deviceBatteryInfo.level <= 20) {
          autoMode = "normal";
        } else if (deviceBatteryInfo.charging || deviceBatteryInfo.level >= 25) {
          autoMode = "off";
        }
        const nextLevel = getEffectiveLevel();
        syncUI();
        if (notifyOnAuto && nextLevel !== prevLevel && nextLevel !== "off" && typeof showToast === "function") {
          const label = nextLevel === "ultra" ? "Ultra Battery Saver" : "Normal Battery Saver";
          showToast(`Battery low (${deviceBatteryInfo.level}%) · ${label} ON`);
        }
      }

      if (typeof navigator !== "undefined" && typeof navigator.getBattery === "function") {
        navigator.getBattery().then((bat) => {
          const readBat = (notify) => {
            deviceBatteryInfo = {
              level: Math.round((bat.level || 0) * 100),
              charging: Boolean(bat.charging)
            };
            evaluateAutoBattery(notify);
            syncUI();
          };
          readBat(false);
          bat.addEventListener("levelchange", () => readBat(true));
          bat.addEventListener("chargingchange", () => readBat(false));
        }).catch(() => {});
      }

      window.getBatterySaverLevel = getEffectiveLevel;
      window.isBatterySaverActive = isEffectiveActive;
      window.setBatterySaverMode = setBatterySaverLevel;
      syncUI();
    })();

}

export function initComposerSuggestPopup(deps) {
  const {
    $,
    DEMO_DIRECTORY,
    SAVED_CHAT_UID,
    els,
    state
  } = deps;

    // === GROUP @ MENTION & /SHARE CONTACT SUGGESTION POPUP ===
    const composerSuggestPopup = $("composer-suggest-popup");
    const composerSuggestHead = $("composer-suggest-head");
    const composerSuggestList = $("composer-suggest-list");
    let composerSuggestState = { open: false, mode: null, items: [], activeIndex: 0, tokenStart: 0, tokenEnd: 0 };

    function hideComposerSuggestPopup() {
      composerSuggestState.open = false;
      composerSuggestState.items = [];
      if (composerSuggestPopup) composerSuggestPopup.classList.add("hidden");
    }

    function applyComposerSuggestion(item) {
      if (!item || !els.composerInput) return;
      const val = els.composerInput.value;
      const cleanHandle = String(item.username || "").replace(/^@+/, "");
      if (composerSuggestState.mode === "mention") {
        const before = val.slice(0, composerSuggestState.tokenStart);
        const after = val.slice(composerSuggestState.tokenEnd);
        const inserted = "@" + cleanHandle + " ";
        els.composerInput.value = before + inserted + after;
        const nextPos = before.length + inserted.length;
        els.composerInput.setSelectionRange(nextPos, nextPos);
      } else if (composerSuggestState.mode === "share") {
        els.composerInput.value = "/share " + cleanHandle;
        const nextPos = els.composerInput.value.length;
        els.composerInput.setSelectionRange(nextPos, nextPos);
      }
      els.composerInput.focus({ preventScroll: true });
      hideComposerSuggestPopup();
    }

    function renderComposerSuggestPopup(mode, items) {
      if (!composerSuggestPopup || !composerSuggestHead || !composerSuggestList) return;
      if (!items.length) {
        hideComposerSuggestPopup();
        return;
      }
      composerSuggestState.open = true;
      composerSuggestState.mode = mode;
      composerSuggestState.items = items;
      composerSuggestState.activeIndex = 0;

      composerSuggestHead.innerHTML = mode === "mention"
        ? `<span>Mention member</span><span>@</span>`
        : `<span>Share contact profile</span><span>/share</span>`;

      composerSuggestList.innerHTML = "";
      items.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "composer-suggest-item" + (idx === 0 ? " active" : "");
        btn.dataset.idx = String(idx);

        const av = document.createElement("div");
        av.className = "composer-suggest-av";
        if (item.photoURL) {
          const img = document.createElement("img");
          img.src = item.photoURL;
          img.alt = "";
          av.appendChild(img);
        } else {
          av.textContent = (item.displayName || item.username || "?").charAt(0).toUpperCase();
        }

        const meta = document.createElement("div");
        meta.className = "composer-suggest-meta";
        const nm = document.createElement("div");
        nm.className = "composer-suggest-name";
        nm.textContent = item.displayName || item.username;
        const hd = document.createElement("div");
        hd.className = "composer-suggest-handle";
        hd.textContent = "@" + String(item.username || "").replace(/^@+/, "");
        meta.append(nm, hd);

        btn.append(av, meta);
        if (item.roleLabel) {
          const rl = document.createElement("span");
          rl.className = "composer-suggest-role";
          rl.textContent = item.roleLabel;
          btn.appendChild(rl);
        }

        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          applyComposerSuggestion(item);
        });
        composerSuggestList.appendChild(btn);
      });

      composerSuggestPopup.classList.remove("hidden");
    }

    function updateComposerSuggestions() {
      if (!els.composerInput || !state.activeChatUid) {
        hideComposerSuggestPopup();
        return;
      }
      const val = els.composerInput.value || "";
      const cursor = typeof els.composerInput.selectionStart === "number" ? els.composerInput.selectionStart : val.length;
      const beforeCursor = val.slice(0, cursor);

      // Mode 1: /share command contact picker (works in any chat)
      const shareTyping = val.match(/^\/share(?:\s+@?([a-zA-Z0-9_]*))?$/i);
      if (shareTyping && cursor === val.length) {
        const q = (shareTyping[1] || "").toLowerCase();
        const seen = new Set();
        const pool = [];
        const addCandidate = (u, roleLabel) => {
          if (!u || !u.username) return;
          const h = String(u.username).replace(/^@+/, "").toLowerCase();
          if (!h || seen.has(h)) return;
          seen.add(h);
          pool.push({
            uid: u.uid || "",
            username: h,
            displayName: u.displayName || h,
            photoURL: u.photoURL || "",
            roleLabel: roleLabel || ""
          });
        };
        (state.contacts || []).forEach((c) => {
          if (c && !c.isGroup && c.uid !== SAVED_CHAT_UID) addCandidate(c, "");
        });
        (state.contacts || []).forEach((c) => {
          if (c && c.isGroup && Array.isArray(c.groupMembers)) {
            c.groupMembers.forEach((m) => addCandidate(m, ""));
          }
        });
        if (typeof DEMO_DIRECTORY !== "undefined") {
          Object.values(DEMO_DIRECTORY).forEach((d) => addCandidate(d, ""));
        }
        if (state.user && state.user.username) {
          addCandidate(state.user, "You");
        }
        const filtered = pool.filter((p) =>
          !q || p.username.includes(q) || p.displayName.toLowerCase().includes(q)
        ).slice(0, 8);
        composerSuggestState.tokenStart = 0;
        composerSuggestState.tokenEnd = val.length;
        renderComposerSuggestPopup("share", filtered);
        return;
      }

      // Mode 2: Group @ mention picker
      const activeContact = (state.contacts || []).find((c) => c.uid === state.activeChatUid);
      const isGrp = Boolean(String(state.activeChatUid).startsWith("grp_") || (activeContact && activeContact.isGroup));
      if (isGrp && activeContact && Array.isArray(activeContact.groupMembers)) {
        const mentionMatch = beforeCursor.match(/(?:^|\s)(@([a-zA-Z0-9_]*))$/);
        if (mentionMatch) {
          const fullToken = mentionMatch[1];
          const query = (mentionMatch[2] || "").toLowerCase();
          const tokenStart = cursor - fullToken.length;
          const myUid = state.user ? state.user.uid : "";
          const members = activeContact.groupMembers
            .filter((m) => m && m.uid !== myUid && m.username)
            .map((m) => ({
              uid: m.uid,
              username: String(m.username).replace(/^@+/, "").toLowerCase(),
              displayName: m.displayName || m.username,
              photoURL: m.photoURL || "",
              roleLabel: m.role === "owner" ? "Owner" : (m.role === "admin" ? "Admin" : "")
            }))
            .filter((m) => !query || m.username.includes(query) || m.displayName.toLowerCase().includes(query))
            .slice(0, 8);
          composerSuggestState.tokenStart = tokenStart;
          composerSuggestState.tokenEnd = cursor;
          renderComposerSuggestPopup("mention", members);
          return;
        }
      }

      hideComposerSuggestPopup();
    }

    if (els.composerInput) {
      els.composerInput.addEventListener("input", updateComposerSuggestions);
      els.composerInput.addEventListener("click", updateComposerSuggestions);
      els.composerInput.addEventListener("keydown", (e) => {
        if (!composerSuggestState.open || !composerSuggestState.items.length) return;
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const len = composerSuggestState.items.length;
          composerSuggestState.activeIndex = (composerSuggestState.activeIndex + (e.key === "ArrowDown" ? 1 : -1) + len) % len;
          composerSuggestList.querySelectorAll(".composer-suggest-item").forEach((el, idx) => {
            el.classList.toggle("active", idx === composerSuggestState.activeIndex);
          });
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          e.stopImmediatePropagation();
          applyComposerSuggestion(composerSuggestState.items[composerSuggestState.activeIndex]);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          hideComposerSuggestPopup();
        }
      });
    }

  return {
    hideComposerSuggestPopup
  };
}
