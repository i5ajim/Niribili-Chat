// =========================================================================
// NIRIBILI CHAT — STICKER STUDIO & DRAWER SYSTEM
// Custom Sticker Studio + Manage/Delete Mode + Favorites + Zero-Cloudinary RTDB
// =========================================================================

const MAX_STICKER_BYTES = 90 * 1024; // 90KB hard ceiling for RTDB Post-Office
const STICKER_CANVAS_SIZE = 512;

const SVG_ICONS = {
  starOutline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  starFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  sticker: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H8.2A5.2 5.2 0 0 0 3 8.2v7.6A5.2 5.2 0 0 0 8.2 21h5.3a2 2 0 0 0 1.41-.59l5.5-5.5A2 2 0 0 0 21 13.5V8.2A5.2 5.2 0 0 0 15.8 3h-.3Z"></path><path d="M14 20.8V16a2 2 0 0 1 2-2h4.8"></path><circle cx="9.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><circle cx="14.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><path d="M9.2 13.4c.8 1 2.2 1.3 3.4.8"></path></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3.5" width="18" height="17" rx="4"></rect><circle cx="8.75" cy="9.25" r="1.5"></circle><path d="M21 15l-4.6-4.6a1.5 1.5 0 0 0-2.12 0L6.5 18.2"></path></svg>`,
  shapeFit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4"></path><path d="M20 9V5a1 1 0 0 0-1-1h-4"></path><path d="M4 15v4a1 1 0 0 0 1 1h4"></path><path d="M20 15v4a1 1 0 0 1-1 1h-4"></path></svg>`,
  shapeSquare: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"></rect></svg>`,
  shapeCircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle></svg>`,
  shapeSquircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5c6.2 0 8.5 2.3 8.5 8.5s-2.3 8.5-8.5 8.5S3.5 18.2 3.5 12 5.8 3.5 12 3.5Z"></path></svg>`,
  borderOutline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><rect x="7" y="7" width="10" height="10" rx="2.5"></rect></svg>`,
  rotate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"></path><polyline points="21 3 21 9 15 9"></polyline></svg>`,
  flip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2 2"></line><polygon points="9 7 4 12 9 17 9 7"></polygon><polygon points="15 7 20 12 15 17 15 7"></polygon></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`,
  save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>`,
  sparkles: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"></path><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"></path></svg>`
};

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

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function traceSquircle(ctx, x, y, size) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2;
  const k = r * 0.88;
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.bezierCurveTo(cx + k, y, x + size, cy - k, x + size, cy);
  ctx.bezierCurveTo(x + size, cy + k, cx + k, y + size, cx, y + size);
  ctx.bezierCurveTo(cx - k, y + size, x, cy + k, x, cy);
  ctx.bezierCurveTo(x, cy - k, cx - k, y, cx, y);
  ctx.closePath();
}

