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
      function getLocalUsageCounters() {
        try {
          const parsed = JSON.parse(localStorage.getItem(USAGE_LOCAL_KEY) || "{}");
          return {
            uploadedBytes: Number(parsed.uploadedBytes || 0),
            uploadedCount: Number(parsed.uploadedCount || 0),
            bandwidthBytes: Number(parsed.bandwidthBytes || 0)
          };
        } catch {
          return { uploadedBytes: 0, uploadedCount: 0, bandwidthBytes: 0 };
        }
      }

      window.recordUserCloudinaryUsage = function recordUserCloudinaryUsage({ uploadedBytes = 0, uploadedCount = 0, bandwidthBytes = 0 } = {}) {
        try {
          const cur = getLocalUsageCounters();
          cur.uploadedBytes += Number(uploadedBytes || 0);
          cur.uploadedCount += Number(uploadedCount || 0);
          cur.bandwidthBytes += Number(bandwidthBytes || 0);
          localStorage.setItem(USAGE_LOCAL_KEY, JSON.stringify(cur));
        } catch {}
        syncMyUsageStatsToFirebase().catch(() => {});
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

          await update(ref(rtdb, `users/${uid}/usage`), {
            cloudinaryUploadedBytes: counters.uploadedBytes,
            vercelBwMonth: recordCurrentSessionVercelBw().month,
            vercelBwBytes: recordCurrentSessionVercelBw().bytes,
            vercelBwLoads: recordCurrentSessionVercelBw().loads,
            cloudinaryUploadedCount: counters.uploadedCount,
            cloudinaryBandwidthBytes: counters.bandwidthBytes,
            cloudinaryCleanedCount: cleanedPhotos,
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

      async function loadFirebaseStats(cldPerUserActive = {}) {
        const usedEl = document.getElementById("admin-fb-used");
        const freeEl = document.getElementById("admin-fb-free");
        const barEl = document.getElementById("admin-fb-bar");
        const usersEl = document.getElementById("admin-fb-users");
        const onlineEl = document.getElementById("admin-fb-online");
        const usersListEl = document.getElementById("admin-users-list");
        const usersCountPill = document.getElementById("admin-users-count-pill");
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
        let usersCount = 0;
        let onlineCount = 0;
        let usersMap = {};
        let presenceMap = {};
        let backupsMap = {};
        let inboxMap = {};
        let pushSubsMap = {};
        let mediaPermsMap = {};
        let anyProtected = false;
        const rows = [];

        for (const t of rootNodes) {
          try {
            const snap = await get(ref(rtdb, t.path));
            const val = snap.exists() ? snap.val() : null;
            const json = val ? JSON.stringify(val) : "";
            const bytes = json ? new Blob([json]).size : 0;
            const count = val && typeof val === "object" ? Object.keys(val).length : 0;
            totalBytes += bytes;

            if (t.path === "users" && val && typeof val === "object") {
              usersMap = val;
              usersCount = count;
            } else if (t.path === "presence" && val && typeof val === "object") {
              presenceMap = val;
              const now = Date.now();
              onlineCount = Object.values(val).filter((p) => p && (p.online === true || (p.lastSeen && now - p.lastSeen < 120000))).length;
            } else if (t.path === "backups" && val && typeof val === "object") {
              backupsMap = val;
            } else if (t.path === "inbox" && val && typeof val === "object") {
              inboxMap = val;
            } else if (t.path === "pushSubs" && val && typeof val === "object") {
              pushSubsMap = val;
            }
            rows.push({ label: t.label, detail: `${count} items · ${fmtBytes(bytes)}` });
          } catch {
            anyProtected = true;
            if (t.fallback) {
              try {
                const snap = await get(ref(rtdb, t.fallback));
                const val = snap.exists() ? snap.val() : null;
                const json = val ? JSON.stringify(val) : "";
                const bytes = json ? new Blob([json]).size : 0;
                const count = val && typeof val === "object" ? Object.keys(val).length : 0;
                totalBytes += bytes;
                rows.push({ label: `/${t.path} (your node)`, detail: `${count} items · ${fmtBytes(bytes)}` });
              } catch {
                rows.push({ label: t.label, detail: "Protected by rules" });
              }
            } else {
              rows.push({ label: t.label, detail: "Protected by rules" });
            }
          }
        }

        try {
          const mpSnap = await get(ref(rtdb, "mediaPermissions"));
          if (mpSnap.exists() && typeof mpSnap.val() === "object" && mpSnap.val()) {
            mediaPermsMap = mpSnap.val();
          }
        } catch {}

        if (rulesHintEl) rulesHintEl.classList.toggle("hidden", !anyProtected);

        const now = Date.now();
        const byteSizeOf = (obj) => (obj ? new Blob([JSON.stringify(obj)]).size : 0);
        const userEntries = Object.entries(usersMap).map(([uKey, uObj]) => {
          const u = uObj || {};
          const usage = u.usage || {};
          const pres = presenceMap[uKey] || {};
          const isOnline = Boolean(pres.online === true || (pres.lastSeen && now - pres.lastSeen < 120000));

          const exactFbOccupied =
            byteSizeOf(u) +
            byteSizeOf(backupsMap[uKey]) +
            byteSizeOf(inboxMap[uKey]) +
            byteSizeOf(pushSubsMap[uKey]) +
            (backupsMap[uKey] ? 0 : Number(usage.firebaseBackupBytes || 0));

          const liveCld = cldPerUserActive && cldPerUserActive[uKey] ? cldPerUserActive[uKey] : { bytes: 0, count: 0 };
          const cldUpBytes = Number(usage.cloudinaryUploadedBytes || 0);
          const cldUpCount = Number(usage.cloudinaryUploadedCount || 0);
          const cldBwBytes = Number(usage.cloudinaryBandwidthBytes || 0);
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
          const badgesRoot = (mediaPermsMap && typeof mediaPermsMap._badges === "object" && mediaPermsMap._badges) ? mediaPermsMap._badges : {};
          const uBadgeObj = (badgesRoot && typeof badgesRoot[uKey] === "object" && badgesRoot[uKey]) ? badgesRoot[uKey] : {};
          const isVerified = Boolean(uBadgeObj.verified);
          const roleBadge = typeof uBadgeObj.badge === "string" ? uBadgeObj.badge : "none";

          return {
            uid: uKey,
            displayName: u.displayName || u.username || "Unknown",
            username: u.username || "",
            isOnline,
            fbOccupied: exactFbOccupied,
            cldActiveBytes: Number(liveCld.bytes || 0),
            cldActiveCount: Number(liveCld.count || 0),
            cldUpBytes,
            cldUpCount,
            cldBwBytes,
            drivePhotos,
            localPhotos,
            driveConnected,
            mediaAllowed,
            stickerAllowed,
            isVerified,
            roleBadge,
            sortScore: exactFbOccupied + Number(liveCld.bytes || 0) + cldUpBytes + cldBwBytes
          };
        });

        userEntries.sort((a, b) => b.sortScore - a.sortScore);

        const freeBytes = Math.max(0, FB_SPARK_LIMIT_BYTES - totalBytes);
        const pct = (totalBytes / FB_SPARK_LIMIT_BYTES) * 100;
        if (usedEl) usedEl.textContent = fmtBytes(totalBytes);
        if (freeEl) freeEl.textContent = `${fmtBytes(freeBytes)} (${(100 - pct).toFixed(1)}%)`;
        setBar(barEl, Math.max(pct, totalBytes > 0 ? 1 : 0));
        if (usersEl) usersEl.textContent = String(usersCount);
        if (onlineEl) onlineEl.textContent = String(onlineCount);

        // Aggregate tracked Vercel monthly bandwidth across all users
        const vcUsedEl = document.getElementById("admin-vc-used");
        const vcFreeEl = document.getElementById("admin-vc-free");
        const vcBarEl = document.getElementById("admin-vc-bar");
        const vcLoadsEl = document.getElementById("admin-vc-loads");
        const curMonth = getCurrentMonthKey();
        let totalVcBytes = 0;
        let totalVcLoads = 0;
        for (const u of Object.values(usersMap)) {
          const st = u && u.usage ? u.usage : null;
          if (st && st.vercelBwMonth === curMonth) {
            totalVcBytes += Number(st.vercelBwBytes) || 0;
            totalVcLoads += Number(st.vercelBwLoads) || 0;
          }
        }
        const VERCEL_FREE_LIMIT = 100 * 1024 * 1024 * 1024; // 100 GB/month
        const vcPct = Math.min(100, (totalVcBytes / VERCEL_FREE_LIMIT) * 100);
        if (vcUsedEl) vcUsedEl.textContent = `${fmtBytes(totalVcBytes)} / 100 GB`;
        if (vcFreeEl) vcFreeEl.textContent = `${(100 - vcPct).toFixed(2)}%`;
        if (vcLoadsEl) vcLoadsEl.textContent = `${totalVcLoads} loads`;
        setBar(vcBarEl, vcPct);

        if (usersCountPill) usersCountPill.textContent = `${userEntries.length} users`;
        if (usersListEl) {
          if (userEntries.length === 0) {
            usersListEl.innerHTML = anyProtected
              ? `<div style="font-size:12.5px;color:var(--text-muted,#9aa0a6);">Tap <strong>Copy Owner Firebase Rules</strong> above and paste in Firebase Console to see every user's exact storage &amp; bandwidth.</div>`
              : `<div style="font-size:12.5px;color:var(--text-muted,#9aa0a6);">No registered users found.</div>`;
          } else {
            usersListEl.innerHTML = userEntries.map((u) => `
              <div class="admin-user-item">
                <div class="admin-user-top">
                  <div class="admin-user-ident">
                    <span class="admin-user-dot ${u.isOnline ? "online" : ""}"></span>
                    <div style="min-width:0;">
                      <div class="admin-user-name">${escapeAdminHtml(u.displayName)}</div>
                      <div class="admin-user-handle">@${escapeAdminHtml(u.username || "user")} · ${u.drivePhotos}/${u.localPhotos} Drive photos</div>
                    </div>
                  </div>
                  <span class="admin-user-drive-pill ${u.driveConnected ? "connected" : ""}">${u.driveConnected ? "Drive ✓" : "Local only"}</span>
                </div>
                <div class="admin-user-metrics">
                  <div class="admin-user-metric">
                    <span>Firebase Occupied</span>
                    <strong>${fmtBytes(u.fbOccupied)}</strong>
                  </div>
                  <div class="admin-user-metric">
                    <span>Cloudinary Now</span>
                    <strong>${fmtBytes(u.cldActiveBytes)} (${u.cldActiveCount})</strong>
                  </div>
                  <div class="admin-user-metric">
                    <span>Total Uploaded</span>
                    <strong>${fmtBytes(u.cldUpBytes)} (${u.cldUpCount})</strong>
                  </div>
                  <div class="admin-user-metric">
                    <span>Bandwidth Used</span>
                    <strong>${fmtBytes(u.cldBwBytes)}</strong>
                  </div>
                </div>
                <div class="admin-user-perm-row">
                  <div class="admin-user-perm-label">
                    <span>Media Sending</span>
                    <span class="admin-perm-badge ${u.mediaAllowed ? "allowed" : "limited"}">${u.mediaAllowed ? "Allowed" : "Limited User"}</span>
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
                    <span>Blue Tick (Verified)</span>
                    <span class="admin-perm-badge ${u.isVerified ? "allowed" : "limited"}">${u.isVerified ? "Verified ✓" : "Off"}</span>
                  </div>
                  <label class="admin-switch" aria-label="Toggle verified blue tick for ${escapeAdminHtml(u.displayName)}">
                    <input type="checkbox" class="admin-verified-toggle-input" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" ${u.isVerified ? "checked" : ""} />
                    <span class="admin-switch-slider"></span>
                  </label>
                </div>
                <div class="admin-user-perm-row">
                  <div class="admin-user-perm-label">
                    <span>Special Badge</span>
                    <span class="admin-perm-badge ${u.roleBadge && u.roleBadge !== "none" ? "allowed" : "limited"}">${u.roleBadge === "founder" ? "Founder" : (u.roleBadge === "queen" ? "Queen" : (u.roleBadge === "founders_queen" ? "Founder's Queen" : (u.roleBadge === "premium" ? "Premium" : (u.roleBadge === "og" ? "OG" : "None"))))}</span>
                  </div>
                  <select class="admin-badge-select" data-uid="${escapeAdminHtml(u.uid)}" data-name="${escapeAdminHtml(u.displayName)}" aria-label="Choose badge for ${escapeAdminHtml(u.displayName)}">
                    <option value="none" ${!u.roleBadge || u.roleBadge === "none" ? "selected" : ""}>None</option>
                    <option value="founder" ${u.roleBadge === "founder" ? "selected" : ""}>Founder</option>
                    <option value="queen" ${u.roleBadge === "queen" ? "selected" : ""}>Queen</option>
                    <option value="founders_queen" ${u.roleBadge === "founders_queen" ? "selected" : ""}>Founder's Queen</option>
                    <option value="premium" ${u.roleBadge === "premium" ? "selected" : ""}>Premium</option>
                    <option value="og" ${u.roleBadge === "og" ? "selected" : ""}>OG</option>
                  </select>
                </div>
              </div>
            `).join("");

            if (!usersListEl.dataset.mediaToggleBound) {
              usersListEl.dataset.mediaToggleBound = "1";
              usersListEl.addEventListener("change", async (ev) => {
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
                    if (!state.firebase || !state.firebase.rtdb || !state.firebase.set) {
                      throw new Error("Firebase not ready");
                    }
                    await state.firebase.set(
                      state.firebase.ref(state.firebase.rtdb, `mediaPermissions/_stickers/${targetUid}`),
                      nextAllowed
                    );
                    if (badge) {
                      badge.textContent = nextAllowed ? "Allowed" : "Off";
                      badge.classList.toggle("allowed", nextAllowed);
                      badge.classList.toggle("limited", !nextAllowed);
                    }
                    showToast(nextAllowed ? `Sticker sending enabled for ${targetName}` : `Sticker sending disabled for ${targetName}`);
                  } catch (err) {
                    stkInput.checked = !nextAllowed;
                    showToast("Permission denied — update Firebase Rules with mediaPermissions first.");
                  } finally {
                    stkInput.disabled = false;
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
                    const row = verInput.closest(".admin-user-perm-row");
                    const pill = row ? row.querySelector(".admin-perm-badge") : null;
                    if (pill) {
                      pill.textContent = nextVal ? "Verified ✓" : "Off";
                      pill.className = "admin-perm-badge " + (nextVal ? "allowed" : "limited");
                    }
                    showToast(`${targetName}: Blue Tick ${nextVal ? "ON ✓" : "OFF"}`);
                  } catch (err) {
                    verInput.checked = !nextVal;
                    showToast("Could not update Blue Tick: " + (err && err.message ? err.message : "Permission denied"));
                  } finally {
                    verInput.disabled = false;
                  }
                  return;
                }

                const badgeSel = ev.target && ev.target.closest ? ev.target.closest(".admin-badge-select") : null;
                if (badgeSel) {
                  const targetUid = badgeSel.dataset.uid;
                  const targetName = badgeSel.dataset.name || "User";
                  const nextBadge = badgeSel.value || "none";
                  badgeSel.disabled = true;
                  try {
                    const { rtdb, ref, set } = state.firebase;
                    await set(ref(rtdb, `mediaPermissions/_badges/${targetUid}/badge`), nextBadge);
                    const row = badgeSel.closest(".admin-user-perm-row");
                    const pill = row ? row.querySelector(".admin-perm-badge") : null;
                    const badgeLabelMap = { founder: "Founder", queen: "Queen", founders_queen: "Founder's Queen", premium: "Premium", og: "OG", none: "None" };
                    const niceLabel = badgeLabelMap[nextBadge] || "None";
                    if (pill) {
                      pill.textContent = niceLabel;
                      pill.className = "admin-perm-badge " + (nextBadge !== "none" ? "allowed" : "limited");
                    }
                    showToast(`${targetName}: Badge set to ${niceLabel}`);
                  } catch (err) {
                    showToast("Could not update badge: " + (err && err.message ? err.message : "Permission denied"));
                  } finally {
                    badgeSel.disabled = false;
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
                  if (!state.firebase || !state.firebase.rtdb || !state.firebase.set) {
                    throw new Error("Firebase not ready");
                  }
                  await state.firebase.set(
                    state.firebase.ref(state.firebase.rtdb, `mediaPermissions/${targetUid}`),
                    nextAllowed
                  );
                  if (badge) {
                    badge.textContent = nextAllowed ? "Allowed" : "Limited User";
                    badge.classList.toggle("allowed", nextAllowed);
                    badge.classList.toggle("limited", !nextAllowed);
                  }
                  showToast(nextAllowed ? `Media sending enabled for ${targetName}` : `${targetName} set to Limited User`);
                } catch (err) {
                  input.checked = !nextAllowed;
                  showToast("Permission denied — update Firebase Rules with mediaPermissions first.");
                } finally {
                  input.disabled = false;
                }
              });
            }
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
