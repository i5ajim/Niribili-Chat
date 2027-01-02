// =========================================================================
// NIRIBILI CHAT — STICKER STUDIO & DRAWER SYSTEM
// Animated GIF / Telegram Sticker Studio + Zoom/Pan + Magic Cutout +
// Motion FX + Keyboard Import + Ultra-Low-Bandwidth Zero-Cloudinary RTDB
// =========================================================================

import {
  detectStickerMediaKind,
  decodeGifFrames,
  decodeAnimatedWebpFrames,
  decodeVideoFileToFrames,
  isAnimatedWebpBytes,
  subsampleFrames,
  encodeFramesToGifBytes,
  uint8ArrayToDataUrl
} from "/js/gif-codec.js";
import {
  SVG_EMOJI_PACKS,
  getSvgEmojiIconUrl,
  getSvgEmojiItemByKey,
  SVG_EMOJI_MARKER,
  CUSTOM_EMOJI_MARKER,
  CUSTOM_EMOJI_PLACEHOLDER,
  encodeSvgEmojiChar,
  encodeCustomEmojiToken,
  getComposerTokenForCustomEmoji,
  hasComposerCustomEmojiToken,
  getCachedSvgEmojiUrl,
  hydrateSvgEmojiImgUrls,
  normalizeCustomEmojiId,
  registerCustomEmojiEntry,
  unregisterCustomEmojiEntry,
  getCustomEmojiEntry,
  getAllCustomEmojiEntries,
  setCustomEmojiRemoteFetcher,
  tokenizeTextWithSvgEmojiPacks,
  createSvgEmojiImgElement,
  createCustomEmojiImgElement
} from "/js/svg-emoji-packs.js";

const MAX_STATIC_STICKER_BYTES = 64 * 1024;        // 64KB crisp budget for static WebP stickers
const MAX_ANIMATED_PASSTHROUGH_BYTES = 380 * 1024; // 380KB zero-loss passthrough for original GIF/WebP
const MAX_ANIMATED_STICKER_BYTES = 240 * 1024;     // 240KB HD delta-compressed ceiling for edited/large GIFs
const STICKER_CANVAS_SIZE = 320;                   // 2x Retina for 148px chat display

