// =========================================================================
// NIRIBILI CHAT — SHARED MODULAR SVG EMOJI PACKS (Iconify CDN)
// Single source of truth for Reaction Picker (Custom SVG), Sticker Drawer
// (Emoji tab), and Chat Message Inline Fluent SVG Replacement.
// =========================================================================

export const ICONIFY_CDN_BASE = "https://api.iconify.design";

export const SVG_EMOJI_PACKS = [
  {
    id: "fluent",
    prefix: "fluent-emoji",
    label: "Fluent",
    iconName: "face-with-tears-of-joy",
    cdnBase: `${ICONIFY_CDN_BASE}/fluent-emoji`,
    categories: [
      {
        id: "smile-laugh",
        label: "Smile & Laugh",
        iconName: "face-with-tears-of-joy",
        keywords: "smile laugh haha lol happy face",
        items: [
          { name: "grinning-face", char: "😀" },
          { name: "grinning-face-with-big-eyes", char: "😃" },
          { name: "grinning-face-with-smiling-eyes", char: "😄" },
          { name: "grinning-squinting-face", char: "😆" },
          { name: "grinning-face-with-sweat", char: "😅" },
          { name: "face-with-tears-of-joy", char: "😂" },
          { name: "rolling-on-the-floor-laughing", char: "🤣" },
          { name: "winking-face", char: "😉" },
          { name: "winking-face-with-tongue", char: "😜" },
          { name: "face-with-tongue", char: "😛" },
          { name: "face-savoring-food", char: "😋" },
          { name: "star-struck", char: "🤩" },
          { name: "partying-face", char: "🥳" },
          { name: "hugging-face", char: "🤗" },
          { name: "face-blowing-a-kiss", char: "😘" },
          { name: "kissing-face-with-closed-eyes", char: "😚" },
          { name: "cowboy-hat-face", char: "🤠" },
          { name: "upside-down-face", char: "🙃" },
          { name: "saluting-face", char: "🫡" }
        ]
      },
      {
        id: "moods-expressions",
        label: "Moods & Expressions",
        iconName: "thinking-face",
        keywords: "mood expression face",
        items: [
          { name: "thinking-face", char: "🤔" },
          { name: "face-with-raised-eyebrow", char: "🤨" },
          { name: "face-with-monocle", char: "🧐" },
          { name: "face-with-rolling-eyes", char: "🙄" },
          { name: "unamused-face", char: "😒" },
          { name: "expressionless-face", char: "😑" },
          { name: "neutral-face", char: "😐" },
          { name: "face-without-mouth", char: "😶" },
          { name: "face-with-diagonal-mouth", char: "🫤" },
          { name: "face-in-clouds", char: "😶‍🌫️" },
          { name: "face-exhaling", char: "😮‍💨" },
          { name: "face-with-peeking-eye", char: "🫣" },
          { name: "face-with-hand-over-mouth", char: "🤭" },
          { name: "face-with-open-eyes-and-hand-over-mouth", char: "🫢" },
          { name: "drooling-face", char: "🤤" },
          { name: "woozy-face", char: "🥴" },
          { name: "grimacing-face", char: "😬" },
          { name: "confused-face", char: "😕" },
          { name: "astonished-face", char: "😲" },
          { name: "face-with-open-mouth", char: "😮" },
          { name: "hushed-face", char: "😯" },
          { name: "hot-face", char: "🥵" },
          { name: "cold-face", char: "🥶" },
          { name: "exploding-head", char: "🤯" },
          { name: "clown-face", char: "🤡" },
          { name: "disguised-face", char: "🥸" },
          { name: "nerd-face", char: "🤓" }
        ]
      },
      {
        id: "sad-crying-sick",
        label: "Sad, Crying & Sick",
        iconName: "loudly-crying-face",
        keywords: "sad crying sick face",
        items: [
          { name: "pleading-face", char: "🥺" },
          { name: "face-holding-back-tears", char: "🥹" },
          { name: "crying-face", char: "😢" },
          { name: "loudly-crying-face", char: "😭" },
          { name: "sad-but-relieved-face", char: "😥" },
          { name: "disappointed-face", char: "😞" },
          { name: "pensive-face", char: "😔" },
          { name: "worried-face", char: "😟" },
          { name: "frowning-face", char: "☹️" },
          { name: "frowning-face-with-open-mouth", char: "😦" },
          { name: "anguished-face", char: "😧" },
          { name: "confounded-face", char: "😖" },
          { name: "tired-face", char: "😫" },
          { name: "weary-face", char: "😩" },
          { name: "anxious-face-with-sweat", char: "😰" },
          { name: "fearful-face", char: "😨" },
          { name: "face-screaming-in-fear", char: "😱" },
          { name: "shaking-face", char: "🫨" },
          { name: "knocked-out-face", char: "😵" },
          { name: "face-vomiting", char: "🤮" },
          { name: "face-with-head-bandage", char: "🤕" },
          { name: "face-with-medical-mask", char: "😷" },
          { name: "face-with-thermometer", char: "🤒" }
        ]
      },
      {
        id: "angry",
        label: "Angry",
        iconName: "angry-face",
        keywords: "angry mad rage face",
        items: [
          { name: "angry-face", char: "😠" },
          { name: "face-with-steam-from-nose", char: "😤" },
          { name: "angry-face-with-horns", char: "👿" },
          { name: "anger-symbol", char: "💢" }
        ]
      },
      {
        id: "love-hearts",
        label: "Love & Hearts",
        iconName: "red-heart",
        keywords: "love romance heart",
        items: [
          { name: "red-heart", char: "❤️" },
          { name: "pink-heart", char: "🩷" },
          { name: "two-hearts", char: "💕" },
          { name: "revolving-hearts", char: "💞" },
          { name: "growing-heart", char: "💗" },
          { name: "sparkling-heart", char: "💖" },
          { name: "heart-on-fire", char: "❤️‍🔥" },
          { name: "mending-heart", char: "❤️‍🩹" },
          { name: "heart-with-arrow", char: "💘" },
          { name: "heart-with-ribbon", char: "💝" },
          { name: "heart-exclamation", char: "❣️" },
          { name: "heart-suit", char: "♥️" },
          { name: "anatomical-heart", char: "🫀" },
          { name: "broken-heart", char: "💔" },
          { name: "people-hugging", char: "🫂" },
          { name: "biting-lip", char: "🫦" }
        ]
      },
      {
        id: "hands-gestures",
        label: "Hands & Gestures",
        iconName: "heart-hands-medium-light",
        keywords: "hands gesture",
        items: [
          { name: "heart-hands-medium-light", char: "🫶🏼" },
          { name: "raising-hands-medium-light", char: "🙌🏼" }
        ]
      },
      {
        id: "cool-aura-vibes",
        label: "Cool, Aura & Vibes",
        iconName: "fire",
        keywords: "cool aura vibe",
        items: [
          { name: "skull", char: "💀" },
          { name: "skull-and-crossbones", char: "☠️" },
          { name: "moai", char: "🗿" },
          { name: "fire", char: "🔥" },
          { name: "high-voltage", char: "⚡" },
          { name: "sparkles", char: "✨" },
          { name: "hundred-points", char: "💯" },
          { name: "collision", char: "💥" },
          { name: "comet", char: "☄️" },
          { name: "droplet", char: "💧" },
          { name: "drop-of-blood", char: "🩸" },
          { name: "hot-pepper", char: "🌶️" },
          { name: "eyes", char: "👀" },
          { name: "new-moon-face", char: "🌚" },
          { name: "full-moon-face", char: "🌝" },
          { name: "ghost", char: "👻" },
          { name: "alien", char: "👽" },
          { name: "alien-monster", char: "👾" },
          { name: "jack-o-lantern", char: "🎃" }
        ]
      },
      {
        id: "flowers-nature",
        label: "Flowers & Nature",
        iconName: "rose",
        keywords: "flower nature",
        items: [
          { name: "rose", char: "🌹" },
          { name: "wilted-flower", char: "🥀" },
          { name: "hibiscus", char: "🌺" },
          { name: "cherry-blossom", char: "🌸" },
          { name: "bouquet", char: "💐" },
          { name: "tulip", char: "🌷" },
          { name: "sunflower", char: "🌻" }
        ]
      },
      {
        id: "cats-cute-animals",
        label: "Cats & Cute Animals",
        iconName: "grinning-cat",
        keywords: "cute animal pet",
        items: [
          { name: "grinning-cat", char: "😺" },
          { name: "grinning-cat-with-smiling-eyes", char: "😸" },
          { name: "cat-with-tears-of-joy", char: "😹" },
          { name: "kissing-cat", char: "😽" },
          { name: "pouting-cat", char: "😾" },
          { name: "rabbit-face", char: "🐰" },
          { name: "panda", char: "🐼" },
          { name: "frog", char: "🐸" }
        ]
      }
    ]
  }
];

