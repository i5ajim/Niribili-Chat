// Niribili Chat — Compact WhatsApp/Messenger-Style Reactions Engine
// Features: Multi-Pack Emoji Rendering (Meta default, Apple, Android, X, OpenMoji, System),
// Complete Lazy-Hydrated Android Emoji Catalog, 16-Item Recent Grid, Handcrafted Love & Luxury SVG Pack (PRO),
// and Future-Ready Stickers Tab.

import {
  EMOJI_CATEGORIES,
  CATEGORY_DOCK_ICONS,
  INITIAL_FREQUENT_EMOJIS,
  searchEmojiCatalog
} from "/js/emoji-catalog.js";
import {
  SVG_EMOJI_PACKS,
  isSvgEmojiPackKey,
  getSvgEmojiItemByKey,
  searchSvgEmojiPackItems,
  getCustomEmojiEntry,
  getAllCustomEmojiEntries,
  requestCustomEmojiDataUrl,
  encodeSvgEmojiChar,
  encodeCustomEmojiToken,
  getCachedSvgEmojiUrl,
  hydrateSvgEmojiImgUrls
} from "/js/svg-emoji-packs.js";

export const DEFAULT_QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "😡", "👍"];

// Fallback emoji pack registry (mirrors app.js EMOJI_PACKS so standalone helpers always match)
const FALLBACK_EMOJI_PACKS = {
  facebook: {
    label: "Facebook (Meta)",
    baseUrl: "https://cdn.jsdelivr.net/npm/emoji-datasource-facebook@16.0.0/img/facebook/64/",
    ext: ".png",
    upper: false,
    pad4: true
  },
  apple: {
    label: "Apple iOS",
    baseUrl: "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64/",
    ext: ".png",
    upper: false,
    pad4: true
  },
  google: {
    label: "Android (Google)",
    baseUrl: "https://cdn.jsdelivr.net/npm/emoji-datasource-google@16.0.0/img/google/64/",
    ext: ".png",
    upper: false,
    pad4: true
  },
  twitter: {
    label: "Twitter / X",
    baseUrl: "https://cdn.jsdelivr.net/npm/emoji-datasource-twitter@16.0.0/img/twitter/64/",
    ext: ".png",
    upper: false,
    pad4: true
  },
  openmoji: {
    label: "OpenMoji SVG",
    baseUrl: "https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji@15.1.0/color/svg/",
    ext: ".svg",
    upper: true,
    pad4: false
  },
  native: {
    label: "System Native",
    baseUrl: "",
    ext: "",
    upper: false,
    pad4: false
  }
};

// Runtime pack resolver injected by initNiribiliReactions (defaults to Facebook / Meta)
let _resolveEmojiPackFn = () => FALLBACK_EMOJI_PACKS.facebook;

// Global lightweight image fallback handler for pack-rendered reaction emojis (zero per-element closures)
if (typeof window !== "undefined" && !window.__nbReactImgErr) {
  window.__nbReactImgErr = function (img) {
    if (!img) return;
    const altSrc = img.getAttribute("data-alt-src");
    if (altSrc && !img.dataset.triedAlt) {
      img.dataset.triedAlt = "1";
      img.src = altSrc;
      return;
    }
    const emoji = img.getAttribute("alt") || "";
    const parent = img.parentNode;
    if (parent) {
      parent.replaceChild(document.createTextNode(emoji), img);
    }
  };
}

function graphemeToHex(seg, stripFe0f, upper, pad4) {
  const pts = [];
  for (const ch of seg) {
    const cp = ch.codePointAt(0);
    if (stripFe0f && cp === 0xfe0f) continue;
    let hex = cp.toString(16);
    if (pad4 && hex.length < 4) hex = hex.padStart(4, "0");
    pts.push(upper ? hex.toUpperCase() : hex);
  }
  return pts.join("-");
}

function escapeAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export const CUSTOM_SVG_REACTIONS = [
  // =========================================================================
  // LOVE COLLECTION — Handcrafted Luxury Heart & Romance SVGs
  // =========================================================================
  {
    key: "heart",
    label: "Ruby Love",
    emojiFallback: "❤️",
    tier: "free",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.4C15.5 28.4 15 28.2 14.6 27.9C9.1 23.6 3.2 18.6 3.2 11.9C3.2 7.4 6.7 4 11.1 4C13.5 4 15.1 5.1 16 6.4C16.9 5.1 18.5 4 20.9 4C25.3 4 28.8 7.4 28.8 11.9C28.8 18.6 22.9 23.6 17.4 27.9C17 28.2 16.5 28.4 16 28.4Z" fill="url(#rg-heart)"/><path d="M7.2 11.4C7.2 8.7 9 7 11.2 7C12.1 7 12.6 7.5 12.4 8.2C12.2 8.8 11.6 9 11 9.2C9.6 9.6 8.9 10.6 8.8 12C8.7 12.7 8.1 13.1 7.6 12.9C7.3 12.7 7.2 12.1 7.2 11.4Z" fill="#ffffff" fill-opacity="0.48"/></svg>`
  },
  {
    key: "svg:love_crystal",
    label: "Crystal",
    emojiFallback: "💖",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2L4.2 15.2C2.4 12.6 3.4 8.2 6.8 6.2C9.8 4.4 13.6 5.2 16 8.2C18.4 5.2 22.2 4.4 25.2 6.2C28.6 8.2 29.6 12.6 27.8 15.2L16 28.2Z" fill="url(#lg-crystal-love)" stroke="#ffe4e6" stroke-width="0.8"/><path d="M16 8.2L11.2 14.4L16 27.6M16 8.2L20.8 14.4L16 27.6M4.4 14.4H27.6" stroke="#ffffff" stroke-opacity="0.48" stroke-width="0.9"/><path d="M11.2 14.4L16 8.8L20.8 14.4H11.2Z" fill="#ffffff" fill-opacity="0.3"/><path d="M25.6 4.4L26.3 6.2L28.1 6.9L26.3 7.6L25.6 9.4L24.9 7.6L23.1 6.9L24.9 6.2L25.6 4.4Z" fill="#fef08a"/></svg>`
  },
  {
    key: "svg:love_flame",
    label: "Fire Love",
    emojiFallback: "❤️‍🔥",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16.4 2.4C18.2 6.4 15.8 9.2 14.8 11.4C19.6 8.6 21.8 6.8 22.6 4.4C26.2 8.2 28.2 13 27.4 18.2C26.6 23.6 21.8 27.6 16 29C10.2 27.6 5.4 23.6 4.6 18.2C3.8 13.4 6 8.8 9.4 5.8C9.8 8.2 11 9.6 12.2 10.6C12.2 7.2 13.8 4.4 16.4 2.4Z" fill="url(#rg-fire-outer)"/><path d="M16 27.2C11.8 24 7.6 20.4 7.6 15.8C7.6 12.8 9.9 10.5 12.8 10.5C14.4 10.5 15.4 11.3 16 12.3C16.6 11.3 17.6 10.5 19.2 10.5C22.1 10.5 24.4 12.8 24.4 15.8C24.4 20.4 20.2 24 16 27.2Z" fill="url(#rg-ruby-love)"/><path d="M16 15.2C16.9 17.2 19.2 18.8 18.8 21.6C18.5 23.6 17.2 24.8 16 25.4C14.8 24.8 13.5 23.6 13.2 21.6C12.8 18.8 15.1 17.2 16 15.2Z" fill="url(#lg-fire-inner)"/></svg>`
  },
  {
    key: "svg:love_wings",
    label: "Angel Love",
    emojiFallback: "🪽",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M10.5 15.8C6.6 14.8 2.8 12.6 2 8.8C4.4 8.8 7 9.6 9.4 11.4C6.8 10.8 4.2 11.2 2.4 12.6C3.4 15.4 6.6 17.2 10.2 17.6C7.6 17.8 5.4 18.6 4.4 19.8C6.4 21 9.2 20.8 11.6 19.4L10.5 15.8Z" fill="url(#lg-angel-wing)" stroke="#93c5fd" stroke-width="0.6" stroke-linejoin="round"/><path d="M21.5 15.8C25.4 14.8 29.2 12.6 30 8.8C27.6 8.8 25 9.6 22.6 11.4C25.2 10.8 27.8 11.2 29.6 12.6C28.6 15.4 25.4 17.2 21.8 17.6C24.4 17.8 26.6 18.6 27.6 19.8C25.6 21 22.8 20.8 20.4 19.4L21.5 15.8Z" fill="url(#lg-angel-wing)" stroke="#93c5fd" stroke-width="0.6" stroke-linejoin="round"/><path d="M16 26.4C12.1 23.4 8.4 19.9 8.4 15.2C8.4 12.2 10.7 10 13.4 10C14.8 10 15.6 10.7 16 11.6C16.4 10.7 17.2 10 18.6 10C21.3 10 23.6 12.2 23.6 15.2C23.6 19.9 19.9 23.4 16 26.4Z" fill="url(#rg-heart)"/><ellipse cx="16" cy="6.2" rx="4.8" ry="1.4" stroke="url(#lg-gold)" stroke-width="1.5" fill="none"/></svg>`
  },
  {
    key: "svg:love_double",
    label: "Twin Hearts",
    emojiFallback: "💕",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M21.2 20.6C18.4 18.5 15.6 16 15.6 12.6C15.6 10.4 17.3 8.8 19.4 8.8C20.4 8.8 21 9.3 21.2 9.9C21.4 9.3 22 8.8 23 8.8C25.1 8.8 26.8 10.4 26.8 12.6C26.8 16 24 18.5 21.2 20.6Z" fill="url(#lg-rose-gold)"/><path d="M13 27.6C8.8 24.4 4.6 20.6 4.6 15.4C4.6 12 7.2 9.4 10.4 9.4C11.9 9.4 12.7 10.2 13 11.1C13.3 10.2 14.1 9.4 15.6 9.4C18.8 9.4 21.4 12 21.4 15.4C21.4 20.6 17.2 24.4 13 27.6Z" fill="url(#lg-neon-love)"/><path d="M7.6 14.8C7.6 12.9 8.9 11.7 10.4 11.7" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/><path d="M25.8 5.2L26.5 7L28.3 7.7L26.5 8.4L25.8 10.2L25.1 8.4L23.3 7.7L25.1 7L25.8 5.2Z" fill="#fef08a"/></svg>`
  },
  {
    key: "svg:love_crown",
    label: "Royal Love",
    emojiFallback: "❤️",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.6C11.2 24.8 5.4 20.2 5.4 14.4C5.4 10.6 8.3 7.8 11.8 7.8C13.8 7.8 15.2 8.7 16 10C16.8 8.7 18.2 7.8 20.2 7.8C23.7 7.8 26.6 10.6 26.6 14.4C26.6 20.2 20.8 24.8 16 28.6Z" fill="url(#rg-ruby-love)"/><path d="M10.4 10.4L11.4 4.8L14.4 7.4L16 3.2L17.6 7.4L20.6 4.8L21.6 10.4H10.4Z" fill="url(#lg-gold)" stroke="#b45309" stroke-width="0.7" stroke-linejoin="round"/><circle cx="16" cy="2.6" r="1.1" fill="#fef08a"/><path d="M8.8 14.2C8.8 12.1 10.1 10.8 11.9 10.6" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round"/></svg>`
  },
  {
    key: "svg:love_neon",
    label: "Heartbeat",
    emojiFallback: "💓",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C10.5 23.9 3.6 18.8 3.6 12C3.6 7.5 7 4.2 11.3 4.2C13.6 4.2 15.1 5.3 16 6.6C16.9 5.3 18.4 4.2 20.7 4.2C25 4.2 28.4 7.5 28.4 12C28.4 18.8 21.5 23.9 16 28.2Z" fill="url(#lg-neon-love)"/><path d="M6.4 15.4H11.1L13.1 10.6L15.8 20.4L18.2 13.4L19.8 15.4H25.6" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "svg:love_bloom",
    label: "Rose Heart",
    emojiFallback: "🌹",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C10.6 24 4 19 4 12.2C4 7.8 7.3 4.5 11.5 4.5C13.7 4.5 15.2 5.6 16 6.8C16.8 5.6 18.3 4.5 20.5 4.5C24.7 4.5 28 7.8 28 12.2C28 19 21.4 24 16 28.2Z" fill="url(#lg-rose-gold)"/><circle cx="22.4" cy="9.4" r="2.6" fill="#fff1f2"/><circle cx="25.2" cy="11.6" r="2.4" fill="#ffe4e6"/><circle cx="23.6" cy="14.4" r="2.4" fill="#fda4af"/><circle cx="20.4" cy="13.4" r="2.4" fill="#ffe4e6"/><circle cx="22.6" cy="12" r="1.5" fill="#fef08a"/><path d="M8.2 12.2C8.2 9.8 9.8 8.2 11.8 8" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/></svg>`
  },
  {
    key: "svg:love_infinity",
    label: "Forever",
    emojiFallback: "💞",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C10.6 24 4 19 4 12.2C4 7.8 7.3 4.5 11.5 4.5C13.7 4.5 15.2 5.6 16 6.8C16.8 5.6 18.3 4.5 20.5 4.5C24.7 4.5 28 7.8 28 12.2C28 19 21.4 24 16 28.2Z" fill="url(#lg-aurora-love)"/><path d="M12.2 17.8C10.5 17.8 9.2 16.6 9.2 15C9.2 13.4 10.5 12.2 12.2 12.2C14.2 12.2 15.4 14.3 16 15C16.6 15.7 17.8 17.8 19.8 17.8C21.5 17.8 22.8 16.6 22.8 15C22.8 13.4 21.5 12.2 19.8 12.2C17.8 12.2 16.6 14.3 16 15C15.4 15.7 14.2 17.8 12.2 17.8Z" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "svg:love_arrow",
    label: "Cupid",
    emojiFallback: "💘",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M4.2 27.2L11.4 20" stroke="url(#lg-gold)" stroke-width="2.2" stroke-linecap="round"/><path d="M16 26.8C11.2 23.2 5.8 18.8 5.8 13C5.8 9.2 8.7 6.4 12.2 6.4C14.1 6.4 15.3 7.3 16 8.4C16.7 7.3 17.9 6.4 19.8 6.4C23.3 6.4 26.2 9.2 26.2 13C26.2 18.8 20.8 23.2 16 26.8Z" fill="url(#rg-heart)"/><path d="M18.6 12.8L26.8 4.6" stroke="url(#lg-gold)" stroke-width="2.2" stroke-linecap="round"/><path d="M23 4.2H27.4V8.6" stroke="#fef08a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.4 24.4L6.8 24.6L7 28" stroke="#fde047" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "svg:love_sparkle",
    label: "Starlight",
    emojiFallback: "💝",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C10.8 24.1 4.2 19.2 4.2 12.6C4.2 8.2 7.5 4.9 11.6 4.9C13.8 4.9 15.2 5.9 16 7.1C16.8 5.9 18.2 4.9 20.4 4.9C24.5 4.9 27.8 8.2 27.8 12.6C27.8 19.2 21.2 24.1 16 28.2Z" fill="url(#lg-sunset-love)"/><path d="M16 10.6L17.4 14.4L21.2 15.8L17.4 17.2L16 21L14.6 17.2L10.8 15.8L14.6 14.4L16 10.6Z" fill="#fffbeb"/><path d="M25.6 5L26.3 6.8L28.1 7.5L26.3 8.2L25.6 10L24.9 8.2L23.1 7.5L24.9 6.8L25.6 5Z" fill="#fef08a"/><circle cx="7.4" cy="7.4" r="1.3" fill="#fef08a"/></svg>`
  },
  {
    key: "svg:nebula_heart",
    label: "Cosmic",
    emojiFallback: "💜",
    tier: "premium",
    group: "love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C15.5 28.2 15 28 14.6 27.7C9.2 23.5 3.4 18.6 3.4 12C3.4 7.6 6.8 4.2 11.2 4.2C13.6 4.2 15.1 5.3 16 6.6C16.9 5.3 18.4 4.2 20.8 4.2C25.2 4.2 28.6 7.6 28.6 12C28.6 18.6 22.8 23.5 17.4 27.7C17 28 16.5 28.2 16 28.2Z" fill="url(#lg-cosmic)"/><path d="M16 9.8L17.3 13.7L21.2 15L17.3 16.3L16 20.2L14.7 16.3L10.8 15L14.7 13.7L16 9.8Z" fill="#fef08a"/><circle cx="10" cy="9.5" r="1.2" fill="#ffffff" fill-opacity="0.75"/><circle cx="22.5" cy="11.2" r="0.9" fill="#bae6fd"/></svg>`
  },

  // =========================================================================
  // SIGNATURE COLLECTION — Handcrafted Luxury & Classic SVGs
  // =========================================================================
  {
    key: "laugh",
    label: "Haha",
    emojiFallback: "😂",
    tier: "free",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.5" rx="5.5" ry="2.6" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.35"/><circle cx="8.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><circle cx="23.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><path d="M8.8 12.2C9.8 10.8 11.8 10.8 12.8 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M19.2 12.2C20.2 10.8 22.2 10.8 23.2 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M9.4 16.5H22.6C23.1 16.5 23.4 17 23.2 17.5C22.1 21.3 19.3 23.6 16 23.6C12.7 23.6 9.9 21.3 8.8 17.5C8.6 17 8.9 16.5 9.4 16.5Z" fill="#5c2d0c"/><path d="M10.4 17.3H21.6C21.3 18.4 20.8 19.1 20.1 19.1H11.9C11.2 19.1 10.7 18.4 10.4 17.3Z" fill="#ffffff"/><path d="M12.5 21.6C13.5 20.6 14.7 20.2 16 20.2C17.3 20.2 18.5 20.6 19.5 21.6C18.5 22.7 17.3 23.2 16 23.2C14.7 23.2 13.5 22.7 12.5 21.6Z" fill="#fb7185"/><path d="M6.4 13.6C4.7 15.2 3.2 16.6 3.7 18.1C4.2 19.5 6 19.8 7 18.7C8 17.6 7.4 15.4 6.4 13.6Z" fill="url(#lg-tear)"/><path d="M25.6 13.6C27.3 15.2 28.8 16.6 28.3 18.1C27.8 19.5 26 19.8 25 18.7C24 17.6 24.6 15.4 25.6 13.6Z" fill="url(#lg-tear)"/></svg>`
  },
  {
    key: "like",
    label: "Like",
    emojiFallback: "👍",
    tier: "free",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 14.8C8.8 14 9.4 13.4 10.2 13.4H11.8V22.4H10.2C9.4 22.4 8.8 21.8 8.8 21V14.8Z" fill="#ffffff"/><path d="M13.3 13.8L16.3 8.9C16.7 8.2 17.6 7.9 18.3 8.3C18.9 8.6 19.2 9.3 19.1 10L18.5 13H22.1C23.3 13 24.1 14.1 23.8 15.2L22.5 20.6C22.2 21.7 21.2 22.4 20.1 22.4H13.3V13.8Z" fill="#ffffff"/></svg>`
  },
  {
    key: "fire",
    label: "Fire",
    emojiFallback: "🔥",
    tier: "free",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M17.2 3.2C18.4 7.6 15.3 10.4 13.6 12.8C11.8 15.3 10.5 17.4 10.5 20.2C10.5 24.6 13.8 28.2 18.1 28.2C22.8 28.2 26.2 24.6 26.2 19.8C26.2 15.2 23.5 11.2 21.5 9.2C21.2 11.2 20.2 12.6 18.8 13.1C19.6 9.6 19.1 5.9 17.2 3.2Z" fill="url(#rg-fire-outer)"/><path d="M10.2 12.2C8.1 14.5 6.4 17.3 6.4 20.6C6.4 25.1 9.9 28.4 14.6 28.4C11.9 27.2 10.4 24.6 10.4 21.4C10.4 18.2 11.7 15.6 13.2 13.6C12 13.8 10.9 13.3 10.2 12.2Z" fill="url(#rg-fire-outer)"/><path d="M17.2 16.4C17.8 18.5 16.4 20 15.5 21.2C14.6 22.4 14 23.5 14 24.8C14 26.7 15.6 28.1 17.6 28.1C19.8 28.1 21.4 26.5 21.4 24.3C21.4 21.7 19.8 19.2 17.2 16.4Z" fill="url(#lg-fire-inner)"/></svg>`
  },
  {
    key: "svg:royal_crown",
    label: "Crown",
    emojiFallback: "👑",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M4.2 23.5L6.5 11.2L12.2 15.8L16 6.8L19.8 15.8L25.5 11.2L27.8 23.5C24.2 25.1 20.2 25.8 16 25.8C11.8 25.8 7.8 25.1 4.2 23.5Z" fill="url(#lg-gold)" stroke="#b45309" stroke-width="1" stroke-linejoin="round"/><circle cx="16" cy="5.4" r="1.9" fill="#fef08a" stroke="#d97706" stroke-width="0.8"/><circle cx="5.8" cy="9.8" r="1.5" fill="#fef08a"/><circle cx="26.2" cy="9.8" r="1.5" fill="#fef08a"/><path d="M16 14.5L18.1 18L16 21.4L13.9 18L16 14.5Z" fill="url(#rg-heart)"/><path d="M6.4 22.4C9.5 23.5 12.7 24 16 24C19.3 24 22.5 23.5 25.6 22.4" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.2" stroke-linecap="round"/></svg>`
  },
  {
    key: "svg:diamond_gem",
    label: "Diamond",
    emojiFallback: "💎",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M8.8 5.2H23.2L28.8 12.6L16 27.6L3.2 12.6L8.8 5.2Z" fill="url(#lg-diamond)" stroke="#e0f2fe" stroke-width="1" stroke-linejoin="round"/><path d="M3.8 12.6H28.2M9.4 5.4L12.4 12.6L16 26.8M22.6 5.4L19.6 12.6L16 26.8" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.1"/><path d="M12.4 12.6L16 6.2L19.6 12.6H12.4Z" fill="#ffffff" fill-opacity="0.32"/></svg>`
  },
  {
    key: "svg:neon_bolt",
    label: "Bolt",
    emojiFallback: "⚡",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-cosmic)"/><path d="M18.4 5.2L9.2 17.2H15.6L13.6 26.8L22.8 14.8H16.4L18.4 5.2Z" fill="url(#lg-gold)" stroke="#fffbeb" stroke-width="0.9" stroke-linejoin="round"/></svg>`
  },
  {
    key: "svg:sakura_bloom",
    label: "Sakura",
    emojiFallback: "🌸",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><g fill="url(#lg-sakura)"><path d="M16 15.2C14.2 11.4 12.6 7.2 14.8 4.4C15.4 3.6 16 5.2 16 5.2C16 5.2 16.6 3.6 17.2 4.4C19.4 7.2 17.8 11.4 16 15.2Z"/><path d="M16.8 15.7C20.2 13.2 24.4 11.4 27.2 13.6C28 14.2 26.4 14.9 26.4 14.9C26.4 14.9 27.9 15.6 27.1 16.3C24.4 18.6 20.4 17.2 16.8 15.7Z"/><path d="M16.5 16.6C19.8 19.2 22.6 22.8 21.1 26.1C20.7 27 19.7 25.6 19.7 25.6C19.7 25.6 19.2 27.2 18.4 26.7C15.4 24.8 15.6 20.4 16.5 16.6Z"/><path d="M15.5 16.6C16.4 20.4 16.6 24.8 13.6 26.7C12.8 27.2 12.3 25.6 12.3 25.6C12.3 25.6 11.3 27 10.9 26.1C9.4 22.8 12.2 19.2 15.5 16.6Z"/><path d="M15.2 15.7C11.6 17.2 7.6 18.6 4.9 16.3C4.1 15.6 5.6 14.9 5.6 14.9C5.6 14.9 4 14.2 4.8 13.6C7.6 11.4 11.8 13.2 15.2 15.7Z"/></g><circle cx="16" cy="16" r="3" fill="#fef08a"/><circle cx="16" cy="16" r="1.4" fill="#f43f5e"/></svg>`
  },
  {
    key: "svg:golden_trophy",
    label: "Trophy",
    emojiFallback: "🏆",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M9.5 6.5H22.5V13.8C22.5 17.6 19.6 20.6 16 20.6C12.4 20.6 9.5 17.6 9.5 13.8V6.5Z" fill="url(#lg-gold)" stroke="#b45309" stroke-width="1"/><path d="M9.5 8.8H5.8C5.8 12.6 7.2 15.2 10 15.8" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round"/><path d="M22.5 8.8H26.2C26.2 12.6 24.8 15.2 22 15.8" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round"/><rect x="14.2" y="20.4" width="3.6" height="4.4" fill="#d97706"/><rect x="10.2" y="24.4" width="11.6" height="3.2" rx="1.6" fill="url(#lg-gold)" stroke="#b45309" stroke-width="0.9"/><path d="M16 9.6L17 11.7L19.3 12L17.6 13.6L18 15.9L16 14.8L14 15.9L14.4 13.6L12.7 12L15 11.7L16 9.6Z" fill="#fffbeb"/></svg>`
  },
  {
    key: "svg:angel_halo",
    label: "Angel",
    emojiFallback: "😇",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="17.5" r="11.5" fill="url(#rg-face)"/><ellipse cx="16" cy="5.5" rx="8.8" ry="2.6" stroke="url(#lg-diamond)" stroke-width="2.2" fill="none"/><path d="M10.4 15.4C11.2 14.1 12.8 14.1 13.6 15.4" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><path d="M18.4 15.4C19.2 14.1 20.8 14.1 21.6 15.4" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><path d="M12.2 20.8C13.4 22.4 14.7 23.1 16 23.1C17.3 23.1 18.6 22.4 19.8 20.8" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><circle cx="9.6" cy="18.6" r="2.1" fill="url(#rg-cheek)"/><circle cx="22.4" cy="18.6" r="2.1" fill="url(#rg-cheek)"/></svg>`
  },
  {
    key: "svg:ghost_boo",
    label: "Boo",
    emojiFallback: "👻",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M6.8 15.2C6.8 9.6 10.9 5.2 16 5.2C21.1 5.2 25.2 9.6 25.2 15.2V25.6C25.2 26.6 24 27.2 23.2 26.5L21.3 24.8C20.7 24.3 19.8 24.3 19.2 24.8L17.1 26.6C16.5 27.1 15.5 27.1 14.9 26.6L12.8 24.8C12.2 24.3 11.3 24.3 10.7 24.8L8.8 26.5C8 27.2 6.8 26.6 6.8 25.6V15.2Z" fill="url(#lg-ghost)" stroke="#cbd5e1" stroke-width="0.9"/><circle cx="12.6" cy="14.2" r="2.1" fill="#1e293b"/><circle cx="19.4" cy="14.2" r="2.1" fill="#1e293b"/><circle cx="12" cy="13.5" r="0.65" fill="#ffffff"/><circle cx="18.8" cy="13.5" r="0.65" fill="#ffffff"/><ellipse cx="16" cy="19.4" rx="2.3" ry="2.6" fill="#fb7185"/></svg>`
  },
  {
    key: "love_eyes",
    label: "Adore",
    emojiFallback: "😍",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><path d="M10.8 16.1C10.5 16.1 7 13.5 7 11.1C7 9.7 8.1 8.8 9.4 8.8C10.1 8.8 10.6 9.2 10.8 9.7C11 9.2 11.5 8.8 12.2 8.8C13.5 8.8 14.6 9.7 14.6 11.1C14.6 13.5 11.1 16.1 10.8 16.1Z" fill="url(#rg-heart)"/><path d="M21.2 16.1C20.9 16.1 17.4 13.5 17.4 11.1C17.4 9.7 18.5 8.8 19.8 8.8C20.5 8.8 21 9.2 21.2 9.7C21.4 9.2 21.9 8.8 22.6 8.8C23.9 8.8 25 9.7 25 11.1C25 13.5 21.5 16.1 21.2 16.1Z" fill="url(#rg-heart)"/><path d="M10.6 18.8H21.4C20.7 22.1 18.6 24 16 24C13.4 24 11.3 22.1 10.6 18.8Z" fill="#5c2d0c"/><path d="M13 22.4C13.9 21.4 14.9 21 16 21C17.1 21 18.1 21.4 19 22.4C18.1 23.3 17.1 23.7 16 23.7C14.9 23.7 13.9 23.3 13 22.4Z" fill="#fb7185"/></svg>`
  },
  {
    key: "kiss",
    label: "Kiss",
    emojiFallback: "😘",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><circle cx="11.2" cy="13.6" r="1.9" fill="#451a03"/><circle cx="10.6" cy="12.9" r="0.65" fill="#ffffff"/><path d="M18.8 13.6C19.8 12.3 21.6 12.3 22.6 13.6" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M14.4 18.8C15.8 18.8 16.8 19.5 16.8 20.3C16.8 21.1 15.8 21.4 15.2 21.4C15.9 21.5 16.9 22 16.9 22.8C16.9 23.6 15.8 24.2 14.4 24.2" stroke="#5c2d0c" stroke-width="1.9" stroke-linecap="round"/><path d="M23.5 26.8C23.2 26.8 19.8 24.3 19.8 22.1C19.8 20.8 20.8 19.9 22 19.9C22.7 19.9 23.2 20.3 23.5 20.8C23.8 20.3 24.3 19.9 25 19.9C26.2 19.9 27.2 20.8 27.2 22.1C27.2 24.3 23.8 26.8 23.5 26.8Z" fill="url(#rg-heart)"/></svg>`
  },
  {
    key: "wow",
    label: "Wow",
    emojiFallback: "😮",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.5" ry="2.4" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.35"/><path d="M9.4 9.5C10.5 8.4 12.1 8.2 13.2 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M22.6 9.5C21.5 8.4 19.9 8.2 18.8 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="11.3" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="10.7" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="20.7" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="20.1" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="16" cy="21.4" rx="3.2" ry="4.2" fill="#5c2d0c"/><ellipse cx="16" cy="23.2" rx="1.8" ry="1.3" fill="#9a3412"/></svg>`
  },
  {
    key: "sad",
    label: "Sad",
    emojiFallback: "😢",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-sad-face)"/><ellipse cx="11.5" cy="8.5" rx="5.2" ry="2.4" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.32"/><path d="M8.8 11.2C10.2 10.9 11.7 10.2 12.8 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M23.2 11.2C21.8 10.9 20.3 10.2 19.2 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><circle cx="11.4" cy="14.2" r="1.9" fill="#451a03"/><circle cx="10.8" cy="13.5" r="0.65" fill="#ffffff"/><circle cx="20.6" cy="14.2" r="1.9" fill="#451a03"/><circle cx="20" cy="13.5" r="0.65" fill="#ffffff"/><path d="M11.6 22.2C12.8 20.4 14.3 19.6 16 19.6C17.7 19.6 19.2 20.4 20.4 22.2" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M23.2 16.4C24.7 18.8 25.5 20.4 25.5 21.8C25.5 23.4 24.4 24.6 23 24.6C21.6 24.6 20.5 23.4 20.5 21.8C20.5 20.4 21.4 18.8 23.2 16.4Z" fill="url(#lg-tear)"/><circle cx="22.1" cy="21.5" r="0.85" fill="#ffffff" fill-opacity="0.75"/></svg>`
  },
  {
    key: "angry",
    label: "Angry",
    emojiFallback: "😡",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-angry)"/><ellipse cx="11.5" cy="8.2" rx="5" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 11.4L13.6 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><path d="M23.2 11.4L18.4 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><circle cx="11.4" cy="15.2" r="1.7" fill="#450a0a"/><circle cx="20.6" cy="15.2" r="1.7" fill="#450a0a"/><path d="M11.6 22.5C12.8 20.6 14.4 19.9 16 19.9C17.6 19.9 19.2 20.6 20.4 22.5" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    key: "cool",
    label: "Cool",
    emojiFallback: "😎",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><rect x="5.8" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><rect x="17" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><path d="M14.8 13.2H17.2" stroke="#0f172a" stroke-width="2.2"/><path d="M7.6 12.2L10.6 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M18.8 12.2L21.8 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M11.4 20.6C12.8 22.4 14.5 23.1 16.4 23C18.2 22.9 19.7 22 20.8 20.4" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/></svg>`
  },
  {
    key: "star",
    label: "Star",
    emojiFallback: "⭐",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3.2L19.9 11.1L28.6 12.4L22.3 18.5L23.8 27.2L16 23.1L8.2 27.2L9.7 18.5L3.4 12.4L12.1 11.1L16 3.2Z" fill="url(#lg-gold)" stroke="#d97706" stroke-width="0.8" stroke-linejoin="round"/><path d="M16 6.2L18.4 11.2L13.6 12.8L16 6.2Z" fill="#ffffff" fill-opacity="0.45"/></svg>`
  },
  {
    key: "party",
    label: "Celebrate",
    emojiFallback: "🎉",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M16 7L17.8 12.8L23.6 14.6L17.8 16.4L16 22.2L14.2 16.4L8.4 14.6L14.2 12.8L16 7Z" fill="#fef08a"/><circle cx="23.5" cy="9.5" r="1.8" fill="#38bdf8"/><circle cx="9" cy="21.5" r="1.6" fill="#fb7185"/><circle cx="22.8" cy="22" r="1.4" fill="#6ee7b7"/></svg>`
  },
  {
    key: "clap",
    label: "Awesome",
    emojiFallback: "👏",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-mint)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M10.2 16.2L14.2 20.2L22.2 12.2" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "hundred",
    label: "100%",
    emojiFallback: "💯",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="4" width="26" height="24" rx="8" fill="url(#rg-heart)"/><text x="16" y="19.5" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="Inter,sans-serif">100</text><path d="M8 23.2H24" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  {
    key: "mindblown",
    label: "Spark",
    emojiFallback: "🤯",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><path d="M17.5 6.5L10.2 17.2H15.8L14.5 25.5L21.8 14.8H16.2L17.5 6.5Z" fill="#fef08a"/></svg>`
  },
  {
    key: "pray",
    label: "Thanks",
    emojiFallback: "🙏",
    tier: "premium",
    group: "signature",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M15.4 8.4L10.4 18.8C10 19.7 10.6 20.8 11.6 20.8H15.4V8.4Z" fill="#fde68a"/><path d="M16.6 8.4L21.6 18.8C22 19.7 21.4 20.8 20.4 20.8H16.6V8.4Z" fill="#fbbf24"/><path d="M11 22.8H21" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round"/></svg>`
  }
];

const CUSTOM_SVG_MAP = new Map(CUSTOM_SVG_REACTIONS.map((item) => [item.key, item]));

const LEGACY_PRE_PACK_KEYS = new Set([
  "heart", "laugh", "wow", "sad", "like", "fire", "love_eyes",
  "angry", "cool", "kiss", "star", "party", "clap", "hundred", "mindblown", "pray"
]);

// Grapheme segmenter for clean single-emoji extraction (supports ZWJ, skin tones, flags, keycaps)
const _graphemeSegmenter = (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function")
  ? new Intl.Segmenter("en", { granularity: "grapheme" })
  : null;

const _EMOJI_TEST_RE = /(\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)/u;

export function extractSingleEmoji(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  let segments = [];
  if (_graphemeSegmenter) {
    for (const seg of _graphemeSegmenter.segment(trimmed)) {
      const s = seg.segment.trim();
      if (s) segments.push(s);
    }
  } else {
    segments = Array.from(trimmed);
  }

  for (let i = segments.length - 1; i >= 0; i--) {
    const candidate = segments[i];
    if (_EMOJI_TEST_RE.test(candidate)) {
      return candidate.slice(0, 24);
    }
  }
  return "";
}

export function isCustomSvgReaction(key) {
  return typeof key === "string" && (CUSTOM_SVG_MAP.has(key) || isSvgEmojiPackKey(key));
}

export function getCustomSvgItem(key) {
  return CUSTOM_SVG_MAP.get(key) || getSvgEmojiItemByKey(key) || null;
}

export function normalizeReactionKey(val) {
  if (!val) return "";
  const s = String(val).trim();
  if (!s) return "";
  if (CUSTOM_SVG_MAP.has(s) || isSvgEmojiPackKey(s)) return s;
  const em = extractSingleEmoji(s);
  if (em) return em;
  return "";
}

export function getReactionUnicodeEmoji(val) {
  if (!val) return "";
  const s = String(val).trim();
  const custom = CUSTOM_SVG_MAP.get(s);
  if (custom) return custom.emojiFallback || "✨";
  const svgPackItem = getSvgEmojiItemByKey(s);
  if (svgPackItem) return svgPackItem.char || "✨";
  const em = extractSingleEmoji(s);
  return em || "❤️";
}

export function getReactionLabel(key) {
  const custom = CUSTOM_SVG_MAP.get(key);
  if (custom) return custom.label;
  const svgPackItem = getSvgEmojiItemByKey(key);
  if (svgPackItem) return svgPackItem.label;
  return key || "React";
}

/**
 * Renders either a handcrafted Custom SVG reaction, an Iconify CDN SVG pack reaction
 * (e.g. fluent-emoji:red-heart), OR a standard Unicode emoji styled with the active
 * Reaction Emoji Pack (Meta/Facebook by default, or Apple iOS, Android Google Noto,
 * Twitter/X, OpenMoji, or System Native).
 */
export function renderReactionVisual(key, opts = {}) {
  const norm = normalizeReactionKey(key);
  const custom = CUSTOM_SVG_MAP.get(norm);
  if (custom) {
    const cls = opts.extraClass ? `react-svg-glyph ${opts.extraClass}` : "react-svg-glyph";
    return `<span class="${cls}" aria-hidden="true">${custom.svg}</span>`;
  }

  const svgPackItem = getSvgEmojiItemByKey(norm);
  if (svgPackItem) {
    const cls = opts.extraClass ? `react-svg-glyph react-fluent-glyph ${opts.extraClass}` : "react-svg-glyph react-fluent-glyph";
    const loadingAttr = opts.eager ? "eager" : "lazy";
    const altUrl = `https://api.unisvg.com/${svgPackItem.prefix}/${svgPackItem.name}.svg`;
    const cachedUrl = getCachedSvgEmojiUrl(svgPackItem.url);
    return `<span class="${cls}" aria-hidden="true"><img class="react-pack-img" src="${escapeAttr(cachedUrl)}" data-svg-url="${escapeAttr(svgPackItem.url)}" data-alt-src="${escapeAttr(altUrl)}" alt="${escapeAttr(svgPackItem.char)}" aria-label="${escapeAttr(svgPackItem.label)}" loading="${loadingAttr}" decoding="async" draggable="false" onerror="window.__nbReactImgErr&&window.__nbReactImgErr(this)"></span>`;
  }

  if (norm.startsWith("cemoji:")) {
    const cId = norm.slice(7).trim().toLowerCase();
    const entry = getCustomEmojiEntry(cId);
    const cls = opts.extraClass ? `react-svg-glyph react-cemoji-glyph ${opts.extraClass}` : "react-svg-glyph react-cemoji-glyph";
    const loadingAttr = opts.eager ? "eager" : "lazy";
    const src = (entry && entry.dataUrl)
      ? entry.dataUrl
      : "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    if (!entry || !entry.dataUrl) {
      requestCustomEmojiDataUrl(cId);
    }
    const lbl = (entry && entry.label) || "Custom Emoji";
    return `<span class="${cls}" aria-hidden="true"><img class="react-pack-img nb-custom-sticker-emoji" data-cemoji-id="${escapeAttr(cId)}" src="${escapeAttr(src)}" alt="⭐" aria-label="${escapeAttr(lbl)}" loading="${loadingAttr}" decoding="async" draggable="false"></span>`;
  }

  const emoji = norm || "❤️";
  const cls = opts.extraClass ? `react-emoji-glyph ${opts.extraClass}` : "react-emoji-glyph";
  const pack = (opts.packKey && FALLBACK_EMOJI_PACKS[opts.packKey])
    ? FALLBACK_EMOJI_PACKS[opts.packKey]
    : (_resolveEmojiPackFn ? _resolveEmojiPackFn() : FALLBACK_EMOJI_PACKS.facebook);

  if (!pack || !pack.baseUrl) {
    return `<span class="${cls} is-native" aria-hidden="true">${emoji}</span>`;
  }

  const strippedCode = graphemeToHex(emoji, true, pack.upper, pack.pad4);
  const fullCode = graphemeToHex(emoji, false, pack.upper, pack.pad4);
  const primaryCode = pack.ext === ".svg" ? strippedCode : fullCode;
  const altCode = primaryCode === strippedCode ? fullCode : strippedCode;

  const primaryUrl = `${pack.baseUrl}${primaryCode}${pack.ext}`;
  const altUrl = altCode && altCode !== primaryCode ? `${pack.baseUrl}${altCode}${pack.ext}` : "";
  const loadingAttr = opts.eager ? "eager" : "lazy";

  return `<span class="${cls}" aria-hidden="true"><img class="react-pack-img" src="${escapeAttr(primaryUrl)}"${altUrl ? ` data-alt-src="${escapeAttr(altUrl)}"` : ""} alt="${escapeAttr(emoji)}" loading="${loadingAttr}" decoding="async" draggable="false" onerror="window.__nbReactImgErr&&window.__nbReactImgErr(this)"></span>`;
}

export function getReactionSvg(key) {
  return renderReactionVisual(key);
}

const REACTION_TINT_MAP = new Map([
  // Custom SVGs
  ["heart", "#ef4444"],
  ["svg:love_crystal", "#38bdf8"],
  ["svg:love_flame", "#f97316"],
  ["svg:love_wings", "#60a5fa"],
  ["svg:love_double", "#ec4899"],
  ["svg:love_crown", "#f59e0b"],
  ["svg:love_neon", "#a855f7"],
  ["svg:love_bloom", "#f472b6"],
  ["svg:love_infinity", "#8b5cf6"],
  ["svg:love_arrow", "#fb7185"],
  ["svg:love_sparkle", "#e879f9"],
  ["svg:nebula_heart", "#7c3aed"],
  ["laugh", "#f59e0b"],
  ["like", "#3b82f6"],
  ["fire", "#f97316"],
  ["svg:royal_crown", "#f59e0b"],
  ["svg:diamond_gem", "#38bdf8"],
  ["svg:neon_bolt", "#eab308"],
  ["svg:sakura_bloom", "#f472b6"],
  ["svg:golden_trophy", "#f59e0b"],
  ["svg:angel_halo", "#eab308"],
  ["svg:ghost_boo", "#6366f1"],
  ["love_eyes", "#f43f5e"],
  ["kiss", "#ec4899"],
  ["wow", "#f59e0b"],
  ["sad", "#3b82f6"],
  ["angry", "#ef4444"],
  ["cool", "#06b6d4"],
  ["star", "#eab308"],
  ["party", "#a855f7"],
  ["clap", "#f59e0b"],
  ["hundred", "#ef4444"],
  ["mindblown", "#f97316"],
  ["pray", "#6366f1"],
  // Red / Crimson / Love
  ["❤️", "#ef4444"], ["❤", "#ef4444"], ["♥️", "#ef4444"], ["❤️‍🔥", "#f97316"],
  ["💔", "#e11d48"], ["❣️", "#f43f5e"], ["🌹", "#e11d48"], ["💋", "#e11d48"],
  ["💯", "#ef4444"], ["😡", "#ef4444"], ["🤬", "#dc2626"], ["😠", "#ef4444"],
  ["😈", "#8b5cf6"], ["👿", "#7c3aed"], ["🍎", "#ef4444"], ["🍓", "#f43f5e"],
  ["🍒", "#e11d48"], ["🚨", "#ef4444"], ["❗", "#ef4444"], ["❌", "#ef4444"],
  // Pink / Rose / Cute
  ["🩷", "#ec4899"], ["💖", "#ec4899"], ["💘", "#f43f5e"], ["💝", "#ec4899"],
  ["💗", "#f472b6"], ["💓", "#ec4899"], ["💞", "#f472b6"], ["💕", "#ec4899"],
  ["😍", "#f43f5e"], ["🥰", "#ec4899"], ["😘", "#ec4899"], ["😚", "#f472b6"],
  ["🌸", "#f472b6"], ["🌺", "#ec4899"], ["🌷", "#f472b6"], ["🎀", "#ec4899"],
  ["🫶", "#f43f5e"], ["🥹", "#ec4899"],
  // Orange / Flame / Warm
  ["🔥", "#f97316"], ["🧡", "#f97316"], ["🤯", "#f97316"], ["🎃", "#f97316"],
  ["🦊", "#f97316"], ["🐯", "#f97316"], ["🦁", "#f59e0b"], ["☀️", "#f59e0b"],
  ["🌅", "#f97316"], ["💥", "#f97316"], ["🌶️", "#ef4444"],
  // Yellow / Gold / Joy / Hands
  ["😂", "#f59e0b"], ["🤣", "#f59e0b"], ["😊", "#f59e0b"], ["😁", "#f59e0b"],
  ["😄", "#f59e0b"], ["😃", "#f59e0b"], ["😀", "#f59e0b"], ["😆", "#f59e0b"],
  ["😅", "#f59e0b"], ["😉", "#f59e0b"], ["😋", "#f59e0b"], ["😎", "#0ea5e9"],
  ["🤩", "#f59e0b"], ["🥳", "#a855f7"], ["😮", "#f59e0b"], ["😲", "#f59e0b"],
  ["😱", "#3b82f6"], ["🤔", "#f59e0b"], ["😏", "#f59e0b"], ["🙃", "#f59e0b"],
  ["💛", "#eab308"], ["⭐", "#eab308"], ["🌟", "#eab308"], ["✨", "#eab308"],
  ["👑", "#f59e0b"], ["🏆", "#f59e0b"], ["⚡", "#eab308"], ["🎉", "#a855f7"],
  ["🎊", "#ec4899"], ["👍", "#3b82f6"], ["👎", "#64748b"], ["👏", "#f59e0b"],
  ["🙌", "#f59e0b"], ["🙏", "#6366f1"], ["🤝", "#f59e0b"], ["👌", "#f59e0b"],
  ["✌️", "#f59e0b"], ["🫡", "#10b981"], ["💪", "#f59e0b"],
  // Blue / Cyan / Sad / Ice
  ["😢", "#3b82f6"], ["😭", "#3b82f6"], ["😔", "#6366f1"], ["😞", "#64748b"],
  ["🥺", "#60a5fa"], ["💙", "#3b82f6"], ["🩵", "#06b6d4"], ["💎", "#06b6d4"],
  ["❄️", "#0ea5e9"], ["🥶", "#0ea5e9"], ["💧", "#3b82f6"], ["🌊", "#0284c7"],
  ["🦋", "#3b82f6"], ["🧢", "#3b82f6"], ["🌍", "#0ea5e9"],
  // Purple / Violet / Cosmic
  ["💜", "#8b5cf6"], ["🔮", "#8b5cf6"], ["🦄", "#a855f7"], ["👾", "#8b5cf6"],
  ["🌌", "#6366f1"], ["🍇", "#8b5cf6"], ["🪻", "#8b5cf6"],
  // Green / Emerald / Nature
  ["💚", "#10b981"], ["🍀", "#10b981"], ["🌿", "#10b981"], ["🌱", "#22c55e"],
  ["🐸", "#22c55e"], ["✅", "#10b981"], ["🤑", "#10b981"], ["🤢", "#22c55e"],
  ["🤮", "#22c55e"], ["💸", "#10b981"], ["🌵", "#10b981"],
  // Monochrome (White / Black / Dark) -> Balanced cool indigo-slate tint so both 🤍 & 🖤 stand out cleanly
  ["🤍", "#6366f1"], ["🖤", "#64748b"], ["🩶", "#64748b"], ["🤎", "#b45309"],
  ["💀", "#6366f1"], ["☠️", "#6366f1"], ["👻", "#6366f1"], ["🕶️", "#64748b"],
  ["🕷️", "#64748b"], ["🌑", "#6366f1"], ["🌙", "#6366f1"], ["☁️", "#60a5fa"]
]);

const REACTION_FALLBACK_TINTS = [
  "#ef4444", "#f97316", "#f59e0b", "#10b981",
  "#0ea5e9", "#3b82f6", "#8b5cf6", "#ec4899"
];

export function getReactionPillTint(key) {
  const norm = normalizeReactionKey(key);
  if (REACTION_TINT_MAP.has(norm)) return REACTION_TINT_MAP.get(norm);
  const svgPackItem = getSvgEmojiItemByKey(norm);
  if (svgPackItem && svgPackItem.char) {
    if (REACTION_TINT_MAP.has(svgPackItem.char)) return REACTION_TINT_MAP.get(svgPackItem.char);
    const strippedChar = svgPackItem.char.replace(/\uFE0F/g, "");
    if (REACTION_TINT_MAP.has(strippedChar)) return REACTION_TINT_MAP.get(strippedChar);
  }
  const stripped = norm.replace(/\uFE0F/g, "");
  if (REACTION_TINT_MAP.has(stripped)) return REACTION_TINT_MAP.get(stripped);
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = ((hash << 5) - hash + norm.charCodeAt(i)) | 0;
  }
  return REACTION_FALLBACK_TINTS[Math.abs(hash) % REACTION_FALLBACK_TINTS.length];
}

export function initNiribiliReactions(deps) {
  const {
    state,
    db,
    els,
    SAVED_CHAT_UID,
    toggleReaction,
    showToast,
    gentleHaptic,
    formatSharedContactPreview,
    getReactionEmojiPackConfig
  } = deps;

  if (typeof getReactionEmojiPackConfig === "function") {
    _resolveEmojiPackFn = () => getReactionEmojiPackConfig() || FALLBACK_EMOJI_PACKS.facebook;
  }

  const PREMIUM_BADGES = new Set(["founder", "queen", "founders_queen", "premium", "og"]);
  const MAX_RECENT_REACTIONS = 24;
  const LAST_REACT_TAB_KEY = "niribili_react_last_tab_v1";
  const LAST_REACT_SVG_PACK_KEY = "niribili_react_last_svg_pack_v1";

  function loadSavedReactTab() {
    try {
      const v = localStorage.getItem(LAST_REACT_TAB_KEY);
      if (v === "emojis" || v === "svgs" || v === "stickers") return v;
    } catch {}
    return "emojis";
  }

  function loadSavedReactSvgPack() {
    try {
      const v = localStorage.getItem(LAST_REACT_SVG_PACK_KEY);
      if (v) return v;
    } catch {}
    return (SVG_EMOJI_PACKS[0] && SVG_EMOJI_PACKS[0].id) || "fluent";
  }

  // Picker state
  let activeTab = loadSavedReactTab(); // "emojis" | "svgs" | "stickers"
  let activeSvgPackId = loadSavedReactSvgPack();
  let activeDockCat = "recent";
  let searchMode = false;
  let searchQuery = "";
  let selectedSlotIndex = 0; // 0..5 during Customize mode
  let recentReactions = [];
  let draftQuickReactions = null;
  let categoryObserver = null;
  let scrollSpyRaf = null;
  let lastOpenedMsg = null;

  // DOM refs
  const tabsWrapEl = document.getElementById("reaction-tabs");
  const tabEmojisBtn = document.getElementById("reaction-tab-emojis");
  const tabSvgsBtn = document.getElementById("reaction-tab-svgs");
  const tabStickersBtn = document.getElementById("reaction-tab-stickers");
  const btnSearchToggle = document.getElementById("btn-reaction-search");
  const searchWrapEl = document.getElementById("reaction-search-wrap");
  const searchInputEl = document.getElementById("reaction-search-input");
  const sheetCardEl = els.reactionPickerModal ? els.reactionPickerModal.querySelector(".reaction-sheet-card") : null;
  const customizeTray = document.getElementById("reaction-customize-tray");
  const customizeSlotsEl = document.getElementById("reaction-customize-slots");
  const btnCancelCustomize = document.getElementById("btn-cancel-customize-react");
  const svgPackBarEl = document.getElementById("reaction-svg-pack-bar");
  const pickerScrollEl = document.getElementById("reaction-picker-scroll");
  const catDockEl = document.getElementById("reaction-cat-dock");

  function hasPremiumSvgAccess() {
    if (state.mode === "demo") return true;
    if (state.isOwner) return true;
    const uid = state.user && state.user.uid;
    if (uid && typeof window.getUserBadgeInfo === "function") {
      try {
        const info = window.getUserBadgeInfo(uid);
        if (info && (PREMIUM_BADGES.has(info.badge) || info.svgReactions === true)) return true;
      } catch (_) {}
    }
    return false;
  }

  function hasCustomEmojiProAccess() {
    if (typeof window.hasCustomEmojiPro === "function") {
      return Boolean(window.hasCustomEmojiPro());
    }
    if (state.mode === "demo" || state.isOwner) return true;
    return Boolean(state.customEmojiPro);
  }

  function isReactionLocked(key) {
    const norm = normalizeReactionKey(key);
    if (norm.startsWith("cemoji:")) {
      return !hasCustomEmojiProAccess();
    }
    const custom = CUSTOM_SVG_MAP.get(norm);
    if (!custom) return false;
    if (custom.tier !== "premium") return false;
    return !hasPremiumSvgAccess();
  }

  async function loadSavedReactionPrefs() {
    try {
      const migratedFlag = await db.meta.get("quickReactionsMigratedToPackV1");
      const savedReacts = await db.meta.get("quickReactions");

      if (savedReacts && Array.isArray(savedReacts.value) && savedReacts.value.length > 0) {
        const rawVals = savedReacts.value.map((k) => String(k || "").trim()).filter(Boolean);
        // One-time seamless migration if user still has the legacy pre-upgrade all-SVG defaults
        const isAllLegacyPreUpgrade =
          !migratedFlag &&
          rawVals.length > 0 &&
          rawVals.every((k) => LEGACY_PRE_PACK_KEYS.has(k));

        if (isAllLegacyPreUpgrade) {
          state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
          await db.meta.put({ key: "quickReactions", value: [...DEFAULT_QUICK_REACTIONS] });
          await db.meta.put({ key: "quickReactionsMigratedToPackV1", value: true });
        } else {
          const cleaned = rawVals
            .map((k) => normalizeReactionKey(k))
            .filter(Boolean)
            .slice(0, 6);
          while (cleaned.length < 6) {
            const fallback = DEFAULT_QUICK_REACTIONS.find((d) => !cleaned.includes(d)) || "❤️";
            cleaned.push(fallback);
          }
          state.quickReactions = cleaned;
          if (!migratedFlag) {
            await db.meta.put({ key: "quickReactionsMigratedToPackV1", value: true });
          }
        }
      } else {
        state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
        if (!migratedFlag) {
          await db.meta.put({ key: "quickReactionsMigratedToPackV1", value: true });
        }
      }
    } catch (_) {
      state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
    }

    try {
      const savedRecent = await db.meta.get("recentReactions");
      if (savedRecent && Array.isArray(savedRecent.value) && savedRecent.value.length > 0) {
        recentReactions = savedRecent.value
          .map((k) => normalizeReactionKey(k))
          .filter(Boolean)
          .slice(0, MAX_RECENT_REACTIONS);
      } else {
        recentReactions = [...INITIAL_FREQUENT_EMOJIS];
      }
    } catch (_) {
      recentReactions = [...INITIAL_FREQUENT_EMOJIS];
    }
  }

  async function recordRecentReaction(key) {
    const norm = normalizeReactionKey(key);
    if (!norm) return;
    recentReactions = [norm, ...recentReactions.filter((k) => k !== norm)].slice(0, MAX_RECENT_REACTIONS);
    try {
      await db.meta.put({ key: "recentReactions", value: [...recentReactions] });
    } catch (_) {}
  }

  function getActiveQuickReactions() {
    const raw = Array.isArray(state.quickReactions) && state.quickReactions.length === 6
      ? state.quickReactions
      : DEFAULT_QUICK_REACTIONS;
    return raw.map((k) => {
      const norm = normalizeReactionKey(k) || "❤️";
      return {
        key: norm,
        label: getReactionLabel(norm),
        isSvg: isCustomSvgReaction(norm)
      };
    });
  }

  function formatReactionRichToken(emojiVal) {
    const norm = normalizeReactionKey(emojiVal);
    if (!norm) return "❤️";
    if (norm.startsWith("cemoji:")) {
      const cId = norm.slice(7).trim().toLowerCase();
      return cId ? encodeCustomEmojiToken(cId) : "⭐";
    }
    const svgItem = getSvgEmojiItemByKey(norm);
    if (svgItem && svgItem.char) {
      return encodeSvgEmojiChar(svgItem.char);
    }
    return getReactionUnicodeEmoji(norm) || "❤️";
  }

  function formatReactionNotifBody(emojiVal, msg, opts = {}) {
    const em = (opts && opts.rich)
      ? formatReactionRichToken(emojiVal)
      : (getReactionUnicodeEmoji(emojiVal) || "❤️");
    if (!msg) return `Reacted ${em} to your message`;
    if (msg.type === "sticker" || msg.stickerData) {
      return `Reacted ${em} to your sticker`;
    }
    if (msg.type === "voice" || msg.mediaType === "voice") {
      return `Reacted ${em} to your voice note`;
    }
    if (msg.type === "image" || msg.mediaType === "image" || msg.imageUrl) {
      return `Reacted ${em} to your photo`;
    }
    const rawText = (typeof formatSharedContactPreview === "function"
      ? formatSharedContactPreview(msg.text || "")
      : String(msg.text || "")).trim();
    if (!rawText) return `Reacted ${em} to your message`;
    const snippet = rawText.length > 48 ? (rawText.slice(0, 48).trim() + "…") : rawText;
    return `Reacted ${em} to your message: "${snippet}"`;
  }

  function formatReactionChatListPreview(emojiVal, msg, opts = {}) {
    const em = formatReactionRichToken(emojiVal);
    const targetNoun = (msg && (msg.type === "sticker" || msg.stickerData))
      ? "sticker"
      : ((msg && (msg.type === "voice" || msg.mediaType === "voice"))
        ? "voice note"
        : ((msg && (msg.type === "image" || msg.mediaType === "image" || msg.imageUrl)) ? "photo" : "message"));
    if (opts.byMe) {
      return `You reacted ${em} to a ${targetNoun}`;
    }
    if (opts.isGroup) {
      const who = opts.reactorName || "Someone";
      return opts.isMyMessage
        ? `${who} reacted ${em} to your ${targetNoun}`
        : `${who} reacted ${em} to a ${targetNoun}`;
    }
    return opts.isMyMessage
      ? `Reacted ${em} to your ${targetNoun}`
      : `Reacted ${em} to a ${targetNoun}`;
  }

  /* =========================================================================
     FLOATING QUICK REACTION BAR (Uses Active Reaction Emoji Pack — Meta Default)
     ========================================================================= */
  function closeFloatingReactionBar() {
    if (!state.activeActionMsg && els.floatingReactBar.classList.contains("hidden") && els.msgBottomBar.classList.contains("hidden")) {
      return;
    }
    els.floatingReactBar.classList.add("hidden");
    els.floatingReactBackdrop.classList.add("hidden");
    els.msgBottomBar.classList.add("hidden");
    els.floatingReactBar.innerHTML = "";
    state.activeActionMsg = null;
    document.querySelectorAll(".msg-bubble.msg-selected").forEach((el) => el.classList.remove("msg-selected"));
  }

  function openFloatingReactionBar(msg, anchorEl, showBottomActions = false, isOwn = false) {
    closeFloatingReactionBar();
    if (!msg) return;

    const isUnsent = Boolean(msg.unsent);
    if (isUnsent && !showBottomActions) return;

    state.activeActionMsg = msg;
    if (anchorEl) anchorEl.classList.add("msg-selected");
    els.floatingReactBackdrop.classList.remove("hidden");

    if (!isUnsent && anchorEl) {
      const myCurrentKey = msg.reactions && state.user ? normalizeReactionKey(msg.reactions[state.user.uid]) : "";
      const quickList = getActiveQuickReactions();
      els.floatingReactBar.innerHTML = "";

      quickList.forEach((item, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "floating-react-btn" + (myCurrentKey === item.key ? " selected" : "") + (item.isSvg ? " is-svg" : "");
        b.title = item.label;
        b.setAttribute("aria-label", item.label);
        b.style.animationDelay = `${idx * 24}ms`;
        b.innerHTML = renderReactionVisual(item.key, { eager: true });
        b.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (typeof gentleHaptic === "function") gentleHaptic();
          closeFloatingReactionBar();
          await recordRecentReaction(item.key);
          await toggleReaction(msg, item.key);
        });
        els.floatingReactBar.appendChild(b);
      });

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "floating-react-plus";
      plusBtn.title = "All emojis & Custom SVGs";
      plusBtn.setAttribute("aria-label", "More reactions");
      plusBtn.style.animationDelay = `${quickList.length * 24}ms`;
      plusBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
      plusBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeFloatingReactionBar();
        openReactionPickerModal(msg);
      });
      els.floatingReactBar.appendChild(plusBtn);

      els.floatingReactBar.style.left = "0px";
      els.floatingReactBar.style.right = "auto";
      els.floatingReactBar.classList.remove("hidden");

      const rect = anchorEl.getBoundingClientRect();
      const barW = Math.min(window.innerWidth - 16, Math.max(els.floatingReactBar.offsetWidth, els.floatingReactBar.scrollWidth));
      const barH = els.floatingReactBar.offsetHeight;
      const pad = 8;

      let left = isOwn ? (rect.right - barW) : rect.left;
      left = Math.max(pad, Math.min(left, window.innerWidth - barW - pad));

      let top = rect.top - barH - 10;
      if (top < 66) {
        top = rect.bottom + 10;
      }

      els.floatingReactBar.style.left = `${Math.round(left)}px`;
      els.floatingReactBar.style.top = `${Math.round(top)}px`;
    }

    if (showBottomActions) {
      const isSavedChat = msg.chatUid === SAVED_CHAT_UID;
      const isSticker = msg.type === "sticker" || msg.mediaType === "sticker";
      els.btnMsgReply.classList.toggle("hidden", isUnsent);
      els.btnMsgForward.classList.toggle("hidden", isUnsent);
      els.btnMsgSave.classList.toggle("hidden", isUnsent || isSavedChat || isOwn);
      els.btnMsgCopy.classList.toggle("hidden", isUnsent || isSticker);
      els.btnMsgPin.classList.toggle("hidden", isUnsent);
      els.labelMsgPin.textContent = msg.pinned ? "Unpin" : "Pin";
      els.btnMsgEdit.classList.toggle("hidden", !isOwn || isUnsent || isSticker);
      els.btnMsgUnsend.classList.toggle("hidden", !isOwn || isUnsent || isSavedChat);
      els.btnMsgDeleteMe.classList.remove("hidden");
      els.msgBottomBar.classList.remove("hidden");
    }
  }

  /* =========================================================================
     COMPACT WHATSAPP-STYLE REACTION PICKER SHEET
     ========================================================================= */
  function teardownObserver() {
    if (categoryObserver) {
      categoryObserver.disconnect();
      categoryObserver = null;
    }
  }

  function setSearchMode(enabled) {
    searchMode = Boolean(enabled);
    if (!searchMode) searchQuery = "";
    if (searchMode && activeTab === "stickers") {
      activeTab = "emojis";
    }
    if (searchWrapEl) searchWrapEl.classList.toggle("hidden", !searchMode);
    if (tabsWrapEl) tabsWrapEl.classList.toggle("hidden", searchMode);
    if (btnSearchToggle) btnSearchToggle.classList.toggle("is-active", searchMode);
    if (searchInputEl) {
      if (searchMode) {
        searchInputEl.placeholder = activeTab === "svgs"
          ? "Search Custom SVGs & Fluent…"
          : "Search emojis (love, laugh, fire…)";
        searchInputEl.setAttribute("aria-label", activeTab === "svgs" ? "Search Custom SVGs" : "Search emojis");
        searchInputEl.value = searchQuery;
        requestAnimationFrame(() => searchInputEl.focus());
      } else {
        searchInputEl.value = "";
        searchInputEl.blur();
      }
    }
    renderReactionPickerSheet();
  }

  function openReactionPickerModal(msg, opts = {}) {
    state.activeActionMsg = msg || null;
    lastOpenedMsg = msg || null;
    state.customizingReactions = Boolean(opts.customize);
    draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
    selectedSlotIndex = 0;
    searchMode = false;
    searchQuery = "";
    activeDockCat = "recent";
    if (searchWrapEl) searchWrapEl.classList.add("hidden");
    if (tabsWrapEl) tabsWrapEl.classList.remove("hidden");
    if (btnSearchToggle) btnSearchToggle.classList.remove("is-active");
    if (searchInputEl) searchInputEl.value = "";

    els.reactionPickerModal.classList.remove("hidden");
    renderReactionPickerSheet();
    if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
    requestAnimationFrame(() => {
      if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
      updateDockActiveHighlight("recent");
    });
  }

  function closeReactionPickerModal() {
    teardownObserver();
    els.reactionPickerModal.classList.add("hidden");
    if (sheetCardEl) sheetCardEl.classList.remove("is-customizing");
    state.customizingReactions = false;
    state.activeActionMsg = null;
    draftQuickReactions = null;
    searchMode = false;
    searchQuery = "";
    if (searchInputEl) {
      searchInputEl.blur();
      searchInputEl.value = "";
    }
  }

  function buildCustomizeCornerBtnHtml() {
    return `<button type="button" class="react-corner-customize-btn" data-action="customize" title="Customize default 6 reactions">
      <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="4" y1="7" x2="20" y2="7"></line>
        <line x1="4" y1="17" x2="20" y2="17"></line>
        <circle cx="9" cy="7" r="2.2" fill="currentColor"></circle>
        <circle cx="15" cy="17" r="2.2" fill="currentColor"></circle>
      </svg>
      <span>Customize</span>
    </button>`;
  }

  function buildDefaultReactionsBlockHtml(myCurrentKey) {
    const quickItems = getActiveQuickReactions();
    return `
      <div class="react-sec-block react-default-block" data-sec-cat="recent">
        <div class="react-sec-head">
          <span class="react-sec-title">Default reactions</span>
          ${buildCustomizeCornerBtnHtml()}
        </div>
        <div class="react-default-strip">
          ${quickItems.map((item) => {
            const isSel = myCurrentKey === item.key;
            return `<button type="button" class="react-emoji-btn react-default-item${isSel ? " is-active" : ""}" data-react-key="${escapeAttr(item.key)}" title="${escapeAttr(item.label)}" aria-label="${escapeAttr(item.label)}">${renderReactionVisual(item.key, { eager: true })}</button>`;
          }).join("")}
        </div>
      </div>`;
  }

  function syncCustomizeModeInDom(customizing) {
    const msg = state.activeActionMsg || lastOpenedMsg;
    const myCurrentKey = msg && msg.reactions && state.user
      ? normalizeReactionKey(msg.reactions[state.user.uid])
      : "";

    if (sheetCardEl) {
      sheetCardEl.classList.toggle("is-customizing", Boolean(customizing));
    }
    if (els.reactionCustomizeFooter) {
      els.reactionCustomizeFooter.classList.toggle("hidden", !customizing);
    }
    if (customizeTray) {
      customizeTray.classList.toggle("hidden", !customizing);
      if (customizing) renderCustomizeSlots(false);
    }

    if (!els.reactionPickerGrid) return;

    if (activeTab === "emojis" && !searchQuery.trim()) {
      const existingDefault = els.reactionPickerGrid.querySelector(".react-default-block");
      if (customizing) {
        if (existingDefault) existingDefault.remove();
      } else {
        const tmp = document.createElement("div");
        tmp.innerHTML = buildDefaultReactionsBlockHtml(myCurrentKey).trim();
        const newBlock = tmp.firstElementChild;
        if (existingDefault) {
          existingDefault.replaceWith(newBlock);
        } else {
          els.reactionPickerGrid.insertAdjacentElement("afterbegin", newBlock);
        }
      }
    } else if (activeTab === "svgs" && !searchQuery.trim()) {
      const head = els.reactionPickerGrid.querySelector(".react-svg-section-head");
      if (head) {
        const existingBtn = head.querySelector(".react-corner-customize-btn");
        if (customizing) {
          if (existingBtn) existingBtn.remove();
        } else if (!existingBtn) {
          head.insertAdjacentHTML("beforeend", buildCustomizeCornerBtnHtml());
        }
      }
    }

    if (customizing) {
      updateSlotBadgesInDom();
    } else {
      // O(active) cleanup instead of scanning 1,500+ emoji DOM nodes
      els.reactionPickerGrid.querySelectorAll(".is-active, .active-slot").forEach((btn) => {
        btn.classList.remove("is-active", "active-slot");
        const badge = btn.querySelector(".reaction-slot-badge");
        if (badge) badge.remove();
      });
      els.reactionPickerGrid.querySelectorAll(".reaction-slot-badge").forEach((b) => b.remove());
      if (myCurrentKey) {
        const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(myCurrentKey) : myCurrentKey.replace(/"/g, '\\"');
        els.reactionPickerGrid.querySelectorAll(`[data-react-key="${escaped}"]`).forEach((btn) => {
          btn.classList.add(btn.classList.contains("reaction-grid-item") ? "active-slot" : "is-active");
        });
      }
    }
  }

  function toggleCustomizeMode(forceState) {
    const next = typeof forceState === "boolean" ? forceState : !state.customizingReactions;
    state.customizingReactions = next;
    if (next) {
      draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
      selectedSlotIndex = 0;
    } else {
      draftQuickReactions = null;
    }
    syncCustomizeModeInDom(next);
  }

  async function handlePickedReaction(key) {
    const norm = normalizeReactionKey(key);
    if (!norm) return;

    if (isReactionLocked(norm)) {
      if (typeof gentleHaptic === "function") gentleHaptic();
      if (norm.startsWith("cemoji:")) {
        showToast("Custom Emoji Reactions is a PRO feature — ask Admin to unlock ✦");
      } else {
        showToast("Premium Custom SVG — Request Premium access to unlock ✦");
      }
      return;
    }

    if (state.customizingReactions) {
      if (!Array.isArray(draftQuickReactions) || draftQuickReactions.length !== 6) {
        draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
      }
      const existingIdx = draftQuickReactions.indexOf(norm);
      if (existingIdx !== -1 && existingIdx !== selectedSlotIndex) {
        const prev = draftQuickReactions[selectedSlotIndex];
        draftQuickReactions[selectedSlotIndex] = norm;
        draftQuickReactions[existingIdx] = prev;
      } else {
        draftQuickReactions[selectedSlotIndex] = norm;
      }
      if (typeof gentleHaptic === "function") gentleHaptic();
      selectedSlotIndex = (selectedSlotIndex + 1) % 6;
      renderCustomizeSlots(true);
      updateSlotBadgesInDom();
      recordRecentReaction(norm).catch(() => {});
      return;
    }

    const targetMsg = state.activeActionMsg || lastOpenedMsg;
    if (typeof gentleHaptic === "function") gentleHaptic();
    closeReactionPickerModal();
    recordRecentReaction(norm).catch(() => {});
    if (targetMsg) {
      await toggleReaction(targetMsg, norm);
    }
  }

  function renderCustomizeSlots(animateSlot = false) {
    if (!customizeSlotsEl) return;
    const slots = Array.isArray(draftQuickReactions) && draftQuickReactions.length === 6
      ? draftQuickReactions
      : getActiveQuickReactions().map((i) => i.key);

    // Build 6 slot buttons once, then patch in-place so existing <img> nodes aren't torn down on every tap
    if (customizeSlotsEl.childElementCount !== 6) {
      customizeSlotsEl.innerHTML = "";
      for (let idx = 0; idx < 6; idx++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "react-slot-btn";
        btn.dataset.slotIdx = String(idx);
        btn.innerHTML = `<span class="react-slot-vis"></span><span class="react-slot-num">${idx + 1}</span>`;
        btn.addEventListener("click", () => {
          selectedSlotIndex = idx;
          renderCustomizeSlots(false);
        });
        customizeSlotsEl.appendChild(btn);
      }
    }

    const updatedIdx = (selectedSlotIndex + 5) % 6;
    const children = customizeSlotsEl.children;
    for (let idx = 0; idx < 6; idx++) {
      const btn = children[idx];
      const key = slots[idx];
      const isTarget = idx === selectedSlotIndex;
      btn.classList.toggle("is-target", isTarget);
      if (animateSlot && idx === updatedIdx) {
        btn.classList.remove("just-updated");
        void btn.offsetWidth;
        btn.classList.add("just-updated");
      } else {
        btn.classList.remove("just-updated");
      }
      if (btn.dataset.slotKey !== key) {
        btn.dataset.slotKey = key;
        btn.setAttribute("aria-label", `Slot ${idx + 1}: ${getReactionLabel(key)}`);
        const vis = btn.querySelector(".react-slot-vis");
        if (vis) vis.innerHTML = renderReactionVisual(key, { eager: true });
      }
    }
  }

  // Ultra-fast O(6) in-place badge update during Customize mode (never scans all 1,500+ emoji nodes!)
  function updateSlotBadgesInDom() {
    if (!els.reactionPickerGrid) return;
    const activeSlots = Array.isArray(draftQuickReactions)
      ? draftQuickReactions
      : getActiveQuickReactions().map((i) => i.key);

    // Clear only previously highlighted elements
    els.reactionPickerGrid.querySelectorAll(".is-active, .active-slot").forEach((btn) => {
      const key = btn.getAttribute("data-react-key");
      if (activeSlots.indexOf(key) === -1) {
        btn.classList.remove("is-active", "active-slot");
        const badge = btn.querySelector(".reaction-slot-badge");
        if (badge) badge.remove();
      }
    });

    // Apply badges strictly to the 6 active slot keys
    for (let idx = 0; idx < activeSlots.length; idx++) {
      const key = activeSlots[idx];
      if (!key) continue;
      const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(key) : key.replace(/"/g, '\\"');
      els.reactionPickerGrid.querySelectorAll(`[data-react-key="${escaped}"]`).forEach((btn) => {
        const isSvgCard = btn.classList.contains("reaction-grid-item");
        btn.classList.add(isSvgCard ? "active-slot" : "is-active");
        let badge = btn.querySelector(".reaction-slot-badge");
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "reaction-slot-badge";
          btn.appendChild(badge);
        }
        badge.textContent = String(idx + 1);
      });
    }
  }

  function buildEmojiButtonHtml(emoji, myCurrentKey, activeSlots, customizing, eager = false) {
    const slotIdx = customizing ? activeSlots.indexOf(emoji) : -1;
    const isSelected = customizing ? slotIdx !== -1 : myCurrentKey === emoji;
    const badgeHtml = customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : "";
    return `<button type="button" class="react-emoji-btn${isSelected ? " is-active" : ""}" data-react-key="${escapeAttr(emoji)}" aria-label="${escapeAttr(emoji)}">${renderReactionVisual(emoji, { eager })}${badgeHtml}</button>`;
  }

  function hydrateCategoryGrid(gridEl, catId, myCurrentKey, activeSlots, customizing) {
    if (!gridEl || gridEl.dataset.hydrated === "1") return;
    const cat = EMOJI_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    gridEl.dataset.hydrated = "1";
    const eager = catId === "smileys";
    const parts = new Array(cat.emojis.length);
    for (let i = 0; i < cat.emojis.length; i++) {
      parts[i] = buildEmojiButtonHtml(cat.emojis[i], myCurrentKey, activeSlots, customizing, eager && i < 24);
    }
    gridEl.innerHTML = parts.join("");
  }

  function updateDockActiveHighlight(catId) {
    if (!catDockEl) return;
    activeDockCat = catId;
    catDockEl.querySelectorAll(".reaction-dock-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.dockCat === catId);
    });
  }

  function renderCategoryDock() {
    if (!catDockEl) return;
    const showDock = activeTab === "emojis" && !searchQuery.trim();
    catDockEl.classList.toggle("hidden", !showDock);
    if (!showDock) return;

    if (!catDockEl.dataset.built) {
      catDockEl.dataset.built = "1";
      const items = [
        { id: "recent", title: "Default & Recent" },
        ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, title: c.label }))
      ];
      catDockEl.innerHTML = items.map((item) =>
        `<button type="button" class="reaction-dock-btn${activeDockCat === item.id ? " active" : ""}" data-dock-cat="${item.id}" title="${escapeAttr(item.title)}" aria-label="${escapeAttr(item.title)}">${CATEGORY_DOCK_ICONS[item.id] || ""}</button>`
      ).join("");
    }
    updateDockActiveHighlight(activeDockCat);
  }

  function renderEmojisTabBody(myCurrentKey, activeSlots, customizing) {
    teardownObserver();
    const container = els.reactionPickerGrid;
    container.className = "reaction-picker-body";

    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      const matches = searchEmojiCatalog(trimmedQuery);
      if (matches.length === 0) {
        container.innerHTML = `
          <div class="reaction-empty-search">
            <span class="reaction-empty-ico" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>
            </span>
            <strong>No matching emojis</strong>
            <span>Try searching "love", "laugh", "fire", "sad", "food", or "flag"</span>
          </div>`;
        return;
      }
      const gridHtml = matches.map((em, i) => buildEmojiButtonHtml(em, myCurrentKey, activeSlots, customizing, i < 16)).join("");
      container.innerHTML = `
        <div class="react-sec-block">
          <div class="react-sec-head"><span class="react-sec-title">Search results (${matches.length})</span></div>
          <div class="reaction-emoji-grid">${gridHtml}</div>
        </div>`;
      return;
    }

    // 1. Recently Used Section at the very top (includes Unicode, Fluent SVG & Custom Emoji reactions)
    const recentList = (recentReactions.length > 0 ? recentReactions : INITIAL_FREQUENT_EMOJIS).slice(0, MAX_RECENT_REACTIONS);
    const recentHtml = `
      <div class="react-sec-block" data-sec-cat="recent">
        <div class="react-sec-head">
          <span class="react-sec-title">Recently used</span>
          ${!customizing ? `
          <button type="button" class="react-corner-customize-btn" data-action="customize" title="Customize default 6 reactions">
            <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="4" y1="7" x2="20" y2="7"></line>
              <line x1="4" y1="17" x2="20" y2="17"></line>
              <circle cx="9" cy="7" r="2.2" fill="currentColor"></circle>
              <circle cx="15" cy="17" r="2.2" fill="currentColor"></circle>
            </svg>
            <span>Customize</span>
          </button>` : ""}
        </div>
        <div class="reaction-emoji-grid">
          ${recentList.map((key) => {
            const locked = isReactionLocked(key);
            const slotIdx = customizing ? activeSlots.indexOf(key) : -1;
            const isSel = customizing ? slotIdx !== -1 : myCurrentKey === key;
            const badgeHtml = customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : "";
            const lockHtml = locked
              ? `<span class="reaction-lock-badge" title="PRO Feature" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
              : "";
            return `<button type="button" class="react-emoji-btn${isSel ? " is-active" : ""}${locked ? " is-locked" : ""}" data-react-key="${escapeAttr(key)}" title="${escapeAttr(getReactionLabel(key))}" aria-label="${escapeAttr(getReactionLabel(key))}">${renderReactionVisual(key, { eager: true })}${badgeHtml}${lockHtml}</button>`;
          }).join("")}
        </div>
      </div>`;

    // 2. Default Quick Bar Reactions
    const quickItems = getActiveQuickReactions();
    const defaultRowHtml = !customizing ? `
      <div class="react-sec-block react-default-block" data-sec-cat="recent">
        <div class="react-sec-head">
          <span class="react-sec-title">Default reactions</span>
        </div>
        <div class="react-default-strip">
          ${quickItems.map((item) => {
            const isSel = myCurrentKey === item.key;
            return `<button type="button" class="react-emoji-btn react-default-item${isSel ? " is-active" : ""}" data-react-key="${escapeAttr(item.key)}" title="${escapeAttr(item.label)}" aria-label="${escapeAttr(item.label)}">${renderReactionVisual(item.key, { eager: true })}</button>`;
          }).join("")}
        </div>
      </div>` : "";

    // 2.5 My Custom Emojis (Sticker-converted emojis usable as reactions — PRO)
    const myCustomEmojis = getAllCustomEmojiEntries();
    const ceProUnlocked = hasCustomEmojiProAccess();
    const customEmojiBlockHtml = myCustomEmojis.length > 0 ? `
      <div class="react-sec-block" data-sec-cat="recent">
        <div class="react-sec-head">
          <span class="react-sec-title">Custom Emojis <span class="nb-pro-badge">PRO</span></span>
          ${ceProUnlocked ? `<span class="react-svg-tier-pill is-premium">✦ Unlocked</span>` : `<span class="react-svg-tier-pill">Locked</span>`}
        </div>
        <div class="reaction-emoji-grid">
          ${myCustomEmojis.map((ce) => {
            const key = `cemoji:${ce.id}`;
            const locked = !ceProUnlocked;
            const slotIdx = customizing ? activeSlots.indexOf(key) : -1;
            const isSel = customizing ? slotIdx !== -1 : myCurrentKey === key;
            const badgeHtml = customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : "";
            const lockHtml = locked
              ? `<span class="reaction-lock-badge" title="PRO Feature" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
              : "";
            return `<button type="button" class="react-emoji-btn${isSel ? " is-active" : ""}${locked ? " is-locked" : ""}" data-react-key="${escapeAttr(key)}" title="${escapeAttr(ce.label || "Custom Emoji")}" aria-label="${escapeAttr(ce.label || "Custom Emoji")}">${renderReactionVisual(key, { eager: true })}${badgeHtml}${lockHtml}</button>`;
          }).join("")}
        </div>
      </div>` : "";

    // 3. All 8 Full Android/Unicode Categories (lazy-hydrated for silky-smooth 60fps)
    const catSectionsHtml = EMOJI_CATEGORIES.map((cat) => {
      const estRows = Math.ceil(cat.emojis.length / 8);
      const estH = Math.min(estRows * 42, 420);
      return `
        <div class="react-sec-block react-cat-section" data-sec-cat="${cat.id}">
          <div class="react-sec-head">
            <span class="react-sec-title">${cat.label}</span>
          </div>
          <div class="reaction-emoji-grid react-lazy-grid" data-cat-id="${cat.id}" data-hydrated="0" style="min-height:${estH}px;"></div>
        </div>`;
    }).join("");

    container.innerHTML = recentHtml + defaultRowHtml + customEmojiBlockHtml + catSectionsHtml;
    hydrateSvgEmojiImgUrls(container);

    // Immediately hydrate the first visible category ("smileys") so there's zero blank flash
    const firstGrid = container.querySelector('.react-lazy-grid[data-cat-id="smileys"]');
    if (firstGrid) {
      hydrateCategoryGrid(firstGrid, "smileys", myCurrentKey, activeSlots, customizing);
      firstGrid.style.minHeight = "";
    }

    // Lazily hydrate remaining categories right before they enter the scroll viewport
    if (typeof IntersectionObserver === "function" && pickerScrollEl) {
      categoryObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const grid = entry.target;
          const catId = grid.getAttribute("data-cat-id");
          if (catId && grid.dataset.hydrated !== "1") {
            hydrateCategoryGrid(grid, catId, myCurrentKey, activeSlots, customizing);
            grid.style.minHeight = "";
          }
          categoryObserver && categoryObserver.unobserve(grid);
        }
      }, {
        root: pickerScrollEl,
        rootMargin: "260px 0px"
      });

      container.querySelectorAll('.react-lazy-grid[data-hydrated="0"]').forEach((grid) => {
        categoryObserver.observe(grid);
      });
    } else {
      // Fallback for older environments without IntersectionObserver
      container.querySelectorAll('.react-lazy-grid[data-hydrated="0"]').forEach((grid) => {
        const catId = grid.getAttribute("data-cat-id");
        hydrateCategoryGrid(grid, catId, myCurrentKey, activeSlots, customizing);
        grid.style.minHeight = "";
      });
    }
  }

  function searchHandcraftedSvgs(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    const terms = q.split(/\s+/).filter(Boolean);
    return CUSTOM_SVG_REACTIONS.filter((item) => {
      const hay = `${item.label} ${item.key.replace(/^svg:/, "").replace(/_/g, " ")} ${item.group || ""} ${item.emojiFallback || ""}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }

  function getSvgPackDefs() {
    const defs = [];
    for (const pack of SVG_EMOJI_PACKS) {
      const icoName = pack.iconName || (pack.categories[0] && pack.categories[0].iconName) || "face-with-tears-of-joy";
      const rawUrl = `${pack.cdnBase}/${icoName}.svg`;
      const icoUrl = getCachedSvgEmojiUrl(rawUrl);
      defs.push({
        id: pack.id,
        kind: "external",
        label: pack.label,
        fullLabel: `${pack.label} Pack`,
        iconHtml: `<img src="${escapeAttr(icoUrl)}" data-svg-url="${escapeAttr(rawUrl)}" alt="" width="15" height="15" loading="lazy" decoding="async" draggable="false">`,
        pack
      });
    }
    const myCustom = getAllCustomEmojiEntries();
    const firstCe = myCustom[0];
    defs.push({
      id: "custom",
      kind: "custom",
      label: "Custom",
      badgeHtml: `<span class="nb-pro-badge nb-pro-badge-xs">PRO</span>`,
      fullLabel: "Custom Emojis",
      iconHtml: firstCe && firstCe.dataUrl
        ? `<img src="${escapeAttr(firstCe.dataUrl)}" alt="" width="15" height="15" loading="lazy" decoding="async" draggable="false" style="border-radius:4px;object-fit:contain;">`
        : `<span style="font-size:13px;line-height:1;">⭐</span>`
    });
    const sigFirst = CUSTOM_SVG_REACTIONS.find((r) => r.group !== "love");
    const loveFirst = CUSTOM_SVG_REACTIONS.find((r) => r.group === "love");
    defs.push({
      id: "signature",
      kind: "signature",
      label: "Signature",
      fullLabel: "Signature Collection",
      iconHtml: sigFirst ? sigFirst.svg : ""
    });
    defs.push({
      id: "love",
      kind: "love",
      label: "Love",
      fullLabel: "Love Collection",
      iconHtml: loveFirst ? loveFirst.svg : ""
    });
    return defs;
  }

  function renderSvgPackBar() {
    if (!svgPackBarEl) return;
    const showBar = activeTab === "svgs" && !searchQuery.trim();
    svgPackBarEl.classList.toggle("hidden", !showBar);
    if (!showBar) return;
    const defs = getSvgPackDefs();
    if (!defs.some((d) => d.id === activeSvgPackId)) {
      activeSvgPackId = defs[0] ? defs[0].id : "fluent";
    }
    svgPackBarEl.innerHTML = defs.map((d) => `
      <button type="button" class="reaction-svg-pack-pill${d.id === activeSvgPackId ? " active" : ""}" data-svg-pack-tab="${escapeAttr(d.id)}" role="tab" aria-selected="${d.id === activeSvgPackId ? "true" : "false"}">
        <span class="reaction-svg-pack-pill-ico" aria-hidden="true">${d.iconHtml}</span>
        <span>${escapeAttr(d.label)}</span>
        ${d.badgeHtml || ""}
      </button>
    `).join("");
    hydrateSvgEmojiImgUrls(svgPackBarEl);
    const activeBtn = svgPackBarEl.querySelector(".reaction-svg-pack-pill.active");
    if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
      try { activeBtn.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch {}
    }
  }

  function renderCustomSvgsTabBody(myCurrentKey, activeSlots, customizing) {
    teardownObserver();
    const container = els.reactionPickerGrid;
    container.className = "reaction-svg-sections";

    const unlocked = hasPremiumSvgAccess();
    const ceProUnlocked = hasCustomEmojiProAccess();
    const loveItems = CUSTOM_SVG_REACTIONS.filter((r) => r.group === "love");
    const sigItems = CUSTOM_SVG_REACTIONS.filter((r) => r.group !== "love");

    const buildHandcraftedIconHtml = (item) => {
      const isPrem = item.tier === "premium";
      const locked = isPrem && !unlocked;
      const slotIdx = customizing ? activeSlots.indexOf(item.key) : -1;
      const isSelected = customizing ? slotIdx !== -1 : myCurrentKey === item.key;

      return `
        <button type="button" class="react-svg-icon-btn${isSelected ? " is-active" : ""}${locked ? " is-locked" : ""}" data-react-key="${escapeAttr(item.key)}" title="${escapeAttr(item.label)}" aria-label="${escapeAttr(item.label)}">
          <span class="react-svg-glyph" aria-hidden="true">${item.svg}</span>
          ${customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : ""}
          ${locked
            ? `<span class="reaction-lock-badge" title="Niribili Premium" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
            : ""}
        </button>`;
    };

    const buildFluentIconHtml = (item, eager = false) => {
      const slotIdx = customizing ? activeSlots.indexOf(item.key) : -1;
      const isSelected = customizing ? slotIdx !== -1 : myCurrentKey === item.key;
      const loadingAttr = eager ? "eager" : "lazy";
      const altUrl = `https://api.unisvg.com/${item.prefix}/${item.name}.svg`;
      const cachedUrl = getCachedSvgEmojiUrl(item.url);

      return `
        <button type="button" class="react-svg-icon-btn${isSelected ? " is-active" : ""}" data-react-key="${escapeAttr(item.key)}" title="${escapeAttr(item.label)}" aria-label="${escapeAttr(item.label)}">
          <span class="react-svg-glyph react-fluent-glyph" aria-hidden="true">
            <img class="react-pack-img" src="${escapeAttr(cachedUrl)}" data-svg-url="${escapeAttr(item.url)}" data-alt-src="${escapeAttr(altUrl)}" alt="${escapeAttr(item.char)}" width="30" height="30" loading="${loadingAttr}" decoding="async" draggable="false" onerror="window.__nbReactImgErr&&window.__nbReactImgErr(this)">
          </span>
          ${customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : ""}
        </button>`;
    };

    const buildCustomEmojiReactHtml = (ce) => {
      const key = `cemoji:${ce.id}`;
      const locked = !ceProUnlocked;
      const slotIdx = customizing ? activeSlots.indexOf(key) : -1;
      const isSelected = customizing ? slotIdx !== -1 : myCurrentKey === key;
      return `
        <button type="button" class="react-svg-icon-btn${isSelected ? " is-active" : ""}${locked ? " is-locked" : ""}" data-react-key="${escapeAttr(key)}" title="${escapeAttr(ce.label || "Custom Emoji")}" aria-label="${escapeAttr(ce.label || "Custom Emoji")}">
          ${renderReactionVisual(key, { eager: true })}
          ${customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : ""}
          ${locked
            ? `<span class="reaction-lock-badge" title="PRO Feature" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
            : ""}
        </button>`;
    };

    const recentRichKeys = recentReactions
      .filter((k) => k && (k.startsWith("cemoji:") || isSvgEmojiPackKey(k) || CUSTOM_SVG_MAP.has(k)))
      .slice(0, 14);
    const recentSvgStripHtml = recentRichKeys.length > 0 ? `
      <div class="react-svg-section react-svg-recent-strip">
        <div class="react-svg-section-head">
          <div class="react-svg-head-left">
            <span class="react-svg-section-title">Recently used</span>
          </div>
        </div>
        <div class="reaction-svg-icon-grid">
          ${recentRichKeys.map((key) => {
            const locked = isReactionLocked(key);
            const slotIdx = customizing ? activeSlots.indexOf(key) : -1;
            const isSel = customizing ? slotIdx !== -1 : myCurrentKey === key;
            const lockHtml = locked
              ? `<span class="reaction-lock-badge" title="PRO Feature" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
              : "";
            return `<button type="button" class="react-svg-icon-btn${isSel ? " is-active" : ""}${locked ? " is-locked" : ""}" data-react-key="${escapeAttr(key)}" title="${escapeAttr(getReactionLabel(key))}" aria-label="${escapeAttr(getReactionLabel(key))}">${renderReactionVisual(key, { eager: true })}${customizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : ""}${lockHtml}</button>`;
          }).join("")}
        </div>
      </div>` : "";

    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      const matchedHandcrafted = searchHandcraftedSvgs(trimmedQuery);
      const matchedPackItems = searchSvgEmojiPackItems(trimmedQuery);
      const totalMatches = matchedHandcrafted.length + matchedPackItems.length;

      if (totalMatches === 0) {
        container.innerHTML = `
          <div class="reaction-empty-search">
            <span class="reaction-empty-ico" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>
            </span>
            <strong>No matching SVGs</strong>
            <span>Try searching "heart", "crystal", "crown", "fire", "cry", or "cat"</span>
          </div>`;
        return;
      }

      const itemsHtml = [
        ...matchedHandcrafted.map(buildHandcraftedIconHtml),
        ...matchedPackItems.map((it, idx) => buildFluentIconHtml(it, idx < 21))
      ].join("");

      container.innerHTML = `
        <div class="react-svg-section">
          <div class="react-svg-section-head">
            <span class="react-svg-section-title">Search results (${totalMatches})</span>
          </div>
          <div class="reaction-svg-icon-grid">${itemsHtml}</div>
        </div>`;
      hydrateSvgEmojiImgUrls(container);
      return;
    }

    const customizeCornerBtn = !customizing ? buildCustomizeCornerBtnHtml() : "";
    const defs = getSvgPackDefs();
    const activeDef = defs.find((d) => d.id === activeSvgPackId) || defs[0];

    if (activeDef && activeDef.kind === "custom") {
      const myCustomEmojis = getAllCustomEmojiEntries();
      container.innerHTML = recentSvgStripHtml + `
        <div class="react-svg-section">
          <div class="react-svg-section-head">
            <div class="react-svg-head-left">
              <span class="react-svg-section-title">Custom Emojis <span class="nb-pro-badge">PRO</span></span>
              <span class="react-svg-tier-pill ${ceProUnlocked ? "is-premium" : ""}">${ceProUnlocked ? "✦ Unlocked" : "Locked"}</span>
            </div>
            ${customizeCornerBtn}
          </div>
          ${myCustomEmojis.length > 0
            ? `<div class="reaction-svg-icon-grid">${myCustomEmojis.map(buildCustomEmojiReactHtml).join("")}</div>`
            : `<div class="reaction-empty-search" style="padding:26px 14px;">
                <strong>No custom emojis yet</strong>
                <span>Tap any sticker &amp; choose "Use as Emoji" to add custom emojis here.</span>
              </div>`}
        </div>`;
      hydrateSvgEmojiImgUrls(container);
      return;
    }

    if (activeDef && activeDef.kind === "love") {
      container.innerHTML = recentSvgStripHtml + `
        <div class="react-svg-section">
          <div class="react-svg-section-head">
            <div class="react-svg-head-left">
              <span class="react-svg-section-title">Love Collection</span>
              <span class="react-svg-tier-pill is-premium">${unlocked ? "✦ Unlocked" : "PRO"}</span>
            </div>
            ${customizeCornerBtn}
          </div>
          <div class="reaction-svg-icon-grid">
            ${loveItems.map(buildHandcraftedIconHtml).join("")}
          </div>
        </div>`;
      return;
    }

    if (activeDef && activeDef.kind === "signature") {
      container.innerHTML = recentSvgStripHtml + `
        <div class="react-svg-section">
          <div class="react-svg-section-head">
            <div class="react-svg-head-left">
              <span class="react-svg-section-title">Signature Collection</span>
              <span class="react-svg-tier-pill ${unlocked ? "is-premium" : "is-free"}">${unlocked ? "✦ All Unlocked" : "Starter + PRO"}</span>
            </div>
            ${customizeCornerBtn}
          </div>
          <div class="reaction-svg-icon-grid">
            ${sigItems.map(buildHandcraftedIconHtml).join("")}
          </div>
        </div>`;
      return;
    }

    // External modular SVG Pack (e.g. Fluent or any future pack in SVG_EMOJI_PACKS)
    const pack = (activeDef && activeDef.pack) || SVG_EMOJI_PACKS[0];
    if (!pack) {
      container.innerHTML = "";
      return;
    }

    const fluentGridLookup = new Map();
    const categoriesHtml = pack.categories.map((cat, idx) => {
      const gridKey = `${pack.id}:${cat.id}`;
      fluentGridLookup.set(gridKey, { pack, cat });
      const eagerHydrate = idx < 2;
      const estRows = Math.ceil(cat.items.length / 7);
      const estH = estRows * 47;
      const iconsHtml = eagerHydrate
        ? cat.items.map((raw) => {
            const fullKey = `${pack.prefix}:${raw.name}`;
            const item = getSvgEmojiItemByKey(fullKey);
            return item ? buildFluentIconHtml(item, false) : "";
          }).join("")
        : "";
      return `
        <div class="react-svg-subcat">
          <div class="react-svg-subcat-head">
            <span class="react-svg-subcat-title">${escapeAttr(cat.label)}</span>
          </div>
          <div class="reaction-svg-icon-grid react-svg-lazy-grid" data-svg-cat-grid="${escapeAttr(gridKey)}" data-hydrated="${eagerHydrate ? "1" : "0"}"${eagerHydrate ? "" : ` style="min-height:${estH}px;"`}>
            ${iconsHtml}
          </div>
        </div>`;
    }).join("");

    container.innerHTML = recentSvgStripHtml + `
      <div class="react-svg-section react-svg-pack-section" data-svg-pack="${escapeAttr(pack.id)}">
        <div class="react-svg-section-head">
          <div class="react-svg-head-left">
            <span class="react-svg-section-title">${escapeAttr(pack.label)} Pack</span>
          </div>
          ${customizeCornerBtn}
        </div>
        <div class="react-svg-pack-cats">
          ${categoriesHtml}
        </div>
      </div>`;
    hydrateSvgEmojiImgUrls(container);

    const hydrateFluentSubcat = (gridEl) => {
      if (!gridEl || gridEl.dataset.hydrated === "1") return;
      const entry = fluentGridLookup.get(gridEl.getAttribute("data-svg-cat-grid"));
      if (!entry) return;
      gridEl.dataset.hydrated = "1";
      const curCustomizing = state.customizingReactions;
      const curSlots = curCustomizing && Array.isArray(draftQuickReactions)
        ? draftQuickReactions
        : getActiveQuickReactions().map((i) => i.key);
      gridEl.innerHTML = entry.cat.items.map((raw) => {
        const fullKey = `${entry.pack.prefix}:${raw.name}`;
        const item = getSvgEmojiItemByKey(fullKey);
        if (!item) return "";
        const slotIdx = curCustomizing ? curSlots.indexOf(item.key) : -1;
        const isSelected = curCustomizing ? slotIdx !== -1 : myCurrentKey === item.key;
        const altUrl = `https://api.unisvg.com/${item.prefix}/${item.name}.svg`;
        return `
          <button type="button" class="react-svg-icon-btn${isSelected ? " is-active" : ""}" data-react-key="${escapeAttr(item.key)}" title="${escapeAttr(item.label)}" aria-label="${escapeAttr(item.label)}">
            <span class="react-svg-glyph react-fluent-glyph" aria-hidden="true">
              <img class="react-pack-img" src="${escapeAttr(item.url)}" data-alt-src="${escapeAttr(altUrl)}" alt="${escapeAttr(item.char)}" width="30" height="30" loading="lazy" decoding="async" draggable="false" onerror="window.__nbReactImgErr&&window.__nbReactImgErr(this)">
            </span>
            ${curCustomizing && slotIdx !== -1 ? `<span class="reaction-slot-badge">${slotIdx + 1}</span>` : ""}
          </button>`;
      }).join("");
      gridEl.style.minHeight = "";
    };

    if (typeof IntersectionObserver === "function" && pickerScrollEl) {
      categoryObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          hydrateFluentSubcat(entry.target);
          categoryObserver && categoryObserver.unobserve(entry.target);
        }
      }, {
        root: pickerScrollEl,
        rootMargin: "140px 0px"
      });
      container.querySelectorAll('.react-svg-lazy-grid[data-hydrated="0"]').forEach((g) => {
        categoryObserver.observe(g);
      });
    } else {
      container.querySelectorAll('.react-svg-lazy-grid[data-hydrated="0"]').forEach(hydrateFluentSubcat);
    }
  }

  function renderStickersComingSoonBody() {
    teardownObserver();
    const container = els.reactionPickerGrid;
    container.className = "reaction-stickers-soon-wrap";
    container.innerHTML = `
      <div class="reaction-stickers-soon-card">
        <div class="reaction-stickers-soon-art" aria-hidden="true">
          <svg width="46" height="46" viewBox="0 0 48 48" fill="none">
            <rect x="6" y="6" width="36" height="36" rx="12" fill="url(#lg-cosmic)" fill-opacity="0.18" stroke="url(#lg-cosmic)" stroke-width="2"/>
            <path d="M24 14L26.6 20.6L33.2 23.2L26.6 25.8L24 32.4L21.4 25.8L14.8 23.2L21.4 20.6L24 14Z" fill="url(#lg-gold)"/>
            <circle cx="34" cy="14" r="2.2" fill="#f472b6"/>
            <circle cx="14" cy="34" r="1.8" fill="#38bdf8"/>
          </svg>
        </div>
        <span class="reaction-stickers-soon-pill">PRO · COMING SOON</span>
        <h3 class="reaction-stickers-soon-title">Sticker Reactions</h3>
        <p class="reaction-stickers-soon-sub">
          React to messages with your favorite Telegram-style animated stickers. Coming in an upcoming Niribili update!
        </p>
      </div>`;
  }

  function renderReactionPickerSheet() {
    const customizing = state.customizingReactions;
    const msg = state.activeActionMsg || lastOpenedMsg;
    const myCurrentKey = msg && msg.reactions && state.user
      ? normalizeReactionKey(msg.reactions[state.user.uid])
      : "";
    const activeSlots = customizing && Array.isArray(draftQuickReactions)
      ? draftQuickReactions
      : getActiveQuickReactions().map((i) => i.key);

    if (sheetCardEl) {
      sheetCardEl.classList.toggle("is-customizing", Boolean(customizing));
    }

    if (els.reactionCustomizeFooter) {
      els.reactionCustomizeFooter.classList.toggle("hidden", !customizing);
    }

    if (customizeTray) {
      customizeTray.classList.toggle("hidden", !customizing);
      if (customizing) renderCustomizeSlots(false);
    }

    if (tabEmojisBtn) {
      tabEmojisBtn.classList.toggle("active", activeTab === "emojis");
      tabEmojisBtn.setAttribute("aria-selected", String(activeTab === "emojis"));
    }
    if (tabSvgsBtn) {
      tabSvgsBtn.classList.toggle("active", activeTab === "svgs");
      tabSvgsBtn.setAttribute("aria-selected", String(activeTab === "svgs"));
    }
    if (tabStickersBtn) {
      tabStickersBtn.classList.toggle("active", activeTab === "stickers");
      tabStickersBtn.setAttribute("aria-selected", String(activeTab === "stickers"));
    }

    if (btnSearchToggle) {
      btnSearchToggle.classList.toggle("hidden", activeTab === "stickers");
      const searchLbl = activeTab === "svgs" ? "Search SVG packs" : "Search emojis";
      btnSearchToggle.setAttribute("aria-label", searchLbl);
      btnSearchToggle.title = searchLbl;
    }

    renderSvgPackBar();

    if (activeTab === "emojis") {
      renderEmojisTabBody(myCurrentKey, activeSlots, customizing);
    } else if (activeTab === "svgs") {
      renderCustomSvgsTabBody(myCurrentKey, activeSlots, customizing);
    } else {
      renderStickersComingSoonBody();
    }

    renderCategoryDock();
  }

  function refreshReactionUI() {
    if (els.reactionPickerModal && !els.reactionPickerModal.classList.contains("hidden")) {
      renderReactionPickerSheet();
    }
  }

  /* =========================================================================
     DELEGATED EVENT LISTENERS (Zero per-emoji listener overhead)
     ========================================================================= */
  if (els.reactionPickerGrid) {
    els.reactionPickerGrid.addEventListener("click", (e) => {
      const customBtn = e.target.closest('[data-action="customize"]');
      if (customBtn) {
        e.stopPropagation();
        toggleCustomizeMode(true);
        return;
      }
      const reactBtn = e.target.closest("[data-react-key]");
      if (reactBtn) {
        e.stopPropagation();
        const key = reactBtn.getAttribute("data-react-key");
        if (key) handlePickedReaction(key);
      }
    });
  }

  if (catDockEl) {
    catDockEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dock-cat]");
      if (!btn || !pickerScrollEl || !els.reactionPickerGrid) return;
      const catId = btn.dataset.dockCat;
      updateDockActiveHighlight(catId);

      if (catId === "recent") {
        pickerScrollEl.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const sec = els.reactionPickerGrid.querySelector(`.react-cat-section[data-sec-cat="${catId}"]`);
      if (!sec) return;
      // Hydrate immediately before scrolling so icons appear instantaneously
      const grid = sec.querySelector(".react-lazy-grid");
      if (grid && grid.dataset.hydrated !== "1") {
        const msg = state.activeActionMsg || lastOpenedMsg;
        const myCurrentKey = msg && msg.reactions && state.user
          ? normalizeReactionKey(msg.reactions[state.user.uid])
          : "";
        const activeSlots = state.customizingReactions && Array.isArray(draftQuickReactions)
          ? draftQuickReactions
          : getActiveQuickReactions().map((i) => i.key);
        hydrateCategoryGrid(grid, catId, myCurrentKey, activeSlots, state.customizingReactions);
        grid.style.minHeight = "";
      }
      const offsetTop = sec.offsetTop - els.reactionPickerGrid.offsetTop;
      pickerScrollEl.scrollTo({ top: Math.max(0, offsetTop - 2), behavior: "smooth" });
    });
  }

  if (pickerScrollEl) {
    pickerScrollEl.addEventListener("scroll", () => {
      if (activeTab !== "emojis" || searchQuery.trim()) return;
      if (scrollSpyRaf) return;
      scrollSpyRaf = requestAnimationFrame(() => {
        scrollSpyRaf = null;
        if (!pickerScrollEl || !els.reactionPickerGrid) return;
        const st = pickerScrollEl.scrollTop;
        if (st < 40) {
          if (activeDockCat !== "recent") updateDockActiveHighlight("recent");
          return;
        }
        const sections = els.reactionPickerGrid.querySelectorAll(".react-cat-section");
        let current = "recent";
        const baseTop = els.reactionPickerGrid.offsetTop;
        for (const sec of sections) {
          if (sec.offsetTop - baseTop - 32 <= st) {
            current = sec.getAttribute("data-sec-cat") || current;
          } else {
            break;
          }
        }
        if (current !== activeDockCat) updateDockActiveHighlight(current);
      });
    }, { passive: true });
  }

  if (els.btnCloseReactionPicker) {
    els.btnCloseReactionPicker.addEventListener("click", closeReactionPickerModal);
  }
  if (els.reactionPickerModal) {
    els.reactionPickerModal.addEventListener("click", (e) => {
      if (e.target === els.reactionPickerModal) closeReactionPickerModal();
    });
  }

  if (btnCancelCustomize) {
    btnCancelCustomize.addEventListener("click", () => toggleCustomizeMode(false));
  }

  if (els.btnResetReactions) {
    els.btnResetReactions.addEventListener("click", () => {
      draftQuickReactions = [...DEFAULT_QUICK_REACTIONS];
      state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
      selectedSlotIndex = 0;
      if (typeof gentleHaptic === "function") gentleHaptic();
      renderCustomizeSlots(true);
      updateSlotBadgesInDom();
      showToast("Quick reactions reset to default.");
      db.meta.put({ key: "quickReactions", value: [...state.quickReactions] }).catch(() => {});
    });
  }

  if (els.btnSaveReactions) {
    els.btnSaveReactions.addEventListener("click", () => {
      const toSave = Array.isArray(draftQuickReactions) && draftQuickReactions.length === 6
        ? [...draftQuickReactions]
        : [...DEFAULT_QUICK_REACTIONS];
      state.quickReactions = toSave;
      state.customizingReactions = false;
      draftQuickReactions = null;
      if (typeof gentleHaptic === "function") gentleHaptic();
      syncCustomizeModeInDom(false);
      showToast("Quick reaction bar saved!");
      db.meta.put({ key: "quickReactions", value: toSave }).catch(() => {});
    });
  }

  if (tabEmojisBtn) {
    tabEmojisBtn.addEventListener("click", () => {
      if (activeTab === "emojis") return;
      activeTab = "emojis";
      try { localStorage.setItem(LAST_REACT_TAB_KEY, activeTab); } catch {}
      renderReactionPickerSheet();
      if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
    });
  }
  if (tabSvgsBtn) {
    tabSvgsBtn.addEventListener("click", () => {
      if (activeTab === "svgs") return;
      if (searchMode) setSearchMode(false);
      activeTab = "svgs";
      try { localStorage.setItem(LAST_REACT_TAB_KEY, activeTab); } catch {}
      renderReactionPickerSheet();
      if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
    });
  }
  if (tabStickersBtn) {
    tabStickersBtn.addEventListener("click", () => {
      if (activeTab === "stickers") return;
      if (searchMode) setSearchMode(false);
      activeTab = "stickers";
      try { localStorage.setItem(LAST_REACT_TAB_KEY, activeTab); } catch {}
      renderReactionPickerSheet();
      if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
    });
  }

  if (btnSearchToggle) {
    btnSearchToggle.addEventListener("click", () => setSearchMode(!searchMode));
  }
  if (searchInputEl) {
    let searchTimer = null;
    searchInputEl.addEventListener("input", () => {
      searchQuery = searchInputEl.value || "";
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        renderReactionPickerSheet();
        if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
      }, 70);
    });
    searchInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setSearchMode(false);
      }
    });
  }

  if (svgPackBarEl) {
    svgPackBarEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-svg-pack-tab]");
      if (!btn) return;
      const nextPack = btn.dataset.svgPackTab;
      if (!nextPack || nextPack === activeSvgPackId) return;
      activeSvgPackId = nextPack;
      try { localStorage.setItem(LAST_REACT_SVG_PACK_KEY, activeSvgPackId); } catch {}
      renderSvgPackBar();
      renderReactionPickerSheet();
      if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
    });
    svgPackBarEl.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // Block mobile long-press "Download image" popup on default emojis & SVGs in reaction picker & bar
  if (els.reactionPickerModal) {
    els.reactionPickerModal.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
  }
  if (els.floatingReactionBar) {
    els.floatingReactionBar.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
  }

  // Smooth Swipe-Down to Close on Reaction Sheet + Horizontal Swipe between SVG Packs
  if (sheetCardEl) {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTs = 0;
    let draggingDown = false;
    let dragOffsetY = 0;
    let startedOnTopArea = false;

    const resetSheetTransform = () => {
      sheetCardEl.style.transition = "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)";
      sheetCardEl.style.transform = "";
      if (els.reactionPickerModal) els.reactionPickerModal.style.background = "";
      setTimeout(() => {
        if (sheetCardEl) sheetCardEl.style.transition = "";
      }, 190);
    };

    sheetCardEl.addEventListener("touchstart", (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchStartTs = Date.now();
      draggingDown = false;
      dragOffsetY = 0;
      const inScroll = pickerScrollEl && pickerScrollEl.contains(e.target);
      startedOnTopArea = !inScroll || (pickerScrollEl.scrollTop <= 1);
    }, { passive: true });

    sheetCardEl.addEventListener("touchmove", (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;

      if (!draggingDown) {
        if (startedOnTopArea && dy > 10 && Math.abs(dy) > Math.abs(dx) * 1.25) {
          if (!pickerScrollEl || pickerScrollEl.scrollTop <= 1) {
            draggingDown = true;
            sheetCardEl.style.transition = "none";
          }
        }
      }

      if (draggingDown) {
        dragOffsetY = Math.max(0, dy);
        sheetCardEl.style.transform = `translate3d(0, ${dragOffsetY}px, 0)`;
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });

    const finishSheetTouch = (e) => {
      if (draggingDown) {
        draggingDown = false;
        const elapsed = Math.max(1, Date.now() - touchStartTs);
        const velocity = dragOffsetY / elapsed;
        if (dragOffsetY > 75 || (dragOffsetY > 36 && velocity > 0.45)) {
          sheetCardEl.style.transition = "transform 160ms ease-in";
          sheetCardEl.style.transform = "translate3d(0, 100%, 0)";
          setTimeout(() => {
            sheetCardEl.style.transition = "";
            sheetCardEl.style.transform = "";
            closeReactionPickerModal();
          }, 150);
        } else {
          resetSheetTransform();
        }
        return;
      }

      // Horizontal swipe between SVG packs when on Custom SVG tab
      if (activeTab === "svgs" && !searchQuery.trim() && e.changedTouches && e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          const defs = getSvgPackDefs();
          const curIdx = defs.findIndex((d) => d.id === activeSvgPackId);
          if (curIdx !== -1) {
            const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
            if (nextIdx >= 0 && nextIdx < defs.length) {
              activeSvgPackId = defs[nextIdx].id;
              renderSvgPackBar();
              renderReactionPickerSheet();
              if (pickerScrollEl) pickerScrollEl.scrollTop = 0;
            }
          }
        }
      }
    };

    sheetCardEl.addEventListener("touchend", finishSheetTouch, { passive: true });
    sheetCardEl.addEventListener("touchcancel", () => {
      if (draggingDown) {
        draggingDown = false;
        resetSheetTransform();
      }
    }, { passive: true });
  }

  return {
    DEFAULT_QUICK_REACTIONS,
    CUSTOM_SVG_REACTIONS,
    loadSavedReactionPrefs,
    getActiveQuickReactions,
    normalizeReactionKey,
    getReactionUnicodeEmoji,
    getReactionSvg,
    getReactionPillTint,
    renderReactionVisual,
    formatReactionNotifBody,
    formatReactionChatListPreview,
    openFloatingReactionBar,
    closeFloatingReactionBar,
    openReactionPickerModal,
    closeReactionPickerModal,
    hasPremiumSvgAccess,
    refreshReactionUI
  };
}