const SVG_ICONS = {
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>`,
  starOutline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  starFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`,
  sticker: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H8.2A5.2 5.2 0 0 0 3 8.2v7.6A5.2 5.2 0 0 0 8.2 21h5.3a2 2 0 0 0 1.41-.59l5.5-5.5A2 2 0 0 0 21 13.5V8.2A5.2 5.2 0 0 0 15.8 3h-.3Z"></path><path d="M14 20.8V16a2 2 0 0 1 2-2h4.8"></path><circle cx="9.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><circle cx="14.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><path d="M9.2 13.4c.8 1 2.2 1.3 3.4.8"></path></svg>`,
  emoji: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.2"></circle><path d="M8.4 14.1c1 1.7 2.2 2.4 3.6 2.4s2.6-.7 3.6-2.4"></path><circle cx="9" cy="10" r="1" fill="currentColor" stroke="none"></circle><circle cx="15" cy="10" r="1" fill="currentColor" stroke="none"></circle></svg>`,
  pack: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7h-7.5l-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z"></path></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>`,
  backspace: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 6H9.2a2 2 0 0 0-1.56.75L3 12l4.64 5.25A2 2 0 0 0 9.2 18H21a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 21 6Z"></path><line x1="12" y1="9.5" x2="17" y2="14.5"></line><line x1="17" y1="9.5" x2="12" y2="14.5"></line></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
  minus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
  zoomIn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>`,
  zoomOut: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>`,
  keyboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3"></rect><path d="M6.5 9h.01M10 9h.01M13.5 9h.01M17 9h.01M6.5 12.5h.01M10 12.5h.01M13.5 12.5h.01M17 12.5h.01M8 16h8"></path></svg>`,
  magicWand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5"></path></svg>`,
  motion: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12c1.5-4 3.5-4 5 0s3.5 4 5 0 3.5-4 5 0"></path><path d="M4 17c1.5-2.5 3.5-2.5 5 0s3.5 2.5 5 0 3.5-2.5 5 0" opacity="0.55"></path></svg>`,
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
  flipV: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12" stroke-dasharray="2 2"></line><polygon points="7 9 12 4 17 9 7 9"></polygon><polygon points="7 15 12 20 17 15 7 15"></polygon></svg>`,
  text: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>`,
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

function loadImageFromBlobOrUrl(source) {
  return new Promise((resolve, reject) => {
    const isBlob = source instanceof Blob;
    const url = isBlob ? URL.createObjectURL(source) : String(source);
    const img = new Image();
    if (!isBlob && !url.startsWith("data:") && !url.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (isBlob) URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      if (isBlob) URL.revokeObjectURL(url);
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

/**
 * 1-tap corner-flood Magic Background Cutout for solid/uniform backgrounds.
 * Samples the 4 corners, floods connected matching pixels to transparent, and
 * softly feathers boundary pixels for clean Telegram-style die-cut stickers.
 */
function applyMagicBgCutout(canvas, tolerance = 46) {
  const w = canvas.width;
  const h = canvas.height;
  if (w < 4 || h < 4) return canvas;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample corners that aren't already transparent
  const cornerCoords = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1]
  ];
  const seeds = [];
  for (const [cx, cy] of cornerCoords) {
    const idx = (cy * w + cx) * 4;
    if (data[idx + 3] > 200) {
      seeds.push([cx, cy, data[idx], data[idx + 1], data[idx + 2]]);
    }
  }
  if (!seeds.length) return canvas;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const tolSq = tolerance * tolerance * 3;
  const featherTolSq = (tolerance + 18) * (tolerance + 18) * 3;

  for (const [sx, sy, sr, sg, sb] of seeds) {
    const startPos = sy * w + sx;
    if (visited[startPos]) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = startPos;
    visited[startPos] = 1;

    while (head < tail) {
      const pos = queue[head++];
      const p4 = pos * 4;
      const dr = data[p4] - sr;
      const dg = data[p4 + 1] - sg;
      const db = data[p4 + 2] - sb;
      const distSq = dr * dr + dg * dg + db * db;

      if (distSq <= tolSq) {
        data[p4 + 3] = 0;
        const x = pos % w;
        const y = (pos - x) / w;
        if (x > 0 && !visited[pos - 1]) { visited[pos - 1] = 1; queue[tail++] = pos - 1; }
        if (x + 1 < w && !visited[pos + 1]) { visited[pos + 1] = 1; queue[tail++] = pos + 1; }
        if (y > 0 && !visited[pos - w]) { visited[pos - w] = 1; queue[tail++] = pos - w; }
        if (y + 1 < h && !visited[pos + w]) { visited[pos + w] = 1; queue[tail++] = pos + w; }
      } else if (distSq <= featherTolSq) {
        const ratio = (distSq - tolSq) / Math.max(1, featherTolSq - tolSq);
        data[p4 + 3] = Math.min(data[p4 + 3], Math.round(ratio * 255));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function renderStickerToCanvas(img, size, options = {}) {
  const {
    shape = "fit", // "fit" | "square" | "circle" | "squircle"
    whiteBorder = false,
    removeBg = false,
    rotate = 0, // 0 | 90 | 180 | 270
    flipX = false,
    flipY = false,
    zoom = 1, // 0.5 .. 3.0
    panX = 0, // normalized -0.5 .. 0.5
    panY = 0, // normalized -0.5 .. 0.5
    caption = "",
    captionStyle = "outline", // "outline" | "pill"
    extraRotateDeg = 0,
    extraScale = 1,
    extraOffsetX = 0,
    extraOffsetY = 0
  } = options;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // Pre-transform source image onto an offscreen canvas (rotate/flip + optional Magic BG Cutout)
  const rawW = img.naturalWidth || img.width || size;
  const rawH = img.naturalHeight || img.height || size;
  const isRotatedOdd = rotate === 90 || rotate === 270;
  const srcW = isRotatedOdd ? rawH : rawW;
  const srcH = isRotatedOdd ? rawW : rawH;

  // Cap offscreen source size for fast processing & low memory
  const maxSrcDim = Math.max(size * 2, 360);
  const srcDownScale = Math.min(1, maxSrcDim / Math.max(srcW, srcH));
  const effW = Math.max(1, Math.round(srcW * srcDownScale));
  const effH = Math.max(1, Math.round(srcH * srcDownScale));

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = effW;
  srcCanvas.height = effH;
  const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  sctx.save();
  sctx.translate(effW / 2, effH / 2);
  if (flipX || flipY) sctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  if (rotate) sctx.rotate((rotate * Math.PI) / 180);
  sctx.drawImage(img, (-rawW * srcDownScale) / 2, (-rawH * srcDownScale) / 2, rawW * srcDownScale, rawH * srcDownScale);
  sctx.restore();

  if (removeBg) {
    applyMagicBgCutout(srcCanvas);
  }

  const pad = whiteBorder ? Math.round(size * 0.068) : Math.round(size * 0.025);
  const borderWidth = Math.max(3, Math.round(size * 0.04));
  const innerSize = size - pad * 2;
  const clampedZoom = Math.max(0.5, Math.min(3.0, Number(zoom) || 1));
  const offX = (Number(panX) || 0) * size + (Number(extraOffsetX) || 0) * size;
  const offY = (Number(panY) || 0) * size + (Number(extraOffsetY) || 0) * size;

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

  ctx.save();
  if (extraRotateDeg || extraScale !== 1) {
    ctx.translate(size / 2, size / 2);
    if (extraRotateDeg) ctx.rotate((extraRotateDeg * Math.PI) / 180);
    if (extraScale !== 1) ctx.scale(extraScale, extraScale);
    ctx.translate(-size / 2, -size / 2);
  }

  if (shape === "fit") {
    const baseScale = Math.min(innerSize / effW, innerSize / effH);
    const dw = Math.round(effW * baseScale * clampedZoom);
    const dh = Math.round(effH * baseScale * clampedZoom);
    const dx = Math.floor((size - dw) / 2 + offX);
    const dy = Math.floor((size - dh) / 2 + offY);

    if (whiteBorder) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
      ctx.shadowBlur = Math.round(size * 0.032);
      ctx.shadowOffsetY = Math.round(size * 0.01);
      if (removeBg) {
        // Die-cut outline around transparent silhouette
        const step = Math.max(2, Math.round(borderWidth * 0.7));
        const sil = document.createElement("canvas");
        sil.width = size;
        sil.height = size;
        const silCtx = sil.getContext("2d");
        silCtx.drawImage(srcCanvas, 0, 0, effW, effH, dx, dy, dw, dh);
        silCtx.globalCompositeOperation = "source-in";
        silCtx.fillStyle = "#ffffff";
        silCtx.fillRect(0, 0, size, size);
        for (let a = 0; a < 8; a++) {
          const rad = (a * Math.PI) / 4;
          ctx.drawImage(sil, Math.round(Math.cos(rad) * step), Math.round(Math.sin(rad) * step));
        }
      } else {
        const bx = Math.max(pad, dx);
        const by = Math.max(pad, dy);
        const bw = Math.min(size - pad - bx, dw - (bx - dx));
        const bh = Math.min(size - pad - by, dh - (by - dy));
        if (bw > 4 && bh > 4) {
          buildShapePath(bx, by, bw, bh);
          ctx.lineWidth = borderWidth * 2;
          ctx.lineJoin = "round";
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.save();
    if (whiteBorder && !removeBg) {
      const bx = Math.max(pad, dx);
      const by = Math.max(pad, dy);
      const bw = Math.min(size - pad - bx, dw - (bx - dx));
      const bh = Math.min(size - pad - by, dh - (by - dy));
      if (bw > 4 && bh > 4) {
        buildShapePath(bx, by, bw, bh);
        ctx.clip();
      }
    }
    ctx.drawImage(srcCanvas, 0, 0, effW, effH, dx, dy, dw, dh);
    ctx.restore();
  } else {
    const coverScale = Math.max(innerSize / effW, innerSize / effH) * clampedZoom;
    const dw = effW * coverScale;
    const dh = effH * coverScale;
    const dx = (size - dw) / 2 + offX;
    const dy = (size - dh) / 2 + offY;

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
    ctx.drawImage(srcCanvas, 0, 0, effW, effH, dx, dy, dw, dh);
    ctx.restore();
  }

  ctx.restore();

  // Optional caption overlay
  const trimmedCaption = String(caption || "").trim();
  if (trimmedCaption) {
    const maxTextWidth = size * 0.84;
    let fontSize = Math.round(size * 0.12);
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
      ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.24));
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
  // Crisp quality ladder: 320px -> 272px -> 224px targeting <= 64KB
  const sizes = [STICKER_CANVAS_SIZE, 272, 224];
  const qualities = [0.88, 0.80, 0.72, 0.62, 0.52];

  let bestDataUrl = "";
  let bestMime = "image/webp";
  let bestSize = Infinity;
  let bestDim = 224;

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
          bestDim = dim;
        }
        if (bytes <= MAX_STATIC_STICKER_BYTES) {
          return { dataUrl, mime: "image/webp", byteSize: bytes, width: dim, height: dim, isAnimated: false };
        }
      }
    } else {
      const dataUrl = canvas.toDataURL("image/png");
      const bytes = dataUrlByteSize(dataUrl);
      if (bytes < bestSize) {
        bestDataUrl = dataUrl;
        bestMime = "image/png";
        bestSize = bytes;
        bestDim = dim;
      }
      if (bytes <= MAX_STATIC_STICKER_BYTES) {
        return { dataUrl, mime: "image/png", byteSize: bytes, width: dim, height: dim, isAnimated: false };
      }
    }
  }

  return { dataUrl: bestDataUrl, mime: bestMime, byteSize: bestSize, width: bestDim, height: bestDim, isAnimated: false };
}

/**
 * Generates an animated GIF sticker from a static image using Motion FX
 * ("wiggle" | "bounce" | "pulse") — turns any photo into a fun shaking/bouncing sticker!
 */
function encodeMotionStickerFromImage(img, motionFx, options = {}) {
  const frameConfigs = motionFx === "wiggle"
    ? [
        { extraRotateDeg: -7, extraScale: 0.94, extraOffsetX: -0.025, extraOffsetY: 0 },
        { extraRotateDeg: 7, extraScale: 0.96, extraOffsetX: 0.025, extraOffsetY: -0.015 },
        { extraRotateDeg: -6, extraScale: 0.94, extraOffsetX: -0.02, extraOffsetY: 0.01 },
        { extraRotateDeg: 6, extraScale: 0.96, extraOffsetX: 0.02, extraOffsetY: -0.01 },
        { extraRotateDeg: -4, extraScale: 0.95, extraOffsetX: -0.012, extraOffsetY: 0 },
        { extraRotateDeg: 4, extraScale: 0.95, extraOffsetX: 0.012, extraOffsetY: 0 }
      ]
    : motionFx === "bounce"
      ? [
          { extraRotateDeg: 0, extraScale: 0.90, extraOffsetX: 0, extraOffsetY: 0.045 },
          { extraRotateDeg: 0, extraScale: 0.96, extraOffsetX: 0, extraOffsetY: -0.045 },
          { extraRotateDeg: 0, extraScale: 0.98, extraOffsetX: 0, extraOffsetY: -0.06 },
          { extraRotateDeg: 0, extraScale: 0.95, extraOffsetX: 0, extraOffsetY: -0.02 },
          { extraRotateDeg: 0, extraScale: 0.89, extraOffsetX: 0, extraOffsetY: 0.05 },
          { extraRotateDeg: 0, extraScale: 0.94, extraOffsetX: 0, extraOffsetY: 0.01 }
        ]
      : [
          { extraRotateDeg: 0, extraScale: 0.88, extraOffsetX: 0, extraOffsetY: 0 },
          { extraRotateDeg: 0, extraScale: 0.95, extraOffsetX: 0, extraOffsetY: 0 },
          { extraRotateDeg: 0, extraScale: 1.0, extraOffsetX: 0, extraOffsetY: 0 },
          { extraRotateDeg: 0, extraScale: 0.94, extraOffsetX: 0, extraOffsetY: 0 },
          { extraRotateDeg: 0, extraScale: 0.88, extraOffsetX: 0, extraOffsetY: 0 },
          { extraRotateDeg: 0, extraScale: 0.91, extraOffsetX: 0, extraOffsetY: 0 }
        ];

  const delayMs = motionFx === "wiggle" ? 75 : 95;
  const presets = [
    { dim: 224, maxColors: 128 },
    { dim: 192, maxColors: 96 },
    { dim: 164, maxColors: 64 }
  ];

  let best = null;
  for (const preset of presets) {
    const rendered = frameConfigs.map((cfg) => ({
      canvas: renderStickerToCanvas(img, preset.dim, { ...options, ...cfg }),
      delayMs
    }));
    const gifBytes = encodeFramesToGifBytes(rendered, preset.dim, preset.dim, { maxColors: preset.maxColors });
    if (!best || gifBytes.length < best.byteSize) {
      best = {
        dataUrl: uint8ArrayToDataUrl(gifBytes, "image/gif"),
        mime: "image/gif",
        byteSize: gifBytes.length,
        width: preset.dim,
        height: preset.dim,
        frameCount: rendered.length,
        isAnimated: true
      };
    }
    if (gifBytes.length <= MAX_ANIMATED_STICKER_BYTES) {
      return best;
    }
  }
  return best;
}

/**
 * Encodes decoded animated frames (from GIF / Animated WebP / Telegram MP4-WebM)
 * with all Studio edits (Zoom, Pan, Shape, Outline, Cutout, Rotate, Flip, Caption, Speed)
 * into a crisp, lossless-delta-compressed animated GIF <= MAX_ANIMATED_STICKER_BYTES.
 */
function encodeAnimatedStickerFromFrames(rawFrames, options = {}) {
  const speed = Math.max(0.5, Math.min(2.0, Number(options.animSpeed) || 1));
  const presets = [
    { dim: 256, maxFrames: 24, maxColors: 160 },
    { dim: 224, maxFrames: 20, maxColors: 128 },
    { dim: 196, maxFrames: 18, maxColors: 96 },
    { dim: 172, maxFrames: 16, maxColors: 72 }
  ];

  let best = null;
  for (const preset of presets) {
    const sampled = subsampleFrames(rawFrames, preset.maxFrames);
    const rendered = sampled.map((f) => ({
      canvas: renderStickerToCanvas(f.canvas, preset.dim, options),
      delayMs: Math.max(30, Math.round((Number(f.delayMs) || 80) / speed))
    }));
    const gifBytes = encodeFramesToGifBytes(rendered, preset.dim, preset.dim, { maxColors: preset.maxColors });
    if (!best || gifBytes.length < best.byteSize) {
      best = {
        dataUrl: uint8ArrayToDataUrl(gifBytes, "image/gif"),
        mime: "image/gif",
        byteSize: gifBytes.length,
        width: preset.dim,
        height: preset.dim,
        frameCount: rendered.length,
        isAnimated: true
      };
    }
    if (gifBytes.length <= MAX_ANIMATED_STICKER_BYTES) {
      return best;
    }
  }
  return best;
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

  const RECENT_STICKERS_KEY = "niribili_recent_stickers_v1";
  let drawerOpen = false;
  let activeTab = "recent"; // "recent" | "mine" | "favs"
  let manageMode = false;
  let selectedDeleteIds = new Set();
  let cachedStickers = [];
  let cachedFavIds = new Set();
  let recentStickerIds = [];
  try {
    const rawRec = JSON.parse(localStorage.getItem(RECENT_STICKERS_KEY) || "[]");
    if (Array.isArray(rawRec)) recentStickerIds = rawRec.filter((x) => typeof x === "string" && x);
  } catch {}
  let stickersLoadedOnce = false;
  let stickersVersion = 0;
  let lastRenderedGridKey = "";
  let recentOrderDirty = false;
  let saveRecentTimer = null;
  const stickerBlobUrlCache = new Map();
  const stickerStaticThumbCache = new Map();
  const stickerStaticThumbPending = new Map();
  const stickerAnimDetectCache = new Map();
  const TRANSPARENT_PIXEL_SRC = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

  function isStickerAnimated(dataUrl, mime = "", isAnimFlag = false, cacheKey = "") {
    if (isAnimFlag) return true;
    if (mime === "image/gif" || (typeof dataUrl === "string" && dataUrl.startsWith("data:image/gif"))) {
      return true;
    }
    const key = cacheKey || (typeof dataUrl === "string" ? `${dataUrl.length}:${dataUrl.slice(0, 48)}` : "");
    if (key && stickerAnimDetectCache.has(key)) {
      return stickerAnimDetectCache.get(key);
    }
    let anim = false;
    if (typeof dataUrl === "string" && (mime === "image/webp" || dataUrl.startsWith("data:image/webp"))) {
      try {
        // Only decode the first 256 bytes to check RIFF WEBP VP8X/ANIM header fast
        const commaIdx = dataUrl.indexOf(",");
        if (commaIdx !== -1) {
          const headB64 = dataUrl.slice(commaIdx + 1, commaIdx + 1 + 360);
          const padLen = headB64.length - (headB64.length % 4);
          const bin = atob(headB64.slice(0, padLen));
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          anim = isAnimatedWebpBytes(bytes);
        }
      } catch {}
    }
    if (key) stickerAnimDetectCache.set(key, anim);
    return anim;
  }

  function dataUrlToBlobFast(dataUrl) {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(5, commaIdx);
    const mime = (header.split(";")[0] || "image/webp").trim();
    const b64 = dataUrl.slice(commaIdx + 1);
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function loadStaticStickerThumb(dataUrl, cacheKey = "") {
    if (!dataUrl || typeof dataUrl !== "string") return Promise.resolve("");
    const key = cacheKey || `${dataUrl.length}:${dataUrl.slice(0, 48)}:${dataUrl.slice(-24)}`;
    if (stickerStaticThumbCache.has(key)) {
      return Promise.resolve(stickerStaticThumbCache.get(key));
    }
    if (stickerStaticThumbPending.has(key)) {
      return stickerStaticThumbPending.get(key);
    }

    const promise = (async () => {
      try {
        let srcW = 128;
        let srcH = 128;
        let drawSource = null;
        let bitmap = null;

        if (typeof window.createImageBitmap === "function" && dataUrl.startsWith("data:")) {
          const blob = dataUrlToBlobFast(dataUrl);
          if (blob) {
            try {
              bitmap = await window.createImageBitmap(blob);
              srcW = bitmap.width || 128;
              srcH = bitmap.height || 128;
              drawSource = bitmap;
            } catch {}
          }
        }

        if (!drawSource) {
          const img = await loadImageFromBlobOrUrl(getStickerDisplayUrl(dataUrl, cacheKey));
          srcW = img.naturalWidth || img.width || 128;
          srcH = img.naturalHeight || img.height || 128;
          drawSource = img;
        }

        const maxDim = 136;
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const cw = Math.max(1, Math.round(srcW * scale));
        const ch = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(drawSource, 0, 0, cw, ch);
        if (bitmap && typeof bitmap.close === "function") {
          try { bitmap.close(); } catch {}
        }

        const staticUrl = await new Promise((resolve) => {
          if (typeof canvas.toBlob === "function") {
            canvas.toBlob((outBlob) => {
              if (outBlob) {
                resolve(URL.createObjectURL(outBlob));
              } else {
                resolve(canvas.toDataURL("image/png"));
              }
            }, "image/webp", 0.82);
          } else {
            resolve(canvas.toDataURL("image/png"));
          }
        });

        stickerStaticThumbCache.set(key, staticUrl);
        if (stickerStaticThumbCache.size > 320) {
          const oldestKey = stickerStaticThumbCache.keys().next().value;
          if (oldestKey && oldestKey !== key) {
            const oldUrl = stickerStaticThumbCache.get(oldestKey);
            if (oldUrl && oldUrl.startsWith("blob:")) {
              try { URL.revokeObjectURL(oldUrl); } catch {}
            }
            stickerStaticThumbCache.delete(oldestKey);
          }
        }
        return staticUrl;
      } catch {
        return getStickerDisplayUrl(dataUrl, cacheKey);
      } finally {
        stickerStaticThumbPending.delete(key);
      }
    })();

    stickerStaticThumbPending.set(key, promise);
    return promise;
  }

  function markStickerRecentlyUsed(stickerId) {
    if (!stickerId) return;
    const prevFirst = recentStickerIds[0];
    if (prevFirst !== stickerId) {
      recentStickerIds = [stickerId, ...recentStickerIds.filter((id) => id !== stickerId)].slice(0, 48);
      recentOrderDirty = true;
    }
    if (saveRecentTimer) clearTimeout(saveRecentTimer);
    saveRecentTimer = setTimeout(() => {
      saveRecentTimer = null;
      try {
        localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(recentStickerIds));
      } catch {}
    }, 450);
    // Do NOT rebuild the visible grid mid-tap — keeps rapid-fire sticker tapping 0ms and prevents tiles jumping under finger.
    if (drawerOpen && activeTab !== "recent") {
      syncTabButtons();
    }
  }

  function getStickerDisplayUrl(dataUrl, cacheKey = "") {
    if (!dataUrl || typeof dataUrl !== "string") return "";
    if (!dataUrl.startsWith("data:")) return dataUrl;
    const key = cacheKey || `${dataUrl.length}:${dataUrl.slice(0, 48)}:${dataUrl.slice(-24)}`;
    const existing = stickerBlobUrlCache.get(key);
    if (existing) return existing;
    try {
      const blob = dataUrlToBlobFast(dataUrl);
      if (!blob) return dataUrl;
      const blobUrl = URL.createObjectURL(blob);
      stickerBlobUrlCache.set(key, blobUrl);
      if (stickerBlobUrlCache.size > 320) {
        const oldestKey = stickerBlobUrlCache.keys().next().value;
        if (oldestKey && oldestKey !== key) {
          try { URL.revokeObjectURL(stickerBlobUrlCache.get(oldestKey)); } catch {}
          stickerBlobUrlCache.delete(oldestKey);
        }
      }
      return blobUrl;
    } catch {
      return dataUrl;
    }
  }

  function revokeStickerDisplayUrl(cacheKey) {
    if (!cacheKey) return;
    if (stickerBlobUrlCache.has(cacheKey)) {
      try { URL.revokeObjectURL(stickerBlobUrlCache.get(cacheKey)); } catch {}
      stickerBlobUrlCache.delete(cacheKey);
    }
    if (stickerStaticThumbCache.has(cacheKey)) {
      const thumb = stickerStaticThumbCache.get(cacheKey);
      if (thumb && thumb.startsWith("blob:")) {
        try { URL.revokeObjectURL(thumb); } catch {}
      }
      stickerStaticThumbCache.delete(cacheKey);
    }
    stickerAnimDetectCache.delete(cacheKey);
  }

  // Maker Studio modal state
  let makerFile = null;
  let makerImg = null;
  let makerAnimFrames = null;    // Array<{ canvas, delayMs }> when GIF/animated WebP/video
  let makerRawAnimBytes = null;  // Original Uint8Array for zero-loss passthrough if tiny & unedited
  let makerRawAnimMime = "";     // "image/gif" | "image/webp"
  let makerShape = "fit";        // "fit" | "square" | "circle" | "squircle"
  let makerWhiteBorder = false;
  let makerRemoveBg = false;
  let makerRotate = 0;
  let makerFlipX = false;
  let makerFlipY = false;
  let makerZoom = 1.0;           // 0.5 .. 3.0
  let makerPanX = 0;             // normalized -0.45 .. 0.45
  let makerPanY = 0;             // normalized -0.45 .. 0.45
  let makerCommittedZoom = 1.0;
  let makerCommittedPanX = 0;
  let makerCommittedPanY = 0;
  let makerMotionFx = "none";    // "none" | "wiggle" | "bounce" | "pulse" (for static)
  let makerAnimSpeed = 1.0;      // 1.0 | 1.5 | 0.7 (for animated GIF/video)
  let makerCaption = "";
  let makerCaptionStyle = "outline"; // "outline" | "pill"
  let makerTextOpen = false;
  let makerEncoded = null;
  let previewDebounceTimer = null;
  let makerKeyboardActive = false;
  let isImportingKeyboardMedia = false;

  // Popover state
  let popoverSticker = null;
  let popoverContext = "drawer"; // "drawer" | "chat"

  // DOM refs
  const btnOpenStickers = $("btn-open-stickers");
  const btnAttachPhoto = $("btn-attach-photo");
  const composerInputWrap = $("composer-input-wrap");
  const composerFluentMirror = $("composer-fluent-mirror");
  let drawerEl = null;
  let stickerTabsWrapEl = null;
  let stickerGridWrapEl = null;
  let gridEl = null;
  let tabRecentBtn = null;
  let tabFavsBtn = null;
  let tabMineBtn = null;
  let manageToggleBtn = null;
  let manageBarEl = null;
  let manageCountEl = null;
  let manageDelSelectedBtn = null;
  let drawerFabBtn = null;

  // Telegram-style Stickers | Emoji drawer mode state & refs
  const DRAWER_MODE_KEY = "niribili_drawer_mode_v1";
  const RECENT_SVG_EMOJIS_KEY = "niribili_recent_svg_emojis_v1";
  let drawerMode = "stickers"; // "stickers" | "emoji"
  try {
    const savedMode = localStorage.getItem(DRAWER_MODE_KEY);
    if (savedMode === "emoji" || savedMode === "stickers") drawerMode = savedMode;
  } catch {}
  let recentSvgEmojiKeys = [];
  try {
    const rawRecEm = JSON.parse(localStorage.getItem(RECENT_SVG_EMOJIS_KEY) || "[]");
    if (Array.isArray(rawRecEm)) recentSvgEmojiKeys = rawRecEm.filter((k) => typeof k === "string" && k);
  } catch {}
  let emojiBodyBuilt = false;
  let activeEmojiPackId = (SVG_EMOJI_PACKS[0] && SVG_EMOJI_PACKS[0].id) || "fluent";
  let emojiPackScrollRaf = 0;
  let savedComposerSelection = null;
  let emojiPackBarEl = null;
  let emojiScrollWrapEl = null;
  let emojiRecentSecEl = null;
  let emojiRecentGridEl = null;
  let emojiCustomSecEl = null;
  let emojiCustomGridEl = null;
  let emojiPackTrackEl = null;
  let modeStickersBtn = null;
  let modeEmojiBtn = null;
  let manageMakePackBtn = null;
  let stickerPackBannerEl = null;
  let stickerPackTitleEl = null;
  let stickerPackAuthorEl = null;
  let stickerPackShareBtn = null;
  let stickerPackDelBtn = null;
  let createPackModalEl = null;
  let sharedPackModalEl = null;
  let cachedStickerPacks = [];
  const STICKER_PACKS_META_KEY = "niribili_sticker_packs_v1";
  const CUSTOM_EMOJIS_META_KEY = "niribili_custom_emojis_v1";
  const emojiGraphemeSeg = (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function")
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

  let makerModalEl = null;
  let makerFileInput = null;
  let makerPreviewStage = null;
  let makerMetaLine = null;
  let makerSaveBtn = null;
  let makerSaveSendBtn = null;
  let makerBorderBtn = null;
  let makerCutoutBtn = null;
  let makerMotionBtn = null;
  let makerFlipHBtn = null;
  let makerFlipVBtn = null;
  let makerTextBtn = null;
  let makerCaptionRow = null;
  let makerCaptionInput = null;
  let makerCaptionStyleBtn = null;
  let makerZoomBar = null;
  let makerZoomOutBtn = null;
  let makerZoomInBtn = null;
  let makerZoomSlider = null;
  let makerZoomResetBtn = null;
  let makerKeyboardBox = null;
  let makerKeyboardInput = null;
  let makerKeyboardBtn = null;
  let makerKeyboardObserver = null;

  let popoverModalEl = null;
  let popoverPreviewEl = null;
  let popoverFavBtn = null;
  let popoverEmojiBtn = null;
  let popoverDeleteBtn = null;
  let popoverSendBtn = null;

  // Per-user Sticker Sending Permission (default OFF for Firebase users; toggleable in Admin Panel)
  const OWNER_UID = "mOC5GIwP3yTRXiULY0en3OKc1in1";
  const STICKER_GRID_COLS_KEY = "niribili_sticker_grid_cols_v1";
  const STICKER_ANIM_DURATION_KEY = "niribili_sticker_anim_dur_v1";
  const LAST_EMOJI_PACK_KEY = "niribili_last_emoji_pack_v1";

  function getStickerGridCols() {
    try {
      const raw = parseInt(localStorage.getItem(STICKER_GRID_COLS_KEY) || "5", 10);
      if (Number.isInteger(raw) && raw >= 3 && raw <= 8) return raw;
    } catch {}
    return 5;
  }

  function applyStickerGridCols(cols) {
    const n = Math.max(3, Math.min(8, parseInt(cols, 10) || 5));
    try { localStorage.setItem(STICKER_GRID_COLS_KEY, String(n)); } catch {}
    try { document.documentElement.style.setProperty("--nb-sticker-cols", String(n)); } catch {}
    return n;
  }
  applyStickerGridCols(getStickerGridCols());

  function getStickerAnimDurationSetting() {
    try {
      const v = String(localStorage.getItem(STICKER_ANIM_DURATION_KEY) || "always").trim();
      if (v === "always" || v === "0" || v === "3" || v === "5" || v === "10" || v === "15") return v;
    } catch {}
    return "always";
  }

  function setStickerAnimDurationSetting(val) {
    const clean = (val === "0" || val === "3" || val === "5" || val === "10" || val === "15") ? val : "always";
    try { localStorage.setItem(STICKER_ANIM_DURATION_KEY, clean); } catch {}
    // Re-evaluate all currently mounted animated stickers
    for (const img of trackedChatAnimStickers) {
      if (!img || !img.isConnected) continue;
      if (clean === "always") {
        if (img._nbAnimTimer) { clearTimeout(img._nbAnimTimer); img._nbAnimTimer = null; }
        img.dataset.animStopped = "0";
        applyChatStickerPlaybackState(img, !document.hidden && img.dataset.inView === "1");
      } else if (clean === "0") {
        if (img._nbAnimTimer) { clearTimeout(img._nbAnimTimer); img._nbAnimTimer = null; }
        img.dataset.animStopped = "1";
        applyChatStickerPlaybackState(img, false);
      } else {
        scheduleStickerAnimStop(img, Number(clean) * 1000);
      }
    }
    return clean;
  }

  let stickerPermUnsub = null;
  let customEmojiProUnsub = null;
  state.stickerAllowed = false;
  state.customEmojiPro = false;

  window.canCurrentUserSendStickers = function canCurrentUserSendStickers() {
    if (state.mode !== "firebase" || !state.user) return true;
    return Boolean(state.stickerAllowed);
  };

  window.hasCustomEmojiPro = function hasCustomEmojiPro() {
    if (state.mode !== "firebase" || !state.user) return true;
    if (state.isOwner || state.user.uid === OWNER_UID) return true;
    return Boolean(state.customEmojiPro);
  };

  function syncStickerButtonUI() {
    if (!btnOpenStickers) return;
    const allowed = window.canCurrentUserSendStickers();
    btnOpenStickers.classList.toggle("is-sticker-limited", !allowed);
    btnOpenStickers.title = allowed ? "Stickers" : "Limited User · Sticker sending disabled";
    btnOpenStickers.setAttribute("aria-label", allowed ? "Stickers" : "Limited User · Sticker sending disabled");
  }

  window.unsubscribeMyStickerPermission = function unsubscribeMyStickerPermission() {
    if (typeof stickerPermUnsub === "function") {
      try { stickerPermUnsub(); } catch {}
      stickerPermUnsub = null;
    }
    if (typeof customEmojiProUnsub === "function") {
      try { customEmojiProUnsub(); } catch {}
      customEmojiProUnsub = null;
    }
    state.stickerAllowed = false;
    state.customEmojiPro = false;
    syncStickerButtonUI();
    if (drawerOpen) closeStickerDrawer();
  };

  window.subscribeMyStickerPermission = function subscribeMyStickerPermission(uid) {
    window.unsubscribeMyStickerPermission();
    if (!uid || state.mode !== "firebase" || !state.firebase) {
      syncStickerButtonUI();
      return;
    }
    const isOwnerAcct = uid === OWNER_UID;
    state.stickerAllowed = false;
    state.customEmojiPro = isOwnerAcct;
    syncStickerButtonUI();
    try {
      const { rtdb, ref, onValue } = state.firebase;
      const permRef = ref(rtdb, `mediaPermissions/_stickers/${uid}`);
      stickerPermUnsub = onValue(permRef, (snap) => {
        state.stickerAllowed = snap.exists() ? (snap.val() === true) : false;
        syncStickerButtonUI();
        if (!state.stickerAllowed && drawerOpen) {
          closeStickerDrawer();
        }
      }, () => {
        state.stickerAllowed = false;
        syncStickerButtonUI();
      });

      const proRef = ref(rtdb, `mediaPermissions/_customEmojiPro/${uid}`);
      customEmojiProUnsub = onValue(proRef, (snap) => {
        state.customEmojiPro = snap.exists() ? (snap.val() === true) : isOwnerAcct;
        if (typeof window.refreshReactionUI === "function") window.refreshReactionUI();
      }, () => {
        state.customEmojiPro = isOwnerAcct;
      });
    } catch {
      syncStickerButtonUI();
    }
  };
  syncStickerButtonUI();

  // Ensure photo button never holds sticky focus/active highlight on mobile tap
  if (btnAttachPhoto) {
    btnAttachPhoto.addEventListener("click", () => {
      try { btnAttachPhoto.blur(); } catch {}
    });
  }

  function notifyStickersOrEmojisChanged() {
    if (typeof window.scheduleDriveStickersAutoBackup === "function") {
      window.scheduleDriveStickersAutoBackup();
    }
  }

  // Remote custom emoji fetcher (Firebase RTDB customEmojis/<id>) so peers see custom sticker emojis
  setCustomEmojiRemoteFetcher(async (id) => {
    try {
      if (state.mode !== "firebase" || !state.firebase || !state.firebase.rtdb || !state.firebase.ref || !state.firebase.get) {
        return "";
      }
      const snap = await state.firebase.get(state.firebase.ref(state.firebase.rtdb, `customEmojis/${id}`));
      const val = snap && typeof snap.val === "function" ? snap.val() : null;
      if (val && typeof val.dataUrl === "string" && val.dataUrl.startsWith("data:image/")) {
        return val;
      }
    } catch {}
    return "";
  });

  async function saveStickerPacksToDb() {
    if (!db || !db.meta) return;
    try {
      await db.meta.put({ key: STICKER_PACKS_META_KEY, value: cachedStickerPacks });
    } catch (err) {
      console.warn("Failed to save sticker packs:", err);
    }
  }

  async function saveCustomEmojisToDb() {
    if (!db || !db.meta) return;
    try {
      const list = getAllCustomEmojiEntries().map((e) => ({
        id: e.id,
        dataUrl: e.dataUrl,
        mime: e.mime || "image/webp",
        label: e.label || "Custom Emoji",
        isAnimated: Boolean(e.isAnimated),
        sourceStickerId: e.sourceStickerId || "",
        createdAt: Number(e.createdAt) || Date.now()
      }));
      await db.meta.put({ key: CUSTOM_EMOJIS_META_KEY, value: list });
    } catch (err) {
      console.warn("Failed to save custom emojis:", err);
    }
  }

  async function loadPacksAndCustomEmojisFromDb() {
    if (!db || !db.meta) return;
    try {
      const packRec = await db.meta.get(STICKER_PACKS_META_KEY);
      cachedStickerPacks = Array.isArray(packRec && packRec.value) ? packRec.value : [];
    } catch {
      cachedStickerPacks = [];
    }
    try {
      const ceRec = await db.meta.get(CUSTOM_EMOJIS_META_KEY);
      const list = Array.isArray(ceRec && ceRec.value) ? ceRec.value : [];
      for (const item of list) {
        if (item && item.id && item.dataUrl) {
          registerCustomEmojiEntry({ ...item, owned: true });
        }
      }
    } catch {}
  }

  // Eagerly hydrate custom emojis on startup so Home previews & chat bubbles render immediately
  loadPacksAndCustomEmojisFromDb().then(() => {
    if (typeof window.refreshReactionUI === "function") window.refreshReactionUI();
  }).catch(() => {});

  async function buildCompactCustomEmojiDataUrl(sticker) {
    const src = (sticker && sticker.dataUrl) || "";
    if (!src) return "";
    const isAnim = isStickerAnimated(src, sticker.mime, Boolean(sticker.isAnimated), sticker.id);
    if (isAnim) return src;
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = src;
      });
      const size = 96;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return src;
      const scale = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
      const w = Math.max(1, Math.round((img.naturalWidth || size) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || size) * scale));
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h);
      let out = "";
      try { out = canvas.toDataURL("image/webp", 0.86); } catch {}
      if (!out || !out.startsWith("data:image/webp")) {
        out = canvas.toDataURL("image/png");
      }
      return out || src;
    } catch {
      return src;
    }
  }

  async function toggleStickerAsCustomEmoji(sticker) {
    if (!sticker || !sticker.id) return;
    const ceId = normalizeCustomEmojiId(sticker.id);
    if (!ceId) return;
    const existing = getCustomEmojiEntry(ceId);
    if (existing && existing.owned !== false) {
      unregisterCustomEmojiEntry(ceId);
      await saveCustomEmojisToDb();
      renderCustomEmojiSection();
      renderRecentSvgEmojiSection();
      if (typeof window.refreshReactionUI === "function") window.refreshReactionUI();
      notifyStickersOrEmojisChanged();
      showToast("Removed from Custom Emojis.");
      return;
    }
    if (typeof window.hasCustomEmojiPro === "function" && !window.hasCustomEmojiPro()) {
      showToast("Custom Emoji is a PRO feature — ask Admin to unlock ✦");
      return;
    }
    const emojiDataUrl = await buildCompactCustomEmojiDataUrl(sticker);
    if (!emojiDataUrl) {
      showToast("Could not convert sticker to emoji.");
      return;
    }
    const isAnim = isStickerAnimated(sticker.dataUrl, sticker.mime, Boolean(sticker.isAnimated), sticker.id);
    const entry = registerCustomEmojiEntry({
      id: ceId,
      dataUrl: emojiDataUrl,
      mime: isAnim ? (sticker.mime || "image/webp") : (emojiDataUrl.startsWith("data:image/webp") ? "image/webp" : "image/png"),
      label: "Custom Emoji",
      isAnimated: isAnim,
      sourceStickerId: sticker.id,
      createdAt: Date.now(),
      owned: true
    });
    await saveCustomEmojisToDb();
    // Publish compact emoji to Firebase RTDB so peers automatically render it in chat & reactions
    try {
      if (state.mode === "firebase" && state.firebase && state.firebase.rtdb && state.firebase.ref && state.firebase.set && entry) {
        await state.firebase.set(state.firebase.ref(state.firebase.rtdb, `customEmojis/${ceId}`), {
          id: ceId,
          dataUrl: entry.dataUrl,
          mime: entry.mime,
          label: entry.label,
          createdAt: entry.createdAt
        });
      }
    } catch {}
    renderCustomEmojiSection();
    renderRecentSvgEmojiSection();
    if (typeof window.refreshReactionUI === "function") window.refreshReactionUI();
    notifyStickersOrEmojisChanged();
    showToast("Converted to Custom Emoji! Use it in chat & reactions.");
  }

  function getCurrentUserCreatorTag() {
    const uname = state.user && state.user.username ? String(state.user.username).replace(/^@/, "").trim() : "";
    const uid = state.user && state.user.uid ? String(state.user.uid).trim() : "";
    const disp = state.user && state.user.displayName ? String(state.user.displayName).trim() : "";
    return {
      creatorUsername: uname,
      creatorUid: uid,
      creatorDisplayName: disp || (uname ? `@${uname}` : "Niribili User")
    };
  }

  function formatPackCreatorLabel(pack) {
    if (!pack) return "";
    if (pack.creatorUsername) return `@${String(pack.creatorUsername).replace(/^@/, "")}`;
    if (pack.creatorUid) return `ID: ${String(pack.creatorUid).slice(0, 12)}`;
    if (pack.creatorDisplayName) return pack.creatorDisplayName;
    return "Niribili User";
  }

  function openCreatePackModal(selectedIds) {
    if (!Array.isArray(selectedIds) || selectedIds.length === 0) {
      showToast("Select at least 1 sticker first.");
      return;
    }
    if (!createPackModalEl) {
      createPackModalEl = document.createElement("div");
      createPackModalEl.id = "nb-sticker-create-pack-modal";
      createPackModalEl.className = "nb-sticker-modal-backdrop hidden";
      createPackModalEl.setAttribute("role", "dialog");
      createPackModalEl.setAttribute("aria-modal", "true");
      createPackModalEl.innerHTML = `
        <div class="nb-sticker-modal-card" style="max-width:340px;">
          <div style="font-size:15px;font-weight:700;margin-bottom:4px;">Create Sticker Pack</div>
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;" id="nb-create-pack-sub"></div>
          <input type="text" class="nb-pack-modal-input" id="nb-create-pack-name" maxlength="32" placeholder="Enter pack name (e.g. Cute Vibes)" autocomplete="off" />
          <div class="nb-pack-preview-grid" id="nb-create-pack-preview"></div>
          <div class="nb-sticker-popover-stack">
            <button type="button" class="nb-sticker-btn-primary" id="btn-confirm-create-pack">${SVG_ICONS.pack}<span>Create Pack</span></button>
            <button type="button" class="nb-sticker-btn-secondary" id="btn-cancel-create-pack"><span>Cancel</span></button>
          </div>
        </div>
      `;
      document.body.appendChild(createPackModalEl);
      createPackModalEl.addEventListener("click", (e) => {
        if (e.target === createPackModalEl) createPackModalEl.classList.add("hidden");
      });
      createPackModalEl.querySelector("#btn-cancel-create-pack").addEventListener("click", () => {
        createPackModalEl.classList.add("hidden");
      });
      createPackModalEl.querySelector("#btn-confirm-create-pack").addEventListener("click", async () => {
        const nameInp = createPackModalEl.querySelector("#nb-create-pack-name");
        const rawName = (nameInp ? nameInp.value : "").trim();
        if (!rawName) {
          showToast("Please enter a pack name.");
          if (nameInp) nameInp.focus();
          return;
        }
        const ids = Array.isArray(createPackModalEl._pendingIds) ? createPackModalEl._pendingIds : [];
        if (!ids.length) return;
        const creator = getCurrentUserCreatorTag();
        const packId = `pack_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        const newPack = {
          id: packId,
          name: rawName.slice(0, 32),
          stickerIds: [...ids],
          ...creator,
          createdAt: Date.now(),
          shareId: ""
        };
        cachedStickerPacks = [newPack, ...cachedStickerPacks];
        await saveStickerPacksToDb();
        createPackModalEl.classList.add("hidden");
        manageMode = false;
        selectedDeleteIds.clear();
        activeTab = `pack:${packId}`;
        stickersVersion += 1;
        syncTabButtons();
        syncManageUi();
        renderDrawerGrid(true);
        notifyStickersOrEmojisChanged();
        showToast(`Pack "${newPack.name}" created!`);
      });
    }
    createPackModalEl._pendingIds = [...selectedIds];
    const subEl = createPackModalEl.querySelector("#nb-create-pack-sub");
    const nameInp = createPackModalEl.querySelector("#nb-create-pack-name");
    const prevGrid = createPackModalEl.querySelector("#nb-create-pack-preview");
    if (subEl) subEl.textContent = `${selectedIds.length} sticker${selectedIds.length > 1 ? "s" : ""} selected`;
    if (nameInp) nameInp.value = "";
    if (prevGrid) {
      prevGrid.innerHTML = "";
      const byId = new Map(cachedStickers.map((s) => [s.id, s]));
      for (const id of selectedIds.slice(0, 15)) {
        const s = byId.get(id);
        if (!s) continue;
        const cell = document.createElement("div");
        cell.className = "nb-pack-preview-cell";
        const img = document.createElement("img");
        img.src = getStickerDisplayUrl(s.dataUrl, s.id);
        img.alt = "Sticker";
        cell.appendChild(img);
        prevGrid.appendChild(cell);
      }
    }
    createPackModalEl.classList.remove("hidden");
    setTimeout(() => { if (nameInp) nameInp.focus(); }, 60);
  }

  async function shareStickerPack(packId) {
    const pack = cachedStickerPacks.find((p) => p && p.id === packId);
    if (!pack) return;
    if (state.mode !== "firebase" || !state.firebase || !state.firebase.rtdb) {
      showToast("Sign in online to share sticker packs with Niribili users.");
      return;
    }
    const byId = new Map(cachedStickers.map((s) => [s.id, s]));
    const stickersPayload = (pack.stickerIds || [])
      .map((id) => byId.get(id))
      .filter((s) => s && s.dataUrl)
      .map((s) => ({
        id: s.id,
        dataUrl: s.dataUrl,
        mime: s.mime || "image/webp",
        isAnimated: Boolean(s.isAnimated)
      }));
    if (!stickersPayload.length) {
      showToast("This pack has no stickers to share.");
      return;
    }
    const shareId = pack.shareId || `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const creator = pack.creatorUsername || pack.creatorUid
      ? {
          creatorUsername: pack.creatorUsername || "",
          creatorUid: pack.creatorUid || "",
          creatorDisplayName: pack.creatorDisplayName || ""
        }
      : getCurrentUserCreatorTag();
    try {
      showToast("Generating share link...");
      await state.firebase.set(state.firebase.ref(state.firebase.rtdb, `sharedStickerPacks/${shareId}`), {
        id: shareId,
        name: pack.name,
        ...creator,
        createdAt: pack.createdAt || Date.now(),
        stickers: stickersPayload
      });
      if (!pack.shareId) {
        pack.shareId = shareId;
        await saveStickerPacksToDb();
      }
      const shareUrl = `${window.location.origin}/?stickerPack=${encodeURIComponent(shareId)}`;
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(shareUrl);
          copied = true;
        }
      } catch {}
      if (navigator.share && typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: `${pack.name} — Niribili Sticker Pack`,
            text: `Add "${pack.name}" sticker pack by ${formatPackCreatorLabel(creator)} on Niribili Chat:`,
            url: shareUrl
          });
          return;
        } catch {}
      }
      showToast(copied ? `Pack share link copied! (${pack.name})` : `Share link ready: ${shareUrl}`);
      // If a chat is currently open and composer is empty, offer quick paste into composer
      if (!copied && els.composerInput) {
        els.composerInput.value = shareUrl;
        els.composerInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
    } catch (err) {
      console.error("Share pack error:", err);
      showToast("Could not share pack right now. Check connection.");
    }
  }

  async function deleteStickerPack(packId) {
    const idx = cachedStickerPacks.findIndex((p) => p && p.id === packId);
    if (idx === -1) return;
    const removed = cachedStickerPacks[idx];
    cachedStickerPacks.splice(idx, 1);
    await saveStickerPacksToDb();
    activeTab = "mine";
    stickersVersion += 1;
    syncTabButtons();
    renderDrawerGrid(true);
    notifyStickersOrEmojisChanged();
    showToast(`Pack "${removed.name}" removed.`);
  }

  async function openSharedStickerPackById(shareId) {
    const cleanId = String(shareId || "").trim();
    if (!cleanId) return;
    if (state.mode !== "firebase" || !state.firebase || !state.firebase.rtdb) {
      showToast("Sign in online to load shared sticker packs.");
      return;
    }
    try {
      showToast("Loading sticker pack...");
      const snap = await state.firebase.get(state.firebase.ref(state.firebase.rtdb, `sharedStickerPacks/${cleanId}`));
      const data = snap && typeof snap.val === "function" ? snap.val() : null;
      if (!data || !Array.isArray(data.stickers) || !data.stickers.length) {
        showToast("Sticker pack not found or empty.");
        return;
      }
      if (!sharedPackModalEl) {
        sharedPackModalEl = document.createElement("div");
        sharedPackModalEl.id = "nb-shared-pack-modal";
        sharedPackModalEl.className = "nb-sticker-modal-backdrop hidden";
        sharedPackModalEl.setAttribute("role", "dialog");
        sharedPackModalEl.setAttribute("aria-modal", "true");
        sharedPackModalEl.innerHTML = `
          <div class="nb-sticker-modal-card" style="max-width:340px;">
            <div style="font-size:16px;font-weight:700;margin-bottom:6px;" id="nb-shared-pack-title"></div>
            <div class="nb-pack-creator-pill" id="nb-shared-pack-creator"></div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;" id="nb-shared-pack-count"></div>
            <div class="nb-pack-preview-grid" id="nb-shared-pack-grid"></div>
            <div class="nb-sticker-popover-stack">
              <button type="button" class="nb-sticker-btn-primary" id="btn-shared-pack-add">${SVG_ICONS.plus}<span>Add Pack to My Stickers</span></button>
              <button type="button" class="nb-sticker-btn-secondary" id="btn-shared-pack-close"><span>Close</span></button>
            </div>
          </div>
        `;
        document.body.appendChild(sharedPackModalEl);
        sharedPackModalEl.addEventListener("click", (e) => {
          if (e.target === sharedPackModalEl) sharedPackModalEl.classList.add("hidden");
        });
        sharedPackModalEl.querySelector("#btn-shared-pack-close").addEventListener("click", () => {
          sharedPackModalEl.classList.add("hidden");
        });
        sharedPackModalEl.querySelector("#btn-shared-pack-add").addEventListener("click", async () => {
          const pkg = sharedPackModalEl._packData;
          if (!pkg || !Array.isArray(pkg.stickers)) return;
          const addBtn = sharedPackModalEl.querySelector("#btn-shared-pack-add");
          if (addBtn) addBtn.disabled = true;
          try {
            const addedIds = [];
            for (const s of pkg.stickers) {
              if (!s || !s.dataUrl) continue;
              const hash = s.id || (await computeSha256Hex(s.dataUrl));
              addedIds.push(hash);
              if (db && db.stickers) {
                const exists = await db.stickers.get(hash);
                if (!exists) {
                  await db.stickers.put({
                    id: hash,
                    hash,
                    dataUrl: s.dataUrl,
                    mime: s.mime || "image/webp",
                    byteSize: dataUrlByteSize(s.dataUrl),
                    isAnimated: Boolean(s.isAnimated),
                    isFav: 0,
                    createdAt: Date.now(),
                    source: "shared_pack"
                  });
                }
              }
            }
            const existingPackIdx = cachedStickerPacks.findIndex((p) => p && (p.shareId === pkg.id || p.id === `shared_${pkg.id}`));
            const packObj = {
              id: `shared_${pkg.id}`,
              name: String(pkg.name || "Shared Pack").slice(0, 32),
              stickerIds: addedIds,
              creatorUsername: pkg.creatorUsername || "",
              creatorUid: pkg.creatorUid || "",
              creatorDisplayName: pkg.creatorDisplayName || "",
              createdAt: Date.now(),
              shareId: pkg.id
            };
            if (existingPackIdx >= 0) {
              cachedStickerPacks[existingPackIdx] = packObj;
            } else {
              cachedStickerPacks = [packObj, ...cachedStickerPacks];
            }
            await saveStickerPacksToDb();
            await loadAllStickersFromDb(true);
            activeTab = `pack:${packObj.id}`;
            syncTabButtons();
            if (drawerOpen) renderDrawerGrid(true);
            notifyStickersOrEmojisChanged();
            sharedPackModalEl.classList.add("hidden");
            showToast(`Added "${packObj.name}" by ${formatPackCreatorLabel(packObj)}!`);
          } catch (err) {
            console.error("Add shared pack error:", err);
            showToast("Failed to add sticker pack.");
          } finally {
            if (addBtn) addBtn.disabled = false;
          }
        });
      }
      sharedPackModalEl._packData = data;
      const tEl = sharedPackModalEl.querySelector("#nb-shared-pack-title");
      const cEl = sharedPackModalEl.querySelector("#nb-shared-pack-creator");
      const cntEl = sharedPackModalEl.querySelector("#nb-shared-pack-count");
      const gEl = sharedPackModalEl.querySelector("#nb-shared-pack-grid");
      if (tEl) tEl.textContent = data.name || "Sticker Pack";
      if (cEl) cEl.textContent = `Created by ${formatPackCreatorLabel(data)}`;
      if (cntEl) cntEl.textContent = `${data.stickers.length} sticker${data.stickers.length > 1 ? "s" : ""}`;
      if (gEl) {
        gEl.innerHTML = "";
        for (const s of data.stickers) {
          if (!s || !s.dataUrl) continue;
          const cell = document.createElement("div");
          cell.className = "nb-pack-preview-cell";
          const img = document.createElement("img");
          img.src = s.dataUrl;
          img.alt = "Sticker";
          cell.appendChild(img);
          gEl.appendChild(cell);
        }
      }
      sharedPackModalEl.classList.remove("hidden");
    } catch (err) {
      console.error("Load shared pack error:", err);
      showToast("Could not load shared sticker pack.");
    }
  }
  window.openSharedStickerPackById = openSharedStickerPackById;

  // Backup integration API for Google Drive Stickers + Custom Emojis Auto-Backup & One-Click Import
  window.NiribiliStickersBackup = {
    async exportPayload() {
      await loadAllStickersFromDb(true);
      await loadPacksAndCustomEmojisFromDb();
      const customEmojis = getAllCustomEmojiEntries().map((e) => ({
        id: e.id,
        dataUrl: e.dataUrl,
        mime: e.mime || "image/webp",
        label: e.label || "Custom Emoji",
        isAnimated: Boolean(e.isAnimated),
        sourceStickerId: e.sourceStickerId || "",
        createdAt: Number(e.createdAt) || Date.now()
      }));
      return {
        version: 1,
        exportedAt: Date.now(),
        stickers: cachedStickers.map((s) => ({
          id: s.id,
          hash: s.hash || s.id,
          dataUrl: s.dataUrl,
          mime: s.mime || "image/webp",
          byteSize: Number(s.byteSize) || dataUrlByteSize(s.dataUrl),
          isAnimated: Boolean(s.isAnimated),
          isFav: s.isFav ? 1 : 0,
          createdAt: Number(s.createdAt) || Date.now(),
          source: s.source || "custom"
        })),
        packs: cachedStickerPacks,
        customEmojis
      };
    },
    async importPayload(payload) {
      if (!payload || typeof payload !== "object") return { stickers: 0, packs: 0, customEmojis: 0 };
      let addedStickers = 0;
      let addedPacks = 0;
      let addedEmojis = 0;
      const incomingStickers = Array.isArray(payload.stickers) ? payload.stickers : [];
      if (db && db.stickers) {
        for (const s of incomingStickers) {
          if (!s || !s.id || !s.dataUrl) continue;
          const exists = await db.stickers.get(s.id);
          if (!exists) {
            await db.stickers.put({
              id: s.id,
              hash: s.hash || s.id,
              dataUrl: s.dataUrl,
              mime: s.mime || "image/webp",
              byteSize: Number(s.byteSize) || dataUrlByteSize(s.dataUrl),
              isAnimated: Boolean(s.isAnimated),
              isFav: s.isFav ? 1 : 0,
              createdAt: Number(s.createdAt) || Date.now(),
              source: s.source || "drive_import"
            });
            addedStickers += 1;
          }
        }
      }
      const incomingPacks = Array.isArray(payload.packs) ? payload.packs : [];
      if (incomingPacks.length) {
        await loadPacksAndCustomEmojisFromDb();
        const existingById = new Map(cachedStickerPacks.map((p) => [p.id, p]));
        for (const p of incomingPacks) {
          if (!p || !p.id || !p.name) continue;
          if (!existingById.has(p.id)) {
            cachedStickerPacks.push(p);
            existingById.set(p.id, p);
            addedPacks += 1;
          }
        }
        await saveStickerPacksToDb();
      }
      const incomingEmojis = Array.isArray(payload.customEmojis) ? payload.customEmojis : [];
      if (incomingEmojis.length) {
        for (const ce of incomingEmojis) {
          if (!ce || !ce.id || !ce.dataUrl) continue;
          const normId = normalizeCustomEmojiId(ce.id);
          if (!getCustomEmojiEntry(normId)) addedEmojis += 1;
          registerCustomEmojiEntry({ ...ce, id: normId, owned: true });
        }
        await saveCustomEmojisToDb();
      }
      await loadAllStickersFromDb(true);
      syncTabButtons();
      renderCustomEmojiSection();
      if (drawerOpen) renderDrawerGrid(true);
      if (typeof window.refreshReactionUI === "function") window.refreshReactionUI();
      return {
        stickers: incomingStickers.length,
        addedStickers,
        packs: incomingPacks.length,
        addedPacks,
        customEmojis: incomingEmojis.length,
        addedEmojis
      };
    },
    async getLocalStats() {
      await loadAllStickersFromDb(false);
      await loadPacksAndCustomEmojisFromDb();
      const customEmojis = getAllCustomEmojiEntries();
      let bytes = 0;
      for (const s of cachedStickers) bytes += Number(s.byteSize) || dataUrlByteSize(s.dataUrl);
      for (const ce of customEmojis) bytes += dataUrlByteSize(ce.dataUrl);
      return {
        stickers: cachedStickers.length,
        packs: cachedStickerPacks.length,
        customEmojis: customEmojis.length,
        bytes
      };
    }
  };

  async function loadAllStickersFromDb(force = true) {
    if (!db || !db.stickers) return [];
    if (!force && stickersLoadedOnce) return cachedStickers;
    try {
      const rows = await db.stickers.toArray();
      rows.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      cachedStickers = rows;
      cachedFavIds = new Set(rows.filter((s) => s && s.isFav).map((s) => s.id));
      await loadPacksAndCustomEmojisFromDb();
      stickersLoadedOnce = true;
      stickersVersion += 1;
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
    renderDrawerGrid(true);
  }

  function syncManageUi() {
    const isEmoji = drawerMode === "emoji";
    if (manageToggleBtn) {
      manageToggleBtn.classList.toggle("hidden", isEmoji);
      manageToggleBtn.classList.toggle("is-danger-active", !isEmoji && manageMode);
      manageToggleBtn.setAttribute("aria-pressed", String(!isEmoji && manageMode));
      manageToggleBtn.title = manageMode ? "Exit select mode" : "Select stickers (Make Pack / Delete)";
    }
    if (manageBarEl) {
      manageBarEl.classList.toggle("hidden", isEmoji || !manageMode);
    }
    if (drawerFabBtn) {
      drawerFabBtn.classList.toggle("hidden", isEmoji || manageMode);
    }
    const count = selectedDeleteIds.size;
    if (manageCountEl) {
      manageCountEl.textContent = count > 0
        ? `${count} selected`
        : "Select stickers for Pack or Delete";
    }
    if (manageMakePackBtn) {
      manageMakePackBtn.disabled = count === 0;
      manageMakePackBtn.innerHTML = `${SVG_ICONS.pack}<span>Make Pack${count > 0 ? ` (${count})` : ""}</span>`;
    }
    if (manageDelSelectedBtn) {
      manageDelSelectedBtn.disabled = count === 0;
      manageDelSelectedBtn.innerHTML = `${SVG_ICONS.trash}<span>Delete${count > 0 ? ` (${count})` : ""}</span>`;
    }
  }

  function escapeEmojiAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatEmojiNameLabel(name) {
    return String(name || "")
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  function captureComposerSelection() {
    const input = els.composerInput;
    if (!input) return;
    const val = input.value || "";
    const start = typeof input.selectionStart === "number" ? input.selectionStart : val.length;
    const end = typeof input.selectionEnd === "number" ? input.selectionEnd : start;
    savedComposerSelection = {
      start: Math.max(0, Math.min(start, val.length)),
      end: Math.max(0, Math.min(end, val.length))
    };
  }

  function getComposerCursorRange() {
    const input = els.composerInput;
    if (!input) return { start: 0, end: 0 };
    const val = input.value || "";
    if (document.activeElement === input && typeof input.selectionStart === "number") {
      const s = Math.max(0, Math.min(input.selectionStart, val.length));
      const e = typeof input.selectionEnd === "number" ? Math.max(0, Math.min(input.selectionEnd, val.length)) : s;
      return { start: s, end: e };
    }
    if (savedComposerSelection) {
      return {
        start: Math.max(0, Math.min(savedComposerSelection.start, val.length)),
        end: Math.max(0, Math.min(savedComposerSelection.end, val.length))
      };
    }
    const s = typeof input.selectionStart === "number" ? Math.max(0, Math.min(input.selectionStart, val.length)) : val.length;
    const e = typeof input.selectionEnd === "number" ? Math.max(0, Math.min(input.selectionEnd, val.length)) : s;
    return { start: s, end: e };
  }

  let lastMirrorVal = "";
  function syncComposerFluentMirror() {
    const input = els.composerInput;
    if (!input || !composerInputWrap || !composerFluentMirror) return;
    const val = input.value || "";
    const hasRich = val.includes(SVG_EMOJI_MARKER) || val.includes(CUSTOM_EMOJI_MARKER) || hasComposerCustomEmojiToken(val);
    if (!hasRich) {
      if (composerInputWrap.classList.contains("has-fluent-emoji")) {
        composerInputWrap.classList.remove("has-fluent-emoji");
      }
      if (lastMirrorVal) {
        composerFluentMirror.textContent = "";
        lastMirrorVal = "";
      }
      return;
    }
    composerInputWrap.classList.add("has-fluent-emoji");
    if (val !== lastMirrorVal) {
      lastMirrorVal = val;
      const tokens = tokenizeTextWithSvgEmojiPacks(val);
      const frag = document.createDocumentFragment();
      for (const tok of tokens) {
        if (tok.type === "svg-emoji" && tok.item) {
          frag.appendChild(createSvgEmojiImgElement(tok.item, {
            className: "nb-composer-fluent-emoji",
            eager: true
          }));
        } else if (tok.type === "custom-emoji" && tok.id) {
          frag.appendChild(createCustomEmojiImgElement(tok.id, {
            className: "nb-composer-fluent-emoji",
            eager: true
          }));
        } else if (tok.value) {
          frag.appendChild(document.createTextNode(tok.value));
        }
      }
      if (val.endsWith("\n")) {
        frag.appendChild(document.createTextNode("\u200B"));
      }
      composerFluentMirror.replaceChildren(frag);
    }
    composerFluentMirror.scrollTop = input.scrollTop;
  }
  window.syncComposerFluentMirror = syncComposerFluentMirror;

  function syncComposerAfterEdit(nextPos) {
    const input = els.composerInput;
    if (!input) return;
    savedComposerSelection = { start: nextPos, end: nextPos };
    // Never call focus() here so mobile soft keyboard stays closed while picking emojis
    if (document.activeElement === input) {
      try { input.setSelectionRange(nextPos, nextPos); } catch {}
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (input.value) {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 130) + "px";
    } else {
      input.style.height = "auto";
    }
    input.scrollTop = input.scrollHeight;
    syncComposerFluentMirror();
  }

  let saveRecentSvgTimer = null;
  function recordRecentSvgEmoji(itemKey) {
    if (!itemKey) return;
    if (recentSvgEmojiKeys[0] !== itemKey) {
      recentSvgEmojiKeys = [itemKey, ...recentSvgEmojiKeys.filter((k) => k !== itemKey)].slice(0, 21);
      if (saveRecentSvgTimer) clearTimeout(saveRecentSvgTimer);
      saveRecentSvgTimer = setTimeout(() => {
        saveRecentSvgTimer = null;
        try {
          localStorage.setItem(RECENT_SVG_EMOJIS_KEY, JSON.stringify(recentSvgEmojiKeys));
        } catch {}
      }, 300);
      renderRecentSvgEmojiSection();
    }
  }

  function insertEmojiIntoComposer(char, itemKey = "") {
    const input = els.composerInput;
    if (!input || !char) return;
    const val = input.value || "";
    const { start, end } = getComposerCursorRange();
    const tagged = encodeSvgEmojiChar(char);
    input.value = val.slice(0, start) + tagged + val.slice(end);
    const nextPos = start + tagged.length;
    syncComposerAfterEdit(nextPos);
    if (itemKey) recordRecentSvgEmoji(itemKey);
    if (typeof gentleHaptic === "function") gentleHaptic();
  }

  function insertCustomEmojiIntoComposer(ceId) {
    const input = els.composerInput;
    const cleanId = normalizeCustomEmojiId(ceId);
    if (!input || !cleanId) return;
    const val = input.value || "";
    const { start, end } = getComposerCursorRange();
    const token = getComposerTokenForCustomEmoji(cleanId);
    if (!token) return;
    input.value = val.slice(0, start) + token + val.slice(end);
    const nextPos = start + token.length;
    syncComposerAfterEdit(nextPos);
    recordRecentSvgEmoji(`cemoji:${cleanId}`);
    if (typeof gentleHaptic === "function") gentleHaptic();
  }

  function stripLastGrapheme(str) {
    if (!str) return "";
    // Strip trailing Custom Sticker Emoji token (⭐\u2062<zw>\u2062) in 1 single backspace
    if (str.endsWith(CUSTOM_EMOJI_MARKER)) {
      const m = str.match(/⭐\u2062[\u200B\u200C\u200D\uFEFF]+\u2062$/u);
      if (m) return str.slice(0, str.length - m[0].length);
    }
    // Strip trailing Fluent pack marker(s) so 1 backspace tap removes the entire Fluent emoji cleanly
    let clean = str;
    while (clean.endsWith(SVG_EMOJI_MARKER)) {
      clean = clean.slice(0, -SVG_EMOJI_MARKER.length);
    }
    if (!clean) return "";
    if (emojiGraphemeSeg) {
      let lastIdx = 0;
      for (const seg of emojiGraphemeSeg.segment(clean)) {
        lastIdx = seg.index;
      }
      return clean.slice(0, lastIdx);
    }
    const chars = Array.from(clean);
    chars.pop();
    // Handle trailing ZWJ / variation selector fallback if Intl.Segmenter unavailable
    while (chars.length > 0 && (chars[chars.length - 1] === "\u200D" || chars[chars.length - 1] === "\uFE0F")) {
      chars.pop();
      if (chars.length > 0) chars.pop();
    }
    return chars.join("");
  }

  function updateEmojiPackBarActive(packId, persist = true) {
    if (!emojiPackBarEl || !packId) return;
    activeEmojiPackId = packId;
    if (persist) {
      try { localStorage.setItem(LAST_EMOJI_PACK_KEY, packId); } catch {}
    }
    emojiPackBarEl.querySelectorAll(".nb-emoji-pack-tab").forEach((btn) => {
      const isAct = btn.dataset.emojiPackTab === packId;
      btn.classList.toggle("is-active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
      if (isAct && typeof btn.scrollIntoView === "function") {
        try { btn.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch {}
      }
    });
  }

  function buildSingleSvgEmojiBtnHtml(prefix, name, char, label) {
    const rawUrl = getSvgEmojiIconUrl(prefix, name);
    const cachedUrl = getCachedSvgEmojiUrl(rawUrl);
    const fullKey = `${prefix}:${name}`;
    return `
      <button type="button" class="nb-emoji-icon-btn" data-emoji-char="${escapeEmojiAttr(char)}" data-emoji-key="${escapeEmojiAttr(fullKey)}" title="${escapeEmojiAttr(label)}" aria-label="${escapeEmojiAttr(label)}">
        <img class="nb-emoji-icon-img" src="${escapeEmojiAttr(cachedUrl)}" data-svg-url="${escapeEmojiAttr(rawUrl)}" data-alt-src="https://api.unisvg.com/${escapeEmojiAttr(prefix)}/${escapeEmojiAttr(name)}.svg" alt="${escapeEmojiAttr(char)}" width="30" height="30" loading="lazy" decoding="async" draggable="false">
      </button>
    `;
  }

  function buildSingleCustomEmojiBtnHtml(entry) {
    if (!entry || !entry.id || !entry.dataUrl) return "";
    const lbl = entry.label || "Custom Emoji";
    return `
      <button type="button" class="nb-emoji-icon-btn is-custom-emoji" data-custom-emoji-id="${escapeEmojiAttr(entry.id)}" title="${escapeEmojiAttr(lbl)}" aria-label="${escapeEmojiAttr(lbl)}">
        <img class="nb-emoji-icon-img" src="${escapeEmojiAttr(entry.dataUrl)}" alt="${CUSTOM_EMOJI_PLACEHOLDER}" width="30" height="30" loading="lazy" decoding="async" draggable="false">
      </button>
    `;
  }

  function buildEmojiCategoryButtonsHtml(pack, cat) {
    return cat.items.map((item) => {
      const label = formatEmojiNameLabel(item.name);
      return buildSingleSvgEmojiBtnHtml(pack.prefix, item.name, item.char, label);
    }).join("");
  }

  function renderRecentSvgEmojiSection() {
    if (!emojiRecentSecEl || !emojiRecentGridEl) return;
    const htmlParts = [];
    for (const k of recentSvgEmojiKeys.slice(0, 21)) {
      if (k.startsWith("cemoji:")) {
        const ce = getCustomEmojiEntry(k.slice(7));
        if (ce && ce.dataUrl) htmlParts.push(buildSingleCustomEmojiBtnHtml(ce));
      } else {
        const it = getSvgEmojiItemByKey(k);
        if (it) htmlParts.push(buildSingleSvgEmojiBtnHtml(it.prefix, it.name, it.char, it.label));
      }
    }
    if (htmlParts.length === 0) {
      emojiRecentSecEl.classList.add("hidden");
      emojiRecentGridEl.innerHTML = "";
      return;
    }
    emojiRecentSecEl.classList.remove("hidden");
    emojiRecentGridEl.innerHTML = htmlParts.join("");
  }

  function renderCustomEmojiSection() {
    // Keep legacy top section hidden; Custom Emojis now live inside their own dedicated "Custom Emoji" pack slide
    if (emojiCustomSecEl) {
      emojiCustomSecEl.classList.add("hidden");
    }
    const packGrid = emojiPackTrackEl ? emojiPackTrackEl.querySelector("#nb-emoji-custom-pack-grid") : null;
    const packEmpty = emojiPackTrackEl ? emojiPackTrackEl.querySelector("#nb-emoji-custom-pack-empty") : null;
    const entries = getAllCustomEmojiEntries();
    if (packGrid) {
      packGrid.innerHTML = entries.map(buildSingleCustomEmojiBtnHtml).join("");
      packGrid.classList.toggle("hidden", entries.length === 0);
    }
    if (packEmpty) {
      packEmpty.classList.toggle("hidden", entries.length > 0);
    }
    // Update Custom Emoji pack tab icon preview if available
    const customTabIco = emojiPackBarEl ? emojiPackBarEl.querySelector('[data-emoji-pack-tab="custom"] .nb-emoji-pack-tab-ico-wrap') : null;
    if (customTabIco) {
      if (entries[0] && entries[0].dataUrl) {
        customTabIco.innerHTML = `<img class="nb-emoji-pack-tab-ico" src="${escapeEmojiAttr(entries[0].dataUrl)}" alt="" width="17" height="17" loading="lazy" decoding="async" draggable="false" style="border-radius:4px;">`;
      } else {
        customTabIco.innerHTML = `<span style="font-size:15px;line-height:1;">⭐</span>`;
      }
    }
  }

  const emojiCatLookup = new Map();
  let emojiCatObserver = null;

  function hydrateEmojiCategoryGrid(gridNode) {
    if (!gridNode || gridNode.dataset.hydrated === "1") return;
    const key = gridNode.getAttribute("data-emoji-grid");
    const entry = emojiCatLookup.get(key);
    if (!entry) return;
    gridNode.dataset.hydrated = "1";
    gridNode.innerHTML = buildEmojiCategoryButtonsHtml(entry.pack, entry.cat);
    gridNode.style.minHeight = "";
    hydrateSvgEmojiImgUrls(gridNode);
  }

  function getSavedLastEmojiPackId() {
    try {
      const saved = localStorage.getItem(LAST_EMOJI_PACK_KEY);
      if (saved) return saved;
    } catch {}
    return (SVG_EMOJI_PACKS[0] && SVG_EMOJI_PACKS[0].id) || "fluent";
  }

  function scrollToEmojiPack(packId, smooth = false) {
    if (!emojiPackTrackEl || !packId) return;
    const slide = emojiPackTrackEl.querySelector(`[data-emoji-pack="${CSS.escape ? CSS.escape(packId) : packId}"]`);
    if (!slide) return;
    slide.querySelectorAll('.nb-emoji-icon-grid[data-hydrated="0"]').forEach((g, idx) => {
      if (idx < 1) hydrateEmojiCategoryGrid(g);
    });
    if (smooth) {
      emojiPackTrackEl.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
    } else {
      emojiPackTrackEl.scrollLeft = slide.offsetLeft;
    }
  }

  function ensureEmojiPanelBuilt() {
    if (emojiBodyBuilt || !emojiPackBarEl || !emojiPackTrackEl) return;
    emojiBodyBuilt = true;
    emojiCatLookup.clear();

    const packs = Array.isArray(SVG_EMOJI_PACKS) ? SVG_EMOJI_PACKS : [];
    const savedPackId = getSavedLastEmojiPackId();
    const packTabsHtml = [];
    const packSlidesHtml = [];
    let firstPackId = "";

    for (const pack of packs) {
      if (!firstPackId) firstPackId = pack.id;
      const packIconName = pack.iconName || (pack.categories[0] && pack.categories[0].iconName) || "face-with-tears-of-joy";
      const rawIconUrl = getSvgEmojiIconUrl(pack.prefix, packIconName);
      const packIconUrl = getCachedSvgEmojiUrl(rawIconUrl);
      const isSelected = pack.id === savedPackId;

      packTabsHtml.push(`
        <button type="button" class="nb-emoji-pack-tab${isSelected ? " is-active" : ""}" data-emoji-pack-tab="${escapeEmojiAttr(pack.id)}" role="tab" aria-selected="${isSelected ? "true" : "false"}">
          <img class="nb-emoji-pack-tab-ico" src="${escapeEmojiAttr(packIconUrl)}" data-svg-url="${escapeEmojiAttr(rawIconUrl)}" data-alt-src="https://api.unisvg.com/${escapeEmojiAttr(pack.prefix)}/${escapeEmojiAttr(packIconName)}.svg" alt="" width="17" height="17" loading="lazy" decoding="async" draggable="false">
          <span>${escapeEmojiAttr(pack.label)}</span>
        </button>
      `);

      let packCatIdx = 0;
      const catsHtml = [];
      for (const cat of pack.categories) {
        const scopedCatId = `${pack.id}:${cat.id}`;
        emojiCatLookup.set(scopedCatId, { pack, cat });
        // Hydrate ONLY 1st category eagerly so opening the drawer is 0ms lag-free; rest hydrate smoothly via IO
        const eagerHydrate = pack.id === firstPackId && packCatIdx < 1;
        const estRows = Math.ceil(cat.items.length / 7);
        const estH = estRows * 46;
        const iconsHtml = eagerHydrate ? buildEmojiCategoryButtonsHtml(pack, cat) : "";

        catsHtml.push(`
          <div class="nb-emoji-cat-section" data-emoji-sec="${escapeEmojiAttr(scopedCatId)}">
            <div class="nb-emoji-cat-title">${escapeEmojiAttr(cat.label)}</div>
            <div class="nb-emoji-icon-grid" data-emoji-grid="${escapeEmojiAttr(scopedCatId)}" data-hydrated="${eagerHydrate ? "1" : "0"}"${eagerHydrate ? "" : ` style="min-height:${estH}px;"`}>${iconsHtml}</div>
          </div>
        `);
        packCatIdx += 1;
      }

      packSlidesHtml.push(`
        <div class="nb-emoji-pack-slide" data-emoji-pack="${escapeEmojiAttr(pack.id)}">
          <div class="nb-emoji-pack-head">${escapeEmojiAttr(pack.label)} Pack</div>
          ${catsHtml.join("")}
        </div>
      `);
    }

    // Dedicated "Custom Emoji" pack tab & slide (just like Fluent)
    const customSelected = savedPackId === "custom";
    const customEntries = getAllCustomEmojiEntries();
    const firstCe = customEntries[0];
    packTabsHtml.push(`
      <button type="button" class="nb-emoji-pack-tab${customSelected ? " is-active" : ""}" data-emoji-pack-tab="custom" role="tab" aria-selected="${customSelected ? "true" : "false"}">
        <span class="nb-emoji-pack-tab-ico-wrap" aria-hidden="true">${firstCe && firstCe.dataUrl ? `<img class="nb-emoji-pack-tab-ico" src="${escapeEmojiAttr(firstCe.dataUrl)}" alt="" width="17" height="17" loading="lazy" decoding="async" draggable="false" style="border-radius:4px;">` : `<span style="font-size:15px;line-height:1;">⭐</span>`}</span>
        <span>Custom Emoji</span>
      </button>
    `);
    packSlidesHtml.push(`
      <div class="nb-emoji-pack-slide" data-emoji-pack="custom">
        <div class="nb-emoji-pack-head">Custom Emoji <span class="nb-pro-badge nb-pro-badge-xs">PRO</span></div>
        <div class="nb-emoji-icon-grid" id="nb-emoji-custom-pack-grid"></div>
        <div class="nb-sticker-empty hidden" id="nb-emoji-custom-pack-empty" style="padding:26px 12px;">
          <div class="nb-sticker-empty-icon">${SVG_ICONS.sparkles}</div>
          <div class="nb-sticker-empty-title">No custom emojis yet</div>
          <div class="nb-sticker-empty-sub">Tap any sticker and choose <strong>Use as Emoji</strong> to save it here.</div>
        </div>
      </div>
    `);

    emojiPackBarEl.innerHTML = packTabsHtml.join("");
    emojiPackTrackEl.innerHTML = packSlidesHtml.join("");
    activeEmojiPackId = (savedPackId === "custom" || packs.some((p) => p.id === savedPackId))
      ? savedPackId
      : (firstPackId || "fluent");
    updateEmojiPackBarActive(activeEmojiPackId, false);
    renderRecentSvgEmojiSection();
    renderCustomEmojiSection();
    hydrateSvgEmojiImgUrls(emojiPackBarEl);
    hydrateSvgEmojiImgUrls(emojiPackTrackEl);

    // Lazily hydrate remaining categories just before they enter the drawer viewport
    if (typeof IntersectionObserver === "function" && emojiScrollWrapEl) {
      if (emojiCatObserver) emojiCatObserver.disconnect();
      emojiCatObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          hydrateEmojiCategoryGrid(entry.target);
          emojiCatObserver && emojiCatObserver.unobserve(entry.target);
        }
      }, {
        root: emojiScrollWrapEl,
        rootMargin: "240px 40px"
      });
      emojiPackTrackEl.querySelectorAll('.nb-emoji-icon-grid[data-hydrated="0"]').forEach((g) => {
        emojiCatObserver.observe(g);
      });
    } else {
      emojiPackTrackEl.querySelectorAll('.nb-emoji-icon-grid[data-hydrated="0"]').forEach(hydrateEmojiCategoryGrid);
    }

    // Graceful delayed retry via official Iconify mirror, then Unicode char fallback if offline
    const handleEmojiImgErr = (e) => {
      const img = e.target;
      if (!img || img.tagName !== "IMG") return;
      const altSrc = img.getAttribute("data-alt-src");
      if (altSrc && !img.dataset.triedAlt) {
        img.dataset.triedAlt = "1";
        setTimeout(() => {
          if (img.isConnected) img.src = altSrc;
        }, 250 + Math.floor(Math.random() * 350));
        return;
      }
      if (img.parentNode) {
        const ch = img.getAttribute("alt") || "";
        img.replaceWith(document.createTextNode(ch));
      }
    };
    emojiScrollWrapEl.addEventListener("error", handleEmojiImgErr, true);
    emojiPackBarEl.addEventListener("error", handleEmojiImgErr, true);
  }

  function resetDrawerScrollToTop(mode) {
    if (mode === "emoji") {
      if (emojiScrollWrapEl) emojiScrollWrapEl.scrollTop = 0;
      const targetPackId = getSavedLastEmojiPackId();
      updateEmojiPackBarActive(targetPackId, false);
      scrollToEmojiPack(targetPackId, false);
      requestAnimationFrame(() => {
        if (emojiScrollWrapEl) emojiScrollWrapEl.scrollTop = 0;
        scrollToEmojiPack(targetPackId, false);
      });
    } else {
      if (stickerGridWrapEl) stickerGridWrapEl.scrollTop = 0;
      if (stickerTabsWrapEl) stickerTabsWrapEl.scrollLeft = 0;
      requestAnimationFrame(() => {
        if (stickerGridWrapEl) stickerGridWrapEl.scrollTop = 0;
      });
    }
  }

  function setDrawerMode(nextMode) {
    const mode = nextMode === "emoji" ? "emoji" : "stickers";
    drawerMode = mode;
    try { localStorage.setItem(DRAWER_MODE_KEY, mode); } catch {}
    const isEmoji = mode === "emoji";

    if (isEmoji && manageMode) {
      manageMode = false;
      selectedDeleteIds.clear();
    }

    if (drawerEl) {
      drawerEl.classList.toggle("is-emoji-mode", isEmoji);
      drawerEl.setAttribute("aria-label", isEmoji ? "Emoji drawer" : "Sticker drawer");
    }
    if (stickerTabsWrapEl) stickerTabsWrapEl.classList.toggle("hidden", isEmoji);
    if (stickerGridWrapEl) stickerGridWrapEl.classList.toggle("hidden", isEmoji);
    if (emojiPackBarEl) emojiPackBarEl.classList.toggle("hidden", !isEmoji);
    if (emojiScrollWrapEl) emojiScrollWrapEl.classList.toggle("hidden", !isEmoji);

    if (modeStickersBtn) {
      modeStickersBtn.classList.toggle("is-active", !isEmoji);
      modeStickersBtn.setAttribute("aria-selected", String(!isEmoji));
    }
    if (modeEmojiBtn) {
      modeEmojiBtn.classList.toggle("is-active", isEmoji);
      modeEmojiBtn.setAttribute("aria-selected", String(isEmoji));
    }

    syncManageUi();

    if (isEmoji) {
      ensureEmojiPanelBuilt();
      renderRecentSvgEmojiSection();
      renderCustomEmojiSection();
      resetDrawerScrollToTop("emoji");
    } else {
      syncTabButtons();
      renderDrawerGrid(false);
      resetDrawerScrollToTop("stickers");
    }
  }

  function ensureDrawerDom() {
    if (drawerEl) return;
    drawerEl = document.createElement("div");
    drawerEl.id = "nb-sticker-drawer";
    drawerEl.className = "nb-sticker-drawer is-closed";
    drawerEl.setAttribute("role", "region");
    drawerEl.setAttribute("aria-label", "Sticker drawer");
    drawerEl.innerHTML = `
      <div class="nb-sticker-drawer-head">
        <div class="nb-sticker-tabs" id="nb-sticker-tabs" role="tablist">
          <button type="button" class="nb-sticker-tab is-active" data-tab="recent" role="tab" aria-selected="true">
            ${SVG_ICONS.clock}
            <span>Recent</span>
            <span class="nb-sticker-tab-count" id="nb-stk-count-recent"></span>
          </button>
          <button type="button" class="nb-sticker-tab" data-tab="mine" role="tab" aria-selected="false">
            ${SVG_ICONS.sticker}
            <span>My Stickers</span>
            <span class="nb-sticker-tab-count" id="nb-stk-count-mine"></span>
          </button>
          <button type="button" class="nb-sticker-tab" data-tab="favs" role="tab" aria-selected="false" title="Favorites">
            ${SVG_ICONS.starFilled}
            <span>Favorites</span>
            <span class="nb-sticker-tab-count" id="nb-stk-count-favs"></span>
          </button>
        </div>
        <div class="nb-emoji-pack-bar hidden" id="nb-emoji-pack-bar" role="tablist" aria-label="Emoji packs"></div>
        <div class="nb-sticker-head-actions">
          <button type="button" class="nb-sticker-icon-btn" id="btn-sticker-manage" aria-label="Delete stickers" title="Delete stickers" aria-pressed="false">
            ${SVG_ICONS.trash}
          </button>
        </div>
      </div>
      <div class="nb-sticker-manage-bar hidden" id="nb-sticker-manage-bar">
        <div class="nb-sticker-manage-info">
          ${SVG_ICONS.trash}
          <span id="nb-sticker-manage-count">Tap stickers to select for deletion</span>
        </div>
        <div class="nb-sticker-manage-actions">
          <button type="button" class="nb-sticker-manage-del-btn" id="btn-sticker-del-selected" disabled>
            ${SVG_ICONS.trash}
            <span>Delete</span>
          </button>
          <button type="button" class="nb-sticker-manage-done-btn" id="btn-sticker-manage-done">Done</button>
        </div>
      </div>
      <div class="nb-sticker-grid-wrap" id="nb-sticker-grid-wrap">
        <div class="nb-sticker-pack-banner hidden" id="nb-sticker-pack-banner">
          <div class="nb-sticker-pack-meta">
            <div class="nb-sticker-pack-title" id="nb-sticker-pack-title"></div>
            <div class="nb-sticker-pack-author" id="nb-sticker-pack-author"></div>
          </div>
          <div class="nb-sticker-pack-actions">
            <button type="button" class="nb-sticker-pack-action-btn is-primary" id="btn-sticker-pack-share">${SVG_ICONS.share}<span>Share</span></button>
            <button type="button" class="nb-sticker-pack-action-btn is-danger" id="btn-sticker-pack-delete">${SVG_ICONS.trash}</button>
          </div>
        </div>
        <div class="nb-sticker-grid" id="nb-sticker-grid"></div>
      </div>
      <div class="nb-emoji-drawer-wrap hidden" id="nb-emoji-drawer-wrap">
        <div class="nb-emoji-recent-sec hidden" id="nb-emoji-recent-sec">
          <div class="nb-emoji-cat-title">Recent</div>
          <div class="nb-emoji-icon-grid" id="nb-emoji-recent-grid"></div>
        </div>
        <div class="nb-emoji-custom-sec hidden" id="nb-emoji-custom-sec">
          <div class="nb-emoji-cat-title">My Custom Emojis</div>
          <div class="nb-emoji-icon-grid" id="nb-emoji-custom-grid"></div>
        </div>
        <div class="nb-emoji-pack-track" id="nb-emoji-pack-track"></div>
      </div>
      <button type="button" class="nb-sticker-fab" id="btn-sticker-create" aria-label="Add sticker" title="Add sticker">
        ${SVG_ICONS.plus}
      </button>
      <div class="nb-drawer-float-bar" id="nb-drawer-float-bar">
        <div class="nb-drawer-mode-pill" role="tablist" aria-label="Drawer mode">
          <button type="button" class="nb-drawer-mode-btn is-active" data-drawer-mode="stickers" role="tab" aria-selected="true">
            ${SVG_ICONS.sticker}
            <span>Stickers</span>
          </button>
          <button type="button" class="nb-drawer-mode-btn" data-drawer-mode="emoji" role="tab" aria-selected="false">
            ${SVG_ICONS.emoji}
            <span>Emoji</span>
          </button>
        </div>
      </div>
    `;

    if (els.composerForm && els.composerForm.parentNode) {
      els.composerForm.parentNode.insertBefore(drawerEl, els.composerForm.nextSibling);
    } else {
      document.body.appendChild(drawerEl);
    }

    stickerTabsWrapEl = drawerEl.querySelector("#nb-sticker-tabs");
    stickerGridWrapEl = drawerEl.querySelector("#nb-sticker-grid-wrap");
    gridEl = drawerEl.querySelector("#nb-sticker-grid");
    stickerPackBannerEl = drawerEl.querySelector("#nb-sticker-pack-banner");
    stickerPackTitleEl = drawerEl.querySelector("#nb-sticker-pack-title");
    stickerPackAuthorEl = drawerEl.querySelector("#nb-sticker-pack-author");
    stickerPackShareBtn = drawerEl.querySelector("#btn-sticker-pack-share");
    stickerPackDelBtn = drawerEl.querySelector("#btn-sticker-pack-delete");
    tabRecentBtn = drawerEl.querySelector('[data-tab="recent"]');
    tabMineBtn = drawerEl.querySelector('[data-tab="mine"]');
    tabFavsBtn = drawerEl.querySelector('[data-tab="favs"]');
    manageToggleBtn = drawerEl.querySelector("#btn-sticker-manage");
    manageBarEl = drawerEl.querySelector("#nb-sticker-manage-bar");
    manageCountEl = drawerEl.querySelector("#nb-sticker-manage-count");
    manageMakePackBtn = drawerEl.querySelector("#btn-sticker-make-pack");
    manageDelSelectedBtn = drawerEl.querySelector("#btn-sticker-del-selected");
    drawerFabBtn = drawerEl.querySelector("#btn-sticker-create");

    emojiPackBarEl = drawerEl.querySelector("#nb-emoji-pack-bar");
    emojiScrollWrapEl = drawerEl.querySelector("#nb-emoji-drawer-wrap");
    emojiRecentSecEl = drawerEl.querySelector("#nb-emoji-recent-sec");
    emojiRecentGridEl = drawerEl.querySelector("#nb-emoji-recent-grid");
    emojiCustomSecEl = drawerEl.querySelector("#nb-emoji-custom-sec");
    emojiCustomGridEl = drawerEl.querySelector("#nb-emoji-custom-grid");
    emojiPackTrackEl = drawerEl.querySelector("#nb-emoji-pack-track");
    modeStickersBtn = drawerEl.querySelector('[data-drawer-mode="stickers"]');
    modeEmojiBtn = drawerEl.querySelector('[data-drawer-mode="emoji"]');

    // Event delegation for built-in + dynamic custom Sticker Pack tabs
    stickerTabsWrapEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".nb-sticker-tab");
      if (!btn) return;
      const nextTab = btn.getAttribute("data-tab") || "recent";
      activeTab = nextTab;
      if (activeTab === "recent" && recentOrderDirty) {
        stickersVersion += 1;
        recentOrderDirty = false;
      }
      selectedDeleteIds.clear();
      syncTabButtons();
      syncManageUi();
      renderDrawerGrid(true);
      if (stickerGridWrapEl) stickerGridWrapEl.scrollTop = 0;
    });

    if (stickerPackShareBtn) {
      stickerPackShareBtn.addEventListener("click", () => {
        if (activeTab.startsWith("pack:")) {
          shareStickerPack(activeTab.slice(5));
        }
      });
    }
    if (stickerPackDelBtn) {
      stickerPackDelBtn.addEventListener("click", () => {
        if (activeTab.startsWith("pack:")) {
          deleteStickerPack(activeTab.slice(5));
        }
      });
    }
    drawerFabBtn.addEventListener("click", () => {
      if (manageMode) setManageMode(false);
      openStickerMakerModal();
    });
    manageToggleBtn.addEventListener("click", () => {
      if (cachedStickers.length === 0) {
        showToast("Add some stickers first to organize or delete.");
        return;
      }
      if (!manageMode && activeTab === "recent") {
        activeTab = "mine";
        syncTabButtons();
      }
      setManageMode(!manageMode);
    });
    drawerEl.querySelector("#btn-sticker-manage-done").addEventListener("click", () => {
      setManageMode(false);
    });
    if (manageMakePackBtn) {
      manageMakePackBtn.addEventListener("click", () => {
        const ids = Array.from(selectedDeleteIds);
        if (!ids.length) return;
        openCreatePackModal(ids);
      });
    }
    manageDelSelectedBtn.addEventListener("click", async () => {
      const ids = Array.from(selectedDeleteIds);
      if (!ids.length) return;
      await deleteStickersBatch(ids);
    });

    // Block native mobile browser "Download image" popup on all stickers in drawer
    stickerGridWrapEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    // Floating Stickers | Emoji switcher listeners
    modeStickersBtn.addEventListener("click", () => {
      if (drawerMode !== "stickers") setDrawerMode("stickers");
    });
    modeEmojiBtn.addEventListener("click", () => {
      if (drawerMode !== "emoji") setDrawerMode("emoji");
    });

    // Emoji Pack Switcher Bar: click pack name -> smoothly swipe horizontal pack carousel
    emojiPackBarEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-emoji-pack-tab]");
      if (!btn || !emojiPackTrackEl) return;
      const packId = btn.dataset.emojiPackTab;
      updateEmojiPackBarActive(packId);
      const slide = emojiPackTrackEl.querySelector(`[data-emoji-pack="${CSS.escape ? CSS.escape(packId) : packId}"]`);
      if (!slide) return;
      slide.querySelectorAll('.nb-emoji-icon-grid[data-hydrated="0"]').forEach((g, idx) => {
        if (idx < 1) hydrateEmojiCategoryGrid(g);
      });
      emojiPackTrackEl.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
    });

    // Horizontal swipe scroll-spy on Pack Track -> sync active Pack pill in top bar
    emojiPackTrackEl.addEventListener("scroll", () => {
      if (drawerMode !== "emoji" || emojiPackScrollRaf) return;
      emojiPackScrollRaf = requestAnimationFrame(() => {
        emojiPackScrollRaf = 0;
        if (!emojiPackTrackEl) return;
        const sl = emojiPackTrackEl.scrollLeft;
        const slides = emojiPackTrackEl.querySelectorAll(".nb-emoji-pack-slide");
        let closestPack = activeEmojiPackId;
        let minDist = Infinity;
        for (const slide of slides) {
          const dist = Math.abs(slide.offsetLeft - sl);
          if (dist < minDist) {
            minDist = dist;
            closestPack = slide.getAttribute("data-emoji-pack") || closestPack;
          }
        }
        if (closestPack && closestPack !== activeEmojiPackId) {
          updateEmojiPackBarActive(closestPack);
        }
      });
    }, { passive: true });

    // Emoji icon tap -> insert Fluent-marked Unicode char OR Custom Sticker Emoji at cursor position
    emojiScrollWrapEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".nb-emoji-icon-btn");
      if (!btn) return;
      const ceId = btn.getAttribute("data-custom-emoji-id");
      if (ceId) {
        insertCustomEmojiIntoComposer(ceId);
        return;
      }
      const ch = btn.getAttribute("data-emoji-char");
      const key = btn.getAttribute("data-emoji-key") || "";
      if (ch) insertEmojiIntoComposer(ch, key);
    });

    // Block mobile long-press "Download image" popup on SVG & custom emojis in drawer
    emojiScrollWrapEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
    emojiPackBarEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
  }

  function hasLoadedMedia() {
    return Boolean(makerImg || (makerAnimFrames && makerAnimFrames.length > 0));
  }

  function isAnimatedSource() {
    return Boolean(makerAnimFrames && makerAnimFrames.length > 1);
  }

  function syncZoomUi() {
    const enabled = hasLoadedMedia();
    if (makerZoomBar) makerZoomBar.classList.toggle("is-disabled", !enabled);
    if (makerZoomOutBtn) makerZoomOutBtn.disabled = !enabled || makerZoom <= 0.5;
    if (makerZoomInBtn) makerZoomInBtn.disabled = !enabled || makerZoom >= 3.0;
    if (makerZoomSlider) {
      makerZoomSlider.disabled = !enabled;
      makerZoomSlider.value = String(Math.round(makerZoom * 100));
    }
    if (makerZoomResetBtn) {
      makerZoomResetBtn.disabled = !enabled;
      makerZoomResetBtn.textContent = `${Math.round(makerZoom * 100)}%`;
      const isModified = Math.abs(makerZoom - 1) > 0.01 || Math.abs(makerPanX) > 0.005 || Math.abs(makerPanY) > 0.005;
      makerZoomResetBtn.classList.toggle("is-modified", enabled && isModified);
    }
  }

  function syncMotionButtonUi() {
    if (!makerMotionBtn) return;
    if (isAnimatedSource()) {
      const speedLabel = makerAnimSpeed === 1.5 ? "1.5× Fast" : (makerAnimSpeed === 0.7 ? "0.7× Slow" : "1× Speed");
      makerMotionBtn.classList.toggle("is-active", makerAnimSpeed !== 1.0);
      makerMotionBtn.innerHTML = `${SVG_ICONS.motion}<span>${speedLabel}</span>`;
      makerMotionBtn.title = "Change GIF animation speed";
    } else {
      const labels = {
        none: "Motion",
        wiggle: "Wiggle",
        bounce: "Bounce",
        pulse: "Pulse"
      };
      makerMotionBtn.classList.toggle("is-active", makerMotionFx !== "none");
      makerMotionBtn.innerHTML = `${SVG_ICONS.motion}<span>${labels[makerMotionFx] || "Motion"}</span>`;
      makerMotionBtn.title = "Add live wiggle/bounce animation";
    }
  }

  function applyLivePreviewTransform() {
    if (!makerPreviewStage) return;
    const imgEl = makerPreviewStage.querySelector("img");
    if (!imgEl) return;
    const relScale = makerCommittedZoom > 0 ? (makerZoom / makerCommittedZoom) : 1;
    const rect = makerPreviewStage.getBoundingClientRect();
    const stageSize = Math.max(120, rect.width || 200);
    const dx = (makerPanX - makerCommittedPanX) * stageSize;
    const dy = (makerPanY - makerCommittedPanY) * stageSize;
    if (Math.abs(relScale - 1) < 0.003 && Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
      imgEl.style.transform = "";
    } else {
      imgEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${relScale.toFixed(3)})`;
    }
  }

  function scheduleMakerPreview(delayMs = 90) {
    if (!hasLoadedMedia()) return;
    applyLivePreviewTransform();
    if (previewDebounceTimer) clearTimeout(previewDebounceTimer);
    previewDebounceTimer = setTimeout(() => {
      previewDebounceTimer = null;
      processMakerPreview();
    }, delayMs);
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
              <div class="nb-sticker-modal-sub">HD Photo, GIF &amp; Keyboard Import · Smart Delta</div>
            </div>
          </div>
          <button type="button" class="nb-sticker-icon-btn" id="btn-maker-close" aria-label="Close">
            ${SVG_ICONS.close}
          </button>
        </div>

        <input type="file" id="nb-sticker-file-input" accept="image/*,.gif,.webp,.png,.jpg,.jpeg,video/mp4,video/webm" style="display:none;" />

        <div class="nb-sticker-import-bar">
          <button type="button" class="nb-sticker-import-chip" id="btn-maker-import-file">
            ${SVG_ICONS.upload}
            <span>Gallery / GIF</span>
          </button>
          <button type="button" class="nb-sticker-import-chip" id="btn-maker-keyboard" aria-pressed="false">
            ${SVG_ICONS.keyboard}
            <span>Keyboard GIF</span>
          </button>
        </div>

        <div class="nb-sticker-kbd-box hidden" id="nb-sticker-kbd-box">
          <div class="nb-sticker-kbd-row">
            <div class="nb-sticker-kbd-input" id="nb-sticker-kbd-input" contenteditable="true" spellcheck="false" role="textbox" aria-label="Insert or paste GIF or sticker" data-placeholder="Tap a keyboard GIF, paste GIF/link, or share to Niribili..."></div>
            <button type="button" class="nb-sticker-kbd-paste-btn" id="btn-maker-paste">Paste</button>
          </div>
          <div class="nb-sticker-kbd-hint">Auto-saves as a sticker · On Android Chrome, copy or Share a GIF to Niribili if Gboard blocks direct web GIFs</div>
        </div>

        <div class="nb-sticker-preview-stage" id="nb-sticker-preview-stage" title="Tap to import · Drag to pan · Double-tap to zoom">
          <div class="nb-sticker-preview-placeholder">
            <div class="nb-sticker-upload-circle">${SVG_ICONS.upload}</div>
            <span style="font-weight:600;color:var(--text-primary);">Import Photo, GIF or Keyboard Sticker</span>
            <span style="font-size:11px;opacity:0.8;">Original GIF quality preserved · Lossless delta compression</span>
          </div>
        </div>

        <div class="nb-sticker-zoom-bar is-disabled" id="nb-sticker-zoom-bar">
          <button type="button" class="nb-sticker-zoom-btn" id="btn-maker-zoom-out" aria-label="Zoom out" title="Zoom out" disabled>
            ${SVG_ICONS.zoomOut}
          </button>
          <input type="range" id="nb-sticker-zoom-slider" class="nb-sticker-zoom-slider" min="50" max="300" step="5" value="100" aria-label="Zoom level" disabled />
          <button type="button" class="nb-sticker-zoom-btn" id="btn-maker-zoom-in" aria-label="Zoom in" title="Zoom in" disabled>
            ${SVG_ICONS.zoomIn}
          </button>
          <button type="button" class="nb-sticker-zoom-reset" id="btn-maker-zoom-reset" title="Reset zoom &amp; position" disabled>100%</button>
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
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-cutout" aria-pressed="false" title="Auto-remove solid background">
              ${SVG_ICONS.magicWand}
              <span>Cutout</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-border" aria-pressed="false" title="Add white sticker outline">
              ${SVG_ICONS.borderOutline}
              <span>Outline</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-motion" title="Add live wiggle/bounce animation">
              ${SVG_ICONS.motion}
              <span>Motion</span>
            </button>
          </div>

          <div class="nb-sticker-tools-row nb-sticker-tools-row-quad">
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-rotate" title="Rotate 90°">
              ${SVG_ICONS.rotate}
              <span>Rotate</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-flip" aria-pressed="false" title="Flip horizontally">
              ${SVG_ICONS.flip}
              <span>Flip H</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-flip-v" aria-pressed="false" title="Flip vertically (Flop)">
              ${SVG_ICONS.flipV}
              <span>Flip V</span>
            </button>
            <button type="button" class="nb-sticker-tool-chip" id="btn-maker-text" aria-pressed="false" title="Add caption text onto sticker">
              ${SVG_ICONS.text}
              <span>Text</span>
            </button>
          </div>

          <div class="nb-sticker-caption-row hidden" id="nb-sticker-caption-row">
            <input type="text" id="nb-sticker-caption-input" class="nb-sticker-caption-input" maxlength="28" placeholder="Write caption on sticker..." autocomplete="off" />
            <button type="button" class="nb-sticker-caption-style-btn is-active" id="btn-maker-caption-style" title="Toggle text style">Outline</button>
          </div>
        </div>

        <div class="nb-sticker-meta-line" id="nb-sticker-meta-line">
          ${SVG_ICONS.sparkles}
          <span>Original GIF Quality · Smart Lossless Delta Compression</span>
        </div>

        <div class="nb-sticker-modal-actions">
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
    makerCutoutBtn = makerModalEl.querySelector("#btn-maker-cutout");
    makerMotionBtn = makerModalEl.querySelector("#btn-maker-motion");
    makerFlipHBtn = makerModalEl.querySelector("#btn-maker-flip");
    makerFlipVBtn = makerModalEl.querySelector("#btn-maker-flip-v");
    makerTextBtn = makerModalEl.querySelector("#btn-maker-text");
    makerCaptionRow = makerModalEl.querySelector("#nb-sticker-caption-row");
    makerCaptionInput = makerModalEl.querySelector("#nb-sticker-caption-input");
    makerCaptionStyleBtn = makerModalEl.querySelector("#btn-maker-caption-style");
    makerZoomBar = makerModalEl.querySelector("#nb-sticker-zoom-bar");
    makerZoomOutBtn = makerModalEl.querySelector("#btn-maker-zoom-out");
    makerZoomInBtn = makerModalEl.querySelector("#btn-maker-zoom-in");
    makerZoomSlider = makerModalEl.querySelector("#nb-sticker-zoom-slider");
    makerZoomResetBtn = makerModalEl.querySelector("#btn-maker-zoom-reset");
    makerKeyboardBox = makerModalEl.querySelector("#nb-sticker-kbd-box");
    makerKeyboardInput = makerModalEl.querySelector("#nb-sticker-kbd-input");
    makerKeyboardBtn = makerModalEl.querySelector("#btn-maker-keyboard");

    const closeMaker = () => {
      makerModalEl.classList.add("hidden");
      makerFile = null;
      makerImg = null;
      makerAnimFrames = null;
      makerRawAnimBytes = null;
      makerRawAnimMime = "";
      makerEncoded = null;
      makerKeyboardActive = false;
      makerTextOpen = false;
      if (makerKeyboardBox) makerKeyboardBox.classList.add("hidden");
      if (makerKeyboardInput) makerKeyboardInput.innerHTML = "";
      if (makerCaptionRow) makerCaptionRow.classList.add("hidden");
      if (previewDebounceTimer) {
        clearTimeout(previewDebounceTimer);
        previewDebounceTimer = null;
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
    makerModalEl.querySelector("#btn-maker-import-file").addEventListener("click", triggerPick);

    // Keyboard / Clipboard GIF & Sticker Import Receiver (Gboard, Samsung Keyboard, SwiftKey)
    const toggleKeyboardReceiver = (forceShow) => {
      makerKeyboardActive = typeof forceShow === "boolean" ? forceShow : !makerKeyboardActive;
      makerKeyboardBox.classList.toggle("hidden", !makerKeyboardActive);
      makerKeyboardBtn.classList.toggle("is-active", makerKeyboardActive);
      makerKeyboardBtn.setAttribute("aria-pressed", String(makerKeyboardActive));
      if (makerKeyboardActive) {
        makerKeyboardInput.innerHTML = "";
        // Synchronous focus inside click gesture so Android/iOS soft keyboard opens immediately
        try {
          makerKeyboardInput.focus();
          const sel = window.getSelection && window.getSelection();
          if (sel) {
            const range = document.createRange();
            range.selectNodeContents(makerKeyboardInput);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch {}
      } else {
        try { makerKeyboardInput.blur(); } catch {}
      }
    };

    makerKeyboardBtn.addEventListener("click", () => toggleKeyboardReceiver());

    function looksLikeMediaUrl(str) {
      const s = String(str || "").trim();
      if (!s) return false;
      if (s.startsWith("data:image/") || s.startsWith("blob:")) return true;
      if (!/^https?:\/\//i.test(s)) return false;
      if (/\.(gif|webp|png|jpe?g|mp4|webm)(\?.*|#.*)?$/i.test(s)) return true;
      if (/(media\.tenor\.com|c\.tenor\.com|media\d*\.giphy\.com|i\.giphy\.com|gstatic\.com|googleusercontent\.com|klipy\.co|stickers)/i.test(s)) {
        return true;
      }
      return false;
    }

    async function fetchMediaBlobWithProxy(cleanUrl) {
      try {
        const res = await fetch(cleanUrl, { mode: "cors" });
        if (res.ok) {
          const blob = await res.blob();
          if (blob && blob.size > 0) return blob;
        }
      } catch {}
      if (/^https?:\/\//i.test(cleanUrl)) {
        try {
          const proxyRes = await fetch(`/api/gif-proxy?url=${encodeURIComponent(cleanUrl)}`);
          if (proxyRes.ok) {
            const blob = await proxyRes.blob();
            if (blob && blob.size > 0) return blob;
          }
        } catch {}
      }
      return null;
    }

    async function autoSavePickedKeyboardFile(file) {
      if (!file) return false;
      await handlePickedFile(file);
      // Wait briefly for makerEncoded to finish encoding (zero-loss passthrough is near-instant)
      for (let i = 0; i < 45; i++) {
        if (makerEncoded && makerEncoded.dataUrl) break;
        await new Promise((r) => setTimeout(r, 60));
      }
      if (makerEncoded && makerEncoded.dataUrl) {
        await commitStickerFromStudio(false);
        return true;
      }
      return false;
    }

    async function importFromUrlString(urlStr, autoSave = true) {
      const clean = String(urlStr || "").trim();
      if (!clean) return false;
      if (isImportingKeyboardMedia) return false;
      isImportingKeyboardMedia = true;
      try {
        makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>Importing GIF/Sticker...</span>`;
        if (clean.startsWith("data:") || clean.startsWith("blob:") || clean.startsWith("https://") || clean.startsWith("http://")) {
          const blob = await fetchMediaBlobWithProxy(clean);
          if (blob && blob.size > 0 && (blob.type.startsWith("image/") || blob.type.startsWith("video/") || /\.(gif|webp|png|jpe?g|mp4|webm)/i.test(clean))) {
            const inferredType = (blob.type && blob.type !== "application/octet-stream")
              ? blob.type
              : (/\.gif/i.test(clean) ? "image/gif" : (/\.webp/i.test(clean) ? "image/webp" : "image/png"));
            const ext = inferredType === "image/gif" ? "gif" : (inferredType.split("/")[1] || "png");
            const file = new File([blob], `keyboard-sticker.${ext}`, { type: inferredType });
            if (autoSave) {
              await autoSavePickedKeyboardFile(file);
            } else {
              await handlePickedFile(file);
            }
            return true;
          }
        }
      } catch {
        // Fallback: load directly as image if CORS allows canvas draw
        try {
          const img = await loadImageFromBlobOrUrl(clean);
          makerFile = null;
          makerAnimFrames = null;
          makerRawAnimBytes = null;
          makerRawAnimMime = "";
          makerImg = img;
          makerZoom = 1.0;
          makerPanX = 0;
          makerPanY = 0;
          makerCommittedZoom = 1.0;
          makerCommittedPanX = 0;
          makerCommittedPanY = 0;
          makerRotate = 0;
          makerFlipX = false;
          makerFlipY = false;
          makerMotionFx = "none";
          makerAnimSpeed = 1.0;
          if (makerFlipHBtn) { makerFlipHBtn.classList.remove("is-active"); makerFlipHBtn.setAttribute("aria-pressed", "false"); }
          if (makerFlipVBtn) { makerFlipVBtn.classList.remove("is-active"); makerFlipVBtn.setAttribute("aria-pressed", "false"); }
          syncZoomUi();
          syncMotionButtonUi();
          await processMakerPreview();
          if (autoSave && makerEncoded && makerEncoded.dataUrl) {
            await commitStickerFromStudio(false);
          }
          return true;
        } catch {}
      } finally {
        isImportingKeyboardMedia = false;
      }
      return false;
    }

    async function handleClipboardDataTransfer(dt, autoSave = true) {
      if (!dt) return false;
      if (dt.files && dt.files.length > 0) {
        const f = Array.from(dt.files).find((x) =>
          x.type.startsWith("image/") ||
          x.type.startsWith("video/") ||
          /\.(gif|webp|png|jpe?g|mp4|webm)$/i.test(x.name || "")
        );
        if (f) {
          if (autoSave) await autoSavePickedKeyboardFile(f);
          else await handlePickedFile(f);
          return true;
        }
      }
      if (dt.items && dt.items.length > 0) {
        for (const item of Array.from(dt.items)) {
          if (item.kind === "file" && (item.type.startsWith("image/") || item.type.startsWith("video/") || item.type === "")) {
            const f = item.getAsFile();
            if (f && f.size > 0) {
              if (autoSave) await autoSavePickedKeyboardFile(f);
              else await handlePickedFile(f);
              return true;
            }
          }
        }
      }
      const html = dt.getData && dt.getData("text/html");
      if (html) {
        const m = html.match(/<(?:img|source|video)[^>]+src=["']([^"']+)["']/i);
        if (m && m[1]) {
          const ok = await importFromUrlString(m[1], autoSave);
          if (ok) return true;
        }
      }
      const uriList = dt.getData && dt.getData("text/uri-list");
      if (uriList) {
        const firstUrl = uriList.split(/\r?\n/).find((line) => line && !line.startsWith("#"));
        if (firstUrl && looksLikeMediaUrl(firstUrl)) {
          const ok = await importFromUrlString(firstUrl.trim(), autoSave);
          if (ok) return true;
        }
      }
      const plain = dt.getData && dt.getData("text/plain");
      if (plain) {
        const urlMatch = plain.match(/https?:\/\/[^\s"'<>]+/i);
        if (urlMatch && looksLikeMediaUrl(urlMatch[0])) {
          const ok = await importFromUrlString(urlMatch[0], autoSave);
          if (ok) return true;
        }
      }
      return false;
    }

    // Critical for mobile keyboards that support rich CommitContent (Samsung Keyboard, Firefox Android, iOS):
    makerKeyboardInput.addEventListener("beforeinput", async (e) => {
      if (e.dataTransfer) {
        const handled = await handleClipboardDataTransfer(e.dataTransfer, true);
        if (handled) {
          e.preventDefault();
          makerKeyboardInput.innerHTML = "";
          toggleKeyboardReceiver(false);
        }
      }
    });

    // Listen for paste & drop on keyboard receiver
    makerKeyboardInput.addEventListener("paste", async (e) => {
      const handled = await handleClipboardDataTransfer(e.clipboardData, true);
      if (handled) {
        e.preventDefault();
        makerKeyboardInput.innerHTML = "";
        toggleKeyboardReceiver(false);
      }
    });

    makerKeyboardInput.addEventListener("drop", async (e) => {
      const handled = await handleClipboardDataTransfer(e.dataTransfer, true);
      if (handled) {
        e.preventDefault();
        makerKeyboardInput.innerHTML = "";
        toggleKeyboardReceiver(false);
      }
    });

    const scanKeyboardInsertedMedia = async () => {
      const mediaEl = makerKeyboardInput.querySelector("img, video, source");
      if (mediaEl && (mediaEl.src || mediaEl.getAttribute("src"))) {
        const src = mediaEl.src || mediaEl.getAttribute("src");
        makerKeyboardInput.innerHTML = "";
        toggleKeyboardReceiver(false);
        const ok = await importFromUrlString(src, true);
        if (!ok) showToast("Could not import keyboard GIF. Try saving & importing from Gallery.");
        return;
      }
      const txt = (makerKeyboardInput.textContent || "").trim();
      const urlMatch = txt.match(/https?:\/\/[^\s"'<>]+/i);
      if (urlMatch && looksLikeMediaUrl(urlMatch[0])) {
        makerKeyboardInput.innerHTML = "";
        toggleKeyboardReceiver(false);
        const ok = await importFromUrlString(urlMatch[0], true);
        if (!ok) showToast("Could not load that GIF link. Try importing from Gallery.");
      }
    };

    makerKeyboardInput.addEventListener("input", () => {
      scanKeyboardInsertedMedia();
    });
    makerKeyboardInput.addEventListener("compositionend", () => {
      scanKeyboardInsertedMedia();
    });
    if (typeof MutationObserver === "function") {
      makerKeyboardObserver = new MutationObserver(() => {
        if (makerKeyboardInput.querySelector("img, video, source")) {
          scanKeyboardInsertedMedia();
        }
      });
      makerKeyboardObserver.observe(makerKeyboardInput, { childList: true, subtree: true });
    }

    // 1-tap Clipboard Paste button (supports both image blobs & copied GIF URLs -> auto-saves as sticker)
    makerModalEl.querySelector("#btn-maker-paste").addEventListener("click", async () => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.read === "function") {
          const clipItems = await navigator.clipboard.read();
          for (const clipItem of clipItems) {
            const imgType = clipItem.types.find((t) => t.startsWith("image/") || t.startsWith("video/"));
            if (imgType) {
              const blob = await clipItem.getType(imgType);
              const ext = imgType === "image/gif" ? "gif" : (imgType.split("/")[1] || "png");
              const file = new File([blob], `pasted-sticker.${ext}`, { type: imgType });
              toggleKeyboardReceiver(false);
              await autoSavePickedKeyboardFile(file);
              return;
            }
          }
        }
        if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
          const clipText = (await navigator.clipboard.readText() || "").trim();
          const urlMatch = clipText.match(/https?:\/\/[^\s"'<>]+/i);
          if (urlMatch && looksLikeMediaUrl(urlMatch[0])) {
            toggleKeyboardReceiver(false);
            const ok = await importFromUrlString(urlMatch[0], true);
            if (ok) return;
          }
        }
        showToast("Copy a GIF or link first, or pick from Gallery / Share to Niribili.");
        makerKeyboardInput.focus();
      } catch {
        showToast("Long-press the box above to Paste a copied GIF or link.");
        makerKeyboardInput.focus();
      }
    });

    // Global paste while Studio modal is open (Ctrl+V / Cmd+V)
    document.addEventListener("paste", (e) => {
      if (!makerModalEl || makerModalEl.classList.contains("hidden")) return;
      if (document.activeElement === makerCaptionInput) return;
      handleClipboardDataTransfer(e.clipboardData, true).then((handled) => {
        if (handled) {
          e.preventDefault();
          toggleKeyboardReceiver(false);
        }
      });
    });

    // Interactive Preview Stage: Tap to pick when empty; Drag-to-pan + Wheel/Pinch + Double-tap zoom when loaded
    let isDragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragBasePanX = 0;
    let dragBasePanY = 0;
    let lastStageTapTs = 0;
    const activePointers = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;

    makerPreviewStage.addEventListener("pointerdown", (e) => {
      if (!hasLoadedMedia()) return;
      makerPreviewStage.setPointerCapture(e.pointerId);
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchStartZoom = makerZoom;
        isDragging = false;
      } else if (activePointers.size === 1) {
        isDragging = true;
        dragMoved = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragBasePanX = makerPanX;
        dragBasePanY = makerPanY;
      }
    });

    makerPreviewStage.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2 && pinchStartDist > 8) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const nextZoom = Math.max(0.5, Math.min(3.0, Math.round((pinchStartZoom * (dist / pinchStartDist)) * 20) / 20));
        if (nextZoom !== makerZoom) {
          makerZoom = nextZoom;
          syncZoomUi();
          scheduleMakerPreview(isAnimatedSource() ? 220 : 45);
        }
        dragMoved = true;
        return;
      }

      if (!isDragging) return;
      const rect = makerPreviewStage.getBoundingClientRect();
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
      if (!dragMoved) return;

      const scale = Math.max(120, rect.width || 200);
      makerPanX = Math.max(-0.45, Math.min(0.45, dragBasePanX + dx / scale));
      makerPanY = Math.max(-0.45, Math.min(0.45, dragBasePanY + dy / scale));
      syncZoomUi();
      scheduleMakerPreview(isAnimatedSource() ? 220 : 45);
    });

    const endPointer = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) pinchStartDist = 0;
      if (activePointers.size === 0) {
        if (isDragging && !dragMoved && hasLoadedMedia()) {
          const now = Date.now();
          if (now - lastStageTapTs < 300) {
            // Double-tap toggles 100% <-> 150% zoom smoothly
            makerZoom = Math.abs(makerZoom - 1) < 0.08 ? 1.5 : 1.0;
            if (makerZoom === 1.0) {
              makerPanX = 0;
              makerPanY = 0;
            }
            syncZoomUi();
            processMakerPreview();
            lastStageTapTs = 0;
          } else {
            lastStageTapTs = now;
          }
        }
        isDragging = false;
      }
    };
    makerPreviewStage.addEventListener("pointerup", endPointer);
    makerPreviewStage.addEventListener("pointercancel", endPointer);

    makerPreviewStage.addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
      }
    });

    makerPreviewStage.addEventListener("wheel", (e) => {
      if (!hasLoadedMedia()) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      const nextZoom = Math.max(0.5, Math.min(3.0, Math.round((makerZoom + delta) * 20) / 20));
      if (nextZoom !== makerZoom) {
        makerZoom = nextZoom;
        syncZoomUi();
        scheduleMakerPreview(isAnimatedSource() ? 200 : 45);
      }
    }, { passive: false });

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

    // Zoom In / Zoom Out / Slider / Reset buttons
    const applyZoomStep = (delta) => {
      if (!hasLoadedMedia()) return;
      const nextZoom = Math.max(0.5, Math.min(3.0, Math.round((makerZoom + delta) * 20) / 20));
      if (nextZoom === makerZoom) return;
      makerZoom = nextZoom;
      syncZoomUi();
      scheduleMakerPreview(isAnimatedSource() ? 180 : 35);
    };

    makerZoomOutBtn.addEventListener("click", () => applyZoomStep(-0.15));
    makerZoomInBtn.addEventListener("click", () => applyZoomStep(0.15));
    makerZoomSlider.addEventListener("input", () => {
      if (!hasLoadedMedia()) return;
      makerZoom = Math.max(0.5, Math.min(3.0, Number(makerZoomSlider.value) / 100));
      syncZoomUi();
      scheduleMakerPreview(isAnimatedSource() ? 220 : 40);
    });
    makerZoomResetBtn.addEventListener("click", () => {
      if (!hasLoadedMedia()) return;
      makerZoom = 1.0;
      makerPanX = 0;
      makerPanY = 0;
      syncZoomUi();
      processMakerPreview();
    });

    // Shape buttons
    const shapeBtns = makerModalEl.querySelectorAll(".nb-sticker-shape-btn");
    shapeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextShape = btn.getAttribute("data-shape") || "fit";
        if (makerShape === nextShape) return;
        makerShape = nextShape;
        shapeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        if (hasLoadedMedia()) processMakerPreview();
      });
    });

    // Magic Background Cutout toggle
    makerCutoutBtn.addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
        return;
      }
      makerRemoveBg = !makerRemoveBg;
      makerCutoutBtn.classList.toggle("is-active", makerRemoveBg);
      makerCutoutBtn.setAttribute("aria-pressed", String(makerRemoveBg));
      processMakerPreview();
    });

    // White die-cut outline toggle
    makerBorderBtn.addEventListener("click", () => {
      makerWhiteBorder = !makerWhiteBorder;
      makerBorderBtn.classList.toggle("is-active", makerWhiteBorder);
      makerBorderBtn.setAttribute("aria-pressed", String(makerWhiteBorder));
      if (hasLoadedMedia()) processMakerPreview();
    });

    // Motion FX (for static photos) / Animation Speed (for GIFs)
    makerMotionBtn.addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
        return;
      }
      if (isAnimatedSource()) {
        const speeds = [1.0, 1.5, 0.7];
        const nextIdx = (speeds.indexOf(makerAnimSpeed) + 1) % speeds.length;
        makerAnimSpeed = speeds[nextIdx];
      } else {
        const modes = ["none", "wiggle", "bounce", "pulse"];
        const nextIdx = (modes.indexOf(makerMotionFx) + 1) % modes.length;
        makerMotionFx = modes[nextIdx];
      }
      syncMotionButtonUi();
      processMakerPreview();
    });

    // Rotate 90 deg
    makerModalEl.querySelector("#btn-maker-rotate").addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
        return;
      }
      makerRotate = (makerRotate + 90) % 360;
      processMakerPreview();
    });

    // Flip horizontal
    makerFlipHBtn.addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
        return;
      }
      makerFlipX = !makerFlipX;
      makerFlipHBtn.classList.toggle("is-active", makerFlipX);
      makerFlipHBtn.setAttribute("aria-pressed", String(makerFlipX));
      processMakerPreview();
    });

    // Flip vertical (Flop)
    makerFlipVBtn.addEventListener("click", () => {
      if (!hasLoadedMedia()) {
        triggerPick();
        return;
      }
      makerFlipY = !makerFlipY;
      makerFlipVBtn.classList.toggle("is-active", makerFlipY);
      makerFlipVBtn.setAttribute("aria-pressed", String(makerFlipY));
      processMakerPreview();
    });

    // Toggleable Text caption bar (keeps Studio clean until user wants text on sticker)
    makerTextBtn.addEventListener("click", () => {
      makerTextOpen = !makerTextOpen;
      makerCaptionRow.classList.toggle("hidden", !makerTextOpen);
      const isActive = makerTextOpen || Boolean(makerCaption.trim());
      makerTextBtn.classList.toggle("is-active", isActive);
      makerTextBtn.setAttribute("aria-pressed", String(makerTextOpen));
      if (makerTextOpen) {
        try { makerCaptionInput.focus(); } catch {}
      }
    });

    // Caption input
    makerCaptionInput.addEventListener("input", () => {
      makerCaption = makerCaptionInput.value || "";
      makerTextBtn.classList.toggle("is-active", makerTextOpen || Boolean(makerCaption.trim()));
      if (!hasLoadedMedia()) return;
      scheduleMakerPreview(isAnimatedSource() ? 240 : 120);
    });

    // Caption style toggle (Outline vs Pill)
    makerCaptionStyleBtn.addEventListener("click", () => {
      makerCaptionStyle = makerCaptionStyle === "outline" ? "pill" : "outline";
      makerCaptionStyleBtn.textContent = makerCaptionStyle === "outline" ? "Outline" : "Pill";
      if (hasLoadedMedia() && makerCaption.trim()) processMakerPreview();
    });

    async function handlePickedFile(file) {
      if (!file) return;
      const lowerName = String(file.name || "").toLowerCase();
      const isSupported =
        file.type.startsWith("image/") ||
        file.type.startsWith("video/") ||
        /\.(gif|webp|png|jpe?g|mp4|webm)$/i.test(lowerName);
      if (!isSupported) {
        showToast("Please select a photo, GIF, WebP or short Telegram clip.");
        return;
      }

      makerFile = file;
      makerImg = null;
      makerAnimFrames = null;
      makerRawAnimBytes = null;
      makerRawAnimMime = "";
      makerRotate = 0;
      makerFlipX = false;
      makerFlipY = false;
      makerZoom = 1.0;
      makerPanX = 0;
      makerPanY = 0;
      makerCommittedZoom = 1.0;
      makerCommittedPanX = 0;
      makerCommittedPanY = 0;
      makerRemoveBg = false;
      makerMotionFx = "none";
      makerAnimSpeed = 1.0;

      if (makerFlipHBtn) {
        makerFlipHBtn.classList.remove("is-active");
        makerFlipHBtn.setAttribute("aria-pressed", "false");
      }
      if (makerFlipVBtn) {
        makerFlipVBtn.classList.remove("is-active");
        makerFlipVBtn.setAttribute("aria-pressed", "false");
      }
      makerCutoutBtn.classList.remove("is-active");
      makerCutoutBtn.setAttribute("aria-pressed", "false");
      makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>Preparing sticker at original quality...</span>`;
      makerSaveBtn.disabled = true;
      makerSaveSendBtn.disabled = true;

      try {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const kind = detectStickerMediaKind(bytes, file.type, file.name);

        if (kind === "gif") {
          const decoded = decodeGifFrames(bytes);
          if (decoded && decoded.frames && decoded.frames.length > 1) {
            makerAnimFrames = decoded.frames;
            makerRawAnimBytes = bytes;
            makerRawAnimMime = "image/gif";
          } else {
            makerImg = await loadImageFromBlobOrUrl(file);
          }
        } else if (kind === "animated-webp") {
          const decoded = await decodeAnimatedWebpFrames(bytes);
          if (decoded && decoded.frames && decoded.frames.length > 1) {
            makerAnimFrames = decoded.frames;
            makerRawAnimBytes = bytes;
            makerRawAnimMime = "image/webp";
          } else if (bytes.length <= MAX_ANIMATED_PASSTHROUGH_BYTES) {
            // Browser lacks ImageDecoder, but animated WebP is compact -> preserve original animation!
            makerImg = await loadImageFromBlobOrUrl(file);
            makerRawAnimBytes = bytes;
            makerRawAnimMime = "image/webp";
          } else {
            makerImg = await loadImageFromBlobOrUrl(file);
          }
        } else if (kind === "video") {
          const decoded = await decodeVideoFileToFrames(file, 20, 3.0);
          if (decoded && decoded.frames && decoded.frames.length > 1) {
            makerAnimFrames = decoded.frames;
          } else if (decoded && decoded.frames && decoded.frames.length === 1) {
            makerImg = decoded.frames[0].canvas;
          } else {
            throw new Error("Empty video clip");
          }
        } else {
          makerImg = await loadImageFromBlobOrUrl(file);
        }

        syncZoomUi();
        syncMotionButtonUi();
        processMakerPreview();
      } catch (err) {
        console.error("Sticker decode error:", err);
        makerMetaLine.textContent = "Could not load image or GIF.";
        showToast("Could not decode file.");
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
          const creator = getCurrentUserCreatorTag();
          record = {
            id: hash,
            hash,
            dataUrl: makerEncoded.dataUrl,
            mime: makerEncoded.mime,
            byteSize: makerEncoded.byteSize,
            isAnimated: Boolean(makerEncoded.isAnimated),
            isFav: 0,
            createdAt: Date.now(),
            source: makerEncoded.isAnimated ? "animated" : "custom",
            ...creator
          };
          if (db && db.stickers) {
            await db.stickers.put(record);
            notifyStickersOrEmojisChanged();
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
    if (!hasLoadedMedia()) return;
    const isUnedited =
      makerShape === "fit" &&
      !makerWhiteBorder &&
      !makerRemoveBg &&
      makerRotate === 0 &&
      !makerFlipX &&
      !makerFlipY &&
      Math.abs(makerZoom - 1) < 0.01 &&
      Math.abs(makerPanX) < 0.005 &&
      Math.abs(makerPanY) < 0.005 &&
      !makerCaption.trim() &&
      makerAnimSpeed === 1.0 &&
      makerMotionFx === "none";

    const renderOptions = {
      shape: makerShape,
      whiteBorder: makerWhiteBorder,
      removeBg: makerRemoveBg,
      rotate: makerRotate,
      flipX: makerFlipX,
      flipY: makerFlipY,
      zoom: makerZoom,
      panX: makerPanX,
      panY: makerPanY,
      caption: makerCaption,
      captionStyle: makerCaptionStyle,
      animSpeed: makerAnimSpeed
    };

    let usedOriginalPassthrough = false;
    if (makerRawAnimBytes && isUnedited && makerRawAnimBytes.length <= MAX_ANIMATED_PASSTHROUGH_BYTES) {
      // Zero-loss original passthrough for unedited animated GIFs / animated WebPs up to 380KB!
      const refCanvas = makerAnimFrames && makerAnimFrames[0] ? makerAnimFrames[0].canvas : makerImg;
      usedOriginalPassthrough = true;
      makerEncoded = {
        dataUrl: uint8ArrayToDataUrl(makerRawAnimBytes, makerRawAnimMime || "image/gif"),
        mime: makerRawAnimMime || "image/gif",
        byteSize: makerRawAnimBytes.length,
        width: (refCanvas && (refCanvas.naturalWidth || refCanvas.width)) || 224,
        height: (refCanvas && (refCanvas.naturalHeight || refCanvas.height)) || 224,
        frameCount: makerAnimFrames ? makerAnimFrames.length : 0,
        isAnimated: true
      };
    } else if (isAnimatedSource()) {
      makerEncoded = encodeAnimatedStickerFromFrames(makerAnimFrames, renderOptions);
    } else if (makerImg && makerMotionFx !== "none") {
      makerEncoded = encodeMotionStickerFromImage(makerImg, makerMotionFx, renderOptions);
    } else if (makerImg) {
      makerEncoded = encodeStickerFromImage(makerImg, renderOptions);
    }

    if (!makerEncoded || !makerEncoded.dataUrl) return;

    makerCommittedZoom = makerZoom;
    makerCommittedPanX = makerPanX;
    makerCommittedPanY = makerPanY;

    makerPreviewStage.innerHTML = "";
    makerPreviewStage.classList.add("has-image");
    const imgEl = document.createElement("img");
    imgEl.src = makerEncoded.dataUrl;
    imgEl.alt = "Sticker preview";
    imgEl.draggable = false;
    makerPreviewStage.appendChild(imgEl);

    const kb = (makerEncoded.byteSize / 1024).toFixed(1);
    const fmt = makerEncoded.mime === "image/gif"
      ? "Animated GIF"
      : (makerEncoded.mime === "image/webp" ? (makerEncoded.isAnimated ? "Anim WebP" : "WebP") : "PNG");
    const qualityTag = usedOriginalPassthrough
      ? "Original Quality"
      : (makerEncoded.isAnimated ? "HD Delta" : "HD Crisp");
    makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>${makerEncoded.width}×${makerEncoded.height} ${fmt} · ${kb} KB · ${qualityTag}</span>`;
    makerSaveBtn.disabled = false;
    makerSaveSendBtn.disabled = false;
    syncZoomUi();
  }

  function openStickerMakerModal() {
    ensureMakerModalDom();
    makerFile = null;
    makerImg = null;
    makerAnimFrames = null;
    makerRawAnimBytes = null;
    makerRawAnimMime = "";
    makerEncoded = null;
    makerShape = "fit";
    makerWhiteBorder = false;
    makerRemoveBg = false;
    makerRotate = 0;
    makerFlipX = false;
    makerFlipY = false;
    makerZoom = 1.0;
    makerPanX = 0;
    makerPanY = 0;
    makerCommittedZoom = 1.0;
    makerCommittedPanX = 0;
    makerCommittedPanY = 0;
    makerMotionFx = "none";
    makerAnimSpeed = 1.0;
    makerCaption = "";
    makerCaptionStyle = "outline";
    makerTextOpen = false;
    makerKeyboardActive = false;

    makerModalEl.querySelectorAll(".nb-sticker-shape-btn").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-shape") === "fit");
    });
    makerBorderBtn.classList.remove("is-active");
    makerBorderBtn.setAttribute("aria-pressed", "false");
    makerCutoutBtn.classList.remove("is-active");
    makerCutoutBtn.setAttribute("aria-pressed", "false");
    if (makerFlipHBtn) {
      makerFlipHBtn.classList.remove("is-active");
      makerFlipHBtn.setAttribute("aria-pressed", "false");
    }
    if (makerFlipVBtn) {
      makerFlipVBtn.classList.remove("is-active");
      makerFlipVBtn.setAttribute("aria-pressed", "false");
    }
    if (makerTextBtn) {
      makerTextBtn.classList.remove("is-active");
      makerTextBtn.setAttribute("aria-pressed", "false");
    }
    if (makerCaptionRow) makerCaptionRow.classList.add("hidden");
    makerKeyboardBox.classList.add("hidden");
    makerKeyboardInput.innerHTML = "";
    makerKeyboardBtn.classList.remove("is-active");
    makerKeyboardBtn.setAttribute("aria-pressed", "false");
    makerCaptionInput.value = "";
    makerCaptionStyleBtn.textContent = "Outline";
    syncZoomUi();
    syncMotionButtonUi();

    makerPreviewStage.classList.remove("has-image", "is-dragover");
    makerPreviewStage.innerHTML = `
      <div class="nb-sticker-preview-placeholder">
        <div class="nb-sticker-upload-circle">${SVG_ICONS.upload}</div>
        <span style="font-weight:600;color:var(--text-primary);">Import Photo, GIF or Keyboard Sticker</span>
        <span style="font-size:11px;opacity:0.8;">Original GIF quality preserved · Lossless delta compression</span>
      </div>
    `;
    makerMetaLine.innerHTML = `${SVG_ICONS.sparkles}<span>Original GIF Quality · Smart Lossless Delta Compression</span>`;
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
    popoverModalEl.className = "nb-sticker-modal-backdrop nb-sticker-glass-backdrop hidden";
    popoverModalEl.setAttribute("role", "dialog");
    popoverModalEl.setAttribute("aria-modal", "true");
    popoverModalEl.setAttribute("aria-label", "Sticker options");
    popoverModalEl.innerHTML = `
      <div class="nb-sticker-modal-card nb-sticker-glass-card">
        <div class="nb-sticker-popover-preview" id="nb-sticker-popover-preview"></div>
        <div class="nb-sticker-creator-credit hidden" id="nb-sticker-creator-credit"></div>
        <div class="nb-sticker-popover-stack nb-sticker-compact-stack">
          <button type="button" class="nb-sticker-glass-btn is-primary" id="btn-stk-pop-send">
            ${SVG_ICONS.send}
            <span>Send Sticker</span>
          </button>
          <button type="button" class="nb-sticker-glass-btn is-accent" id="btn-stk-pop-emoji">
            ${SVG_ICONS.emoji}
            <span>Use as Emoji</span>
            <span class="nb-pro-badge nb-pro-badge-xs">PRO</span>
          </button>
          <button type="button" class="nb-sticker-glass-btn" id="btn-stk-pop-fav">
            ${SVG_ICONS.plus}
            <span>Add</span>
          </button>
          <button type="button" class="nb-sticker-glass-btn is-danger" id="btn-stk-pop-delete">
            ${SVG_ICONS.trash}
            <span>Delete</span>
          </button>
          <button type="button" class="nb-sticker-glass-btn is-muted" id="btn-stk-pop-cancel">
            <span>Cancel</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(popoverModalEl);

    popoverPreviewEl = popoverModalEl.querySelector("#nb-sticker-popover-preview");
    popoverSendBtn = popoverModalEl.querySelector("#btn-stk-pop-send");
    popoverEmojiBtn = popoverModalEl.querySelector("#btn-stk-pop-emoji");
    popoverFavBtn = popoverModalEl.querySelector("#btn-stk-pop-fav");
    popoverDeleteBtn = popoverModalEl.querySelector("#btn-stk-pop-delete");

    const closePop = () => {
      popoverModalEl.classList.add("hidden");
      popoverSticker = null;
      if (popoverPreviewEl) popoverPreviewEl.innerHTML = "";
    };

    popoverModalEl.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
    popoverModalEl.addEventListener("click", (e) => {
      if (e.target === popoverModalEl) closePop();
    });
    popoverModalEl.querySelector("#btn-stk-pop-cancel").addEventListener("click", closePop);

    popoverSendBtn.addEventListener("click", async () => {
      const stk = popoverSticker;
      closePop();
      if (stk) await sendStickerMessage(stk);
    });

    if (popoverEmojiBtn) {
      popoverEmojiBtn.addEventListener("click", async () => {
        const stk = popoverSticker;
        closePop();
        if (stk) await toggleStickerAsCustomEmoji(stk);
      });
    }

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

  function formatStickerCreatorText(sticker) {
    if (!sticker) return "";
    const uname = String(sticker.creatorUsername || "").replace(/^@/, "").trim();
    const disp = String(sticker.creatorDisplayName || "").trim();
    const uid = String(sticker.creatorUid || "").trim();
    if (disp && uname && !disp.toLowerCase().includes(uname.toLowerCase())) {
      return `${disp} (@${uname})`;
    }
    if (uname) return `@${uname}`;
    if (disp) return disp;
    if (uid) return `ID: ${uid.slice(0, 10)}`;
    return "";
  }

  async function openStickerPopover(sticker, context = "drawer") {
    ensurePopoverModalDom();
    popoverSticker = sticker;
    popoverContext = context;
    popoverPreviewEl.innerHTML = "";
    const img = document.createElement("img");
    img.src = getStickerDisplayUrl(sticker.dataUrl || "", sticker.id || "");
    img.alt = "Sticker";
    img.draggable = false;
    popoverPreviewEl.appendChild(img);

    // Show permanent original creator credit if present
    const creditEl = popoverModalEl.querySelector("#nb-sticker-creator-credit");
    if (creditEl) {
      let creatorText = formatStickerCreatorText(sticker);
      if (!creatorText && db && db.stickers && sticker.id) {
        try {
          const localRec = await db.stickers.get(sticker.id);
          if (localRec) creatorText = formatStickerCreatorText(localRec);
        } catch {}
      }
      if (creatorText) {
        creditEl.innerHTML = `<span class="nb-creator-dot" aria-hidden="true">✦</span><span>Created by <strong>${escapeEmojiAttr(creatorText)}</strong></span>`;
        creditEl.classList.remove("hidden");
      } else {
        creditEl.textContent = "";
        creditEl.classList.add("hidden");
      }
    }

    const ceId = normalizeCustomEmojiId(sticker.id || "");
    const existingCe = ceId ? getCustomEmojiEntry(ceId) : null;
    const isAlreadyEmoji = Boolean(existingCe && existingCe.owned !== false);
    if (popoverEmojiBtn) {
      popoverEmojiBtn.classList.toggle("hidden", !ceId);
      popoverEmojiBtn.innerHTML = isAlreadyEmoji
        ? `${SVG_ICONS.emoji}<span>Remove Emoji</span><span class="nb-pro-badge nb-pro-badge-xs">PRO</span>`
        : `${SVG_ICONS.emoji}<span>Use as Emoji</span><span class="nb-pro-badge nb-pro-badge-xs">PRO</span>`;
    }

    if (context === "chat") {
      const exists = db && db.stickers && sticker.id ? await db.stickers.get(sticker.id) : null;
      popoverSendBtn.classList.add("hidden");
      popoverDeleteBtn.classList.add("hidden");
      popoverFavBtn.disabled = Boolean(exists);
      popoverFavBtn.innerHTML = exists
        ? `${SVG_ICONS.check}<span>Added</span>`
        : `${SVG_ICONS.plus}<span>Add</span>`;
    } else {
      popoverSendBtn.classList.remove("hidden");
      popoverDeleteBtn.classList.remove("hidden");
      popoverFavBtn.disabled = false;
      popoverFavBtn.innerHTML = sticker.isFav
        ? `${SVG_ICONS.starFilled}<span>Remove Favorite</span>`
        : `${SVG_ICONS.starOutline}<span>Add Favorite</span>`;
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
    notifyStickersOrEmojisChanged();
    showToast(nextFav ? "Added to Favorites" : "Removed from Favorites");
  }

  async function saveChatStickerToFavorites(stickerObj) {
    if (!db || !db.stickers || !stickerObj || !stickerObj.dataUrl) return;
    const hash = stickerObj.id || (await computeSha256Hex(stickerObj.dataUrl));
    const existing = await db.stickers.get(hash);
    if (existing) {
      showToast("Sticker already in your collection");
      return;
    }
    // Preserve original creator credit forever when saving someone else's sticker!
    await db.stickers.put({
      id: hash,
      hash,
      dataUrl: stickerObj.dataUrl,
      mime: stickerObj.mime || "image/webp",
      byteSize: dataUrlByteSize(stickerObj.dataUrl),
      isFav: 0,
      createdAt: Date.now(),
      source: "saved",
      creatorUsername: stickerObj.creatorUsername || "",
      creatorUid: stickerObj.creatorUid || "",
      creatorDisplayName: stickerObj.creatorDisplayName || ""
    });
    await loadAllStickersFromDb();
    syncTabButtons();
    if (drawerOpen) renderDrawerGrid();
    notifyStickersOrEmojisChanged();
    showToast("Sticker added!");
  }

  async function deleteStickerById(stickerId) {
    if (!db || !db.stickers || !stickerId) return;
    await db.stickers.delete(stickerId);
    revokeStickerDisplayUrl(stickerId);
    selectedDeleteIds.delete(stickerId);
    recentStickerIds = recentStickerIds.filter((id) => id !== stickerId);
    try { localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(recentStickerIds)); } catch {}
    let packsChanged = false;
    for (const p of cachedStickerPacks) {
      if (p && Array.isArray(p.stickerIds) && p.stickerIds.includes(stickerId)) {
        p.stickerIds = p.stickerIds.filter((id) => id !== stickerId);
        packsChanged = true;
      }
    }
    if (packsChanged) await saveStickerPacksToDb();
    await loadAllStickersFromDb(true);
    if (cachedStickers.length === 0 && manageMode) {
      manageMode = false;
    }
    syncTabButtons();
    syncManageUi();
    if (drawerOpen) renderDrawerGrid(true);
    notifyStickersOrEmojisChanged();
    showToast("Sticker deleted.");
  }

  async function deleteStickersBatch(ids) {
    if (!db || !db.stickers || !Array.isArray(ids) || !ids.length) return;
    await Promise.all(ids.map((id) => {
      revokeStickerDisplayUrl(id);
      return db.stickers.delete(id).catch(() => {});
    }));
    const idSet = new Set(ids);
    recentStickerIds = recentStickerIds.filter((id) => !idSet.has(id));
    try { localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(recentStickerIds)); } catch {}
    let packsChanged = false;
    for (const p of cachedStickerPacks) {
      if (p && Array.isArray(p.stickerIds)) {
        const nextIds = p.stickerIds.filter((id) => !idSet.has(id));
        if (nextIds.length !== p.stickerIds.length) {
          p.stickerIds = nextIds;
          packsChanged = true;
        }
      }
    }
    if (packsChanged) await saveStickerPacksToDb();
    selectedDeleteIds.clear();
    await loadAllStickersFromDb(true);
    if (cachedStickers.length === 0) {
      manageMode = false;
    }
    syncTabButtons();
    syncManageUi();
    if (drawerOpen) renderDrawerGrid(true);
    notifyStickersOrEmojisChanged();
    showToast(ids.length === 1 ? "1 sticker deleted." : `${ids.length} stickers deleted.`);
  }

  function getRecentStickersList() {
    if (!recentStickerIds.length || !cachedStickers.length) return [];
    const byId = new Map(cachedStickers.map((s) => [s.id, s]));
    const result = [];
    for (const id of recentStickerIds) {
      const s = byId.get(id);
      if (s) result.push(s);
    }
    return result;
  }

  function syncTabButtons() {
    if (!tabRecentBtn || !tabFavsBtn || !tabMineBtn || !stickerTabsWrapEl) return;

    // Remove previously injected dynamic pack tabs and rebuild cleanly
    stickerTabsWrapEl.querySelectorAll('[data-pack-tab="1"]').forEach((el) => el.remove());
    for (const pack of cachedStickerPacks) {
      if (!pack || !pack.id) continue;
      const tabKey = `pack:${pack.id}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nb-sticker-tab" + (activeTab === tabKey ? " is-active" : "");
      btn.setAttribute("data-tab", tabKey);
      btn.setAttribute("data-pack-tab", "1");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(activeTab === tabKey));
      const validCnt = Array.isArray(pack.stickerIds) ? pack.stickerIds.length : 0;
      btn.innerHTML = `${SVG_ICONS.pack}<span>${escapeEmojiAttr(pack.name || "Pack")}</span><span class="nb-sticker-tab-count">${validCnt > 0 ? validCnt : ""}</span>`;
      stickerTabsWrapEl.appendChild(btn);
    }

    const isRecentTab = activeTab === "recent";
    const isMineTab = activeTab === "mine";
    const isFavTab = activeTab === "favs";

    tabRecentBtn.classList.toggle("is-active", isRecentTab);
    tabRecentBtn.setAttribute("aria-selected", String(isRecentTab));
    tabMineBtn.classList.toggle("is-active", isMineTab);
    tabMineBtn.setAttribute("aria-selected", String(isMineTab));
    tabFavsBtn.classList.toggle("is-active", isFavTab);
    tabFavsBtn.setAttribute("aria-selected", String(isFavTab));

    const recentCount = getRecentStickersList().length;
    const favCount = cachedStickers.filter((s) => s && s.isFav).length;
    const allCount = cachedStickers.length;
    const recentCountEl = drawerEl && drawerEl.querySelector("#nb-stk-count-recent");
    const mineCountEl = drawerEl && drawerEl.querySelector("#nb-stk-count-mine");
    const favCountEl = drawerEl && drawerEl.querySelector("#nb-stk-count-favs");
    if (recentCountEl) recentCountEl.textContent = recentCount > 0 ? String(recentCount) : "";
    if (mineCountEl) mineCountEl.textContent = allCount > 0 ? String(allCount) : "";
    if (favCountEl) favCountEl.textContent = favCount > 0 ? String(favCount) : "";
  }

  function renderDrawerGrid(force = false) {
    if (!gridEl) return;
    const gridKey = `${stickersVersion}:${activeTab}:${manageMode ? 1 : 0}:${selectedDeleteIds.size}:${cachedStickerPacks.length}`;
    if (!force && gridKey === lastRenderedGridKey && gridEl.childElementCount > 0) {
      return;
    }
    lastRenderedGridKey = gridKey;

    let activePackObj = null;
    let items = [];
    if (activeTab.startsWith("pack:")) {
      const pId = activeTab.slice(5);
      activePackObj = cachedStickerPacks.find((p) => p && p.id === pId) || null;
      if (activePackObj && Array.isArray(activePackObj.stickerIds)) {
        const byId = new Map(cachedStickers.map((s) => [s.id, s]));
        items = activePackObj.stickerIds.map((id) => byId.get(id)).filter(Boolean);
      }
    } else if (activeTab === "recent") {
      items = getRecentStickersList();
    } else if (activeTab === "favs") {
      items = cachedStickers.filter((s) => s && s.isFav);
    } else {
      items = cachedStickers;
    }

    if (stickerPackBannerEl) {
      if (activePackObj) {
        stickerPackBannerEl.classList.remove("hidden");
        if (stickerPackTitleEl) stickerPackTitleEl.textContent = `${activePackObj.name} (${items.length})`;
        if (stickerPackAuthorEl) stickerPackAuthorEl.textContent = `by ${formatPackCreatorLabel(activePackObj)}`;
      } else {
        stickerPackBannerEl.classList.add("hidden");
      }
    }

    gridEl.innerHTML = "";
    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "nb-sticker-empty";
      empty.style.gridColumn = "1 / -1";
      empty.innerHTML = activePackObj
        ? `
          <div class="nb-sticker-empty-icon">${SVG_ICONS.pack}</div>
          <div class="nb-sticker-empty-title">Pack is empty</div>
          <div class="nb-sticker-empty-sub">Stickers in this pack were removed.</div>
        `
        : (activeTab === "recent"
          ? `
            <div class="nb-sticker-empty-icon">${SVG_ICONS.clock}</div>
            <div class="nb-sticker-empty-title">No recent stickers yet</div>
            <div class="nb-sticker-empty-sub">Stickers you send will show up here for quick access.</div>
          `
          : (activeTab === "favs"
            ? `
              <div class="nb-sticker-empty-icon">${SVG_ICONS.starOutline}</div>
              <div class="nb-sticker-empty-title">No favorite stickers yet</div>
              <div class="nb-sticker-empty-sub">Tap the star icon on any sticker in <strong>My Stickers</strong> to favorite it.</div>
            `
            : `
              <div class="nb-sticker-empty-icon">${SVG_ICONS.sticker}</div>
              <div class="nb-sticker-empty-title">No stickers yet</div>
              <div class="nb-sticker-empty-sub">Tap the floating <strong>+</strong> button to make static or animated stickers.</div>
            `));
      gridEl.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();

    for (const stk of items) {
      const isSelected = selectedDeleteIds.has(stk.id);
      const isAnim = isStickerAnimated(stk.dataUrl, stk.mime, Boolean(stk.isAnimated), stk.id);
      const tile = document.createElement("div");
      tile.className = "nb-sticker-tile"
        + (manageMode ? " is-manage-mode" : "")
        + (isSelected ? " is-selected" : "");
      tile.title = manageMode
        ? "Tap to select · Tap trash to delete"
        : "Tap to send · Long press to preview";

      const img = document.createElement("img");
      img.alt = isAnim ? "Animated Sticker" : "Sticker";
      img.loading = "lazy";
      img.decoding = "async";
      img.draggable = false;
      if (isAnim) {
        const cachedStatic = stickerStaticThumbCache.get(stk.id);
        if (cachedStatic) {
          img.src = cachedStatic;
        } else {
          img.src = TRANSPARENT_PIXEL_SRC;
          loadStaticStickerThumb(stk.dataUrl, stk.id).then((staticUrl) => {
            if (staticUrl && img.isConnected) img.src = staticUrl;
          });
        }
      } else {
        img.src = getStickerDisplayUrl(stk.dataUrl, stk.id);
      }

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
        // Long-press for Favorite/Emoji/Delete popover, tap to send
        let lpTimer = null;
        let lpTriggered = false;
        const clearLp = () => {
          if (lpTimer) {
            clearTimeout(lpTimer);
            lpTimer = null;
          }
        };

        tile.addEventListener("pointerdown", () => {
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
        tile.addEventListener("click", () => {
          if (lpTriggered) return;
          sendStickerMessage(stk);
        });

        tile.append(img);
      }

      frag.appendChild(tile);
    }
    gridEl.appendChild(frag);
  }

  const stickerBtnDefaultIconHtml = btnOpenStickers ? btnOpenStickers.innerHTML : SVG_ICONS.sticker;
  let switchingToKeyboard = false;
  let handoffFallbackTimer = null;

  function clearHandoffTimer() {
    if (handoffFallbackTimer) {
      clearTimeout(handoffFallbackTimer);
      handoffFallbackTimer = null;
    }
  }

  function setStickerToggleButtonMode(showingStickers) {
    if (!btnOpenStickers) return;
    btnOpenStickers.classList.toggle("is-active", showingStickers);
    if (showingStickers) {
      if (btnOpenStickers.dataset.mode !== "keyboard") {
        btnOpenStickers.innerHTML = SVG_ICONS.keyboard;
        btnOpenStickers.dataset.mode = "keyboard";
        btnOpenStickers.title = "Keyboard";
        btnOpenStickers.setAttribute("aria-label", "Show keyboard");
      }
    } else {
      if (btnOpenStickers.dataset.mode !== "stickers") {
        btnOpenStickers.innerHTML = stickerBtnDefaultIconHtml;
        btnOpenStickers.dataset.mode = "stickers";
        btnOpenStickers.title = "Stickers";
        btnOpenStickers.setAttribute("aria-label", "Stickers");
      }
    }
  }

  function getViewportMetrics() {
    const vp = window.__nbViewportState;
    if (vp && typeof vp.kbHeight === "number") return vp;
    const vv = window.visualViewport;
    const fullH = window.innerHeight || 800;
    const vvh = vv ? Math.round(vv.height) : fullH;
    const rawKbH = vv ? Math.max(0, Math.round(fullH - vvh)) : 0;
    return {
      vvh,
      baseHeight: fullH,
      kbOpen: rawKbH > 110,
      kbCurrentH: rawKbH > 12 ? rawKbH : 0,
      kbHeight: 296
    };
  }

  function setDrawerHeightPx(px) {
    if (!drawerEl) return;
    const clamped = Math.max(0, Math.round(px));
    drawerEl.style.setProperty("--sticker-drawer-h", `${clamped}px`);
  }

  function syncDrawerWithViewport(vp) {
    if (!drawerEl || !drawerOpen) return;
    const kbHeight = Math.max(220, vp.kbHeight || 296);
    const kbCurrentH = Math.max(0, vp.kbCurrentH || 0);
    const remaining = Math.max(0, kbHeight - kbCurrentH);

    if (switchingToKeyboard) {
      if (vp.kbOpen && remaining <= 28) {
        closeStickerDrawer();
        return;
      }
      setDrawerHeightPx(remaining);
      return;
    }

    // Opening or open: occupy exact space left behind as keyboard retracts (zero jump, zero black gap)
    if (kbCurrentH === 0) {
      setDrawerHeightPx(kbHeight);
      clearHandoffTimer();
    } else {
      setDrawerHeightPx(remaining);
    }
  }

  window.__nbOnViewportSync = syncDrawerWithViewport;

  async function openStickerDrawer(initialMode) {
    if (!window.canCurrentUserSendStickers()) {
      showToast("Limited User — Sticker sending is disabled. You can still view received stickers.");
      return;
    }
    ensureDrawerDom();
    clearHandoffTimer();
    switchingToKeyboard = false;
    captureComposerSelection();

    if (recentOrderDirty) {
      stickersVersion += 1;
      recentOrderDirty = false;
    }
    activeTab = "recent"; // Always open on Recent tab in Stickers mode
    drawerOpen = true;
    document.documentElement.classList.add("sticker-drawer-open");
    drawerEl.classList.remove("is-closed", "hidden");
    setStickerToggleButtonMode(true);

    const vp = getViewportMetrics();
    const kbHeight = Math.max(220, vp.kbHeight || 296);
    const kbClosing = vp.kbOpen || vp.kbCurrentH > 20 || document.activeElement === els.composerInput;

    if (kbClosing) {
      // Lock drawer height to (kbHeight - kbCurrentH) so composer stays pixel-locked as keyboard closes
      setDrawerHeightPx(Math.max(0, kbHeight - (vp.kbCurrentH || 0)));
      if (els.composerInput && document.activeElement === els.composerInput) {
        els.composerInput.blur();
      }
      handoffFallbackTimer = setTimeout(() => {
        handoffFallbackTimer = null;
        if (drawerOpen && !switchingToKeyboard) {
          const latest = getViewportMetrics();
          if (!latest.kbOpen) {
            setDrawerHeightPx(Math.max(220, latest.kbHeight || kbHeight));
          }
        }
      }, 420);
    } else {
      setDrawerHeightPx(kbHeight);
    }

    // Preserve last used mode (Emoji vs Stickers) unless an explicit initialMode is requested
    const targetMode = (initialMode === "emoji" || initialMode === "stickers") ? initialMode : drawerMode;
    setDrawerMode(targetMode);

    if (!stickersLoadedOnce) {
      await loadAllStickersFromDb(false);
      syncTabButtons();
      syncManageUi();
      if (drawerMode === "stickers") renderDrawerGrid(false);
    }
  }

  function switchDrawerToKeyboard(options = {}) {
    const alreadyFocused = Boolean(options.alreadyFocused);
    if (!drawerOpen) {
      if (!alreadyFocused && els.composerInput) {
        try { els.composerInput.focus({ preventScroll: true }); } catch { els.composerInput.focus(); }
      }
      return;
    }
    clearHandoffTimer();
    switchingToKeyboard = true;
    setStickerToggleButtonMode(false);

    if (!alreadyFocused && els.composerInput) {
      try { els.composerInput.focus({ preventScroll: true }); } catch { els.composerInput.focus(); }
    }

    // Keep drawer docked at (kbHeight - kbCurrentH) while soft keyboard rises -> ZERO black gap!
    const vp = getViewportMetrics();
    syncDrawerWithViewport(vp);

    // Safety fallback for desktop / hardware keyboards or slow IME animations
    handoffFallbackTimer = setTimeout(() => {
      handoffFallbackTimer = null;
      if (switchingToKeyboard) {
        closeStickerDrawer();
      }
    }, 520);
  }

  function closeStickerDrawer() {
    clearHandoffTimer();
    drawerOpen = false;
    switchingToKeyboard = false;
    manageMode = false;
    selectedDeleteIds.clear();
    document.documentElement.classList.remove("sticker-drawer-open");
    if (drawerEl) {
      setDrawerHeightPx(0);
      drawerEl.classList.add("is-closed");
    }
    setStickerToggleButtonMode(false);
  }

  function toggleStickerDrawer() {
    if (drawerOpen && !switchingToKeyboard) {
      switchDrawerToKeyboard({ alreadyFocused: false });
    } else {
      openStickerDrawer();
    }
  }

  // =========================================================================
  // SENDING STICKERS (1-on-1 RTDB E2EE/direct + Group Fanout)
  // =========================================================================
  async function sendStickerMessage(sticker) {
    if (!window.canCurrentUserSendStickers()) {
      showToast("Limited User — Sticker sending is disabled. You can still view received stickers.");
      return;
    }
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
    const previewLabel = "Sticker";
    const pushPreviewLabel = "Sent a sticker";

    // Track in Recent stickers tab immediately
    if (sticker.id || sticker.hash) {
      markStickerRecentlyUsed(sticker.id || sticker.hash);
    }

    // Preserve original creator credit forever; fall back to current user only if no original creator recorded yet
    const fallbackCreator = getCurrentUserCreatorTag();
    const stickerCreatorUsername = sticker.creatorUsername || (sticker.creatorUid ? "" : fallbackCreator.creatorUsername);
    const stickerCreatorUid = sticker.creatorUid || fallbackCreator.creatorUid;
    const stickerCreatorName = sticker.creatorDisplayName || (sticker.creatorUid ? "" : fallbackCreator.creatorDisplayName);

    const msgObj = {
      clientMsgId,
      chatUid: receiverUid,
      senderUid: state.user.uid,
      type: "sticker",
      mediaType: "sticker",
      stickerId,
      stickerData,
      stickerMime,
      stickerCreatorUsername,
      stickerCreatorUid,
      stickerCreatorName,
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
            stickerCreatorUsername,
            stickerCreatorUid,
            stickerCreatorName,
            timestamp
          };
          if (replyPayload) grpPayload.replyTo = replyPayload;
          const ok = await window.NiribiliGroups.fanoutGroupMessage(receiverUid, grpPayload);
          await persistPromise;
          if (ok) {
            try {
              if (typeof window.recordUserStickerUsage === "function") {
                window.recordUserStickerUsage({ bytes: new Blob([JSON.stringify(grpPayload)]).size, count: 1 });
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
          stickerCreatorUsername,
          stickerCreatorUid,
          stickerCreatorName,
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
            stickerMime,
            stickerCreatorUsername,
            stickerCreatorUid,
            stickerCreatorName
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

        const stickerPayloadBytes = new Blob([JSON.stringify(payload)]).size;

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
            try {
              if (typeof window.recordUserStickerUsage === "function") {
                window.recordUserStickerUsage({ bytes: stickerPayloadBytes, count: 1 });
              }
            } catch {}
            const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
            if (upgraded && state.activeChatUid === receiverUid) {
              patchMessageStatusInDom(clientMsgId, "sent");
            }
            if (typeof triggerBackgroundPush === "function") {
              const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
              Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, pushPreviewLabel, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
            }
            if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          }
        } else {
          const { rtdb, ref, push } = state.firebase;
          await push(ref(rtdb, `inbox/${receiverUid}`), payload);
          try {
            if (typeof window.recordUserStickerUsage === "function") {
              window.recordUserStickerUsage({ bytes: stickerPayloadBytes, count: 1 });
            }
          } catch {}
          if (typeof triggerBackgroundPush === "function") {
            const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
            Promise.resolve(triggerBackgroundPush(receiverUid, senderLabel, pushPreviewLabel, `chat-${state.user.uid}`, state.user.uid, { timestamp })).catch(() => {});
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
  // RENDERING STICKERS IN CHAT (Dynamic Size + Foreground-Only Animation)
  // =========================================================================
  const trackedChatAnimStickers = new Set();
  let chatStickerVisObserver = null;

  function scheduleStickerAnimStop(img, durationMs) {
    if (!img) return;
    if (img._nbAnimTimer) {
      clearTimeout(img._nbAnimTimer);
      img._nbAnimTimer = null;
    }
    img.dataset.animStopped = "0";
    applyChatStickerPlaybackState(img, !document.hidden && img.dataset.inView === "1");
    img._nbAnimTimer = setTimeout(() => {
      img._nbAnimTimer = null;
      if (!img.isConnected) return;
      img.dataset.animStopped = "1";
      applyChatStickerPlaybackState(img, false);
    }, Math.max(1000, durationMs));
  }

  function applyChatStickerPlaybackState(img, shouldPlay) {
    if (!img) return;
    const animSrc = img.dataset.animSrc || "";
    const staticSrc = img.dataset.staticSrc || "";
    if (!animSrc) return;
    const durMode = getStickerAnimDurationSetting();
    const stoppedByTimer = durMode !== "always" && img.dataset.animStopped === "1";
    const allowPlay = shouldPlay && !document.hidden && !stoppedByTimer;
    if (allowPlay) {
      if (img.src !== animSrc) img.src = animSrc;
    } else if (staticSrc && img.src !== staticSrc) {
      img.src = staticSrc;
    }
  }

  function ensureChatStickerVisObserver() {
    if (chatStickerVisObserver || typeof IntersectionObserver !== "function") return chatStickerVisObserver;
    chatStickerVisObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const img = entry.target;
        img.dataset.inView = entry.isIntersecting ? "1" : "0";
        if (entry.isIntersecting) {
          const durMode = getStickerAnimDurationSetting();
          if (durMode === "always") {
            applyChatStickerPlaybackState(img, true);
          } else if (durMode !== "0" && img.dataset.animStopped !== "1") {
            scheduleStickerAnimStop(img, Number(durMode) * 1000);
          } else {
            applyChatStickerPlaybackState(img, false);
          }
        } else {
          applyChatStickerPlaybackState(img, false);
        }
      }
    }, {
      root: els.messagesContainer || null,
      rootMargin: "80px 0px"
    });
    return chatStickerVisObserver;
  }

  document.addEventListener("visibilitychange", () => {
    const isVisible = !document.hidden;
    for (const img of Array.from(trackedChatAnimStickers)) {
      if (!img.isConnected) {
        trackedChatAnimStickers.delete(img);
        if (chatStickerVisObserver) chatStickerVisObserver.unobserve(img);
        continue;
      }
      applyChatStickerPlaybackState(img, isVisible && img.dataset.inView === "1");
    }
  });

  function renderStickerMessageContent(container, msg) {
    if (!container || !msg) return;
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "nb-sticker-msg-wrap";

    const dataUrl = msg.stickerData || "";
    const cacheKey = msg.stickerId || "";
    const animUrl = getStickerDisplayUrl(dataUrl, cacheKey);
    const isAnim = isStickerAnimated(dataUrl, msg.stickerMime || "", false, cacheKey);

    const img = document.createElement("img");
    img.className = "nb-sticker-msg-img";
    img.alt = "Sticker";
    img.loading = "lazy";
    img.decoding = "async";
    img.draggable = false;

    if (isAnim && dataUrl) {
      const durMode = getStickerAnimDurationSetting();
      const msgAgeMs = Date.now() - (Number(msg.timestamp) || 0);
      const isFresh = msgAgeMs < 15000;
      img.dataset.animSrc = animUrl;
      img.dataset.inView = document.hidden ? "0" : "1";
      const cachedStatic = stickerStaticThumbCache.get(cacheKey);
      if (cachedStatic) img.dataset.staticSrc = cachedStatic;

      if (durMode === "0" || (durMode !== "always" && !isFresh)) {
        img.dataset.animStopped = "1";
        img.src = cachedStatic || TRANSPARENT_PIXEL_SRC;
      } else {
        img.dataset.animStopped = "0";
        img.src = document.hidden ? (cachedStatic || TRANSPARENT_PIXEL_SRC) : animUrl;
        if (durMode !== "always") {
          scheduleStickerAnimStop(img, Number(durMode) * 1000);
        }
      }

      loadStaticStickerThumb(dataUrl, cacheKey).then((staticUrl) => {
        if (!staticUrl || !img.isConnected) return;
        img.dataset.staticSrc = staticUrl;
        if (document.hidden || img.dataset.inView !== "1" || img.dataset.animStopped === "1") {
          applyChatStickerPlaybackState(img, false);
        }
      });

      trackedChatAnimStickers.add(img);
      const obs = ensureChatStickerVisObserver();
      if (obs) obs.observe(img);
    } else {
      img.src = animUrl;
    }

    wrap.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });

    wrap.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!msg.stickerData) return;
      // If animated sticker is paused, replay briefly on tap while opening options
      if (isAnim && img.dataset.animStopped === "1") {
        const durMode = getStickerAnimDurationSetting();
        const replayMs = durMode === "always" ? 0 : (Number(durMode) > 0 ? Number(durMode) * 1000 : 4000);
        if (replayMs > 0) scheduleStickerAnimStop(img, replayMs);
      }
      openStickerPopover({
        id: msg.stickerId || "",
        dataUrl: msg.stickerData,
        mime: msg.stickerMime || "image/webp",
        creatorUsername: msg.stickerCreatorUsername || "",
        creatorUid: msg.stickerCreatorUid || "",
        creatorDisplayName: msg.stickerCreatorName || ""
      }, "chat");
    });

    wrap.appendChild(img);
    container.appendChild(wrap);
  }

  // Event wiring
  if (btnOpenStickers) {
    btnOpenStickers.addEventListener("pointerdown", (e) => {
      // Prevent button mousedown/pointerdown from prematurely blurring composer before click decides handoff
      if (document.activeElement === els.composerInput) {
        e.preventDefault();
      }
    });
    btnOpenStickers.addEventListener("click", (e) => {
      e.preventDefault();
      toggleStickerDrawer();
    });
  }
  if (els.composerInput) {
    // Intercept programmatic .value assignments on #composer-input so Fluent SVG mirror always stays in sync
    try {
      const valueDesc = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
      if (valueDesc && valueDesc.get && valueDesc.set) {
        Object.defineProperty(els.composerInput, "value", {
          configurable: true,
          get() {
            return valueDesc.get.call(this);
          },
          set(v) {
            valueDesc.set.call(this, v);
            syncComposerFluentMirror();
          }
        });
      }
    } catch {}

    const syncCursorIfFocused = () => {
      if (document.activeElement === els.composerInput) {
        captureComposerSelection();
      }
    };
    els.composerInput.addEventListener("focus", () => {
      if (drawerOpen && !switchingToKeyboard) {
        switchDrawerToKeyboard({ alreadyFocused: true });
      }
      captureComposerSelection();
    });
    els.composerInput.addEventListener("beforeinput", (e) => {
      if (e.inputType !== "deleteContentBackward") return;
      const input = els.composerInput;
      const val = input.value || "";
      const start = typeof input.selectionStart === "number" ? input.selectionStart : val.length;
      const end = typeof input.selectionEnd === "number" ? input.selectionEnd : start;
      if (start !== end || start <= 0) return;
      const tailChar = val.slice(start - 1, start);
      if (tailChar === SVG_EMOJI_MARKER || tailChar === CUSTOM_EMOJI_MARKER) {
        e.preventDefault();
        const before = stripLastGrapheme(val.slice(0, start));
        input.value = before + val.slice(end);
        const nextPos = before.length;
        savedComposerSelection = { start: nextPos, end: nextPos };
        try { input.setSelectionRange(nextPos, nextPos); } catch {}
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    els.composerInput.addEventListener("blur", captureComposerSelection);
    els.composerInput.addEventListener("keyup", syncCursorIfFocused);
    els.composerInput.addEventListener("mouseup", syncCursorIfFocused);
    els.composerInput.addEventListener("click", syncCursorIfFocused);
    els.composerInput.addEventListener("select", syncCursorIfFocused);
    els.composerInput.addEventListener("input", () => {
      syncCursorIfFocused();
      syncComposerFluentMirror();
    });
    els.composerInput.addEventListener("scroll", () => {
      if (composerFluentMirror && composerInputWrap && composerInputWrap.classList.contains("has-fluent-emoji")) {
        composerFluentMirror.scrollTop = els.composerInput.scrollTop;
      }
    }, { passive: true });
  }

  // Idle pre-warm of Sticker/Emoji drawer DOM so first tap opens with 0ms lag
  const warmDrawerOnIdle = () => {
    try {
      ensureDrawerDom();
      ensureEmojiPanelBuilt();
    } catch {}
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(warmDrawerOnIdle, { timeout: 2200 });
  } else {
    setTimeout(warmDrawerOnIdle, 1500);
  }

  // Handle shared Sticker Pack links (?stickerPack=<id>) on URL open and in-chat clicks
  (function setupSharedStickerPackLinks() {
    const checkUrlParam = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const spId = params.get("stickerPack");
        if (!spId) return;
        params.delete("stickerPack");
        const nextUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
        try { window.history.replaceState({}, "", nextUrl); } catch {}
        let attempts = 0;
        const tryOpen = () => {
          if (state.mode === "firebase" && state.firebase && state.firebase.rtdb) {
            openSharedStickerPackById(spId);
          } else if (attempts < 20) {
            attempts += 1;
            setTimeout(tryOpen, 400);
          }
        };
        setTimeout(tryOpen, 350);
      } catch {}
    };
    checkUrlParam();

    document.addEventListener("click", (e) => {
      const a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      try {
        const u = new URL(a.href, window.location.origin);
        const spId = u.searchParams.get("stickerPack");
        if (spId) {
          e.preventDefault();
          openSharedStickerPackById(spId);
        }
      } catch {}
    });
  })();

  // PWA Share Target consumer: auto-save GIF/Sticker shared from Gboard or Android Share Sheet
  (async function consumeSharedStickerPayload() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("shared_sticker") !== "1") return;
      params.delete("shared_sticker");
      const nextUrl = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      try { window.history.replaceState({}, "", nextUrl); } catch {}
      if (!("caches" in window)) return;
      const cache = await caches.open("niribili-shared-sticker-v1");
      const fileResp = await cache.match("/__shared_sticker_payload");
      if (fileResp) {
        await cache.delete("/__shared_sticker_payload");
        const blob = await fileResp.blob();
        const rawName = fileResp.headers.get("X-Shared-Name") || "shared-sticker.gif";
        const name = decodeURIComponent(rawName);
        if (blob && blob.size > 0) {
          const mime = blob.type || (/\.gif$/i.test(name) ? "image/gif" : "image/webp");
          const file = new File([blob], name, { type: mime });
          ensureMakerDom();
          if (makerFileInput) {
            const dt = new DataTransfer();
            dt.items.add(file);
            makerKeyboardInput.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, cancelable: true }));
          }
          return;
        }
      }
      const urlResp = await cache.match("/__shared_sticker_url");
      if (urlResp) {
        await cache.delete("/__shared_sticker_url");
        const sharedUrl = (await urlResp.text() || "").trim();
        if (sharedUrl) {
          ensureMakerDom();
          const dt = new DataTransfer();
          dt.setData("text/plain", sharedUrl);
          makerKeyboardInput.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, cancelable: true }));
        }
      }
    } catch {}
  })();

  // =========================================================================
  // SETTINGS INTEGRATION: Stickers Per Row, Animation Duration & Pack Studio
  // =========================================================================
  const settingsColsPills = document.getElementById("settings-sticker-cols-pills");
  const settingsColsLabel = document.getElementById("settings-sticker-cols-label");
  function syncSettingsStickerColsUI() {
    const cols = getStickerGridCols();
    if (settingsColsLabel) settingsColsLabel.textContent = `${cols} / row`;
    if (settingsColsPills) {
      settingsColsPills.querySelectorAll("[data-sticker-cols]").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.stickerCols) === cols);
      });
    }
  }
  if (settingsColsPills) {
    settingsColsPills.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sticker-cols]");
      if (!btn) return;
      const next = applyStickerGridCols(Number(btn.dataset.stickerCols));
      syncSettingsStickerColsUI();
      showToast(`Sticker grid set to ${next} per row.`);
    });
  }
  syncSettingsStickerColsUI();

  const settingsAnimPills = document.getElementById("settings-sticker-anim-pills");
  const settingsAnimLabel = document.getElementById("settings-sticker-anim-label");
  const ANIM_LABELS = { always: "Always", "3": "3 sec", "5": "5 sec", "10": "10 sec", "15": "15 sec", "0": "Tap only" };
  function syncSettingsStickerAnimUI() {
    const cur = getStickerAnimDurationSetting();
    if (settingsAnimLabel) settingsAnimLabel.textContent = ANIM_LABELS[cur] || "Always";
    if (settingsAnimPills) {
      settingsAnimPills.querySelectorAll("[data-sticker-anim]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.stickerAnim === cur);
      });
    }
  }
  if (settingsAnimPills) {
    settingsAnimPills.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sticker-anim]");
      if (!btn) return;
      const next = setStickerAnimDurationSetting(btn.dataset.stickerAnim);
      syncSettingsStickerAnimUI();
      showToast(`Animated sticker playback: ${ANIM_LABELS[next] || next}`);
    });
  }
  syncSettingsStickerAnimUI();

  // Spacious Sticker Pack Studio in Settings
  const settingsPackTrigger = document.getElementById("btn-open-settings-sticker-packs");
  const settingsPackNameInput = document.getElementById("settings-pack-name-input");
  const settingsCreatePackBtn = document.getElementById("btn-settings-create-pack");
  const settingsPackHint = document.getElementById("settings-pack-pick-hint");
  const settingsPackPickerGrid = document.getElementById("settings-pack-picker-grid");
  const settingsPackListEl = document.getElementById("settings-pack-list");
  const settingsPackSubEl = document.getElementById("settings-sticker-packs-sub");
  const settingsPackSelectedIds = new Set();

  function syncSettingsPackCreateBtn() {
    const cnt = settingsPackSelectedIds.size;
    if (settingsPackHint) {
      settingsPackHint.textContent = `Tap stickers below to include in your new pack (${cnt} selected):`;
    }
    if (settingsCreatePackBtn) {
      const hasName = Boolean(settingsPackNameInput && settingsPackNameInput.value.trim());
      settingsCreatePackBtn.disabled = !(hasName && cnt > 0);
    }
  }

  async function renderSettingsStickerPackStudio() {
    await loadAllStickersFromDb(false);
    if (settingsPackSubEl) {
      const n = cachedStickerPacks.length;
      settingsPackSubEl.textContent = n > 0
        ? `${n} custom pack${n === 1 ? "" : "s"} · Create, organize & share`
        : "Create, organize & share custom sticker packs";
    }
    if (settingsPackPickerGrid) {
      if (cachedStickers.length === 0) {
        settingsPackPickerGrid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:18px 8px; font-size:12.5px; color:var(--text-muted);">No stickers yet. Add stickers from any chat drawer first!</div>`;
      } else {
        settingsPackPickerGrid.innerHTML = "";
        const frag = document.createDocumentFragment();
        for (const stk of cachedStickers) {
          const tile = document.createElement("button");
          tile.type = "button";
          tile.className = "nb-settings-pack-pick-tile" + (settingsPackSelectedIds.has(stk.id) ? " is-selected" : "");
          tile.dataset.stkId = stk.id;
          const img = document.createElement("img");
          const isAnim = isStickerAnimated(stk.dataUrl, stk.mime, Boolean(stk.isAnimated), stk.id);
          img.src = (isAnim && stickerStaticThumbCache.get(stk.id)) || getStickerDisplayUrl(stk.dataUrl, stk.id);
          img.alt = "Sticker";
          img.loading = "lazy";
          tile.appendChild(img);
          tile.addEventListener("click", () => {
            if (settingsPackSelectedIds.has(stk.id)) {
              settingsPackSelectedIds.delete(stk.id);
              tile.classList.remove("is-selected");
            } else {
              settingsPackSelectedIds.add(stk.id);
              tile.classList.add("is-selected");
            }
            syncSettingsPackCreateBtn();
          });
          frag.appendChild(tile);
        }
        settingsPackPickerGrid.appendChild(frag);
      }
    }
    if (settingsPackListEl) {
      if (cachedStickerPacks.length === 0) {
        settingsPackListEl.innerHTML = `<div style="font-size:12px; color:var(--text-muted); padding:6px 2px;">No custom packs created yet.</div>`;
      } else {
        settingsPackListEl.innerHTML = "";
        for (const pack of cachedStickerPacks) {
          const row = document.createElement("div");
          row.className = "nb-settings-pack-item";
          const cnt = Array.isArray(pack.stickerIds) ? pack.stickerIds.length : 0;
          const authorLbl = formatPackCreatorLabel(pack);
          row.innerHTML = `
            <div class="nb-settings-pack-item-info">
              <div class="nb-settings-pack-item-name">${escapeEmojiAttr(pack.name || "Sticker Pack")}</div>
              <div class="nb-settings-pack-item-sub">${cnt} sticker${cnt === 1 ? "" : "s"}${authorLbl ? ` · by ${escapeEmojiAttr(authorLbl)}` : ""}</div>
            </div>
            <div class="nb-settings-pack-item-btns">
              <button type="button" class="btn btn-secondary btn-sm" data-pack-share="${escapeEmojiAttr(pack.id)}">Share</button>
              <button type="button" class="btn btn-danger btn-sm" data-pack-del="${escapeEmojiAttr(pack.id)}">Delete</button>
            </div>
          `;
          row.querySelector("[data-pack-share]").addEventListener("click", () => shareStickerPack(pack.id));
          row.querySelector("[data-pack-del]").addEventListener("click", async () => {
            await deleteStickerPack(pack.id);
            renderSettingsStickerPackStudio();
          });
          settingsPackListEl.appendChild(row);
        }
      }
    }
    syncSettingsPackCreateBtn();
  }

  if (settingsPackTrigger) {
    settingsPackTrigger.addEventListener("click", () => {
      setTimeout(() => { renderSettingsStickerPackStudio(); }, 30);
    });
  }
  if (settingsPackNameInput) {
    settingsPackNameInput.addEventListener("input", syncSettingsPackCreateBtn);
  }
  if (settingsCreatePackBtn) {
    settingsCreatePackBtn.addEventListener("click", async () => {
      const name = settingsPackNameInput ? settingsPackNameInput.value.trim() : "";
      const ids = Array.from(settingsPackSelectedIds);
      if (!name || ids.length === 0) return;
      const creator = getCurrentUserCreatorTag();
      const pack = {
        id: "pack_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
        name,
        stickerIds: ids,
        createdAt: Date.now(),
        ...creator
      };
      cachedStickerPacks.unshift(pack);
      await saveStickerPacksToDb();
      settingsPackSelectedIds.clear();
      if (settingsPackNameInput) settingsPackNameInput.value = "";
      syncTabButtons();
      if (drawerOpen) renderDrawerGrid(true);
      notifyStickersOrEmojisChanged();
      await renderSettingsStickerPackStudio();
      showToast(`Sticker pack "${name}" created!`);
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
    isFav: (id) => cachedFavIds.has(id),
    getGridCols: getStickerGridCols,
    setGridCols: applyStickerGridCols,
    getAnimDuration: getStickerAnimDurationSetting,
    setAnimDuration: setStickerAnimDurationSetting,
    refreshSettingsPackStudio: renderSettingsStickerPackStudio
  };

  // Preload sticker cache & pre-warm drawer DOM quietly so very first open is 0ms
  loadAllStickersFromDb(true).then(() => {
    const prewarm = () => {
      try {
        ensureDrawerDom();
        syncTabButtons();
        renderDrawerGrid(false);
      } catch {}
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(prewarm, { timeout: 1200 });
    } else {
      setTimeout(prewarm, 180);
    }
  }).catch(() => {});

  return {
    openStickerDrawer,
    closeStickerDrawer,
    renderStickerMessageContent,
    sendStickerMessage
  };
}