function formatIconLabel(name) {
  return String(name || "")
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripFe0f(str) {
  return String(str || "").replace(/\uFE0F/g, "");
}

// Build regex fragment for an emoji char allowing optional U+FE0F variation selectors
// after any non-ZWJ codepoint (so both ❤️‍🔥 and ❤‍🔥 or 😶‍🌫️ and 😶‍🌫 match cleanly).
function buildOptionalFe0fPattern(char) {
  const norm = stripFe0f(char);
  const parts = [];
  for (const cp of Array.from(norm)) {
    if (cp === "\u200D") {
      parts.push("\u200D");
    } else {
      parts.push(`${escapeRegExp(cp)}\uFE0F?`);
    }
  }
  return parts.join("");
}

// Precomputed O(1) indexes across all registered SVG_EMOJI_PACKS
const _packById = new Map();
const _packByPrefix = new Map();
const _itemByKey = new Map();
const _itemByNormChar = new Map();
const _allItems = [];

for (const pack of SVG_EMOJI_PACKS) {
  _packById.set(pack.id, pack);
  _packByPrefix.set(pack.prefix, pack);
  for (const cat of pack.categories) {
    for (const raw of cat.items) {
      const key = `${pack.prefix}:${raw.name}`;
      const label = formatIconLabel(raw.name);
      const url = `${pack.cdnBase}/${raw.name}.svg`;
      const normChar = stripFe0f(raw.char);
      const entry = {
        key,
        packId: pack.id,
        prefix: pack.prefix,
        packLabel: pack.label,
        categoryId: cat.id,
        categoryLabel: cat.label,
        name: raw.name,
        char: raw.char,
        normChar,
        label,
        url,
        searchBlob: `${raw.name.replace(/-/g, " ")} ${raw.name} ${label.toLowerCase()} ${cat.label.toLowerCase()} ${cat.keywords || ""} ${raw.char}`
      };
      _itemByKey.set(key, entry);
      if (!_itemByNormChar.has(normChar)) {
        _itemByNormChar.set(normChar, entry);
      }
      _allItems.push(entry);
    }
  }
}

export const SVG_EMOJI_MARKER = "\u2060";
export const CUSTOM_EMOJI_MARKER = "\u2062";
export const CUSTOM_EMOJI_PLACEHOLDER = "⭐";
export const SVG_EMOJI_CACHE_NAME = "niribili-svg-emoji-v1";

const _ZW_DIGITS = ["\u200B", "\u200C", "\u200D", "\uFEFF"];
const _ZW_TO_VAL = { "\u200B": 0, "\u200C": 1, "\u200D": 2, "\uFEFF": 3 };
const _CUSTOM_EMOJI_TOKEN_RE = /⭐\u2062([\u200B\u200C\u200D\uFEFF]+)\u2062/gu;

// Single-character Private Use Area (PUA) tokens for <textarea> composer so mobile IME/Gboard
// never splits, strips, or corrupts custom emojis when typing text next to them.
const _COMPOSER_PUA_START = 0xE100;
const _COMPOSER_PUA_MAX = 0xE8FF;
const _COMPOSER_PUA_RE = /[\uE100-\uE8FF]/g;
const _COMPOSER_PUA_STORE_KEY = "niribili_ce_pua_map_v1";
const _ceIdToPua = new Map();
const _puaToCeId = new Map();
let _nextPuaCode = _COMPOSER_PUA_START;

(function loadPersistedPuaMap() {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(_COMPOSER_PUA_STORE_KEY) : null;
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    for (const [hexId, codeNum] of Object.entries(parsed)) {
      const clean = String(hexId || "").replace(/[^a-fA-F0-9]/g, "").toLowerCase().slice(0, 16);
      const code = Number(codeNum);
      if (clean && Number.isInteger(code) && code >= _COMPOSER_PUA_START && code <= _COMPOSER_PUA_MAX) {
        const ch = String.fromCharCode(code);
        _ceIdToPua.set(clean, ch);
        _puaToCeId.set(ch, clean);
        if (code >= _nextPuaCode) _nextPuaCode = code + 1;
      }
    }
  } catch {}
})();