function renderStickerToCanvas(img, size, options = {}) {
  const {
    shape = "fit", // "fit" | "square" | "circle" | "squircle"
    whiteBorder = false,
    rotate = 0, // 0 | 90 | 180 | 270
    flipX = false,
    caption = "",
    captionStyle = "outline" // "outline" | "pill"
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Pre-transform source image onto an offscreen canvas if rotated/flipped
  const rawW = img.naturalWidth || img.width || size;
  const rawH = img.naturalHeight || img.height || size;
  const isRotatedOdd = rotate === 90 || rotate === 270;
  const srcW = isRotatedOdd ? rawH : rawW;
  const srcH = isRotatedOdd ? rawW : rawH;

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const sctx = srcCanvas.getContext("2d");
  sctx.save();
  sctx.translate(srcW / 2, srcH / 2);
  if (flipX) sctx.scale(-1, 1);
  if (rotate) sctx.rotate((rotate * Math.PI) / 180);
  sctx.drawImage(img, -rawW / 2, -rawH / 2, rawW, rawH);
  sctx.restore();

  const pad = whiteBorder ? Math.round(size * 0.065) : Math.round(size * 0.02);
  const borderWidth = Math.max(4, Math.round(size * 0.042));
  const innerSize = size - pad * 2;

  const buildShapePath = (insetX, insetY, w, h) => {
    if (shape === "circle") {
      ctx.beginPath();
      ctx.arc(insetX + w / 2, insetY + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
      ctx.closePath();
    } else if (shape === "squircle") {
      traceSquircle(ctx, insetX, insetY, Math.min(w, h));
    } else if (shape === "square") {
      traceRoundedRect(ctx, insetX, insetY, w, h, Math.round(Math.min(w, h) * 0.16));
    } else {
      traceRoundedRect(ctx, insetX, insetY, w, h, Math.round(Math.min(w, h) * 0.08));
    }
  };

  if (shape === "fit") {
    const scale = Math.min(innerSize / srcW, innerSize / srcH);
    const dw = Math.round(srcW * scale);
    const dh = Math.round(srcH * scale);
    const dx = Math.floor((size - dw) / 2);
    const dy = Math.floor((size - dh) / 2);

    if (whiteBorder) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
      ctx.shadowBlur = Math.round(size * 0.032);
      ctx.shadowOffsetY = Math.round(size * 0.01);
      buildShapePath(dx, dy, dw, dh);
      ctx.lineWidth = borderWidth * 2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    if (whiteBorder) {
      buildShapePath(dx, dy, dw, dh);
      ctx.clip();
    }
    ctx.drawImage(srcCanvas, 0, 0, srcW, srcH, dx, dy, dw, dh);
    ctx.restore();
  } else {
    const side = Math.min(srcW, srcH);
    const sx = Math.floor((srcW - side) / 2);
    const sy = Math.floor((srcH - side) / 2);

    if (whiteBorder) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
      ctx.shadowBlur = Math.round(size * 0.034);
      ctx.shadowOffsetY = Math.round(size * 0.012);
      buildShapePath(pad, pad, innerSize, innerSize);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = borderWidth * 2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    buildShapePath(pad, pad, innerSize, innerSize);
    ctx.clip();
    ctx.drawImage(srcCanvas, sx, sy, side, side, pad, pad, innerSize, innerSize);
    ctx.restore();
  }

  // Optional caption overlay
  const trimmedCaption = String(caption || "").trim();
  if (trimmedCaption) {
    const maxTextWidth = size * 0.84;
    let fontSize = Math.round(size * 0.115);
    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Bengali", sans-serif`;
    while (ctx.measureText(trimmedCaption).width > maxTextWidth && fontSize > Math.round(size * 0.055)) {
      fontSize -= 2;
      ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Bengali", sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const textY = size - Math.round(size * 0.13);

    if (captionStyle === "pill") {
      const metrics = ctx.measureText(trimmedCaption);
      const pillW = Math.min(size * 0.9, metrics.width + fontSize * 1.1);
      const pillH = fontSize * 1.55;
      const pillX = (size - pillW) / 2;
      const pillY = textY - pillH / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = Math.round(size * 0.024);
      ctx.shadowOffsetY = Math.round(size * 0.008);
      traceRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(size * 0.008));
      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#ffffff";
      ctx.fillText(trimmedCaption, size / 2, textY + 1);
    } else {
      ctx.save();
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.24));
      ctx.strokeStyle = "#0f172a";
      ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
      ctx.shadowBlur = Math.round(size * 0.02);
      ctx.strokeText(trimmedCaption, size / 2, textY);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(trimmedCaption, size / 2, textY);
      ctx.restore();
    }
  }

  return canvas;
}

