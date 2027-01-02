    /* =========================================================================
       OWNER-ONLY ADMIN PANEL (5-TAP SECRET TRIGGER + CLOUDINARY & FIREBASE STATS)
       ========================================================================= */
export function initNiribiliAdminPanel(deps) {
  const {
    $,
    db,
    getSavedDriveRefreshToken,
    showToast,
    state
  } = deps;

      const STORAGE_KEY = "niribili_admin_passcode_v1";
      const FB_SPARK_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB Free Spark Plan

      const settingsTitle = document.getElementById("settings-title");
      const btnShortcut = document.getElementById("btn-open-admin-shortcut");
      const modal = document.getElementById("admin-panel-modal");
      const btnClose = document.getElementById("btn-close-admin");
      const btnRefresh = document.getElementById("btn-admin-refresh");
      const btnLock = document.getElementById("btn-admin-lock");
      const lastCheckedEl = document.getElementById("admin-last-checked");

      const lockView = document.getElementById("admin-lock-view");
      const dashView = document.getElementById("admin-dash-view");
      const passInput = document.getElementById("input-admin-passcode");
      const chkRemember = document.getElementById("chk-admin-remember");
      const lockErr = document.getElementById("admin-lock-error");
      const btnUnlock = document.getElementById("btn-admin-unlock");
      const btnCleanupNow = document.getElementById("btn-admin-cleanup-now");

      let sessionPasscode = "";
      try {
        sessionPasscode = localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY) || "";
      } catch {}

      function syncAdminShortcut() {
        if (!btnShortcut) return;
        btnShortcut.classList.toggle("hidden", !sessionPasscode);
      }
      syncAdminShortcut();

      function fmtBytes(bytes) {
        const b = Number(bytes) || 0;
        if (b < 1024) return b + " B";
        if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
        if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(2) + " MB";
        return (b / (1024 * 1024 * 1024)).toFixed(2) + " GB";
      }

      function setBar(el, pct) {
        if (!el) return;
        const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
        el.style.width = clamped + "%";
        el.classList.remove("warn", "danger");
        if (clamped >= 85) el.classList.add("danger");
        else if (clamped >= 60) el.classList.add("warn");
      }

      function showLockScreen(errMsg = "") {
        if (lockView) lockView.classList.remove("hidden");
        if (dashView) dashView.classList.add("hidden");
        if (btnRefresh) btnRefresh.classList.add("hidden");
        if (btnLock) btnLock.classList.add("hidden");
        if (lockErr) {
          lockErr.textContent = errMsg;
          lockErr.classList.toggle("hidden", !errMsg);
        }
      }

      function showDashScreen() {
        if (lockView) lockView.classList.add("hidden");
        if (dashView) dashView.classList.remove("hidden");
        if (btnRefresh) btnRefresh.classList.remove("hidden");
        if (btnLock) btnLock.classList.remove("hidden");
      }

      const USAGE_LOCAL_KEY = "niribili_usage_totals_v1";
      let _usageSyncTimer = null;

      function getLocalUsageCounters() {
        try {
          const parsed = JSON.parse(localStorage.getItem(USAGE_LOCAL_KEY) || "{}");
          return {
            uploadedBytes: Number(parsed.uploadedBytes || 0),
            uploadedCount: Number(parsed.uploadedCount || 0),
            bandwidthBytes: Number(parsed.bandwidthBytes || 0),
            fbTextBytes: Number(parsed.fbTextBytes || 0),
            fbTextCount: Number(parsed.fbTextCount || 0),
            stickerBytes: Number(parsed.stickerBytes || 0),
            stickerCount: Number(parsed.stickerCount || 0)
          };
        } catch {
          return {
            uploadedBytes: 0,
            uploadedCount: 0,
            bandwidthBytes: 0,
            fbTextBytes: 0,
            fbTextCount: 0,
            stickerBytes: 0,
            stickerCount: 0
          };
        }
      }

      function scheduleUsageSync(delayMs = 4000) {
        if (_usageSyncTimer) return;
        _usageSyncTimer = setTimeout(() => {
          _usageSyncTimer = null;
          syncMyUsageStatsToFirebase().catch(() => {});
        }, delayMs);
      }

      window.recordUserCloudinaryUsage = function recordUserCloudinaryUsage({ uploadedBytes = 0, uploadedCount = 0, bandwidthBytes = 0 } = {}) {
        try {
          const cur = getLocalUsageCounters();
          cur.uploadedBytes += Number(uploadedBytes || 0);
          cur.uploadedCount += Number(uploadedCount || 0);
          cur.bandwidthBytes += Number(bandwidthBytes || 0);
          localStorage.setItem(USAGE_LOCAL_KEY, JSON.stringify(cur));
        } catch {}
        scheduleUsageSync(2500);
      };

      window.recordUserFirebaseTextUsage = function recordUserFirebaseTextUsage({ bytes = 0, count = 1 } = {}) {
        try {
          const b = Math.max(0, Number(bytes || 0));
          const c = Math.max(0, Number(count || 0));
          if (!b && !c) return;
          const cur = getLocalUsageCounters();
          cur.fbTextBytes += b;
          cur.fbTextCount += c;
          localStorage.setItem(USAGE_LOCAL_KEY, JSON.stringify(cur));
        } catch {}
        scheduleUsageSync(5000);
      };

      window.recordUserStickerUsage = function recordUserStickerUsage({ bytes = 0, count = 1 } = {}) {
        try {
          const b = Math.max(0, Number(bytes || 0));
          const c = Math.max(0, Number(count || 0));
          if (!b && !c) return;
          const cur = getLocalUsageCounters();
          cur.stickerBytes += b;
          cur.stickerCount += c;
          localStorage.setItem(USAGE_LOCAL_KEY, JSON.stringify(cur));
        } catch {}
        scheduleUsageSync(4000);
      };

      const VERCEL_BW_STORAGE_KEY = "niribili_vercel_bw_v1";
      let _vercelSessionRecorded = false;

      function getCurrentMonthKey() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }

      function readLocalVercelBw() {
        const month = getCurrentMonthKey();
        try {
          const raw = localStorage.getItem(VERCEL_BW_STORAGE_KEY);
          const parsed = raw ? JSON.parse(raw) : null;
          if (parsed && parsed.month === month) {
            return { month, bytes: Number(parsed.bytes) || 0, loads: Number(parsed.loads) || 0 };
          }
        } catch {}
        return { month, bytes: 0, loads: 0 };
      }

      function recordCurrentSessionVercelBw() {
        if (_vercelSessionRecorded) return readLocalVercelBw();
        _vercelSessionRecorded = true;
        const rec = readLocalVercelBw();
        try {
          let transfer = 0;
          const origin = window.location.origin;
          const navEntries = performance.getEntriesByType ? performance.getEntriesByType("navigation") : [];
          for (const e of navEntries) {
            if (e && typeof e.transferSize === "number" && e.transferSize > 0) transfer += e.transferSize;
          }
          const resEntries = performance.getEntriesByType ? performance.getEntriesByType("resource") : [];
          for (const e of resEntries) {
            if (e && e.name && e.name.startsWith(origin) && typeof e.transferSize === "number" && e.transferSize > 0) {
              transfer += e.transferSize;
            }
          }
          if (transfer > 0) {
            rec.bytes += transfer;
            rec.loads += 1;
            localStorage.setItem(VERCEL_BW_STORAGE_KEY, JSON.stringify(rec));
          }
        } catch {}
        return rec;
      }

      setTimeout(() => { recordCurrentSessionVercelBw(); }, 2500);

      async function syncMyUsageStatsToFirebase() {
        if (state.mode !== "firebase" || !state.firebase || !state.user) return;
        try {
          const { rtdb, ref, get, update } = state.firebase;
          const uid = state.user.uid;
          const counters = getLocalUsageCounters();
          let localPhotos = 0;
          let driveBackedPhotos = 0;
          let cleanedPhotos = 0;
          let localMessages = 0;
          let firebaseBackupBytes = 0;

          if (db && db.mediaBlobs) {
            const allBlobs = await db.mediaBlobs.toArray().catch(() => []);
            localPhotos = allBlobs.length;
            driveBackedPhotos = allBlobs.filter((b) => b && b.driveFileId).length;
            cleanedPhotos = allBlobs.filter((b) => b && b.cloudinaryDeleted).length;
          }
          if (db && db.messages) {
            localMessages = await db.messages.count().catch(() => 0);
          }
          try {
            const bSnap = await get(ref(rtdb, `backups/${uid}`));
            if (bSnap.exists()) {
              firebaseBackupBytes = new Blob([JSON.stringify(bSnap.val())]).size;
            }
          } catch {}

          const driveConnected = Boolean(typeof getSavedDriveRefreshToken === "function" && getSavedDriveRefreshToken());
          const vc = recordCurrentSessionVercelBw();

          await update(ref(rtdb, `users/${uid}/usage`), {
            cloudinaryUploadedBytes: counters.uploadedBytes,
            cloudinaryUploadedCount: counters.uploadedCount,
            cloudinaryBandwidthBytes: counters.bandwidthBytes,
            cloudinaryCleanedCount: cleanedPhotos,
            fbTextBwBytes: counters.fbTextBytes,
            fbTextCount: counters.fbTextCount,
            stickerBwBytes: counters.stickerBytes,
            stickerCount: counters.stickerCount,
            vercelBwMonth: vc.month,
            vercelBwBytes: vc.bytes,
            vercelBwLoads: vc.loads,
            firebaseBackupBytes,
            localMessagesCount: localMessages,
            localPhotosCount: localPhotos,
            driveBackedPhotosCount: driveBackedPhotos,
            driveConnected,
            updatedAt: Date.now()
          });
        } catch {}
      }

      setTimeout(() => syncMyUsageStatsToFirebase(), 7000);
      setInterval(() => {
        if (typeof window.isBatterySaverActive === "function" && window.isBatterySaverActive()) return;
        syncMyUsageStatsToFirebase();
      }, 10 * 60 * 1000);

      function escapeAdminHtml(str) {
        return String(str || "").replace(/[&<>"']/g, (ch) => ({
          "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[ch]));
      }

      function buildOwnerFirebaseRules(ownerUid) {
        const uid = String(ownerUid || "YOUR_UID");
        return JSON.stringify({
          rules: {
            ".read": `auth != null && auth.uid === '${uid}'`,
            ".write": false,
            users: {
              "$uid": {
                ".read": "auth != null",
                ".write": "auth != null && auth.uid === $uid"
              }
            },
            usernames: {
              ".read": "auth != null",
              "$handle": {
                ".write": "auth != null && ((!data.exists() && newData.val() === auth.uid) || (data.val() === auth.uid && (!newData.exists() || newData.val() === auth.uid)))"
              }
            },
            presence: {
              "$uid": {
                ".read": "auth != null",
                ".write": "auth != null && auth.uid === $uid"
              }
            },
            typing: {
              "$receiverUid": {
                ".read": "auth != null && auth.uid === $receiverUid",
                ".write": "auth != null && auth.uid === $receiverUid",
                "$senderUid": {
                  ".write": "auth != null && auth.uid === $senderUid"
                }
              }
            },
            inbox: {
              "$receiverUid": {
                ".read": "auth != null && auth.uid === $receiverUid",
                ".write": "auth != null && auth.uid === $receiverUid",
                "$msgId": {
                  ".write": "auth != null && (auth.uid === $receiverUid || ((!data.exists() || data.child('senderUid').val() === auth.uid) && newData.exists() && newData.child('senderUid').val() === auth.uid))"
                }
              }
            },
            backups: {
              "$uid": {
                ".read": "auth != null && auth.uid === $uid",
                ".write": "auth != null && auth.uid === $uid"
              }
            },
            pushSubs: {
              "$uid": {
                ".read": "auth != null",
                ".write": "auth != null && auth.uid === $uid",
                "$subId": {
                  ".write": "auth != null && (auth.uid === $uid || !newData.exists())"
                }
              }
            },
            mediaPermissions: {
              ".read": "auth != null",
              ".write": `auth != null && auth.uid === '${uid}'`
            }
          }
        }, null, 2);
      }

      const btnCopyUid = document.getElementById("btn-copy-admin-uid");
      const btnCopyRules = document.getElementById("btn-copy-admin-rules");
      if (btnCopyUid) {
        btnCopyUid.addEventListener("click", async () => {
          const uid = state.user && state.user.uid ? state.user.uid : "";
          if (!uid) return showToast("Sign in first.");
          try {
            await navigator.clipboard.writeText(uid);
            showToast("UID copied: " + uid);
          } catch {
            showToast("UID: " + uid);
          }
        });
      }
      if (btnCopyRules) {
        btnCopyRules.addEventListener("click", async () => {
          const uid = state.user && state.user.uid ? state.user.uid : "";
          if (!uid) return showToast("Sign in first.");
          try {
            await navigator.clipboard.writeText(buildOwnerFirebaseRules(uid));
            showToast("Owner Firebase Rules copied! Paste in Firebase Console → Rules.");
          } catch {
            showToast("Could not copy rules automatically.");
          }
        });
      }

      const mainViewEl = document.getElementById("admin-main-view");
      const detailViewEl = document.getElementById("admin-user-detail-view");
      const searchInputEl = document.getElementById("admin-user-search");
      let _cachedUserEntries = [];
      let _selectedUserUid = null;
      let _anyProtectedFlag = false;

      const BADGE_OPTIONS = [
        { id: "none", label: "None", icon: "—" },
        { id: "founder", label: "Founder", icon: "👑" },
        { id: "queen", label: "Queen", icon: "💎" },
        { id: "founders_queen", label: "Founder's Queen", icon: "✨" },
        { id: "premium", label: "Premium", icon: "⚡" },
        { id: "og", label: "OG", icon: "🔥" }
      ];

      function formatLastActiveBadge(isOnline, lastSeenMs) {
        if (isOnline) return { text: "Active now", cls: "online" };
        const ts = Number(lastSeenMs || 0);
        if (!ts || !Number.isFinite(ts) || ts <= 0) {
          return { text: "Inactive", cls: "inactive" };
        }
        const diff = Math.max(0, Date.now() - ts);
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return { text: "Just now", cls: "recent" };
        if (mins < 60) return { text: `${mins}m ago`, cls: "recent" };
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return { text: `${hrs}h ago`, cls: "recent" };
        const days = Math.floor(hrs / 24);
        if (days < 7) return { text: `${days}d ago`, cls: "idle" };
        const d = new Date(ts);
        const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        return { text: label, cls: "idle" };
      }

      function isDeletedUserRecord(u) {
        if (!u || typeof u !== "object") return true;
        if (u.deleted === true) return true;
        const name = String(u.displayName || "").trim();
        const uname = String(u.username || "").trim();
        if (!uname && (name === "Deleted Account" || !name)) return true;
        return false;
      }

      function showAdminMainView() {
        _selectedUserUid = null;
        if (detailViewEl) detailViewEl.classList.add("hidden");
        if (mainViewEl) mainViewEl.classList.remove("hidden");
      }

      function openAdminUserDetail(uid) {
        const u = _cachedUserEntries.find((item) => item.uid === uid);
        if (!u || !detailViewEl) return;
        _selectedUserUid = uid;
        if (mainViewEl) mainViewEl.classList.add("hidden");
        detailViewEl.classList.remove("hidden");
        renderUserDetailPanel(u);
        const bodyEl = modal ? modal.querySelector(".admin-panel-body") : null;
        if (bodyEl) bodyEl.scrollTop = 0;
      }

      function renderActiveUsersList() {
        const usersListEl = document.getElementById("admin-users-list");
        const usersCountPill = document.getElementById("admin-users-count-pill");
        if (!usersListEl) return;

        const q = (searchInputEl && searchInputEl.value || "").trim().toLowerCase();
        const filtered = q
          ? _cachedUserEntries.filter((u) =>
              u.displayName.toLowerCase().includes(q) ||
              u.username.toLowerCase().includes(q)
            )
          : _cachedUserEntries;

        if (usersCountPill) {
          usersCountPill.textContent = q
            ? `${filtered.length} / ${_cachedUserEntries.length} active`
            : `${_cachedUserEntries.length} active`;
        }

        if (filtered.length === 0) {
          usersListEl.innerHTML = _anyProtectedFlag && _cachedUserEntries.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted,#9aa0a6);">Tap <strong>Copy Firebase Rules</strong> above and paste in Firebase Console to see active users.</div>`
            : `<div style="font-size:12.5px;color:var(--text-muted,#9aa0a6);">${q ? "No matching active users." : "No active users found."}</div>`;
          return;
        }

        usersListEl.innerHTML = filtered.map((u) => {
          const activeInfo = formatLastActiveBadge(u.isOnline, u.lastActiveAt);
          const initial = escapeAdminHtml((u.displayName || u.username || "U").slice(0, 1).toUpperCase());
          const avatarHtml = u.photoURL
            ? `<img class="admin-user-row-av-img" src="${escapeAdminHtml(u.photoURL)}" alt="" loading="lazy" />`
            : `<span class="admin-user-row-av-fallback">${initial}</span>`;
          return `
            <button type="button" class="admin-user-row-btn" data-uid="${escapeAdminHtml(u.uid)}">
              <div class="admin-user-row-left">
                <div class="admin-user-row-av">
                  ${avatarHtml}
                  <span class="admin-user-dot ${u.isOnline ? "online" : ""}"></span>
                </div>
                <div class="admin-user-row-text">
                  <div class="admin-user-name">
                    <span>${escapeAdminHtml(u.displayName)}</span>
                    ${u.isVerified ? `<span class="admin-mini-verified" title="Verified">✓</span>` : ""}
                  </div>
                  <div class="admin-user-handle">@${escapeAdminHtml(u.username || "user")}</div>
                </div>
              </div>
              <div class="admin-user-row-right">
                <span class="admin-last-active-pill ${activeInfo.cls}">${escapeAdminHtml(activeInfo.text)}</span>
                <span class="admin-user-chevron" aria-hidden="true">›</span>
              </div>
            </button>
          `;
        }).join("");
      }

      function renderUserDetailPanel(u) {
        if (!detailViewEl || !u) return;
        const activeInfo = formatLastActiveBadge(u.isOnline, u.lastActiveAt);
        const initial = escapeAdminHtml((u.displayName || u.username || "U").slice(0, 1).toUpperCase());
        const avatarHtml = u.photoURL
          ? `<img class="admin-detail-av-img" src="${escapeAdminHtml(u.photoURL)}" alt="" />`
          : `<span class="admin-detail-av-fallback">${initial}</span>`;

        const badgeChipsHtml = BADGE_OPTIONS.map((opt) => {
          const isSelected = (u.roleBadge || "none") === opt.id;
          return `
            <button type="button" class="admin-badge-chip ${isSelected ? "is-selected" : ""}" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" data-badge="${opt.id}">
              <span class="admin-badge-chip-ico">${opt.icon}</span>
              <span>${escapeAdminHtml(opt.label)}</span>
            </button>
          `;
        }).join("");

        detailViewEl.innerHTML = `
          <div class="admin-detail-topbar">
            <button type="button" id="btn-admin-back-users" class="admin-detail-back-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              <span>All Users</span>
            </button>
            <span class="admin-last-active-pill ${activeInfo.cls}">
              ${u.isOnline ? "● " : ""}${escapeAdminHtml(u.isOnline ? "Active now" : (u.lastActiveAt ? "Last active " + activeInfo.text : "Inactive"))}
            </span>
          </div>

          <section class="admin-card admin-detail-hero">
            <div class="admin-detail-hero-row">
              <div class="admin-detail-av">
                ${avatarHtml}
                <span class="admin-user-dot ${u.isOnline ? "online" : ""}"></span>
              </div>
              <div class="admin-detail-ident">
                <div class="admin-detail-name">
                  <span>${escapeAdminHtml(u.displayName)}</span>
                  ${u.isVerified ? `<span class="admin-mini-verified" title="Verified">✓</span>` : ""}
                </div>
                <div class="admin-detail-handle">@${escapeAdminHtml(u.username || "user")}</div>
              </div>
              <span class="admin-user-drive-pill ${u.driveConnected ? "connected" : ""}">
                ${u.driveConnected ? "☁️ Drive ON" : "Drive OFF"}
              </span>
            </div>
          </section>

          <section class="admin-card">
            <div class="admin-card-head">
              <div class="admin-card-title">📡 Bandwidth &amp; Hosting</div>
              <span class="admin-card-pill">Privacy-Safe</span>
            </div>
            <div class="admin-detail-metrics-grid">
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Firebase Total</span>
                <strong class="admin-detail-metric-val">${fmtBytes(u.fbTotalBw)}</strong>
                <span class="admin-detail-metric-sub">DB: ${fmtBytes(u.fbOccupied)}</span>
              </div>
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Firebase Text BW</span>
                <strong class="admin-detail-metric-val">${fmtBytes(u.fbTextBwBytes)}</strong>
                <span class="admin-detail-metric-sub">${u.fbTextCount} msgs tracked</span>
              </div>
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Cloudinary Images</span>
                <strong class="admin-detail-metric-val">${fmtBytes(u.cldImageTotalBw)}</strong>
                <span class="admin-detail-metric-sub">Now: ${fmtBytes(u.cldActiveBytes)} (${u.cldActiveCount}) · Up: ${u.cldUpCount}</span>
              </div>
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Stickers Bandwidth</span>
                <strong class="admin-detail-metric-val">${fmtBytes(u.stickerBwBytes)}</strong>
                <span class="admin-detail-metric-sub">${u.stickerCount} stickers</span>
              </div>
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Vercel Hosting</span>
                <strong class="admin-detail-metric-val">${fmtBytes(u.vcBytes)}</strong>
                <span class="admin-detail-metric-sub">${u.vcLoads} loads this mo</span>
              </div>
              <div class="admin-detail-metric">
                <span class="admin-detail-metric-label">Google Drive Backup</span>
                <strong class="admin-detail-metric-val ${u.driveConnected ? "is-on" : "is-off"}">${u.driveConnected ? "Enabled ✓" : "Not Enabled"}</strong>
                <span class="admin-detail-metric-sub">${u.drivePhotos}/${u.localPhotos} photos backed</span>
              </div>
            </div>
            <div class="admin-privacy-note">🔒 Private messages &amp; media contents are never shown in Admin Panel.</div>
          </section>

          <section class="admin-card">
            <div class="admin-card-head">
              <div class="admin-card-title">🛡️ Controls &amp; Badges</div>
              <span class="admin-card-pill">Live Sync</span>
            </div>

            <div class="admin-control-list">
              <div class="admin-user-perm-row">
                <div class="admin-user-perm-label">
                  <span>Media Sending</span>
                  <span class="admin-perm-badge ${u.mediaAllowed ? "allowed" : "limited"}">${u.mediaAllowed ? "Allowed" : "Limited"}</span>
                </div>
                <label class="admin-switch" aria-label="Toggle media sending for ${escapeAdminHtml(u.displayName)}">
                  <input type="checkbox" class="admin-media-toggle-input" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" ${u.mediaAllowed ? "checked" : ""} />
                  <span class="admin-switch-slider"></span>
                </label>
              </div>

              <div class="admin-user-perm-row">
                <div class="admin-user-perm-label">
                  <span>Sticker Sending</span>
                  <span class="admin-perm-badge ${u.stickerAllowed ? "allowed" : "limited"}">${u.stickerAllowed ? "Allowed" : "Off"}</span>
                </div>
                <label class="admin-switch" aria-label="Toggle sticker sending for ${escapeAdminHtml(u.displayName)}">
                  <input type="checkbox" class="admin-sticker-toggle-input" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" ${u.stickerAllowed ? "checked" : ""} />
                  <span class="admin-switch-slider"></span>
                </label>
              </div>

              <div class="admin-user-perm-row">
                <div class="admin-user-perm-label">
                  <span>Custom Emoji &amp; Reactions <span class="nb-pro-badge">PRO</span></span>
                  <span class="admin-perm-badge ${u.customEmojiPro ? "allowed" : "limited"}">${u.customEmojiPro ? "Unlocked" : "Locked"}</span>
                </div>
                <label class="admin-switch" aria-label="Toggle Custom Emoji Pro for ${escapeAdminHtml(u.displayName)}">
                  <input type="checkbox" class="admin-custom-emoji-pro-toggle-input" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" ${u.customEmojiPro ? "checked" : ""} />
                  <span class="admin-switch-slider"></span>
                </label>
              </div>

              <div class="admin-user-perm-row">
                <div class="admin-user-perm-label">
                  <span>Blue Tick (Verified)</span>
                  <span class="admin-perm-badge ${u.isVerified ? "allowed" : "limited"}">${u.isVerified ? "Verified ✓" : "Off"}</span>
                </div>
                <label class="admin-switch" aria-label="Toggle verified blue tick for ${escapeAdminHtml(u.displayName)}">
                  <input type="checkbox" class="admin-verified-toggle-input" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" ${u.isVerified ? "checked" : ""} />
                  <span class="admin-switch-slider"></span>
                </label>
              </div>
            </div>

            <div class="admin-badge-picker-block">
              <div class="admin-badge-picker-title">Special Profile Badge</div>
              <div class="admin-badge-chip-grid">
                ${badgeChipsHtml}
              </div>
            </div>
          </section>
        `;
      }

      // Bind search & click delegation once
      if (searchInputEl && !searchInputEl.dataset.bound) {
        searchInputEl.dataset.bound = "1";
        searchInputEl.addEventListener("input", () => renderActiveUsersList());
      }

      const usersListElInit = document.getElementById("admin-users-list");
      if (usersListElInit && !usersListElInit.dataset.clickBound) {
        usersListElInit.dataset.clickBound = "1";
        usersListElInit.addEventListener("click", (ev) => {
          const btn = ev.target && ev.target.closest ? ev.target.closest(".admin-user-row-btn") : null;
          if (!btn || !btn.dataset.uid) return;
          openAdminUserDetail(btn.dataset.uid);
        });
      }

      if (detailViewEl && !detailViewEl.dataset.bound) {
        detailViewEl.dataset.bound = "1";

        detailViewEl.addEventListener("click", async (ev) => {
          const backBtn = ev.target && ev.target.closest ? ev.target.closest("#btn-admin-back-users") : null;
          if (backBtn) {
            showAdminMainView();
            return;
          }

          const chip = ev.target && ev.target.closest ? ev.target.closest(".admin-badge-chip") : null;
          if (chip && state.mode === "firebase" && state.firebase) {
            const targetUid = chip.dataset.uid;
            const targetName = chip.dataset.name || "User";
            const nextBadge = chip.dataset.badge || "none";
            if (chip.disabled) return;
            chip.disabled = true;
            try {
              const { rtdb, ref, set } = state.firebase;
              await set(ref(rtdb, `mediaPermissions/_badges/${targetUid}/badge`), nextBadge);
              const entry = _cachedUserEntries.find((x) => x.uid === targetUid);
              if (entry) entry.roleBadge = nextBadge;
              detailViewEl.querySelectorAll(".admin-badge-chip").forEach((c) => {
                c.classList.toggle("is-selected", c.dataset.badge === nextBadge);
              });
              const opt = BADGE_OPTIONS.find((o) => o.id === nextBadge);
              showToast(`${targetName}: Badge set to ${opt ? opt.label : "None"}`);
            } catch (err) {
              showToast("Could not update badge: " + (err && err.message ? err.message : "Permission denied"));
            } finally {
              chip.disabled = false;
            }
          }
        });

        detailViewEl.addEventListener("change", async (ev) => {
          if (state.mode !== "firebase" || !state.firebase) return;

          const stkInput = ev.target && ev.target.closest ? ev.target.closest(".admin-sticker-toggle-input") : null;
          if (stkInput) {
            const targetUid = stkInput.dataset.uid;
            const targetName = stkInput.dataset.name || "User";
            const nextAllowed = Boolean(stkInput.checked);
            const row = stkInput.closest(".admin-user-perm-row");
            const badge = row ? row.querySelector(".admin-perm-badge") : null;
            stkInput.disabled = true;
            try {
              await state.firebase.set(
                state.firebase.ref(state.firebase.rtdb, `mediaPermissions/_stickers/${targetUid}`),
                nextAllowed
              );
              const entry = _cachedUserEntries.find((x) => x.uid === targetUid);
              if (entry) entry.stickerAllowed = nextAllowed;
              if (badge) {
                badge.textContent = nextAllowed ? "Allowed" : "Off";
                badge.classList.toggle("allowed", nextAllowed);
                badge.classList.toggle("limited", !nextAllowed);
              }
              showToast(nextAllowed ? `Sticker sending enabled for ${targetName}` : `Sticker sending disabled for ${targetName}`);
            } catch {
              stkInput.checked = !nextAllowed;
              showToast("Permission denied — update Firebase Rules with mediaPermissions first.");
            } finally {
              stkInput.disabled = false;
            }
            return;
          }

          const proInput = ev.target && ev.target.closest ? ev.target.closest(".admin-custom-emoji-pro-toggle-input") : null;
          if (proInput) {
            const targetUid = proInput.dataset.uid;
            const targetName = proInput.dataset.name || "User";
            const nextAllowed = Boolean(proInput.checked);
            const row = proInput.closest(".admin-user-perm-row");
            const badge = row ? row.querySelector(".admin-perm-badge") : null;
            proInput.disabled = true;
            try {
              await state.firebase.set(
                state.firebase.ref(state.firebase.rtdb, `mediaPermissions/_customEmojiPro/${targetUid}`),
                nextAllowed
              );
              const entry = _cachedUserEntries.find((x) => x.uid === targetUid);
              if (entry) entry.customEmojiPro = nextAllowed;
              if (badge) {
                badge.textContent = nextAllowed ? "Unlocked" : "Locked";
                badge.classList.toggle("allowed", nextAllowed);
                badge.classList.toggle("limited", !nextAllowed);
              }
              showToast(nextAllowed ? `Custom Emoji PRO unlocked for ${targetName}` : `Custom Emoji PRO revoked for ${targetName}`);
            } catch {
              proInput.checked = !nextAllowed;
              showToast("Permission denied — update Firebase Rules with mediaPermissions first.");
            } finally {
              proInput.disabled = false;
            }
            return;
          }

          const verInput = ev.target && ev.target.closest ? ev.target.closest(".admin-verified-toggle-input") : null;
          if (verInput) {
            const targetUid = verInput.dataset.uid;
            const targetName = verInput.dataset.name || "User";
            const nextVal = Boolean(verInput.checked);
            verInput.disabled = true;
            try {
              const { rtdb, ref, set } = state.firebase;
              await set(ref(rtdb, `mediaPermissions/_badges/${targetUid}/verified`), nextVal);
              const entry = _cachedUserEntries.find((x) => x.uid === targetUid);
              if (entry) entry.isVerified = nextVal;
              const row = verInput.closest(".admin-user-perm-row");
              const pill = row ? row.querySelector(".admin-perm-badge") : null;
              if (pill) {
                pill.textContent = nextVal ? "Verified ✓" : "Off";
                pill.className = "admin-perm-badge " + (nextVal ? "allowed" : "limited");
              }
              const heroNameEl = detailViewEl.querySelector(".admin-detail-name");
              if (heroNameEl) {
                const existingTick = heroNameEl.querySelector(".admin-mini-verified");
                if (nextVal && !existingTick) {
                  const tick = document.createElement("span");
                  tick.className = "admin-mini-verified";
                  tick.title = "Verified";
                  tick.textContent = "✓";
                  heroNameEl.appendChild(tick);
                } else if (!nextVal && existingTick) {
                  existingTick.remove();
                }
              }
              renderActiveUsersList();
              showToast(`${targetName}: Blue Tick ${nextVal ? "ON ✓" : "OFF"}`);
            } catch (err) {
              verInput.checked = !nextVal;
              showToast("Could not update Blue Tick: " + (err && err.message ? err.message : "Permission denied"));
            } finally {
              verInput.disabled = false;
            }
            return;
          }

          const input = ev.target && ev.target.closest ? ev.target.closest(".admin-media-toggle-input") : null;
          if (!input) return;
          const targetUid = input.dataset.uid;
          const targetName = input.dataset.name || "User";
          const nextAllowed = Boolean(input.checked);
          const row = input.closest(".admin-user-perm-row");
          const badge = row ? row.querySelector(".admin-perm-badge") : null;
          input.disabled = true;
          try {
            await state.firebase.set(
              state.firebase.ref(state.firebase.rtdb, `mediaPermissions/${targetUid}`),
              nextAllowed
            );
            const entry = _cachedUserEntries.find((x) => x.uid === targetUid);
            if (entry) entry.mediaAllowed = nextAllowed;
            if (badge) {
              badge.textContent = nextAllowed ? "Allowed" : "Limited";
              badge.classList.toggle("allowed", nextAllowed);
              badge.classList.toggle("limited", !nextAllowed);
            }
            showToast(nextAllowed ? `Media sending enabled for ${targetName}` : `${targetName} set to Limited User`);
          } catch {
            input.checked = !nextAllowed;
            showToast("Permission denied — update Firebase Rules with mediaPermissions first.");
          } finally {
            input.disabled = false;
          }
        });
      }

      async function loadFirebaseStats(cldPerUserActive = {}) {
        const usedEl = document.getElementById("admin-fb-used");
        const freeEl = document.getElementById("admin-fb-free");
        const barEl = document.getElementById("admin-fb-bar");
        const fbTextBwEl = document.getElementById("admin-fb-text-bw");
        const fbTotalBwEl = document.getElementById("admin-fb-total-bw");
        const stkBwEl = document.getElementById("admin-stk-bw");
        const stkCountEl = document.getElementById("admin-stk-count");
        const stkBarEl = document.getElementById("admin-stk-bar");
        const stkShareEl = document.getElementById("admin-stk-share");
        const usersEl = document.getElementById("admin-fb-users");
        const onlineEl = document.getElementById("admin-fb-online");
        const rulesHintEl = document.getElementById("admin-fb-rules-hint");

        if (state.mode !== "firebase" || !state.firebase || !state.user) {
          if (usedEl) usedEl.textContent = "Sign in required";
          return;
        }

        await syncMyUsageStatsToFirebase();

        const { rtdb, ref, get } = state.firebase;
        const uid = state.user.uid;
        const rootNodes = [
          { path: "users", label: "/users (all profiles)" },
          { path: "usernames", label: "/usernames (all handles)" },
          { path: "presence", label: "/presence (all status)" },
          { path: "backups", fallback: `backups/${uid}`, label: "/backups (all users)" },
          { path: "pushSubs", fallback: `pushSubs/${uid}`, label: "/pushSubs (all users)" },
          { path: "inbox", fallback: `inbox/${uid}`, label: "/inbox (all pending)" }
        ];

        let totalBytes = 0;
        let usersMap = {};
        let presenceMap = {};
        let backupsMap = {};
        let inboxMap = {};
        let pushSubsMap = {};
        let mediaPermsMap = {};
        let anyProtected = false;

        for (const t of rootNodes) {
          try {
            const snap = await get(ref(rtdb, t.path));
            const val = snap.exists() ? snap.val() : null;
            const json = val ? JSON.stringify(val) : "";
            const bytes = json ? new Blob([json]).size : 0;
            totalBytes += bytes;

            if (t.path === "users" && val && typeof val === "object") {
              usersMap = val;
            } else if (t.path === "presence" && val && typeof val === "object") {
              presenceMap = val;
            } else if (t.path === "backups" && val && typeof val === "object") {
              backupsMap = val;
            } else if (t.path === "inbox" && val && typeof val === "object") {
              inboxMap = val;
            } else if (t.path === "pushSubs" && val && typeof val === "object") {
              pushSubsMap = val;
            }
          } catch {
            anyProtected = true;
            if (t.fallback) {
              try {
                const snap = await get(ref(rtdb, t.fallback));
                const val = snap.exists() ? snap.val() : null;
                const json = val ? JSON.stringify(val) : "";
                totalBytes += json ? new Blob([json]).size : 0;
              } catch {}
            }
          }
        }

        try {
          const mpSnap = await get(ref(rtdb, "mediaPermissions"));
          if (mpSnap.exists() && typeof mpSnap.val() === "object" && mpSnap.val()) {
            mediaPermsMap = mpSnap.val();
          }
        } catch {}

        _anyProtectedFlag = anyProtected;
        if (rulesHintEl) rulesHintEl.classList.toggle("hidden", !anyProtected);

        const now = Date.now();
        const curMonth = getCurrentMonthKey();
        const byteSizeOf = (obj) => (obj ? new Blob([JSON.stringify(obj)]).size : 0);

        let totalStickerBw = 0;
        let totalStickerCount = 0;
        let totalFbTextBw = 0;
        let totalVcBytes = 0;
        let totalVcLoads = 0;
        let onlineActiveCount = 0;

        const userEntries = [];
        for (const [uKey, uObj] of Object.entries(usersMap)) {
          if (isDeletedUserRecord(uObj)) continue; // Auto-exclude deleted accounts!

          const u = uObj || {};
          const usage = u.usage || {};
          const pres = presenceMap[uKey] || {};
          const lastActiveAt = Number(pres.lastSeen || usage.updatedAt || u.updatedAt || 0);
          const isOnline = Boolean(pres.online === true || (pres.lastSeen && now - pres.lastSeen < 120000));
          if (isOnline) onlineActiveCount += 1;

          const exactFbOccupied =
            byteSizeOf(u) +
            byteSizeOf(backupsMap[uKey]) +
            byteSizeOf(inboxMap[uKey]) +
            byteSizeOf(pushSubsMap[uKey]) +
            (backupsMap[uKey] ? 0 : Number(usage.firebaseBackupBytes || 0));

          const fbTextBwBytes = Number(usage.fbTextBwBytes || 0);
          const fbTextCount = Number(usage.fbTextCount || 0);
          const stickerBwBytes = Number(usage.stickerBwBytes || 0);
          const stickerCount = Number(usage.stickerCount || 0);
          const fbTotalBw = exactFbOccupied + fbTextBwBytes + stickerBwBytes;

          const liveCld = cldPerUserActive && cldPerUserActive[uKey] ? cldPerUserActive[uKey] : { bytes: 0, count: 0 };
          const cldUpBytes = Number(usage.cloudinaryUploadedBytes || 0);
          const cldUpCount = Number(usage.cloudinaryUploadedCount || 0);
          const cldBwBytes = Number(usage.cloudinaryBandwidthBytes || 0);
          const cldImageTotalBw = cldBwBytes + cldUpBytes;

          const vcBytes = usage.vercelBwMonth === curMonth ? (Number(usage.vercelBwBytes) || 0) : 0;
          const vcLoads = usage.vercelBwMonth === curMonth ? (Number(usage.vercelBwLoads) || 0) : 0;

          totalStickerBw += stickerBwBytes;
          totalStickerCount += stickerCount;
          totalFbTextBw += fbTextBwBytes;
          totalVcBytes += vcBytes;
          totalVcLoads += vcLoads;

          const drivePhotos = Number(usage.driveBackedPhotosCount || 0);
          const localPhotos = Number(usage.localPhotosCount || 0);
          const driveConnected = Boolean(usage.driveConnected);
          const isOwnerAcct = uKey === "mOC5GIwP3yTRXiULY0en3OKc1in1";
          const mediaAllowed = Object.prototype.hasOwnProperty.call(mediaPermsMap, uKey)
            ? mediaPermsMap[uKey] === true
            : isOwnerAcct;
          const stickersRoot = (mediaPermsMap && typeof mediaPermsMap._stickers === "object" && mediaPermsMap._stickers) ? mediaPermsMap._stickers : {};
          const stickerAllowed = Object.prototype.hasOwnProperty.call(stickersRoot, uKey)
            ? stickersRoot[uKey] === true
            : false;
          const proRoot = (mediaPermsMap && typeof mediaPermsMap._customEmojiPro === "object" && mediaPermsMap._customEmojiPro) ? mediaPermsMap._customEmojiPro : {};
          const customEmojiPro = Object.prototype.hasOwnProperty.call(proRoot, uKey)
            ? proRoot[uKey] === true
            : isOwnerAcct;
          const badgesRoot = (mediaPermsMap && typeof mediaPermsMap._badges === "object" && mediaPermsMap._badges) ? mediaPermsMap._badges : {};
          const uBadgeObj = (badgesRoot && typeof badgesRoot[uKey] === "object" && badgesRoot[uKey]) ? badgesRoot[uKey] : {};
          const isVerified = Boolean(uBadgeObj.verified);
          const roleBadge = typeof uBadgeObj.badge === "string" ? uBadgeObj.badge : "none";

          userEntries.push({
            uid: uKey,
            displayName: u.displayName || u.username || "Unknown",
            username: u.username || "",
            photoURL: u.photoURL || "",
            isOnline,
            lastActiveAt,
            fbOccupied: exactFbOccupied,
            fbTextBwBytes,
            fbTextCount,
            stickerBwBytes,
            stickerCount,
            fbTotalBw,
            cldActiveBytes: Number(liveCld.bytes || 0),
            cldActiveCount: Number(liveCld.count || 0),
            cldUpBytes,
            cldUpCount,
            cldBwBytes,
            cldImageTotalBw,
            vcBytes,
            vcLoads,
            drivePhotos,
            localPhotos,
            driveConnected,
            mediaAllowed,
            stickerAllowed,
            customEmojiPro,
            isVerified,
            roleBadge,
            sortScore: fbTotalBw + cldImageTotalBw + vcBytes
          });
        }

        userEntries.sort((a, b) => {
          if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
          return b.sortScore - a.sortScore;
        });

        _cachedUserEntries = userEntries;

        // Firebase RTDB & Text Bandwidth summary
        const freeBytes = Math.max(0, FB_SPARK_LIMIT_BYTES - totalBytes);
        const pct = (totalBytes / FB_SPARK_LIMIT_BYTES) * 100;
        const totalFbCombinedBw = totalBytes + totalFbTextBw + totalStickerBw;
        if (usedEl) usedEl.textContent = fmtBytes(totalBytes);
        if (freeEl) freeEl.textContent = `${fmtBytes(freeBytes)} (${(100 - pct).toFixed(1)}%)`;
        setBar(barEl, Math.max(pct, totalBytes > 0 ? 1 : 0));
        if (fbTextBwEl) fbTextBwEl.textContent = fmtBytes(totalFbTextBw);
        if (fbTotalBwEl) fbTotalBwEl.textContent = fmtBytes(totalFbCombinedBw);

        // Stickers Bandwidth summary
        const FB_SPARK_MONTHLY_DL = 10 * 1024 * 1024 * 1024; // 10 GB/mo Spark download cap
        const stkPct = Math.min(100, (totalStickerBw / FB_SPARK_MONTHLY_DL) * 100);
        const stkSharePct = totalFbCombinedBw > 0 ? ((totalStickerBw / totalFbCombinedBw) * 100).toFixed(1) : "0.0";
        if (stkBwEl) stkBwEl.textContent = fmtBytes(totalStickerBw);
        if (stkCountEl) stkCountEl.textContent = `${totalStickerCount}`;
        if (stkShareEl) stkShareEl.textContent = `${stkSharePct}%`;
        setBar(stkBarEl, Math.max(stkPct, totalStickerBw > 0 ? 2 : 0));

        // Active Users & Online counts (deleted accounts excluded)
        if (usersEl) usersEl.textContent = String(userEntries.length);
        if (onlineEl) onlineEl.textContent = String(onlineActiveCount);

        // Aggregate tracked Vercel monthly bandwidth across active users
        const vcUsedEl = document.getElementById("admin-vc-used");
        const vcFreeEl = document.getElementById("admin-vc-free");
        const vcBarEl = document.getElementById("admin-vc-bar");
        const vcLoadsEl = document.getElementById("admin-vc-loads");
        const VERCEL_FREE_LIMIT = 100 * 1024 * 1024 * 1024; // 100 GB/month
        const vcPct = Math.min(100, (totalVcBytes / VERCEL_FREE_LIMIT) * 100);
        const vcLeftBytes = Math.max(0, VERCEL_FREE_LIMIT - totalVcBytes);
        if (vcUsedEl) vcUsedEl.textContent = `${fmtBytes(totalVcBytes)} / 100 GB`;
        if (vcFreeEl) vcFreeEl.textContent = `${fmtBytes(vcLeftBytes)} (${(100 - vcPct).toFixed(2)}%)`;
        if (vcLoadsEl) vcLoadsEl.textContent = `${totalVcLoads} loads`;
        setBar(vcBarEl, Math.max(vcPct, totalVcBytes > 0 ? 1 : 0));

        renderActiveUsersList();

        // If a user detail view is open, refresh it cleanly (or go back if account was deleted)
        if (_selectedUserUid) {
          const updatedUser = _cachedUserEntries.find((x) => x.uid === _selectedUserUid);
          if (updatedUser) {
            renderUserDetailPanel(updatedUser);
          } else {
            showAdminMainView();
          }
        }
      }

      async function loadLocalMediaStats() {
        const driveEl = document.getElementById("admin-loc-drive");
        const cleanedEl = document.getElementById("admin-loc-cleaned");

        try {
          if (db && db.mediaBlobs) {
            const all = await db.mediaBlobs.toArray();
            const backed = all.filter((x) => x && x.driveFileId).length;
            const cleaned = all.filter((x) => x && x.cloudinaryDeleted).length;
            if (driveEl) driveEl.textContent = `${backed} / ${all.length}`;
            if (cleanedEl) cleanedEl.textContent = String(cleaned);
          }
        } catch {}

      }

      async function loadAdminStats(passcodeToUse) {
        const code = (passcodeToUse || sessionPasscode || "").trim();
        if (!code) {
          showLockScreen();
          return false;
        }
        if (btnRefresh) {
          btnRefresh.disabled = true;
          btnRefresh.textContent = "Loading…";
        }
        try {
          const resp = await fetch("/api/admin-stats", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-admin-passcode": code
            },
            body: JSON.stringify({ passcode: code })
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            if (resp.status === 401) {
              sessionPasscode = "";
              try {
                localStorage.removeItem(STORAGE_KEY);
                sessionStorage.removeItem(STORAGE_KEY);
              } catch {}
              syncAdminShortcut();
            }
            showLockScreen(data.error || `Error ${resp.status}`);
            return false;
          }

          showDashScreen();
          if (lastCheckedEl) {
            lastCheckedEl.textContent = "Updated " + new Date().toLocaleTimeString();
          }

          const cld = data.cloudinary || {};
          const cldErrEl = document.getElementById("admin-cld-error");
          const cldPlanEl = document.getElementById("admin-cld-plan");
          if (!cld.ok) {
            if (cldPlanEl) cldPlanEl.textContent = "Error";
            if (cldErrEl) {
              cldErrEl.textContent = cld.error || "Could not load Cloudinary stats.";
              cldErrEl.classList.remove("hidden");
            }
          } else {
            if (cldErrEl) cldErrEl.classList.add("hidden");
            if (cldPlanEl) cldPlanEl.textContent = `${cld.plan || "Free"} · ${cld.cloudName || ""}`;
            const c = cld.credits || {};
            const usedPct = Number(c.usedPercent || 0);
            const freeCredEl = document.getElementById("admin-cld-free-credits");
            const barEl = document.getElementById("admin-cld-bar");
            if (freeCredEl) freeCredEl.textContent = `${(100 - usedPct).toFixed(1)}%`;
            setBar(barEl, usedPct);

            const stEl = document.getElementById("admin-cld-storage");
            const bwEl = document.getElementById("admin-cld-bandwidth");
            const resEl = document.getElementById("admin-cld-resources");
            if (stEl) {
              const nirBytes = Number(cld.storage?.niribiliBytes ?? cld.storage?.liveBytes ?? 0);
              stEl.textContent = fmtBytes(nirBytes);
            }
            if (bwEl) bwEl.textContent = fmtBytes(cld.bandwidth?.usageBytes || 0);
            if (resEl) {
              resEl.textContent = `${cld.chatImagesCount || 0} chat · ${cld.avatarImagesCount || 0} avatar`;
            }
          }

          await Promise.all([loadFirebaseStats(cld.perUserActive || {}), loadLocalMediaStats()]);
          return true;
        } catch (err) {
          showLockScreen("Network error connecting to /api/admin-stats.");
          return false;
        } finally {
          if (btnRefresh) {
            btnRefresh.disabled = false;
            btnRefresh.textContent = "Refresh";
          }
        }
      }

      function openAdminModal() {
        if (!modal) return;
        showAdminMainView();
        modal.classList.remove("hidden");
        if (sessionPasscode) {
          showDashScreen();
          loadAdminStats(sessionPasscode);
        } else {
          showLockScreen();
          if (passInput) {
            passInput.value = "";
            setTimeout(() => passInput.focus(), 60);
          }
        }
      }

      function closeAdminModal() {
        if (_selectedUserUid) {
          showAdminMainView();
          return;
        }
        if (modal) modal.classList.add("hidden");
      }

      // Secret 5-tap trigger on "Settings" title (invisible to normal users)
      let tapCount = 0;
      let tapTimer = null;
      if (settingsTitle) {
        settingsTitle.addEventListener("click", () => {
          tapCount += 1;
          clearTimeout(tapTimer);
          tapTimer = setTimeout(() => { tapCount = 0; }, 2500);
          if (tapCount >= 5) {
            tapCount = 0;
            clearTimeout(tapTimer);
            openAdminModal();
          }
        });
      }

      if (btnShortcut) btnShortcut.addEventListener("click", openAdminModal);
      if (btnClose) btnClose.addEventListener("click", closeAdminModal);
      if (btnRefresh) btnRefresh.addEventListener("click", () => loadAdminStats(sessionPasscode));

      if (btnLock) {
        btnLock.addEventListener("click", () => {
          sessionPasscode = "";
          try {
            localStorage.removeItem(STORAGE_KEY);
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {}
          syncAdminShortcut();
          showLockScreen();
          showToast("Admin panel locked.");
        });
      }

      if (lockView) {
        lockView.addEventListener("submit", async (e) => {
          e.preventDefault();
          const code = (passInput && passInput.value || "").trim();
          if (!code) return;
          if (btnUnlock) {
            btnUnlock.disabled = true;
            btnUnlock.textContent = "Verifying…";
          }
          const ok = await loadAdminStats(code);
          if (btnUnlock) {
            btnUnlock.disabled = false;
            btnUnlock.textContent = "Unlock Admin Panel";
          }
          if (ok) {
            sessionPasscode = code;
            try {
              if (chkRemember && chkRemember.checked) {
                localStorage.setItem(STORAGE_KEY, code);
              } else {
                sessionStorage.setItem(STORAGE_KEY, code);
              }
            } catch {}
            syncAdminShortcut();
          }
        });
      }

      if (btnCleanupNow) {
        btnCleanupNow.addEventListener("click", async () => {
          btnCleanupNow.disabled = true;
          btnCleanupNow.textContent = "Running cleanup…";
          try {
            if (typeof window.runCloudinary6hMaintenance === "function") {
              await window.runCloudinary6hMaintenance(true);
            }
            await loadAdminStats(sessionPasscode);
            showToast("Cleanup & Drive backup check finished.");
          } finally {
            btnCleanupNow.disabled = false;
            btnCleanupNow.textContent = "Run Drive Backup & 6h Cleanup Now";
          }
        });
      }
}
