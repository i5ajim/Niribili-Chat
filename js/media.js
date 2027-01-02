    /* =========================================================================
       CLOUDINARY HD MEDIA + INTERACTIVE AVATAR CROPPER + DRIVE BACKUP + 24H CLEANUP
       (Runs inside <script type="module"> so state, db, els, and helpers are in scope)
       ========================================================================= */
export function initNiribiliCloudinaryHDMedia(deps) {
  const {
    $,
    FIREBASE_CONFIG,
    SAVED_CHAT_UID,
    appendTextWithCustomEmojis,
    cancelReplyingToMessage,
    clearMyTyping,
    db,
    ensureDriveAccessToken,
    getContactDisplayName,
    getMonotonicChatTimestamp,
    getSavedDriveRefreshToken,
    ingestIncomingEnvelope,
    isContactAccepted,
    loadMessages,
    makeClientId,
    refreshContacts,
    renderRichMessageText,
    scheduleCloudAutoBackup,
    showToast,
    state,
    updateDbStats,
    updateProfilePhoto,
    upgradeMessageStatus
  } = deps;

      const CLOUDINARY_CLOUD_NAME = "aanncccm";
      const CLOUDINARY_UPLOAD_PRESET = "niribili_upload";
      const CLOUDINARY_CHAT_FOLDER = "niribili_chat";
      const CLOUDINARY_AVATAR_FOLDER = "niribili_avatars";
      const CLOUDINARY_DELIVERED_GRACE_MS = 6 * 60 * 60 * 1000; // 6h multi-device grace before cleanup once delivered/seen
      const CLOUDINARY_OFFLINE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (1 month) max retention for offline recipients
      const MAX_HD_PHOTO_BYTES = 25 * 1024 * 1024;

      function toUniversalHdUrl(url) {
        if (!url || typeof url !== "string") return "";
        if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) return url;
        const isHeic = /\.(heic|heif)(\?.*)?$/i.test(url);
        if (!isHeic) return url; // Zero transformations for JPG/PNG/WebP/GIF!
        let out = url;
        if (!out.includes("/image/upload/f_")) {
          out = out.replace("/image/upload/", "/image/upload/f_jpg,q_100/");
        }
        return out.replace(/\.(heic|heif)(\?.*)?$/i, ".jpg$2");
      }

      const MAX_MULTI_PHOTOS = 10;
      let pendingPhotos = []; // [{ file, previewUrl }]
      let photoQualityMode = "normal"; // "normal" | "hd"
      let activeLightboxUrl = "";
      let activeLightboxName = "niribili-photo.jpg";
      let activeLightboxMsgId = "";
      const mediaObjectUrlCache = new Map();
      const driveRestoreInFlight = new Set();

      const btnAttach = document.getElementById("btn-attach-photo");
      const fileInput = document.getElementById("chat-photo-input");
      const previewBar = document.getElementById("photo-preview-bar");
      const previewStrip = document.getElementById("photo-preview-strip");
      const previewMeta = document.getElementById("photo-preview-meta");
      const btnQualityNormal = document.getElementById("btn-quality-normal");
      const btnQualityHd = document.getElementById("btn-quality-hd");
      const btnCancelPhoto = document.getElementById("btn-cancel-photo");

      function compressNormalChatPhoto(file) {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onerror = () => resolve({ blob: file, name: file.name || "photo.jpg", compressed: false });
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => resolve({ blob: file, name: file.name || "photo.jpg", compressed: false });
            img.onload = () => {
              try {
                const MAX_SIDE = 1600;
                let w = img.naturalWidth || img.width;
                let h = img.naturalHeight || img.height;
                if (w > MAX_SIDE || h > MAX_SIDE) {
                  if (w >= h) {
                    h = Math.round((h * MAX_SIDE) / w);
                    w = MAX_SIDE;
                  } else {
                    w = Math.round((w * MAX_SIDE) / h);
                    h = MAX_SIDE;
                  }
                }
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = "high";
                ctx.drawImage(img, 0, 0, w, h);

                canvas.toBlob((blob) => {
                  if (blob && blob.size > 0 && blob.size < file.size) {
                    const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
                    const ext = blob.type === "image/webp" ? "webp" : "jpg";
                    resolve({ blob, name: `${baseName}.${ext}`, compressed: true });
                  } else {
                    canvas.toBlob((jBlob) => {
                      if (jBlob && jBlob.size > 0 && jBlob.size < file.size) {
                        const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
                        resolve({ blob: jBlob, name: `${baseName}.jpg`, compressed: true });
                      } else {
                        resolve({ blob: file, name: file.name || "photo.jpg", compressed: false });
                      }
                    }, "image/jpeg", 0.80);
                  }
                }, "image/webp", 0.80);
              } catch {
                resolve({ blob: file, name: file.name || "photo.jpg", compressed: false });
              }
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
      }

      const lightbox = document.getElementById("photo-lightbox");
      const lightboxImg = document.getElementById("photo-lightbox-img");
      const lightboxCaption = document.getElementById("photo-lightbox-caption");
      const btnLightboxClose = document.getElementById("btn-lightbox-close");
      const btnLightboxDownload = document.getElementById("btn-lightbox-download");

      function formatBytesSimple(bytes) {
        if (!bytes || bytes <= 0) return "";
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
      }

      function extFromMime(mime) {
        const m = String(mime || "").toLowerCase();
        if (m.includes("png")) return "png";
        if (m.includes("webp")) return "webp";
        if (m.includes("gif")) return "gif";
        if (m.includes("heic")) return "heic";
        return "jpg";
      }

      window.uploadToCloudinary = async function uploadToCloudinary(fileOrBlob, folder, filename) {
        const ownerUid = state.user && state.user.uid ? String(state.user.uid) : "";
        const doUpload = async (useFolder, useContext) => {
          const form = new FormData();
          form.append("file", fileOrBlob, filename || fileOrBlob.name || "image.jpg");
          form.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
          if (useFolder && folder) form.append("folder", folder);
          if (useContext && ownerUid) form.append("context", `uid=${ownerUid}`);

          const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
            method: "POST",
            body: form
          });
          const data = await resp.json().catch(() => ({}));
          return { resp, data };
        };

        let { resp, data } = await doUpload(Boolean(folder), Boolean(ownerUid));
        if (!resp.ok && resp.status === 400 && ownerUid) {
          ({ resp, data } = await doUpload(Boolean(folder), false));
        }
        if (!resp.ok && resp.status === 400 && folder) {
          ({ resp, data } = await doUpload(false, false));
        }
        if (!resp.ok || !data.secure_url) {
          throw new Error(data.error?.message || "Cloudinary upload failed.");
        }
        return {
          url: toUniversalHdUrl(data.secure_url),
          publicId: data.public_id || "",
          width: data.width || 0,
          height: data.height || 0,
          bytes: data.bytes || 0,
          format: data.format || ""
        };
      };

      async function saveLocalMediaBlob(record) {
        if (!db || !db.mediaBlobs) return;
        await db.mediaBlobs.put(record);
        if (record.blob && record.clientMsgId) {
          if (mediaObjectUrlCache.has(record.clientMsgId)) {
            try { URL.revokeObjectURL(mediaObjectUrlCache.get(record.clientMsgId)); } catch {}
          }
          mediaObjectUrlCache.set(record.clientMsgId, URL.createObjectURL(record.blob));
        }
      }
      window.saveLocalMediaBlob = saveLocalMediaBlob;
      window.revokeLocalMediaBlob = async function revokeLocalMediaBlob(clientMsgId) {
        if (!clientMsgId) return;
        if (mediaObjectUrlCache.has(clientMsgId)) {
          try { URL.revokeObjectURL(mediaObjectUrlCache.get(clientMsgId)); } catch {}
          mediaObjectUrlCache.delete(clientMsgId);
        }
        if (db && db.mediaBlobs) {
          await db.mediaBlobs.delete(clientMsgId).catch(() => {});
        }
      };
      window.clearAllMediaObjectUrls = function clearAllMediaObjectUrls() {
        for (const u of mediaObjectUrlCache.values()) {
          try { URL.revokeObjectURL(u); } catch {}
        }
        mediaObjectUrlCache.clear();
      };

      async function getLocalMediaObjectUrl(clientMsgId) {
        if (!clientMsgId) return "";
        if (mediaObjectUrlCache.has(clientMsgId)) {
          return mediaObjectUrlCache.get(clientMsgId);
        }
        if (!db || !db.mediaBlobs) return "";
        try {
          const rec = await db.mediaBlobs.get(clientMsgId);
          if (rec && rec.blob) {
            const url = URL.createObjectURL(rec.blob);
            mediaObjectUrlCache.set(clientMsgId, url);
            return url;
          }
        } catch {}
        return "";
      }

      async function getDriveBearerToken() {
        if (typeof ensureDriveAccessToken !== "function") return "";
        try {
          const res = await ensureDriveAccessToken(false);
          if (typeof res === "string") return res;
          return (res && typeof res.token === "string") ? res.token : "";
        } catch {
          return "";
        }
      }

      async function refreshDrivePhotoBackupUI() {
        const labelEl = document.getElementById("drive-photo-backup-label");
        const sizeEl = document.getElementById("drive-photo-backup-size");
        if (!labelEl) return;
        try {
          if (!db || !db.mediaBlobs) {
            labelEl.textContent = "Photos: 0 backed up";
            if (sizeEl) sizeEl.textContent = "";
            return;
          }
          const all = await db.mediaBlobs.toArray();
          const total = all.length;
          const backed = all.filter((x) => x && x.driveFileId);
          const backedCount = backed.length;
          const pendingCount = Math.max(0, total - backedCount);
          const backedBytes = backed.reduce((acc, x) => acc + ((x.blob && x.blob.size) || 0), 0);
          const totalBytes = all.reduce((acc, x) => acc + ((x.blob && x.blob.size) || 0), 0);
          const hasDrive = Boolean(typeof getSavedDriveRefreshToken === "function" && getSavedDriveRefreshToken());

          if (total === 0) {
            labelEl.textContent = "Photos: Local only (Manual Sync to Drive)";
            if (sizeEl) sizeEl.textContent = "";
          } else if (!hasDrive) {
            labelEl.textContent = `Photos: ${total} local (Manual Drive sync)`;
            if (sizeEl) sizeEl.textContent = formatBytesSimple(totalBytes);
          } else {
            labelEl.textContent = `Photos: ${total} local · ${backedCount} synced to Drive (Manual)`;
            if (sizeEl) sizeEl.textContent = formatBytesSimple(totalBytes);
          }
        } catch {}
      }
      window.refreshDrivePhotoBackupUI = refreshDrivePhotoBackupUI;

      async function backupMediaBlobToDrive(clientMsgId, blob, mimeType) {
        if (!blob || !clientMsgId) return "";
        try {
          const token = await getDriveBearerToken();
          if (!token) return "";

          const ext = extFromMime(mimeType || blob.type);
          const ownerTag = (state.user && state.user.uid) ? state.user.uid.slice(0, 12) : "user";
          const fileName = `niribili-media-${ownerTag}-${clientMsgId}.${ext}`;
          const metadata = { name: fileName, parents: ["appDataFolder"] };

          const form = new FormData();
          form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
          form.append("file", blob, fileName);

          const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
            method: "POST",
            headers: { Authorization: "Bearer " + token },
            body: form
          });
          if (!res.ok) return "";
          const data = await res.json().catch(() => ({}));
          const driveFileId = data.id || "";
          if (driveFileId) {
            if (db.mediaBlobs) {
              await db.mediaBlobs.update(clientMsgId, { driveFileId }).catch(() => {});
            }
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ driveFileId }).catch(() => {});
            refreshDrivePhotoBackupUI();
          }
          return driveFileId;
        } catch {
          return "";
        }
      }

      window.syncAllPendingDrivePhotos = async function syncAllPendingDrivePhotos(showFeedback = false) {
        if (!db || !db.mediaBlobs) return 0;
        const token = await getDriveBearerToken();
        if (!token) {
          await refreshDrivePhotoBackupUI();
          return 0;
        }
        const all = await db.mediaBlobs.toArray();
        const unbacked = all.filter((x) => x && x.blob && !x.driveFileId);
        let done = 0;
        for (const item of unbacked) {
          const id = await backupMediaBlobToDrive(item.clientMsgId, item.blob, item.mimeType);
          if (id) done++;
        }
        await refreshDrivePhotoBackupUI();
        if (showFeedback && done > 0) {
          showToast(`Backed up ${done} photo(s) to Google Drive.`);
        }
        return done;
      };

      async function restoreMediaBlobFromDrive(msg) {
        if (!msg || !msg.clientMsgId) return "";
        if (driveRestoreInFlight.has(msg.clientMsgId)) return "";
        driveRestoreInFlight.add(msg.clientMsgId);
        try {
          const token = await getDriveBearerToken();
          if (!token) return "";

          let driveFileId = msg.driveFileId || "";
          if (!driveFileId && db.mediaBlobs) {
            const rec = await db.mediaBlobs.get(msg.clientMsgId).catch(() => null);
            if (rec && rec.driveFileId) driveFileId = rec.driveFileId;
          }
          if (!driveFileId) {
            const q = encodeURIComponent(`name contains 'niribili-media-${msg.clientMsgId}' and trashed = false`);
            const listRes = await fetch(
              `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,mimeType)&pageSize=1`,
              { headers: { Authorization: "Bearer " + token } }
            );
            if (listRes.ok) {
              const listData = await listRes.json().catch(() => ({}));
              if (listData.files && listData.files[0] && listData.files[0].id) {
                driveFileId = listData.files[0].id;
              }
            }
          }
          if (!driveFileId) return "";

          const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media`, {
            headers: { Authorization: "Bearer " + token }
          });
          if (!dlRes.ok) return "";
          const blob = await dlRes.blob();
          await saveLocalMediaBlob({
            clientMsgId: msg.clientMsgId,
            chatUid: msg.chatUid || "",
            blob,
            mimeType: blob.type || "image/jpeg",
            createdAt: msg.timestamp || Date.now(),
            driveFileId,
            cloudinaryPublicId: msg.imagePublicId || "",
            cloudinaryDeleted: true
          });
          return mediaObjectUrlCache.get(msg.clientMsgId) || "";
        } catch {
          return "";
        } finally {
          driveRestoreInFlight.delete(msg.clientMsgId);
        }
      }

      async function verifyDriveBackupExists(driveFileId) {
        if (!driveFileId) return false;
        try {
          const token = await getDriveBearerToken();
          if (!token) return false;
          const res = await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?fields=id,size,trashed`,
            { headers: { Authorization: "Bearer " + token } }
          );
          if (!res.ok) return false;
          const meta = await res.json().catch(() => ({}));
          return Boolean(meta && meta.id && !meta.trashed && Number(meta.size || 0) > 0);
        } catch {
          return false;
        }
      }

      async function deleteFromCloudinaryNow(publicId, clientMsgId) {
        if (!publicId) return false;
        try {
          const res = await fetch("/api/cloudinary-delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicIds: [publicId] })
          });
          if (!res.ok) return false;
          const data = await res.json().catch(() => ({}));
          const ok = Array.isArray(data.deleted) && data.deleted.includes(publicId);
          if (ok && clientMsgId && db && db.mediaBlobs) {
            await db.mediaBlobs.update(clientMsgId, { cloudinaryDeleted: true }).catch(() => {});
          }
          return ok;
        } catch {
          return false;
        }
      }

      window.cacheIncomingHdPhoto = async function cacheIncomingHdPhoto(msg) {
        if (!msg || !msg.imageUrl || !msg.clientMsgId) return;
        try {
          // Skip network download if already cached locally (saves Cloudinary bandwidth!)
          let rec = db && db.mediaBlobs ? await db.mediaBlobs.get(msg.clientMsgId).catch(() => null) : null;
          let blob = rec && rec.blob ? rec.blob : null;

          if (!blob) {
            const fetchUrl = toUniversalHdUrl(msg.imageUrl);
            const resp = await fetch(fetchUrl);
            if (!resp.ok) return;
            blob = await resp.blob();
            if (!blob || blob.size === 0) return;

            if (typeof window.recordUserCloudinaryUsage === "function") {
              window.recordUserCloudinaryUsage({ bandwidthBytes: blob.size || 0 });
            }
            await saveLocalMediaBlob({
              clientMsgId: msg.clientMsgId,
              ownerUid: (state.user && state.user.uid) || "",
              chatUid: msg.chatUid || "",
              blob,
              mimeType: blob.type || "image/jpeg",
              createdAt: msg.timestamp || Date.now(),
              driveFileId: "",
              cloudinaryPublicId: msg.imagePublicId || "",
              cloudinaryDeleted: false
            });
            rec = await db.mediaBlobs.get(msg.clientMsgId).catch(() => null);
          }

          // Defer Cloudinary deletion to runCloudinary6hMaintenance (6h multi-device grace / all-member group delivery)
          // so secondary devices and offline group members never hit 404 on recently sent photos.

          // Chat-First Storage Policy: NEVER auto-upload photos to Google Drive.
          // Photos stay locally cached in IndexedDB; users can save individual photos to Drive on demand from the lightbox.
        } catch {}
      };

      function updatePhotoQualityUI() {
        if (btnQualityNormal) btnQualityNormal.classList.toggle("active", photoQualityMode === "normal");
        if (btnQualityHd) btnQualityHd.classList.toggle("active", photoQualityMode === "hd");
        if (previewMeta) {
          const count = pendingPhotos.length;
          const totalBytes = pendingPhotos.reduce((acc, p) => acc + (p.file ? p.file.size : 0), 0);
          const sz = formatBytesSimple(totalBytes);
          const label = count === 1 ? "1 photo" : `${count} photos`;
          if (photoQualityMode === "hd") {
            previewMeta.textContent = `${label} · Original HD${sz ? " (" + sz + ")" : ""}`;
          } else {
            previewMeta.textContent = `${label} · Normal (saves storage)`;
          }
        }
      }

      function renderPendingPhotoStrip() {
        if (!previewStrip || !previewBar) return;
        if (pendingPhotos.length === 0) {
          previewBar.classList.add("hidden");
          previewStrip.innerHTML = "";
          if (typeof window.syncMicVsSendButton === "function") window.syncMicVsSendButton();
          return;
        }
        previewStrip.innerHTML = "";
        pendingPhotos.forEach((item, idx) => {
          const wrap = document.createElement("div");
          wrap.className = "photo-thumb-item";

          const img = document.createElement("img");
          img.className = "photo-preview-thumb";
          img.src = item.previewUrl;
          img.alt = item.file.name || "Photo";

          const rm = document.createElement("button");
          rm.type = "button";
          rm.className = "photo-thumb-remove";
          rm.setAttribute("aria-label", "Remove photo");
          rm.textContent = "×";
          rm.addEventListener("click", () => {
            const [removed] = pendingPhotos.splice(idx, 1);
            if (removed && removed.previewUrl) {
              try { URL.revokeObjectURL(removed.previewUrl); } catch {}
            }
            renderPendingPhotoStrip();
          });

          wrap.appendChild(img);
          wrap.appendChild(rm);
          previewStrip.appendChild(wrap);
        });

        if (pendingPhotos.length < MAX_MULTI_PHOTOS) {
          const addBtn = document.createElement("button");
          addBtn.type = "button";
          addBtn.className = "photo-add-more-btn";
          addBtn.setAttribute("aria-label", "Add more photos");
          addBtn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
          addBtn.addEventListener("click", () => {
            if (fileInput) {
              fileInput.value = "";
              fileInput.click();
            }
          });
          previewStrip.appendChild(addBtn);
        }

        previewBar.classList.remove("hidden");
        updatePhotoQualityUI();
        if (typeof window.syncMicVsSendButton === "function") window.syncMicVsSendButton();
      }

      function clearPendingPhoto() {
        for (const p of pendingPhotos) {
          if (p.previewUrl) {
            try { URL.revokeObjectURL(p.previewUrl); } catch {}
          }
        }
        pendingPhotos = [];
        photoQualityMode = "normal";
        if (previewBar) previewBar.classList.add("hidden");
        if (previewStrip) previewStrip.innerHTML = "";
        if (fileInput) fileInput.value = "";
        if (typeof window.syncMicVsSendButton === "function") window.syncMicVsSendButton();
      }

      window.hasPendingChatPhoto = function hasPendingChatPhoto() {
        return pendingPhotos.length > 0;
      };

      window.submitPendingChatPhoto = async function submitPendingChatPhoto(caption) {
        const filesToSend = pendingPhotos.map((p) => p.file);
        const mode = photoQualityMode;
        clearPendingPhoto();
        if (filesToSend.length === 0) return;

        for (let i = 0; i < filesToSend.length; i++) {
          const itemCaption = i === 0 ? (caption || "") : "";
          await sendPhotoMessage(filesToSend[i], itemCaption, mode === "hd");
        }
      };

      const NIRIBILI_OWNER_UID = "mOC5GIwP3yTRXiULY0en3OKc1in1";
      let mediaPermUnsub = null;
      state.mediaAllowed = false;

      window.canCurrentUserSendMedia = function canCurrentUserSendMedia() {
        if (state.mode !== "firebase" || !state.user) return true;
        return Boolean(state.mediaAllowed);
      };

      function syncMediaAttachButtonUI() {
        if (!btnAttach) return;
        const allowed = window.canCurrentUserSendMedia();
        btnAttach.classList.toggle("is-media-limited", !allowed);
        btnAttach.title = allowed ? "Send HD photo" : "Limited User · Media sending disabled";
        btnAttach.setAttribute("aria-label", allowed ? "Send HD photo" : "Limited User · Media sending disabled");
      }

      window.unsubscribeMyMediaPermission = function unsubscribeMyMediaPermission() {
        if (typeof mediaPermUnsub === "function") {
          try { mediaPermUnsub(); } catch {}
          mediaPermUnsub = null;
        }
        state.mediaAllowed = false;
        syncMediaAttachButtonUI();
      };

      window.subscribeMyMediaPermission = function subscribeMyMediaPermission(uid) {
        window.unsubscribeMyMediaPermission();
        if (!uid || state.mode !== "firebase" || !state.firebase) {
          syncMediaAttachButtonUI();
          return;
        }
        state.mediaAllowed = (uid === NIRIBILI_OWNER_UID);
        syncMediaAttachButtonUI();
        try {
          const { rtdb, ref, onValue } = state.firebase;
          const permRef = ref(rtdb, `mediaPermissions/${uid}`);
          mediaPermUnsub = onValue(permRef, (snap) => {
            if (snap.exists()) {
              state.mediaAllowed = snap.val() === true;
            } else {
              state.mediaAllowed = (uid === NIRIBILI_OWNER_UID);
            }
            syncMediaAttachButtonUI();
            if (!state.mediaAllowed && pendingPhotos.length > 0) {
              clearPendingPhoto();
            }
          }, () => {
            state.mediaAllowed = (uid === NIRIBILI_OWNER_UID);
            syncMediaAttachButtonUI();
          });
        } catch {
          syncMediaAttachButtonUI();
        }
      };

      async function sendPhotoMessage(rawFile, caption, isHd = false) {
        if (!window.canCurrentUserSendMedia()) {
          showToast("Limited User — Media sending is disabled. You can still view received photos.");
          return;
        }
        let file = rawFile;
        let fileName = rawFile.name || "photo.jpg";
        if (!isHd) {
          const compressed = await compressNormalChatPhoto(rawFile);
          file = compressed.blob;
          fileName = compressed.name;
        }
        if (!state.activeChatUid || !state.user) {
          showToast("Open a chat first to send a photo.");
          return;
        }
        if (file.size > MAX_HD_PHOTO_BYTES) {
          showToast("Photo is over 25 MB. Please choose a smaller image.");
          return;
        }

        const receiverUid = state.activeChatUid;
        const isSavedChat = receiverUid === SAVED_CHAT_UID;
        if (!isSavedChat) {
          const targetContact = await db.contacts.get(receiverUid);
          if (targetContact && !isContactAccepted(targetContact)) {
            showToast("Send a message request and wait for acceptance first.");
            return;
          }
        }

        clearMyTyping();
        const clientMsgId = makeClientId();
        const timestamp = Date.now();
        const replyPayload = state.replyingToMsg ? { ...state.replyingToMsg } : null;
        cancelReplyingToMessage();

        const summaryText = caption ? `📷 ${caption}` : "📷 Photo";

        await saveLocalMediaBlob({
          clientMsgId,
          chatUid: receiverUid,
          blob: file,
          mimeType: file.type || "image/jpeg",
          fileName: file.name || "photo.jpg",
          createdAt: timestamp,
          driveFileId: "",
          cloudinaryPublicId: "",
          cloudinaryDeleted: false
        });

        await db.messages.add({
          clientMsgId,
          chatUid: receiverUid,
          senderUid: state.user.uid,
          type: "image",
          isHd: Boolean(isHd),
          text: summaryText,
          imageCaption: caption,
          imageUrl: "",
          imagePublicId: "",
          timestamp,
          status: isSavedChat ? "seen" : "sending",
          reactions: {},
          replyTo: replyPayload
        });

        await db.contacts.update(receiverUid, {
          lastMessage: (isSavedChat ? "Note: " : "You: ") + summaryText,
          lastMessageAt: timestamp
        });

        await refreshContacts();
        await loadMessages(receiverUid);
        await updateDbStats();

        if (isSavedChat) {
          if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          return;
        }

        try {
          const uploaded = await window.uploadToCloudinary(file, CLOUDINARY_CHAT_FOLDER, fileName);
          if (typeof window.recordUserCloudinaryUsage === "function") {
            window.recordUserCloudinaryUsage({ uploadedBytes: uploaded.bytes || file.size || 0, uploadedCount: 1 });
          }

          await db.messages.where("clientMsgId").equals(clientMsgId).modify({
            imageUrl: uploaded.url,
            imagePublicId: uploaded.publicId,
            imageWidth: uploaded.width,
            imageHeight: uploaded.height
          });
          if (db.mediaBlobs) {
            await db.mediaBlobs.update(clientMsgId, {
              cloudinaryPublicId: uploaded.publicId
            }).catch(() => {});
          }

          if (state.mode === "firebase" && state.firebase) {
            if (String(receiverUid).startsWith("grp_") && window.NiribiliGroups) {
              const imgGrpPayload = {
                clientMsgId,
                mediaType: "image",
                isHd: Boolean(isHd),
                text: summaryText || "📷 Photo",
                imageCaption: caption || "",
                imageUrl: uploaded.url || "",
                imagePublicId: uploaded.publicId || "",
                imageWidth: uploaded.width || 0,
                imageHeight: uploaded.height || 0,
                timestamp
              };
              if (replyPayload) imgGrpPayload.replyTo = replyPayload;
              await window.NiribiliGroups.fanoutGroupMessage(receiverUid, imgGrpPayload);
            } else {
              const { rtdb, ref, push } = state.firebase;
              const receiverInboxRef = ref(rtdb, `inbox/${receiverUid}`);
              const payload = {
                clientMsgId,
                senderUid: state.user.uid,
                senderUsername: state.user.username,
                senderName: state.user.displayName,
                senderPhoto: state.user.photoURL || "",
                mediaType: "image",
                isHd: Boolean(isHd),
                text: summaryText,
                imageCaption: caption,
                imageUrl: uploaded.url,
                imagePublicId: uploaded.publicId,
                imageWidth: uploaded.width,
                imageHeight: uploaded.height,
                timestamp
              };
              if (replyPayload) payload.replyTo = replyPayload;
              await push(receiverInboxRef, payload);

              if (typeof triggerBackgroundPush === "function") {
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                triggerBackgroundPush(receiverUid, senderLabel, summaryText, `chat-${state.user.uid}`, state.user.uid, { timestamp });
              }
            }
            await upgradeMessageStatus(clientMsgId, "sent");
            if (state.activeChatUid === receiverUid) {
              await loadMessages(receiverUid);
            }
          } else {
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "sent" });
            if (state.activeChatUid === receiverUid) await loadMessages(receiverUid);
          }

          // Chat-First Storage Policy: do not auto-upload photos to Drive (user saves manually via Lightbox)
          if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        } catch (err) {
          console.error("HD Photo send error:", err);
          await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" });
          showToast(err.message || "Photo upload failed. Check internet connection.");
          if (state.activeChatUid === receiverUid) {
            await loadMessages(receiverUid);
          }
        }
      }

      window.openPhotoLightbox = openPhotoLightbox;
      const btnLightboxSaveDrive = document.getElementById("btn-lightbox-save-drive");
      const btnLightboxSaveDriveLabel = document.getElementById("btn-lightbox-save-drive-label");
      const lightboxQualityPill = document.getElementById("photo-lightbox-title");
      const lightboxQualityText = document.getElementById("photo-lightbox-quality-text");
      const lightboxFloatConfirm = document.getElementById("photo-lightbox-float-confirm");
      const lightboxFloatConfirmText = document.getElementById("photo-lightbox-float-confirm-text");
      let lightboxConfirmTimer = null;

      function showLightboxFloatConfirm(message) {
        if (!lightboxFloatConfirm || !lightboxFloatConfirmText) {
          showToast(message);
          return;
        }
        lightboxFloatConfirmText.textContent = message;
        lightboxFloatConfirm.classList.remove("hidden");
        if (lightboxConfirmTimer) clearTimeout(lightboxConfirmTimer);
        lightboxConfirmTimer = setTimeout(() => {
          lightboxConfirmTimer = null;
          lightboxFloatConfirm.classList.add("hidden");
        }, 3200);
      }

      async function syncLightboxDriveButton(clientMsgId) {
        if (!btnLightboxSaveDrive || !btnLightboxSaveDriveLabel) return;
        btnLightboxSaveDrive.disabled = false;
        btnLightboxSaveDrive.style.borderColor = "";
        btnLightboxSaveDrive.style.color = "";
        btnLightboxSaveDriveLabel.textContent = "Sync to Drive";
        if (!clientMsgId || !db || !db.mediaBlobs) return;
        try {
          const rec = await db.mediaBlobs.get(clientMsgId);
          if (rec && rec.driveFileId) {
            btnLightboxSaveDriveLabel.textContent = "Synced ✓";
            btnLightboxSaveDrive.style.borderColor = "rgba(52, 211, 153, 0.55)";
            btnLightboxSaveDrive.style.color = "#34d399";
          }
        } catch {}
      }

      if (btnLightboxSaveDrive) {
        btnLightboxSaveDrive.addEventListener("click", async () => {
          if (!activeLightboxMsgId && !activeLightboxUrl) return;
          if (typeof getSavedDriveRefreshToken === "function" && !getSavedDriveRefreshToken()) {
            showToast("Connect Google Drive in Settings first to save photos.");
            return;
          }
          const msgId = activeLightboxMsgId || ("manual_" + Date.now());
          btnLightboxSaveDrive.disabled = true;
          if (btnLightboxSaveDriveLabel) btnLightboxSaveDriveLabel.textContent = "Syncing…";
          try {
            let imgBlob = null;
            if (activeLightboxMsgId && db && db.mediaBlobs) {
              const rec = await db.mediaBlobs.get(activeLightboxMsgId).catch(() => null);
              if (rec && rec.driveFileId) {
                if (btnLightboxSaveDriveLabel) btnLightboxSaveDriveLabel.textContent = "Synced ✓";
                btnLightboxSaveDrive.style.borderColor = "rgba(52, 211, 153, 0.55)";
                btnLightboxSaveDrive.style.color = "#34d399";
                btnLightboxSaveDrive.disabled = false;
                showLightboxFloatConfirm("Already synced to Google Drive ✓");
                return;
              }
              if (rec && rec.blob && rec.blob.size > 0) imgBlob = rec.blob;
            }
            if (!imgBlob && activeLightboxUrl) {
              const res = await fetch(activeLightboxUrl);
              if (res.ok) {
                const cand = await res.blob();
                if (cand && cand.size > 0) imgBlob = cand;
              }
            }
            if (!imgBlob) {
              throw new Error("Photo blob not ready yet.");
            }
            const driveId = await backupMediaBlobToDrive(msgId, imgBlob, imgBlob.type || "image/jpeg");
            if (!driveId) {
              throw new Error("Could not upload to Google Drive. Check Drive connection in Settings.");
            }
            if (btnLightboxSaveDriveLabel) btnLightboxSaveDriveLabel.textContent = "Synced ✓";
            btnLightboxSaveDrive.style.borderColor = "rgba(52, 211, 153, 0.55)";
            btnLightboxSaveDrive.style.color = "#34d399";
            showLightboxFloatConfirm("Photo synced to Google Drive!");
          } catch (err) {
            if (btnLightboxSaveDriveLabel) btnLightboxSaveDriveLabel.textContent = "Sync to Drive";
            showToast((err && err.message) || "Failed to save photo to Google Drive.");
          } finally {
            btnLightboxSaveDrive.disabled = false;
          }
        });
      }

      function openPhotoLightbox(srcUrl, caption, fileName, clientMsgId = "", isHd = true) {
        if (!lightbox || !lightboxImg || !srcUrl) return;
        activeLightboxUrl = srcUrl;
        activeLightboxName = fileName || "niribili-photo.jpg";
        activeLightboxMsgId = clientMsgId || "";
        lightboxImg.src = srcUrl;
        if (lightboxQualityPill && lightboxQualityText) {
          const hdMode = isHd !== false;
          lightboxQualityText.textContent = hdMode ? "HD" : "SD";
          lightboxQualityPill.classList.toggle("is-hd", hdMode);
          lightboxQualityPill.classList.toggle("is-sd", !hdMode);
        }
        if (lightboxCaption) {
          lightboxCaption.textContent = caption || "";
          lightboxCaption.style.display = caption ? "block" : "none";
        }
        if (lightboxFloatConfirm) lightboxFloatConfirm.classList.add("hidden");
        syncLightboxDriveButton(activeLightboxMsgId);
        lightbox.classList.remove("hidden");
      }

      function closePhotoLightbox() {
        if (!lightbox) return;
        lightbox.classList.add("hidden");
        if (lightboxFloatConfirm) lightboxFloatConfirm.classList.add("hidden");
        if (lightboxImg) lightboxImg.removeAttribute("src");
        activeLightboxUrl = "";
        activeLightboxMsgId = "";
      }

      if (btnLightboxClose) btnLightboxClose.addEventListener("click", closePhotoLightbox);
      if (lightbox) {
        lightbox.addEventListener("click", (e) => {
          if (e.target === lightbox) closePhotoLightbox();
        });
      }
      if (btnLightboxDownload) {
        btnLightboxDownload.addEventListener("click", async () => {
          if (!activeLightboxUrl && !activeLightboxMsgId) return;
          try {
            let imgBlob = null;
            // 1. Prefer local IndexedDB blob (0 bandwidth, guaranteed valid image, never JSON!)
            if (activeLightboxMsgId && db && db.mediaBlobs) {
              const rec = await db.mediaBlobs.get(activeLightboxMsgId).catch(() => null);
              if (rec && rec.blob && rec.blob.size > 0 && (!rec.blob.type || rec.blob.type.startsWith("image/"))) {
                imgBlob = rec.blob;
              }
            }
            // 2. Fallback: fetch only if response is OK AND actual image/* content-type
            if (!imgBlob && activeLightboxUrl) {
              const res = await fetch(activeLightboxUrl);
              const ctype = (res.headers.get("content-type") || "").toLowerCase();
              if (res.ok && (!ctype || ctype.startsWith("image/") || activeLightboxUrl.startsWith("blob:"))) {
                const candidate = await res.blob();
                if (candidate && candidate.size > 0 && (!candidate.type || candidate.type.startsWith("image/"))) {
                  imgBlob = candidate;
                }
              }
            }
            if (!imgBlob) {
              showToast("Photo is still loading. Try again in a moment.");
              return;
            }
            const ext = extFromMime(imgBlob.type || "image/jpeg");
            const safeBase = (activeLightboxName || "niribili-hd-photo").replace(/\.[^.]+$/, "");
            const finalName = `${safeBase}.${ext}`;
            const typedBlob = imgBlob.type && imgBlob.type.startsWith("image/")
              ? imgBlob
              : new Blob([imgBlob], { type: "image/jpeg" });

            const downloadHref = URL.createObjectURL(typedBlob);
            const a = document.createElement("a");
            a.href = downloadHref;
            a.download = finalName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(downloadHref), 4000);
            showToast("Photo saved to device.");
          } catch {
            showToast("Could not download photo.");
          }
        });
      }

      window.loadPhotoIntoTile = function loadPhotoIntoTile(msg, imgEl, onUnavailable) {
        if (!msg || !imgEl) return;
        const universalUrl = toUniversalHdUrl(msg.imageUrl || "");
        let errorStep = 0;

        imgEl.addEventListener("error", () => {
          errorStep += 1;
          if (errorStep === 1 && universalUrl && imgEl.src !== universalUrl) {
            imgEl.src = universalUrl;
            return;
          }
          if (errorStep <= 2) {
            restoreMediaBlobFromDrive(msg).then((driveUrl) => {
              if (driveUrl) {
                imgEl.src = driveUrl;
              } else if (typeof onUnavailable === "function") {
                onUnavailable();
              }
            }).catch(() => {
              if (typeof onUnavailable === "function") onUnavailable();
            });
            return;
          }
          if (typeof onUnavailable === "function") onUnavailable();
        });

        const cachedObjUrl = mediaObjectUrlCache.get(msg.clientMsgId);
        if (cachedObjUrl) {
          imgEl.src = cachedObjUrl;
          return;
        }
        getLocalMediaObjectUrl(msg.clientMsgId).then((localUrl) => {
          if (localUrl) {
            imgEl.src = localUrl;
          } else if (universalUrl) {
            imgEl.src = universalUrl;
          } else {
            restoreMediaBlobFromDrive(msg).then((driveUrl) => {
              if (driveUrl) imgEl.src = driveUrl;
              else if (typeof onUnavailable === "function") onUnavailable();
            }).catch(() => {
              if (typeof onUnavailable === "function") onUnavailable();
            });
          }
        }).catch(() => {
          if (universalUrl) imgEl.src = universalUrl;
          else if (typeof onUnavailable === "function") onUnavailable();
        });
      };

      window.renderPhotoMessageContent = function renderPhotoMessageContent(container, msg, searchQuery) {
        const wrap = document.createElement("div");
        wrap.className = "msg-photo-wrap";

        const img = document.createElement("img");
        img.className = "msg-photo-img";
        img.alt = msg.imageCaption || "HD photo";
        img.loading = "eager";
        img.decoding = "async";

        wrap.appendChild(img);
        const isHdPhoto = msg.isHd !== false;
        const hdBadge = document.createElement("span");
        hdBadge.className = "msg-photo-hd-badge " + (isHdPhoto ? "is-hd" : "is-sd");
        hdBadge.innerHTML = isHdPhoto
          ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.2L20 10l-4.5 3.6L16.9 19 12 16l-4.9 3 1.4-5.4L4 10l5.8-1.8L12 3z"></path></svg><span>HD</span>`
          : `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span>SD</span>`;
        wrap.appendChild(hdBadge);

        const statusOverlay = document.createElement("div");
        statusOverlay.className = "msg-photo-status-overlay";
        statusOverlay.textContent = msg.status === "sending"
          ? (isHdPhoto ? "Uploading HD…" : "Sending…")
          : "Loading…";
        wrap.appendChild(statusOverlay);

        const universalUrl = toUniversalHdUrl(msg.imageUrl || "");

        img.addEventListener("load", () => {
          if (msg.status !== "sending") {
            statusOverlay.style.display = "none";
          }
          if (typeof window.pinChatMessagesToBottom === "function") {
            window.pinChatMessagesToBottom(false);
          }
        });

        const cachedObjUrl = mediaObjectUrlCache.get(msg.clientMsgId);
        if (cachedObjUrl) {
          img.src = cachedObjUrl;
        } else {
          // Local-first: check IndexedDB BEFORE touching Cloudinary to save bandwidth credits!
          getLocalMediaObjectUrl(msg.clientMsgId).then((localUrl) => {
            if (localUrl) {
              img.src = localUrl;
              // Ensure instant Drive backup + recheck cleanup if not yet done
              if (msg.imagePublicId && typeof window.cacheIncomingHdPhoto === "function") {
                window.cacheIncomingHdPhoto(msg).catch(() => {});
              }
            } else if (universalUrl) {
              img.src = universalUrl;
              if (typeof window.cacheIncomingHdPhoto === "function") {
                window.cacheIncomingHdPhoto(msg).catch(() => {});
              }
            } else {
              restoreMediaBlobFromDrive(msg).then((driveUrl) => {
                if (driveUrl) img.src = driveUrl;
              });
            }
          });
        }

        let errorStep = 0;
        img.addEventListener("error", () => {
          errorStep += 1;
          if (errorStep === 1 && universalUrl && img.src !== universalUrl) {
            img.src = universalUrl;
            return;
          }
          if (errorStep <= 2) {
            restoreMediaBlobFromDrive(msg).then((driveUrl) => {
              if (driveUrl) {
                img.src = driveUrl;
              } else {
                statusOverlay.style.display = "flex";
                statusOverlay.textContent = "Photo unavailable · Tap to retry";
              }
            });
          } else {
            statusOverlay.style.display = "flex";
            statusOverlay.textContent = "Photo unavailable · Tap to retry";
          }
        });

        wrap.addEventListener("click", (e) => {
          e.stopPropagation();
          if (img.naturalWidth === 0 && universalUrl) {
            statusOverlay.style.display = "flex";
            statusOverlay.textContent = "Reloading HD…";
            img.src = universalUrl + (universalUrl.includes("?") ? "&" : "?") + "t=" + Date.now();
            return;
          }
          const finalSrc = img.currentSrc || img.src || universalUrl;
          if (finalSrc) {
            openPhotoLightbox(finalSrc, msg.imageCaption || "", `niribili-${isHdPhoto ? "hd" : "sd"}-${msg.timestamp || Date.now()}.jpg`, msg.clientMsgId || "", isHdPhoto);
            if (msg.imageUrl && typeof window.cacheIncomingHdPhoto === "function") {
              window.cacheIncomingHdPhoto(msg).catch(() => {});
            }
          }
        });

        container.appendChild(wrap);

        if (msg.imageCaption) {
          const cap = document.createElement("div");
          cap.className = "msg-photo-caption";
          renderRichMessageText(cap, msg.imageCaption, searchQuery);
          container.appendChild(cap);
        }
      };

      if (btnAttach && fileInput) {
        btnAttach.addEventListener("click", () => {
          if (!state.activeChatUid) return;
          if (!window.canCurrentUserSendMedia()) {
            showToast("Limited User — Media sending is disabled. You can still view received photos.");
            return;
          }
          fileInput.value = "";
          fileInput.click();
        });
        fileInput.addEventListener("change", () => {
          if (!window.canCurrentUserSendMedia()) {
            fileInput.value = "";
            showToast("Limited User — Media sending is disabled. You can still view received photos.");
            return;
          }
          const picked = Array.from(fileInput.files || []);
          fileInput.value = "";
          if (picked.length === 0) return;

          let skippedLarge = 0;
          let skippedLimit = 0;
          for (const file of picked) {
            if (!file.type || !file.type.startsWith("image/")) continue;
            if (file.size > MAX_HD_PHOTO_BYTES) {
              skippedLarge++;
              continue;
            }
            if (pendingPhotos.length >= MAX_MULTI_PHOTOS) {
              skippedLimit++;
              continue;
            }
            pendingPhotos.push({
              file,
              previewUrl: URL.createObjectURL(file)
            });
          }

          if (skippedLarge > 0) showToast(`${skippedLarge} photo(s) over 25 MB skipped.`);
          if (skippedLimit > 0) showToast(`Maximum ${MAX_MULTI_PHOTOS} photos at a time.`);
          renderPendingPhotoStrip();
        });
      }
      if (btnQualityNormal) {
        btnQualityNormal.addEventListener("click", () => {
          photoQualityMode = "normal";
          updatePhotoQualityUI();
        });
      }
      if (btnQualityHd) {
        btnQualityHd.addEventListener("click", () => {
          photoQualityMode = "hd";
          updatePhotoQualityUI();
        });
      }
      if (btnCancelPhoto) {
        btnCancelPhoto.addEventListener("click", clearPendingPhoto);
      }

      /* === Interactive Profile Picture Cropper === */
      const cropModal = document.getElementById("avatar-crop-modal");
      const cropStage = document.getElementById("avatar-crop-stage");
      const cropCanvas = document.getElementById("avatar-crop-canvas");
      const cropSlider = document.getElementById("crop-zoom-slider");
      const btnCropReset = document.getElementById("btn-crop-reset");
      const btnCropCancel = document.getElementById("btn-crop-cancel");
      const btnCropClose = document.getElementById("btn-crop-close");
      const btnCropSave = document.getElementById("btn-crop-save");

      let cropImg = null;
      let cropBaseScale = 1;
      let cropZoom = 1;
      let cropOffsetX = 0;
      let cropOffsetY = 0;
      let cropStageSize = 268;
      let activePointers = new Map();
      let dragStart = null;
      let pinchStartDist = 0;
      let pinchStartZoom = 1;

      function clampCropOffsets() {
        if (!cropImg) return;
        const scale = cropBaseScale * cropZoom;
        const drawW = cropImg.naturalWidth * scale;
        const drawH = cropImg.naturalHeight * scale;
        const circleMargin = 10;
        const minSpan = cropStageSize - circleMargin * 2;
        const maxX = Math.max(0, (drawW - minSpan) / 2);
        const maxY = Math.max(0, (drawH - minSpan) / 2);
        cropOffsetX = Math.min(maxX, Math.max(-maxX, cropOffsetX));
        cropOffsetY = Math.min(maxY, Math.max(-maxY, cropOffsetY));
      }

      function renderCropCanvas() {
        if (!cropCanvas || !cropImg) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = cropStage.getBoundingClientRect();
        cropStageSize = Math.max(180, Math.round(rect.width || 268));
        if (cropCanvas.width !== Math.round(cropStageSize * dpr)) {
          cropCanvas.width = Math.round(cropStageSize * dpr);
          cropCanvas.height = Math.round(cropStageSize * dpr);
        }
        const ctx = cropCanvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cropStageSize, cropStageSize);
        ctx.fillStyle = "#080808";
        ctx.fillRect(0, 0, cropStageSize, cropStageSize);

        clampCropOffsets();
        const scale = cropBaseScale * cropZoom;
        const drawW = cropImg.naturalWidth * scale;
        const drawH = cropImg.naturalHeight * scale;
        const x = cropStageSize / 2 + cropOffsetX - drawW / 2;
        const y = cropStageSize / 2 + cropOffsetY - drawH / 2;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(cropImg, x, y, drawW, drawH);
      }

      function closeAvatarCropper() {
        if (cropModal) cropModal.classList.add("hidden");
        cropImg = null;
        activePointers.clear();
        dragStart = null;
      }

      window.openAvatarCropper = function openAvatarCropper(file) {
        if (!cropModal || !cropCanvas) return;
        const reader = new FileReader();
        reader.onerror = () => showToast("Could not read image file.");
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => showToast("Unsupported or corrupted image.");
          img.onload = () => {
            cropImg = img;
            cropModal.classList.remove("hidden");
            requestAnimationFrame(() => {
              const rect = cropStage.getBoundingClientRect();
              cropStageSize = Math.max(180, Math.round(rect.width || 268));
              cropBaseScale = Math.max(cropStageSize / img.naturalWidth, cropStageSize / img.naturalHeight);
              cropZoom = 1;
              cropOffsetX = 0;
              cropOffsetY = 0;
              if (cropSlider) cropSlider.value = "1";
              renderCropCanvas();
            });
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      };

      if (cropStage) {
        cropStage.addEventListener("pointerdown", (e) => {
          if (!cropImg) return;
          cropStage.setPointerCapture(e.pointerId);
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePointers.size === 1) {
            dragStart = { x: e.clientX, y: e.clientY, ox: cropOffsetX, oy: cropOffsetY };
          } else if (activePointers.size === 2) {
            const pts = Array.from(activePointers.values());
            pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
            pinchStartZoom = cropZoom;
            dragStart = null;
          }
        });
        cropStage.addEventListener("pointermove", (e) => {
          if (!cropImg || !activePointers.has(e.pointerId)) return;
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePointers.size === 1 && dragStart) {
            cropOffsetX = dragStart.ox + (e.clientX - dragStart.x);
            cropOffsetY = dragStart.oy + (e.clientY - dragStart.y);
            renderCropCanvas();
          } else if (activePointers.size === 2) {
            const pts = Array.from(activePointers.values());
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
            cropZoom = Math.min(3.2, Math.max(1, pinchStartZoom * (dist / pinchStartDist)));
            if (cropSlider) cropSlider.value = cropZoom.toFixed(2);
            renderCropCanvas();
          }
        });
        const endPointer = (e) => {
          activePointers.delete(e.pointerId);
          if (activePointers.size === 1) {
            const [pt] = Array.from(activePointers.values());
            dragStart = { x: pt.x, y: pt.y, ox: cropOffsetX, oy: cropOffsetY };
          } else {
            dragStart = null;
          }
        };
        cropStage.addEventListener("pointerup", endPointer);
        cropStage.addEventListener("pointercancel", endPointer);
        cropStage.addEventListener("wheel", (e) => {
          if (!cropImg) return;
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.12 : -0.12;
          cropZoom = Math.min(3.2, Math.max(1, cropZoom + delta));
          if (cropSlider) cropSlider.value = cropZoom.toFixed(2);
          renderCropCanvas();
        }, { passive: false });
      }

      if (cropSlider) {
        cropSlider.addEventListener("input", () => {
          cropZoom = parseFloat(cropSlider.value) || 1;
          renderCropCanvas();
        });
      }
      if (btnCropReset) {
        btnCropReset.addEventListener("click", () => {
          cropZoom = 1;
          cropOffsetX = 0;
          cropOffsetY = 0;
          if (cropSlider) cropSlider.value = "1";
          renderCropCanvas();
        });
      }
      if (btnCropCancel) btnCropCancel.addEventListener("click", closeAvatarCropper);
      if (btnCropClose) btnCropClose.addEventListener("click", closeAvatarCropper);

      if (btnCropSave) {
        btnCropSave.addEventListener("click", async () => {
          if (!cropImg) return;
          btnCropSave.disabled = true;
          btnCropSave.textContent = "Uploading…";
          try {
            const outSize = 512;
            const circleMargin = 10;
            const visibleDiameter = Math.max(120, cropStageSize - circleMargin * 2);
            const ratio = outSize / visibleDiameter;
            const scale = cropBaseScale * cropZoom;
            const drawW = cropImg.naturalWidth * scale;
            const drawH = cropImg.naturalHeight * scale;
            const stageImgX = cropStageSize / 2 + cropOffsetX - drawW / 2;
            const stageImgY = cropStageSize / 2 + cropOffsetY - drawH / 2;

            const outCanvas = document.createElement("canvas");
            outCanvas.width = outSize;
            outCanvas.height = outSize;
            const ctx = outCanvas.getContext("2d");
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(
              cropImg,
              (stageImgX - circleMargin) * ratio,
              (stageImgY - circleMargin) * ratio,
              drawW * ratio,
              drawH * ratio
            );

            const blob = await new Promise((resolve) => {
              outCanvas.toBlob((b) => {
                if (b) return resolve(b);
                outCanvas.toBlob((jb) => resolve(jb), "image/jpeg", 0.92);
              }, "image/webp", 0.92);
            });
            if (!blob) throw new Error("Could not crop image.");

            const uploaded = await window.uploadToCloudinary(blob, CLOUDINARY_AVATAR_FOLDER, "avatar.webp");
            await updateProfilePhoto(uploaded.url, uploaded.publicId || "");
            closeAvatarCropper();
          } catch (err) {
            console.error("Avatar crop/upload error:", err);
            showToast(err.message || "Could not update profile picture.");
          } finally {
            btnCropSave.disabled = false;
            btnCropSave.textContent = "Save Photo";
          }
        });
      }

      // Active-User Auto Google Drive Backup + 6-Hour Cloudinary Auto-Delete
      let lastMediaMaintenanceAt = 0;
      async function runCloudinary6hMaintenance(force = false) {
        if (!db || !db.mediaBlobs || !state.user) return;
        const now = Date.now();
        if (!force && now - lastMediaMaintenanceAt < 4 * 60 * 1000) return;
        lastMediaMaintenanceAt = now;

        try {
          const allBlobs = await db.mediaBlobs.toArray();
          if (!allBlobs || allBlobs.length === 0) return;

          // Step 1: Chat-First Policy — do NOT auto-upload photos to Google Drive in background.

          // Step 2: Smart Delivery-Aware Cloudinary Cleanup
          // - Receiver already received/backed up -> deleted instantly on receiver side (6h sender fallback)
          // - Receiver still offline (1 tick / "sent") -> keep safe on Cloudinary for up to 30 days (1 month)!
          const candidates = allBlobs.filter((item) =>
            item &&
            item.cloudinaryPublicId &&
            !item.cloudinaryDeleted &&
            item.createdAt
          );
          const expired = [];
          for (const item of candidates) {
            const age = now - Number(item.createdAt || 0);
            if (age >= CLOUDINARY_OFFLINE_TTL_MS) {
              // 30-day hard safety cap for permanently offline/abandoned recipients
              expired.push(item);
              continue;
            }
            if (age >= CLOUDINARY_DELIVERED_GRACE_MS) {
              const msg = await db.messages.where("clientMsgId").equals(item.clientMsgId).first().catch(() => null);
              const isGroupItem = Boolean(String(item.chatUid || (msg && msg.chatUid) || "").startsWith("grp_"));
              if (isGroupItem) {
                const grp = await db.contacts.get(item.chatUid || (msg && msg.chatUid)).catch(() => null);
                const otherMembers = (grp && Array.isArray(grp.groupMembers))
                  ? grp.groupMembers.filter((m) => m && m.uid && m.uid !== (state.user && state.user.uid))
                  : [];
                const deliveredSet = new Set([
                  ...(Array.isArray(msg && msg.deliveredTo) ? msg.deliveredTo : []),
                  ...(Array.isArray(msg && msg.seenBy) ? msg.seenBy.map((s) => (typeof s === "string" ? s : (s && s.uid))) : [])
                ].filter(Boolean));
                const allGroupMembersGotIt = otherMembers.length > 0 && otherMembers.every((m) => deliveredSet.has(m.uid));
                // Only clean group photos once every member received them (+6h grace) or after 24h fallback
                if (allGroupMembersGotIt || age >= 24 * 60 * 60 * 1000) {
                  expired.push(item);
                }
              } else {
                const isIncoming = Boolean(msg && state.user && msg.senderUid !== state.user.uid);
                const isDeliveredOrSeen = Boolean(msg && (msg.status === "delivered" || msg.status === "seen"));
                if (isIncoming || isDeliveredOrSeen) {
                  expired.push(item);
                }
              }
            }
          }
          if (expired.length === 0) return;

          const publicIds = expired.slice(0, 25).map((i) => i.cloudinaryPublicId);
          const res = await fetch("/api/cloudinary-delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicIds })
          });
          if (!res.ok) return;
          const data = await res.json().catch(() => ({}));
          if (Array.isArray(data.deleted) && data.deleted.length > 0) {
            const deletedSet = new Set(data.deleted);
            for (const item of expired) {
              if (deletedSet.has(item.cloudinaryPublicId)) {
                await db.mediaBlobs.update(item.clientMsgId, { cloudinaryDeleted: true }).catch(() => {});
              }
            }
          }
        } catch {}
      }

      window.runCloudinary6hMaintenance = runCloudinary6hMaintenance;

      async function refreshLocalPhotoCacheSub() {
        const sub = document.getElementById("settings-photo-cache-sub");
        if (!sub || !db || !db.mediaBlobs) return;
        try {
          const all = await db.mediaBlobs.toArray();
          const withBlob = all.filter((r) => r && r.blob && r.blob.size > 0 && !r.isVoice && !(r.mimeType || "").startsWith("audio/"));
          const totalBytes = withBlob.reduce((sum, r) => sum + (r.blob.size || 0), 0);
          const mb = (totalBytes / (1024 * 1024)).toFixed(1);
          sub.textContent = withBlob.length > 0
            ? `${mb} MB · ${withBlob.length} ${withBlob.length === 1 ? "photo" : "photos"} cached locally (chats stay safe)`
            : "0 MB · No locally cached photos (chats stay safe)";
        } catch {}
      }
      window.refreshLocalPhotoCacheSub = refreshLocalPhotoCacheSub;

      const btnClearPhotoCache = document.getElementById("btn-clear-photo-cache");
      if (btnClearPhotoCache) {
        btnClearPhotoCache.addEventListener("click", async () => {
          if (!db || !db.mediaBlobs) return;
          try {
            const all = await db.mediaBlobs.toArray();
            const withBlob = all.filter((r) => r && r.blob && r.blob.size > 0 && !r.isVoice && !(r.mimeType || "").startsWith("audio/"));
            if (withBlob.length === 0) {
              showToast("Local photo cache is already empty.");
              refreshLocalPhotoCacheSub();
              return;
            }
            const totalBytes = withBlob.reduce((sum, r) => sum + (r.blob.size || 0), 0);
            const mb = (totalBytes / (1024 * 1024)).toFixed(1);
            const ok = window.confirm(`Clear ${withBlob.length} locally cached photos (${mb} MB)?\n\nYour text chats and photos saved to Drive will stay 100% safe.`);
            if (!ok) return;
            for (const rec of withBlob) {
              // Keep driveFileId metadata if saved to Drive, just strip the heavy local blob!
              if (rec.driveFileId) {
                await db.mediaBlobs.update(rec.clientMsgId, { blob: null }).catch(() => {});
              } else {
                await db.mediaBlobs.delete(rec.clientMsgId).catch(() => {});
              }
            }
            for (const url of mediaObjectUrlCache.values()) {
              try { URL.revokeObjectURL(url); } catch {}
            }
            mediaObjectUrlCache.clear();
            await refreshLocalPhotoCacheSub();
            if (typeof updateDbStats === "function") updateDbStats().catch(() => {});
            showToast(`Local photo cache cleared! Freed ${mb} MB.`);
          } catch {
            showToast("Could not clear photo cache.");
          }
        });
      }
      // Refresh photo cache size whenever Settings opens
      const settingsBtnRef = document.getElementById("btn-settings");
      if (settingsBtnRef) {
        settingsBtnRef.addEventListener("click", () => {
          refreshLocalPhotoCacheSub().catch(() => {});
        });
      }
      setTimeout(() => refreshLocalPhotoCacheSub().catch(() => {}), 1500);

      // Purge ONLY niribili-media-* photo files from user's own Google Drive appDataFolder (keeps all text chat backups 100% safe!)
      async function purgeDrivePhotoBackups(silent = false) {
        if (typeof getDriveBearerToken !== "function") return 0;
        const token = await getDriveBearerToken().catch(() => "");
        if (!token) {
          if (!silent) showToast("Connect Google Drive in Settings first.");
          return 0;
        }
        let deletedCount = 0;
        let pageToken = "";
        try {
          do {
            const q = encodeURIComponent("name contains 'niribili-media-' and trashed = false");
            const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&pageSize=100&fields=nextPageToken,files(id,name)` + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
            const resp = await fetch(url, { headers: { Authorization: "Bearer " + token } });
            if (!resp.ok) break;
            const data = await resp.json().catch(() => ({}));
            const files = Array.isArray(data.files) ? data.files : [];
            for (const f of files) {
              if (!f || !f.id) continue;
              const delRes = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}`, {
                method: "DELETE",
                headers: { Authorization: "Bearer " + token }
              }).catch(() => null);
              if (delRes && (delRes.ok || delRes.status === 204 || delRes.status === 404)) {
                deletedCount++;
              }
            }
            pageToken = data.nextPageToken || "";
          } while (pageToken);

          // Clear stale driveFileId flags locally so UI reflects Drive is now photo-free
          if (db && db.mediaBlobs) {
            const allM = await db.mediaBlobs.toArray().catch(() => []);
            for (const rec of allM) {
              if (rec && rec.driveFileId) {
                await db.mediaBlobs.update(rec.clientMsgId, { driveFileId: "" }).catch(() => {});
              }
            }
          }
          if (db && db.messages) {
            await db.messages.toCollection().modify((m) => {
              if (m && m.driveFileId) m.driveFileId = "";
            }).catch(() => {});
          }
          if (typeof refreshDrivePhotoBackupUI === "function") refreshDrivePhotoBackupUI();
          if (!silent) {
            showToast(deletedCount > 0
              ? `Removed ${deletedCount} photo backup(s) from Google Drive. Text chats are safe!`
              : "No photo backups found on Google Drive.");
          }
        } catch {
          if (!silent) showToast("Could not clean Drive photo backups right now.");
        }
        return deletedCount;
      }
      window.purgeDrivePhotoBackups = purgeDrivePhotoBackups;

      /* =========================================================================
         VOICE NOTE SYSTEM (Local-First Opus, Zero Cloudinary, Up to 10m Auto-Chunk)
         ========================================================================= */
      (function initNiribiliVoiceNotes() {
        const MAX_VOICE_SECONDS = 600; // Up to 10 minutes (auto-chunked over RTDB if > 260 KB)
        const CHUNK_SIZE_CHARS = 180000; // ~180 KB Base64 per RTDB chunk for smooth weak-net delivery

        const btnMic = document.getElementById("btn-voice-record");
        const btnSend = document.getElementById("btn-send");
        const btnAttach = document.getElementById("btn-attach-photo");
        const composerInput = document.getElementById("composer-input");
        const vrBar = document.getElementById("voice-recorder-bar");
        const btnVrCancel = document.getElementById("btn-vr-cancel");
        const btnVrStopPreview = document.getElementById("btn-vr-stop-preview");
        const vrStopIcon = document.getElementById("vr-stop-icon");
        const btnVrSend = document.getElementById("btn-vr-send");
        const vrRecDot = document.getElementById("vr-rec-dot");
        const vrTimerEl = document.getElementById("vr-timer");
        const vrLiveBarsEl = document.getElementById("vr-live-bars");
        const btnVrAnc = document.getElementById("btn-vr-anc");
        const ANC_STORAGE_KEY = "niribili_voice_anc_v1";
        let ancEnabled = localStorage.getItem(ANC_STORAGE_KEY) !== "0";
        function applyLiveAncRouting() {
          if (!audioCtx || !wetGainNode || !rawGainNode) return;
          const tNow = audioCtx.currentTime;
          wetGainNode.gain.setTargetAtTime(ancEnabled ? 1.0 : 0.0, tNow, 0.02);
          rawGainNode.gain.setTargetAtTime(ancEnabled ? 0.0 : 1.0, tNow, 0.02);
          if (isRecordingActive) recUsedAnc = ancEnabled;
        }
        function syncAncPillUI() {
          if (!btnVrAnc) return;
          btnVrAnc.classList.toggle("is-off", !ancEnabled);
          btnVrAnc.title = ancEnabled
            ? "Studio Voice Pro (Anti-Echo + Far-Field Boost): ON"
            : "Studio Voice Pro: OFF (Raw Mic)";
        }
        syncAncPillUI();
        if (btnVrAnc) {
          btnVrAnc.addEventListener("click", (e) => {
            e.stopPropagation();
            ancEnabled = !ancEnabled;
            try { localStorage.setItem(ANC_STORAGE_KEY, ancEnabled ? "1" : "0"); } catch {}
            syncAncPillUI();
            applyLiveAncRouting();
            showToast(ancEnabled ? "Studio Anti-Echo & Far-Field Boost enabled" : "Studio Voice DSP off (Raw Mic)");
          });
        }

        // Build 18 live visualizer bars
        const liveBars = [];
        if (vrLiveBarsEl) {
          vrLiveBarsEl.innerHTML = "";
          for (let i = 0; i < 18; i++) {
            const b = document.createElement("span");
            b.className = "vr-live-bar";
            vrLiveBarsEl.appendChild(b);
            liveBars.push(b);
          }
        }

        function formatVoiceDuration(sec) {
          const s = Math.max(0, Math.round(Number(sec) || 0));
          const m = Math.floor(s / 60);
          const r = s % 60;
          return `${m}:${String(r).padStart(2, "0")}`;
        }

        function syncMicVsSendButton() {
          if (!btnMic || !btnSend || !composerInput) return;
          if (vrBar && !vrBar.classList.contains("hidden")) return;
          const hasPendingPhoto = typeof window.hasPendingChatPhoto === "function" && window.hasPendingChatPhoto();
          const hasContent = Boolean((composerInput.value || "").trim()) || Boolean(state.editingMsg) || hasPendingPhoto;
          btnMic.classList.toggle("hidden", hasContent);
          btnSend.classList.toggle("hidden", !hasContent);
        }
        window.syncMicVsSendButton = syncMicVsSendButton;

        if (composerInput) {
          composerInput.addEventListener("input", syncMicVsSendButton);
          composerInput.addEventListener("change", syncMicVsSendButton);
          const composerFormEl = document.getElementById("composer-form");
          if (composerFormEl) {
            composerFormEl.addEventListener("submit", () => setTimeout(syncMicVsSendButton, 40));
          }
        }
        syncMicVsSendButton();

        // Recording state
        let mediaStream = null;
        let processedStream = null;
        let mediaRecorder = null;
        let audioCtx = null;
        let preAnalyser = null;
        let postAnalyser = null;
        let levelerGainNode = null;
        let wetGainNode = null;
        let rawGainNode = null;
        let dspInterval = 0;
        let vizRaf = 0;
        let timerInterval = 0;
        let recordedChunks = [];
        let recordedBlob = null;
        let recordedMime = "audio/webm";
        let recordedPeaks = [];
        let recStartTs = 0;
        let recDurationSec = 0;
        let recUsedAnc = true;
        let isStartingRec = false;
        let isRecordingActive = false;
        let isPreviewMode = false;
        let previewAudio = null;
        let previewUrl = "";
        let sendAfterStop = false;

        function pickBestVoiceMime() {
          const candidates = [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/mp4;codecs=mp4a.40.2",
            "audio/mp4",
            "audio/ogg;codecs=opus"
          ];
          if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
            return "";
          }
          for (const c of candidates) {
            try { if (MediaRecorder.isTypeSupported(c)) return c; } catch {}
          }
          return "";
        }

        function stopStreamAndViz() {
          window.__niribiliVoiceRecordingActive = false;
          if (typeof window.clearMyRecording === "function") {
            window.clearMyRecording(false);
          }
          if (vizRaf) { cancelAnimationFrame(vizRaf); vizRaf = 0; }
          if (dspInterval) { clearInterval(dspInterval); dspInterval = 0; }
          if (timerInterval) { clearInterval(timerInterval); timerInterval = 0; }
          levelerGainNode = null;
          wetGainNode = null;
          rawGainNode = null;
          preAnalyser = null;
          postAnalyser = null;
          if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
          if (processedStream) {
            try { processedStream.getTracks().forEach((t) => t.stop()); } catch {}
            processedStream = null;
          }
          if (mediaStream) {
            try { mediaStream.getTracks().forEach((t) => t.stop()); } catch {}
            mediaStream = null;
          }
        }

        let previewRaf = 0;
        function stopPreviewRaf() {
          if (previewRaf) { cancelAnimationFrame(previewRaf); previewRaf = 0; }
        }
        function resetPreviewBarsVisual() {
          for (let i = 0; i < liveBars.length; i++) {
            liveBars[i].classList.remove("is-preview-played", "is-preview-unplayed");
            liveBars[i].style.transform = "";
          }
        }
        function stopPreviewPlayback() {
          stopPreviewRaf();
          if (previewAudio) {
            try { previewAudio.pause(); } catch {}
            previewAudio = null;
          }
          if (previewUrl) {
            try { URL.revokeObjectURL(previewUrl); } catch {}
            previewUrl = "";
          }
          resetPreviewBarsVisual();
        }

        function showNormalComposer() {
          stopStreamAndViz();
          stopPreviewPlayback();
          isRecordingActive = false;
          isPreviewMode = false;
          sendAfterStop = false;
          recordedChunks = [];
          recordedBlob = null;
          recordedPeaks = [];
          recDurationSec = 0;
          if (vrBar) vrBar.classList.add("hidden");
          if (btnAttach) btnAttach.classList.remove("hidden");
          if (composerInput) composerInput.classList.remove("hidden");
          syncMicVsSendButton();
        }

        function showRecorderUI() {
          if (btnAttach) btnAttach.classList.add("hidden");
          if (composerInput) composerInput.classList.add("hidden");
          if (btnMic) btnMic.classList.add("hidden");
          if (btnSend) btnSend.classList.add("hidden");
          if (vrBar) vrBar.classList.remove("hidden");
          if (vrRecDot) vrRecDot.classList.remove("is-paused");
          if (vrTimerEl) vrTimerEl.textContent = "0:00";
          if (vrStopIcon) vrStopIcon.innerHTML = `<rect x="6" y="6" width="12" height="12" rx="2.5"></rect>`;
          if (btnVrStopPreview) btnVrStopPreview.title = "Stop & preview";
        }

        function normalizePeaks(rawPeaks, targetCount = 24) {
          if (!Array.isArray(rawPeaks) || rawPeaks.length === 0) {
            return Array.from({ length: targetCount }, (_, i) => Number((0.28 + 0.45 * Math.abs(Math.sin(i * 0.7))).toFixed(2)));
          }
          const out = [];
          const step = rawPeaks.length / targetCount;
          for (let i = 0; i < targetCount; i++) {
            const start = Math.floor(i * step);
            const end = Math.max(start + 1, Math.floor((i + 1) * step));
            let sum = 0;
            for (let j = start; j < end && j < rawPeaks.length; j++) sum += rawPeaks[j];
            const avg = sum / Math.max(1, end - start);
            out.push(Number(Math.max(0.14, Math.min(1, avg)).toFixed(2)));
          }
          return out;
        }

        function blobToBase64(blob) {
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const str = String(reader.result || "");
              const comma = str.indexOf(",");
              resolve(comma >= 0 ? str.slice(comma + 1) : str);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        }

        function base64ToBlob(base64, mimeType) {
          const bin = atob(base64);
          const len = bin.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
          return new Blob([bytes], { type: mimeType || "audio/webm" });
        }

        async function startVoiceRecording() {
          if (!state.activeChatUid || !state.user || isStartingRec || isRecordingActive) return;
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
            showToast("Voice recording is not supported in this browser.");
            return;
          }
          // Immediately pause any playing audio/video & suppress pings so speaker audio never leaks into mic
          if (activeVoiceAudio && typeof activeVoiceResetFn === "function") {
            activeVoiceResetFn();
          }
          stopPreviewPlayback();
          try {
            document.querySelectorAll("audio, video").forEach((el) => {
              if (!el.paused) { try { el.pause(); } catch {} }
            });
          } catch {}
          isStartingRec = true;
          window.__niribiliVoiceRecordingActive = true;

          // Pre-warm AudioContext synchronously inside user click gesture (prevents iOS Safari silent-suspend bug)
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            try {
              audioCtx = new AC({ latencyHint: "interactive" });
            } catch {
              try { audioCtx = new AC(); } catch { audioCtx = null; }
            }
            if (audioCtx && audioCtx.state === "suspended") {
              audioCtx.resume().catch(() => {});
            }
          }

          // Capture clean full-band mic audio:
          // - echoCancellation: false prevents Android VOICE_COMMUNICATION call-mode DSP (which causes hollow echo & near-field gating)
          // - autoGainControl: false when Studio DSP is active so browser AGC never pumps up room echo between words
          // - noiseSuppression: true keeps gentle native stationary-noise reduction (fan/AC/hum)
          try {
            try {
              mediaStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                  echoCancellation: false,
                  noiseSuppression: true,
                  autoGainControl: !ancEnabled,
                  channelCount: { ideal: 1 },
                  sampleRate: { ideal: 48000 }
                }
              });
            } catch {
              try {
                mediaStream = await navigator.mediaDevices.getUserMedia({
                  audio: {
                    echoCancellation: false,
                    noiseSuppression: true,
                    autoGainControl: !ancEnabled
                  }
                });
              } catch {
                mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
              }
            }
          } catch {
            isStartingRec = false;
            window.__niribiliVoiceRecordingActive = false;
            if (audioCtx) { try { audioCtx.close(); } catch {} audioCtx = null; }
            showToast("Microphone permission denied.");
            return;
          }

          recordedChunks = [];
          recordedBlob = null;
          recordedPeaks = [];
          recDurationSec = 0;
          recUsedAnc = ancEnabled;
          isRecordingActive = true;
          isPreviewMode = false;
          sendAfterStop = false;

          // Build Studio Voice Pro DSP pipeline (Anti-Echo De-Reverb + Far-Field Smart Auto-Leveler, 0% speaker feedback)
          let streamToRecord = mediaStream;
          try {
            if (audioCtx) {
              if (audioCtx.state === "suspended") {
                await audioCtx.resume().catch(() => {});
              }
              const srcNode = audioCtx.createMediaStreamSource(mediaStream);

              preAnalyser = audioCtx.createAnalyser();
              preAnalyser.fftSize = 512;
              preAnalyser.smoothingTimeConstant = 0.2;

              postAnalyser = audioCtx.createAnalyser();
              postAnalyser.fftSize = 256;
              postAnalyser.smoothingTimeConstant = 0.18;

              if (typeof audioCtx.createMediaStreamDestination === "function") {
                // 1. Sub-bass & rumble high-pass (95 Hz): strips fan/AC/handling thump while keeping warm vocal body
                const hp = audioCtx.createBiquadFilter();
                hp.type = "highpass";
                hp.frequency.value = 95;
                hp.Q.value = 0.707;

                // 2. Room-echo & boxiness notch (-3.0 dB @ 320 Hz): cuts concrete/tile room resonance
                const roomNotch = audioCtx.createBiquadFilter();
                roomNotch.type = "peaking";
                roomNotch.frequency.value = 320;
                roomNotch.Q.value = 1.2;
                roomNotch.gain.value = -3.0;

                // 3. Low-mid early reflection cleanup (-1.8 dB @ 580 Hz): removes hollow/cardboard room reflections
                const lowMidClean = audioCtx.createBiquadFilter();
                lowMidClean.type = "peaking";
                lowMidClean.frequency.value = 580;
                lowMidClean.Q.value = 1.4;
                lowMidClean.gain.value = -1.8;

                // 4. Far-field vocal intelligibility presence (+2.4 dB @ 2.8 kHz): makes distant speech crisp & clear
                const vocalPresence = audioCtx.createBiquadFilter();
                vocalPresence.type = "peaking";
                vocalPresence.frequency.value = 2800;
                vocalPresence.Q.value = 1.0;
                vocalPresence.gain.value = 2.4;

                // 5. Slapback echo & sibilance high-shelf (-2.5 dB above 6.2 kHz)
                const deEchoShelf = audioCtx.createBiquadFilter();
                deEchoShelf.type = "highshelf";
                deEchoShelf.frequency.value = 6200;
                deEchoShelf.gain.value = -2.5;

                // 6. Clean low-pass (8.5 kHz): removes metallic high-frequency wall reflections & mic hiss
                const lp = audioCtx.createBiquadFilter();
                lp.type = "lowpass";
                lp.frequency.value = 8500;
                lp.Q.value = 0.707;

                // 7. Smart Far-Field Speech Auto-Leveler + Soft De-Reverb Downward Expander
                levelerGainNode = audioCtx.createGain();
                levelerGainNode.gain.value = 1.6;

                // 8. Smooth Broadcast Vocal Compressor (levels near & far voices evenly)
                const vocalComp = audioCtx.createDynamicsCompressor();
                vocalComp.threshold.value = -22;
                vocalComp.knee.value = 14;
                vocalComp.ratio.value = 2.6;
                vocalComp.attack.value = 0.008;
                vocalComp.release.value = 0.18;

                // 9. Transparent Peak Safety Limiter (prevents distortion on sudden loud/close speech)
                const safetyLimiter = audioCtx.createDynamicsCompressor();
                safetyLimiter.threshold.value = -3;
                safetyLimiter.knee.value = 2;
                safetyLimiter.ratio.value = 12;
                safetyLimiter.attack.value = 0.002;
                safetyLimiter.release.value = 0.06;

                // Live crossfade wet (Studio DSP) vs dry (Raw Mic) so toggling ANC mid-recording works seamlessly
                wetGainNode = audioCtx.createGain();
                wetGainNode.gain.value = ancEnabled ? 1.0 : 0.0;
                rawGainNode = audioCtx.createGain();
                rawGainNode.gain.value = ancEnabled ? 0.0 : 1.0;
                const masterMix = audioCtx.createGain();
                masterMix.gain.value = 1.0;

                const dest = audioCtx.createMediaStreamDestination();

                // Studio DSP path
                srcNode.connect(hp);
                hp.connect(roomNotch);
                roomNotch.connect(lowMidClean);
                lowMidClean.connect(vocalPresence);
                vocalPresence.connect(deEchoShelf);
                deEchoShelf.connect(lp);
                lp.connect(preAnalyser);
                lp.connect(levelerGainNode);
                levelerGainNode.connect(vocalComp);
                vocalComp.connect(safetyLimiter);
                safetyLimiter.connect(wetGainNode);
                wetGainNode.connect(masterMix);

                // Raw bypass path
                srcNode.connect(rawGainNode);
                rawGainNode.connect(masterMix);

                // Master output -> post-leveler visualizer + MediaRecorder destination (never audioCtx.destination!)
                masterMix.connect(postAnalyser);
                masterMix.connect(dest);

                if (dest.stream && dest.stream.getAudioTracks().length > 0) {
                  processedStream = dest.stream;
                  streamToRecord = processedStream;
                }
              } else {
                srcNode.connect(postAnalyser);
              }
            }
          } catch {
            streamToRecord = mediaStream;
          }

          const chosenMime = pickBestVoiceMime();
          recordedMime = chosenMime || "audio/webm";
          const opts = { audioBitsPerSecond: 48000 };
          if (chosenMime) opts.mimeType = chosenMime;

          try {
            mediaRecorder = new MediaRecorder(streamToRecord, opts);
          } catch {
            try {
              mediaRecorder = new MediaRecorder(mediaStream, opts);
            } catch {
              mediaRecorder = new MediaRecorder(mediaStream);
              recordedMime = mediaRecorder.mimeType || "audio/webm";
            }
          }

          mediaRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
          };

          mediaRecorder.onstop = async () => {
            stopStreamAndViz();
            isRecordingActive = false;
            isStartingRec = false;
            const blob = new Blob(recordedChunks, { type: recordedMime || "audio/webm" });
            recordedBlob = blob;
            const exactSec = Number(Math.max(0.4, (Date.now() - recStartTs) / 1000).toFixed(2));
            recDurationSec = exactSec;
            const finalPeaks = normalizePeaks(recordedPeaks, 24);

            if (sendAfterStop) {
              showNormalComposer();
              if (blob.size > 0) {
                await sendVoiceNoteBlob(blob, recordedMime, exactSec, finalPeaks, recUsedAnc);
              }
              return;
            }

            // Enter Preview Mode so user can listen & scrub before sending
            isPreviewMode = true;
            if (vrRecDot) vrRecDot.classList.add("is-paused");
            if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(exactSec);
            if (vrStopIcon) vrStopIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
            if (btnVrStopPreview) btnVrStopPreview.title = "Play preview";
            liveBars.forEach((b, idx) => {
              const p = finalPeaks[Math.min(finalPeaks.length - 1, Math.floor((idx / liveBars.length) * finalPeaks.length))] || 0.3;
              b.style.height = `${Math.max(4, Math.round(p * 22))}px`;
              b.style.transform = "";
              b.classList.remove("is-preview-played");
              b.classList.add("is-preview-unplayed");
            });
          };

          showRecorderUI();
          syncAncPillUI();
          resetPreviewBarsVisual();
          recStartTs = Date.now();
          mediaRecorder.start(250);
          if (typeof window.signalMyRecording === "function") {
            window.signalMyRecording(state.activeChatUid);
          }
          isStartingRec = false;

          // Dedicated 40Hz DSP loop (independent of rAF throttling on mobile):
          // Far-field speech auto-leveling + gentle de-reverb downward expansion (NEVER mutes distant voices!)
          if (preAnalyser && levelerGainNode && audioCtx) {
            const preTimeData = new Uint8Array(preAnalyser.fftSize);
            const preFreqData = new Uint8Array(preAnalyser.frequencyBinCount);
            const sampleRate = audioCtx.sampleRate || 48000;
            const binHz = sampleRate / preAnalyser.fftSize;
            const speechBinStart = Math.max(1, Math.floor(300 / binHz));
            const speechBinEnd = Math.min(preFreqData.length - 1, Math.ceil(3400 / binHz));

            let noiseFloor = 0.003;
            let speechGain = 1.8;
            let lastSpeechTs = performance.now();
            const TARGET_SPEECH_RMS = 0.11;
            const MAX_FAR_FIELD_GAIN = 5.5; // +14.8 dB boost for distant voices
            const SILENCE_FLOOR_GAIN = 0.24; // -12.4 dB gentle de-reverb floor (never dead-mutes soft speech)
            const SPEECH_HOLD_MS = 220;

            dspInterval = setInterval(() => {
              if (!isRecordingActive || !preAnalyser || !levelerGainNode || !audioCtx) return;
              preAnalyser.getByteTimeDomainData(preTimeData);
              preAnalyser.getByteFrequencyData(preFreqData);

              let sqSum = 0;
              for (let i = 0; i < preTimeData.length; i++) {
                const v = (preTimeData[i] - 128) / 128;
                sqSum += v * v;
              }
              const rms = Math.sqrt(sqSum / preTimeData.length);

              let speechSum = 0;
              let speechBins = 0;
              for (let b = speechBinStart; b <= speechBinEnd; b++) {
                speechSum += preFreqData[b] || 0;
                speechBins++;
              }
              const speechBandNorm = speechBins > 0 ? (speechSum / (speechBins * 255)) : 0;

              // Conservative noise floor tracking (capped low so loud speech never locks out quiet/far speech)
              if (rms < noiseFloor * 1.35) {
                noiseFloor = noiseFloor * 0.90 + rms * 0.10;
              } else if (rms < 0.024) {
                noiseFloor = Math.min(0.016, noiseFloor * 0.996 + rms * 0.004);
              }
              noiseFloor = Math.max(0.0012, Math.min(0.016, noiseFloor));

              const speechRmsThreshold = Math.max(0.0035, noiseFloor * 1.55);
              const isVoiceActive = (rms > speechRmsThreshold) || (speechBandNorm > 0.085 && rms > 0.0022);
              const now = performance.now();
              const tNow = audioCtx.currentTime;

              if (isVoiceActive) {
                lastSpeechTs = now;
                const desiredGain = Math.min(MAX_FAR_FIELD_GAIN, Math.max(1.0, TARGET_SPEECH_RMS / Math.max(0.006, rms)));
                speechGain = speechGain * 0.86 + desiredGain * 0.14;
                levelerGainNode.gain.setTargetAtTime(speechGain, tNow, 0.015);
              } else if (now - lastSpeechTs <= SPEECH_HOLD_MS) {
                // Natural post-syllable hold: softly ease room reverb tails while preserving word endings
                levelerGainNode.gain.setTargetAtTime(Math.max(SILENCE_FLOOR_GAIN, speechGain * 0.72), tNow, 0.035);
              } else {
                // Freeze/relax upward boost during silence and smoothly duck ambient room noise & echo tails
                speechGain = speechGain * 0.985 + 1.8 * 0.015;
                levelerGainNode.gain.setTargetAtTime(SILENCE_FLOOR_GAIN, tNow, 0.09);
              }
            }, 25);
          }

          // Smooth post-leveler real-time waveform visualizer (responsive even for far-field speech)
          const vizAnalyser = postAnalyser || preAnalyser;
          if (vizAnalyser) {
            const freqData = new Uint8Array(vizAnalyser.frequencyBinCount);
            const timeData = new Uint8Array(vizAnalyser.fftSize);
            let lastPeakSample = 0;
            const tickViz = () => {
              if (!isRecordingActive || !vizAnalyser) return;
              vizAnalyser.getByteTimeDomainData(timeData);
              vizAnalyser.getByteFrequencyData(freqData);
              let sqSum = 0;
              for (let i = 0; i < timeData.length; i++) {
                const v = (timeData[i] - 128) / 128;
                sqSum += v * v;
              }
              const rms = Math.sqrt(sqSum / timeData.length);
              const now = performance.now();

              const rmsBoost = Math.min(1, Math.pow(rms * 4.5, 0.68));
              if (now - lastPeakSample > 55) {
                recordedPeaks.push(Math.max(0.12, rmsBoost));
                lastPeakSample = now;
              }
              const barCount = liveBars.length;
              for (let i = 0; i < barCount; i++) {
                const binIdx = 1 + Math.floor((i / Math.max(1, barCount - 1)) * 24);
                const freqNorm = Math.min(1, (freqData[binIdx] || 0) / 185);
                const centerWeight = 0.78 + 0.22 * Math.sin((i / Math.max(1, barCount - 1)) * Math.PI);
                const level = Math.min(1, (freqNorm * 0.58 + rmsBoost * 0.62) * centerWeight);
                const h = Math.max(4, Math.min(22, Math.round(4 + Math.pow(level, 0.8) * 18)));
                liveBars[i].style.height = `${h}px`;
              }
              vizRaf = requestAnimationFrame(tickViz);
            };
            vizRaf = requestAnimationFrame(tickViz);
          }

          timerInterval = setInterval(() => {
            const sec = Math.floor((Date.now() - recStartTs) / 1000);
            if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(sec);
            if (sec >= MAX_VOICE_SECONDS) {
              showToast("Max 10-minute voice note reached. Ready to send!");
              if (mediaRecorder && mediaRecorder.state === "recording") {
                sendAfterStop = false;
                mediaRecorder.stop();
              }
            }
          }, 250);
        }

        async function sendVoiceNoteBlob(blob, mimeType, durationSec, peaks, usedAnc = true) {
          const receiverUid = state.activeChatUid;
          if (!receiverUid || !state.user || !blob || blob.size === 0) return;

          const clientMsgId = makeClientId();
          const timestamp = getMonotonicChatTimestamp(receiverUid);
          const isSavedChat = receiverUid === SAVED_CHAT_UID;
          const isGroup = String(receiverUid).startsWith("grp_");
          const summaryText = `Voice note · ${formatVoiceDuration(durationSec)}`;
          const activeReply = state.replyingToMsg || state.replyingTo || null;
          const replyPayload = activeReply ? {
            clientMsgId: activeReply.clientMsgId || "",
            senderUid: activeReply.senderUid || "",
            senderName: activeReply.senderName || "",
            text: activeReply.text || ""
          } : null;
          cancelReplyingToMessage();

          // 1. Save locally in IndexedDB immediately (zero Cloudinary!)
          await saveLocalMediaBlob({
            clientMsgId,
            ownerUid: state.user.uid || "",
            chatUid: receiverUid,
            blob,
            mimeType: mimeType || "audio/webm",
            isVoice: true,
            createdAt: timestamp,
            driveFileId: "",
            cloudinaryPublicId: "",
            cloudinaryDeleted: true
          });

          const msgRecord = {
            clientMsgId,
            chatUid: receiverUid,
            senderUid: state.user.uid,
            senderName: state.user.displayName || state.user.username || "You",
            senderUsername: state.user.username || "",
            senderPhoto: state.user.photoURL || "",
            type: "voice",
            mediaType: "voice",
            text: summaryText,
            voiceDuration: durationSec,
            voiceMime: mimeType || "audio/webm",
            voicePeaks: peaks,
            voiceAnc: Boolean(usedAnc),
            timestamp,
            status: isSavedChat || state.mode !== "firebase" ? "sent" : "sending",
            reactions: {},
            replyTo: replyPayload
          };

          await db.messages.add(msgRecord);
          await db.contacts.update(receiverUid, {
            lastMessage: (isSavedChat ? "Note: " : "You: ") + summaryText,
            lastMessageAt: timestamp,
            lastMsgFromMe: true,
            lastOutStatus: msgRecord.status
          });
          await refreshContacts();
          if (state.activeChatUid === receiverUid) {
            await loadMessages(receiverUid);
          }

          if (isSavedChat || state.mode !== "firebase" || !state.firebase) {
            return;
          }

          try {
            const b64 = await blobToBase64(blob);
            const { rtdb, ref, set, push, serverTimestamp } = state.firebase;

            const writeInboxKeyReliable = async (targetUid, keyName, payloadObj) => {
              const safeKey = String(keyName || ("v_" + makeClientId())).replace(/[.#$\[\]\/]/g, "_").slice(0, 72);
              const writeViaRest = async () => {
                const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
                const curUser = state.firebase && state.firebase.auth && state.firebase.auth.currentUser;
                if (!dbUrl || !curUser) throw new Error("No REST auth");
                const token = await curUser.getIdToken(false);
                const url = `${dbUrl.replace(/\/+$/, "")}/inbox/${encodeURIComponent(targetUid)}/${encodeURIComponent(safeKey)}.json?auth=${encodeURIComponent(token)}`;
                const restBody = { ...payloadObj };
                if (restBody.serverTs && typeof restBody.serverTs === "object") {
                  restBody.serverTs = { ".sv": "timestamp" };
                }
                const res = await fetch(url, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(restBody)
                });
                if (!res.ok) throw new Error("Voice REST HTTP " + res.status);
                return true;
              };

              const writeViaWs = async () => {
                if (typeof set === "function") {
                  await set(ref(rtdb, `inbox/${targetUid}/${safeKey}`), payloadObj);
                } else {
                  await push(ref(rtdb, `inbox/${targetUid}`), payloadObj);
                }
                return true;
              };

              // Race WebSocket write with 6.5s timeout; fall back to HTTPS REST PUT if WS is sleepy
              try {
                await Promise.race([
                  writeViaWs(),
                  new Promise((_, rej) => setTimeout(() => rej(new Error("WS timeout")), 6500))
                ]);
              } catch {
                await writeViaRest();
              }
            };

            const deliverToSingleUid = async (targetUid, groupIdForEnvelope = "") => {
              const baseMeta = {
                clientMsgId,
                senderUid: state.user.uid || "",
                senderUsername: state.user.username || "",
                senderName: state.user.displayName || state.user.username || "User",
                senderPhoto: state.user.photoURL || "",
                mediaType: "voice",
                text: summaryText,
                voiceDuration: Number(durationSec || 0),
                voiceMime: mimeType || "audio/webm",
                voicePeaks: Array.isArray(peaks) ? peaks : [],
                voiceAnc: Boolean(usedAnc),
                timestamp,
                serverTs: typeof serverTimestamp === "function" ? serverTimestamp() : timestamp
              };
              if (replyPayload) baseMeta.replyTo = replyPayload;
              if (groupIdForEnvelope) {
                baseMeta.type = "group_msg";
                baseMeta.groupId = groupIdForEnvelope;
              }
              // Note: For 1-on-1 voice notes we intentionally omit `type` (using `mediaType: "voice"`)
              // so BOTH updated and unrefreshed/cached clients deliver the message instead of dropping it.

              if (b64.length <= CHUNK_SIZE_CHARS) {
                await writeInboxKeyReliable(targetUid, `v_${clientMsgId}`, { ...baseMeta, voiceData: b64 });
              } else {
                // Auto-chunk long voice notes (2–10 min) so weak mobile data never drops them
                const totalChunks = Math.ceil(b64.length / CHUNK_SIZE_CHARS);
                for (let ci = 0; ci < totalChunks; ci++) {
                  const chunkData = b64.slice(ci * CHUNK_SIZE_CHARS, (ci + 1) * CHUNK_SIZE_CHARS);
                  const chunkPayload = {
                    type: "voice_chunk",
                    clientMsgId,
                    chunkIndex: ci,
                    totalChunks,
                    chunkData,
                    senderUid: state.user.uid || "",
                    timestamp
                  };
                  if (ci === 0) chunkPayload.meta = baseMeta;
                  await writeInboxKeyReliable(targetUid, `vc_${clientMsgId}_${ci}`, chunkPayload);
                }
              }
            };

            if (isGroup) {
              const grp = await db.contacts.get(receiverUid);
              const members = grp && Array.isArray(grp.groupMembers) ? grp.groupMembers : [];
              const targets = members.map((m) => m.uid).filter((u) => u && u !== state.user.uid);
              const results = await Promise.allSettled(targets.map((u) => deliverToSingleUid(u, receiverUid)));
              const anySucceeded = results.some((r) => r.status === "fulfilled");
              if (targets.length > 0 && !anySucceeded) {
                throw new Error("All group voice note deliveries failed.");
              }
              if (anySucceeded && typeof triggerBackgroundPush === "function") {
                const grpTitle = (grp && grp.displayName) || "Group";
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                targets.forEach((u) => {
                  Promise.resolve(triggerBackgroundPush(u, grpTitle, summaryText, `grp-${receiverUid}`, receiverUid, {
                    isGroup: true,
                    senderName: senderLabel,
                    timestamp
                  })).catch(() => {});
                });
              }
            } else {
              await deliverToSingleUid(receiverUid, "");
              if (typeof triggerBackgroundPush === "function") {
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                triggerBackgroundPush(receiverUid, senderLabel, summaryText, `chat-${state.user.uid}`, state.user.uid, { timestamp });
              }
            }

            await upgradeMessageStatus(clientMsgId, "sent");
            if (state.activeChatUid === receiverUid) {
              await loadMessages(receiverUid);
            }
          } catch (err) {
            console.error("Voice note send error:", err);
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" });
            showToast("Voice note send failed. Check internet connection.");
            if (state.activeChatUid === receiverUid) await loadMessages(receiverUid);
          }
        }

        // Forward an existing voice note (1-on-1 & Group, auto-chunked + reliable WS/REST fallback)
        window.forwardVoiceNoteToTarget = async function forwardVoiceNoteToTarget(srcMsg, targetUid) {
          if (!srcMsg || !targetUid || !state.user) return;
          const targetContact = await db.contacts.get(targetUid);
          if (!targetContact) return;

          let blobRec = db.mediaBlobs && srcMsg.clientMsgId ? await db.mediaBlobs.get(srcMsg.clientMsgId).catch(() => null) : null;
          if ((!blobRec || !blobRec.blob || blobRec.blob.size === 0) && db.mediaBlobs && srcMsg.origClientMsgId) {
            blobRec = await db.mediaBlobs.get(srcMsg.origClientMsgId).catch(() => null);
          }
          if (!blobRec || !blobRec.blob || blobRec.blob.size === 0) {
            showToast("Voice note audio is not available locally on this device.");
            return;
          }

          const blob = blobRec.blob;
          const mimeType = srcMsg.voiceMime || blobRec.mimeType || blob.type || "audio/webm";
          const durationSec = Number(srcMsg.voiceDuration || 0);
          const peaks = normalizePeaks(srcMsg.voicePeaks, 24);
          const usedAnc = Boolean(srcMsg.voiceAnc);
          const summaryText = (srcMsg.text && String(srcMsg.text).trim()) || `Voice note · ${formatVoiceDuration(durationSec)}`;
          const clientMsgId = makeClientId();
          const timestamp = getMonotonicChatTimestamp(targetUid);
          const isGroup = String(targetUid).startsWith("grp_");

          // 1. Clone audio blob locally under the new forwarded clientMsgId
          await saveLocalMediaBlob({
            clientMsgId,
            ownerUid: state.user.uid || "",
            chatUid: targetUid,
            blob,
            mimeType,
            isVoice: true,
            createdAt: timestamp,
            driveFileId: "",
            cloudinaryPublicId: "",
            cloudinaryDeleted: true
          });

          const msgRecord = {
            clientMsgId,
            chatUid: targetUid,
            senderUid: state.user.uid,
            senderName: state.user.displayName || state.user.username || "You",
            senderUsername: state.user.username || "",
            senderPhoto: state.user.photoURL || "",
            type: "voice",
            mediaType: "voice",
            text: summaryText,
            voiceDuration: durationSec,
            voiceMime: mimeType,
            voicePeaks: peaks,
            voiceAnc: usedAnc,
            timestamp,
            status: state.mode !== "firebase" ? "delivered" : "sending",
            reactions: {},
            forwarded: true
          };

          await db.messages.add(msgRecord);
          await db.contacts.update(targetUid, {
            lastMessage: "Forwarded: " + summaryText,
            lastMessageAt: timestamp,
            lastMsgFromMe: true,
            lastOutStatus: msgRecord.status,
            archived: false
          });
          await refreshContacts();
          if (state.activeChatUid === targetUid) {
            await loadMessages(targetUid);
          }
          await updateDbStats();

          if (state.mode !== "firebase" || !state.firebase) {
            showToast(`Forwarded voice note to ${getContactDisplayName(targetContact)}.`);
            return;
          }

          try {
            const b64 = await blobToBase64(blob);
            const { rtdb, ref, set, push, serverTimestamp } = state.firebase;

            const writeInboxKeyReliable = async (destUid, keyName, payloadObj) => {
              const safeKey = String(keyName || ("vf_" + makeClientId())).replace(/[.#$\[\]\/]/g, "_").slice(0, 72);
              const writeViaRest = async () => {
                const dbUrl = FIREBASE_CONFIG && FIREBASE_CONFIG.databaseURL;
                const curUser = state.firebase && state.firebase.auth && state.firebase.auth.currentUser;
                if (!dbUrl || !curUser) throw new Error("No REST auth");
                const token = await curUser.getIdToken(false);
                const url = `${dbUrl.replace(/\/+$/, "")}/inbox/${encodeURIComponent(destUid)}/${encodeURIComponent(safeKey)}.json?auth=${encodeURIComponent(token)}`;
                const restBody = { ...payloadObj };
                if (restBody.serverTs && typeof restBody.serverTs === "object") {
                  restBody.serverTs = { ".sv": "timestamp" };
                }
                const res = await fetch(url, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(restBody)
                });
                if (!res.ok) throw new Error("Voice Forward REST HTTP " + res.status);
                return true;
              };

              const writeViaWs = async () => {
                if (typeof set === "function") {
                  await set(ref(rtdb, `inbox/${destUid}/${safeKey}`), payloadObj);
                } else {
                  await push(ref(rtdb, `inbox/${destUid}`), payloadObj);
                }
                return true;
              };

              try {
                await Promise.race([
                  writeViaWs(),
                  new Promise((_, rej) => setTimeout(() => rej(new Error("WS timeout")), 6500))
                ]);
              } catch {
                await writeViaRest();
              }
            };

            const deliverForwardedVoice = async (destUid, groupIdForEnvelope = "") => {
              const baseMeta = {
                clientMsgId,
                senderUid: state.user.uid || "",
                senderUsername: state.user.username || "",
                senderName: state.user.displayName || state.user.username || "User",
                senderPhoto: state.user.photoURL || "",
                mediaType: "voice",
                text: summaryText,
                voiceDuration: durationSec,
                voiceMime: mimeType,
                voicePeaks: peaks,
                voiceAnc: usedAnc,
                forwarded: true,
                timestamp,
                serverTs: typeof serverTimestamp === "function" ? serverTimestamp() : timestamp
              };
              if (groupIdForEnvelope) {
                baseMeta.type = "group_msg";
                baseMeta.groupId = groupIdForEnvelope;
              }

              if (b64.length <= CHUNK_SIZE_CHARS) {
                await writeInboxKeyReliable(destUid, `v_${clientMsgId}`, { ...baseMeta, voiceData: b64 });
              } else {
                const totalChunks = Math.ceil(b64.length / CHUNK_SIZE_CHARS);
                for (let ci = 0; ci < totalChunks; ci++) {
                  const chunkData = b64.slice(ci * CHUNK_SIZE_CHARS, (ci + 1) * CHUNK_SIZE_CHARS);
                  const chunkPayload = {
                    type: "voice_chunk",
                    clientMsgId,
                    chunkIndex: ci,
                    totalChunks,
                    chunkData,
                    senderUid: state.user.uid || "",
                    timestamp
                  };
                  if (ci === 0) chunkPayload.meta = baseMeta;
                  await writeInboxKeyReliable(destUid, `vc_${clientMsgId}_${ci}`, chunkPayload);
                }
              }
            };

            if (isGroup) {
              const members = Array.isArray(targetContact.groupMembers) ? targetContact.groupMembers : [];
              const targets = members.map((m) => m.uid).filter((u) => u && u !== state.user.uid);
              const results = await Promise.allSettled(targets.map((u) => deliverForwardedVoice(u, targetUid)));
              const anySucceeded = results.some((r) => r.status === "fulfilled");
              if (targets.length > 0 && !anySucceeded) {
                throw new Error("All group voice forward deliveries failed.");
              }
              if (anySucceeded && typeof triggerBackgroundPush === "function") {
                const grpTitle = targetContact.displayName || "Group";
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                targets.forEach((u) => {
                  Promise.resolve(triggerBackgroundPush(u, grpTitle, `Forwarded ${summaryText}`, `grp-${targetUid}`, targetUid, {
                    isGroup: true,
                    senderName: senderLabel,
                    timestamp
                  })).catch(() => {});
                });
              }
            } else {
              await deliverForwardedVoice(targetUid, "");
              if (typeof triggerBackgroundPush === "function") {
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                triggerBackgroundPush(targetUid, senderLabel, `Forwarded ${summaryText}`, `chat-${state.user.uid}`, state.user.uid, { timestamp });
              }
            }

            await upgradeMessageStatus(clientMsgId, "sent");
            if (state.activeChatUid === targetUid) {
              await loadMessages(targetUid);
            }
            showToast(`Forwarded voice note to ${getContactDisplayName(targetContact)}.`);
          } catch (err) {
            console.error("Voice note forward error:", err);
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" });
            showToast("Voice note forward failed. Check internet connection.");
            if (state.activeChatUid === targetUid) await loadMessages(targetUid);
          }
        };

        // Incoming voice note Base64 -> IndexedDB saver
        window.saveIncomingVoiceBase64 = async function saveIncomingVoiceBase64(clientMsgId, chatUid, b64, mimeType, ts) {
          if (!clientMsgId || !b64) return;
          try {
            const blob = base64ToBlob(b64, mimeType || "audio/webm");
            if (!blob || blob.size === 0) return;
            await saveLocalMediaBlob({
              clientMsgId,
              ownerUid: (state.user && state.user.uid) || "",
              chatUid: chatUid || "",
              blob,
              mimeType: mimeType || "audio/webm",
              isVoice: true,
              createdAt: ts || Date.now(),
              driveFileId: "",
              cloudinaryPublicId: "",
              cloudinaryDeleted: true
            });
          } catch {}
        };

        // Incoming multi-chunk voice note reassembler (persisted to db.meta so reloads never drop chunks)
        const _voiceChunkBuffers = new Map();
        const VOICE_CHUNK_META_PREFIX = "voice_chunks_v1_";
        window.handleIncomingVoiceChunk = async function handleIncomingVoiceChunk(env) {
          if (!env || !env.clientMsgId || typeof env.chunkIndex !== "number" || !env.totalChunks) return;
          const id = env.clientMsgId;
          const metaKey = VOICE_CHUNK_META_PREFIX + id;
          let buf = _voiceChunkBuffers.get(id);
          if (!buf && db && db.meta) {
            try {
              const saved = await db.meta.get(metaKey);
              if (saved && saved.value && Array.isArray(saved.value.parts) && saved.value.total === env.totalChunks) {
                buf = saved.value;
                _voiceChunkBuffers.set(id, buf);
              }
            } catch {}
          }
          if (!buf) {
            buf = { total: env.totalChunks, parts: new Array(env.totalChunks), received: 0, meta: null, updatedAt: Date.now() };
            _voiceChunkBuffers.set(id, buf);
          }
          if (env.meta && !buf.meta) buf.meta = env.meta;
          if (!buf.parts[env.chunkIndex]) {
            buf.parts[env.chunkIndex] = env.chunkData || "";
            buf.received++;
          }
          buf.updatedAt = Date.now();
          if (buf.received >= buf.total && buf.meta) {
            _voiceChunkBuffers.delete(id);
            if (db && db.meta && typeof db.meta.delete === "function") {
              await db.meta.delete(metaKey).catch(() => {});
            } else if (db && db.meta) {
              await db.meta.put({ key: metaKey, value: null }).catch(() => {});
            }
            const fullB64 = buf.parts.join("");
            const assembled = { ...buf.meta, voiceData: fullB64 };
            if (assembled.type === "group_msg" && window.NiribiliGroups) {
              await window.NiribiliGroups.handleEnvelope(assembled);
            } else {
              await ingestIncomingEnvelope(assembled);
            }
          } else if (db && db.meta) {
            await db.meta.put({ key: metaKey, value: buf }).catch(() => {});
          }
        };

        // Recorder button listeners
        if (btnMic) {
          btnMic.addEventListener("click", () => {
            startVoiceRecording().catch(() => {});
          });
        }
        if (btnVrCancel) {
          btnVrCancel.addEventListener("click", () => {
            if (mediaRecorder && mediaRecorder.state === "recording") {
              mediaRecorder.onstop = null;
              try { mediaRecorder.stop(); } catch {}
            }
            showNormalComposer();
          });
        }
        if (btnVrStopPreview) {
          btnVrStopPreview.addEventListener("click", () => {
            if (isRecordingActive && mediaRecorder && mediaRecorder.state === "recording") {
              sendAfterStop = false;
              mediaRecorder.stop();
              return;
            }
            if (isPreviewMode && recordedBlob) {
              const tickPreviewBars = () => {
                if (!previewAudio || previewAudio.paused) {
                  stopPreviewRaf();
                  return;
                }
                const dur = (previewAudio.duration && isFinite(previewAudio.duration) && previewAudio.duration > 0)
                  ? previewAudio.duration
                  : (recDurationSec || 1);
                const ratio = Math.min(1, Math.max(0, previewAudio.currentTime / Math.max(0.1, dur)));
                const headIdx = Math.min(liveBars.length - 1, Math.floor(ratio * liveBars.length));
                const t = performance.now() * 0.022;
                for (let i = 0; i < liveBars.length; i++) {
                  const played = i <= headIdx && ratio > 0;
                  liveBars[i].classList.toggle("is-preview-played", played);
                  liveBars[i].classList.toggle("is-preview-unplayed", !played);
                  if (i === headIdx && ratio > 0) {
                    const pulse = 1.08 + 0.24 * Math.abs(Math.sin(t + i));
                    liveBars[i].style.transform = `scaleY(${pulse.toFixed(2)})`;
                  } else {
                    liveBars[i].style.transform = "";
                  }
                }
                if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(previewAudio.currentTime);
                previewRaf = requestAnimationFrame(tickPreviewBars);
              };

              if (previewAudio && !previewAudio.paused) {
                previewAudio.pause();
                stopPreviewRaf();
                if (vrStopIcon) vrStopIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
              } else {
                if (!previewAudio) {
                  previewUrl = URL.createObjectURL(recordedBlob);
                  previewAudio = new Audio(previewUrl);
                  previewAudio.addEventListener("ended", () => {
                    stopPreviewRaf();
                    if (vrStopIcon) vrStopIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
                    if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(recDurationSec);
                    liveBars.forEach((b) => {
                      b.classList.remove("is-preview-played");
                      b.classList.add("is-preview-unplayed");
                      b.style.transform = "";
                    });
                  });
                }
                previewAudio.play().then(() => {
                  stopPreviewRaf();
                  previewRaf = requestAnimationFrame(tickPreviewBars);
                }).catch(() => {});
                if (vrStopIcon) vrStopIcon.innerHTML = `<rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect>`;
              }
            }
          });
        }
        if (btnVrSend) {
          btnVrSend.addEventListener("click", async () => {
            if (isRecordingActive && mediaRecorder && mediaRecorder.state === "recording") {
              sendAfterStop = true;
              mediaRecorder.stop();
              return;
            }
            if (isPreviewMode && recordedBlob) {
              const b = recordedBlob;
              const m = recordedMime;
              const d = recDurationSec;
              const p = normalizePeaks(recordedPeaks, 24);
              const ancFlag = recUsedAnc;
              showNormalComposer();
              await sendVoiceNoteBlob(b, m, d, p, ancFlag);
            }
          });
        }
        // Allow tapping/scrubbing the preview waveform bars before sending
        if (vrLiveBarsEl) {
          vrLiveBarsEl.addEventListener("click", (e) => {
            if (!isPreviewMode || !recordedBlob) return;
            const rect = vrLiveBarsEl.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
            if (!previewAudio) {
              previewUrl = URL.createObjectURL(recordedBlob);
              previewAudio = new Audio(previewUrl);
              previewAudio.addEventListener("ended", () => {
                stopPreviewRaf();
                if (vrStopIcon) vrStopIcon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
                if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(recDurationSec);
                liveBars.forEach((b) => {
                  b.classList.remove("is-preview-played");
                  b.classList.add("is-preview-unplayed");
                  b.style.transform = "";
                });
              });
            }
            const dur = (previewAudio.duration && isFinite(previewAudio.duration) && previewAudio.duration > 0)
              ? previewAudio.duration
              : (recDurationSec || 1);
            previewAudio.currentTime = ratio * dur;
            const headIdx = Math.min(liveBars.length - 1, Math.floor(ratio * liveBars.length));
            for (let i = 0; i < liveBars.length; i++) {
              const played = i <= headIdx && ratio > 0;
              liveBars[i].classList.toggle("is-preview-played", played);
              liveBars[i].classList.toggle("is-preview-unplayed", !played);
            }
            if (vrTimerEl) vrTimerEl.textContent = formatVoiceDuration(previewAudio.currentTime);
          });
        }

        // Custom Waveform Voice Note Player Bubble (single active audio at a time)
        let activeVoiceAudio = null;
        let activeVoiceResetFn = null;


        // Sleek SVG Voice Note Preview Formatter (Chat List, Reply Bar, Quoted Reply Bubbles)
        window.renderSmartPreviewText = function renderSmartPreviewText(container, rawText) {
          if (!container) return;
          const str = String(rawText || "");
          // Unique SVG pill for Audio / Video / Missed Call previews in Chat List
          const cm = str.match(/^(.*?)?(?:📞|📹)\s*(Missed\s+(?:group\s+)?(?:audio|video)\s+call|(?:Group\s+)?(?:Audio|Video)\s+call)(?:\s*·\s*(.+))?$/i);
          if (cm) {
            container.textContent = "";
            const prefix = (cm[1] || "").trim();
            const mainLabel = (cm[2] || "Audio call").trim();
            const metaText = (cm[3] || "").trim();
            const isVid = /video/i.test(mainLabel);
            const isMissed = /missed|no answer/i.test(mainLabel + " " + metaText);

            const wrap = document.createElement("span");
            wrap.className = "nb-voice-preview-inline";
            if (prefix) {
              const pEl = document.createElement("span");
              pEl.className = "nb-voice-preview-prefix";
              pEl.textContent = prefix;
              wrap.appendChild(pEl);
            }
            const pill = document.createElement("span");
            pill.className = "nb-call-preview-pill" + (isMissed ? " is-missed" : (isVid ? " is-video" : ""));
            const icoSvg = isMissed
              ? (isVid
                  ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
                  : `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="23" y1="1" x2="17" y2="7"></line><line x1="17" y1="1" x2="23" y2="7"></line><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>`)
              : (isVid
                  ? `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2.5" ry="2.5"></rect></svg>`
                  : `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>`);
            const icoEl = document.createElement("span");
            icoEl.className = "nb-call-preview-ico";
            icoEl.innerHTML = icoSvg;
            const lblEl = document.createElement("span");
            lblEl.className = "nb-call-preview-label";
            lblEl.textContent = mainLabel;
            pill.appendChild(icoEl);
            pill.appendChild(lblEl);
            if (metaText) {
              const mEl = document.createElement("span");
              mEl.className = "nb-call-preview-meta";
              mEl.textContent = metaText;
              pill.appendChild(mEl);
            }
            wrap.appendChild(pill);
            container.appendChild(wrap);
            return;
          }
          // Unique SVG Contact Card pill for shared contact previews ("You: 👤 Contact: Skill (@skill12)")
          const ctm = str.match(/^(.*?)?(?:👤\s*)?Contact:\s*(.+?)(?:\s*\((@[a-zA-Z0-9._-]+)\))?\s*$/i);
          if (ctm) {
            container.textContent = "";
            const prefix = (ctm[1] || "").trim();
            const contactName = (ctm[2] || "Contact").trim();
            const contactHandle = (ctm[3] || "").trim();

            const wrap = document.createElement("span");
            wrap.className = "nb-voice-preview-inline";
            if (prefix) {
              const pEl = document.createElement("span");
              pEl.className = "nb-voice-preview-prefix";
              pEl.textContent = prefix;
              wrap.appendChild(pEl);
            }
            const pill = document.createElement("span");
            pill.className = "nb-contact-preview-pill";
            const icoEl = document.createElement("span");
            icoEl.className = "nb-contact-preview-ico";
            icoEl.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M19 8v6"></path><path d="M22 11h-6"></path></svg>`;
            const nameEl = document.createElement("span");
            nameEl.className = "nb-contact-preview-name";
            nameEl.textContent = contactName;
            pill.appendChild(icoEl);
            pill.appendChild(nameEl);
            if (contactHandle) {
              const hEl = document.createElement("span");
              hEl.className = "nb-contact-preview-handle";
              hEl.textContent = contactHandle;
              pill.appendChild(hEl);
            }
            wrap.appendChild(pill);
            container.appendChild(wrap);
            return;
          }
          // Matches "You: 🎤 Voice note (0:04)", "Voice note · 0:04", "Sajim: Voice note (0:12)", etc.
          const m = str.match(/^(.*?)?(?:🎤\s*)?Voice note(?:\s*(?:·|\()\s*(\d+:\d{2})\)?)?\s*$/i);
          if (m) {
            container.textContent = "";
            const prefix = (m[1] || "").trim();
            const dur = m[2] || "";
            const wrap = document.createElement("span");
            wrap.className = "nb-voice-preview-inline";
            if (prefix) {
              const pEl = document.createElement("span");
              pEl.className = "nb-voice-preview-prefix";
              pEl.textContent = prefix;
              wrap.appendChild(pEl);
            }
            const pill = document.createElement("span");
            pill.className = "nb-voice-preview-pill";
            pill.innerHTML = `<svg class="nb-voice-preview-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10v2a7 7 0 0 0 14 0v-2"></path><line x1="12" y1="19" x2="12" y2="22"></line></svg><span class="nb-voice-preview-label">Voice note</span>`;
            if (dur) {
              const dEl = document.createElement("span");
              dEl.className = "nb-voice-preview-dur";
              dEl.textContent = dur;
              pill.appendChild(dEl);
            }
            wrap.appendChild(pill);
            container.appendChild(wrap);
            return;
          }
          const pm = str.match(/^(.*?)?📷\s*(Photo.*)?$/i);
          if (pm) {
            container.textContent = "";
            const prefix = (pm[1] || "").trim();
            const rest = (pm[2] || "Photo").trim();
            const wrap = document.createElement("span");
            wrap.className = "nb-voice-preview-inline";
            if (prefix) {
              const pEl = document.createElement("span");
              pEl.className = "nb-voice-preview-prefix";
              pEl.textContent = prefix;
              wrap.appendChild(pEl);
            }
            const pill = document.createElement("span");
            pill.className = "nb-voice-preview-pill";
            pill.innerHTML = `<svg class="nb-voice-preview-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span class="nb-voice-preview-label"></span>`;
            pill.querySelector(".nb-voice-preview-label").textContent = rest;
            wrap.appendChild(pill);
            container.appendChild(wrap);
            return;
          }
          // Sleek SVG Sticker pill for Chat List, Notifications & Reply Previews ("You: 🎨 Sticker", "You: Sticker", "Sajim: Sticker", "Sent a sticker")
          const sm = str.match(/^(.*?)?(?:🎨\s*)?(?:Sent\s+a\s+)?Sticker$/i);
          if (sm) {
            container.textContent = "";
            const prefix = (sm[1] || "").trim();
            const wrap = document.createElement("span");
            wrap.className = "nb-voice-preview-inline";
            if (prefix) {
              const pEl = document.createElement("span");
              pEl.className = "nb-voice-preview-prefix";
              pEl.textContent = prefix;
              wrap.appendChild(pEl);
            }
            const pill = document.createElement("span");
            pill.className = "nb-sticker-preview-pill";
            pill.innerHTML = `<svg class="nb-sticker-preview-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H8.2A5.2 5.2 0 0 0 3 8.2v7.6A5.2 5.2 0 0 0 8.2 21h5.3a2 2 0 0 0 1.41-.59l5.5-5.5A2 2 0 0 0 21 13.5V8.2A5.2 5.2 0 0 0 15.8 3h-.3Z"></path><path d="M14 20.8V16a2 2 0 0 1 2-2h4.8"></path></svg><span class="nb-sticker-preview-label">Sticker</span>`;
            wrap.appendChild(pill);
            container.appendChild(wrap);
            return;
          }
          container.textContent = "";
          appendTextWithCustomEmojis(container, str);
        };

        window.renderVoiceMessageContent = function renderVoiceMessageContent(container, msg) {
          const player = document.createElement("div");
          player.className = "nb-voice-player";

          const playBtn = document.createElement("button");
          playBtn.type = "button";
          playBtn.className = "nb-voice-play-btn";
          playBtn.setAttribute("aria-label", "Play voice note");
          const playSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
          const pauseSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>`;
          playBtn.innerHTML = playSvg;

          const mid = document.createElement("div");
          mid.className = "nb-voice-mid";

          const wave = document.createElement("div");
          wave.className = "nb-voice-wave";
          const peaks = normalizePeaks(msg.voicePeaks, 24);
          const barEls = [];
          for (const p of peaks) {
            const bar = document.createElement("span");
            bar.className = "nb-voice-bar";
            bar.style.height = `${Math.max(4, Math.round(p * 20))}px`;
            wave.appendChild(bar);
            barEls.push(bar);
          }

          const metaRow = document.createElement("div");
          metaRow.className = "nb-voice-meta-row";
          const metaLeft = document.createElement("span");
          metaLeft.className = "nb-voice-meta-left";
          const durEl = document.createElement("span");
          const totalDur = Number(msg.voiceDuration || 0);
          durEl.textContent = formatVoiceDuration(totalDur);
          metaLeft.appendChild(durEl);
          if (msg.voiceAnc) {
            const ancTag = document.createElement("span");
            ancTag.className = "nb-voice-anc-tag";
            ancTag.textContent = "ANC";
            ancTag.title = "Recorded with Studio Anti-Echo & Far-Field Voice Boost";
            metaLeft.appendChild(ancTag);
          }

          const speeds = [1, 1.5, 2];
          let speedIdx = 0;
          const speedBtn = document.createElement("button");
          speedBtn.type = "button";
          speedBtn.className = "nb-voice-speed-btn";
          speedBtn.textContent = "1×";
          speedBtn.title = "Playback speed";

          metaRow.append(metaLeft, speedBtn);
          mid.append(wave, metaRow);
          player.append(playBtn, mid);
          container.appendChild(player);

          let audioEl = null;
          let isPlaying = false;
          let playRaf = 0;

          function stopPlayRaf() {
            if (playRaf) { cancelAnimationFrame(playRaf); playRaf = 0; }
          }

          function updateProgressUI(ratio, currentSec, livePulse = false) {
            const clamped = Math.min(1, Math.max(0, ratio));
            const exactPos = clamped * barEls.length;
            const headIdx = clamped > 0 ? Math.min(barEls.length - 1, Math.floor(exactPos)) : -1;
            const t = livePulse ? performance.now() * 0.024 : 0;

            for (let i = 0; i < barEls.length; i++) {
              const played = i < Math.ceil(exactPos);
              const isHead = livePulse && i === headIdx;
              barEls[i].classList.toggle("is-played", played);
              barEls[i].classList.toggle("is-active-head", isHead);
              if (livePulse && headIdx >= 0 && Math.abs(i - headIdx) <= 1) {
                const distFactor = i === headIdx ? 1 : 0.45;
                const bounce = 1 + distFactor * (0.14 + 0.24 * Math.abs(Math.sin(t + i * 1.15)));
                barEls[i].style.transform = `scaleY(${bounce.toFixed(2)})`;
              } else if (barEls[i].style.transform) {
                barEls[i].style.transform = "";
              }
            }
            durEl.textContent = isPlaying ? formatVoiceDuration(currentSec) : formatVoiceDuration(totalDur);
          }

          function startPlayRaf() {
            stopPlayRaf();
            const tick = () => {
              if (!isPlaying || !audioEl || audioEl.paused) {
                stopPlayRaf();
                return;
              }
              const dur = (audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 0)
                ? audioEl.duration
                : (totalDur || 1);
              const ratio = Math.min(1, Math.max(0, audioEl.currentTime / Math.max(0.1, dur)));
              updateProgressUI(ratio, audioEl.currentTime, true);
              playRaf = requestAnimationFrame(tick);
            };
            playRaf = requestAnimationFrame(tick);
          }

          function resetToPaused() {
            isPlaying = false;
            stopPlayRaf();
            playBtn.classList.remove("is-playing");
            playBtn.innerHTML = playSvg;
            if (audioEl) {
              try { audioEl.pause(); } catch {}
              const dur = (audioEl.duration && isFinite(audioEl.duration) && audioEl.duration > 0) ? audioEl.duration : (totalDur || 1);
              const ratio = Math.min(1, Math.max(0, audioEl.currentTime / Math.max(0.1, dur)));
              updateProgressUI(ratio, audioEl.currentTime, false);
            }
          }

          async function ensureAudio() {
            if (audioEl) return audioEl;
            let url = mediaObjectUrlCache.get(msg.clientMsgId);
            if (!url) {
              url = await getLocalMediaObjectUrl(msg.clientMsgId);
            }
            if (!url) {
              showToast("Voice note not found in local cache.");
              return null;
            }
            audioEl = new Audio(url);
            audioEl.playbackRate = speeds[speedIdx];
            audioEl.addEventListener("ended", () => {
              isPlaying = false;
              stopPlayRaf();
              playBtn.classList.remove("is-playing");
              playBtn.innerHTML = playSvg;
              updateProgressUI(0, totalDur, false);
              if (activeVoiceAudio === audioEl) {
                activeVoiceAudio = null;
                activeVoiceResetFn = null;
              }
            });
            return audioEl;
          }

          playBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const a = await ensureAudio();
            if (!a) return;
            if (isPlaying) {
              resetToPaused();
              return;
            }
            if (activeVoiceAudio && activeVoiceAudio !== a && typeof activeVoiceResetFn === "function") {
              activeVoiceResetFn();
            }
            activeVoiceAudio = a;
            activeVoiceResetFn = resetToPaused;
            isPlaying = true;
            playBtn.classList.add("is-playing");
            playBtn.innerHTML = pauseSvg;
            a.playbackRate = speeds[speedIdx];
            a.play().then(() => {
              startPlayRaf();
            }).catch(() => {
              resetToPaused();
              showToast("Could not play voice note.");
            });
          });

          wave.addEventListener("click", async (e) => {
            e.stopPropagation();
            const rect = wave.getBoundingClientRect();
            const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
            const a = await ensureAudio();
            if (!a) return;
            const dur = (a.duration && isFinite(a.duration)) ? a.duration : totalDur;
            if (dur > 0) {
              a.currentTime = ratio * dur;
              updateProgressUI(ratio, a.currentTime);
            }
          });

          speedBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            speedIdx = (speedIdx + 1) % speeds.length;
            const rate = speeds[speedIdx];
            speedBtn.textContent = `${rate}×`;
            speedBtn.classList.toggle("is-fast", rate === 1.5);
            speedBtn.classList.toggle("is-turbo", rate === 2);
            if (audioEl) audioEl.playbackRate = rate;
          });
        };
      })();


      /* =========================================================================
         UNIVERSAL RICH LINK PREVIEW ENGINE (YouTube + All Websites, Cached)
         ========================================================================= */
      (function initNiribiliLinkPreviews() {
        const LP_CACHE_KEY = "niribili_link_preview_cache_v1";
        const LP_TTL_MS = 7 * 24 * 60 * 60 * 1000;
        const LP_MAX_ENTRIES = 120;
        const memCache = new Map();
        const inflight = new Map();

        function loadDiskCache() {
          try {
            const raw = localStorage.getItem(LP_CACHE_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return (parsed && typeof parsed === "object") ? parsed : {};
          } catch { return {}; }
        }

        function saveDiskCache(mapObj) {
          try {
            const keys = Object.keys(mapObj);
            if (keys.length > LP_MAX_ENTRIES) {
              keys.sort((a, b) => (mapObj[a].savedAt || 0) - (mapObj[b].savedAt || 0));
              for (let i = 0; i < keys.length - LP_MAX_ENTRIES; i++) delete mapObj[keys[i]];
            }
            localStorage.setItem(LP_CACHE_KEY, JSON.stringify(mapObj));
          } catch {}
        }

        function getCachedPreview(url) {
          if (memCache.has(url)) return memCache.get(url);
          const disk = loadDiskCache();
          const hit = disk[url];
          if (hit && hit.savedAt && (Date.now() - hit.savedAt) < LP_TTL_MS) {
            memCache.set(url, hit);
            return hit;
          }
          return null;
        }

        function setCachedPreview(url, data) {
          const entry = { ...data, savedAt: Date.now() };
          memCache.set(url, entry);
          const disk = loadDiskCache();
          disk[url] = entry;
          saveDiskCache(disk);
          return entry;
        }

        function parseYouTubeInfo(urlStr) {
          try {
            const u = new URL(urlStr);
            const host = u.hostname.replace(/^www\./i, "").toLowerCase();
            let videoId = "";
            let isShorts = false;
            if (host === "youtu.be") {
              videoId = u.pathname.replace(/^\/+/, "").split("/")[0] || "";
            } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
              if (u.pathname.startsWith("/watch")) {
                videoId = u.searchParams.get("v") || "";
              } else if (u.pathname.startsWith("/shorts/")) {
                videoId = u.pathname.split("/")[2] || "";
                isShorts = true;
              } else if (u.pathname.startsWith("/embed/") || u.pathname.startsWith("/live/")) {
                videoId = u.pathname.split("/")[2] || "";
              }
            }
            videoId = videoId.replace(/[^A-Za-z0-9_-]/g, "");
            if (videoId.length === 11) {
              return { videoId, isShorts };
            }
          } catch {}
          return null;
        }

        function buildFallbackPreview(urlStr) {
          try {
            const u = new URL(urlStr);
            const host = u.hostname.replace(/^www\./i, "");
            const pathPart = decodeURIComponent(u.pathname || "").replace(/^\/+|\/+$/g, "");
            const prettyTitle = pathPart
              ? pathPart.split("/").slice(-1)[0].replace(/[-_]+/g, " ").slice(0, 80)
              : host;
            return {
              url: urlStr,
              isYouTube: false,
              siteName: host,
              title: prettyTitle || host,
              description: u.hostname + (u.pathname && u.pathname !== "/" ? u.pathname : ""),
              image: "",
              favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`
            };
          } catch {
            return {
              url: urlStr,
              isYouTube: false,
              siteName: "Link",
              title: urlStr,
              description: "",
              image: "",
              favicon: ""
            };
          }
        }

        async function fetchWithTimeout(url, timeoutMs = 4500) {
          const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
          try {
            const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
            if (!res.ok) return null;
            return await res.json();
          } catch {
            return null;
          } finally {
            if (timer) clearTimeout(timer);
          }
        }

        async function resolveLinkMetadata(urlStr) {
          const cached = getCachedPreview(urlStr);
          if (cached) return cached;
          if (inflight.has(urlStr)) return inflight.get(urlStr);

          const task = (async () => {
            const yt = parseYouTubeInfo(urlStr);
            if (yt) {
              const watchUrl = `https://www.youtube.com/watch?v=${yt.videoId}`;
              let oembed = await fetchWithTimeout(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`, 4200);
              if (!oembed || !oembed.title) {
                oembed = await fetchWithTimeout(`https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`, 4200);
              }
              const ytData = {
                url: urlStr,
                isYouTube: true,
                isShorts: yt.isShorts,
                siteName: yt.isShorts ? "YouTube Shorts" : "YouTube",
                title: (oembed && oembed.title) ? String(oembed.title) : "Watch on YouTube",
                description: (oembed && oembed.author_name) ? String(oembed.author_name) : "youtube.com",
                image: `https://i.ytimg.com/vi/${yt.videoId}/hqdefault.jpg`,
                favicon: "https://www.google.com/s2/favicons?domain=youtube.com&sz=64"
              };
              return setCachedPreview(urlStr, ytData);
            }

            const base = buildFallbackPreview(urlStr);
            // Primary general metadata provider: Microlink public API (CORS enabled)
            const ml = await fetchWithTimeout(`https://api.microlink.io/?url=${encodeURIComponent(urlStr)}`, 4800);
            if (ml && ml.status === "success" && ml.data) {
              const d = ml.data;
              const enriched = {
                url: urlStr,
                isYouTube: false,
                siteName: String(d.publisher || base.siteName || "").slice(0, 50),
                title: String(d.title || base.title || "").slice(0, 140),
                description: String(d.description || "").slice(0, 180),
                image: (d.image && d.image.url && /^https?:\/\//i.test(d.image.url)) ? d.image.url : "",
                favicon: (d.logo && d.logo.url && /^https?:\/\//i.test(d.logo.url)) ? d.logo.url : base.favicon
              };
              return setCachedPreview(urlStr, enriched);
            }

            // Secondary fallback: noembed (Spotify, Vimeo, Reddit, SoundCloud, TikTok, etc.)
            const ne = await fetchWithTimeout(`https://noembed.com/embed?url=${encodeURIComponent(urlStr)}`, 4000);
            if (ne && !ne.error && ne.title) {
              const enriched = {
                url: urlStr,
                isYouTube: false,
                siteName: String(ne.provider_name || base.siteName || "").slice(0, 50),
                title: String(ne.title || base.title || "").slice(0, 140),
                description: String(ne.author_name || base.description || "").slice(0, 180),
                image: (ne.thumbnail_url && /^https?:\/\//i.test(ne.thumbnail_url)) ? ne.thumbnail_url : "",
                favicon: base.favicon
              };
              return setCachedPreview(urlStr, enriched);
            }

            // Always return clean domain + favicon fallback card
            return setCachedPreview(urlStr, base);
          })();

          inflight.set(urlStr, task);
          try {
            return await task;
          } finally {
            inflight.delete(urlStr);
          }
        }

        function fillPreviewCardDom(card, data) {
          card.innerHTML = "";
          card.classList.toggle("is-youtube", Boolean(data.isYouTube));

          if (data.image) {
            const media = document.createElement("div");
            media.className = "nb-lp-media";
            const img = document.createElement("img");
            img.src = data.image;
            img.alt = data.title || "Link preview";
            img.loading = "lazy";
            img.referrerPolicy = "no-referrer";
            img.addEventListener("error", () => {
              media.remove();
            });
            media.appendChild(img);

            if (data.isYouTube) {
              const playBadge = document.createElement("div");
              playBadge.className = "nb-lp-yt-play";
              playBadge.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
              const tag = document.createElement("span");
              tag.className = "nb-lp-yt-badge";
              tag.textContent = data.isShorts ? "Shorts" : "YouTube";
              media.append(playBadge, tag);
            }
            card.appendChild(media);
          }

          const body = document.createElement("div");
          body.className = "nb-lp-body";

          const siteRow = document.createElement("div");
          siteRow.className = "nb-lp-site-row";
          if (data.favicon) {
            const fav = document.createElement("img");
            fav.className = "nb-lp-favicon";
            fav.src = data.favicon;
            fav.alt = "";
            fav.loading = "lazy";
            fav.addEventListener("error", () => fav.remove());
            siteRow.appendChild(fav);
          }
          const siteName = document.createElement("span");
          siteName.className = "nb-lp-site-name";
          siteName.textContent = data.siteName || "Website";
          siteRow.appendChild(siteName);
          body.appendChild(siteRow);

          if (data.title) {
            const titleEl = document.createElement("div");
            titleEl.className = "nb-lp-title";
            titleEl.textContent = data.title;
            body.appendChild(titleEl);
          }
          if (data.description) {
            const descEl = document.createElement("div");
            descEl.className = "nb-lp-desc";
            descEl.textContent = data.description;
            body.appendChild(descEl);
          }
          card.appendChild(body);
        }

        window.appendLinkPreviewCard = function appendLinkPreviewCard(container, urlStr) {
          if (!container || !urlStr) return;
          const card = document.createElement("a");
          card.className = "nb-link-preview-card";
          card.href = urlStr;
          card.target = "_blank";
          card.rel = "noopener noreferrer";
          card.addEventListener("click", (e) => e.stopPropagation());

          const cached = getCachedPreview(urlStr);
          if (cached) {
            fillPreviewCardDom(card, cached);
            container.appendChild(card);
            return;
          }

          // Instant first-paint placeholder (YouTube shows real thumbnail immediately!)
          const yt = parseYouTubeInfo(urlStr);
          if (yt) {
            fillPreviewCardDom(card, {
              url: urlStr,
              isYouTube: true,
              isShorts: yt.isShorts,
              siteName: yt.isShorts ? "YouTube Shorts" : "YouTube",
              title: "Loading video details…",
              description: "youtube.com",
              image: `https://i.ytimg.com/vi/${yt.videoId}/hqdefault.jpg`,
              favicon: "https://www.google.com/s2/favicons?domain=youtube.com&sz=64"
            });
          } else {
            fillPreviewCardDom(card, buildFallbackPreview(urlStr));
          }
          container.appendChild(card);

          resolveLinkMetadata(urlStr).then((meta) => {
            if (meta && card.isConnected) {
              fillPreviewCardDom(card, meta);
            }
          }).catch(() => {});
        };
      })();

      // One-time automatic cleanup of legacy auto-uploaded Drive photos after upgrading to Chat-First mode
      async function runOneTimeLegacyDrivePhotoPurge() {
        const PURGE_FLAG = "niribili_drive_media_purged_v2";
        if (localStorage.getItem(PURGE_FLAG) === "1") return;
        if (typeof getSavedDriveRefreshToken !== "function" || !getSavedDriveRefreshToken()) return;
        try {
          const count = await purgeDrivePhotoBackups(true);
          localStorage.setItem(PURGE_FLAG, "1");
          if (count > 0) {
            showToast(`Cleaned ${count} old photo backup(s) from Drive · Text chats stay safe!`);
          }
        } catch {}
      }
      setTimeout(() => runOneTimeLegacyDrivePhotoPurge().catch(() => {}), 4500);

      const btnPurgeDrivePhotos = document.getElementById("btn-purge-drive-photos");
      if (btnPurgeDrivePhotos) {
        btnPurgeDrivePhotos.addEventListener("click", async () => {
          if (typeof getSavedDriveRefreshToken === "function" && !getSavedDriveRefreshToken()) {
            showToast("Connect Google Drive in Settings first.");
            return;
          }
          const ok = window.confirm("Remove all synced photo backups from your Google Drive?\n\nYour text chat backups and local photos will stay 100% safe.");
          if (!ok) return;
          showToast("Cleaning photo backups from Google Drive…");
          await purgeDrivePhotoBackups(false);
        });
      }

      // OTP-Protected Clear All Chats Modal handlers
      const otpModal = document.getElementById("modal-chat-clear-otp");
      const btnOpenChatOtp = document.getElementById("btn-clear-all-chats-otp");
      const btnCloseChatOtp = document.getElementById("btn-close-chat-otp-modal");
      const btnSendChatOtp = document.getElementById("btn-send-chat-otp");
      const btnVerifyChatOtp = document.getElementById("btn-verify-chat-otp");
      const inputChatOtp = document.getElementById("input-chat-clear-otp");
      const statusChatOtp = document.getElementById("chat-clear-otp-status");

      if (btnOpenChatOtp && otpModal) {
        btnOpenChatOtp.addEventListener("click", () => {
          if (inputChatOtp) inputChatOtp.value = "";
          otpModal.classList.remove("hidden");
        });
      }
      if (btnCloseChatOtp && otpModal) {
        btnCloseChatOtp.addEventListener("click", () => otpModal.classList.add("hidden"));
      }
      if (otpModal) {
        otpModal.addEventListener("click", (e) => {
          if (e.target === otpModal) otpModal.classList.add("hidden");
        });
      }
      if (btnSendChatOtp) {
        btnSendChatOtp.addEventListener("click", () => {
          if (statusChatOtp) {
            statusChatOtp.textContent = "Email OTP backend is not configured yet. Once you connect Email OTP, a 6-digit code will be sent to your email.";
          }
          showToast("Email OTP service not configured yet — chats stay protected.");
        });
      }
      if (btnVerifyChatOtp) {
        btnVerifyChatOtp.addEventListener("click", () => {
          const code = (inputChatOtp && inputChatOtp.value || "").trim();
          if (code.length < 6) {
            showToast("Enter the 6-digit Email OTP first.");
            return;
          }
          showToast("Email OTP verification is locked until Email OTP service is connected.");
        });
      }
      setTimeout(() => {
        refreshDrivePhotoBackupUI();
        runCloudinary6hMaintenance(true);
      }, 4000);
      const settingsBtnForPhotoUi = document.getElementById("btn-settings");
      if (settingsBtnForPhotoUi) {
        settingsBtnForPhotoUi.addEventListener("click", () => {
          setTimeout(refreshDrivePhotoBackupUI, 80);
        });
      }
      setInterval(() => runCloudinary6hMaintenance(false), 15 * 60 * 1000);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          runCloudinary6hMaintenance(false);
        }
      });
}