function persistPuaMap() {
  try {
    if (typeof localStorage === "undefined") return;
    const obj = {};
    for (const [id, ch] of _ceIdToPua.entries()) {
      obj[id] = ch.charCodeAt(0);
    }
    localStorage.setItem(_COMPOSER_PUA_STORE_KEY, JSON.stringify(obj));
  } catch {}
}

export function normalizeCustomEmojiId(rawId) {
  return String(rawId || "").replace(/[^a-fA-F0-9]/g, "").toLowerCase().slice(0, 16);
}

export function getComposerTokenForCustomEmoji(rawId) {
  const clean = normalizeCustomEmojiId(rawId);
  if (!clean) return "";
  const existing = _ceIdToPua.get(clean);
  if (existing) return existing;
  if (_nextPuaCode > _COMPOSER_PUA_MAX) {
    return encodeCustomEmojiToken(clean);
  }
  const ch = String.fromCharCode(_nextPuaCode++);
  _ceIdToPua.set(clean, ch);
  _puaToCeId.set(ch, clean);
  persistPuaMap();
  return ch;
}

export function getCustomEmojiIdFromComposerChar(ch) {
  return _puaToCeId.get(ch) || "";
}

export function hasComposerCustomEmojiToken(text) {
  return typeof text === "string" && _COMPOSER_PUA_RE.test(text) && ((_COMPOSER_PUA_RE.lastIndex = 0) === 0);
}

