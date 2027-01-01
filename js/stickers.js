// =========================================================================
// NIRIBILI CHAT — STICKER SYSTEM (Phase 1)
// Custom Sticker Maker + Favorites + Zero-Cloudinary RTDB Send/Receive
// =========================================================================

const MAX_STICKER_BYTES = 90 * 1024; // 90KB hard ceiling for RTDB Post-Office
const STICKER_CANVAS_SIZE = 512;

function dataUrlByteSize(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return 0;
  const idx = dataUrl.indexOf(",");
  if (idx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(idx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function base64ToUint8Array(dataUrl) {
  const idx = dataUrl.indexOf(",");
  const b64 = idx === -1 ? dataUrl : dataUrl.slice(idx + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function computeSha256Hex(dataUrl) {
  const bytes = base64ToUint8Array(dataUrl);
  try {
    if (window.crypto && window.crypto.subtle && typeof window.crypto.subtle.digest === "function") {
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {}
  // Deterministic FNV-1a 64-bit fallback for non-secure preview contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return ("stk_" + (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0") + "_" + bytes.length.toString(16));
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err || new Error("Failed to decode image"));
    };
    img.src = url;
  });
}

function renderImageToSquareCanvas(img, size, mode = "fit") {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const iw = img.naturalWidth || img.width || size;
  const ih = img.naturalHeight || img.height || size;

  if (mode === "crop") {
    const side = Math.min(iw, ih);
    const sx = Math.floor((iw - side) / 2);
    const sy = Math.floor((ih - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  } else {
    const scale = Math.min(size / iw, size / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    const dx = Math.floor((size - dw) / 2);
    const dy = Math.floor((size - dh) / 2);
    ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);
  }
  return canvas;
}

function encodeStickerFromImage(img, mode = "fit") {
  const sizes = [STICKER_CANVAS_SIZE, 384, 256, 192];
  const qualities = [0.86, 0.76, 0.66, 0.56, 0.44, 0.34];

  let bestDataUrl = "";
  let bestMime = "image/webp";
  let bestSize = Infinity;

  // Detect WebP canvas export support once
  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = 4;
  probeCanvas.height = 4;
  const supportsWebp = probeCanvas.toDataURL("image/webp", 0.8).startsWith("data:image/webp");

  for (const dim of sizes) {
    const canvas = renderImageToSquareCanvas(img, dim, mode);
    if (supportsWebp) {
      for (const q of qualities) {
        const dataUrl = canvas.toDataURL("image/webp", q);
        const bytes = dataUrlByteSize(dataUrl);
        if (bytes < bestSize) {
          bestDataUrl = dataUrl;
          bestMime = "image/webp";
          bestSize = bytes;
        }
        if (bytes <= MAX_STICKER_BYTES) {
          return { dataUrl, mime: "image/webp", byteSize: bytes, width: dim, height: dim };
        }
      }
    } else {
      const dataUrl = canvas.toDataURL("image/png");
      const bytes = dataUrlByteSize(dataUrl);
      if (bytes < bestSize) {
        bestDataUrl = dataUrl;
        bestMime = "image/png";
        bestSize = bytes;
      }
      if (bytes <= MAX_STICKER_BYTES) {
        return { dataUrl, mime: "image/png", byteSize: bytes, width: dim, height: dim };
      }
    }
  }

  return { dataUrl: bestDataUrl, mime: bestMime, byteSize: bestSize, width: 192, height: 192 };
}

export function initNiribiliStickers(deps) {
  const {
    $,
    SAVED_CHAT_UID,
    appendSingleMessageToDom,
    cancelReplyingToMessage,
    clearMyTyping,
    db,
    els,
    encryptForPeer,
    flashPostOfficeBadge,
    getAccurateNow,
    getMonotonicChatTimestamp,
    isContactAccepted,
    makeClientId,
    patchMessageStatusInDom,
    scheduleCloudAutoBackup,
    scheduleDbStatsUpdate,
    scheduleRefreshContacts,
    showToast,
    state,
    triggerBackgroundPush,
    upgradeMessageStatus
  } = deps;

  // Request persistent storage silently once on init
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(() => {});
    }
  } catch {}

  let drawerOpen = false;
  let activeTab = "favs"; // "favs" | "mine"
  let cachedStickers = [];
  let cachedFavIds = new Set();

  // Maker modal state
  let makerFile = null;
  let makerImg = null;
  let makerMode = "fit"; // "fit" | "crop"
  let makerEncoded = null;

  // Popover state
  let popoverSticker = null;
  let popoverContext = "drawer"; // "drawer" | "chat"

  // DOM refs
  const btnOpenStickers = $("btn-open-stickers");
  let drawerEl = null;
  let gridEl = null;
  let tabFavsBtn = null;
  let tabMineBtn = null;

  let makerModalEl = null;
  let makerFileInput = null;
  let makerPreviewStage = null;
  let makerMetaLine = null;
  let makerSaveBtn = null;
  let makerModeFitBtn = null;
  let makerModeCropBtn = null;

  let popoverModalEl = null;
  let popoverPreviewEl = null;
  let popoverFavBtn = null;
  let popoverDeleteBtn = null;
  let popoverSendBtn = null;

  async function loadAllStickersFromDb() {
    if (!db || !db.stickers) return [];
    try {
      const rows = await db.stickers.toArray();
      rows.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      cachedStickers = rows;
      cachedFavIds = new Set(rows.filter((s) => s && s.isFav).map((s) => s.id));
      return rows;
    } catch (err) {
      console.warn("Failed to load stickers:", err);
      return [];
    }
  }

  function ensureDrawerDom() {
    if (drawerEl) return;
    drawerEl = document.createElement("div");
    drawerEl.id = "nb-sticker-drawer";
    drawerEl.className = "nb-sticker-drawer hidden";
    drawerEl.setAttribute("role", "region");
    drawerEl.setAttribute("aria-label", "Sticker drawer");
    drawerEl.innerHTML = `
      <div class="nb-sticker-drawer-head">
        <div class="nb-sticker-tabs" role="tablist">
          <button type="button" class="nb-sticker-tab is-active" data-tab="favs" role="tab" aria-selected="true">⭐ Favorites</button>
          <button type="button" class="nb-sticker-tab" data-tab="mine" role="tab" aria-selected="false">🎨 My Stickers</button>
        </div>
        <div class="nb-sticker-head-actions">
          <button type="button" class="nb-sticker-create-btn" id="btn-sticker-create">+ Create</button>
          <button type="button" class="nb-sticker-close-btn" id="btn-sticker-drawer-close" aria-label="Close stickers" title="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
      <div class="nb-sticker-grid-wrap">
        <div class="nb-sticker-grid" id="nb-sticker-grid"></div>
      </div>
    `;

    if (els.composerForm && els.composerForm.parentNode) {
      els.composerForm.parentNode.insertBefore(drawerEl, els.composerForm.nextSibling);
    } else {
      document.body.appendChild(drawerEl);
    }

    gridEl = drawerEl.querySelector("#nb-sticker-grid");
    tabFavsBtn = drawerEl.querySelector('[data-tab="favs"]');
    tabMineBtn = drawerEl.querySelector('[data-tab="mine"]');

    tabFavsBtn.addEventListener("click", () => {
      activeTab = "favs";
      syncTabButtons();
      renderDrawerGrid();
    });
    tabMineBtn.addEventListener("click", () => {
      activeTab = "mine";
      syncTabButtons();
      renderDrawerGrid();
    });
    drawerEl.querySelector("#btn-sticker-create").addEventListener("click", () => {
      openStickerMakerModal();
    });
    drawerEl.querySelector("#btn-sticker-drawer-close").addEventListener("click", () => {
      closeStickerDrawer();
    });
  }

  function ensureMakerModalDom() {
    if (makerModalEl) return;
    makerModalEl = document.createElement("div");
    makerModalEl.id = "nb-sticker-maker-modal";
    makerModalEl.className = "nb-sticker-modal-backdrop hidden";
    makerModalEl.setAttribute("role", "dialog");
    makerModalEl.setAttribute("aria-modal", "true");
    makerModalEl.setAttribute("aria-label", "Create Custom Sticker");
    makerModalEl.innerHTML = `
      <div class="nb-sticker-modal-card">
        <div class="nb-sticker-modal-head">
          <h3 class="nb-sticker-modal-title">Create Sticker</h3>
          <button type="button" class="nb-sticker-close-btn" id="btn-maker-close" aria-label="Close">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <input type="file" id="nb-sticker-file-input" accept="image/*" style="display:none;" />
        <div class="nb-sticker-preview-stage" id="nb-sticker-preview-stage" title="Tap to choose an image">
          <div class="nb-sticker-preview-placeholder">
            <span style="font-size:28px;">🖼️</span>
            <span>Tap to pick an image</span>
          </div>
        </div>
        <div class="nb-sticker-mode-row">
          <span>Frame</span>
          <div class="nb-sticker-mode-pills">
            <button type="button" class="nb-sticker-mode-pill is-active" id="btn-maker-fit">Fit</button>
            <button type="button" class="nb-sticker-mode-pill" id="btn-maker-crop">Center Crop</button>
          </div>
        </div>
        <div class="nb-sticker-meta-line" id="nb-sticker-meta-line">512×512 WebP · Auto-compressed ≤ 90KB</div>
        <div class="nb-sticker-modal-actions">
          <button type="button" class="nb-sticker-btn-secondary" id="btn-maker-pick">Choose Image</button>
          <button type="button" class="nb-sticker-btn-primary" id="btn-maker-save" disabled>Save Sticker</button>
        </div>
      </div>
    `;
    document.body.appendChild(makerModalEl);

    makerFileInput = makerModalEl.querySelector("#nb-sticker-file-input");
    makerPreviewStage = makerModalEl.querySelector("#nb-sticker-preview-stage");
    makerMetaLine = makerModalEl.querySelector("#nb-sticker-meta-line");
    makerSaveBtn = makerModalEl.querySelector("#btn-maker-save");
    makerModeFitBtn = makerModalEl.querySelector("#btn-maker-fit");
    makerModeCropBtn = makerModalEl.querySelector("#btn-maker-crop");

    const closeMaker = () => {
      makerModalEl.classList.add("hidden");
      makerFile = null;
      makerImg = null;
      makerEncoded = null;
    };

    makerModalEl.addEventListener("click", (e) => {
      if (e.target === makerModalEl) closeMaker();
    });
    makerModalEl.querySelector("#btn-maker-close").addEventListener("click", closeMaker);

    const triggerPick = () => {
      makerFileInput.value = "";
      makerFileInput.click();
    };
    makerPreviewStage.addEventListener("click", triggerPick);
    makerModalEl.querySelector("#btn-maker-pick").addEventListener("click", triggerPick);

    makerModeFitBtn.addEventListener("click", () => {
      if (makerMode === "fit") return;
      makerMode = "fit";
      makerModeFitBtn.classList.add("is-active");
      makerModeCropBtn.classList.remove("is-active");
      if (makerImg) processMakerPreview();
    });
    makerModeCropBtn.addEventListener("click", () => {
      if (makerMode === "crop") return;
      makerMode = "crop";
      makerModeCropBtn.classList.add("is-active");
      makerModeFitBtn.classList.remove("is-active");
      if (makerImg) processMakerPreview();
    });

    makerFileInput.addEventListener("change", async () => {
      const file = makerFileInput.files && makerFileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Please select a valid image file.");
        return;
      }
      makerFile = file;
      makerMetaLine.textContent = "Processing sticker...";
      makerSaveBtn.disabled = true;
      try {
        makerImg = await loadImageFromFile(file);
        processMakerPreview();
      } catch (err) {
        console.error("Sticker decode error:", err);
        makerMetaLine.textContent = "Could not load image.";
        showToast("Could not decode image.");
      }
    });

    makerSaveBtn.addEventListener("click", async () => {
      if (!makerEncoded || !makerEncoded.dataUrl) return;
      makerSaveBtn.disabled = true;
      makerSaveBtn.textContent = "Saving...";
      try {
        const hash = await computeSha256Hex(makerEncoded.dataUrl);
        const existing = db && db.stickers ? await db.stickers.get(hash) : null;
        if (existing) {
          showToast("This sticker is already in your collection.");
          closeMaker();
          activeTab = "mine";
          syncTabButtons();
          await loadAllStickersFromDb();
          renderDrawerGrid();
          return;
        }
        const record = {
          id: hash,
          hash,
          dataUrl: makerEncoded.dataUrl,
          mime: makerEncoded.mime,
          byteSize: makerEncoded.byteSize,
          isFav: 1,
          createdAt: Date.now(),
          source: "custom"
        };
        if (db && db.stickers) {
          await db.stickers.put(record);
        }
        await loadAllStickersFromDb();
        closeMaker();
        activeTab = "mine";
        syncTabButtons();
        renderDrawerGrid();
        showToast("Sticker created & added to Favorites!");
      } catch (err) {
        console.error("Sticker save error:", err);
        showToast("Failed to save sticker.");
      } finally {
        makerSaveBtn.textContent = "Save Sticker";
        makerSaveBtn.disabled = false;
      }
    });
  }

  function processMakerPreview() {
    if (!makerImg) return;
    makerEncoded = encodeStickerFromImage(makerImg, makerMode);
    makerPreviewStage.innerHTML = "";
    const imgEl = document.createElement("img");
    imgEl.src = makerEncoded.dataUrl;
    imgEl.alt = "Sticker preview";
    makerPreviewStage.appendChild(imgEl);
    const kb = (makerEncoded.byteSize / 1024).toFixed(1);
    const fmt = makerEncoded.mime === "image/webp" ? "WebP" : "PNG";
    makerMetaLine.textContent = `${makerEncoded.width}×${makerEncoded.height} ${fmt} · ${kb} KB`;
    makerSaveBtn.disabled = false;
  }

  function openStickerMakerModal() {
    ensureMakerModalDom();
    makerFile = null;
    makerImg = null;
    makerEncoded = null;
    makerMode = "fit";
    makerModeFitBtn.classList.add("is-active");
    makerModeCropBtn.classList.remove("is-active");
    makerPreviewStage.innerHTML = `
      <div class="nb-sticker-preview-placeholder">
        <span style="font-size:28px;">🖼️</span>
        <span>Tap to pick an image</span>
      </div>
    `;
    makerMetaLine.textContent = "512×512 WebP · Auto-compressed ≤ 90KB";
    makerSaveBtn.disabled = true;
    makerModalEl.classList.remove("hidden");
  }

  function ensurePopoverModalDom() {
    if (popoverModalEl) return;
    popoverModalEl = document.createElement("div");
    popoverModalEl.id = "nb-sticker-popover-modal";
    popoverModalEl.className = "nb-sticker-modal-backdrop hidden";
    popoverModalEl.setAttribute("role", "dialog");
    popoverModalEl.setAttribute("aria-modal", "true");
    popoverModalEl.setAttribute("aria-label", "Sticker options");
    popoverModalEl.innerHTML = `
      <div class="nb-sticker-modal-card" style="max-width:300px;">
        <div class="nb-sticker-popover-preview" id="nb-sticker-popover-preview"></div>
        <div class="nb-sticker-popover-stack">
          <button type="button" class="nb-sticker-btn-primary" id="btn-stk-pop-send">Send Sticker</button>
          <button type="button" class="nb-sticker-btn-secondary" id="btn-stk-pop-fav">⭐ Add to Favorites</button>
          <button type="button" class="nb-sticker-btn-danger" id="btn-stk-pop-delete">Delete Sticker</button>
          <button type="button" class="nb-sticker-btn-secondary" id="btn-stk-pop-cancel">Cancel</button>
        </div>
      </div>
    `;
    document.body.appendChild(popoverModalEl);

    popoverPreviewEl = popoverModalEl.querySelector("#nb-sticker-popover-preview");
    popoverSendBtn = popoverModalEl.querySelector("#btn-stk-pop-send");
    popoverFavBtn = popoverModalEl.querySelector("#btn-stk-pop-fav");
    popoverDeleteBtn = popoverModalEl.querySelector("#btn-stk-pop-delete");

    const closePop = () => {
      popoverModalEl.classList.add("hidden");
      popoverSticker = null;
    };

    popoverModalEl.addEventListener("click", (e) => {
      if (e.target === popoverModalEl) closePop();
    });
    popoverModalEl.querySelector("#btn-stk-pop-cancel").addEventListener("click", closePop);

    popoverSendBtn.addEventListener("click", async () => {
      const stk = popoverSticker;
      closePop();
      if (stk) await sendStickerMessage(stk);
    });

    popoverFavBtn.addEventListener("click", async () => {
      const stk = popoverSticker;
      const ctx = popoverContext;
      closePop();
      if (!stk) return;
      if (ctx === "chat") {
        await saveChatStickerToFavorites(stk);
      } else {
        await toggleStickerFavorite(stk.id);
      }
    });

    popoverDeleteBtn.addEventListener("click", async () => {
      const stk = popoverSticker;
      closePop();
      if (stk) await deleteStickerById(stk.id);
    });
  }

  async function openStickerPopover(sticker, context = "drawer") {
    ensurePopoverModalDom();
    popoverSticker = sticker;
    popoverContext = context;
    popoverPreviewEl.innerHTML = "";
    const img = document.createElement("img");
    img.src = sticker.dataUrl || "";
    img.alt = "Sticker";
    popoverPreviewEl.appendChild(img);

    if (context === "chat") {
      const exists = db && db.stickers && sticker.id ? await db.stickers.get(sticker.id) : null;
      const isFav = Boolean(exists && exists.isFav);
      popoverSendBtn.classList.add("hidden");
      popoverDeleteBtn.classList.add("hidden");
      popoverFavBtn.textContent = isFav ? "★ Remove from Favorites" : "⭐ Save to Favorites";
    } else {
      popoverSendBtn.classList.remove("hidden");
      popoverDeleteBtn.classList.remove("hidden");
      popoverFavBtn.textContent = sticker.isFav ? "★ Remove from Favorites" : "⭐ Add to Favorites";
    }
    popoverModalEl.classList.remove("hidden");
  }

  async function toggleStickerFavorite(stickerId) {
    if (!db || !db.stickers || !stickerId) return;
    const rec = await db.stickers.get(stickerId);
    if (!rec) return;
    const nextFav = rec.isFav ? 0 : 1;
    await db.stickers.update(stickerId, { isFav: nextFav });
    await loadAllStickersFromDb();
    if (drawerOpen) renderDrawerGrid();
    showToast(nextFav ? "Added to Favorites ⭐" : "Removed from Favorites");
  }

  async function saveChatStickerToFavorites(stickerObj) {
    if (!db || !db.stickers || !stickerObj || !stickerObj.dataUrl) return;
    const hash = stickerObj.id || (await computeSha256Hex(stickerObj.dataUrl));
    const existing = await db.stickers.get(hash);
    if (existing) {
      const nextFav = existing.isFav ? 0 : 1;
      await db.stickers.update(hash, { isFav: nextFav });
      await loadAllStickersFromDb();
      if (drawerOpen) renderDrawerGrid();
      showToast(nextFav ? "Saved to Favorites ⭐" : "Removed from Favorites");
      return;
    }
    await db.stickers.put({
      id: hash,
      hash,
      dataUrl: stickerObj.dataUrl,
      mime: stickerObj.mime || "image/webp",
      byteSize: dataUrlByteSize(stickerObj.dataUrl),
      isFav: 1,
      createdAt: Date.now(),
      source: "saved"
    });
    await loadAllStickersFromDb();
    if (drawerOpen) renderDrawerGrid();
    showToast("Saved sticker to Favorites ⭐");
  }

  async function deleteStickerById(stickerId) {
    if (!db || !db.stickers || !stickerId) return;
    await db.stickers.delete(stickerId);
    await loadAllStickersFromDb();
    if (drawerOpen) renderDrawerGrid();
    showToast("Sticker deleted.");
  }

  function syncTabButtons() {
    if (!tabFavsBtn || !tabMineBtn) return;
    const isFavTab = activeTab === "favs";
    tabFavsBtn.classList.toggle("is-active", isFavTab);
    tabFavsBtn.setAttribute("aria-selected", String(isFavTab));
    tabMineBtn.classList.toggle("is-active", !isFavTab);
    tabMineBtn.setAttribute("aria-selected", String(!isFavTab));
  }

  function renderDrawerGrid() {
    if (!gridEl) return;
    const items = activeTab === "favs"
      ? cachedStickers.filter((s) => s && s.isFav)
      : cachedStickers;

    gridEl.innerHTML = "";
    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nb-sticker-empty";
      empty.style.gridColumn = "1 / -1";
      empty.innerHTML = activeTab === "favs"
        ? `
          <div class="nb-sticker-empty-icon">⭐</div>
          <div class="nb-sticker-empty-title">No favorite stickers yet</div>
          <div class="nb-sticker-empty-sub">Create a custom sticker or tap any received sticker in chat to save it here.</div>
        `
        : `
          <div class="nb-sticker-empty-icon">🎨</div>
          <div class="nb-sticker-empty-title">Create your first sticker</div>
          <div class="nb-sticker-empty-sub">Tap "+ Create" to turn any photo into a lightweight WebP sticker.</div>
        `;
      gridEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const stk of items) {
      const tile = document.createElement("div");
      tile.className = "nb-sticker-tile";
      tile.title = "Tap to send · Long press for options";

      const img = document.createElement("img");
      img.src = stk.dataUrl;
      img.alt = "Sticker";
      img.loading = "lazy";
      img.decoding = "async";

      const starBtn = document.createElement("button");
      starBtn.type = "button";
      starBtn.className = "nb-sticker-tile-star" + (stk.isFav ? " is-fav" : "");
      starBtn.textContent = stk.isFav ? "★" : "☆";
      starBtn.title = stk.isFav ? "Remove favorite" : "Add favorite";
      starBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleStickerFavorite(stk.id);
      });

      // Long-press for Favorite/Delete popover, tap to send
      let lpTimer = null;
      let lpTriggered = false;
      const clearLp = () => {
        if (lpTimer) {
          clearTimeout(lpTimer);
          lpTimer = null;
        }
      };

      tile.addEventListener("pointerdown", (e) => {
        if (e.target === starBtn) return;
        lpTriggered = false;
        clearLp();
        lpTimer = setTimeout(() => {
          lpTriggered = true;
          openStickerPopover(stk, "drawer");
        }, 440);
      });
      tile.addEventListener("pointerup", clearLp);
      tile.addEventListener("pointerleave", clearLp);
      tile.addEventListener("pointercancel", clearLp);
      tile.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        clearLp();
        lpTriggered = true;
        openStickerPopover(stk, "drawer");
      });
      tile.addEventListener("click", (e) => {
        if (e.target === starBtn || lpTriggered) return;
        sendStickerMessage(stk);
      });

      tile.append(img, starBtn);
      frag.appendChild(tile);
    }
    gridEl.appendChild(frag);
  }

  async function openStickerDrawer() {
    ensureDrawerDom();
    drawerOpen = true;
    drawerEl.classList.remove("hidden");
    if (btnOpenStickers) btnOpenStickers.classList.add("is-active");
    if (els.composerInput) els.composerInput.blur();
    await loadAllStickersFromDb();
    syncTabButtons();
    renderDrawerGrid();
  }

  function closeStickerDrawer() {
    drawerOpen = false;
    if (drawerEl) drawerEl.classList.add("hidden");
    if (btnOpenStickers) btnOpenStickers.classList.remove("is-active");
  }

  function toggleStickerDrawer() {
    if (drawerOpen) closeStickerDrawer();
    else openStickerDrawer();
  }

  // =========================================================================
  // SENDING STICKERS (1-on-1 RTDB E2EE/direct + Group Fanout)
  // =========================================================================
  async function sendStickerMessage(sticker) {
    if (!sticker || !sticker.dataUrl || !state.activeChatUid || !state.user) return;
    const receiverUid = state.activeChatUid;
    const isSavedChat = receiverUid === SAVED_CHAT_UID;
    const isGrp = String(receiverUid).startsWith("grp_");
    const memContact = Array.isArray(state.contacts)
      ? state.contacts.find((c) => c && c.uid === receiverUid)
      : await db.contacts.get(receiverUid);

    if (!isSavedChat && memContact && memContact.blocked) {
      showToast("Unblock this contact to send stickers.");
      return;
    }
    if (!isSavedChat && !isGrp && memContact && !isContactAccepted(memContact)) {
      showToast("Send a message request and wait for acceptance first.");
      return;
    }
    if (isGrp && window.NiribiliGroups && !window.NiribiliGroups.canSendMessage(memContact)) {
      showToast("Only group admins can send messages right now.");
      return;
    }

    if (typeof clearMyTyping === "function") clearMyTyping();
    const clientMsgId = makeClientId();
    const timestamp = typeof getMonotonicChatTimestamp === "function"
      ? getMonotonicChatTimestamp(receiverUid)
      : getAccurateNow();
    const replyPayload = state.replyingToMsg ? { ...state.replyingToMsg } : null;
    if (typeof cancelReplyingToMessage === "function") cancelReplyingToMessage();

    const stickerId = sticker.id || sticker.hash || clientMsgId;
    const stickerData = sticker.dataUrl;
    const stickerMime = sticker.mime || "image/webp";
    const previewLabel = "🎨 Sticker";

    const msgObj = {
      clientMsgId,
      chatUid: receiverUid,
      senderUid: state.user.uid,
      type: "sticker",
      mediaType: "sticker",
      stickerId,
      stickerData,
      stickerMime,
      text: "Sticker",
      timestamp,
      status: isSavedChat ? "seen" : "sending",
      reactions: {},
      replyTo: replyPayload,
      ...(isGrp ? { deliveredTo: [], seenBy: [] } : {})
    };

    // Instant optimistic UI render
    appendSingleMessageToDom(msgObj);
    if (memContact) {
      memContact.lastMessage = (isSavedChat ? "Note: " : "You: ") + previewLabel;
      memContact.lastMessageAt = timestamp;
      memContact.lastMsgFromMe = true;
      memContact.lastOutStatus = isSavedChat ? "seen" : "sending";
    }
    if (!isSavedChat && typeof window.updateChatListOutStatus === "function") {
      window.updateChatListOutStatus(receiverUid, clientMsgId, "sending", timestamp);
    }

    const persistPromise = Promise.all([
      db.messages.add(msgObj),
      db.contacts.update(receiverUid, {
        lastMessage: (isSavedChat ? "Note: " : "You: ") + previewLabel,
        lastMessageAt: timestamp,
        lastMsgFromMe: !isSavedChat,
        lastOutStatus: isSavedChat ? "" : "sending",
        lastPreviewIsReaction: false
      })
    ]).catch((err) => console.warn("Local sticker persist error:", err));

    scheduleRefreshContacts();
    scheduleDbStatsUpdate();

    if (isSavedChat) {
      await persistPromise;
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      return;
    }

    if (state.mode === "firebase" && state.firebase) {
      if (isGrp && window.NiribiliGroups && typeof window.NiribiliGroups.fanoutGroupMessage === "function") {
        try {
          const grpPayload = {
            clientMsgId,
            text: "Sticker",
            mediaType: "sticker",
            stickerId,
            stickerData,
            stickerMime,
            timestamp
          };
          if (replyPayload) grpPayload.replyTo = replyPayload;
          const ok = await window.NiribiliGroups.fanoutGroupMessage(receiverUid, grpPayload);
          await persistPromise;
          if (ok) {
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
          console.error("Group sticker send error:", err);
          await persistPromise;
          if (!(window.NiribiliTurboNet && window.NiribiliTurboNet.hasPending(clientMsgId))) {
            await upgradeMessageStatus(clientMsgId, "failed");
            if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "failed");
          }
        }
        return;
      }

      // 1-on-1 RTDB /inbox/ Post-Office with E2EE if available
      try {
        const isWeakNet = Boolean(window.NiribiliTurboNet && window.NiribiliTurboNet.isLowBandwidth());
        const payload = {
          clientMsgId,
          type: "sticker",
          mediaType: "sticker",
          stickerId,
          stickerData,
          stickerMime,
          senderUid: state.user.uid,
          senderUsername: state.user.username,
          senderName: state.user.displayName,
          senderPhoto: isWeakNet ? "" : (state.user.photoURL || ""),
          text: "Sticker",
          timestamp,
          serverTs: state.firebase.serverTimestamp ? state.firebase.serverTimestamp() : timestamp
        };
        if (replyPayload) payload.replyTo = replyPayload;

        if (typeof encryptForPeer === "function") {
          const secretFields = {
            text: "Sticker",
            mediaType: "sticker",
            stickerId,
            stickerData,
            stickerMime
          };
          if (replyPayload) secretFields.replyTo = replyPayload;
          const enc = await encryptForPeer(receiverUid, secretFields);
          if (enc) {
            payload.text = "🔒 Encrypted message";
            delete payload.stickerData;
            delete payload.replyTo;
            Object.assign(payload, enc);
          }
        }

        if (window.NiribiliTurboNet && typeof window.NiribiliTurboNet.enqueueAndSend === "function") {
          const sentOk = await window.NiribiliTurboNet.enqueueAndSend({
            clientMsgId,
            receiverUid,
            payload,
            previewText: previewLabel,
            timestamp
          });
          await persistPromise;
          if (sentOk) {
            const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
            if (upgraded && state.activeChatUid === receiverUid) {
              patchMessageStatusInDom(clientMsgId, "sent");
            }
            if (typeof triggerBackgroundPush === "function") {
              const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
              Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, previewLabel, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
            }
            if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          }
        } else {
          const { rtdb, ref, push } = state.firebase;
          await push(ref(rtdb, `inbox/${receiverUid}`), payload);
          if (typeof triggerBackgroundPush === "function") {
            const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
            Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, previewLabel, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
          }
          await persistPromise;
          const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
          if (upgraded && state.activeChatUid === receiverUid) {
            patchMessageStatusInDom(clientMsgId, "sent");
          }
          if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        }
      } catch (err) {
        console.error("Sticker send error:", err);
        await persistPromise;
        if (!(window.NiribiliTurboNet && window.NiribiliTurboNet.hasPending(clientMsgId))) {
          await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" }).catch(() => {});
          if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "failed");
          showToast("Weak network — sticker queued.");
        }
      }
    } else {
      await persistPromise;
      await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "sent" });
      if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "sent");
      if (typeof flashPostOfficeBadge === "function") flashPostOfficeBadge("Saved locally");
    }
  }

  // =========================================================================
  // RENDERING STICKERS IN CHAT (Frameless 148x148 + Tap to Save to Favorites)
  // =========================================================================
  function renderStickerMessageContent(container, msg) {
    if (!container || !msg) return;
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "nb-sticker-msg-wrap";

    const img = document.createElement("img");
    img.className = "nb-sticker-msg-img";
    img.src = msg.stickerData || "";
    img.alt = "Sticker";
    img.loading = "lazy";
    img.decoding = "async";

    wrap.addEventListener("click", (e) => {
      // Allow tapping sticker in chat to save to Favorites without blocking bubble long-press
      e.stopPropagation();
      if (!msg.stickerData) return;
      openStickerPopover({
        id: msg.stickerId || "",
        dataUrl: msg.stickerData,
        mime: msg.stickerMime || "image/webp"
      }, "chat");
    });

    wrap.appendChild(img);
    container.appendChild(wrap);
  }

  // Event wiring
  if (btnOpenStickers) {
    btnOpenStickers.addEventListener("click", (e) => {
      e.preventDefault();
      toggleStickerDrawer();
    });
  }
  if (els.composerInput) {
    els.composerInput.addEventListener("focus", () => {
      if (drawerOpen) closeStickerDrawer();
    });
  }

  // Expose globals for app.js & messaging/groups hooks
  window.renderStickerMessageContent = renderStickerMessageContent;
  window.closeStickerDrawer = closeStickerDrawer;
  window.openStickerDrawer = openStickerDrawer;
  window.NiribiliStickers = {
    openDrawer: openStickerDrawer,
    closeDrawer: closeStickerDrawer,
    openMaker: openStickerMakerModal,
    sendSticker: sendStickerMessage,
    saveToFavorites: saveChatStickerToFavorites,
    isFav: (id) => cachedFavIds.has(id)
  };

  // Preload sticker cache quietly
  loadAllStickersFromDb();

  return {
    openStickerDrawer,
    closeStickerDrawer,
    renderStickerMessageContent,
    sendStickerMessage
  };
}
