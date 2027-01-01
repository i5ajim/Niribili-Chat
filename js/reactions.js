// Niribili Chat — Messenger-Style Reactions Engine (Standard Keyboard Emojis + Custom Premium SVG Pack)

export const DEFAULT_QUICK_REACTIONS = ["❤️", "😂", "😮", "😢", "😡", "👍"];

export const CUSTOM_SVG_REACTIONS = [
  // ---- Starter Custom SVGs (Free for all users) ----
  {
    key: "heart",
    label: "Love",
    emojiFallback: "❤️",
    tier: "free",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.4C15.5 28.4 15 28.2 14.6 27.9C9.1 23.6 3.2 18.6 3.2 11.9C3.2 7.4 6.7 4 11.1 4C13.5 4 15.1 5.1 16 6.4C16.9 5.1 18.5 4 20.9 4C25.3 4 28.8 7.4 28.8 11.9C28.8 18.6 22.9 23.6 17.4 27.9C17 28.2 16.5 28.4 16 28.4Z" fill="url(#rg-heart)"/><path d="M7.2 11.4C7.2 8.7 9 7 11.2 7C12.1 7 12.6 7.5 12.4 8.2C12.2 8.8 11.6 9 11 9.2C9.6 9.6 8.9 10.6 8.8 12C8.7 12.7 8.1 13.1 7.6 12.9C7.3 12.7 7.2 12.1 7.2 11.4Z" fill="#ffffff" fill-opacity="0.45"/></svg>`
  },
  {
    key: "laugh",
    label: "Haha",
    emojiFallback: "😂",
    tier: "free",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.5" rx="5.5" ry="2.6" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.35"/><circle cx="8.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><circle cx="23.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><path d="M8.8 12.2C9.8 10.8 11.8 10.8 12.8 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M19.2 12.2C20.2 10.8 22.2 10.8 23.2 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M9.4 16.5H22.6C23.1 16.5 23.4 17 23.2 17.5C22.1 21.3 19.3 23.6 16 23.6C12.7 23.6 9.9 21.3 8.8 17.5C8.6 17 8.9 16.5 9.4 16.5Z" fill="#5c2d0c"/><path d="M10.4 17.3H21.6C21.3 18.4 20.8 19.1 20.1 19.1H11.9C11.2 19.1 10.7 18.4 10.4 17.3Z" fill="#ffffff"/><path d="M12.5 21.6C13.5 20.6 14.7 20.2 16 20.2C17.3 20.2 18.5 20.6 19.5 21.6C18.5 22.7 17.3 23.2 16 23.2C14.7 23.2 13.5 22.7 12.5 21.6Z" fill="#fb7185"/><path d="M6.4 13.6C4.7 15.2 3.2 16.6 3.7 18.1C4.2 19.5 6 19.8 7 18.7C8 17.6 7.4 15.4 6.4 13.6Z" fill="url(#lg-tear)"/><path d="M25.6 13.6C27.3 15.2 28.8 16.6 28.3 18.1C27.8 19.5 26 19.8 25 18.7C24 17.6 24.6 15.4 25.6 13.6Z" fill="url(#lg-tear)"/></svg>`
  },
  {
    key: "like",
    label: "Like",
    emojiFallback: "👍",
    tier: "free",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 14.8C8.8 14 9.4 13.4 10.2 13.4H11.8V22.4H10.2C9.4 22.4 8.8 21.8 8.8 21V14.8Z" fill="#ffffff"/><path d="M13.3 13.8L16.3 8.9C16.7 8.2 17.6 7.9 18.3 8.3C18.9 8.6 19.2 9.3 19.1 10L18.5 13H22.1C23.3 13 24.1 14.1 23.8 15.2L22.5 20.6C22.2 21.7 21.2 22.4 20.1 22.4H13.3V13.8Z" fill="#ffffff"/></svg>`
  },
  {
    key: "fire",
    label: "Fire",
    emojiFallback: "🔥",
    tier: "free",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M17.2 3.2C18.4 7.6 15.3 10.4 13.6 12.8C11.8 15.3 10.5 17.4 10.5 20.2C10.5 24.6 13.8 28.2 18.1 28.2C22.8 28.2 26.2 24.6 26.2 19.8C26.2 15.2 23.5 11.2 21.5 9.2C21.2 11.2 20.2 12.6 18.8 13.1C19.6 9.6 19.1 5.9 17.2 3.2Z" fill="url(#rg-fire-outer)"/><path d="M10.2 12.2C8.1 14.5 6.4 17.3 6.4 20.6C6.4 25.1 9.9 28.4 14.6 28.4C11.9 27.2 10.4 24.6 10.4 21.4C10.4 18.2 11.7 15.6 13.2 13.6C12 13.8 10.9 13.3 10.2 12.2Z" fill="url(#rg-fire-outer)"/><path d="M17.2 16.4C17.8 18.5 16.4 20 15.5 21.2C14.6 22.4 14 23.5 14 24.8C14 26.7 15.6 28.1 17.6 28.1C19.8 28.1 21.4 26.5 21.4 24.3C21.4 21.7 19.8 19.2 17.2 16.4Z" fill="url(#lg-fire-inner)"/></svg>`
  },

  // ---- Niribili Premium Exclusive Custom SVGs ----
  {
    key: "svg:royal_crown",
    label: "Crown",
    emojiFallback: "👑",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M4.2 23.5L6.5 11.2L12.2 15.8L16 6.8L19.8 15.8L25.5 11.2L27.8 23.5C24.2 25.1 20.2 25.8 16 25.8C11.8 25.8 7.8 25.1 4.2 23.5Z" fill="url(#lg-gold)" stroke="#b45309" stroke-width="1" stroke-linejoin="round"/><circle cx="16" cy="5.4" r="1.9" fill="#fef08a" stroke="#d97706" stroke-width="0.8"/><circle cx="5.8" cy="9.8" r="1.5" fill="#fef08a"/><circle cx="26.2" cy="9.8" r="1.5" fill="#fef08a"/><path d="M16 14.5L18.1 18L16 21.4L13.9 18L16 14.5Z" fill="url(#rg-heart)"/><path d="M6.4 22.4C9.5 23.5 12.7 24 16 24C19.3 24 22.5 23.5 25.6 22.4" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.2" stroke-linecap="round"/></svg>`
  },
  {
    key: "svg:diamond_gem",
    label: "Diamond",
    emojiFallback: "💎",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M8.8 5.2H23.2L28.8 12.6L16 27.6L3.2 12.6L8.8 5.2Z" fill="url(#lg-diamond)" stroke="#e0f2fe" stroke-width="1" stroke-linejoin="round"/><path d="M3.8 12.6H28.2M9.4 5.4L12.4 12.6L16 26.8M22.6 5.4L19.6 12.6L16 26.8" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.1"/><path d="M12.4 12.6L16 6.2L19.6 12.6H12.4Z" fill="#ffffff" fill-opacity="0.32"/></svg>`
  },
  {
    key: "svg:nebula_heart",
    label: "Cosmic",
    emojiFallback: "💜",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.2C15.5 28.2 15 28 14.6 27.7C9.2 23.5 3.4 18.6 3.4 12C3.4 7.6 6.8 4.2 11.2 4.2C13.6 4.2 15.1 5.3 16 6.6C16.9 5.3 18.4 4.2 20.8 4.2C25.2 4.2 28.6 7.6 28.6 12C28.6 18.6 22.8 23.5 17.4 27.7C17 28 16.5 28.2 16 28.2Z" fill="url(#lg-cosmic)"/><path d="M16 9.8L17.3 13.7L21.2 15L17.3 16.3L16 20.2L14.7 16.3L10.8 15L14.7 13.7L16 9.8Z" fill="#fef08a"/><circle cx="10" cy="9.5" r="1.2" fill="#ffffff" fill-opacity="0.75"/><circle cx="22.5" cy="11.2" r="0.9" fill="#bae6fd"/></svg>`
  },
  {
    key: "svg:neon_bolt",
    label: "Bolt",
    emojiFallback: "⚡",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-cosmic)"/><path d="M18.4 5.2L9.2 17.2H15.6L13.6 26.8L22.8 14.8H16.4L18.4 5.2Z" fill="url(#lg-gold)" stroke="#fffbeb" stroke-width="0.9" stroke-linejoin="round"/></svg>`
  },
  {
    key: "svg:sakura_bloom",
    label: "Sakura",
    emojiFallback: "🌸",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><g fill="url(#lg-sakura)"><path d="M16 15.2C14.2 11.4 12.6 7.2 14.8 4.4C15.4 3.6 16 5.2 16 5.2C16 5.2 16.6 3.6 17.2 4.4C19.4 7.2 17.8 11.4 16 15.2Z"/><path d="M16.8 15.7C20.2 13.2 24.4 11.4 27.2 13.6C28 14.2 26.4 14.9 26.4 14.9C26.4 14.9 27.9 15.6 27.1 16.3C24.4 18.6 20.4 17.2 16.8 15.7Z"/><path d="M16.5 16.6C19.8 19.2 22.6 22.8 21.1 26.1C20.7 27 19.7 25.6 19.7 25.6C19.7 25.6 19.2 27.2 18.4 26.7C15.4 24.8 15.6 20.4 16.5 16.6Z"/><path d="M15.5 16.6C16.4 20.4 16.6 24.8 13.6 26.7C12.8 27.2 12.3 25.6 12.3 25.6C12.3 25.6 11.3 27 10.9 26.1C9.4 22.8 12.2 19.2 15.5 16.6Z"/><path d="M15.2 15.7C11.6 17.2 7.6 18.6 4.9 16.3C4.1 15.6 5.6 14.9 5.6 14.9C5.6 14.9 4 14.2 4.8 13.6C7.6 11.4 11.8 13.2 15.2 15.7Z"/></g><circle cx="16" cy="16" r="3" fill="#fef08a"/><circle cx="16" cy="16" r="1.4" fill="#f43f5e"/></svg>`
  },
  {
    key: "svg:golden_trophy",
    label: "Trophy",
    emojiFallback: "🏆",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M9.5 6.5H22.5V13.8C22.5 17.6 19.6 20.6 16 20.6C12.4 20.6 9.5 17.6 9.5 13.8V6.5Z" fill="url(#lg-gold)" stroke="#b45309" stroke-width="1"/><path d="M9.5 8.8H5.8C5.8 12.6 7.2 15.2 10 15.8" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round"/><path d="M22.5 8.8H26.2C26.2 12.6 24.8 15.2 22 15.8" stroke="#f59e0b" stroke-width="2.1" stroke-linecap="round"/><rect x="14.2" y="20.4" width="3.6" height="4.4" fill="#d97706"/><rect x="10.2" y="24.4" width="11.6" height="3.2" rx="1.6" fill="url(#lg-gold)" stroke="#b45309" stroke-width="0.9"/><path d="M16 9.6L17 11.7L19.3 12L17.6 13.6L18 15.9L16 14.8L14 15.9L14.4 13.6L12.7 12L15 11.7L16 9.6Z" fill="#fffbeb"/></svg>`
  },
  {
    key: "svg:angel_halo",
    label: "Angel",
    emojiFallback: "😇",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="17.5" r="11.5" fill="url(#rg-face)"/><ellipse cx="16" cy="5.5" rx="8.8" ry="2.6" stroke="url(#lg-diamond)" stroke-width="2.2" fill="none"/><path d="M10.4 15.4C11.2 14.1 12.8 14.1 13.6 15.4" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><path d="M18.4 15.4C19.2 14.1 20.8 14.1 21.6 15.4" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><path d="M12.2 20.8C13.4 22.4 14.7 23.1 16 23.1C17.3 23.1 18.6 22.4 19.8 20.8" stroke="#5c2d0c" stroke-width="2" stroke-linecap="round"/><circle cx="9.6" cy="18.6" r="2.1" fill="url(#rg-cheek)"/><circle cx="22.4" cy="18.6" r="2.1" fill="url(#rg-cheek)"/></svg>`
  },
  {
    key: "svg:ghost_boo",
    label: "Boo",
    emojiFallback: "👻",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M6.8 15.2C6.8 9.6 10.9 5.2 16 5.2C21.1 5.2 25.2 9.6 25.2 15.2V25.6C25.2 26.6 24 27.2 23.2 26.5L21.3 24.8C20.7 24.3 19.8 24.3 19.2 24.8L17.1 26.6C16.5 27.1 15.5 27.1 14.9 26.6L12.8 24.8C12.2 24.3 11.3 24.3 10.7 24.8L8.8 26.5C8 27.2 6.8 26.6 6.8 25.6V15.2Z" fill="url(#lg-ghost)" stroke="#cbd5e1" stroke-width="0.9"/><circle cx="12.6" cy="14.2" r="2.1" fill="#1e293b"/><circle cx="19.4" cy="14.2" r="2.1" fill="#1e293b"/><circle cx="12" cy="13.5" r="0.65" fill="#ffffff"/><circle cx="18.8" cy="13.5" r="0.65" fill="#ffffff"/><ellipse cx="16" cy="19.4" rx="2.3" ry="2.6" fill="#fb7185"/></svg>`
  },
  {
    key: "wow",
    label: "Wow",
    emojiFallback: "😮",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.5" ry="2.4" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.35"/><path d="M9.4 9.5C10.5 8.4 12.1 8.2 13.2 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M22.6 9.5C21.5 8.4 19.9 8.2 18.8 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="11.3" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="10.7" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="20.7" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="20.1" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="16" cy="21.4" rx="3.2" ry="4.2" fill="#5c2d0c"/><ellipse cx="16" cy="23.2" rx="1.8" ry="1.3" fill="#9a3412"/></svg>`
  },
  {
    key: "sad",
    label: "Sad",
    emojiFallback: "😢",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-sad-face)"/><ellipse cx="11.5" cy="8.5" rx="5.2" ry="2.4" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.32"/><path d="M8.8 11.2C10.2 10.9 11.7 10.2 12.8 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M23.2 11.2C21.8 10.9 20.3 10.2 19.2 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><circle cx="11.4" cy="14.2" r="1.9" fill="#451a03"/><circle cx="10.8" cy="13.5" r="0.65" fill="#ffffff"/><circle cx="20.6" cy="14.2" r="1.9" fill="#451a03"/><circle cx="20" cy="13.5" r="0.65" fill="#ffffff"/><path d="M11.6 22.2C12.8 20.4 14.3 19.6 16 19.6C17.7 19.6 19.2 20.4 20.4 22.2" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M23.2 16.4C24.7 18.8 25.5 20.4 25.5 21.8C25.5 23.4 24.4 24.6 23 24.6C21.6 24.6 20.5 23.4 20.5 21.8C20.5 20.4 21.4 18.8 23.2 16.4Z" fill="url(#lg-tear)"/><circle cx="22.1" cy="21.5" r="0.85" fill="#ffffff" fill-opacity="0.75"/></svg>`
  },
  {
    key: "love_eyes",
    label: "Adore",
    emojiFallback: "😍",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><path d="M10.8 16.1C10.5 16.1 7 13.5 7 11.1C7 9.7 8.1 8.8 9.4 8.8C10.1 8.8 10.6 9.2 10.8 9.7C11 9.2 11.5 8.8 12.2 8.8C13.5 8.8 14.6 9.7 14.6 11.1C14.6 13.5 11.1 16.1 10.8 16.1Z" fill="url(#rg-heart)"/><path d="M21.2 16.1C20.9 16.1 17.4 13.5 17.4 11.1C17.4 9.7 18.5 8.8 19.8 8.8C20.5 8.8 21 9.2 21.2 9.7C21.4 9.2 21.9 8.8 22.6 8.8C23.9 8.8 25 9.7 25 11.1C25 13.5 21.5 16.1 21.2 16.1Z" fill="url(#rg-heart)"/><path d="M10.6 18.8H21.4C20.7 22.1 18.6 24 16 24C13.4 24 11.3 22.1 10.6 18.8Z" fill="#5c2d0c"/><path d="M13 22.4C13.9 21.4 14.9 21 16 21C17.1 21 18.1 21.4 19 22.4C18.1 23.3 17.1 23.7 16 23.7C14.9 23.7 13.9 23.3 13 22.4Z" fill="#fb7185"/></svg>`
  },
  {
    key: "angry",
    label: "Angry",
    emojiFallback: "😡",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-angry)"/><ellipse cx="11.5" cy="8.2" rx="5" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 11.4L13.6 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><path d="M23.2 11.4L18.4 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><circle cx="11.4" cy="15.2" r="1.7" fill="#450a0a"/><circle cx="20.6" cy="15.2" r="1.7" fill="#450a0a"/><path d="M11.6 22.5C12.8 20.6 14.4 19.9 16 19.9C17.6 19.9 19.2 20.6 20.4 22.5" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    key: "cool",
    label: "Cool",
    emojiFallback: "😎",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><rect x="5.8" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><rect x="17" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><path d="M14.8 13.2H17.2" stroke="#0f172a" stroke-width="2.2"/><path d="M7.6 12.2L10.6 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M18.8 12.2L21.8 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M11.4 20.6C12.8 22.4 14.5 23.1 16.4 23C18.2 22.9 19.7 22 20.8 20.4" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/></svg>`
  },
  {
    key: "kiss",
    label: "Kiss",
    emojiFallback: "😘",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><circle cx="11.2" cy="13.6" r="1.9" fill="#451a03"/><circle cx="10.6" cy="12.9" r="0.65" fill="#ffffff"/><path d="M18.8 13.6C19.8 12.3 21.6 12.3 22.6 13.6" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M14.4 18.8C15.8 18.8 16.8 19.5 16.8 20.3C16.8 21.1 15.8 21.4 15.2 21.4C15.9 21.5 16.9 22 16.9 22.8C16.9 23.6 15.8 24.2 14.4 24.2" stroke="#5c2d0c" stroke-width="1.9" stroke-linecap="round"/><path d="M23.5 26.8C23.2 26.8 19.8 24.3 19.8 22.1C19.8 20.8 20.8 19.9 22 19.9C22.7 19.9 23.2 20.3 23.5 20.8C23.8 20.3 24.3 19.9 25 19.9C26.2 19.9 27.2 20.8 27.2 22.1C27.2 24.3 23.8 26.8 23.5 26.8Z" fill="url(#rg-heart)"/></svg>`
  },
  {
    key: "star",
    label: "Star",
    emojiFallback: "⭐",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3.2L19.9 11.1L28.6 12.4L22.3 18.5L23.8 27.2L16 23.1L8.2 27.2L9.7 18.5L3.4 12.4L12.1 11.1L16 3.2Z" fill="url(#lg-gold)" stroke="#d97706" stroke-width="0.8" stroke-linejoin="round"/><path d="M16 6.2L18.4 11.2L13.6 12.8L16 6.2Z" fill="#ffffff" fill-opacity="0.45"/></svg>`
  },
  {
    key: "party",
    label: "Celebrate",
    emojiFallback: "🎉",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M16 7L17.8 12.8L23.6 14.6L17.8 16.4L16 22.2L14.2 16.4L8.4 14.6L14.2 12.8L16 7Z" fill="#fef08a"/><circle cx="23.5" cy="9.5" r="1.8" fill="#38bdf8"/><circle cx="9" cy="21.5" r="1.6" fill="#fb7185"/><circle cx="22.8" cy="22" r="1.4" fill="#6ee7b7"/></svg>`
  },
  {
    key: "clap",
    label: "Awesome",
    emojiFallback: "👏",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-mint)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M10.2 16.2L14.2 20.2L22.2 12.2" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "hundred",
    label: "100%",
    emojiFallback: "💯",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="4" width="26" height="24" rx="8" fill="url(#rg-heart)"/><text x="16" y="19.5" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="Inter,sans-serif">100</text><path d="M8 23.2H24" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  {
    key: "mindblown",
    label: "Spark",
    emojiFallback: "🤯",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><path d="M17.5 6.5L10.2 17.2H15.8L14.5 25.5L21.8 14.8H16.2L17.5 6.5Z" fill="#fef08a"/></svg>`
  },
  {
    key: "pray",
    label: "Thanks",
    emojiFallback: "🙏",
    tier: "premium",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M15.4 8.4L10.4 18.8C10 19.7 10.6 20.8 11.6 20.8H15.4V8.4Z" fill="#fde68a"/><path d="M16.6 8.4L21.6 18.8C22 19.7 21.4 20.8 20.4 20.8H16.6V8.4Z" fill="#fbbf24"/><path d="M11 22.8H21" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round"/></svg>`
  }
];

const CUSTOM_SVG_MAP = new Map(CUSTOM_SVG_REACTIONS.map((item) => [item.key, item]));

export const STANDARD_EMOJI_CATEGORIES = [
  {
    id: "smileys",
    icon: "😀",
    label: "Smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣",
      "😊", "😇", "🙂", "😉", "😌", "😍", "🥰", "😘",
      "😋", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🤩",
      "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁",
      "🥺", "🥹", "😢", "😭", "😤", "😠", "😡", "🤬",
      "🤯", "😳", "🥵", "🥶", "😱", "😨", "🤗", "🤔",
      "🫢", "🤭", "🤫", "🤥", "😶", "😐", "😑", "🫠",
      "🙄", "😬", "😴", "🤤", "🤢", "🤮", "🤧", "🤒",
      "🤠", "🤡", "👻", "💀", "☠️", "👽", "🤖", "💩"
    ]
  },
  {
    id: "hearts",
    icon: "❤️",
    label: "Love",
    emojis: [
      "❤️", "🩷", "🧡", "💛", "💚", "💙", "🩵", "💜",
      "🖤", "🤍", "🤎", "💔", "❤️‍🔥", "❤️‍🩹", "❣️", "💕",
      "💞", "💓", "💗", "💖", "💘", "💝", "💟", "🫶",
      "💋", "💌", "💐", "🌹", "🥀", "🌺", "🌸", "🦋"
    ]
  },
  {
    id: "gestures",
    icon: "👍",
    label: "Hands",
    emojis: [
      "👍", "👎", "👏", "🙌", "🫶", "🤝", "🙏", "✌️",
      "🤞", "🤟", "🤘", "👌", "🤌", "🤏", "👈", "👉",
      "👆", "👇", "☝️", "✋", "🤚", "🖐️", "🖖", "👋",
      "🤙", "💪", "🫡", "🫂", "👀", "🧠", "🗣️", "💃"
    ]
  },
  {
    id: "vibes",
    icon: "🔥",
    label: "Vibes",
    emojis: [
      "🔥", "✨", "⭐", "🌟", "💫", "⚡", "💥", "💯",
      "🎉", "🎊", "🎈", "🎁", "🏆", "🥇", "👑", "💎",
      "🎵", "🎶", "🎧", "🎬", "📸", "🚀", "🛸", "🌈",
      "☀️", "🌙", "⛈️", "❄️", "🌊", "🍀", "🧿", "🔮"
    ]
  },
  {
    id: "food",
    icon: "☕",
    label: "Fun",
    emojis: [
      "☕", "🧋", "🍵", "🍕", "🍔", "🍟", "🌮", "🍜",
      "🍣", "🍩", "🍪", "🎂", "🍰", "🍫", "🍿", "🍓",
      "🥭", "🍉", "🥑", "🌶️", "⚽", "🏏", "🏀", "🎮",
      "🎯", "🎲", "♟️", "🎸", "✈️", "🚗", "🏠", "💻"
    ]
  }
];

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

  // Pick the last valid emoji grapheme (so typing a new emoji into an input replaces seamlessly)
  for (let i = segments.length - 1; i >= 0; i--) {
    const candidate = segments[i];
    if (_EMOJI_TEST_RE.test(candidate)) {
      // Strip leading/trailing whitespace & limit length safely
      return candidate.slice(0, 24);
    }
  }
  return "";
}

export function isCustomSvgReaction(key) {
  return typeof key === "string" && CUSTOM_SVG_MAP.has(key);
}

export function getCustomSvgItem(key) {
  return CUSTOM_SVG_MAP.get(key) || null;
}

export function normalizeReactionKey(val) {
  if (!val) return "";
  const s = String(val).trim();
  if (!s) return "";
  if (CUSTOM_SVG_MAP.has(s)) return s;
  const em = extractSingleEmoji(s);
  if (em) return em;
  return "";
}

export function getReactionUnicodeEmoji(val) {
  if (!val) return "";
  const s = String(val).trim();
  const custom = CUSTOM_SVG_MAP.get(s);
  if (custom) return custom.emojiFallback || "✨";
  const em = extractSingleEmoji(s);
  return em || "❤️";
}

export function getReactionLabel(key) {
  const custom = CUSTOM_SVG_MAP.get(key);
  if (custom) return custom.label;
  return key || "React";
}

export function renderReactionVisual(key, opts = {}) {
  const norm = normalizeReactionKey(key);
  const custom = CUSTOM_SVG_MAP.get(norm);
  if (custom) {
    const cls = opts.extraClass ? `react-svg-glyph ${opts.extraClass}` : "react-svg-glyph";
    return `<span class="${cls}" aria-hidden="true">${custom.svg}</span>`;
  }
  const emoji = norm || "❤️";
  const cls = opts.extraClass ? `react-emoji-glyph ${opts.extraClass}` : "react-emoji-glyph";
  return `<span class="${cls}" aria-hidden="true">${emoji}</span>`;
}

// Backwards-compatible helper name for any callers
export function getReactionSvg(key) {
  return renderReactionVisual(key);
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
    formatSharedContactPreview
  } = deps;

  const PREMIUM_BADGES = new Set(["founder", "queen", "founders_queen", "premium", "og"]);

  // Internal picker state
  let activeTab = "emojis"; // "emojis" | "svgs"
  let activeCategory = "smileys";
  let selectedSlotIndex = 0; // 0..5 during Customize mode
  let recentReactions = [];
  let draftQuickReactions = null; // working copy during Customize mode

  function hasPremiumSvgAccess() {
    if (state.mode === "demo") return true;
    if (state.isOwner) return true;
    const uid = state.user && state.user.uid;
    if (uid && typeof window.getUserBadgeInfo === "function") {
      try {
        const info = window.getUserBadgeInfo(uid);
        if (info && PREMIUM_BADGES.has(info.badge)) return true;
      } catch (_) {}
    }
    return false;
  }

  function isReactionLocked(key) {
    const custom = CUSTOM_SVG_MAP.get(key);
    if (!custom) return false;
    if (custom.tier !== "premium") return false;
    return !hasPremiumSvgAccess();
  }

  async function loadSavedReactionPrefs() {
    try {
      const savedReacts = await db.meta.get("quickReactions");
      if (savedReacts && Array.isArray(savedReacts.value) && savedReacts.value.length > 0) {
        const cleaned = savedReacts.value
          .map((k) => normalizeReactionKey(k))
          .filter(Boolean)
          .slice(0, 6);
        while (cleaned.length < 6) {
          const fallback = DEFAULT_QUICK_REACTIONS.find((d) => !cleaned.includes(d)) || "❤️";
          cleaned.push(fallback);
        }
        state.quickReactions = cleaned;
      } else {
        state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
      }
    } catch (_) {
      state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
    }

    try {
      const savedRecent = await db.meta.get("recentReactions");
      if (savedRecent && Array.isArray(savedRecent.value)) {
        recentReactions = savedRecent.value.map((k) => normalizeReactionKey(k)).filter(Boolean).slice(0, 12);
      }
    } catch (_) {
      recentReactions = [];
    }
  }

  async function recordRecentReaction(key) {
    const norm = normalizeReactionKey(key);
    if (!norm) return;
    recentReactions = [norm, ...recentReactions.filter((k) => k !== norm)].slice(0, 12);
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

  function formatReactionNotifBody(emojiVal, msg) {
    const em = getReactionUnicodeEmoji(emojiVal) || "❤️";
    if (!msg) return `Reacted ${em} to your message`;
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
    const em = getReactionUnicodeEmoji(emojiVal) || "❤️";
    const targetNoun = (msg && (msg.type === "voice" || msg.mediaType === "voice"))
      ? "voice note"
      : ((msg && (msg.type === "image" || msg.mediaType === "image" || msg.imageUrl)) ? "photo" : "message");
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
     FLOATING MESSENGER-STYLE QUICK REACTION BAR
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
        b.style.animationDelay = `${idx * 26}ms`;
        b.innerHTML = renderReactionVisual(item.key);
        b.addEventListener("click", async (e) => {
          e.stopPropagation();
          if (typeof gentleHaptic === "function") gentleHaptic();
          closeFloatingReactionBar();
          await recordRecentReaction(item.key);
          await toggleReaction(msg, item.key);
        });
        els.floatingReactBar.appendChild(b);
      });

      // Messenger-style "+" button to open full emoji keyboard picker & customizer
      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "floating-react-plus";
      plusBtn.title = "More emojis, custom SVGs & customize";
      plusBtn.setAttribute("aria-label", "More reactions");
      plusBtn.style.animationDelay = `${quickList.length * 26}ms`;
      plusBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
      plusBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeFloatingReactionBar();
        openReactionPickerModal(msg);
      });
      els.floatingReactBar.appendChild(plusBtn);

      // Reset left to 0 BEFORE measuring so previous left never constrains offsetWidth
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
     MESSENGER-STYLE REACTION PICKER SHEET (KEYBOARD EMOJI + CUSTOMIZER + PREMIUM SVGS)
     ========================================================================= */
  const kbdInput = document.getElementById("reaction-keyboard-input");
  const kbdHint = document.getElementById("reaction-keyboard-hint");
  const customizeTray = document.getElementById("reaction-customize-tray");
  const customizeSlotsEl = document.getElementById("reaction-customize-slots");
  const tabEmojisBtn = document.getElementById("reaction-tab-emojis");
  const tabSvgsBtn = document.getElementById("reaction-tab-svgs");
  const emojiCatsBar = document.getElementById("reaction-emoji-cats");
  const recentSection = document.getElementById("reaction-recent-section");
  const recentRow = document.getElementById("reaction-recent-row");
  const svgBanner = document.getElementById("reaction-svg-premium-banner");

  function openReactionPickerModal(msg, opts = {}) {
    state.activeActionMsg = msg || null;
    state.customizingReactions = Boolean(opts.customize);
    draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
    selectedSlotIndex = 0;
    if (kbdInput) kbdInput.value = "";
    if (kbdHint) kbdHint.textContent = "";
    renderReactionPickerSheet();
    els.reactionPickerModal.classList.remove("hidden");
  }

  function closeReactionPickerModal() {
    els.reactionPickerModal.classList.add("hidden");
    state.customizingReactions = false;
    state.activeActionMsg = null;
    draftQuickReactions = null;
    if (kbdInput) {
      kbdInput.blur();
      kbdInput.value = "";
    }
  }

  async function handlePickedReaction(key) {
    const norm = normalizeReactionKey(key);
    if (!norm) return;

    if (isReactionLocked(norm)) {
      if (typeof gentleHaptic === "function") gentleHaptic();
      showToast("Premium Custom SVG — Upgrade to Niribili Premium to unlock ✨");
      return;
    }

    if (state.customizingReactions) {
      if (!Array.isArray(draftQuickReactions) || draftQuickReactions.length !== 6) {
        draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
      }
      // If already in another slot, swap cleanly so there are no duplicate slots
      const existingIdx = draftQuickReactions.indexOf(norm);
      if (existingIdx !== -1 && existingIdx !== selectedSlotIndex) {
        const prev = draftQuickReactions[selectedSlotIndex];
        draftQuickReactions[selectedSlotIndex] = norm;
        draftQuickReactions[existingIdx] = prev;
      } else {
        draftQuickReactions[selectedSlotIndex] = norm;
      }
      if (typeof gentleHaptic === "function") gentleHaptic();
      await recordRecentReaction(norm);
      // Auto-advance to next slot (wraps 0..5) for rapid keyboard selection
      selectedSlotIndex = (selectedSlotIndex + 1) % 6;
      renderCustomizeSlots(true);
      renderReactionPickerGrid();
      return;
    }

    const targetMsg = state.activeActionMsg;
    if (typeof gentleHaptic === "function") gentleHaptic();
    await recordRecentReaction(norm);
    closeReactionPickerModal();
    if (targetMsg) {
      await toggleReaction(targetMsg, norm);
    }
  }

  function renderCustomizeSlots(animateSlot = false) {
    if (!customizeSlotsEl) return;
    const slots = Array.isArray(draftQuickReactions) && draftQuickReactions.length === 6
      ? draftQuickReactions
      : getActiveQuickReactions().map((i) => i.key);

    customizeSlotsEl.innerHTML = "";
    slots.forEach((key, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isTarget = idx === selectedSlotIndex;
      btn.className = "react-slot-btn" + (isTarget ? " is-target" : "") + (animateSlot && idx === (selectedSlotIndex + 5) % 6 ? " just-updated" : "");
      btn.setAttribute("aria-label", `Slot ${idx + 1}: ${getReactionLabel(key)}`);
      btn.innerHTML = `${renderReactionVisual(key)}<span class="react-slot-num">${idx + 1}</span>`;
      btn.addEventListener("click", () => {
        selectedSlotIndex = idx;
        renderCustomizeSlots(false);
        if (kbdInput) kbdInput.focus();
      });
      customizeSlotsEl.appendChild(btn);
    });
  }

  function renderRecentReactionsRow() {
    if (!recentSection || !recentRow) return;
    if (activeTab !== "emojis" || recentReactions.length === 0) {
      recentSection.classList.add("hidden");
      return;
    }
    recentSection.classList.remove("hidden");
    recentRow.innerHTML = "";
    const msg = state.activeActionMsg;
    const myCurrentKey = msg && msg.reactions && state.user
      ? normalizeReactionKey(msg.reactions[state.user.uid])
      : "";

    for (const key of recentReactions) {
      const locked = isReactionLocked(key);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "react-emoji-btn react-recent-btn" +
        (!state.customizingReactions && myCurrentKey === key ? " is-active" : "") +
        (locked ? " is-locked" : "");
      btn.title = getReactionLabel(key);
      btn.innerHTML = renderReactionVisual(key);
      btn.addEventListener("click", () => handlePickedReaction(key));
      recentRow.appendChild(btn);
    }
  }

  function renderCategoryBar() {
    if (!emojiCatsBar) return;
    emojiCatsBar.classList.toggle("hidden", activeTab !== "emojis");
    if (activeTab !== "emojis") return;

    emojiCatsBar.innerHTML = "";
    for (const cat of STANDARD_EMOJI_CATEGORIES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "react-cat-pill" + (activeCategory === cat.id ? " active" : "");
      btn.innerHTML = `<span>${cat.icon}</span><span>${cat.label}</span>`;
      btn.addEventListener("click", () => {
        activeCategory = cat.id;
        renderCategoryBar();
        renderReactionPickerGrid();
      });
      emojiCatsBar.appendChild(btn);
    }
  }

  function renderReactionPickerGrid() {
    const customizing = state.customizingReactions;
    const msg = state.activeActionMsg;
    const myCurrentKey = msg && msg.reactions && state.user
      ? normalizeReactionKey(msg.reactions[state.user.uid])
      : "";
    const activeSlots = customizing && Array.isArray(draftQuickReactions)
      ? draftQuickReactions
      : getActiveQuickReactions().map((i) => i.key);

    els.reactionPickerGrid.innerHTML = "";

    if (activeTab === "emojis") {
      els.reactionPickerGrid.className = "reaction-emoji-grid";
      const cat = STANDARD_EMOJI_CATEGORIES.find((c) => c.id === activeCategory) || STANDARD_EMOJI_CATEGORIES[0];
      for (const emoji of cat.emojis) {
        const slotIndex = customizing ? activeSlots.indexOf(emoji) : -1;
        const isSelected = customizing ? slotIndex !== -1 : myCurrentKey === emoji;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "react-emoji-btn" + (isSelected ? " is-active" : "");
        btn.title = emoji;
        btn.setAttribute("aria-label", emoji);
        btn.innerHTML = `${renderReactionVisual(emoji)}` +
          (customizing && slotIndex !== -1 ? `<span class="reaction-slot-badge">${slotIndex + 1}</span>` : "");
        btn.addEventListener("click", () => handlePickedReaction(emoji));
        els.reactionPickerGrid.appendChild(btn);
      }
      return;
    }

    // Custom SVG Pack Tab (Starter + Premium Exclusive)
    els.reactionPickerGrid.className = "reaction-svg-sections";
    const unlocked = hasPremiumSvgAccess();
    const freeItems = CUSTOM_SVG_REACTIONS.filter((r) => r.tier === "free");
    const premiumItems = CUSTOM_SVG_REACTIONS.filter((r) => r.tier === "premium");

    const buildSection = (titleText, badgeText, items, isPremSection) => {
      const sec = document.createElement("div");
      sec.className = "react-svg-section";

      const head = document.createElement("div");
      head.className = "react-svg-section-head";
      head.innerHTML = `<span class="react-svg-section-title">${titleText}</span>` +
        (badgeText ? `<span class="react-svg-tier-pill ${isPremSection ? "is-premium" : "is-free"}">${badgeText}</span>` : "");
      sec.appendChild(head);

      const grid = document.createElement("div");
      grid.className = "reaction-grid";
      for (const item of items) {
        const locked = isPremSection && !unlocked;
        const slotIndex = customizing ? activeSlots.indexOf(item.key) : -1;
        const isSelected = customizing ? slotIndex !== -1 : myCurrentKey === item.key;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "reaction-grid-item" +
          (isSelected ? " active-slot" : "") +
          (isPremSection ? " is-premium-card" : "") +
          (locked ? " is-locked" : "");
        btn.innerHTML =
          `<div class="reaction-svg-icon-wrap">${item.svg}</div>` +
          `<span class="reaction-svg-label">${item.label}</span>` +
          (customizing && slotIndex !== -1 ? `<span class="reaction-slot-badge">${slotIndex + 1}</span>` : "") +
          (locked
            ? `<span class="reaction-lock-badge" title="Niribili Premium"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M18 10h-1V7a5 5 0 0 0-10 0v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3h-6V7z"/></svg></span>`
            : (isPremSection ? `<span class="reaction-pro-dot" title="Premium SVG">✦</span>` : ""));

        btn.addEventListener("click", () => handlePickedReaction(item.key));
        grid.appendChild(btn);
      }
      sec.appendChild(grid);
      return sec;
    };

    els.reactionPickerGrid.appendChild(buildSection("Niribili Starter SVGs", "Free", freeItems, false));
    els.reactionPickerGrid.appendChild(
      buildSection(
        "Niribili Exclusive Pack",
        unlocked ? "✦ Premium Unlocked" : "👑 Premium",
        premiumItems,
        true
      )
    );
  }

  function renderReactionPickerSheet() {
    const customizing = state.customizingReactions;
    els.reactionPickerTitle.textContent = customizing ? "Customize Reactions" : "React";
    els.reactionPickerHint.textContent = customizing
      ? `Tap a slot above, then pick any emoji from your keyboard or SVGs below.`
      : `Tap the keyboard box for any emoji, or choose below.`;
    els.btnToggleCustomizeReact.textContent = customizing ? "Cancel" : "Customize";
    els.btnToggleCustomizeReact.classList.toggle("is-active", customizing);
    els.reactionCustomizeFooter.classList.toggle("hidden", !customizing);

    if (customizeTray) {
      customizeTray.classList.toggle("hidden", !customizing);
      if (customizing) renderCustomizeSlots(false);
    }

    if (tabEmojisBtn) tabEmojisBtn.classList.toggle("active", activeTab === "emojis");
    if (tabSvgsBtn) tabSvgsBtn.classList.toggle("active", activeTab === "svgs");

    if (svgBanner) {
      const showBanner = activeTab === "svgs" && !hasPremiumSvgAccess();
      svgBanner.classList.toggle("hidden", !showBanner);
    }

    if (kbdInput) {
      kbdInput.placeholder = customizing
        ? `Pick emoji for slot ${selectedSlotIndex + 1} from keyboard…`
        : "Pick any emoji from your keyboard…";
    }

    renderRecentReactionsRow();
    renderCategoryBar();
    renderReactionPickerGrid();
  }

  /* =========================================================================
     WIRE MODAL & KEYBOARD EMOJI INPUT LISTENERS
     ========================================================================= */
  if (els.btnCloseReactionPicker) {
    els.btnCloseReactionPicker.addEventListener("click", closeReactionPickerModal);
  }
  if (els.reactionPickerModal) {
    els.reactionPickerModal.addEventListener("click", (e) => {
      if (e.target === els.reactionPickerModal) closeReactionPickerModal();
    });
  }

  if (els.btnToggleCustomizeReact) {
    els.btnToggleCustomizeReact.addEventListener("click", () => {
      state.customizingReactions = !state.customizingReactions;
      if (state.customizingReactions) {
        draftQuickReactions = [...getActiveQuickReactions().map((i) => i.key)];
        selectedSlotIndex = 0;
      } else {
        draftQuickReactions = null;
      }
      renderReactionPickerSheet();
    });
  }

  if (els.btnResetReactions) {
    els.btnResetReactions.addEventListener("click", async () => {
      draftQuickReactions = [...DEFAULT_QUICK_REACTIONS];
      state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
      selectedSlotIndex = 0;
      try {
        await db.meta.put({ key: "quickReactions", value: [...state.quickReactions] });
      } catch (_) {}
      renderReactionPickerSheet();
      showToast("Quick reactions reset to default.");
    });
  }

  if (els.btnSaveReactions) {
    els.btnSaveReactions.addEventListener("click", async () => {
      const toSave = Array.isArray(draftQuickReactions) && draftQuickReactions.length === 6
        ? [...draftQuickReactions]
        : [...DEFAULT_QUICK_REACTIONS];
      state.quickReactions = toSave;
      try {
        await db.meta.put({ key: "quickReactions", value: toSave });
      } catch (_) {}
      state.customizingReactions = false;
      draftQuickReactions = null;
      renderReactionPickerSheet();
      showToast("Quick reaction bar saved!");
    });
  }

  if (tabEmojisBtn) {
    tabEmojisBtn.addEventListener("click", () => {
      activeTab = "emojis";
      renderReactionPickerSheet();
    });
  }
  if (tabSvgsBtn) {
    tabSvgsBtn.addEventListener("click", () => {
      activeTab = "svgs";
      renderReactionPickerSheet();
    });
  }

  if (kbdInput) {
    let hintTimer = null;
    const showKbdHint = (msg) => {
      if (!kbdHint) return;
      kbdHint.textContent = msg;
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(() => {
        if (kbdHint) kbdHint.textContent = "";
      }, 2200);
    };

    kbdInput.addEventListener("input", () => {
      const raw = kbdInput.value;
      if (!raw) return;
      const emoji = extractSingleEmoji(raw);
      if (emoji) {
        kbdInput.value = "";
        if (kbdHint) kbdHint.textContent = "";
        handlePickedReaction(emoji);
        if (state.customizingReactions && kbdInput) {
          kbdInput.placeholder = `Pick emoji for slot ${selectedSlotIndex + 1} from keyboard…`;
        }
      } else {
        // Clear non-emoji text gently so user knows to use their emoji keyboard
        kbdInput.value = "";
        showKbdHint("Use your keyboard's emoji picker 😊");
      }
    });
  }

  return {
    DEFAULT_QUICK_REACTIONS,
    CUSTOM_SVG_REACTIONS,
    loadSavedReactionPrefs,
    getActiveQuickReactions,
    normalizeReactionKey,
    getReactionUnicodeEmoji,
    getReactionSvg,
    renderReactionVisual,
    formatReactionNotifBody,
    formatReactionChatListPreview,
    openFloatingReactionBar,
    closeFloatingReactionBar,
    openReactionPickerModal,
    closeReactionPickerModal,
    hasPremiumSvgAccess
  };
}