function encodeStickerFromImage(img, options = {}) {
  const sizes = [STICKER_CANVAS_SIZE, 384, 256, 192];
  const qualities = [0.86, 0.76, 0.66, 0.56, 0.44, 0.34];

  let bestDataUrl = "";
  let bestMime = "image/webp";
  let bestSize = Infinity;

  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = 4;
  probeCanvas.height = 4;
  const supportsWebp = probeCanvas.toDataURL("image/webp", 0.8).startsWith("data:image/webp");

  for (const dim of sizes) {
    const canvas = renderStickerToCanvas(img, dim, options);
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
  let manageMode = false;
  let selectedDeleteIds = new Set();
  let cachedStickers = [];
  let cachedFavIds = new Set();

  // Maker Studio modal state
  let makerFile = null;
  let makerImg = null;
  let makerShape = "fit"; // "fit" | "square" | "circle" | "squircle"
  let makerWhiteBorder = false;
  let makerRotate = 0;
  let makerFlipX = false;
  let makerCaption = "";
  let makerCaptionStyle = "outline"; // "outline" | "pill"
  let makerEncoded = null;
  let captionDebounceTimer = null;

  // Popover state
  let popoverSticker = null;
  let popoverContext = "drawer"; // "drawer" | "chat"

  // DOM refs
  const btnOpenStickers = $("btn-open-stickers");
  const btnAttachPhoto = $("btn-attach-photo");
  let drawerEl = null;
  let gridEl = null;
  let tabFavsBtn = null;
  let tabMineBtn = null;
  let manageToggleBtn = null;
  let manageBarEl = null;
  let manageCountEl = null;
  let manageDelSelectedBtn = null;

  let makerModalEl = null;
  let makerFileInput = null;
  let makerPreviewStage = null;
  let makerMetaLine = null;
  let makerSaveBtn = null;
  let makerSaveSendBtn = null;
  let makerBorderBtn = null;
  let makerCaptionInput = null;
  let makerCaptionStyleBtn = null;

  let popoverModalEl = null;
  let popoverPreviewEl = null;
  let popoverFavBtn = null;
  let popoverDeleteBtn = null;
  let popoverSendBtn = null;

  // Ensure photo button never holds sticky focus/active highlight on mobile tap
  if (btnAttachPhoto) {
    btnAttachPhoto.addEventListener("click", () => {
      try { btnAttachPhoto.blur(); } catch {}
    });
  }

  async function loadAllStickersFromDb() {
    if (!db || !db.stickers) return [];
    try {
      const rows = await db.stickers.toArray();
      rows.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      cachedStickers = rows;
      cachedFavIds = new Set(rows.filter((s) => s && s.isFav).map((s) => s.id));
      // Prune deleted IDs from selection set
      const validIds = new Set(rows.map((s) => s.id));
      for (const id of Array.from(selectedDeleteIds)) {
        if (!validIds.has(id)) selectedDeleteIds.delete(id);
      }
      return rows;
    } catch (err) {
      console.warn("Failed to load stickers:", err);
      return [];
    }
  }

  function setManageMode(nextState) {
    manageMode = Boolean(nextState);
    if (!manageMode) selectedDeleteIds.clear();
    syncManageUi();
    renderDrawerGrid();
  }

  function syncManageUi() {
    if (manageToggleBtn) {
      manageToggleBtn.classList.toggle("is-danger-active", manageMode);
      manageToggleBtn.setAttribute("aria-pressed", String(manageMode));
      manageToggleBtn.title = manageMode ? "Exit delete mode" : "Delete stickers";
    }
    if (manageBarEl) {
      manageBarEl.classList.toggle("hidden", !manageMode);
    }
    const count = selectedDeleteIds.size;
    if (manageCountEl) {
      manageCountEl.textContent = count > 0
        ? `${count} selected`
        : "Tap trash or select stickers to delete";
    }
    if (manageDelSelectedBtn) {
      manageDelSelectedBtn.disabled = count === 0;
      manageDelSelectedBtn.innerHTML = `${SVG_ICONS.trash}<span>Delete${count > 0 ? ` (${count})` : ""}</span>`;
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
          <button type="button" class="nb-sticker-tab is-active" data-tab="favs" role="tab" aria-selected="true">
            ${SVG_ICONS.starFilled}
            <span>Favorites</span>
            <span class="nb-sticker-tab-count" id="nb-stk-count-favs"></span>
          </button>
          <button type="button" class="nb-sticker-tab" data-tab="mine" role="tab" aria-selected="false">
            ${SVG_ICONS.sticker}
            <span>My Stickers</span>
            <span class="nb-sticker-tab-count" id="nb-stk-count-mine"></span>
          </button>
        </div>
        <div class="nb-sticker-head-actions">
          <button type="button" class="nb-sticker-create-btn" id="btn-sticker-create" title="Add custom sticker">
            ${SVG_ICONS.plus}
            <span>Add Sticker</span>
          </button>
          <button type="button" class="nb-sticker-icon-btn" id="btn-sticker-manage" aria-label="Delete stickers" title="Delete stickers" aria-pressed="false">
            ${SVG_ICONS.trash}
          </button>
          <button type="button" class="nb-sticker-icon-btn" id="btn-sticker-drawer-close" aria-label="Close stickers" title="Close">
            ${SVG_ICONS.close}
          </button>
        </div>
      </div>
      <div class="nb-sticker-manage-bar hidden" id="nb-sticker-manage-bar">
        <div class="nb-sticker-manage-info">
          ${SVG_ICONS.trash}
          <span id="nb-sticker-manage-count">Tap trash or select stickers to delete</span>
        </div>
        <div class="nb-sticker-manage-actions">
          <button type="button" class="nb-sticker-manage-del-btn" id="btn-sticker-del-selected" disabled>
            ${SVG_ICONS.trash}
            <span>Delete</span>
          </button>
          <button type="button" class="nb-sticker-manage-done-btn" id="btn-sticker-manage-done">Done</button>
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
    manageToggleBtn = drawerEl.querySelector("#btn-sticker-manage");
    manageBarEl = drawerEl.querySelector("#nb-sticker-manage-bar");
    manageCountEl = drawerEl.querySelector("#nb-sticker-manage-count");
    manageDelSelectedBtn = drawerEl.querySelector("#btn-sticker-del-selected");

    tabFavsBtn.addEventListener("click", () => {
      activeTab = "favs";
      selectedDeleteIds.clear();
      syncTabButtons();
      syncManageUi();
      renderDrawerGrid();
    });
    tabMineBtn.addEventListener("click", () => {
      activeTab = "mine";
      selectedDeleteIds.clear();
      syncTabButtons();
      syncManageUi();
      renderDrawerGrid();
    });
    drawerEl.querySelector("#btn-sticker-create").addEventListener("click", () => {
      if (manageMode) setManageMode(false);
      openStickerMakerModal();
    });
    manageToggleBtn.addEventListener("click", () => {
      if (cachedStickers.length === 0) {
        showToast("No stickers to delete yet.");
        return;
      }
      setManageMode(!manageMode);
    });
    drawerEl.querySelector("#btn-sticker-manage-done").addEventListener("click", () => {
      setManageMode(false);
    });
    manageDelSelectedBtn.addEventListener("click", async () => {
      const ids = Array.from(selectedDeleteIds);
      if (!ids.length) return;
      await deleteStickersBatch(ids);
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
    makerModalEl.setAttribute("aria-label", "Sticker Studio");
    makerModalEl.innerHTML = `
      <div class="nb-sticker-modal-card">
        <div class="nb-sticker-modal-head">
          <div class="nb-sticker-modal-title-wrap">
            <div class="nb-sticker-modal-badge">${SVG_ICONS.sparkles}</div>
            <div>
              <h3 class="nb-sticker-modal-title">Sticker Studio</h3>
              <div class="nb-sticker-modal-sub">Cutout, die-cut outline &amp; caption</div>
            </div>
          </div>
          <button type="button" class="nb-sticker-icon-btn" id="btn-maker-close" aria-label="Close">
            ${SVG_ICONS.close}
          </button>
        </div>

        <input type="file" id="nb-sticker-file-input" accept="image/*" style="display:none;" />

        <div class="nb-sticker-preview-stage" id="nb-sticker-preview-stage" title="Tap or drop an image">
          <div class="nb-sticker-preview-placeholder">
            <div class="nb-sticker-upload-circle">${SVG_ICONS.upload}</div>
            <span style="font-weight:600;color:var(--text-primary);">Tap or drop a photo</span>
            <span style="font-size:11px;opacity:0.8;">PNG, JPG, WebP supported</span>
          </div>
        </div>

        <div class="nb-sticker-studio-controls">
          <div class="nb-sticker-shape-grid" role="group" aria-label="Sticker shape">
            <button type="button" class="nb-sticker-shape-btn is-active" data-shape="fit">
              ${SVG_ICONS.shapeFit}
              <span>Fit</span>
            </button>
            <button type="button" class="nb-sticker-shape-btn" data-shape="square">
              ${SVG_ICONS.shapeSquare}
              <span>Square</span>
            </button>
            <button type="button" class="nb-sticker-shape-btn" data-shape="circle">
              ${SVG_ICONS.shapeCircle}
              <span>Circle</span>
            </button>
            <button type="button" class="nb-sticker-shape-btn" data-shape="squircle">
              ${SVG_ICONS.shapeSquircle}
              <span>Badge</span>
            </button>
          </div>

          <div class="nb-sticker-tools-row">
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-border" aria-pressed="false">
              ${SVG_ICONS.borderOutline}
              <span>White Outline</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-rotate" title="Rotate 90°">
              ${SVG_ICONS.rotate}
              <span>Rotate</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-flip" title="Flip horizontally">
              ${SVG_ICONS.flip}
              <span>Flip</span>
            </button>
          </div>

          <div class="nb-sticker-caption-row">
            <input type="text" id="nb-sticker-caption-input" class="nb-sticker-caption-input" maxlength="28" placeholder="Add sticker text (optional)..." autocomplete="off" />
            <button type="button" class="nb-sticker-caption-style-btn is-active" id="btn-maker-caption-style" title="Toggle text style">Outline</button>
          </div>
        </div>

        <div class="nb-sticker-meta-line" id="nb-sticker-meta-line">
          ${SVG_ICONS.sparkles}
          <span>512×512 WebP · Auto-compressed ≤ 90KB</span>
        </div>

        <div class="nb-sticker-modal-actions">
          <button type="button" class="nb-sticker-btn-secondary" id="btn-maker-pick">
            ${SVG_ICONS.upload}
            <span>Photo</span>
          </button>
          <button type="button" class="nb-sticker-btn-secondary" id="btn-maker-save" disabled>
            ${SVG_ICONS.save}
            <span>Save</span>
          </button>
          <button type="button" class="nb-sticker-btn-primary" id="btn-maker-save-send" disabled>
            ${SVG_ICONS.send}
            <span>Send</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(makerModalEl);

    makerFileInput = makerModalEl.querySelector("#nb-sticker-file-input");
    makerPreviewStage = makerModalEl.querySelector("#nb-sticker-preview-stage");
    makerMetaLine = makerModalEl.querySelector("#nb-sticker-meta-line");
    makerSaveBtn = makerModalEl.querySelector("#btn-maker-save");
    makerSaveSendBtn = makerModalEl.querySelector("#btn-maker-save-send");
    makerBorderBtn = makerModalEl.querySelector("#btn-maker-border");
    makerCaptionInput = makerModalEl.querySelector("#nb-sticker-caption-input");
    makerCaptionStyleBtn = makerModalEl.querySelector("#btn-maker-caption-style");

    const closeMaker = () => {
      makerModalEl.classList.add("hidden");
      makerFile = null;
      makerImg = null;
      makerEncoded = null;
      if (captionDebounceTimer) {
        clearTimeout(captionDebounceTimer);
        captionDebounceTimer = null;
      }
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

    // Drag & drop support on preview stage
    makerPreviewStage.addEventListener("dragover", (e) => {
      e.preventDefault();
      makerPreviewStage.classList.add("is-dragover");
    });
    makerPreviewStage.addEventListener("dragleave", () => {
      makerPreviewStage.classList.remove("is-dragover");
    });
    makerPreviewStage.addEventListener("drop", (e) => {
      e.preventDefault();
      makerPreviewStage.classList.remove("is-dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handlePickedFile(file);
    });

    // Shape buttons
    const shapeBtns = makerModalEl.querySelectorAll(".nb-sticker-shape-btn");
    shapeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextShape = btn.getAttribute("data-shape") || "fit";
        if (makerShape === nextShape) return;
        makerShape = nextShape;
        shapeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        if (makerImg) processMakerPreview();
      });
    });

    // White die-cut outline toggle
    makerBorderBtn.addEventListener("click", () => {
      makerWhiteBorder = !makerWhiteBorder;
      makerBorderBtn.classList.toggle("is-active", makerWhiteBorder);
      makerBorderBtn.setAttribute("aria-pressed", String(makerWhiteBorder));
      if (makerImg) processMakerPreview();
    });

    // Rotate 90 deg
    makerModalEl.querySelector("#btn-maker-rotate").addEventListener("click", () => {
      if (!makerImg) {
        triggerPick();
        return;
      }
      makerRotate = (makerRotate + 90) % 360;
      processMakerPreview();
    });

    // Flip horizontal
    makerModalEl.querySelector("#btn-maker-flip").addEventListener("click", () => {
      if (!makerImg) {
        triggerPick();
        return;
      }
      makerFlipX = !makerFlipX;
      makerModalEl.querySelector("#btn-maker-flip").classList.toggle("is-active", makerFlipX);
      processMakerPreview();
    });

    // Caption input
    makerCaptionInput.addEventListener("input", () => {
      makerCaption = makerCaptionInput.value || "";
      if (!makerImg) return;
      if (captionDebounceTimer) clearTimeout(captionDebounceTimer);
      captionDebounceTimer = setTimeout(() => {
        captionDebounceTimer = null;
        processMakerPreview();
      }, 140);
    });

    // Caption style toggle (Outline vs Pill)
    makerCaptionStyleBtn.addEventListener("click", () => {
      makerCaptionStyle = makerCaptionStyle === "outline" ? "pill" : "outline";
      makerCaptionStyleBtn.textContent = makerCaptionStyle === "outline" ? "Outline" : "Pill";
      if (makerImg && makerCaption.trim()) processMakerPreview();
    });

    async function handlePickedFile(file) {
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Please select a valid image file.");
        return;
      }
      makerFile = file;
      makerRotate = 0;
      makerFlipX = false;
      makerModalEl.querySelector("#btn-maker-flip").classList.remove("is-active");
      makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>Processing sticker...</span>`;
      makerSaveBtn.disabled = true;
      makerSaveSendBtn.disabled = true;
      try {
        makerImg = await loadImageFromFile(file);
        processMakerPreview();
      } catch (err) {
        console.error("Sticker decode error:", err);
        makerMetaLine.textContent = "Could not load image.";
        showToast("Could not decode image.");
      }
    }

    makerFileInput.addEventListener("change", () => {
      const file = makerFileInput.files && makerFileInput.files[0];
      if (file) handlePickedFile(file);
    });

    async function commitStickerFromStudio(andSend = false) {
      if (!makerEncoded || !makerEncoded.dataUrl) return;
      makerSaveBtn.disabled = true;
      makerSaveSendBtn.disabled = true;
      try {
        const hash = await computeSha256Hex(makerEncoded.dataUrl);
        let record = db && db.stickers ? await db.stickers.get(hash) : null;
        const alreadyExists = Boolean(record);

        if (!record) {
          record = {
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
        }

        await loadAllStickersFromDb();
        closeMaker();
        activeTab = "mine";
        syncTabButtons();
        renderDrawerGrid();

        if (andSend && state.activeChatUid) {
          await sendStickerMessage(record);
          if (!alreadyExists) showToast("Sticker saved & sent!");
        } else {
          showToast(alreadyExists ? "This sticker is already in your collection." : "Sticker added to your collection!");
        }
      } catch (err) {
        console.error("Sticker save error:", err);
        showToast("Failed to save sticker.");
      } finally {
        makerSaveBtn.disabled = false;
        makerSaveSendBtn.disabled = false;
      }
    }

    makerSaveBtn.addEventListener("click", () => commitStickerFromStudio(false));
    makerSaveSendBtn.addEventListener("click", () => commitStickerFromStudio(true));
  }

  function processMakerPreview() {
    if (!makerImg) return;
    makerEncoded = encodeStickerFromImage(makerImg, {
      shape: makerShape,
      whiteBorder: makerWhiteBorder,
      rotate: makerRotate,
      flipX: makerFlipX,
      caption: makerCaption,
      captionStyle: makerCaptionStyle
    });
    makerPreviewStage.innerHTML = "";
    makerPreviewStage.classList.add("has-image");
    const imgEl = document.createElement("img");
    imgEl.src = makerEncoded.dataUrl;
    imgEl.alt = "Sticker preview";
    makerPreviewStage.appendChild(imgEl);
    const kb = (makerEncoded.byteSize / 1024).toFixed(1);
    const fmt = makerEncoded.mime === "image/webp" ? "WebP" : "PNG";
    makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>${makerEncoded.width}×${makerEncoded.height} ${fmt} · ${kb} KB</span>`;
    makerSaveBtn.disabled = false;
    makerSaveSendBtn.disabled = false;
  }

  function openStickerMakerModal() {
    ensureMakerModalDom();
    makerFile = null;
    makerImg = null;
    makerEncoded = null;
    makerShape = "fit";
    makerWhiteBorder = false;
    makerRotate = 0;
    makerFlipX = false;
    makerCaption = "";
    makerCaptionStyle = "outline";

    makerModalEl.querySelectorAll(".nb-sticker-shape-btn").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-shape") === "fit");
    });
    makerBorderBtn.classList.remove("is-active");
    makerBorderBtn.setAttribute("aria-pressed", "false");
    makerModalEl.querySelector("#btn-maker-flip").classList.remove("is-active");
    makerCaptionInput.value = "";
    makerCaptionStyleBtn.textContent = "Outline";

    makerPreviewStage.classList.remove("has-image", "is-dragover");
    makerPreviewStage.innerHTML = `
      <div class="nb-sticker-preview-placeholder">
        <div class="nb-sticker-upload-circle">${SVG_ICONS.upload}</div>
        <span style="font-weight:600;color:var(--text-primary);">Tap or drop a photo</span>
        <span style="font-size:11px;opacity:0.8;">PNG, JPG, WebP supported</span>
      </div>
    `;
    makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>512×512 WebP · Auto-compressed ≤ 90KB</span>`;
    makerSaveBtn.disabled = true;
    makerSaveSendBtn.disabled = true;

    const canSendNow = Boolean(state && state.activeChatUid);
    makerSaveSendBtn.classList.toggle("hidden", !canSendNow);
    if (!canSendNow) {
      makerSaveBtn.classList.remove("nb-sticker-btn-secondary");
      makerSaveBtn.classList.add("nb-sticker-btn-primary");
    } else {
      makerSaveBtn.classList.remove("nb-sticker-btn-primary");
      makerSaveBtn.classList.add("nb-sticker-btn-secondary");
    }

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
          <button type="button" class="nb-sticker-btn-primary" id="btn-stk-pop-send">
            ${SVG_ICONS.send}
            <span>Send Sticker</span>
          </button>
          <button type="button" class="nb-sticker-btn-secondary" id="btn-stk-pop-fav">
            ${SVG_ICONS.starOutline}
            <span>Add to Favorites</span>
          </button>
          <button type="button" class="nb-sticker-btn-danger" id="btn-stk-pop-delete">
            ${SVG_ICONS.trash}
            <span>Delete Sticker</span>
          </button>
          <button type="button" class="nb-sticker-btn-secondary" id="btn-stk-pop-cancel">
            <span>Cancel</span>
          </button>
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
      popoverFavBtn.innerHTML = isFav
        ? `${SVG_ICONS.starFilled}<span>Remove from Favorites</span>`
        : `${SVG_ICONS.starOutline}<span>Save to Favorites</span>`;
    } else {
      popoverSendBtn.classList.remove("hidden");
      popoverDeleteBtn.classList.remove("hidden");
      popoverFavBtn.innerHTML = sticker.isFav
        ? `${SVG_ICONS.starFilled}<span>Remove from Favorites</span>`
        : `${SVG_ICONS.starOutline}<span>Add to Favorites</span>`;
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
    syncTabButtons();
    if (drawerOpen) renderDrawerGrid();
    showToast(nextFav ? "Added to Favorites" : "Removed from Favorites");
  }

  async function saveChatStickerToFavorites(stickerObj) {
    if (!db || !db.stickers || !stickerObj || !stickerObj.dataUrl) return;
    const hash = stickerObj.id || (await computeSha256Hex(stickerObj.dataUrl));
    const existing = await db.stickers.get(hash);
    if (existing) {
      const nextFav = existing.isFav ? 0 : 1;
      await db.stickers.update(hash, { isFav: nextFav });
      await loadAllStickersFromDb();
      syncTabButtons();
      if (drawerOpen) renderDrawerGrid();
      showToast(nextFav ? "Saved to Favorites" : "Removed from Favorites");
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
    syncTabButtons();
    if (drawerOpen) renderDrawerGrid();
    showToast("Saved sticker to Favorites");
  }

  async function deleteStickerById(stickerId) {
    if (!db || !db.stickers || !stickerId) return;
    await db.stickers.delete(stickerId);
    selectedDeleteIds.delete(stickerId);
    await loadAllStickersFromDb();
    if (cachedStickers.length === 0 && manageMode) {
      manageMode = false;
    }
    syncTabButtons();
    syncManageUi();
    if (drawerOpen) renderDrawerGrid();
    showToast("Sticker deleted.");
  }

  async function deleteStickersBatch(ids) {
    if (!db || !db.stickers || !Array.isArray(ids) || !ids.length) return;
    await Promise.all(ids.map((id) => db.stickers.delete(id).catch(() => {})));
    selectedDeleteIds.clear();
    await loadAllStickersFromDb();
    if (cachedStickers.length === 0) {
      manageMode = false;
    }
    syncTabButtons();
    syncManageUi();
    if (drawerOpen) renderDrawerGrid();
    showToast(ids.length === 1 ? "1 sticker deleted." : `${ids.length} stickers deleted.`);
  }

  function syncTabButtons() {
    if (!tabFavsBtn || !tabMineBtn) return;
    const isFavTab = activeTab === "favs";
    tabFavsBtn.classList.toggle("is-active", isFavTab);
    tabFavsBtn.setAttribute("aria-selected", String(isFavTab));
    tabMineBtn.classList.toggle("is-active", !isFavTab);
    tabMineBtn.setAttribute("aria-selected", String(!isFavTab));

    const favCount = cachedStickers.filter((s) => s && s.isFav).length;
    const allCount = cachedStickers.length;
    const favCountEl = drawerEl && drawerEl.querySelector("#nb-stk-count-favs");
    const mineCountEl = drawerEl && drawerEl.querySelector("#nb-stk-count-mine");
    if (favCountEl) favCountEl.textContent = favCount > 0 ? String(favCount) : "";
    if (mineCountEl) mineCountEl.textContent = allCount > 0 ? String(allCount) : "";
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
          <div class="nb-sticker-empty-icon">${SVG_ICONS.starOutline}</div>
          <div class="nb-sticker-empty-title">No favorite stickers yet</div>
          <div class="nb-sticker-empty-sub">Create a custom sticker or tap any received sticker in chat to save it here.</div>
          <button type="button" class="nb-sticker-empty-cta" data-empty-add="1">${SVG_ICONS.plus}<span>Add Sticker</span></button>
        `
        : `
          <div class="nb-sticker-empty-icon">${SVG_ICONS.sticker}</div>
          <div class="nb-sticker-empty-title">Create your first sticker</div>
          <div class="nb-sticker-empty-sub">Turn any photo into a custom cutout sticker with outlines and captions.</div>
          <button type="button" class="nb-sticker-empty-cta" data-empty-add="1">${SVG_ICONS.plus}<span>Add Sticker</span></button>
        `;
      const ctaBtn = empty.querySelector("[data-empty-add]");
      if (ctaBtn) {
        ctaBtn.addEventListener("click", () => openStickerMakerModal());
      }
      gridEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();

    // Quick "+ Add" tile inside My Stickers when not in Manage Mode
    if (activeTab === "mine" && !manageMode) {
      const addTile = document.createElement("button");
      addTile.type = "button";
      addTile.className = "nb-sticker-tile is-add-tile";
      addTile.title = "Add new sticker";
      addTile.innerHTML = `${SVG_ICONS.plus}<span>Add</span>`;
      addTile.addEventListener("click", () => openStickerMakerModal());
      frag.appendChild(addTile);
    }

    for (const stk of items) {
      const isSelected = selectedDeleteIds.has(stk.id);
      const tile = document.createElement("div");
      tile.className = "nb-sticker-tile"
        + (manageMode ? " is-manage-mode" : "")
        + (isSelected ? " is-selected" : "");
      tile.title = manageMode
        ? "Tap to select · Tap trash to delete"
        : "Tap to send · Long press for options";

      const img = document.createElement("img");
      img.src = stk.dataUrl;
      img.alt = "Sticker";
      img.loading = "lazy";
      img.decoding = "async";

      if (manageMode) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "nb-sticker-tile-del";
        delBtn.innerHTML = SVG_ICONS.trash;
        delBtn.title = "Delete sticker";
        delBtn.setAttribute("aria-label", "Delete sticker");
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteStickerById(stk.id);
        });

        const checkBadge = document.createElement("span");
        checkBadge.className = "nb-sticker-tile-check";
        checkBadge.innerHTML = SVG_ICONS.check;
        checkBadge.setAttribute("aria-hidden", "true");

        tile.addEventListener("click", () => {
          if (selectedDeleteIds.has(stk.id)) {
            selectedDeleteIds.delete(stk.id);
            tile.classList.remove("is-selected");
          } else {
            selectedDeleteIds.add(stk.id);
            tile.classList.add("is-selected");
          }
          syncManageUi();
        });

        tile.append(img, delBtn, checkBadge);
      } else {
        const starBtn = document.createElement("button");
        starBtn.type = "button";
        starBtn.className = "nb-sticker-tile-star" + (stk.isFav ? " is-fav" : "");
        starBtn.innerHTML = stk.isFav ? SVG_ICONS.starFilled : SVG_ICONS.starOutline;
        starBtn.title = stk.isFav ? "Remove favorite" : "Add favorite";
        starBtn.setAttribute("aria-label", stk.isFav ? "Remove favorite" : "Add favorite");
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
          if (starBtn.contains(e.target)) return;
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
          if (starBtn.contains(e.target) || lpTriggered) return;
          sendStickerMessage(stk);
        });

        tile.append(img, starBtn);
      }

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
    syncManageUi();
    renderDrawerGrid();
  }

  function closeStickerDrawer() {
    drawerOpen = false;
    manageMode = false;
    selectedDeleteIds.clear();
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
      try { btnOpenStickers.blur(); } catch {}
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
    deleteSticker: deleteStickerById,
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