export function expandComposerCustomEmojis(text) {
  if (typeof text !== "string" || !text) return "";
  _COMPOSER_PUA_RE.lastIndex = 0;
  if (!_COMPOSER_PUA_RE.test(text)) return text;
  _COMPOSER_PUA_RE.lastIndex = 0;
  return text.replace(_COMPOSER_PUA_RE, (ch) => {
    const id = _puaToCeId.get(ch);
    return id ? encodeCustomEmojiToken(id) : ch;
  });
}

export function collapseCustomEmojisForComposer(text) {
  if (typeof text !== "string" || !text || !text.includes(CUSTOM_EMOJI_MARKER)) return text || "";
  _CUSTOM_EMOJI_TOKEN_RE.lastIndex = 0;
  return text.replace(_CUSTOM_EMOJI_TOKEN_RE, (full, zwPart) => {
    const id = decodeZwToHex(zwPart);
    return id ? getComposerTokenForCustomEmoji(id) : full;
  });
}

function encodeHexToZw(hexId) {
  const clean = normalizeCustomEmojiId(hexId);
  let out = "";
  for (let i = 0; i < clean.length; i++) {
    const nib = parseInt(clean[i], 16);
    if (Number.isNaN(nib)) continue;
    out += _ZW_DIGITS[(nib >> 2) & 3] + _ZW_DIGITS[nib & 3];
  }
  return out;
}

function decodeZwToHex(zwStr) {
  if (!zwStr || zwStr.length % 2 !== 0) return "";
  let out = "";
  for (let i = 0; i < zwStr.length; i += 2) {
    const hi = _ZW_TO_VAL[zwStr[i]];
    const lo = _ZW_TO_VAL[zwStr[i + 1]];
    if (hi === undefined || lo === undefined) return "";
    out += ((hi << 2) | lo).toString(16);
  }
  return out;
}

export function encodeCustomEmojiToken(id) {
  const clean = normalizeCustomEmojiId(id);
  if (!clean) return "";
  return `${CUSTOM_EMOJI_PLACEHOLDER}${CUSTOM_EMOJI_MARKER}${encodeHexToZw(clean)}${CUSTOM_EMOJI_MARKER}`;
}

export function extractCustomEmojiIdsFromText(text) {
  if (typeof text !== "string" || (!text.includes(CUSTOM_EMOJI_MARKER) && !hasComposerCustomEmojiToken(text))) return [];
  const expanded = expandComposerCustomEmojis(text);
  const ids = [];
  const seen = new Set();
  _CUSTOM_EMOJI_TOKEN_RE.lastIndex = 0;
  let m;
  while ((m = _CUSTOM_EMOJI_TOKEN_RE.exec(expanded)) !== null) {
    const id = decodeZwToHex(m[1]);
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

export function stripCustomEmojiMarkersForPlain(text) {
  if (typeof text !== "string") return "";
  let out = text;
  if (out.includes(CUSTOM_EMOJI_MARKER)) {
    out = out.replace(_CUSTOM_EMOJI_TOKEN_RE, CUSTOM_EMOJI_PLACEHOLDER);
  }
  _COMPOSER_PUA_RE.lastIndex = 0;
  if (_COMPOSER_PUA_RE.test(out)) {
    _COMPOSER_PUA_RE.lastIndex = 0;
    out = out.replace(_COMPOSER_PUA_RE, (ch) => (_puaToCeId.has(ch) ? CUSTOM_EMOJI_PLACEHOLDER : ch));
  }
  return out;
}

// In-memory registry for user's Custom Sticker Emojis + received peer Custom Emojis
const _customEmojiById = new Map();
const _customEmojiPendingFetch = new Map();
let _customEmojiRemoteFetcher = null;

export function setCustomEmojiRemoteFetcher(fn) {
  _customEmojiRemoteFetcher = typeof fn === "function" ? fn : null;
}

export function registerCustomEmojiEntry(entry) {
  if (!entry || !entry.id) return null;
  const id = normalizeCustomEmojiId(entry.id);
  if (!id) return null;
  const prev = _customEmojiById.get(id) || {};
  const merged = {
    ...prev,
    ...entry,
    id,
    label: entry.label || prev.label || "Custom Emoji"
  };
  _customEmojiById.set(id, merged);
  if (merged.dataUrl && typeof document !== "undefined") {
    document.querySelectorAll(`img[data-cemoji-id="${id}"]`).forEach((img) => {
      if (img.src !== merged.dataUrl) {
        img.src = merged.dataUrl;
        img.classList.remove("is-cemoji-loading");
      }
    });
  }
  return merged;
}

export function unregisterCustomEmojiEntry(rawId) {
  const id = normalizeCustomEmojiId(rawId);
  if (id) _customEmojiById.delete(id);
}

export function getCustomEmojiEntry(rawId) {
  const id = normalizeCustomEmojiId(rawId);
  return id ? (_customEmojiById.get(id) || null) : null;
}

export function getAllCustomEmojiEntries() {
  return Array.from(_customEmojiById.values())
    .filter((e) => e && e.owned !== false && e.dataUrl)
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

export function requestCustomEmojiDataUrl(rawId) {
  const id = normalizeCustomEmojiId(rawId);
  if (!id) return Promise.resolve("");
  const local = _customEmojiById.get(id);
  if (local && local.dataUrl) return Promise.resolve(local.dataUrl);
  if (!_customEmojiRemoteFetcher) return Promise.resolve("");
  if (_customEmojiPendingFetch.has(id)) return _customEmojiPendingFetch.get(id);
  const p = Promise.resolve(_customEmojiRemoteFetcher(id))
    .then((res) => {
      const dataUrl = typeof res === "string" ? res : (res && res.dataUrl ? res.dataUrl : "");
      if (dataUrl) {
        registerCustomEmojiEntry({
          id,
          dataUrl,
          mime: (res && res.mime) || "image/webp",
          label: (res && res.label) || "Custom Emoji",
          owned: false
        });
      }
      return dataUrl;
    })
    .catch(() => "")
    .finally(() => {
      _customEmojiPendingFetch.delete(id);
    });
  _customEmojiPendingFetch.set(id, p);
  return p;
}

export function createCustomEmojiImgElement(rawId, opts = {}) {
  const id = normalizeCustomEmojiId(rawId);
  const entry = _customEmojiById.get(id);
  const img = document.createElement("img");
  img.className = `${opts.className || "nb-fluent-emoji"} nb-custom-sticker-emoji`;
  img.setAttribute("data-cemoji-id", id);
  img.alt = CUSTOM_EMOJI_PLACEHOLDER;
  img.setAttribute("aria-label", (entry && entry.label) || "Custom Emoji");
  img.loading = opts.eager ? "eager" : "lazy";
  img.decoding = "async";
  img.draggable = false;
  if (entry && entry.dataUrl) {
    img.src = entry.dataUrl;
  } else {
    img.classList.add("is-cemoji-loading");
    img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    requestCustomEmojiDataUrl(id).then((url) => {
      if (url && img.isConnected) {
        img.src = url;
        img.classList.remove("is-cemoji-loading");
      } else if (!url && img.isConnected && img.parentNode) {
        img.replaceWith(document.createTextNode(CUSTOM_EMOJI_PLACEHOLDER));
      }
    });
  }
  return img;
}

export function encodeSvgEmojiChar(char) {
  return char ? `${char}${SVG_EMOJI_MARKER}` : "";
}

export function stripSvgEmojiMarkers(text) {
  return typeof text === "string" ? text.replace(/\u2060/g, "") : "";
}

// CRITICAL: Sort all Unicode patterns by descending string length so compound ZWJ / skin-tone
// emojis (❤️‍🔥, ❤️‍🩹, 😶‍🌫️, 😮‍💨, 🫶🏼, 🙌🏼) ALWAYS match before shorter emojis (❤️, 😶, 😮).
// Trailing \u2060 marker ensures ONLY emojis picked from the Fluent SVG Emoji drawer render as
// Fluent SVGs, while normal keyboard emojis keep using the user's default chat emoji pack.
const _sortedCharEntries = Array.from(_itemByNormChar.values()).sort((a, b) => {
  if (b.normChar.length !== a.normChar.length) return b.normChar.length - a.normChar.length;
  return b.char.length - a.char.length;
});

const _unicodeMatchRegex = _sortedCharEntries.length > 0
  ? new RegExp(
      `(?:${_sortedCharEntries.map((e) => buildOptionalFe0fPattern(e.char)).join("|")})\\u2060`,
      "gu"
    )
  : null;

const _combinedTokenRegex = _sortedCharEntries.length > 0
  ? new RegExp(
      `(⭐\\u2062[\\u200B\\u200C\\u200D\\uFEFF]+\\u2062)|([\\uE100-\\uE8FF])|(?:${_sortedCharEntries.map((e) => buildOptionalFe0fPattern(e.char)).join("|")})\\u2060`,
      "gu"
    )
  : /(⭐\u2062[\u200B\u200C\u200D\uFEFF]+\u2062)|([\uE100-\uE8FF])/gu;

export function getSvgEmojiPack(packId = "fluent") {
  return _packById.get(packId) || SVG_EMOJI_PACKS[0] || null;
}

export function getSvgEmojiIconUrl(prefixOrKey, maybeName) {
  if (maybeName) {
    const pack = _packByPrefix.get(prefixOrKey) || _packById.get(prefixOrKey);
    const base = pack ? pack.cdnBase : `${ICONIFY_CDN_BASE}/${prefixOrKey}`;
    return `${base}/${maybeName}.svg`;
  }
  const item = _itemByKey.get(String(prefixOrKey || "").trim());
  return item ? item.url : "";
}

export function isSvgEmojiPackKey(key) {
  return typeof key === "string" && _itemByKey.has(key.trim());
}

export function getSvgEmojiItemByKey(key) {
  if (typeof key !== "string") return null;
  return _itemByKey.get(key.trim()) || null;
}

export function getSvgEmojiItemByChar(char) {
  if (typeof char !== "string" || !char) return null;
  return _itemByNormChar.get(stripFe0f(stripSvgEmojiMarkers(char))) || null;
}

export function getAllSvgEmojiItems(packId) {
  if (!packId) return _allItems;
  return _allItems.filter((item) => item.packId === packId);
}

export function searchSvgEmojiPackItems(query, packId) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const pool = packId ? getAllSvgEmojiItems(packId) : _allItems;
  const results = [];
  for (const item of pool) {
    let ok = true;
    for (const term of terms) {
      if (!item.searchBlob.includes(term)) {
        ok = false;
        break;
      }
    }
    if (ok) results.push(item);
  }
  return results;
}

export function getSvgEmojiFallbackUrl(item) {
  if (!item || !item.prefix || !item.name) return "";
  return `https://api.unisvg.com/${item.prefix}/${item.name}.svg`;
}

// =========================================================================
// PERSISTENT DEVICE SVG CACHE (Cache API + In-Memory ObjectURLs -> 0ms Load)
// Once downloaded, SVG icons remain stored on the device and load with zero
// network roundtrips or drawer-open lag.
// =========================================================================
const _svgMemoryUrlCache = new Map();
const _svgResolveInFlight = new Map();
let _svgCacheWarmStarted = false;

export function getCachedSvgEmojiUrl(url) {
  if (!url) return "";
  return _svgMemoryUrlCache.get(url) || url;
}

export function resolvePersistentSvgUrl(url, fallbackUrl = "") {
  if (!url) return Promise.resolve("");
  const mem = _svgMemoryUrlCache.get(url);
  if (mem) return Promise.resolve(mem);
  if (_svgResolveInFlight.has(url)) return _svgResolveInFlight.get(url);

  const p = (async () => {
    try {
      let cache = null;
      if (typeof caches !== "undefined") {
        cache = await caches.open(SVG_EMOJI_CACHE_NAME).catch(() => null);
      }
      if (cache) {
        const cachedResp = await cache.match(url).catch(() => null);
        if (cachedResp && cachedResp.ok) {
          const blob = await cachedResp.blob();
          if (blob && blob.size > 0) {
            const objUrl = URL.createObjectURL(blob);
            _svgMemoryUrlCache.set(url, objUrl);
            return objUrl;
          }
        }
      }
      let res = await fetch(url, { mode: "cors", cache: "force-cache" }).catch(() => null);
      if ((!res || !res.ok) && fallbackUrl) {
        res = await fetch(fallbackUrl, { mode: "cors", cache: "force-cache" }).catch(() => null);
      }
      if (res && res.ok) {
        if (cache) {
          cache.put(url, res.clone()).catch(() => {});
        }
        const blob = await res.blob();
        if (blob && blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          _svgMemoryUrlCache.set(url, objUrl);
          return objUrl;
        }
      }
    } catch {}
    return url;
  })().finally(() => {
    _svgResolveInFlight.delete(url);
  });

  _svgResolveInFlight.set(url, p);
  return p;
}

export function hydrateSvgEmojiImgUrls(rootEl) {
  if (!rootEl || typeof rootEl.querySelectorAll !== "function") return;
  const imgs = rootEl.querySelectorAll("img[data-svg-url]");
  for (const img of imgs) {
    const rawUrl = img.getAttribute("data-svg-url");
    if (!rawUrl) continue;
    const mem = _svgMemoryUrlCache.get(rawUrl);
    if (mem) {
      if (img.src !== mem) img.src = mem;
      continue;
    }
    const altUrl = img.getAttribute("data-alt-src") || "";
    resolvePersistentSvgUrl(rawUrl, altUrl).then((resolved) => {
      if (resolved && img.isConnected && img.src !== resolved) {
        img.src = resolved;
      }
    });
  }
}

export function warmSvgEmojiCache() {
  if (_svgCacheWarmStarted || typeof window === "undefined") return;
  _svgCacheWarmStarted = true;
  const list = _allItems.slice();
  if (!list.length) return;

  let idx = 0;
  const BATCH_SIZE = 6;
  const runBatch = () => {
    if (idx >= list.length) return;
    if (document.hidden) {
      setTimeout(runBatch, 2500);
      return;
    }
    const slice = list.slice(idx, idx + BATCH_SIZE);
    idx += BATCH_SIZE;
    Promise.allSettled(
      slice.map((item) => resolvePersistentSvgUrl(item.url, getSvgEmojiFallbackUrl(item)))
    ).finally(() => {
      if (idx < list.length) {
        if (typeof window.requestIdleCallback === "function") {
          window.requestIdleCallback(runBatch, { timeout: 1500 });
        } else {
          setTimeout(runBatch, 180);
        }
      }
    });
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(runBatch, { timeout: 2500 });
  } else {
    setTimeout(runBatch, 1200);
  }
}

// Automatically warm persistent SVG cache in the background after initial paint
if (typeof window !== "undefined") {
  if (document.readyState === "complete") {
    warmSvgEmojiCache();
  } else {
    window.addEventListener("load", () => warmSvgEmojiCache(), { once: true });
  }
}

/**
 * Creates an <img> element for a matched SVG emoji item backed by the persistent device cache.
 * Retries once via Iconify's official mirror on transient errors, then falls back cleanly to its Unicode char.
 */
export function createSvgEmojiImgElement(item, opts = {}) {
  const img = document.createElement("img");
  img.className = opts.className || "nb-fluent-emoji";
  const cachedSrc = getCachedSvgEmojiUrl(item.url);
  img.src = cachedSrc;
  img.setAttribute("data-svg-url", item.url);
  const altUrl = getSvgEmojiFallbackUrl(item);
  if (altUrl) img.setAttribute("data-alt-src", altUrl);
  img.alt = item.char;
  img.setAttribute("aria-label", item.label);
  img.loading = opts.eager ? "eager" : "lazy";
  img.decoding = "async";
  img.draggable = false;
  if (!_svgMemoryUrlCache.has(item.url)) {
    resolvePersistentSvgUrl(item.url, altUrl).then((resolved) => {
      if (resolved && img.isConnected && img.src !== resolved) {
        img.src = resolved;
      }
    });
  }
  img.addEventListener("error", () => {
    const fallbackSrc = img.getAttribute("data-alt-src");
    if (fallbackSrc && !img.dataset.triedAlt) {
      img.dataset.triedAlt = "1";
      img.src = fallbackSrc;
      return;
    }
    if (img.parentNode) {
      img.replaceWith(document.createTextNode(item.char));
    }
  });
  return img;
}

/**
 * Splits a plain-text string into runs of unmatched plain text, marked SVG_EMOJI_PACKS items,
 * and Custom Sticker Emoji tokens (both wire tokens and atomic composer PUA tokens).
 * Normal unmarked keyboard emojis pass through untouched so the user's default chat emoji pack is preserved.
 */
export function tokenizeTextWithSvgEmojiPacks(text) {
  if (!text) return [];
  const hasSvg = text.includes(SVG_EMOJI_MARKER);
  const hasCustom = text.includes(CUSTOM_EMOJI_MARKER);
  const hasPua = hasComposerCustomEmojiToken(text);
  if (!hasSvg && !hasCustom && !hasPua) {
    return [{ type: "text", value: text }];
  }
  _combinedTokenRegex.lastIndex = 0;
  const tokens = [];
  let lastIndex = 0;
  let match;
  while ((match = _combinedTokenRegex.exec(text)) !== null) {
    const matchedStr = match[0];
    if (match[1]) {
      // Wire Custom Sticker Emoji token
      const zwPart = matchedStr.slice(CUSTOM_EMOJI_PLACEHOLDER.length + 1, -1);
      const id = decodeZwToHex(zwPart);
      if (!id) continue;
      if (match.index > lastIndex) {
        const plain = stripSvgEmojiMarkers(text.slice(lastIndex, match.index));
        if (plain) tokens.push({ type: "text", value: plain });
      }
      tokens.push({ type: "custom-emoji", id, matched: CUSTOM_EMOJI_PLACEHOLDER });
      lastIndex = match.index + matchedStr.length;
    } else if (match[2]) {
      // Atomic composer PUA Custom Sticker Emoji token
      const id = getCustomEmojiIdFromComposerChar(match[2]);
      if (!id) continue;
      if (match.index > lastIndex) {
        const plain = stripSvgEmojiMarkers(text.slice(lastIndex, match.index));
        if (plain) tokens.push({ type: "text", value: plain });
      }
      tokens.push({ type: "custom-emoji", id, matched: CUSTOM_EMOJI_PLACEHOLDER });
      lastIndex = match.index + matchedStr.length;
    } else {
      const cleanChar = stripFe0f(stripSvgEmojiMarkers(matchedStr));
      const item = _itemByNormChar.get(cleanChar);
      if (!item) continue;
      if (match.index > lastIndex) {
        const plain = stripSvgEmojiMarkers(text.slice(lastIndex, match.index));
        if (plain) tokens.push({ type: "text", value: plain });
      }
      tokens.push({ type: "svg-emoji", item, matched: item.char });
      lastIndex = match.index + matchedStr.length;
    }
  }
  if (lastIndex < text.length) {
    const tail = stripSvgEmojiMarkers(text.slice(lastIndex));
    if (tail) tokens.push({ type: "text", value: tail });
  }
  return tokens;
}

/**
 * Checks whether a single grapheme segment corresponds to a registered SVG emoji pack item.
 */
export function isRegisteredSvgEmojiChar(seg) {
  if (!seg) return false;
  return _itemByNormChar.has(stripFe0f(stripSvgEmojiMarkers(seg)));
}
