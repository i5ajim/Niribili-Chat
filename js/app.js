import { initNiribiliVoiceCalling } from "/js/calling.js";
import { initNiribiliGroupsV1 } from "/js/groups.js";
import { initNiribiliCloudinaryHDMedia } from "/js/media.js";
import { initNiribiliAdminPanel } from "/js/admin.js";
import { initNiribiliUiFeatures } from "/js/ui-features.js";
import { initNiribiliBackup } from "/js/backup.js";
import { initInChatBackgroundAlertSystem, initBatterySaverMode, initComposerSuggestPopup } from "/js/system-controls.js";
import { initNiribiliTurboNet, initPwaSupport } from "/js/network-pwa.js";
import { initNiribiliCrypto } from "/js/crypto.js";
import { initNiribiliMessaging } from "/js/messaging.js";
import { initNiribiliFirebaseCore } from "/js/firebase-core.js";
import { initNiribiliStickers } from "/js/stickers.js";
/* =========================================================================
   1. FIREBASE CONFIGURATION (Niribili-Chat)
   ========================================================================= */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDcE0qGx3cQieU1bPtMk9W3i4A1T0XlUrw",
  authDomain: "niribili-chat.firebaseapp.com",
  databaseURL: "https://niribili-chat-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "niribili-chat",
  storageBucket: "niribili-chat.firebasestorage.app",
  messagingSenderId: "617163926540",
  appId: "1:617163926540:web:656b32a11bb58731c5d229"
};

const isFirebaseConfigured = () =>
  Boolean(
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY" &&
    FIREBASE_CONFIG.databaseURL &&
    !FIREBASE_CONFIG.databaseURL.includes("YOUR_PROJECT_ID")
  );

/* =========================================================================
   2. LOCAL-FIRST STORAGE — DEXIE.JS (IndexedDB)
   ========================================================================= */
function createLocalDB() {
  if (typeof window.Dexie === "function") {
    const dexieDb = new window.Dexie("RelayLocalChatDB");
    dexieDb.version(1).stores({
      meta: "key",
      contacts: "uid, &username, displayName, lastMessageAt, unreadCount",
      messages: "++id, &clientMsgId, chatUid, senderUid, timestamp, [chatUid+timestamp]"
    });
    dexieDb.version(2).stores({
      meta: "key",
      contacts: "uid, &username, displayName, lastMessageAt, unreadCount, pinned, muted, archived",
      messages: "++id, &clientMsgId, chatUid, senderUid, timestamp, [chatUid+timestamp]"
    });
    dexieDb.version(3).stores({
      meta: "key",
      contacts: "uid, &username, displayName, lastMessageAt, unreadCount, pinned, muted, archived",
      messages: "++id, &clientMsgId, chatUid, senderUid, timestamp, [chatUid+timestamp]",
      mediaBlobs: "clientMsgId, chatUid, createdAt, driveFileId, cloudinaryPublicId"
    });
    dexieDb.version(4).stores({
      meta: "key",
      contacts: "uid, username, displayName, lastMessageAt, unreadCount, pinned, muted, archived",
      messages: "++id, &clientMsgId, chatUid, senderUid, timestamp, [chatUid+timestamp]",
      mediaBlobs: "clientMsgId, chatUid, createdAt, driveFileId, cloudinaryPublicId"
    });
    dexieDb.version(5).stores({
      meta: "key",
      contacts: "uid, username, displayName, lastMessageAt, unreadCount, pinned, muted, archived",
      messages: "++id, &clientMsgId, chatUid, senderUid, timestamp, [chatUid+timestamp]",
      mediaBlobs: "clientMsgId, chatUid, createdAt, driveFileId, cloudinaryPublicId",
      stickers: "id, createdAt, isFav, source"
    });
    return dexieDb;
  }

  const mem = { meta: new Map(), contacts: new Map(), messages: [], stickers: new Map(), nextId: 1 };
  return {
    meta: {
      async get(k) { return mem.meta.get(k); },
      async put(obj) { mem.meta.set(obj.key, obj); },
      async clear() { mem.meta.clear(); },
      async toArray() { return Array.from(mem.meta.values()); }
    },
    contacts: {
      async get(uid) { return mem.contacts.get(uid); },
      async put(obj) { mem.contacts.set(obj.uid, { ...obj }); },
      async update(uid, patch) {
        const cur = mem.contacts.get(uid);
        if (cur) mem.contacts.set(uid, { ...cur, ...patch });
      },
      async delete(uid) { mem.contacts.delete(uid); },
      async count() { return mem.contacts.size; },
      async clear() { mem.contacts.clear(); },
      async toArray() { return Array.from(mem.contacts.values()); },
      async bulkPut(arr) { for (const obj of arr) mem.contacts.set(obj.uid, { ...obj }); },
      orderBy(field) {
        return {
          reverse() {
            return {
              async toArray() {
                return Array.from(mem.contacts.values()).sort((a, b) => (b[field] || 0) - (a[field] || 0));
              }
            };
          }
        };
      }
    },
    messages: {
      async add(obj) {
        const rec = { ...obj, id: mem.nextId++ };
        mem.messages.push(rec);
        return rec.id;
      },
      async count() { return mem.messages.length; },
      async clear() { mem.messages = []; },
      async toArray() { return mem.messages.map((m) => ({ ...m })); },
      where(key) {
        return {
          equals(val) {
            return {
              async first() { return mem.messages.find((m) => m[key] === val); },
              async modify(patch) {
                mem.messages.forEach((m) => { if (m[key] === val) Object.assign(m, patch); });
              },
              async delete() {
                mem.messages = mem.messages.filter((m) => m[key] !== val);
              }
            };
          },
          between(low) {
            const targetUid = Array.isArray(low) ? low[0] : low;
            return {
              async toArray() {
                return mem.messages
                  .filter((m) => m.chatUid === targetUid)
                  .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
              }
            };
          }
        };
      }
    }
  };
}

const db = createLocalDB();

/* =========================================================================
   3. APP STATE & CONSTANTS
   ========================================================================= */
const SAVED_CHAT_UID = "__saved_messages__";
const DEFAULT_QUICK_REACTIONS = ["heart", "laugh", "wow", "sad", "like", "fire"];

const REACTION_ICONS = [
  {
    key: "heart",
    label: "Love",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 28.4C15.5 28.4 15 28.2 14.6 27.9C9.1 23.6 3.2 18.6 3.2 11.9C3.2 7.4 6.7 4 11.1 4C13.5 4 15.1 5.1 16 6.4C16.9 5.1 18.5 4 20.9 4C25.3 4 28.8 7.4 28.8 11.9C28.8 18.6 22.9 23.6 17.4 27.9C17 28.2 16.5 28.4 16 28.4Z" fill="url(#rg-heart)"/><path d="M7.2 11.4C7.2 8.7 9 7 11.2 7C12.1 7 12.6 7.5 12.4 8.2C12.2 8.8 11.6 9 11 9.2C9.6 9.6 8.9 10.6 8.8 12C8.7 12.7 8.1 13.1 7.6 12.9C7.3 12.7 7.2 12.1 7.2 11.4Z" fill="#ffffff" fill-opacity="0.45"/></svg>`
  },
  {
    key: "laugh",
    label: "Haha",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.5" rx="5.5" ry="2.6" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.35"/><circle cx="8.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><circle cx="23.5" cy="17.2" r="2.6" fill="url(#rg-cheek)"/><path d="M8.8 12.2C9.8 10.8 11.8 10.8 12.8 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M19.2 12.2C20.2 10.8 22.2 10.8 23.2 12.2" stroke="#5c2d0c" stroke-width="2.2" stroke-linecap="round"/><path d="M9.4 16.5H22.6C23.1 16.5 23.4 17 23.2 17.5C22.1 21.3 19.3 23.6 16 23.6C12.7 23.6 9.9 21.3 8.8 17.5C8.6 17 8.9 16.5 9.4 16.5Z" fill="#5c2d0c"/><path d="M10.4 17.3H21.6C21.3 18.4 20.8 19.1 20.1 19.1H11.9C11.2 19.1 10.7 18.4 10.4 17.3Z" fill="#ffffff"/><path d="M12.5 21.6C13.5 20.6 14.7 20.2 16 20.2C17.3 20.2 18.5 20.6 19.5 21.6C18.5 22.7 17.3 23.2 16 23.2C14.7 23.2 13.5 22.7 12.5 21.6Z" fill="#fb7185"/><path d="M6.4 13.6C4.7 15.2 3.2 16.6 3.7 18.1C4.2 19.5 6 19.8 7 18.7C8 17.6 7.4 15.4 6.4 13.6Z" fill="url(#lg-tear)"/><path d="M25.6 13.6C27.3 15.2 28.8 16.6 28.3 18.1C27.8 19.5 26 19.8 25 18.7C24 17.6 24.6 15.4 25.6 13.6Z" fill="url(#lg-tear)"/></svg>`
  },
  {
    key: "wow",
    label: "Wow",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.5" ry="2.4" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.35"/><path d="M9.4 9.5C10.5 8.4 12.1 8.2 13.2 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M22.6 9.5C21.5 8.4 19.9 8.2 18.8 8.8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="11.3" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="10.7" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="20.7" cy="13.5" rx="1.9" ry="2.3" fill="#451a03"/><circle cx="20.1" cy="12.7" r="0.7" fill="#ffffff"/><ellipse cx="16" cy="21.4" rx="3.2" ry="4.2" fill="#5c2d0c"/><ellipse cx="16" cy="23.2" rx="1.8" ry="1.3" fill="#9a3412"/></svg>`
  },
  {
    key: "sad",
    label: "Sad",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-sad-face)"/><ellipse cx="11.5" cy="8.5" rx="5.2" ry="2.4" transform="rotate(-18 11.5 8.5)" fill="#ffffff" fill-opacity="0.32"/><path d="M8.8 11.2C10.2 10.9 11.7 10.2 12.8 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><path d="M23.2 11.2C21.8 10.9 20.3 10.2 19.2 9.2" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/><circle cx="11.4" cy="14.2" r="1.9" fill="#451a03"/><circle cx="10.8" cy="13.5" r="0.65" fill="#ffffff"/><circle cx="20.6" cy="14.2" r="1.9" fill="#451a03"/><circle cx="20" cy="13.5" r="0.65" fill="#ffffff"/><path d="M11.6 22.2C12.8 20.4 14.3 19.6 16 19.6C17.7 19.6 19.2 20.4 20.4 22.2" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M23.2 16.4C24.7 18.8 25.5 20.4 25.5 21.8C25.5 23.4 24.4 24.6 23 24.6C21.6 24.6 20.5 23.4 20.5 21.8C20.5 20.4 21.4 18.8 23.2 16.4Z" fill="url(#lg-tear)"/><circle cx="22.1" cy="21.5" r="0.85" fill="#ffffff" fill-opacity="0.75"/></svg>`
  },
  {
    key: "like",
    label: "Like",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 14.8C8.8 14 9.4 13.4 10.2 13.4H11.8V22.4H10.2C9.4 22.4 8.8 21.8 8.8 21V14.8Z" fill="#ffffff"/><path d="M13.3 13.8L16.3 8.9C16.7 8.2 17.6 7.9 18.3 8.3C18.9 8.6 19.2 9.3 19.1 10L18.5 13H22.1C23.3 13 24.1 14.1 23.8 15.2L22.5 20.6C22.2 21.7 21.2 22.4 20.1 22.4H13.3V13.8Z" fill="#ffffff"/></svg>`
  },
  {
    key: "fire",
    label: "Fire",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M17.2 3.2C18.4 7.6 15.3 10.4 13.6 12.8C11.8 15.3 10.5 17.4 10.5 20.2C10.5 24.6 13.8 28.2 18.1 28.2C22.8 28.2 26.2 24.6 26.2 19.8C26.2 15.2 23.5 11.2 21.5 9.2C21.2 11.2 20.2 12.6 18.8 13.1C19.6 9.6 19.1 5.9 17.2 3.2Z" fill="url(#rg-fire-outer)"/><path d="M10.2 12.2C8.1 14.5 6.4 17.3 6.4 20.6C6.4 25.1 9.9 28.4 14.6 28.4C11.9 27.2 10.4 24.6 10.4 21.4C10.4 18.2 11.7 15.6 13.2 13.6C12 13.8 10.9 13.3 10.2 12.2Z" fill="url(#rg-fire-outer)"/><path d="M17.2 16.4C17.8 18.5 16.4 20 15.5 21.2C14.6 22.4 14 23.5 14 24.8C14 26.7 15.6 28.1 17.6 28.1C19.8 28.1 21.4 26.5 21.4 24.3C21.4 21.7 19.8 19.2 17.2 16.4Z" fill="url(#lg-fire-inner)"/></svg>`
  },
  {
    key: "love_eyes",
    label: "Adore",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><path d="M10.8 16.1C10.5 16.1 7 13.5 7 11.1C7 9.7 8.1 8.8 9.4 8.8C10.1 8.8 10.6 9.2 10.8 9.7C11 9.2 11.5 8.8 12.2 8.8C13.5 8.8 14.6 9.7 14.6 11.1C14.6 13.5 11.1 16.1 10.8 16.1Z" fill="url(#rg-heart)"/><path d="M21.2 16.1C20.9 16.1 17.4 13.5 17.4 11.1C17.4 9.7 18.5 8.8 19.8 8.8C20.5 8.8 21 9.2 21.2 9.7C21.4 9.2 21.9 8.8 22.6 8.8C23.9 8.8 25 9.7 25 11.1C25 13.5 21.5 16.1 21.2 16.1Z" fill="url(#rg-heart)"/><path d="M10.6 18.8H21.4C20.7 22.1 18.6 24 16 24C13.4 24 11.3 22.1 10.6 18.8Z" fill="#5c2d0c"/><path d="M13 22.4C13.9 21.4 14.9 21 16 21C17.1 21 18.1 21.4 19 22.4C18.1 23.3 17.1 23.7 16 23.7C14.9 23.7 13.9 23.3 13 22.4Z" fill="#fb7185"/></svg>`
  },
  {
    key: "angry",
    label: "Angry",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-angry)"/><ellipse cx="11.5" cy="8.2" rx="5" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.28"/><path d="M8.8 11.4L13.6 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><path d="M23.2 11.4L18.4 13.6" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/><circle cx="11.4" cy="15.2" r="1.7" fill="#450a0a"/><circle cx="20.6" cy="15.2" r="1.7" fill="#450a0a"/><path d="M11.6 22.5C12.8 20.6 14.4 19.9 16 19.9C17.6 19.9 19.2 20.6 20.4 22.5" stroke="#450a0a" stroke-width="2.2" stroke-linecap="round"/></svg>`
  },
  {
    key: "cool",
    label: "Cool",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><rect x="5.8" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><rect x="17" y="10.8" width="9.2" height="6.2" rx="2.6" fill="#0f172a"/><path d="M14.8 13.2H17.2" stroke="#0f172a" stroke-width="2.2"/><path d="M7.6 12.2L10.6 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M18.8 12.2L21.8 15.2" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/><path d="M11.4 20.6C12.8 22.4 14.5 23.1 16.4 23C18.2 22.9 19.7 22 20.8 20.4" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/></svg>`
  },
  {
    key: "kiss",
    label: "Kiss",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13" fill="url(#rg-face)"/><ellipse cx="11.5" cy="8.2" rx="5.2" ry="2.2" transform="rotate(-18 11.5 8.2)" fill="#ffffff" fill-opacity="0.34"/><circle cx="11.2" cy="13.6" r="1.9" fill="#451a03"/><circle cx="10.6" cy="12.9" r="0.65" fill="#ffffff"/><path d="M18.8 13.6C19.8 12.3 21.6 12.3 22.6 13.6" stroke="#5c2d0c" stroke-width="2.1" stroke-linecap="round"/><path d="M14.4 18.8C15.8 18.8 16.8 19.5 16.8 20.3C16.8 21.1 15.8 21.4 15.2 21.4C15.9 21.5 16.9 22 16.9 22.8C16.9 23.6 15.8 24.2 14.4 24.2" stroke="#5c2d0c" stroke-width="1.9" stroke-linecap="round"/><path d="M23.5 26.8C23.2 26.8 19.8 24.3 19.8 22.1C19.8 20.8 20.8 19.9 22 19.9C22.7 19.9 23.2 20.3 23.5 20.8C23.8 20.3 24.3 19.9 25 19.9C26.2 19.9 27.2 20.8 27.2 22.1C27.2 24.3 23.8 26.8 23.5 26.8Z" fill="url(#rg-heart)"/></svg>`
  },
  {
    key: "star",
    label: "Star",
    svg: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3.2L19.9 11.1L28.6 12.4L22.3 18.5L23.8 27.2L16 23.1L8.2 27.2L9.7 18.5L3.4 12.4L12.1 11.1L16 3.2Z" fill="url(#lg-gold)" stroke="#d97706" stroke-width="0.8" stroke-linejoin="round"/><path d="M16 6.2L18.4 11.2L13.6 12.8L16 6.2Z" fill="#ffffff" fill-opacity="0.45"/></svg>`
  },
  {
    key: "party",
    label: "Celebrate",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M16 7L17.8 12.8L23.6 14.6L17.8 16.4L16 22.2L14.2 16.4L8.4 14.6L14.2 12.8L16 7Z" fill="#fef08a"/><circle cx="23.5" cy="9.5" r="1.8" fill="#38bdf8"/><circle cx="9" cy="21.5" r="1.6" fill="#fb7185"/><circle cx="22.8" cy="22" r="1.4" fill="#6ee7b7"/></svg>`
  },
  {
    key: "clap",
    label: "Awesome",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-mint)"/><ellipse cx="11.8" cy="8.4" rx="5.2" ry="2.2" transform="rotate(-20 11.8 8.4)" fill="#ffffff" fill-opacity="0.28"/><path d="M10.2 16.2L14.2 20.2L22.2 12.2" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    key: "hundred",
    label: "100%",
    svg: `<svg viewBox="0 0 32 32" fill="none"><rect x="3" y="4" width="26" height="24" rx="8" fill="url(#rg-heart)"/><text x="16" y="19.5" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="Inter,sans-serif">100</text><path d="M8 23.2H24" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  {
    key: "mindblown",
    label: "Spark",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-like)"/><path d="M17.5 6.5L10.2 17.2H15.8L14.5 25.5L21.8 14.8H16.2L17.5 6.5Z" fill="#fef08a"/></svg>`
  },
  {
    key: "pray",
    label: "Thanks",
    svg: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="13.5" fill="url(#lg-purple)"/><path d="M15.4 8.4L10.4 18.8C10 19.7 10.6 20.8 11.6 20.8H15.4V8.4Z" fill="#fde68a"/><path d="M16.6 8.4L21.6 18.8C22 19.7 21.4 20.8 20.4 20.8H16.6V8.4Z" fill="#fbbf24"/><path d="M11 22.8H21" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round"/></svg>`
  }
];

const LEGACY_EMOJI_TO_KEY = { "❤️": "heart", "😂": "laugh", "😮": "wow", "😢": "sad", "👍": "like", "🔥": "fire" };
const REACTION_KEY_TO_EMOJI = {
  heart: "❤️",
  laugh: "😂",
  wow: "😮",
  sad: "😢",
  angry: "😡",
  like: "👍",
  fire: "🔥",
  star: "⭐",
  party: "🎉",
  clap: "👏",
  hundred: "💯",
  mindblown: "🤯",
  pray: "🙏"
};

function getReactionUnicodeEmoji(val) {
  if (!val) return "";
  if (REACTION_KEY_TO_EMOJI[val]) return REACTION_KEY_TO_EMOJI[val];
  if (LEGACY_EMOJI_TO_KEY[val]) return val;
  const norm = normalizeReactionKey(val);
  return REACTION_KEY_TO_EMOJI[norm] || "❤️";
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

function normalizeReactionKey(val) {
  if (!val) return "";
  if (LEGACY_EMOJI_TO_KEY[val]) return LEGACY_EMOJI_TO_KEY[val];
  return REACTION_ICONS.some((r) => r.key === val) ? val : "heart";
}

function getReactionSvg(key) {
  const norm = normalizeReactionKey(key);
  const found = REACTION_ICONS.find((r) => r.key === norm);
  return found ? found.svg : REACTION_ICONS[0].svg;
}

function getActiveQuickReactions() {
  const keys = Array.isArray(state.quickReactions) && state.quickReactions.length === 6
    ? state.quickReactions
    : DEFAULT_QUICK_REACTIONS;
  return keys
    .map((k) => REACTION_ICONS.find((r) => r.key === k))
    .filter(Boolean);
}

function makeChatPatternUri(innerSvg, strokeColor, opacity) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120' fill='none' stroke='${strokeColor}' stroke-width='1.35' stroke-linecap='round' stroke-linejoin='round' opacity='${opacity}'>${innerSvg}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const CHAT_THEMES = [
  {
    key: "blue",
    label: "Midnight Ocean",
    short: "Ocean",
    tag: "Default",
    swatch: "#2563eb",
    gradient: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 54%, #1e40af 100%)",
    outBorder: "rgba(147, 197, 253, 0.34)",
    outShadow: "rgba(37, 99, 235, 0.26)",
    inDarkBg: "#111827",
    inDarkBorder: "rgba(96, 165, 250, 0.22)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(37, 99, 235, 0.14)",
    darkGlow: "radial-gradient(circle at 86% 14%, rgba(37, 99, 235, 0.20), transparent 52%), radial-gradient(circle at 12% 88%, rgba(56, 189, 248, 0.12), transparent 48%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 86% 14%, rgba(56, 189, 248, 0.18), transparent 54%), radial-gradient(circle at 12% 88%, rgba(37, 99, 235, 0.11), transparent 50%)",
    lightBase: "#eef5ff",
    patternDarkColor: "#60a5fa",
    patternLightColor: "#2563eb",
    patternSvg: `<path d='M16 32c5-5 11-5 16 0s11 5 16 0'/><path d='M72 90c5-5 11-5 16 0s11 5 16 0'/><path d='M86 20a9 9 0 1 0 10 10 7 7 0 0 1-10-10z'/><path d='M30 82l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'/><circle cx='62' cy='52' r='2'/><circle cx='18' cy='102' r='1.5'/><path d='M58 18l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z'/>`,
    miniBg: "linear-gradient(145deg, #0b1938 0%, #091024 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#1d4ed8"/><path d="M5 14.5c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0" stroke="#7dd3fc" stroke-width="2.1" stroke-linecap="round"/><path d="M6.5 17.5c1.8-1.5 3.6-1.5 5.4 0s3.6 1.5 5.4 0" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round"/><path d="M14.5 6.2a4.2 4.2 0 1 0 4.6 4.6 3.2 3.2 0 0 1-4.6-4.6z" fill="#fde047"/></svg>`
  },
  {
    key: "new_year_2027",
    specialKicker: "New Year Special",
    label: "New Year Special · Golden Fireworks",
    short: "Golden Fireworks",
    tag: "New Year Special",
    swatch: "#f59e0b",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 48%, #92400e 100%)",
    outBorder: "rgba(254, 240, 138, 0.50)",
    outShadow: "rgba(217, 119, 6, 0.36)",
    inDarkBg: "#13162a",
    inDarkBorder: "rgba(253, 224, 71, 0.26)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(217, 119, 6, 0.20)",
    darkGlow: "radial-gradient(circle at 76% 18%, rgba(251, 191, 36, 0.24), transparent 52%), radial-gradient(circle at 22% 84%, rgba(244, 63, 94, 0.16), transparent 50%)",
    darkBase: "#040612",
    lightGlow: "radial-gradient(circle at 76% 18%, rgba(251, 191, 36, 0.20), transparent 54%), radial-gradient(circle at 22% 84%, rgba(244, 114, 182, 0.12), transparent 50%)",
    lightBase: "#fffbeb",
    patternDarkColor: "#fde047",
    patternLightColor: "#d97706",
    patternSvg: `<path d='M30 20l2.4 6.6 6.6 2.4-6.6 2.4-2.4 6.6-2.4-6.6-6.6-2.4 6.6-2.4z'/><path d='M92 78l2.2 6 6 2.2-6 2.2-2.2 6-2.2-6-6-2.2 6-2.2z'/><path d='M88 20v16M80 28h16M82.5 22.5l11 11M93.5 22.5l-11 11'/><circle cx='24' cy='92' r='2'/>`,
    fullSceneDarkUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22gSky%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23030512%22%2F%3E%3Cstop%20offset%3D%2236%25%22%20stop-color%3D%22%230c102d%22%2F%3E%3Cstop%20offset%3D%2270%25%22%20stop-color%3D%22%231e1332%22%2F%3E%3Cstop%20offset%3D%2288%25%22%20stop-color%3D%22%23150b1f%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2307050f%22%2F%3E%3C%2FlinearGradient%3E%3CradialGradient%20id%3D%22gGoldHalo%22%20cx%3D%2274%25%22%20cy%3D%2222%25%22%20r%3D%2244%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fbbf24%22%20stop-opacity%3D%220.28%22%2F%3E%3Cstop%20offset%3D%2250%25%22%20stop-color%3D%22%23f59e0b%22%20stop-opacity%3D%220.09%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23000000%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3CradialGradient%20id%3D%22gRoseHalo%22%20cx%3D%2224%25%22%20cy%3D%2233%25%22%20r%3D%2240%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fb7185%22%20stop-opacity%3D%220.22%22%2F%3E%3Cstop%20offset%3D%2255%25%22%20stop-color%3D%22%23be185d%22%20stop-opacity%3D%220.06%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23000000%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3CradialGradient%20id%3D%22gHoriz%22%20cx%3D%2250%25%22%20cy%3D%2284%25%22%20r%3D%2254%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fde68a%22%20stop-opacity%3D%220.20%22%2F%3E%3Cstop%20offset%3D%2250%25%22%20stop-color%3D%22%23f59e0b%22%20stop-opacity%3D%220.07%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23000000%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3Cfilter%20id%3D%22fwBlur%22%20x%3D%22-60%25%22%20y%3D%22-60%25%22%20width%3D%22220%25%22%20height%3D%22220%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%223.4%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23gSky)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23gGoldHalo)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23gRoseHalo)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23gHoriz)%22%2F%3E%3Cg%3E%3Ccircle%20cx%3D%22314%22%20cy%3D%22174%22%20r%3D%2212.8%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.40%22%20filter%3D%22url(%23fwBlur)%22%2F%3E%3Cpath%20d%3D%22M326.8%20174.0%20Q351.7%20177.5%20372.0%20182.1%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22372.0%22%20cy%3D%22182.1%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M325.5%20179.5%20Q348.0%20193.8%20366.3%20207.3%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22366.3%22%20cy%3D%22207.3%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M322.0%20184.0%20Q337.5%20207.0%20350.2%20227.5%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22350.2%22%20cy%3D%22227.5%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M316.8%20186.4%20Q322.4%20214.2%20326.9%20238.7%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22326.9%22%20cy%3D%22238.7%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M311.2%20186.4%20Q305.6%20214.2%20301.1%20238.7%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22301.1%22%20cy%3D%22238.7%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M306.0%20184.0%20Q290.5%20207.0%20277.8%20227.5%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22277.8%22%20cy%3D%22227.5%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M302.5%20179.5%20Q280.0%20193.8%20261.7%20207.3%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22261.7%22%20cy%3D%22207.3%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M301.2%20174.0%20Q276.3%20177.5%20256.0%20182.1%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22256.0%22%20cy%3D%22182.1%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M302.5%20168.5%20Q280.0%20161.1%20261.7%20157.0%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22261.7%22%20cy%3D%22157.0%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M306.0%20164.0%20Q290.5%20148.0%20277.8%20136.8%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22277.8%22%20cy%3D%22136.8%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M311.2%20161.6%20Q305.6%20140.7%20301.1%20125.6%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22301.1%22%20cy%3D%22125.6%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M316.8%20161.6%20Q322.4%20140.7%20326.9%20125.6%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22326.9%22%20cy%3D%22125.6%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M322.0%20164.0%20Q337.5%20148.0%20350.2%20136.8%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.72%22%2F%3E%3Ccircle%20cx%3D%22350.2%22%20cy%3D%22136.8%22%20r%3D%221.7%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3Cpath%20d%3D%22M325.5%20168.5%20Q348.0%20161.1%20366.3%20157.0%22%20stroke%3D%22%23fde047%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22366.3%22%20cy%3D%22157.0%22%20r%3D%221.2%22%20fill%3D%22%23fffbeb%22%20opacity%3D%220.72%22%2F%3E%3C%2Fg%3E%3Cg%3E%3Ccircle%20cx%3D%22102%22%20cy%3D%22248%22%20r%3D%229.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.35%22%20filter%3D%22url(%23fwBlur)%22%2F%3E%3Cpath%20d%3D%22M111.7%20248.0%20Q130.6%20250.6%20146.0%20254.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%22146.0%22%20cy%3D%22254.2%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M110.4%20252.8%20Q126.8%20264.9%20140.1%20276.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%22140.1%22%20cy%3D%22276.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M106.8%20256.4%20Q116.3%20275.4%20124.0%20292.3%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%22124.0%22%20cy%3D%22292.3%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M102.0%20257.7%20Q102.0%20279.2%20102.0%20298.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%22102.0%22%20cy%3D%22298.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M97.2%20256.4%20Q87.7%20275.4%2080.0%20292.3%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%2280.0%22%20cy%3D%22292.3%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M93.6%20252.8%20Q77.2%20264.9%2063.9%20276.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%2263.9%22%20cy%3D%22276.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M92.3%20248.0%20Q73.4%20250.6%2058.0%20254.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%2258.0%22%20cy%3D%22254.2%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M93.6%20243.2%20Q77.2%20236.3%2063.9%20232.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%2263.9%22%20cy%3D%22232.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M97.2%20239.6%20Q87.7%20225.9%2080.0%20216.1%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%2280.0%22%20cy%3D%22216.1%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M102.0%20238.3%20Q102.0%20222.0%20102.0%20210.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%22102.0%22%20cy%3D%22210.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M106.8%20239.6%20Q116.3%20225.9%20124.0%20216.1%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.64%22%2F%3E%3Ccircle%20cx%3D%22124.0%22%20cy%3D%22216.1%22%20r%3D%221.7%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3Cpath%20d%3D%22M110.4%20243.2%20Q126.8%20236.3%20140.1%20232.2%22%20stroke%3D%22%23fda4af%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.46%22%2F%3E%3Ccircle%20cx%3D%22140.1%22%20cy%3D%22232.2%22%20r%3D%221.2%22%20fill%3D%22%23fff1f2%22%20opacity%3D%220.64%22%2F%3E%3C%2Fg%3E%3Cg%3E%3Ccircle%20cx%3D%22188%22%20cy%3D%22118%22%20r%3D%226.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.29%22%20filter%3D%22url(%23fwBlur)%22%2F%3E%3Cpath%20d%3D%22M194.2%20118.0%20Q206.2%20119.7%20216.0%20121.9%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22216.0%22%20cy%3D%22121.9%22%20r%3D%221.7%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M193.0%20121.6%20Q202.7%20130.4%20210.7%20138.4%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.37%22%2F%3E%3Ccircle%20cx%3D%22210.7%22%20cy%3D%22138.4%22%20r%3D%221.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M189.9%20123.9%20Q193.6%20137.0%20196.7%20148.5%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22196.7%22%20cy%3D%22148.5%22%20r%3D%221.7%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M186.1%20123.9%20Q182.4%20137.0%20179.3%20148.5%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.37%22%2F%3E%3Ccircle%20cx%3D%22179.3%22%20cy%3D%22148.5%22%20r%3D%221.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M183.0%20121.6%20Q173.3%20130.4%20165.3%20138.4%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22165.3%22%20cy%3D%22138.4%22%20r%3D%221.7%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M181.8%20118.0%20Q169.8%20119.7%20160.0%20121.9%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.37%22%2F%3E%3Ccircle%20cx%3D%22160.0%22%20cy%3D%22121.9%22%20r%3D%221.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M183.0%20114.4%20Q173.3%20109.0%20165.3%20105.5%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22165.3%22%20cy%3D%22105.5%22%20r%3D%221.7%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M186.1%20112.1%20Q182.4%20102.4%20179.3%2095.3%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.37%22%2F%3E%3Ccircle%20cx%3D%22179.3%22%20cy%3D%2295.3%22%20r%3D%221.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M189.9%20112.1%20Q193.6%20102.4%20196.7%2095.3%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.52%22%2F%3E%3Ccircle%20cx%3D%22196.7%22%20cy%3D%2295.3%22%20r%3D%221.7%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3Cpath%20d%3D%22M193.0%20114.4%20Q202.7%20109.0%20210.7%20105.5%22%20stroke%3D%22%23fcd34d%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.37%22%2F%3E%3Ccircle%20cx%3D%22210.7%22%20cy%3D%22105.5%22%20r%3D%221.2%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.52%22%2F%3E%3C%2Fg%3E%3Cg%20filter%3D%22url(%23fwBlur)%22%20opacity%3D%220.45%22%3E%3Ccircle%20cx%3D%2258%22%20cy%3D%22148%22%20r%3D%223.4%22%20fill%3D%22%23fde047%22%2F%3E%3Ccircle%20cx%3D%22366%22%20cy%3D%22294%22%20r%3D%224%22%20fill%3D%22%23fb923c%22%2F%3E%3Ccircle%20cx%3D%22242%22%20cy%3D%22264%22%20r%3D%223%22%20fill%3D%22%23fda4af%22%2F%3E%3Ccircle%20cx%3D%2288%22%20cy%3D%22396%22%20r%3D%223.6%22%20fill%3D%22%23fde68a%22%2F%3E%3Ccircle%20cx%3D%22348%22%20cy%3D%22442%22%20r%3D%223.2%22%20fill%3D%22%23fcd34d%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23fef08a%22%20opacity%3D%220.62%22%3E%3Cpath%20d%3D%22M254%2096%20l2.2%206.2%206.2%202.2%20-6.2%202.2%20-2.2%206.2%20-2.2%20-6.2%20-6.2%20-2.2%206.2%20-2.2%20z%22%2F%3E%3Cpath%20d%3D%22M54%20328%20l1.7%204.8%204.8%201.7%20-4.8%201.7%20-1.7%204.8%20-1.7%20-4.8%20-4.8%20-1.7%204.8%20-1.7%20z%22%2F%3E%3Cpath%20d%3D%22M368%20358%20l1.8%205%205%201.8%20-5%201.8%20-1.8%205%20-1.8%20-5%20-5%20-1.8%205%20-1.8%20z%22%2F%3E%3Ccircle%20cx%3D%22148%22%20cy%3D%22158%22%20r%3D%221.5%22%2F%3E%3Ccircle%20cx%3D%22272%22%20cy%3D%22298%22%20r%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%22386%22%20cy%3D%22212%22%20r%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%22116%22%20cy%3D%22452%22%20r%3D%221.5%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.085%22%20fill%3D%22%23fde68a%22%20stroke%3D%22%23fde68a%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22350%22%20x2%3D%22308%22%20y2%3D%22350%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22424%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22442%22%20x2%3D%22308%22%20y2%3D%22442%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23151024%22%20opacity%3D%220.88%22%3E%3Crect%20x%3D%2218%22%20y%3D%22628%22%20width%3D%2228%22%20height%3D%22152%22%2F%3E%3Crect%20x%3D%2292%22%20y%3D%22642%22%20width%3D%2238%22%20height%3D%22138%22%2F%3E%3Crect%20x%3D%22182%22%20y%3D%22624%22%20width%3D%2234%22%20height%3D%22156%22%2F%3E%3Crect%20x%3D%22268%22%20y%3D%22636%22%20width%3D%2242%22%20height%3D%22144%22%2F%3E%3Crect%20x%3D%22352%22%20y%3D%22622%22%20width%3D%2236%22%20height%3D%22158%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23090714%22%3E%3Crect%20x%3D%220%22%20y%3D%22666%22%20width%3D%2236%22%20height%3D%22114%22%2F%3E%3Crect%20x%3D%2234%22%20y%3D%22642%22%20width%3D%2230%22%20height%3D%22138%22%2F%3E%3Crect%20x%3D%2266%22%20y%3D%22676%22%20width%3D%2242%22%20height%3D%22104%22%2F%3E%3Crect%20x%3D%22110%22%20y%3D%22652%22%20width%3D%2234%22%20height%3D%22128%22%2F%3E%3Crect%20x%3D%22146%22%20y%3D%22684%22%20width%3D%2256%22%20height%3D%2296%22%2F%3E%3Cpath%20d%3D%22M206%20780%20L206%20646%20L218%20646%20L221%20612%20L224%20646%20L236%20646%20L236%20780%20Z%22%2F%3E%3Crect%20x%3D%22240%22%20y%3D%22670%22%20width%3D%2248%22%20height%3D%22110%22%2F%3E%3Crect%20x%3D%22290%22%20y%3D%22638%22%20width%3D%2236%22%20height%3D%22142%22%2F%3E%3Crect%20x%3D%22328%22%20y%3D%22666%22%20width%3D%2244%22%20height%3D%22114%22%2F%3E%3Crect%20x%3D%22374%22%20y%3D%22648%22%20width%3D%2246%22%20height%3D%22132%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23fde68a%22%20opacity%3D%220.48%22%3E%3Crect%20x%3D%2242%22%20y%3D%22658%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%2252%22%20y%3D%22658%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%2242%22%20y%3D%22672%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22120%22%20y%3D%22668%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22130%22%20y%3D%22682%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22214%22%20y%3D%22662%22%20width%3D%225%22%20height%3D%226%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22224%22%20y%3D%22662%22%20width%3D%225%22%20height%3D%226%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22214%22%20y%3D%22678%22%20width%3D%225%22%20height%3D%226%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22298%22%20y%3D%22654%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22308%22%20y%3D%22654%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22308%22%20y%3D%22670%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22386%22%20y%3D%22666%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3Crect%20x%3D%22398%22%20y%3D%22680%22%20width%3D%224%22%20height%3D%225%22%20rx%3D%220.8%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',
    fullSceneLightUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22gSkyL%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fffdf7%22%2F%3E%3Cstop%20offset%3D%2248%25%22%20stop-color%3D%22%23fef3c7%22%2F%3E%3Cstop%20offset%3D%2282%25%22%20stop-color%3D%22%23ffedd5%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fde68a%22%2F%3E%3C%2FlinearGradient%3E%3Cfilter%20id%3D%22fwBlur%22%20x%3D%22-60%25%22%20y%3D%22-60%25%22%20width%3D%22220%25%22%20height%3D%22220%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%222.5%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23gSkyL)%22%2F%3E%3Cg%3E%3Ccircle%20cx%3D%22314%22%20cy%3D%22174%22%20r%3D%2211.4%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.19%22%20filter%3D%22url(%23fwBlur)%22%2F%3E%3Cpath%20d%3D%22M325.4%20174.0%20Q347.8%20177.1%20366.0%20181.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22366.0%22%20cy%3D%22181.3%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M323.9%20179.7%20Q343.3%20194.0%20359.0%20207.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22359.0%22%20cy%3D%22207.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M319.7%20183.9%20Q330.9%20206.4%20340.0%20226.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22340.0%22%20cy%3D%22226.3%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M314.0%20185.4%20Q314.0%20210.9%20314.0%20233.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22314.0%22%20cy%3D%22233.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M308.3%20183.9%20Q297.1%20206.4%20288.0%20226.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22288.0%22%20cy%3D%22226.3%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M304.1%20179.7%20Q284.7%20194.0%20269.0%20207.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22269.0%22%20cy%3D%22207.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M302.6%20174.0%20Q280.2%20177.1%20262.0%20181.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22262.0%22%20cy%3D%22181.3%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M304.1%20168.3%20Q284.7%20160.2%20269.0%20155.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22269.0%22%20cy%3D%22155.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M308.3%20164.1%20Q297.1%20147.8%20288.0%20136.2%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22288.0%22%20cy%3D%22136.2%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M314.0%20162.6%20Q314.0%20143.3%20314.0%20129.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22314.0%22%20cy%3D%22129.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M319.7%20164.1%20Q330.9%20147.8%20340.0%20136.2%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.34%22%2F%3E%3Ccircle%20cx%3D%22340.0%22%20cy%3D%22136.2%22%20r%3D%221.7%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3Cpath%20d%3D%22M323.9%20168.3%20Q343.3%20160.2%20359.0%20155.3%22%20stroke%3D%22%23d97706%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.24%22%2F%3E%3Ccircle%20cx%3D%22359.0%22%20cy%3D%22155.3%22%20r%3D%221.2%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.34%22%2F%3E%3C%2Fg%3E%3Cg%3E%3Ccircle%20cx%3D%22102%22%20cy%3D%22248%22%20r%3D%228.4%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.14%22%20filter%3D%22url(%23fwBlur)%22%2F%3E%3Cpath%20d%3D%22M110.4%20248.0%20Q126.7%20250.3%20140.0%20253.3%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.26%22%2F%3E%3Ccircle%20cx%3D%22140.0%22%20cy%3D%22253.3%22%20r%3D%221.7%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M108.8%20252.9%20Q122.0%20264.8%20132.7%20275.7%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.19%22%2F%3E%3Ccircle%20cx%3D%22132.7%22%20cy%3D%22275.7%22%20r%3D%221.2%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M104.6%20256.0%20Q109.6%20273.8%20113.7%20289.5%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.26%22%2F%3E%3Ccircle%20cx%3D%22113.7%22%20cy%3D%22289.5%22%20r%3D%221.7%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M99.4%20256.0%20Q94.4%20273.8%2090.3%20289.5%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.19%22%2F%3E%3Ccircle%20cx%3D%2290.3%22%20cy%3D%22289.5%22%20r%3D%221.2%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M95.2%20252.9%20Q82.0%20264.8%2071.3%20275.7%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.26%22%2F%3E%3Ccircle%20cx%3D%2271.3%22%20cy%3D%22275.7%22%20r%3D%221.7%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M93.6%20248.0%20Q77.3%20250.3%2064.0%20253.3%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.19%22%2F%3E%3Ccircle%20cx%3D%2264.0%22%20cy%3D%22253.3%22%20r%3D%221.2%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M95.2%20243.1%20Q82.0%20235.8%2071.3%20231.0%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.26%22%2F%3E%3Ccircle%20cx%3D%2271.3%22%20cy%3D%22231.0%22%20r%3D%221.7%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M99.4%20240.0%20Q94.4%20226.8%2090.3%20217.2%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.19%22%2F%3E%3Ccircle%20cx%3D%2290.3%22%20cy%3D%22217.2%22%20r%3D%221.2%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M104.6%20240.0%20Q109.6%20226.8%20113.7%20217.2%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221.45%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.26%22%2F%3E%3Ccircle%20cx%3D%22113.7%22%20cy%3D%22217.2%22%20r%3D%221.7%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3Cpath%20d%3D%22M108.8%20243.1%20Q122.0%20235.8%20132.7%20231.0%22%20stroke%3D%22%23e11d48%22%20stroke-width%3D%221%22%20stroke-linecap%3D%22round%22%20fill%3D%22none%22%20opacity%3D%220.19%22%2F%3E%3Ccircle%20cx%3D%22132.7%22%20cy%3D%22231.0%22%20r%3D%221.2%22%20fill%3D%22%23fb7185%22%20opacity%3D%220.26%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.09%22%20fill%3D%22%2392400e%22%20stroke%3D%22%23b45309%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22350%22%20x2%3D%22308%22%20y2%3D%22350%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22424%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22442%22%20x2%3D%22308%22%20y2%3D%22442%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23b45309%22%20opacity%3D%220.11%22%3E%3Crect%20x%3D%220%22%20y%3D%22676%22%20width%3D%2244%22%20height%3D%22104%22%2F%3E%3Crect%20x%3D%2246%22%20y%3D%22652%22%20width%3D%2234%22%20height%3D%22128%22%2F%3E%3Crect%20x%3D%2284%22%20y%3D%22684%22%20width%3D%2256%22%20height%3D%2296%22%2F%3E%3Cpath%20d%3D%22M206%20780%20L206%20654%20L218%20654%20L221%20624%20L224%20654%20L236%20654%20L236%20780%20Z%22%2F%3E%3Crect%20x%3D%22292%22%20y%3D%22648%22%20width%3D%2240%22%20height%3D%22132%22%2F%3E%3Crect%20x%3D%22344%22%20y%3D%22672%22%20width%3D%2276%22%20height%3D%22108%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',
    miniBg: "linear-gradient(150deg, #090d24 0%, #231435 54%, #5c2407 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#17143b"/><path d="M12 4.2l1.8 5.2 5.2 1.8-5.2 1.8-1.8 5.2-1.8-5.2-5.2-1.8 5.2-1.8z" fill="#fde047"/><circle cx="17.2" cy="6.8" r="1.2" fill="#fda4af"/><circle cx="6.8" cy="17.2" r="1.1" fill="#fffbeb"/></svg>`
  },
  {
    key: "ny_lanterns_2027",
    specialKicker: "New Year Special",
    label: "New Year Special · Lantern Sky",
    short: "Lantern Sky",
    tag: "New Year Special",
    swatch: "#f97316",
    gradient: "linear-gradient(135deg, #f97316 0%, #e11d48 52%, #9f1239 100%)",
    outBorder: "rgba(254, 215, 170, 0.48)",
    outShadow: "rgba(225, 29, 72, 0.36)",
    inDarkBg: "#18102c",
    inDarkBorder: "rgba(251, 146, 60, 0.28)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(234, 88, 12, 0.20)",
    darkGlow: "radial-gradient(circle at 78% 24%, rgba(251, 146, 60, 0.24), transparent 52%), radial-gradient(circle at 22% 76%, rgba(244, 63, 94, 0.18), transparent 50%)",
    darkBase: "#060412",
    lightGlow: "radial-gradient(circle at 78% 24%, rgba(251, 146, 60, 0.18), transparent 54%), radial-gradient(circle at 22% 76%, rgba(244, 114, 182, 0.14), transparent 50%)",
    lightBase: "#fff7f2",
    patternDarkColor: "#fdba74",
    patternLightColor: "#ea580c",
    patternSvg: `<path d='M24 38c-2-9 0-17 7-18 7 1 9 9 7 18l-3 3h-8z'/><circle cx='31' cy='36' r='2'/><path d='M82 94c-2-8 0-15 6-16 6 1 8 8 6 16l-2.5 2.5h-7z'/><circle cx='88' cy='92' r='1.8'/><path d='M88 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'/><path d='M26 84l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z'/>`,
    fullSceneDarkUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22lSky%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23040310%22%2F%3E%3Cstop%20offset%3D%2236%25%22%20stop-color%3D%22%2312092b%22%2F%3E%3Cstop%20offset%3D%2270%25%22%20stop-color%3D%22%2329123b%22%2F%3E%3Cstop%20offset%3D%2286%25%22%20stop-color%3D%22%231a0b24%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23070412%22%2F%3E%3C%2FlinearGradient%3E%3CradialGradient%20id%3D%22lAmb1%22%20cx%3D%2276%25%22%20cy%3D%2226%25%22%20r%3D%2248%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fb923c%22%20stop-opacity%3D%220.24%22%2F%3E%3Cstop%20offset%3D%2252%25%22%20stop-color%3D%22%23e11d48%22%20stop-opacity%3D%220.09%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23000000%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3CradialGradient%20id%3D%22lAmb2%22%20cx%3D%2220%25%22%20cy%3D%2262%25%22%20r%3D%2244%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23f43f5e%22%20stop-opacity%3D%220.18%22%2F%3E%3Cstop%20offset%3D%2255%25%22%20stop-color%3D%22%237c3aed%22%20stop-opacity%3D%220.07%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23000000%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3CradialGradient%20id%3D%22lMoonGlow%22%20cx%3D%2218%25%22%20cy%3D%2214%25%22%20r%3D%2222%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fef08a%22%20stop-opacity%3D%220.22%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fef08a%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3CradialGradient%20id%3D%22lGlow%22%20cx%3D%2250%25%22%20cy%3D%2255%25%22%20r%3D%2250%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fde047%22%20stop-opacity%3D%220.46%22%2F%3E%3Cstop%20offset%3D%2248%25%22%20stop-color%3D%22%23fb923c%22%20stop-opacity%3D%220.18%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23f97316%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3ClinearGradient%20id%3D%22lBody%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%239f1239%22%20stop-opacity%3D%220.94%22%2F%3E%3Cstop%20offset%3D%2245%25%22%20stop-color%3D%22%23ea580c%22%20stop-opacity%3D%220.95%22%2F%3E%3Cstop%20offset%3D%2284%25%22%20stop-color%3D%22%23fbbf24%22%20stop-opacity%3D%220.98%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fef3c7%22%20stop-opacity%3D%221%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22lWater%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%231e0d2e%22%2F%3E%3Cstop%20offset%3D%2245%25%22%20stop-color%3D%22%2311081d%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2305030e%22%2F%3E%3C%2FlinearGradient%3E%3Cfilter%20id%3D%22lBlur%22%20x%3D%22-40%25%22%20y%3D%22-40%25%22%20width%3D%22180%25%22%20height%3D%22180%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%222.8%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23lSky)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23lAmb1)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23lAmb2)%22%2F%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23lMoonGlow)%22%2F%3E%3Cpath%20d%3D%22M72%2094%20a22%2022%200%201%200%2026%2026%20a17%2017%200%200%201%20-26%20-26%20z%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.82%22%2F%3E%3Cg%20fill%3D%22%23fef9c3%22%20opacity%3D%220.65%22%3E%3Cpath%20d%3D%22M188%2076%20l2.1%205.8%205.8%202.1%20-5.8%202.1%20-2.1%205.8%20-2.1%20-5.8%20-5.8%20-2.1%205.8%20-2.1%20z%22%2F%3E%3Cpath%20d%3D%22M354%2092%20l1.7%204.6%204.6%201.7%20-4.6%201.7%20-1.7%204.6%20-1.7%20-4.6%20-4.6%20-1.7%204.6%20-1.7%20z%22%2F%3E%3Cpath%20d%3D%22M44%20236%20l1.6%204.2%204.2%201.6%20-4.2%201.6%20-1.6%204.2%20-1.6%20-4.2%20-4.2%20-1.6%204.2%20-1.6%20z%22%2F%3E%3Ccircle%20cx%3D%22132%22%20cy%3D%22134%22%20r%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%22248%22%20cy%3D%22116%22%20r%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%22388%22%20cy%3D%22176%22%20r%3D%221.3%22%2F%3E%3Ccircle%20cx%3D%22290%22%20cy%3D%2262%22%20r%3D%221.3%22%2F%3E%3Ccircle%20cx%3D%22114%22%20cy%3D%22284%22%20r%3D%221.3%22%2F%3E%3Ccircle%20cx%3D%22364%22%20cy%3D%22408%22%20r%3D%221.5%22%2F%3E%3C%2Fg%3E%3Cg%20filter%3D%22url(%23lBlur)%22%20opacity%3D%220.58%22%3E%3Ccircle%20cx%3D%22152%22%20cy%3D%22184%22%20r%3D%224.2%22%20fill%3D%22%23fdba74%22%2F%3E%3Ccircle%20cx%3D%22238%22%20cy%3D%22152%22%20r%3D%223.4%22%20fill%3D%22%23fde047%22%2F%3E%3Ccircle%20cx%3D%22286%22%20cy%3D%22210%22%20r%3D%223.8%22%20fill%3D%22%23fda4af%22%2F%3E%3Ccircle%20cx%3D%2298%22%20cy%3D%22172%22%20r%3D%223%22%20fill%3D%22%23fdba74%22%2F%3E%3Ccircle%20cx%3D%22332%22%20cy%3D%22140%22%20r%3D%223%22%20fill%3D%22%23fef08a%22%2F%3E%3Ccircle%20cx%3D%22204%22%20cy%3D%22252%22%20r%3D%222.8%22%20fill%3D%22%23fb923c%22%2F%3E%3Ccircle%20cx%3D%22166%22%20cy%3D%22316%22%20r%3D%223.2%22%20fill%3D%22%23fda4af%22%2F%3E%3Ccircle%20cx%3D%22272%22%20cy%3D%22348%22%20r%3D%222.8%22%20fill%3D%22%23fde047%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.075%22%20fill%3D%22%23fed7aa%22%20stroke%3D%22%23fed7aa%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22352%22%20x2%3D%22308%22%20y2%3D%22352%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22426%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22444%22%20x2%3D%22308%22%20y2%3D%22444%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(336%20196)%20scale(1.28)%22%20opacity%3D%220.94%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(76%20304)%20scale(1.08)%22%20opacity%3D%220.9%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(286%20314)%20scale(0.72)%22%20opacity%3D%220.8%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(154%20244)%20scale(0.58)%22%20opacity%3D%220.7%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(358%20496)%20scale(1.14)%22%20opacity%3D%220.88%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(64%20542)%20scale(0.9)%22%20opacity%3D%220.84%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(228%20474)%20scale(0.54)%22%20opacity%3D%220.64%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(132%20424)%20scale(0.46)%22%20opacity%3D%220.6%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(306%20588)%20scale(0.62)%22%20opacity%3D%220.72%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2225%22%20ry%3D%2229%22%20fill%3D%22url(%23lGlow)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBody)%22%20stroke%3D%22%23fde68a%22%20stroke-width%3D%220.65%22%20stroke-opacity%3D%220.6%22%2F%3E%3Cpath%20d%3D%22M-4.5%20-17.5%20C-7%20-5%20-6%205%20-3.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cpath%20d%3D%22M4.5%20-17.5%20C7%20-5%206%205%203.8%2014%22%20fill%3D%22none%22%20stroke%3D%22%239f1239%22%20stroke-width%3D%220.55%22%20opacity%3D%220.45%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2214.5%22%20rx%3D%227.2%22%20ry%3D%222.2%22%20fill%3D%22%237c2d12%22%20opacity%3D%220.88%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224.4%22%20ry%3D%225.8%22%20fill%3D%22%23fef9c3%22%20opacity%3D%220.96%22%2F%3E%3Ccircle%20cx%3D%220%22%20cy%3D%2213.2%22%20r%3D%222.3%22%20fill%3D%22%23ffffff%22%2F%3E%3C%2Fg%3E%3Cpath%20d%3D%22M0%20688%20Q88%20652%20176%20676%20T348%20664%20T420%20680%20L420%20704%20L0%20704%20Z%22%20fill%3D%22%230d0718%22%20opacity%3D%220.96%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%22698%22%20width%3D%22420%22%20height%3D%2282%22%20fill%3D%22url(%23lWater)%22%2F%3E%3Cline%20x1%3D%220%22%20y1%3D%22698%22%20x2%3D%22420%22%20y2%3D%22698%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%221%22%20opacity%3D%220.28%22%2F%3E%3Cg%20opacity%3D%220.40%22%20filter%3D%22url(%23lBlur)%22%3E%3Cellipse%20cx%3D%22336%22%20cy%3D%22716%22%20rx%3D%2220%22%20ry%3D%223.4%22%20fill%3D%22%23fb923c%22%2F%3E%3Cellipse%20cx%3D%22336%22%20cy%3D%22730%22%20rx%3D%2213%22%20ry%3D%222.2%22%20fill%3D%22%23fde047%22%2F%3E%3Cellipse%20cx%3D%22336%22%20cy%3D%22744%22%20rx%3D%228%22%20ry%3D%221.6%22%20fill%3D%22%23fda4af%22%2F%3E%3Cellipse%20cx%3D%2276%22%20cy%3D%22718%22%20rx%3D%2215%22%20ry%3D%222.8%22%20fill%3D%22%23f97316%22%2F%3E%3Cellipse%20cx%3D%2276%22%20cy%3D%22732%22%20rx%3D%2210%22%20ry%3D%222%22%20fill%3D%22%23fde047%22%2F%3E%3Cellipse%20cx%3D%22358%22%20cy%3D%22726%22%20rx%3D%2216%22%20ry%3D%222.8%22%20fill%3D%22%23fb7185%22%2F%3E%3Cellipse%20cx%3D%22358%22%20cy%3D%22740%22%20rx%3D%2210%22%20ry%3D%221.8%22%20fill%3D%22%23fdba74%22%2F%3E%3Cellipse%20cx%3D%2264%22%20cy%3D%22736%22%20rx%3D%2212%22%20ry%3D%222.2%22%20fill%3D%22%23fb923c%22%2F%3E%3Cellipse%20cx%3D%22228%22%20cy%3D%22714%22%20rx%3D%2211%22%20ry%3D%222%22%20fill%3D%22%23fde68a%22%2F%3E%3Cellipse%20cx%3D%22306%22%20cy%3D%22722%22%20rx%3D%2212%22%20ry%3D%222.2%22%20fill%3D%22%23fb923c%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',
    fullSceneLightUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22lSkyL%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fffaf5%22%2F%3E%3Cstop%20offset%3D%2248%25%22%20stop-color%3D%22%23ffedd5%22%2F%3E%3Cstop%20offset%3D%2282%25%22%20stop-color%3D%22%23fce7f3%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fed7aa%22%2F%3E%3C%2FlinearGradient%3E%3CradialGradient%20id%3D%22lGlowL%22%20cx%3D%2250%25%22%20cy%3D%2255%25%22%20r%3D%2250%25%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fb923c%22%20stop-opacity%3D%220.30%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fb923c%22%20stop-opacity%3D%220%22%2F%3E%3C%2FradialGradient%3E%3ClinearGradient%20id%3D%22lBodyL%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23f43f5e%22%20stop-opacity%3D%220.74%22%2F%3E%3Cstop%20offset%3D%2255%25%22%20stop-color%3D%22%23fb923c%22%20stop-opacity%3D%220.80%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23fde047%22%20stop-opacity%3D%220.90%22%2F%3E%3C%2FlinearGradient%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23lSkyL)%22%2F%3E%3Cpath%20d%3D%22M72%2094%20a20%2020%200%201%200%2024%2024%20a15.5%2015.5%200%200%201%20-24%20-24%20z%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.36%22%2F%3E%3Cg%20fill%3D%22%23ea580c%22%20opacity%3D%220.26%22%3E%3Cpath%20d%3D%22M188%2076%20l2%205.5%205.5%202%20-5.5%202%20-2%205.5%20-2%20-5.5%20-5.5%20-2%205.5%20-2%20z%22%2F%3E%3Cpath%20d%3D%22M354%2092%20l1.6%204.4%204.4%201.6%20-4.4%201.6%20-1.6%204.4%20-1.6%20-4.4%20-4.4%20-1.6%204.4%20-1.6%20z%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.085%22%20fill%3D%22%23c2410c%22%20stroke%3D%22%23c2410c%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22352%22%20x2%3D%22308%22%20y2%3D%22352%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22426%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22444%22%20x2%3D%22308%22%20y2%3D%22444%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(336%20196)%20scale(1.15)%22%20opacity%3D%220.58%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2222%22%20ry%3D%2226%22%20fill%3D%22url(%23lGlowL)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBodyL)%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%220.7%22%20stroke-opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M-4.2%20-17%20C-6.5%20-5%20-5.5%205%20-3.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cpath%20d%3D%22M4.2%20-17%20C6.5%20-5%205.5%205%203.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224%22%20ry%3D%225%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.92%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(76%20304)%20scale(0.96)%22%20opacity%3D%220.52%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2222%22%20ry%3D%2226%22%20fill%3D%22url(%23lGlowL)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBodyL)%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%220.7%22%20stroke-opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M-4.2%20-17%20C-6.5%20-5%20-5.5%205%20-3.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cpath%20d%3D%22M4.2%20-17%20C6.5%20-5%205.5%205%203.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224%22%20ry%3D%225%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.92%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(286%20314)%20scale(0.68)%22%20opacity%3D%220.44%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2222%22%20ry%3D%2226%22%20fill%3D%22url(%23lGlowL)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBodyL)%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%220.7%22%20stroke-opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M-4.2%20-17%20C-6.5%20-5%20-5.5%205%20-3.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cpath%20d%3D%22M4.2%20-17%20C6.5%20-5%205.5%205%203.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224%22%20ry%3D%225%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.92%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(358%20496)%20scale(1)%22%20opacity%3D%220.5%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2222%22%20ry%3D%2226%22%20fill%3D%22url(%23lGlowL)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBodyL)%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%220.7%22%20stroke-opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M-4.2%20-17%20C-6.5%20-5%20-5.5%205%20-3.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cpath%20d%3D%22M4.2%20-17%20C6.5%20-5%205.5%205%203.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224%22%20ry%3D%225%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.92%22%2F%3E%3C%2Fg%3E%3Cg%20transform%3D%22translate(64%20542)%20scale(0.82)%22%20opacity%3D%220.46%22%3E%3Cellipse%20cx%3D%220%22%20cy%3D%224%22%20rx%3D%2222%22%20ry%3D%2226%22%20fill%3D%22url(%23lGlowL)%22%2F%3E%3Cpath%20d%3D%22M-11.5%2010%20C-15%20-4%20-11.5%20-16.5%200%20-19%20C11.5%20-16.5%2015%20-4%2011.5%2010%20L7.2%2014.5%20L-7.2%2014.5%20Z%22%20fill%3D%22url(%23lBodyL)%22%20stroke%3D%22%23fb923c%22%20stroke-width%3D%220.7%22%20stroke-opacity%3D%220.55%22%2F%3E%3Cpath%20d%3D%22M-4.2%20-17%20C-6.5%20-5%20-5.5%205%20-3.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cpath%20d%3D%22M4.2%20-17%20C6.5%20-5%205.5%205%203.5%2014%22%20fill%3D%22none%22%20stroke%3D%22%23be123c%22%20stroke-width%3D%220.5%22%20opacity%3D%220.3%22%2F%3E%3Cellipse%20cx%3D%220%22%20cy%3D%2212%22%20rx%3D%224%22%20ry%3D%225%22%20fill%3D%22%23fef08a%22%20opacity%3D%220.92%22%2F%3E%3C%2Fg%3E%3Cpath%20d%3D%22M0%20692%20Q88%20662%20176%20680%20T348%20672%20T420%20686%20L420%20780%20L0%20780%20Z%22%20fill%3D%22%23e11d48%22%20opacity%3D%220.085%22%2F%3E%3C%2Fsvg%3E")',
    miniBg: "linear-gradient(150deg, #12092b 0%, #2c123d 54%, #88290f 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#1e1038"/><path d="M8.4 15.2C7.4 10.6 8.6 6.8 12 6.2c3.4.6 4.6 4.4 3.6 9l-1.3 1.4H9.7l-1.3-1.4z" fill="#fb923c" stroke="#fde68a" stroke-width="1.1"/><ellipse cx="12" cy="15.2" rx="2.1" ry="2.6" fill="#fef08a"/><circle cx="12" cy="15.6" r="1.1" fill="#ffffff"/><circle cx="6.8" cy="7.4" r="1" fill="#fef08a"/><circle cx="17.6" cy="8.2" r="0.9" fill="#fda4af"/></svg>`
  },
  {
    key: "ny_frost_2027",
    specialKicker: "New Year Special",
    label: "New Year Special · Crystal Frost",
    short: "Crystal Frost",
    tag: "New Year Special",
    swatch: "#38bdf8",
    gradient: "linear-gradient(135deg, #0ea5e9 0%, #4f46e5 52%, #6d28d9 100%)",
    outBorder: "rgba(186, 230, 253, 0.48)",
    outShadow: "rgba(56, 189, 248, 0.34)",
    inDarkBg: "#0c1a30",
    inDarkBorder: "rgba(56, 189, 248, 0.28)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(2, 132, 199, 0.20)",
    darkGlow: "radial-gradient(circle at 24% 20%, rgba(34, 211, 238, 0.24), transparent 52%), radial-gradient(circle at 82% 76%, rgba(168, 85, 247, 0.20), transparent 52%)",
    darkBase: "#020614",
    lightGlow: "radial-gradient(circle at 24% 20%, rgba(56, 189, 248, 0.18), transparent 54%), radial-gradient(circle at 82% 76%, rgba(139, 92, 246, 0.14), transparent 52%)",
    lightBase: "#f0f9ff",
    patternDarkColor: "#7dd3fc",
    patternLightColor: "#0284c7",
    patternSvg: `<path d='M30 18v24M18 30h24M21.5 21.5l17 17M38.5 21.5l-17 17'/><path d='M90 80v18M81 89h18M83.5 82.5l13 13M96.5 82.5l-13 13'/><path d='M88 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'/><circle cx='28' cy='90' r='2'/><circle cx='62' cy='56' r='1.6'/>`,
    fullSceneDarkUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22fSky%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23020617%22%2F%3E%3Cstop%20offset%3D%2238%25%22%20stop-color%3D%22%2306132b%22%2F%3E%3Cstop%20offset%3D%2272%25%22%20stop-color%3D%22%230d2144%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23050c1d%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22fAur1%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2322d3ee%22%20stop-opacity%3D%220%22%2F%3E%3Cstop%20offset%3D%2228%25%22%20stop-color%3D%22%2322d3ee%22%20stop-opacity%3D%220.38%22%2F%3E%3Cstop%20offset%3D%2260%25%22%20stop-color%3D%22%2334d399%22%20stop-opacity%3D%220.32%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23a855f7%22%20stop-opacity%3D%220%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22fAur2%22%20x1%3D%221%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23818cf8%22%20stop-opacity%3D%220%22%2F%3E%3Cstop%20offset%3D%2234%25%22%20stop-color%3D%22%23c084fc%22%20stop-opacity%3D%220.32%22%2F%3E%3Cstop%20offset%3D%2270%25%22%20stop-color%3D%22%2338bdf8%22%20stop-opacity%3D%220.24%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%2322d3ee%22%20stop-opacity%3D%220%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22fAur3%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%220%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2334d399%22%20stop-opacity%3D%220%22%2F%3E%3Cstop%20offset%3D%2250%25%22%20stop-color%3D%22%2367e8f9%22%20stop-opacity%3D%220.22%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23818cf8%22%20stop-opacity%3D%220%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22fLake%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%230c2242%22%2F%3E%3Cstop%20offset%3D%2252%25%22%20stop-color%3D%22%23071429%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23030814%22%2F%3E%3C%2FlinearGradient%3E%3Cfilter%20id%3D%22fGlow%22%20x%3D%22-30%25%22%20y%3D%22-30%25%22%20width%3D%22160%25%22%20height%3D%22160%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%2214%22%2F%3E%3C%2Ffilter%3E%3Cfilter%20id%3D%22fSoft%22%20x%3D%22-30%25%22%20y%3D%22-30%25%22%20width%3D%22160%25%22%20height%3D%22160%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%222.4%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23fSky)%22%2F%3E%3Cg%20filter%3D%22url(%23fGlow)%22%3E%3Cpath%20d%3D%22M-40%20198%20C60%2098%20175%20218%20280%20118%20C350%2056%20400%20110%20460%2072%20L460%20212%20C380%20252%20310%20172%20220%20248%20C120%20322%2040%20242%20-40%20302%20Z%22%20fill%3D%22url(%23fAur1)%22%2F%3E%3Cpath%20d%3D%22M-30%20292%20C85%20206%20190%20302%20310%20206%20C375%20156%20415%20198%20460%20168%20L460%20280%20C390%20310%20320%20258%20230%20330%20C130%20400%2055%20335%20-30%20380%20Z%22%20fill%3D%22url(%23fAur2)%22%2F%3E%3Cpath%20d%3D%22M-20%20120%20C110%2070%20240%20155%20440%20105%20L440%20160%20C250%20205%20120%20125%20-20%20175%20Z%22%20fill%3D%22url(%23fAur3)%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%23bae6fd%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.56%22%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22120.0%22%20y2%3D%22166.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22115.3%2C171.2%20109.4%2C166.0%20115.3%2C160.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22106.0%22%20y2%3D%22190.2%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2299.2%2C188.7%20100.7%2C181.0%20108.1%2C183.6%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2278.0%22%20y2%3D%22190.2%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2275.9%2C183.6%2083.3%2C181.0%2084.8%2C188.7%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2264.0%22%20y2%3D%22166.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2268.7%2C160.8%2074.6%2C166.0%2068.7%2C171.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2278.0%22%20y2%3D%22141.8%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2284.8%2C143.3%2083.3%2C151.0%2075.9%2C148.4%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22106.0%22%20y2%3D%22141.8%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22108.1%2C148.4%20100.7%2C151.0%2099.2%2C143.3%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%2292%22%20cy%3D%22166%22%20r%3D%223.9%22%20fill%3D%22%23bae6fd%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%23c4b5fd%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.52%22%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22360.0%22%20y2%3D%22242.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22356.3%2C246.1%20351.6%2C242.0%20356.3%2C237.9%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22349.0%22%20y2%3D%22261.1%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22343.6%2C259.9%20344.8%2C253.8%20350.7%2C255.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22327.0%22%20y2%3D%22261.1%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22325.3%2C255.8%20331.2%2C253.8%20332.4%2C259.9%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22316.0%22%20y2%3D%22242.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22319.7%2C237.9%20324.4%2C242.0%20319.7%2C246.1%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22327.0%22%20y2%3D%22222.9%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22332.4%2C224.1%20331.2%2C230.2%20325.3%2C228.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22349.0%22%20y2%3D%22222.9%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22350.7%2C228.2%20344.8%2C230.2%20343.6%2C224.1%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%22338%22%20cy%3D%22242%22%20r%3D%223.1%22%20fill%3D%22%23c4b5fd%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%237dd3fc%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.42%22%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22371.0%22%20y2%3D%22488.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22368.1%2C491.1%20364.5%2C488.0%20368.1%2C484.9%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22362.5%22%20y2%3D%22502.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22358.3%2C501.8%20359.3%2C497.1%20363.8%2C498.7%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22345.5%22%20y2%3D%22502.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22344.2%2C498.7%20348.7%2C497.1%20349.7%2C501.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22337.0%22%20y2%3D%22488.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22339.9%2C484.9%20343.5%2C488.0%20339.9%2C491.1%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22345.5%22%20y2%3D%22473.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22349.7%2C474.2%20348.7%2C478.9%20344.2%2C477.3%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22362.5%22%20y2%3D%22473.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22363.8%2C477.3%20359.3%2C478.9%20358.3%2C474.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%22354%22%20cy%3D%22488%22%20r%3D%222.4%22%20fill%3D%22%237dd3fc%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%23a5f3fc%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.38%22%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2279.0%22%20y2%3D%22514.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2276.5%2C516.8%2073.3%2C514.0%2076.5%2C511.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2271.5%22%20y2%3D%22527.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2267.8%2C526.2%2068.7%2C522.1%2072.6%2C523.4%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2256.5%22%20y2%3D%22527.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2255.4%2C523.4%2059.4%2C522.1%2060.2%2C526.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2249.0%22%20y2%3D%22514.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2251.5%2C511.2%2054.7%2C514.0%2051.5%2C516.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2256.5%22%20y2%3D%22501.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2260.2%2C501.8%2059.3%2C505.9%2055.4%2C504.6%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2264%22%20y1%3D%22514%22%20x2%3D%2271.5%22%20y2%3D%22501.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2272.6%2C504.6%2068.7%2C505.9%2067.8%2C501.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%22514%22%20r%3D%222.1%22%20fill%3D%22%23a5f3fc%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20filter%3D%22url(%23fSoft)%22%20opacity%3D%220.52%22%3E%3Ccircle%20cx%3D%22176%22%20cy%3D%22144%22%20r%3D%223%22%20fill%3D%22%23bae6fd%22%2F%3E%3Ccircle%20cx%3D%22294%22%20cy%3D%22116%22%20r%3D%223.4%22%20fill%3D%22%23c4b5fd%22%2F%3E%3Ccircle%20cx%3D%22268%22%20cy%3D%22316%22%20r%3D%222.8%22%20fill%3D%22%2367e8f9%22%2F%3E%3Ccircle%20cx%3D%22114%22%20cy%3D%22434%22%20r%3D%223.2%22%20fill%3D%22%23e0f2fe%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23e0f2fe%22%20opacity%3D%220.68%22%3E%3Cpath%20d%3D%22M226%2094%20l2.4%206.8%206.8%202.4%20-6.8%202.4%20-2.4%206.8%20-2.4%20-6.8%20-6.8%20-2.4%206.8%20-2.4%20z%22%2F%3E%3Cpath%20d%3D%22M62%20344%20l1.8%205%205%201.8%20-5%201.8%20-1.8%205%20-1.8%20-5%20-5%20-1.8%205%20-1.8%20z%22%2F%3E%3Cpath%20d%3D%22M358%20386%20l2%205.6%205.6%202%20-5.6%202%20-2%205.6%20-2%20-5.6%20-5.6%20-2%205.6%20-2%20z%22%2F%3E%3Ccircle%20cx%3D%22384%22%20cy%3D%22166%22%20r%3D%221.5%22%2F%3E%3Ccircle%20cx%3D%2242%22%20cy%3D%22242%22%20r%3D%221.5%22%2F%3E%3Ccircle%20cx%3D%22148%22%20cy%3D%22518%22%20r%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%22322%22%20cy%3D%22552%22%20r%3D%221.5%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.085%22%20fill%3D%22%23bae6fd%22%20stroke%3D%22%23bae6fd%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22350%22%20x2%3D%22308%22%20y2%3D%22350%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22424%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22442%22%20x2%3D%22308%22%20y2%3D%22442%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cpolygon%20points%3D%22-10%2C726%2078%2C616%20164%2C726%22%20fill%3D%22%230c1933%22%2F%3E%3Cpolygon%20points%3D%2278%2C616%20164%2C726%2088%2C726%22%20fill%3D%22%23162d54%22%2F%3E%3Cpolygon%20points%3D%2294%2C726%20196%2C594%20296%2C726%22%20fill%3D%22%230f2140%22%2F%3E%3Cpolygon%20points%3D%22196%2C594%20296%2C726%20206%2C726%22%20fill%3D%22%231a3663%22%2F%3E%3Cpolygon%20points%3D%22222%2C726%20336%2C608%20434%2C726%22%20fill%3D%22%230b172e%22%2F%3E%3Cpolygon%20points%3D%22336%2C608%20434%2C726%20346%2C726%22%20fill%3D%22%23162c52%22%2F%3E%3Cpath%20d%3D%22M78%20616%20L104%20650%20L90%20645%20L78%20654%20L66%20644%20L52%20650%20Z%22%20fill%3D%22%237dd3fc%22%20opacity%3D%220.30%22%2F%3E%3Cpath%20d%3D%22M196%20594%20L228%20636%20L210%20630%20L196%20642%20L182%20630%20L164%20636%20Z%22%20fill%3D%22%23bae6fd%22%20opacity%3D%220.36%22%2F%3E%3Cpath%20d%3D%22M336%20608%20L366%20646%20L350%20640%20L336%20652%20L322%20640%20L306%20646%20Z%22%20fill%3D%22%23c4b5fd%22%20opacity%3D%220.30%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%22724%22%20width%3D%22420%22%20height%3D%2256%22%20fill%3D%22url(%23fLake)%22%2F%3E%3Cline%20x1%3D%220%22%20y1%3D%22724%22%20x2%3D%22420%22%20y2%3D%22724%22%20stroke%3D%22%237dd3fc%22%20stroke-width%3D%221%22%20opacity%3D%220.36%22%2F%3E%3Cg%20filter%3D%22url(%23fSoft)%22%20opacity%3D%220.38%22%3E%3Cellipse%20cx%3D%22196%22%20cy%3D%22740%22%20rx%3D%2256%22%20ry%3D%223.4%22%20fill%3D%22%2338bdf8%22%2F%3E%3Cellipse%20cx%3D%22196%22%20cy%3D%22754%22%20rx%3D%2236%22%20ry%3D%222.2%22%20fill%3D%22%2334d399%22%2F%3E%3Cellipse%20cx%3D%22330%22%20cy%3D%22746%22%20rx%3D%2244%22%20ry%3D%222.6%22%20fill%3D%22%23a855f7%22%2F%3E%3Cellipse%20cx%3D%2288%22%20cy%3D%22748%22%20rx%3D%2236%22%20ry%3D%222.4%22%20fill%3D%22%2322d3ee%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',
    fullSceneLightUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20420%20780%22%20preserveAspectRatio%3D%22xMidYMax%20slice%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22fSkyL%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23f8fcff%22%2F%3E%3Cstop%20offset%3D%2248%25%22%20stop-color%3D%22%23e0f2fe%22%2F%3E%3Cstop%20offset%3D%2282%25%22%20stop-color%3D%22%23ede9fe%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23dbeafe%22%2F%3E%3C%2FlinearGradient%3E%3ClinearGradient%20id%3D%22fAur1L%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2306b6d4%22%20stop-opacity%3D%220%22%2F%3E%3Cstop%20offset%3D%2235%25%22%20stop-color%3D%22%2306b6d4%22%20stop-opacity%3D%220.20%22%2F%3E%3Cstop%20offset%3D%2268%25%22%20stop-color%3D%22%2310b981%22%20stop-opacity%3D%220.16%22%2F%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%238b5cf6%22%20stop-opacity%3D%220%22%2F%3E%3C%2FlinearGradient%3E%3Cfilter%20id%3D%22fGlowL%22%20x%3D%22-30%25%22%20y%3D%22-30%25%22%20width%3D%22160%25%22%20height%3D%22160%25%22%3E%3CfeGaussianBlur%20stdDeviation%3D%2212%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Crect%20width%3D%22420%22%20height%3D%22780%22%20fill%3D%22url(%23fSkyL)%22%2F%3E%3Cg%20filter%3D%22url(%23fGlowL)%22%3E%3Cpath%20d%3D%22M-40%20206%20C60%20106%20175%20226%20280%20126%20C350%2062%20400%20118%20460%2078%20L460%20218%20C380%20258%20310%20178%20220%20252%20C120%20326%2040%20246%20-40%20306%20Z%22%20fill%3D%22url(%23fAur1L)%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%230284c7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.28%22%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22117.0%22%20y2%3D%22166.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22112.8%2C170.6%20107.5%2C166.0%20112.8%2C161.4%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22104.5%22%20y2%3D%22187.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2298.4%2C186.3%2099.8%2C179.4%20106.4%2C181.7%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2279.5%22%20y2%3D%22187.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2277.6%2C181.7%2084.3%2C179.4%2085.6%2C186.3%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2267.0%22%20y2%3D%22166.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2271.2%2C161.4%2076.5%2C166.0%2071.2%2C170.6%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%2279.5%22%20y2%3D%22144.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%2285.6%2C145.7%2084.3%2C152.6%2077.6%2C150.3%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%2292%22%20y1%3D%22166%22%20x2%3D%22104.5%22%20y2%3D%22144.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22106.4%2C150.3%2099.8%2C152.6%2098.4%2C145.7%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%2292%22%20cy%3D%22166%22%20r%3D%223.5%22%20fill%3D%22%230284c7%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%236366f1%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.24%22%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22358.0%22%20y2%3D%22242.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22354.6%2C245.7%20350.4%2C242.0%20354.6%2C238.3%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22348.0%22%20y2%3D%22259.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22343.1%2C258.2%20344.2%2C252.7%20349.5%2C254.5%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22328.0%22%20y2%3D%22259.3%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22326.5%2C254.5%20331.8%2C252.7%20332.9%2C258.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22318.0%22%20y2%3D%22242.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22321.4%2C238.3%20325.6%2C242.0%20321.4%2C245.7%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22328.0%22%20y2%3D%22224.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22332.9%2C225.8%20331.8%2C231.3%20326.5%2C229.5%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22338%22%20y1%3D%22242%22%20x2%3D%22348.0%22%20y2%3D%22224.7%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22349.5%2C229.5%20344.2%2C231.3%20343.1%2C225.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%22338%22%20cy%3D%22242%22%20r%3D%222.8%22%20fill%3D%22%236366f1%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22%230284c7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20opacity%3D%220.22%22%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22369.0%22%20y2%3D%22488.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22366.5%2C490.8%20363.3%2C488.0%20366.5%2C485.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22361.5%22%20y2%3D%22501.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22357.8%2C500.2%20358.6%2C496.1%20362.6%2C497.4%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22346.5%22%20y2%3D%22501.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22345.4%2C497.4%20349.4%2C496.1%20350.2%2C500.2%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22339.0%22%20y2%3D%22488.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22341.5%2C485.2%20344.7%2C488.0%20341.5%2C490.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22346.5%22%20y2%3D%22475.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22350.2%2C475.8%20349.4%2C479.9%20345.4%2C478.6%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Cline%20x1%3D%22354%22%20y1%3D%22488%22%20x2%3D%22361.5%22%20y2%3D%22475.0%22%20stroke-width%3D%221.2%22%2F%3E%3Cpolyline%20points%3D%22362.6%2C478.6%20358.6%2C479.9%20357.8%2C475.8%22%20stroke-width%3D%221%22%20fill%3D%22none%22%2F%3E%3Ccircle%20cx%3D%22354%22%20cy%3D%22488%22%20r%3D%222.1%22%20fill%3D%22%230284c7%22%20stroke%3D%22none%22%2F%3E%3C%2Fg%3E%3Cg%20opacity%3D%220.085%22%20fill%3D%22%231d4ed8%22%20stroke%3D%22%231d4ed8%22%3E%3Cline%20x1%3D%22112%22%20y1%3D%22350%22%20x2%3D%22308%22%20y2%3D%22350%22%20stroke-width%3D%220.9%22%2F%3E%3Ctext%20x%3D%22210%22%20y%3D%22424%22%20text-anchor%3D%22middle%22%20font-family%3D%22Georgia%2C%20serif%22%20font-size%3D%2292%22%20font-weight%3D%22700%22%20letter-spacing%3D%2210%22%20stroke%3D%22none%22%3E2027%3C%2Ftext%3E%3Cline%20x1%3D%22112%22%20y1%3D%22442%22%20x2%3D%22308%22%20y2%3D%22442%22%20stroke-width%3D%220.9%22%2F%3E%3C%2Fg%3E%3Cpolygon%20points%3D%22-10%2C730%2078%2C626%20164%2C730%22%20fill%3D%22%233b82f6%22%20opacity%3D%220.10%22%2F%3E%3Cpolygon%20points%3D%2294%2C730%20196%2C604%20296%2C730%22%20fill%3D%22%236366f1%22%20opacity%3D%220.12%22%2F%3E%3Cpolygon%20points%3D%22222%2C730%20336%2C616%20434%2C730%22%20fill%3D%22%230284c7%22%20opacity%3D%220.10%22%2F%3E%3Crect%20x%3D%220%22%20y%3D%22728%22%20width%3D%22420%22%20height%3D%2252%22%20fill%3D%22%230284c7%22%20opacity%3D%220.065%22%2F%3E%3C%2Fsvg%3E")',
    miniBg: "linear-gradient(150deg, #051633 0%, #0d3c61 50%, #3d1c6e 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#0c1e3a"/><path d="M5 14.5c3-4.2 6-4.2 9-1.5s4.5.8 5.5-2.2" stroke="#34d399" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/><path d="M12 5.2v13.6M6.1 8.6l11.8 6.8M17.9 8.6L6.1 15.4" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="2.1" fill="#38bdf8"/></svg>`
  },
  {
    key: "rakib_noir",
    label: "Rakib's Noir ♥",
    short: "Rakib ♥",
    tag: "Signature",
    swatch: "#ec4899",
    gradient: "linear-gradient(135deg, #9d2952 0%, #861f46 52%, #6d1838 100%)",
    outBorder: "rgba(244, 114, 182, 0.34)",
    outShadow: "rgba(157, 41, 82, 0.36)",
    inDarkBg: "#1a161b",
    inDarkBorder: "rgba(244, 114, 182, 0.18)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(157, 41, 82, 0.18)",
    darkGlow: "radial-gradient(circle at 58% 58%, rgba(236, 72, 153, 0.20), transparent 55%)",
    darkBase: "#070508",
    lightGlow: "radial-gradient(circle at 58% 58%, rgba(236, 72, 153, 0.14), transparent 55%)",
    lightBase: "#fff5f8",
    patternDarkColor: "#f472b6",
    patternLightColor: "#be185d",
    patternSvg: `<path d='M30 34c-6-5-11-9-11-14a5.5 5.5 0 0 1 11-2 5.5 5.5 0 0 1 11 2c0 5-5 9-11 14z'/><path d='M82 88c-5-4-9-7-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 4-4 7-9 11z'/>`,
    fullSceneDarkUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%20420%20780%27%20preserveAspectRatio%3D%27xMidYMax%20slice%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27sky%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%270%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%25%27%20stop-color%3D%27%23060407%27/%3E%3Cstop%20offset%3D%2742%25%27%20stop-color%3D%27%23110811%27/%3E%3Cstop%20offset%3D%2772%25%27%20stop-color%3D%27%231d0d17%27/%3E%3Cstop%20offset%3D%27100%25%27%20stop-color%3D%27%230b060a%27/%3E%3C/linearGradient%3E%3CradialGradient%20id%3D%27pinkGlow%27%20cx%3D%2756%25%27%20cy%3D%2755%25%27%20r%3D%2742%25%27%3E%3Cstop%20offset%3D%270%25%27%20stop-color%3D%27%23ec4899%27%20stop-opacity%3D%270.28%27/%3E%3Cstop%20offset%3D%2755%25%27%20stop-color%3D%27%239d174d%27%20stop-opacity%3D%270.10%27/%3E%3Cstop%20offset%3D%27100%25%27%20stop-color%3D%27%23000000%27%20stop-opacity%3D%270%27/%3E%3C/radialGradient%3E%3CradialGradient%20id%3D%27cityGlow%27%20cx%3D%2750%25%27%20cy%3D%2782%25%27%20r%3D%2748%25%27%3E%3Cstop%20offset%3D%270%25%27%20stop-color%3D%27%23f472b6%27%20stop-opacity%3D%270.18%27/%3E%3Cstop%20offset%3D%2748%25%27%20stop-color%3D%27%23fb923c%27%20stop-opacity%3D%270.10%27/%3E%3Cstop%20offset%3D%27100%25%27%20stop-color%3D%27%23000000%27%20stop-opacity%3D%270%27/%3E%3C/radialGradient%3E%3Cfilter%20id%3D%27neon%27%20x%3D%27-30%25%27%20y%3D%27-30%25%27%20width%3D%27160%25%27%20height%3D%27160%25%27%3E%3CfeGaussianBlur%20stdDeviation%3D%274.2%27%20result%3D%27b1%27/%3E%3CfeGaussianBlur%20stdDeviation%3D%271.4%27%20result%3D%27b2%27/%3E%3CfeMerge%3E%3CfeMergeNode%20in%3D%27b1%27/%3E%3CfeMergeNode%20in%3D%27b2%27/%3E%3CfeMergeNode%20in%3D%27SourceGraphic%27/%3E%3C/feMerge%3E%3C/filter%3E%3Cfilter%20id%3D%27bokeh%27%20x%3D%27-40%25%27%20y%3D%27-40%25%27%20width%3D%27180%25%27%20height%3D%27180%25%27%3E%3CfeGaussianBlur%20stdDeviation%3D%272.4%27/%3E%3C/filter%3E%3ClinearGradient%20id%3D%27beam%27%20x1%3D%270%27%20y1%3D%271%27%20x2%3D%271%27%20y2%3D%270%27%3E%3Cstop%20offset%3D%270%25%27%20stop-color%3D%27%23f472b6%27%20stop-opacity%3D%270%27/%3E%3Cstop%20offset%3D%2750%25%27%20stop-color%3D%27%23f9a8d4%27%20stop-opacity%3D%270.06%27/%3E%3Cstop%20offset%3D%27100%25%27%20stop-color%3D%27%23f472b6%27%20stop-opacity%3D%270%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%27420%27%20height%3D%27780%27%20fill%3D%27url%28%23sky%29%27/%3E%3Crect%20width%3D%27420%27%20height%3D%27780%27%20fill%3D%27url%28%23pinkGlow%29%27/%3E%3Crect%20width%3D%27420%27%20height%3D%27780%27%20fill%3D%27url%28%23cityGlow%29%27/%3E%3Cpolygon%20points%3D%27-40%2C420%20460%2C110%20460%2C175%20-40%2C485%27%20fill%3D%27url%28%23beam%29%27/%3E%3Cg%20filter%3D%27url%28%23neon%29%27%20fill%3D%27none%27%20stroke%3D%27%23ff6ba9%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%3E%3Cpath%20d%3D%27M-12%20438%20C52%20430%20112%20468%20176%20456%20C210%20450%20225%20430%20238%20412%27%20stroke-width%3D%272.3%27%20opacity%3D%270.9%27/%3E%3Cpath%20d%3D%27M286%20446%20C332%20452%20372%20426%20432%20396%27%20stroke-width%3D%272.3%27%20opacity%3D%270.9%27/%3E%3Cpath%20d%3D%27M238%20452%20C214%20434%20198%20414%20202%20396%20C205%20382%20221%20378%20232%20389%20C236%20393%20238%20397%20238%20397%20C238%20397%20241%20391%20247%20386%20C259%20376%20276%20382%20276%20398%20C276%20416%20258%20434%20238%20452%20Z%27%20stroke%3D%27%23ff85b8%27%20stroke-width%3D%273.1%27/%3E%3Cpath%20d%3D%27M270%20462%20C249%20446%20236%20429%20240%20413%20C243%20401%20257%20398%20266%20407%20C269%20410%20271%20414%20271%20414%20C271%20414%20274%20409%20279%20405%20C290%20397%20304%20403%20303%20417%20C302%20432%20287%20447%20270%20462%20Z%27%20stroke%3D%27%23ffa6cb%27%20stroke-width%3D%272.7%27/%3E%3C/g%3E%3Cg%20fill%3D%27%23f472b6%27%20opacity%3D%270.78%27%3E%3Cpath%20d%3D%27M74%20426%20c-4-3.2-7.5-6-7.5-9.2%20a3.8%203.8%200%200%201%207.5-1.2%20a3.8%203.8%200%200%201%207.5%201.2%20c0%203.2-3.5%206-7.5%209.2%20z%27/%3E%3Cpath%20d%3D%27M350%20388%20c-4.5-3.6-8.2-6.6-8.2-10%20a4.1%204.1%200%200%201%208.2-1.3%20a4.1%204.1%200%200%201%208.2%201.3%20c0%203.4-3.7%206.4-8.2%2010%20z%27%20opacity%3D%270.85%27/%3E%3Cpath%20d%3D%27M62%20518%20c-5-4-9-7.2-9-11%20a4.6%204.6%200%200%201%209-1.4%20a4.6%204.6%200%200%201%209%201.4%20c0%203.8-4%207-9%2011%20z%27%20opacity%3D%270.82%27/%3E%3Cpath%20d%3D%27M364%20504%20c-4.5-3.6-8.2-6.6-8.2-10%20a4.1%204.1%200%200%201%208.2-1.3%20a4.1%204.1%200%200%201%208.2%201.3%20c0%203.4-3.7%206.4-8.2%2010%20z%27%20opacity%3D%270.72%27/%3E%3Cpath%20d%3D%27M330%20554%20c-3.8-3-7-5.5-7-8.4%20a3.5%203.5%200%200%201%207-1.1%20a3.5%203.5%200%200%201%207%201.1%20c0%202.9-3.2%205.4-7%208.4%20z%27%20opacity%3D%270.65%27/%3E%3C/g%3E%3Cg%20fill%3D%27%23160d15%27%20opacity%3D%270.92%27%3E%3Crect%20x%3D%270%27%20y%3D%27618%27%20width%3D%2734%27%20height%3D%27120%27/%3E%3Crect%20x%3D%2730%27%20y%3D%27596%27%20width%3D%2726%27%20height%3D%27142%27/%3E%3Crect%20x%3D%2758%27%20y%3D%27624%27%20width%3D%2738%27%20height%3D%27114%27/%3E%3Crect%20x%3D%27314%27%20y%3D%27612%27%20width%3D%2732%27%20height%3D%27126%27/%3E%3Crect%20x%3D%27348%27%20y%3D%27588%27%20width%3D%2728%27%20height%3D%27150%27/%3E%3Crect%20x%3D%27378%27%20y%3D%27620%27%20width%3D%2744%27%20height%3D%27118%27/%3E%3C/g%3E%3Cg%20filter%3D%27url%28%23bokeh%29%27%3E%3Ccircle%20cx%3D%2722%27%20cy%3D%27656%27%20r%3D%273.5%27%20fill%3D%27%23fde68a%27%20opacity%3D%270.65%27/%3E%3Ccircle%20cx%3D%2744%27%20cy%3D%27636%27%20r%3D%272.8%27%20fill%3D%27%23fbcfe8%27%20opacity%3D%270.6%27/%3E%3Ccircle%20cx%3D%2766%27%20cy%3D%27668%27%20r%3D%274.2%27%20fill%3D%27%23fed7aa%27%20opacity%3D%270.7%27/%3E%3Ccircle%20cx%3D%2788%27%20cy%3D%27682%27%20r%3D%273%27%20fill%3D%27%23fde68a%27%20opacity%3D%270.55%27/%3E%3Ccircle%20cx%3D%27332%27%20cy%3D%27650%27%20r%3D%273.8%27%20fill%3D%27%23fde68a%27%20opacity%3D%270.68%27/%3E%3Ccircle%20cx%3D%27356%27%20cy%3D%27672%27%20r%3D%274.4%27%20fill%3D%27%23fbcfe8%27%20opacity%3D%270.72%27/%3E%3Ccircle%20cx%3D%27382%27%20cy%3D%27642%27%20r%3D%273%27%20fill%3D%27%23fed7aa%27%20opacity%3D%270.6%27/%3E%3Ccircle%20cx%3D%27398%27%20cy%3D%27684%27%20r%3D%273.6%27%20fill%3D%27%23fde68a%27%20opacity%3D%270.65%27/%3E%3Ccircle%20cx%3D%2736%27%20cy%3D%27698%27%20r%3D%272.6%27%20fill%3D%27%23f9a8d4%27%20opacity%3D%270.55%27/%3E%3Ccircle%20cx%3D%27342%27%20cy%3D%27702%27%20r%3D%273.2%27%20fill%3D%27%23fde68a%27%20opacity%3D%270.6%27/%3E%3Ccircle%20cx%3D%27372%27%20cy%3D%27708%27%20r%3D%272.6%27%20fill%3D%27%23f9a8d4%27%20opacity%3D%270.55%27/%3E%3C/g%3E%3Crect%20x%3D%270%27%20y%3D%27718%27%20width%3D%27420%27%20height%3D%2710%27%20fill%3D%27%231f141c%27%20opacity%3D%270.95%27/%3E%3Crect%20x%3D%270%27%20y%3D%27718%27%20width%3D%27420%27%20height%3D%271.5%27%20fill%3D%27%23f472b6%27%20opacity%3D%270.22%27/%3E%3Cpath%20d%3D%27M52%20780%20C56%20710%2068%20648%2094%20624%20C112%20608%20138%20602%20164%20606%20C192%20610%20212%20628%20222%20660%20L226%20780%20Z%27%20fill%3D%27%23100b10%27/%3E%3Cpath%20d%3D%27M52%20780%20C56%20710%2068%20648%2094%20624%20C112%20608%20138%20602%20164%20606%20C192%20610%20212%20628%20222%20660%27%20fill%3D%27none%27%20stroke%3D%27%23f9a8d4%27%20stroke-width%3D%271.1%27%20opacity%3D%270.22%27/%3E%3Cpath%20d%3D%27M124%20612%20C118%20594%20116%20570%20124%20552%20C132%20532%20152%20522%20174%20524%20C196%20526%20212%20544%20212%20568%20C212%20588%20202%20604%20190%20614%20Z%27%20fill%3D%27%230d090e%27/%3E%3Cpath%20d%3D%27M124%20552%20C132%20532%20152%20522%20174%20524%20C196%20526%20212%20544%20212%20568%27%20fill%3D%27none%27%20stroke%3D%27%23f472b6%27%20stroke-width%3D%271.2%27%20opacity%3D%270.34%27/%3E%3Cpath%20d%3D%27M210%20780%20L212%20668%20C220%20634%20244%20616%20276%20620%20C312%20624%20342%20652%20356%20704%20L368%20780%20Z%27%20fill%3D%27%23281822%27/%3E%3Cpath%20d%3D%27M212%20668%20C220%20634%20244%20616%20276%20620%20C312%20624%20342%20652%20356%20704%27%20fill%3D%27none%27%20stroke%3D%27%23fbcfe8%27%20stroke-width%3D%271.1%27%20opacity%3D%270.24%27/%3E%3Cpath%20d%3D%27M194%20620%20C192%20596%20202%20570%20222%20560%20C244%20548%20270%20558%20286%20580%20C304%20606%20318%20656%20322%20714%20C300%20726%20266%20728%20238%20712%20C218%20686%20200%20652%20194%20620%20Z%27%20fill%3D%27%23140b12%27/%3E%3Cpath%20d%3D%27M202%20578%20C218%20556%20248%20552%20272%20568%20C294%20584%20308%20624%20316%20672%27%20fill%3D%27none%27%20stroke%3D%27%23f9a8d4%27%20stroke-width%3D%271.3%27%20opacity%3D%270.38%27/%3E%3C/svg%3E")',
    fullSceneLightUri: 'url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%20420%20780%27%20preserveAspectRatio%3D%27xMidYMax%20slice%27%3E%3Cdefs%3E%3ClinearGradient%20id%3D%27skyL%27%20x1%3D%270%27%20y1%3D%270%27%20x2%3D%270%27%20y2%3D%271%27%3E%3Cstop%20offset%3D%270%25%27%20stop-color%3D%27%23fff5f8%27/%3E%3Cstop%20offset%3D%2755%25%27%20stop-color%3D%27%23fce7f3%27/%3E%3Cstop%20offset%3D%27100%25%27%20stop-color%3D%27%23f5d0e0%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%27420%27%20height%3D%27780%27%20fill%3D%27url%28%23skyL%29%27/%3E%3Cg%20fill%3D%27none%27%20stroke%3D%27%23db2777%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%20opacity%3D%270.32%27%3E%3Cpath%20d%3D%27M-12%20438%20C52%20430%20112%20468%20176%20456%20C210%20450%20225%20430%20238%20412%27%20stroke-width%3D%272.2%27/%3E%3Cpath%20d%3D%27M286%20446%20C332%20452%20372%20426%20432%20396%27%20stroke-width%3D%272.2%27/%3E%3Cpath%20d%3D%27M238%20452%20C214%20434%20198%20414%20202%20396%20C205%20382%20221%20378%20232%20389%20C236%20393%20238%20397%20238%20397%20C238%20397%20241%20391%20247%20386%20C259%20376%20276%20382%20276%20398%20C276%20416%20258%20434%20238%20452%20Z%27%20stroke-width%3D%273%27/%3E%3Cpath%20d%3D%27M270%20462%20C249%20446%20236%20429%20240%20413%20C243%20401%20257%20398%20266%20407%20C269%20410%20271%20414%20271%20414%20C271%20414%20274%20409%20279%20405%20C290%20397%20304%20403%20303%20417%20C302%20432%20287%20447%20270%20462%20Z%27%20stroke-width%3D%272.6%27/%3E%3C/g%3E%3Cg%20fill%3D%27%23ec4899%27%20opacity%3D%270.22%27%3E%3Cpath%20d%3D%27M74%20426%20c-4-3.2-7.5-6-7.5-9.2%20a3.8%203.8%200%200%201%207.5-1.2%20a3.8%203.8%200%200%201%207.5%201.2%20c0%203.2-3.5%206-7.5%209.2%20z%27/%3E%3Cpath%20d%3D%27M350%20388%20c-4.5-3.6-8.2-6.6-8.2-10%20a4.1%204.1%200%200%201%208.2-1.3%20a4.1%204.1%200%200%201%208.2%201.3%20c0%203.4-3.7%206.4-8.2%2010%20z%27/%3E%3Cpath%20d%3D%27M62%20518%20c-5-4-9-7.2-9-11%20a4.6%204.6%200%200%201%209-1.4%20a4.6%204.6%200%200%201%209%201.4%20c0%203.8-4%207-9%2011%20z%27/%3E%3Cpath%20d%3D%27M364%20504%20c-4.5-3.6-8.2-6.6-8.2-10%20a4.1%204.1%200%200%201%208.2-1.3%20a4.1%204.1%200%200%201%208.2%201.3%20c0%203.4-3.7%206.4-8.2%2010%20z%27/%3E%3C/g%3E%3Cpath%20d%3D%27M52%20780%20C56%20710%2068%20648%2094%20624%20C112%20608%20138%20602%20164%20606%20C192%20610%20212%20628%20222%20660%20L226%20780%20Z%27%20fill%3D%27%23831843%27%20opacity%3D%270.14%27/%3E%3Cpath%20d%3D%27M124%20612%20C118%20594%20116%20570%20124%20552%20C132%20532%20152%20522%20174%20524%20C196%20526%20212%20544%20212%20568%20C212%20588%20202%20604%20190%20614%20Z%27%20fill%3D%27%23831843%27%20opacity%3D%270.14%27/%3E%3Cpath%20d%3D%27M210%20780%20L212%20668%20C220%20634%20244%20616%20276%20620%20C312%20624%20342%20652%20356%20704%20L368%20780%20Z%27%20fill%3D%27%239d174d%27%20opacity%3D%270.12%27/%3E%3Cpath%20d%3D%27M194%20620%20C192%20596%20202%20570%20222%20560%20C244%20548%20270%20558%20286%20580%20C304%20606%20318%20656%20322%20714%20C300%20726%20266%20728%20238%20712%20C218%20686%20200%20652%20194%20620%20Z%27%20fill%3D%27%23831843%27%20opacity%3D%270.15%27/%3E%3C/svg%3E")',
    miniBg: "linear-gradient(150deg, #1b0a16 0%, #09050a 58%, #2a0d1e 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#180812"/><path d="M9.6 16.4c-3-2.3-4.9-4.2-4.9-6.5a2.9 2.9 0 0 1 5-1.9 2.9 2.9 0 0 1 4.9 1.9c0 2.3-2 4.2-5 6.5z" stroke="#ff75b5" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.6 17.6c-2.6-2-4.2-3.6-4.2-5.5a2.5 2.5 0 0 1 4.2-1.6 2.5 2.5 0 0 1 4.2 1.6c0 1.9-1.6 3.5-4.2 5.5z" stroke="#fbcfe8" stroke-width="1.6" stroke-linejoin="round"/></svg>`
  },
  {
    key: "aurora",
    label: "Aurora Nights",
    short: "Aurora",
    tag: "Glow",
    swatch: "#10b981",
    gradient: "linear-gradient(135deg, #0d9488 0%, #059669 54%, #047857 100%)",
    outBorder: "rgba(110, 231, 183, 0.32)",
    outShadow: "rgba(5, 150, 105, 0.25)",
    inDarkBg: "#0a1f1d",
    inDarkBorder: "rgba(45, 212, 191, 0.24)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(16, 185, 129, 0.15)",
    darkGlow: "radial-gradient(circle at 16% 16%, rgba(6, 182, 212, 0.22), transparent 50%), radial-gradient(circle at 86% 84%, rgba(16, 185, 129, 0.20), transparent 52%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 16% 16%, rgba(6, 182, 212, 0.18), transparent 52%), radial-gradient(circle at 86% 84%, rgba(16, 185, 129, 0.16), transparent 54%)",
    lightBase: "#ecfdf8",
    patternDarkColor: "#34d399",
    patternLightColor: "#0d9488",
    patternSvg: `<path d='M10 38c14-14 28 14 42 0s28 14 42 0'/><path d='M26 92l3 7 7 3-7 3-3 7-3-7-7-3 7-3z'/><path d='M92 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'/><circle cx='74' cy='72' r='2.2'/><circle cx='20' cy='18' r='1.6'/><path d='M58 64l5-8 5 8-5 8z'/>`,
    miniBg: "linear-gradient(145deg, #04322e 0%, #071929 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#042f2e"/><path d="M5 15c3-5 6-5 9-2s5 1 6-3" stroke="#2dd4bf" stroke-width="2.4" stroke-linecap="round"/><path d="M4 12c3-4 6-4 9-1s5 1 6-2" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/><path d="M9 5.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#fde047"/></svg>`
  },
  {
    key: "sakura",
    label: "Sakura Bloom",
    short: "Sakura",
    tag: "Floral",
    swatch: "#f43f5e",
    gradient: "linear-gradient(135deg, #ec4899 0%, #e11d48 54%, #be123c 100%)",
    outBorder: "rgba(253, 164, 175, 0.36)",
    outShadow: "rgba(225, 29, 72, 0.25)",
    inDarkBg: "#230d17",
    inDarkBorder: "rgba(244, 114, 182, 0.24)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(244, 63, 94, 0.15)",
    darkGlow: "radial-gradient(circle at 82% 18%, rgba(244, 63, 94, 0.22), transparent 52%), radial-gradient(circle at 14% 86%, rgba(244, 114, 182, 0.16), transparent 50%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 82% 18%, rgba(244, 114, 182, 0.20), transparent 54%), radial-gradient(circle at 14% 86%, rgba(251, 113, 133, 0.16), transparent 50%)",
    lightBase: "#fff0f4",
    patternDarkColor: "#fb7185",
    patternLightColor: "#e11d48",
    patternSvg: `<g transform='translate(26 26)'><circle cx='0' cy='-6' r='3.5'/><circle cx='6' cy='-2' r='3.5'/><circle cx='4' cy='5' r='3.5'/><circle cx='-4' cy='5' r='3.5'/><circle cx='-6' cy='-2' r='3.5'/><circle cx='0' cy='0' r='1.8'/></g><g transform='translate(88 84)'><circle cx='0' cy='-5' r='3'/><circle cx='5' cy='-1.5' r='3'/><circle cx='3' cy='4' r='3'/><circle cx='-3' cy='4' r='3'/><circle cx='-5' cy='-1.5' r='3'/></g><path d='M86 22c4 0 7 4 4 8-3 3-8 1-8-3 0-3 2-5 4-5z'/><path d='M24 88c4 0 7 4 4 8-3 3-8 1-8-3 0-3 2-5 4-5z'/><circle cx='62' cy='54' r='1.6'/>`,
    miniBg: "linear-gradient(145deg, #3b0d22 0%, #1c0814 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="6.8" r="3.6" fill="#fda4af"/><circle cx="17" cy="10.4" r="3.6" fill="#fb7185"/><circle cx="15.1" cy="16.2" r="3.6" fill="#f43f5e"/><circle cx="8.9" cy="16.2" r="3.6" fill="#fb7185"/><circle cx="7" cy="10.4" r="3.6" fill="#fda4af"/><circle cx="12" cy="12" r="2.6" fill="#fef08a"/></svg>`
  },
  {
    key: "love",
    label: "Love Letter",
    short: "Love",
    tag: "Sweet",
    swatch: "#ec4899",
    gradient: "linear-gradient(135deg, #f43f5e 0%, #db2777 52%, #9d174d 100%)",
    outBorder: "rgba(249, 168, 212, 0.34)",
    outShadow: "rgba(219, 39, 119, 0.25)",
    inDarkBg: "#220c19",
    inDarkBorder: "rgba(236, 72, 153, 0.25)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(236, 72, 153, 0.15)",
    darkGlow: "radial-gradient(circle at 22% 20%, rgba(236, 72, 153, 0.22), transparent 50%), radial-gradient(circle at 82% 80%, rgba(251, 113, 133, 0.16), transparent 50%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 22% 20%, rgba(236, 72, 153, 0.16), transparent 52%), radial-gradient(circle at 82% 80%, rgba(251, 113, 133, 0.16), transparent 52%)",
    lightBase: "#fdf2f8",
    patternDarkColor: "#f472b6",
    patternLightColor: "#db2777",
    patternSvg: `<path d='M30 34c-6-5-11-9-11-14a5.5 5.5 0 0 1 11-2 5.5 5.5 0 0 1 11 2c0 5-5 9-11 14z'/><path d='M90 96c-5-4-9-7-9-11a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5c0 4-4 7-9 11z'/><path d='M82 26l14-6-6 14-2.5-5.5z'/><path d='M28 84l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8z'/><circle cx='60' cy='58' r='1.8'/>`,
    miniBg: "linear-gradient(145deg, #3f0b29 0%, #1c0717 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 20.5s-7.5-4.7-8.8-9.3C2.1 7.3 5 4 8.4 4c1.8 0 3.1 1 3.6 2 .5-1 1.8-2 3.6-2 3.4 0 6.3 3.3 5.2 7.2-1.3 4.6-8.8 9.3-8.8 9.3z" fill="#f43f5e"/><path d="M7.5 8.5c.8-1.3 2.1-1.6 3-1.2" stroke="#ffe4e6" stroke-width="1.6" stroke-linecap="round"/><path d="M18.5 3.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z" fill="#fde047"/></svg>`
  },
  {
    key: "violet",
    label: "Cyber Violet",
    short: "Cyber",
    tag: "Neon",
    swatch: "#8b5cf6",
    gradient: "linear-gradient(135deg, #6366f1 0%, #7c3aed 52%, #6d28d9 100%)",
    outBorder: "rgba(196, 181, 253, 0.36)",
    outShadow: "rgba(124, 58, 237, 0.26)",
    inDarkBg: "#16102b",
    inDarkBorder: "rgba(167, 139, 250, 0.26)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(139, 92, 246, 0.15)",
    darkGlow: "radial-gradient(circle at 85% 15%, rgba(139, 92, 246, 0.24), transparent 50%), radial-gradient(circle at 15% 85%, rgba(217, 70, 239, 0.16), transparent 50%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 85% 15%, rgba(139, 92, 246, 0.18), transparent 52%), radial-gradient(circle at 15% 85%, rgba(217, 70, 239, 0.13), transparent 50%)",
    lightBase: "#f5f2ff",
    patternDarkColor: "#a78bfa",
    patternLightColor: "#7c3aed",
    patternSvg: `<path d='M28 16l-8 14h8l-4 12 12-16h-8z'/><path d='M88 76l-6 10h6l-3 9 9-12h-6z'/><polygon points='88,20 96,28 88,36 80,28'/><polygon points='26,84 34,92 26,100 18,92'/><circle cx='60' cy='58' r='2'/><path d='M54 24h12M60 18v12'/>`,
    miniBg: "linear-gradient(145deg, #241046 0%, #100824 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#4c1d95"/><path d="M13.5 4L6.8 13.2h5L10.5 20l6.7-9.2h-5L13.5 4z" fill="#e879f9" stroke="#f5d0fe" stroke-width="0.9" stroke-linejoin="round"/></svg>`
  },
  {
    key: "amber",
    label: "Golden Sahara",
    short: "Sahara",
    tag: "Warm",
    swatch: "#f59e0b",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #ea580c 54%, #c2410c 100%)",
    outBorder: "rgba(253, 211, 138, 0.36)",
    outShadow: "rgba(234, 88, 12, 0.25)",
    inDarkBg: "#211509",
    inDarkBorder: "rgba(245, 158, 11, 0.26)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(234, 88, 12, 0.15)",
    darkGlow: "radial-gradient(circle at 82% 18%, rgba(245, 158, 11, 0.22), transparent 50%), radial-gradient(circle at 18% 85%, rgba(234, 88, 12, 0.15), transparent 50%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 82% 18%, rgba(251, 191, 36, 0.22), transparent 52%), radial-gradient(circle at 18% 85%, rgba(234, 88, 12, 0.12), transparent 50%)",
    lightBase: "#fffaf0",
    patternDarkColor: "#fbbf24",
    patternLightColor: "#d97706",
    patternSvg: `<circle cx='28' cy='28' r='6'/><path d='M28 16v3M28 37v3M16 28h3M37 28h3M20 20l2 2M34 34l2 2M36 20l-2 2M22 34l-2 2'/><path d='M64 92q16-14 32 0t24 0'/><path d='M86 24l3 6 6 3-6 3-3 6-3-6-6-3 6-3z'/><path d='M14 86q14-10 28 0'/>`,
    miniBg: "linear-gradient(145deg, #381e06 0%, #190d04 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="5.5" fill="#fbbf24"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/></svg>`
  },
  {
    key: "matcha",
    label: "Matcha Zen",
    short: "Matcha",
    tag: "Calm",
    swatch: "#22c55e",
    gradient: "linear-gradient(135deg, #16a34a 0%, #15803d 54%, #166534 100%)",
    outBorder: "rgba(134, 239, 172, 0.32)",
    outShadow: "rgba(22, 163, 74, 0.24)",
    inDarkBg: "#0c1e14",
    inDarkBorder: "rgba(74, 222, 128, 0.24)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(22, 163, 74, 0.15)",
    darkGlow: "radial-gradient(circle at 20% 20%, rgba(34, 197, 94, 0.19), transparent 52%), radial-gradient(circle at 84% 82%, rgba(74, 222, 128, 0.13), transparent 50%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 20% 20%, rgba(74, 222, 128, 0.18), transparent 52%), radial-gradient(circle at 84% 82%, rgba(22, 163, 74, 0.12), transparent 50%)",
    lightBase: "#f2fbf4",
    patternDarkColor: "#4ade80",
    patternLightColor: "#15803d",
    patternSvg: `<path d='M22 36c0-10 8-18 18-18 0 10-8 18-18 18z'/><path d='M22 36l12-12'/><path d='M80 96c0-9 7-16 16-16 0 9-7 16-16 16z'/><path d='M80 96l10-10'/><circle cx='88' cy='28' r='7'/><circle cx='88' cy='28' r='2.5'/><path d='M26 86c3-3 3-7 0-10M34 86c3-3 3-7 0-10'/>`,
    miniBg: "linear-gradient(145deg, #0b2e19 0%, #07180e 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M5 19C5 10.5 11.5 5 19.5 5 19.5 13 13.5 19 5 19z" fill="#22c55e"/><path d="M5 19l9.5-9.5" stroke="#dcfce7" stroke-width="1.8" stroke-linecap="round"/><circle cx="17.5" cy="17.5" r="2.2" fill="#86efac"/></svg>`
  },
  {
    key: "obsidian",
    label: "Obsidian Luxe",
    short: "Luxe",
    tag: "Minimal",
    swatch: "#64748b",
    gradient: "linear-gradient(135deg, #334155 0%, #1e293b 54%, #0f172a 100%)",
    outBorder: "rgba(203, 213, 225, 0.26)",
    outShadow: "rgba(15, 23, 42, 0.30)",
    inDarkBg: "#141821",
    inDarkBorder: "rgba(148, 163, 184, 0.22)",
    inLightBg: "#ffffff",
    inLightBorder: "rgba(71, 85, 105, 0.16)",
    darkGlow: "radial-gradient(circle at 50% 0%, rgba(148, 163, 184, 0.14), transparent 55%)",
    darkBase: "#000000",
    lightGlow: "radial-gradient(circle at 50% 0%, rgba(100, 116, 139, 0.12), transparent 55%)",
    lightBase: "#f4f6f9",
    patternDarkColor: "#94a3b8",
    patternLightColor: "#475569",
    patternSvg: `<polygon points='30,18 42,30 30,42 18,30'/><polygon points='90,78 102,90 90,102 78,90'/><path d='M88 22l2 4 4 2-4 2-2 4-2-4-4-2 4-2z'/><path d='M28 84l2 4 4 2-4 2-2 4-2-4-4-2 4-2z'/><circle cx='60' cy='60' r='1.6'/>`,
    miniBg: "linear-gradient(145deg, #1e293b 0%, #090d16 100%)",
    iconSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><polygon points="12,3 21,10 12,21 3,10" fill="#64748b" stroke="#cbd5e1" stroke-width="1.3" stroke-linejoin="round"/><polygon points="12,3 16,10 12,21 8,10" fill="#94a3b8" opacity="0.65"/></svg>`
  }
];

function getContactDisplayName(contact) {
  if (!contact) return "";
  const nick = (contact.nickname || "").trim();
  if (nick) return nick;
  return contact.displayName || ("@" + contact.username);
}

function applyChatBubbleTheme(themeKey) {
  // Zero-flash synchronous custom theme path: NEVER flash default ocean theme before custom wallpaper
  if (themeKey === "custom" && state && state.activeChatUid) {
    const customThemeMeta = {
      key: "custom",
      label: "Custom Theme",
      iconSvg: "",
      gradient: "linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)"
    };
    if (typeof window.applyCachedCustomChatThemeSync === "function" && window.applyCachedCustomChatThemeSync(state.activeChatUid)) {
      return customThemeMeta;
    }
    if (typeof window.loadAndApplyCustomChatTheme === "function") {
      window.loadAndApplyCustomChatTheme(state.activeChatUid).catch(() => {});
      return customThemeMeta;
    }
  }
  const legacyMap = { rose: "sakura", emerald: "aurora", teal: "aurora" };
  const normalized = legacyMap[themeKey] || themeKey;
  const found = CHAT_THEMES.find((t) => t.key === normalized) || CHAT_THEMES[0];
  const isLight = document.documentElement.getAttribute("data-theme") === "light";

  els.activeChat.style.setProperty("--bubble-out-bg", found.gradient);
  els.activeChat.style.setProperty("--bubble-out-border", found.outBorder);
  els.activeChat.style.setProperty("--bubble-out-shadow", found.outShadow || "rgba(37, 99, 235, 0.24)");
  els.activeChat.style.setProperty("--bubble-in-bg", isLight ? found.inLightBg : found.inDarkBg);
  els.activeChat.style.setProperty("--bubble-in-border", isLight ? found.inLightBorder : found.inDarkBorder);
  els.activeChat.style.setProperty("--chat-accent", found.swatch);
  els.activeChat.style.setProperty("--chat-send-bg", found.gradient);

  const glowCss = isLight ? found.lightGlow : found.darkGlow;
  const glowLayers = Math.max(1, (glowCss.match(/radial-gradient\(/g) || []).length);
  const patUri = makeChatPatternUri(
    found.patternSvg,
    isLight ? found.patternLightColor : found.patternDarkColor,
    isLight ? "0.085" : "0.105"
  );
  const bgColor = isLight ? found.lightBase : found.darkBase;
  let bgImage, bgSize, bgPos, bgRepeat;
  if (found.fullSceneDarkUri) {
    const sceneUri = isLight && found.fullSceneLightUri ? found.fullSceneLightUri : found.fullSceneDarkUri;
    bgImage = sceneUri;
    bgSize = "cover";
    bgPos = "center bottom";
    bgRepeat = "no-repeat";
  } else {
    bgImage = `${patUri}, ${glowCss}`;
    bgSize = ["136px 136px", ...Array(glowLayers).fill("100% 100%")].join(", ");
    bgPos = "0 0";
    bgRepeat = ["repeat", ...Array(glowLayers).fill("no-repeat")].join(", ");
  }

  // Apply built-in wallpaper to locked full-height .preset-chat-bg-layer so keyboard open clips instead of zooming/lagging
  let presetBgLayer = els.activeChat.querySelector(".preset-chat-bg-layer");
  if (!presetBgLayer) {
    presetBgLayer = document.createElement("div");
    presetBgLayer.className = "preset-chat-bg-layer";
    els.activeChat.insertBefore(presetBgLayer, els.activeChat.firstChild);
  }
  presetBgLayer.style.display = "block";
  presetBgLayer.style.backgroundColor = bgColor;
  presetBgLayer.style.backgroundImage = bgImage;
  presetBgLayer.style.backgroundSize = bgSize;
  presetBgLayer.style.backgroundPosition = bgPos;
  presetBgLayer.style.backgroundRepeat = bgRepeat;

  els.activeChat.style.backgroundColor = bgColor;
  els.activeChat.style.backgroundImage = "none";

  els.messagesContainer.style.backgroundColor = "transparent";
  els.messagesContainer.style.backgroundImage = "none";

  const pinnedPageEl = $("pinned-messages-page");
  if (pinnedPageEl) {
    pinnedPageEl.style.backgroundColor = bgColor;
    pinnedPageEl.style.backgroundImage = bgImage;
    pinnedPageEl.style.backgroundSize = bgSize;
    pinnedPageEl.style.backgroundPosition = bgPos;
    pinnedPageEl.style.backgroundRepeat = bgRepeat;
  }
  // Hide custom wallpaper layers when applying a built-in preset theme
  const existingBgLayer = els.activeChat.querySelector(".custom-chat-bg-layer");
  const existingFadeLayer = els.activeChat.querySelector(".custom-chat-fade-layer");
  if (existingBgLayer) {
    existingBgLayer.style.display = "none";
    existingBgLayer.style.filter = "none";
    existingBgLayer.style.transform = "none";
  }
  if (existingFadeLayer) existingFadeLayer.style.display = "none";
  els.activeChat.classList.remove("has-custom-theme");
  els.activeChat.style.removeProperty("--bubble-out-text");
  els.activeChat.style.removeProperty("--bubble-in-text");
  els.activeChat.style.removeProperty("--custom-bar-bg");
  els.activeChat.style.removeProperty("--custom-bar-input-bg");
  els.activeChat.style.removeProperty("--custom-bar-text");
  els.activeChat.style.removeProperty("--custom-bar-muted");

  // Automatically load per-chat custom theme if saved locally
  if (state && state.activeChatUid && typeof window.loadAndApplyCustomChatTheme === "function" && themeKey === "custom") {
    window.loadAndApplyCustomChatTheme(state.activeChatUid).catch(() => {});
  }
  return found;
}

const state = {
  mode: "guest", // "guest" | "firebase"
  user: null,
  contacts: [],
  activeChatUid: null,
  menuTargetUid: null,
  activeActionMsg: null, // message object currently selected
  editingMsg: null,      // message object currently being edited in composer
  quickReactions: [...DEFAULT_QUICK_REACTIONS],
  customizingReactions: false,
  chatSearchQuery: "",
  chatSearchMatches: [],
  chatSearchIndex: -1,
  replyingToMsg: null,
  forwardingMsg: null,
  savedFilterUid: "all",
  showArchived: false,
  showRequests: false,
  archivePinned: true,
  archiveRevealed: false,
  archiveJustUpdated: false,
  messages: [],
  searchFilter: "",
  firebase: null,
  inboxUnsubscribe: null,
  typingUnsubscribe: null,
  connectedUnsubscribe: null,
  presenceUnsubs: new Map(),
  presenceMap: new Map(),
  typingMap: new Map(),
  myTypingTimer: null,
  myTypingTarget: null
};

/* =========================================================================
   4. DOM REFERENCES
   ========================================================================= */
const $ = (id) => document.getElementById(id);

const els = {
  viewApp: $("view-app"),
  guestBrand: $("guest-brand"),
  signedInChip: $("signed-in-chip"),
  meAvatar: $("me-avatar"),
  meName: $("me-name"),
  meHandle: $("me-handle"),
  btnOpenAuth: $("btn-open-auth"),
  btnThemeToggle: $("btn-theme-toggle"),
  btnSettings: $("btn-settings"),

  searchForm: $("search-form"),
  searchInput: $("search-input"),
  searchFeedback: $("search-feedback"),
  btnArchiveToggle: $("btn-archive-toggle"),
  archiveBarLabel: $("archive-bar-label"),
  archiveCountBadge: $("archive-count-badge"),
  chatList: $("chat-list"),
  connectionIndicator: $("connection-indicator"),
  dbCountLabel: $("db-count-label"),

  emptyChatState: $("empty-chat-state"),
  emptyTitle: $("empty-title"),
  emptySubtitle: $("empty-subtitle"),
  emptyGuestActions: $("empty-guest-actions"),
  btnEmptySignin: $("btn-empty-signin"),

  activeChat: $("active-chat"),
  btnMobileBack: $("btn-mobile-back"),
  btnOpenPeerProfile: $("btn-open-peer-profile"),
  peerAvatar: $("peer-avatar"),
  peerOnlineDot: $("peer-online-dot"),
  peerName: $("peer-name"),
  peerStatus: $("peer-status"),
  peerProfilePage: $("peer-profile-page"),
  pinnedMessagesPage: $("pinned-messages-page"),
  btnClosePinnedPage: $("btn-close-pinned-page"),
  pinnedPageCount: $("pinned-page-count"),
  btnPinnedUnpinAll: $("btn-pinned-unpin-all"),
  pinnedUnpinAllConfirm: $("pinned-unpin-all-confirm"),
  btnCancelUnpinAll: $("btn-cancel-unpin-all"),
  btnConfirmUnpinAll: $("btn-confirm-unpin-all"),
  pinnedPageHint: $("pinned-page-hint"),
  pinnedPageList: $("pinned-page-list"),
  btnClosePeerProfile: $("btn-close-peer-profile"),
  profilePeerAvatar: $("profile-peer-avatar"),
  profilePeerOnlineDot: $("profile-peer-online-dot"),
  chatSearchBar: $("chat-search-bar"),
  inputChatSearch: $("input-chat-search"),
  chatSearchCount: $("chat-search-count"),
  btnChatSearchPrev: $("btn-chat-search-prev"),
  btnChatSearchNext: $("btn-chat-search-next"),
  btnCloseChatSearch: $("btn-close-chat-search"),
  pinnedMsgBar: $("pinned-msg-bar"),
  pinnedMsgLabelText: $("pinned-msg-label-text"),
  pinnedMsgPreview: $("pinned-msg-preview"),
  btnUnpinBanner: $("btn-unpin-banner"),
  savedFilterBar: $("saved-filter-bar"),
  replyBanner: $("reply-banner"),
  replyBannerTitle: $("reply-banner-title"),
  replyBannerPreview: $("reply-banner-preview"),
  btnCancelReply: $("btn-cancel-reply"),
  blockedBanner: $("blocked-banner"),
  btnUnblockBanner: $("btn-unblock-banner"),
  profilePeerName: $("profile-peer-name"),
  profileNicknameLine: $("profile-nickname-line"),
  profileNicknameLineText: $("profile-nickname-line-text"),
  profilePeerSub: $("profile-peer-sub"),
  iconProfCopy: $("icon-prof-copy"),
  profilePeerStatus: $("profile-peer-status"),
  profilePeerStatusText: $("profile-peer-status-text"),
  btnProfMessage: $("btn-prof-message"),
  btnProfMute: $("btn-prof-mute"),
  iconProfMute: $("icon-prof-mute"),
  labelProfMute: $("label-prof-mute"),
  btnProfSearchQuick: $("btn-prof-search-quick"),
  btnProfPin: $("btn-prof-pin"),
  labelProfPin: $("label-prof-pin"),
  btnProfCopyHandle: $("btn-prof-copy-handle"),
  btnProfPinnedToggle: $("btn-prof-pinned-toggle"),
  profilePinnedMeta: $("profile-pinned-meta"),
  panelProfPinned: $("panel-prof-pinned"),
  profPinnedList: $("prof-pinned-list"),
  btnProfSavedToggle: $("btn-prof-saved-toggle"),
  profileSavedMeta: $("profile-saved-meta"),
  panelProfSaved: $("panel-prof-saved"),
  profSavedList: $("prof-saved-list"),
  btnProfBlock: $("btn-prof-block"),
  labelProfBlock: $("label-prof-block"),
  confirmProfBlock: $("confirm-prof-block"),
  btnConfirmProfBlock: $("btn-confirm-prof-block"),
  btnCancelProfBlock: $("btn-cancel-prof-block"),
  btnProfReport: $("btn-prof-report"),
  panelProfReport: $("panel-prof-report"),
  reportReasonGrid: $("report-reason-grid"),
  inputReportNote: $("input-report-note"),
  btnSubmitReport: $("btn-submit-report"),
  btnSubmitReportBlock: $("btn-submit-report-block"),
  btnCancelReport: $("btn-cancel-report"),
  btnProfNicknameToggle: $("btn-prof-nickname-toggle"),
  profileNicknameMeta: $("profile-nickname-meta"),
  panelProfNickname: $("panel-prof-nickname"),
  formProfNickname: $("form-prof-nickname"),
  inputProfNickname: $("input-prof-nickname"),
  btnClearNickname: $("btn-clear-nickname"),
  btnProfThemeToggle: $("btn-prof-theme-toggle"),
  profileThemeDot: $("profile-theme-dot"),
  profileThemeLabel: $("profile-theme-label"),
  panelProfTheme: $("panel-prof-theme"),
  profThemeAppliedName: $("prof-theme-applied-name"),
  profThemePreviewBubble: $("prof-theme-preview-bubble"),
  profThemeSwatches: $("prof-theme-swatches"),
  btnProfSearchToggle: $("btn-prof-search-toggle"),
  profileMsgCountMeta: $("profile-msg-count-meta"),
  btnProfMediaToggle: $("btn-prof-media-toggle"),
  profileMediaMeta: $("profile-media-meta"),
  panelProfMedia: $("panel-prof-media"),
  tabProfLinks: $("tab-prof-links"),
  tabProfMedia: $("tab-prof-media"),
  profMediaContent: $("prof-media-content"),
  btnProfArchive: $("btn-prof-archive"),
  labelProfArchive: $("label-prof-archive"),
  btnProfClearMsgs: $("btn-prof-clear-msgs"),
  confirmProfClear: $("confirm-prof-clear"),
  btnConfirmProfClear: $("btn-confirm-prof-clear"),
  btnCancelProfClear: $("btn-cancel-prof-clear"),
  btnProfDeleteChat: $("btn-prof-delete-chat"),
  confirmProfDelete: $("confirm-prof-delete"),
  btnConfirmProfDelete: $("btn-confirm-prof-delete"),
  btnCancelProfDelete: $("btn-cancel-prof-delete"),
  postOfficeBadge: $("post-office-badge"),
  btnActiveChatMenu: $("btn-active-chat-menu"),
  messagesContainer: $("messages-container"),
  editBanner: $("edit-banner"),
  editBannerPreview: $("edit-banner-preview"),
  btnCancelEdit: $("btn-cancel-edit"),
  composerForm: $("composer-form"),
  composerInput: $("composer-input"),
  btnSend: $("btn-send"),
  sendBtnIcon: $("send-btn-icon"),

  authModal: $("auth-modal"),
  btnCloseAuth: $("btn-close-auth"),
  firebaseStatusPill: $("firebase-status-pill"),
  btnGoogleSignin: $("btn-google-signin"),

  usernameModal: $("username-modal"),
  btnCloseUsername: $("btn-close-username"),
  usernameForm: $("username-form"),
  usernameInput: $("username-input"),
  usernameHint: $("username-hint"),
  btnClaimUsername: $("btn-claim-username"),

  chatActionsModal: $("chat-actions-modal"),
  chatActionsTitle: $("chat-actions-title"),
  chatActionsHandle: $("chat-actions-handle"),
  btnCloseChatActions: $("btn-close-chat-actions"),
  btnActionPin: $("btn-action-pin"),
  labelActionPin: $("label-action-pin"),
  btnActionMute: $("btn-action-mute"),
  labelActionMute: $("label-action-mute"),
  btnActionArchive: $("btn-action-archive"),
  labelActionArchive: $("label-action-archive"),
  btnActionBlock: $("btn-action-block"),
  labelActionBlock: $("label-action-block"),
  blockChatConfirm: $("block-chat-confirm"),
  blockChatConfirmText: $("block-chat-confirm-text"),
  btnConfirmBlockChat: $("btn-confirm-block-chat"),
  btnCancelBlockChat: $("btn-cancel-block-chat"),
  btnToggleHomeSearch: $("btn-toggle-home-search"),
  homeSearchPanel: $("home-search-panel"),
  btnActionDeleteChat: $("btn-action-delete-chat"),
  deleteChatConfirm: $("delete-chat-confirm"),
  btnConfirmDeleteChat: $("btn-confirm-delete-chat"),
  btnCancelDeleteChat: $("btn-cancel-delete-chat"),

  floatingReactBackdrop: $("floating-react-backdrop"),
  floatingReactBar: $("floating-react-bar"),
  msgBottomBar: $("msg-bottom-bar"),
  btnMsgReply: $("btn-msg-reply"),
  btnMsgForward: $("btn-msg-forward"),
  btnMsgSave: $("btn-msg-save"),
  forwardModal: $("forward-modal"),
  btnCloseForward: $("btn-close-forward"),
  forwardPreviewBox: $("forward-preview-box"),
  forwardSearchInput: $("forward-search-input"),
  forwardContactList: $("forward-contact-list"),
  btnMsgCopy: $("btn-msg-copy"),
  btnMsgPin: $("btn-msg-pin"),
  labelMsgPin: $("label-msg-pin"),
  btnMsgEdit: $("btn-msg-edit"),
  btnMsgUnsend: $("btn-msg-unsend"),
  btnMsgDeleteMe: $("btn-msg-delete-me"),
  reactionPickerModal: $("reaction-picker-modal"),
  reactionPickerTitle: $("reaction-picker-title"),
  reactionPickerHint: $("reaction-picker-hint"),
  reactionPickerGrid: $("reaction-picker-grid"),
  btnToggleCustomizeReact: $("btn-toggle-customize-react"),
  btnCloseReactionPicker: $("btn-close-reaction-picker"),
  reactionCustomizeFooter: $("reaction-customize-footer"),
  btnResetReactions: $("btn-reset-reactions"),
  btnSaveReactions: $("btn-save-reactions"),

  settingsModal: $("settings-modal"),
  btnCloseSettings: $("btn-close-settings"),
  settingsProfileSection: $("settings-profile-section"),
  settingsAvatar: $("settings-avatar"),
  settingsDisplayName: $("settings-display-name"),
  settingsHandleLabel: $("settings-handle-label"),
  btnCopyHandle: $("btn-copy-handle"),
  formEditName: $("form-edit-name"),
  inputEditName: $("input-edit-name"),
  btnSaveName: $("btn-save-name"),
  formEditUsername: $("form-edit-username"),
  inputEditUsername: $("input-edit-username"),
  btnSaveUsername: $("btn-save-username"),
  editUsernameHint: $("edit-username-hint"),
  btnSettingsTheme: $("btn-settings-theme"),
  statMode: $("stat-mode"),
  statCloud: $("stat-cloud"),
  statChats: $("stat-chats"),
  statMsgs: $("stat-msgs"),
  btnClearLocalDb: $("btn-clear-local-db"),
  btnSignOut: $("btn-sign-out"),
  deleteAccountBlock: $("delete-account-block"),
  btnTriggerDelete: $("btn-trigger-delete"),
  deleteConfirmBox: $("delete-confirm-box"),
  deleteHandlePreview: $("delete-handle-preview"),
  btnConfirmDelete: $("btn-confirm-delete"),
  btnCancelDelete: $("btn-cancel-delete"),
  toastStack: $("toast-stack")
};

/* =========================================================================
   5. UTILITIES & CUSTOM TICK SVGs
   ========================================================================= */
let toastTimer = null;
function showToast(message) {
  els.toastStack.innerHTML = "";
  if (toastTimer) clearTimeout(toastTimer);
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  els.toastStack.appendChild(el);
  toastTimer = setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 200ms ease";
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function gentleHaptic() {
  try {
    if (navigator.vibrate) navigator.vibrate(14);
  } catch (_) {}
}

function getSettingsPref(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch (_) {
    return fallback;
  }
}

function setSettingsPref(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (_) {}
}

function isNotifSoundEnabled() {
  return getSettingsPref("niribili_notif_sound", "1") !== "0";
}

function isMuteAllEnabled() {
  return getSettingsPref("niribili_mute_all", "0") === "1";
}

function playNotificationPing() {
  if (window.__niribiliVoiceRecordingActive) return;
  if (isMuteAllEnabled() || !isNotifSoundEnabled()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  } catch (_) {}
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast("Copied to clipboard"),
      () => fallbackCopy(text)
    );
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("Copied to clipboard");
  } catch (_) {
    showToast("Could not copy.");
  }
  ta.remove();
}

// Unique curved tick marks: sending (clock), sent (1 tick), delivered (2 ticks), seen (2 aqua glowing ticks)
function getTickMarkup(status) {
  if (status === "sending") {
    return `<span class="tick-icon tick-sending" title="Sending"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></span>`;
  }
  if (status === "failed") {
    return `<span class="tick-icon tick-failed" title="Failed"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>`;
  }
  if (status === "delivered") {
    return `<span class="tick-icon tick-delivered" title="Delivered"><svg width="17" height="13" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8.5L5.8 12.8L14.2 3.2"/><path d="M8.5 8.5L12.8 12.8L21.5 3.2"/></svg></span>`;
  }
  if (status === "seen") {
    return `<span class="tick-icon tick-seen" title="Seen"><svg width="17" height="13" viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 8.5L5.8 12.8L14.2 3.2"/><path d="M8.5 8.5L12.8 12.8L21.5 3.2"/></svg></span>`;
  }
  // Default: sent (1 sleek curved tick)
  return `<span class="tick-icon tick-sent" title="Sent"><svg width="14" height="13" viewBox="0 0 18 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8.5L6.5 12.8L15.5 3.2"/></svg></span>`;
}

function makeClientId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 9);
}

function normalizeHandle(raw) {
  return raw.trim().toLowerCase().replace(/^@+/, "");
}

function isValidHandle(handle) {
  return /^[a-z0-9_]{3,20}$/.test(handle);
}

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)",
  "linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)",
  "linear-gradient(135deg, #06b6d4 0%, #10b981 100%)",
  "linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)",
  "linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)",
  "linear-gradient(135deg, #14b8a6 0%, #2563eb 100%)"
];

function pickAvatarGradient(seed) {
  const str = String(seed || "niribili");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

function getInitials(name, handle) {
  const cleaned = (name || handle || "U").replace(/\([^)]*\)/g, "").trim();
  const words = cleaned.split(/\s+/).map((w) => w.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, "")).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (handle || "U").slice(0, 2).toUpperCase();
}

function setAvatar(el, userObj) {
  if (!el) return;
  const uid = (userObj && userObj.uid) ? String(userObj.uid) : "";
  const photo = (userObj && userObj.photoURL) ? String(userObj.photoURL) : "";
  const isGrp = Boolean(userObj && (userObj.isGroup || uid.startsWith("grp_")));
  const grpSig = (isGrp && !photo && Array.isArray(userObj.groupMembers))
    ? userObj.groupMembers.slice(0, 3).map((m) => `${m.uid || ""}:${m.photoURL || ""}:${m.displayName || ""}`).join(",")
    : "";
  const initialsSig = photo ? "" : getInitials(userObj?.displayName, userObj?.username);
  const avKey = `${uid}|${photo}|${isGrp ? 1 : 0}|${grpSig}|${initialsSig}`;
  if (el.dataset && el.dataset.nbAvKey === avKey && el.childNodes.length > 0) {
    return;
  }
  if (el.dataset) el.dataset.nbAvKey = avKey;

  el.innerHTML = "";
  el.classList.remove("saved-avatar", "ny2027-avatar", "grad-av", "grp-composite-av");
  el.style.background = "";
  if (userObj && userObj.uid === SAVED_CHAT_UID) {
    el.classList.add("saved-avatar");
    el.innerHTML = `<svg width="48%" height="48%" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
    return;
  }
  if (userObj && userObj.uid === "__ny2027_official__") {
    el.classList.add("ny2027-avatar");
    el.innerHTML = `<svg width="56%" height="56%" viewBox="0 0 24 24" fill="none"><path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" fill="#FEF08A"/><circle cx="19" cy="5" r="1.4" fill="#FFFBEB"/><circle cx="5" cy="19" r="1.2" fill="#FDE68A"/></svg>`;
    return;
  }
  if (isGrp && !photo) {
    const members = Array.isArray(userObj.groupMembers) ? userObj.groupMembers.slice(0, 3) : [];
    if (members.length >= 2) {
      el.classList.add("grp-composite-av");
      const grid = document.createElement("div");
      grid.className = "grp-comp-grid " + (members.length === 2 ? "c2" : "c3");
      members.forEach((m) => {
        const tile = document.createElement("span");
        tile.className = "grp-comp-tile";
        tile.style.background = pickAvatarGradient(m.uid || m.username || m.displayName);
        if (m.photoURL) {
          const im = document.createElement("img");
          im.src = m.photoURL;
          im.alt = "";
          im.referrerPolicy = "no-referrer";
          im.decoding = "async";
          im.loading = "lazy";
          im.onerror = () => { tile.textContent = getInitials(m.displayName, m.username); };
          tile.appendChild(im);
        } else {
          tile.textContent = getInitials(m.displayName, m.username);
        }
        grid.appendChild(tile);
      });
      el.appendChild(grid);
    } else {
      el.classList.add("grad-av");
      el.style.background = pickAvatarGradient(userObj.uid || userObj.displayName || "group");
      el.innerHTML = `<svg width="50%" height="50%" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;
    }
    return;
  }
  if (photo) {
    const img = document.createElement("img");
    img.referrerPolicy = "no-referrer";
    img.decoding = "async";
    img.loading = "lazy";
    img.src = photo;
    img.alt = userObj.displayName || userObj.username || "Avatar";
    img.onerror = () => {
      if (el.dataset) el.dataset.nbAvKey = "";
      el.innerHTML = "";
      el.classList.add("grad-av");
      el.style.background = pickAvatarGradient(userObj?.uid || userObj?.username || userObj?.displayName);
      el.textContent = getInitials(userObj?.displayName, userObj?.username);
    };
    el.appendChild(img);
  } else {
    el.classList.add("grad-av");
    el.style.background = pickAvatarGradient(userObj?.uid || userObj?.username || userObj?.displayName);
    el.textContent = getInitials(userObj?.displayName, userObj?.username);
  }
}

function formatCompactOfflineTime(ts) {
  if (!ts) return "";
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return `${Math.floor(diffDay / 7)}w`;
}

let activeTimeFormat = "12h";
try {
  const savedFmt = localStorage.getItem("niribili_time_format");
  if (savedFmt === "12h" || savedFmt === "24h") activeTimeFormat = savedFmt;
} catch {}

function formatTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: activeTimeFormat !== "24h"
  });
}

function updateTimeFormatUI() {
  const is24 = activeTimeFormat === "24h";
  const sub = $("settings-time-format-sub");
  const preview = $("settings-time-format-preview");
  const pills = $("settings-time-format-pills");
  if (sub) sub.textContent = is24 ? "24-hour clock" : "12-hour (AM / PM)";
  if (preview) preview.textContent = formatTime(Date.now());
  if (pills) {
    pills.querySelectorAll(".emoji-pack-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.timeFormat === activeTimeFormat);
    });
  }
}

function applyTimeFormat(fmt) {
  activeTimeFormat = fmt === "24h" ? "24h" : "12h";
  try {
    localStorage.setItem("niribili_time_format", activeTimeFormat);
  } catch {}
  updateTimeFormatUI();
  if (typeof renderChatList === "function") renderChatList();
  if (state.activeChatUid && typeof renderMessages === "function") {
    renderMessages();
  }
  if (state.activeChatUid && typeof updateActivePeerStatus === "function") {
    updateActivePeerStatus();
  }
  if (els.pinnedMessagesPage && !els.pinnedMessagesPage.classList.contains("hidden") && typeof renderPinnedMessagesPage === "function") {
    renderPinnedMessagesPage();
  }
}

function formatLastSeen(ts) {
  if (!ts) return "Offline";
  const d = new Date(ts);
  const today = new Date();
  const timeStr = formatTime(ts);
  if (d.toDateString() === today.toDateString()) {
    return `Last seen at ${timeStr}`;
  }
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return `Last seen yesterday at ${timeStr}`;
  }
  const sameYear = d.getFullYear() === today.getFullYear();
  const dateStr = d.toLocaleDateString([], sameYear
    ? { month: "short", day: "numeric" }
    : { month: "short", day: "numeric", year: "numeric" });
  return `Last seen ${dateStr} at ${timeStr}`;
}

function formatDateLabel(ts) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

function syncThemeSwitchUI(theme) {
  const isDark = theme === "dark";
  if (els.btnSettingsTheme) {
    els.btnSettingsTheme.classList.toggle("is-dark", isDark);
    els.btnSettingsTheme.setAttribute("aria-checked", isDark ? "true" : "false");
    els.btnSettingsTheme.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  }
  const sub = $("settings-theme-sub");
  if (sub) sub.textContent = isDark ? "AMOLED Dark" : "Clean Light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const metaTheme = $("meta-theme-color");
  if (metaTheme) metaTheme.setAttribute("content", theme === "light" ? "#f8fafc" : "#000000");
  syncThemeSwitchUI(theme);
  try {
    localStorage.setItem("relay_theme", theme);
  } catch (_) {}
}

async function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";

  document.documentElement.classList.add("theme-animating");
  applyTheme(next);
  setTimeout(() => document.documentElement.classList.remove("theme-animating"), 210);

  if (state.activeChatUid) {
    try {
      const contact = await db.contacts.get(state.activeChatUid);
      if (contact) applyChatBubbleTheme(contact.chatTheme);
    } catch {}
  }
}

function openAuthModal() { els.authModal.classList.remove("hidden"); }
function closeAuthModal() { els.authModal.classList.add("hidden"); }
function openUsernameModal() {
  const nameInp = $("setup-display-name-input");
  if (nameInp && state.user && state.user.displayName && !nameInp.value.trim()) {
    nameInp.value = state.user.displayName;
  }
  const badge = $("username-avail-badge");
  if (badge) { badge.className = "username-avail-badge hidden"; badge.innerHTML = ""; }
  els.usernameModal.classList.remove("hidden");
  if (nameInp) nameInp.focus();
  else els.usernameInput.focus();
}
function closeUsernameModal() { els.usernameModal.classList.add("hidden"); }

async function openChatActionsModal(uid) {
  const contact = await db.contacts.get(uid);
  if (!contact) return;
  state.menuTargetUid = uid;
  const isSaved = uid === SAVED_CHAT_UID;
  if (isSaved) {
    showToast("Saved Messages stays pinned at the top.");
    return;
  }
  const ACTION_ICONS = {
    pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>',
    unpin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"></path><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"></path><path d="M2 2l20 20"></path><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h11"></path></svg>',
    mute: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><line x1="2.5" y1="2.5" x2="21.5" y2="21.5"></line></svg>',
    unmute: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M21 5.5a9 9 0 0 1 0 6.5"></path><path d="M3 5.5a9 9 0 0 0 0 6.5"></path></svg>',
    archive: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="4" rx="1"></rect><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path><path d="M12 11v6"></path><polyline points="9.5 14.5 12 17 14.5 14.5"></polyline></svg>',
    unarchive: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="4" rx="1"></rect><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path><path d="M12 17v-6"></path><polyline points="9.5 13.5 12 11 14.5 13.5"></polyline></svg>',
    block: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"></circle><line x1="5.2" y1="5.2" x2="18.8" y2="18.8"></line></svg>',
    unblock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11.2 14.2 15.5 9.8"></polyline></svg>'
  };

  const iconPin = $("icon-action-pin");
  const iconMute = $("icon-action-mute");
  const iconArchive = $("icon-action-archive");
  const iconBlock = $("icon-action-block");
  if (iconPin) iconPin.innerHTML = contact.pinned ? ACTION_ICONS.unpin : ACTION_ICONS.pin;
  if (iconMute) iconMute.innerHTML = contact.muted ? ACTION_ICONS.unmute : ACTION_ICONS.mute;
  if (iconArchive) iconArchive.innerHTML = contact.archived ? ACTION_ICONS.unarchive : ACTION_ICONS.archive;
  if (iconBlock) iconBlock.innerHTML = contact.blocked ? ACTION_ICONS.unblock : ACTION_ICONS.block;

  els.labelActionPin.textContent = contact.pinned ? "Unpin conversation" : "Pin conversation";
  els.labelActionMute.textContent = contact.muted ? "Unmute notifications" : "Mute notifications";
  els.labelActionArchive.textContent = contact.archived ? "Unarchive chat" : "Archive chat";
  els.labelActionBlock.textContent = contact.blocked ? "Unblock user" : "Block user";

  const badgePin = $("badge-action-pin");
  const badgeMute = $("badge-action-mute");
  const badgeArchive = $("badge-action-archive");
  const badgeBlock = $("badge-action-block");
  if (badgePin) badgePin.classList.toggle("hidden", !contact.pinned);
  if (badgeMute) badgeMute.classList.toggle("hidden", !contact.muted);
  if (badgeArchive) badgeArchive.classList.toggle("hidden", !contact.archived);
  if (badgeBlock) badgeBlock.classList.toggle("hidden", !contact.blocked);

  els.btnActionBlock.classList.toggle("danger", !contact.blocked);
  els.btnActionBlock.classList.toggle("positive", Boolean(contact.blocked));
  els.btnActionPin.classList.remove("hidden");
  els.btnActionArchive.classList.remove("hidden");
  els.btnActionBlock.classList.remove("hidden");
  els.btnActionDeleteChat.classList.remove("hidden");
  els.deleteChatConfirm.classList.add("hidden");
  els.blockChatConfirm.classList.add("hidden");
  els.chatActionsModal.classList.remove("hidden");
}

function closeChatActionsModal() {
  els.chatActionsModal.classList.add("hidden");
  els.deleteChatConfirm.classList.add("hidden");
  els.blockChatConfirm.classList.add("hidden");
  state.menuTargetUid = null;
}

let profileMediaTab = "links";

const SMART_URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>()]+|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|io|app|dev|ai|bd|edu|gov|co|me|xyz|tv|gg|vercel\.app|github\.io|firebaseapp\.com)(?:\/[^\s<>()]*)?/gi;

function normalizeUrlHref(raw) {
  const cleaned = raw.replace(/[.,!?;:)\]]+$/, "");
  return /^https?:\/\//i.test(cleaned) ? cleaned : "https://" + cleaned;
}

function extractLinksFromMessages(msgs) {
  const items = [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (!m.text || m.unsent) continue;
    SMART_URL_REGEX.lastIndex = 0;
    const matches = m.text.match(SMART_URL_REGEX);
    if (matches) {
      for (const raw of matches) {
        const cleanRaw = raw.replace(/[.,!?;:)\]]+$/, "");
        const href = normalizeUrlHref(cleanRaw);
        let host = cleanRaw;
        try {
          host = new URL(href).hostname.replace(/^www\./, "");
        } catch (_) {}
        items.push({ raw: cleanRaw, url: href, host, timestamp: m.timestamp, clientMsgId: m.clientMsgId });
      }
    }
  }
  return items;
}

function openInChatSearch() {
  closePeerProfilePage();
  closeFloatingReactionBar();
  els.chatSearchBar.classList.remove("hidden");
  els.inputChatSearch.focus();
  els.inputChatSearch.select();
  runInChatSearch();
}

let _inChatSearchTimer = null;
function scheduleInChatSearch() {
  if (_inChatSearchTimer) clearTimeout(_inChatSearchTimer);
  const raw = (els.inputChatSearch.value || "").trim();
  if (!raw) {
    runInChatSearch();
    return;
  }
  _inChatSearchTimer = setTimeout(() => {
    _inChatSearchTimer = null;
    runInChatSearch();
  }, 240);
}

function closeInChatSearch() {
  if (_inChatSearchTimer) { clearTimeout(_inChatSearchTimer); _inChatSearchTimer = null; }
  els.chatSearchBar.classList.add("hidden");
  els.inputChatSearch.value = "";
  els.chatSearchCount.textContent = "";
  const hadQuery = Boolean(state.chatSearchQuery);
  state.chatSearchQuery = "";
  state.chatSearchMatches = [];
  state.chatSearchIndex = -1;
  if (state.chatRenderLimit > 60) state.chatRenderLimit = 60;
  if (hadQuery) renderMessages({ forceScroll: false });
}

function runInChatSearch() {
  const q = (els.inputChatSearch.value || "").trim();
  const prevQuery = state.chatSearchQuery;
  state.chatSearchQuery = q;
  if (!q) {
    state.chatSearchMatches = [];
    state.chatSearchIndex = -1;
    els.chatSearchCount.textContent = "";
    if (prevQuery) {
      if (state.chatRenderLimit > 60) state.chatRenderLimit = 60;
      renderMessages({ forceScroll: false });
    }
    return;
  }

  const lower = q.toLowerCase();
  const matches = [];
  const allMsgs = state.messages || [];
  for (let i = 0; i < allMsgs.length; i++) {
    const m = allMsgs[i];
    if (!m || m.unsent) continue;
    const hay = m.text || m.imageCaption || "";
    if (hay && hay.toLowerCase().includes(lower)) {
      matches.push(m.clientMsgId);
    }
  }
  state.chatSearchMatches = matches;

  if (matches.length === 0) {
    state.chatSearchIndex = -1;
    els.chatSearchCount.textContent = "0 found";
    return;
  }

  state.chatSearchIndex = matches.length - 1;
  els.chatSearchCount.textContent = `${state.chatSearchIndex + 1}/${matches.length}`;
  // Jump directly to match without nuking & re-rendering the entire chat on every keystroke
  jumpToMessageBubble(matches[state.chatSearchIndex]);
}

function stepInChatSearch(delta) {
  if (state.chatSearchMatches.length === 0) return;
  const len = state.chatSearchMatches.length;
  state.chatSearchIndex = (state.chatSearchIndex + delta + len) % len;
  els.chatSearchCount.textContent = `${state.chatSearchIndex + 1}/${len}`;
  jumpToMessageBubble(state.chatSearchMatches[state.chatSearchIndex]);
}

function formatDeletedDateTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  return `${dateStr} · ${formatTime(ts)}`;
}

async function refreshPeerProfilePage() {
  if (!state.activeChatUid || els.peerProfilePage.classList.contains("hidden")) return;
  const contact = await db.contacts.get(state.activeChatUid);
  if (!contact) {
    closePeerProfilePage();
    return;
  }

  const isDel = Boolean(contact.deletedAccount);
  els.peerProfilePage.classList.toggle("is-deleted-profile", isDel);
  setAvatar(els.profilePeerAvatar, contact);
  const profDelBadge = $("profile-peer-deleted-badge");
  if (profDelBadge) profDelBadge.classList.toggle("hidden", !isDel);

  // Always keep real Main Name prominent in profile hero; show Nickname cleanly below without boxy pill
  if (typeof window.applyUserBadgesToElement === "function") {
    window.applyUserBadgesToElement(els.profilePeerName, contact.displayName || ("@" + contact.username), contact.uid, {
      showRole: false,
      largeTick: true,
      avatarEl: els.profilePeerAvatar,
      roleRowEl: document.getElementById("profile-peer-badge-row")
    });
  } else {
    els.profilePeerName.textContent = contact.displayName || ("@" + contact.username);
  }
  const nick = (contact.nickname || "").trim();
  if (nick && !isDel) {
    els.profileNicknameLineText.textContent = nick;
    els.profileNicknameLine.classList.remove("hidden");
  } else {
    els.profileNicknameLine.classList.add("hidden");
  }
  els.profilePeerSub.textContent = "@" + contact.username;
  if (els.btnProfCopyHandle) els.btnProfCopyHandle.classList.toggle("hidden", isDel);

  const pres = isActiveStatusEnabled() ? state.presenceMap.get(contact.uid) : null;
  const isOnline = !isDel && (typeof isPeerEffectivelyOnline === "function" ? isPeerEffectivelyOnline(contact.uid) : Boolean(pres && pres.online));
  els.profilePeerOnlineDot.classList.toggle("hidden", !isOnline);
  if (isDel) {
    els.profilePeerStatus.className = "profile-hero-status status-deleted";
    els.profilePeerStatusText.textContent = "Deleted Account";
  } else if (isOnline) {
    els.profilePeerStatus.className = "profile-hero-status online";
    els.profilePeerStatusText.textContent = "Active now";
  } else {
    els.profilePeerStatus.className = "profile-hero-status hidden";
    els.profilePeerStatusText.textContent = "";
  }

  const profDelTime = $("profile-deleted-time");
  if (profDelTime) {
    if (isDel) {
      const delFmt = formatDeletedDateTime(contact.deletedAt);
      profDelTime.textContent = delFmt ? `Deleted on ${delFmt}` : "Account permanently deleted";
      profDelTime.classList.remove("hidden");
    } else {
      profDelTime.classList.add("hidden");
    }
  }

  // For deleted accounts, disable messaging, muting, nickname editing & theme changing (keep messages, links, media, pinned & saved accessible)
  if (els.btnProfMessage) els.btnProfMessage.classList.toggle("hidden", isDel);
  if (els.btnProfMute) els.btnProfMute.classList.toggle("hidden", isDel);
  const btnNickToggle = $("btn-prof-nickname-toggle");
  if (btnNickToggle) btnNickToggle.classList.toggle("hidden", isDel);
  if (isDel && els.panelProfNickname) els.panelProfNickname.classList.add("hidden");
  const btnThemeToggle = $("btn-prof-theme-toggle");
  if (btnThemeToggle) btnThemeToggle.classList.toggle("hidden", isDel);
  const panelTheme = $("panel-prof-theme");
  if (isDel && panelTheme) panelTheme.classList.add("hidden");
  const btnNotifEncrypt = $("btn-prof-notif-encrypt");
  const notifEncryptMeta = $("profile-notif-encrypt-meta");
  const isSavedSelf = contact.uid === SAVED_CHAT_UID;
  if (btnNotifEncrypt) btnNotifEncrypt.classList.toggle("hidden", isDel || isSavedSelf);
  if (notifEncryptMeta) {
    const isEncNotif = Boolean(contact.notifEncrypt);
    notifEncryptMeta.textContent = isEncNotif ? "On 🔒" : "Off";
    notifEncryptMeta.style.color = isEncNotif ? "var(--accent)" : "";
    notifEncryptMeta.style.fontWeight = isEncNotif ? "700" : "";
  }

  // Quick action button active states + dynamic Mute / Unmute SVG icon
  const isMuted = Boolean(contact.muted);
  els.btnProfMute.classList.toggle("active", isMuted);
  els.labelProfMute.textContent = isMuted ? "Unmute" : "Mute";
  els.iconProfMute.innerHTML = isMuted
    ? `<path d="M13.73 21a2 2 0 0 1-3.46 0"></path><path d="M18.63 13A17.89 17.89 0 0 1 18 8"></path><path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14"></path><path d="M18 8a6 6 0 0 0-9.33-5"></path><line x1="2" y1="2" x2="22" y2="22"></line>`
    : `<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>`;

  els.btnProfPin.classList.toggle("active", Boolean(contact.pinned));
  els.labelProfPin.textContent = contact.pinned ? "Unpin" : "Pin";

  // Dual Shared Nicknames (Peer + You)
  const myNick = (contact.myNickname || "").trim();
  els.profileNicknameMeta.textContent = nick
    ? nick
    : (myNick ? `You: ${myNick}` : "Set nicknames");
  els.inputProfNickname.value = nick;
  const nickPeerAv = $("nick-peer-avatar");
  const nickPeerReal = $("nick-peer-realname");
  const nickPeerDisp = $("nick-peer-display");
  if (nickPeerAv) setAvatar(nickPeerAv, contact);
  if (nickPeerReal) nickPeerReal.textContent = contact.displayName || ("@" + contact.username);
  if (nickPeerDisp) {
    nickPeerDisp.textContent = nick || "Set nickname";
    nickPeerDisp.classList.toggle("is-empty", !nick);
  }

  const nickSelfAv = $("nick-self-avatar");
  const nickSelfReal = $("nick-self-realname");
  const nickSelfDisp = $("nick-self-display");
  const inputMyNick = $("input-my-nickname");
  if (nickSelfAv && state.user) setAvatar(nickSelfAv, state.user);
  if (nickSelfReal && state.user) nickSelfReal.textContent = state.user.displayName || ("@" + state.user.username) || "You";
  if (nickSelfDisp) {
    nickSelfDisp.textContent = myNick || "Set your nickname";
    nickSelfDisp.classList.toggle("is-empty", !myNick);
  }
  if (inputMyNick) inputMyNick.value = myNick;

  // Chat theme with live applied details, wallpaper mini-canvas & glossy SVG icons
  const themeObj = applyChatBubbleTheme(contact.chatTheme);
  els.profileThemeDot.style.background = "transparent";
  if (themeObj && themeObj.iconSvg) {
    els.profileThemeDot.innerHTML = themeObj.iconSvg;
    els.profileThemeDot.style.display = "inline-flex";
  } else {
    els.profileThemeDot.innerHTML = "";
    els.profileThemeDot.style.display = "none";
  }
  els.profileThemeLabel.textContent = (themeObj && themeObj.label) || "Custom Theme";
  els.profThemeAppliedName.textContent = (themeObj && themeObj.label) || "Custom Theme";
  if (themeObj && themeObj.gradient) {
    els.profThemePreviewBubble.style.background = themeObj.gradient;
  }

  els.profThemeSwatches.innerHTML = "";
  for (const t of CHAT_THEMES) {
    const card = document.createElement("button");
    card.type = "button";
    const isSpecial = !!t.specialKicker;
    card.className = "theme-card-btn" + (isSpecial ? " is-ny-special" : "") + (t.key === themeObj.key ? " selected" : "");
    const miniPat = makeChatPatternUri(t.patternSvg, t.patternDarkColor, "0.24");
    card.innerHTML = `
      <div class="theme-mini-canvas" style="background-image:${miniPat}, ${t.miniBg};background-size:74px 74px, 100% 100%;background-repeat:repeat, no-repeat;">
        <span class="theme-mini-emblem">${t.iconSvg}</span>
        <span class="theme-mini-in"></span>
        <span class="theme-mini-out" style="background:${t.gradient};"></span>
        ${t.key === themeObj.key ? `<span class="theme-check-badge"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span>` : ""}
      </div>
      ${isSpecial
        ? `<div class="theme-card-meta is-special">
            <span class="theme-special-kicker">✨ ${t.specialKicker}</span>
            <span class="theme-card-title">${t.short}</span>
          </div>`
        : `<div class="theme-card-meta">
            <span class="theme-card-title">${t.short}</span>
            <span class="theme-card-tag">${t.tag}</span>
          </div>`}`;
    card.addEventListener("click", async () => {
      const prevThemeKey = contact.chatTheme || CHAT_THEMES[0].key;
      if (prevThemeKey === t.key) {
        showToast(`Theme already set to ${t.label}`);
        return;
      }
      await db.contacts.update(contact.uid, { chatTheme: t.key });
      applyChatBubbleTheme(t.key);
      await addChatSystemNotice(contact.uid, `You changed the theme to ${t.label}`);
      await refreshContacts();
      await refreshPeerProfilePage();
      if (contact.uid !== SAVED_CHAT_UID && isContactAccepted(contact)) {
        await pushControlEnvelope(contact.uid, {
          type: "chat_theme",
          chatTheme: t.key,
          themeLabel: t.label
        });
      }
      if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
      showToast(`Theme applied: ${t.label}`);
    });
    els.profThemeSwatches.appendChild(card);
  }

  // Counts
  const validMsgs = state.messages.filter((m) => !m.unsent && !m.isSystem && m.senderUid !== "__system__");
  els.profileMsgCountMeta.textContent = `${validMsgs.length} ${validMsgs.length === 1 ? "msg" : "msgs"}`;

  const sharedPhotos = validMsgs.filter((m) => m && (m.imageUrl || m.type === "image") && m.imageUrl).reverse();
  const links = extractLinksFromMessages(validMsgs);
  const mediaParts = [];
  if (sharedPhotos.length > 0) mediaParts.push(`${sharedPhotos.length} ${sharedPhotos.length === 1 ? "photo" : "photos"}`);
  if (links.length > 0) mediaParts.push(`${links.length} ${links.length === 1 ? "link" : "links"}`);
  els.profileMediaMeta.textContent = mediaParts.length > 0 ? mediaParts.join(" · ") : "0 items";
  if (els.tabProfMedia) els.tabProfMedia.textContent = sharedPhotos.length > 0 ? `Photos (${sharedPhotos.length})` : "Photos";
  if (els.tabProfLinks) els.tabProfLinks.textContent = links.length > 0 ? `Links (${links.length})` : "Links";
  if (sharedPhotos.length > 0 && links.length === 0) profileMediaTab = "media";

  // Pinned Messages list inside Chat Info
  const pinnedMsgs = validMsgs.filter((m) => m.pinned).reverse();
  els.profilePinnedMeta.textContent = `${pinnedMsgs.length} pinned`;
  els.profPinnedList.innerHTML = "";
  if (pinnedMsgs.length === 0) {
    els.profPinnedList.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:8px 2px;text-align:center;">No pinned messages yet. Long-press any message to pin it.</div>`;
  } else {
    for (const pm of pinnedMsgs) {
      const item = document.createElement("div");
      item.className = "link-card-row";
      const body = document.createElement("button");
      body.type = "button";
      body.className = "link-card-body";
      body.style.textAlign = "left";
      body.innerHTML = `<div class="link-card-host" style="font-weight:500;"></div><div class="link-card-meta"></div>`;
      body.querySelector(".link-card-host").textContent = pm.text;
      body.querySelector(".link-card-meta").textContent = `${formatDateLabel(pm.timestamp)} · ${formatTime(pm.timestamp)}`;
      body.addEventListener("click", () => {
        closePeerProfilePage();
        jumpToMessageBubble(pm.clientMsgId);
      });
      const unpinBtn = document.createElement("button");
      unpinBtn.type = "button";
      unpinBtn.className = "icon-btn";
      unpinBtn.title = "Unpin";
      unpinBtn.style.cssText = "width:28px;height:28px;flex-shrink:0;";
      unpinBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
      unpinBtn.addEventListener("click", async () => {
        await togglePinMessage(pm);
        await refreshPeerProfilePage();
      });
      item.append(body, unpinBtn);
      els.profPinnedList.appendChild(item);
    }
  }

  // Saved Messages from this peer inside Chat Info
  const minKeyS = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
  const maxKeyS = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
  const allSaved = await db.messages
    .where("[chatUid+timestamp]")
    .between([SAVED_CHAT_UID, minKeyS], [SAVED_CHAT_UID, maxKeyS])
    .toArray();
  const peerSaved = allSaved
    .filter((sm) => !sm.unsent && sm.savedFromUid === contact.uid)
    .reverse();
  els.profileSavedMeta.textContent = `${peerSaved.length} saved`;
  els.profSavedList.innerHTML = "";
  if (peerSaved.length === 0) {
    els.profSavedList.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:8px 2px;text-align:center;">No saved messages from this chat yet. Long-press any message and tap Save.</div>`;
  } else {
    for (const sm of peerSaved) {
      const item = document.createElement("div");
      item.className = "link-card-row";
      const body = document.createElement("button");
      body.type = "button";
      body.className = "link-card-body";
      body.style.textAlign = "left";
      body.innerHTML = `<div class="link-card-host" style="font-weight:500;"></div><div class="link-card-meta"></div>`;
      body.querySelector(".link-card-host").textContent = sm.text;
      body.querySelector(".link-card-meta").textContent = `Saved ${formatDateLabel(sm.timestamp)} · ${formatTime(sm.timestamp)}`;
      body.addEventListener("click", () => {
        closePeerProfilePage();
        if (sm.origClientMsgId) jumpToMessageBubble(sm.origClientMsgId);
      });
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-btn";
      delBtn.title = "Remove from Saved";
      delBtn.style.cssText = "width:28px;height:28px;flex-shrink:0;";
      delBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
      delBtn.addEventListener("click", async () => {
        await db.messages.where("clientMsgId").equals(sm.clientMsgId).delete();
        await syncContactLastMessage(SAVED_CHAT_UID);
        await refreshContacts();
        await refreshPeerProfilePage();
        showToast("Removed from Saved Messages.");
      });
      item.append(body, delBtn);
      els.profSavedList.appendChild(item);
    }
  }

  // Archive & Block labels
  els.labelProfArchive.textContent = contact.archived ? "Unarchive Chat" : "Archive Chat";
  els.labelProfBlock.textContent = contact.blocked ? "Unblock User" : "Block User";

  renderProfileMediaContent(links);
}

function renderProfileMediaContent(links) {
  els.tabProfLinks.classList.toggle("active", profileMediaTab === "links");
  els.tabProfMedia.classList.toggle("active", profileMediaTab === "media");
  els.profMediaContent.innerHTML = "";

  if (profileMediaTab === "media") {
    const photos = (state.messages || [])
      .filter((m) => m && !m.unsent && !m.isSystem && m.imageUrl)
      .slice()
      .reverse();
    if (photos.length === 0) {
      els.profMediaContent.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:12px 4px;text-align:center;">No photos shared in this chat yet.</div>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "prof-photo-grid";
    for (const pm of photos) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "prof-photo-tile";
      tile.title = pm.imageCaption || `${formatDateLabel(pm.timestamp)} · ${formatTime(pm.timestamp)}`;
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      tile.appendChild(img);
      const showFallback = () => {
        img.style.display = "none";
        if (!tile.querySelector(".prof-photo-tile-fallback")) {
          const fb = document.createElement("span");
          fb.className = "prof-photo-tile-fallback";
          fb.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`;
          tile.appendChild(fb);
        }
      };
      if (typeof window.loadPhotoIntoTile === "function") {
        window.loadPhotoIntoTile(pm, img, showFallback);
      } else {
        img.onerror = showFallback;
        img.src = pm.imageUrl;
      }
      tile.addEventListener("click", () => {
        const bestSrc = (img.complete && img.naturalWidth > 0 && img.src) ? img.src : pm.imageUrl;
        if (typeof window.openPhotoLightbox === "function") {
          window.openPhotoLightbox(bestSrc, pm.imageCaption || "", "niribili-photo.jpg", pm.clientMsgId || "");
        } else if (bestSrc) {
          window.open(bestSrc, "_blank", "noopener,noreferrer");
        }
      });
      grid.appendChild(tile);
    }
    els.profMediaContent.appendChild(grid);
    return;
  }

  if (!links || links.length === 0) {
    els.profMediaContent.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);padding:12px 4px;text-align:center;">No links detected yet. Any URL shared in chat appears here automatically.</div>`;
    return;
  }

  for (const entry of links) {
    const row = document.createElement("div");
    row.className = "link-card-row";

    const icon = document.createElement("div");
    icon.className = "link-card-icon";
    icon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;

    const body = document.createElement("a");
    body.href = entry.url;
    body.target = "_blank";
    body.rel = "noopener noreferrer";
    body.className = "link-card-body";
    body.innerHTML = `<div class="link-card-host"></div><div class="link-card-url"></div><div class="link-card-meta"></div>`;
    body.querySelector(".link-card-host").textContent = entry.host;
    body.querySelector(".link-card-url").textContent = entry.raw;
    body.querySelector(".link-card-meta").textContent = `${formatDateLabel(entry.timestamp)} · ${formatTime(entry.timestamp)}`;

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "icon-btn";
    jumpBtn.title = "View in chat";
    jumpBtn.setAttribute("aria-label", "View in chat");
    jumpBtn.style.cssText = "width:30px;height:30px;flex-shrink:0;";
    jumpBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>`;
    jumpBtn.addEventListener("click", () => {
      closePeerProfilePage();
      jumpToMessageBubble(entry.clientMsgId);
    });

    row.append(icon, body, jumpBtn);
    els.profMediaContent.appendChild(row);
  }
}

let activeScrollAnimId = 0;

function smoothScrollContainerTo(container, getTargetTop, durationMs = 340, onDone = null) {
  if (!container) return;
  if (activeScrollAnimId) {
    cancelAnimationFrame(activeScrollAnimId);
    activeScrollAnimId = 0;
  }
  const startTop = container.scrollTop;
  const startTime = performance.now();

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - progress, 3);
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const target = Math.max(0, Math.min(maxScroll, getTargetTop()));
    container.scrollTop = startTop + (target - startTop) * eased;

    if (progress < 1) {
      activeScrollAnimId = requestAnimationFrame(step);
    } else {
      activeScrollAnimId = 0;
      const finalMax = Math.max(0, container.scrollHeight - container.clientHeight);
      container.scrollTop = Math.max(0, Math.min(finalMax, getTargetTop()));
      if (onDone) onDone();
    }
  }

  activeScrollAnimId = requestAnimationFrame(step);
}

function jumpToMessageBubble(clientMsgId) {
  if (!clientMsgId || !els.messagesContainer) return;
  let bubble = els.messagesContainer.querySelector(`[data-msg-id="${CSS.escape(clientMsgId)}"]`);
  if (!bubble && state.messages && state.messages.length > (state.chatRenderLimit || 60)) {
    const targetIdx = state.messages.findIndex((m) => m && m.clientMsgId === clientMsgId);
    if (targetIdx >= 0) {
      const neededFromEnd = (state.messages.length - targetIdx) + 25;
      state.chatRenderLimit = Math.min(state.messages.length, Math.max(state.chatRenderLimit || 60, neededFromEnd));
    } else {
      state.chatRenderLimit = state.messages.length;
    }
    renderMessages({ forceScroll: false });
    bubble = els.messagesContainer.querySelector(`[data-msg-id="${CSS.escape(clientMsgId)}"]`);
  }
  if (!bubble) return;

  const calcTarget = () => {
    const cRect = els.messagesContainer.getBoundingClientRect();
    const bRect = bubble.getBoundingClientRect();
    const headerOffset = els.activeChat && els.activeChat.classList.contains("has-pinned-bar") ? 72 : 36;
    const desiredCenter = cRect.top + headerOffset + (cRect.height - headerOffset) / 2;
    const delta = (bRect.top + bRect.height / 2) - desiredCenter;
    return els.messagesContainer.scrollTop + delta;
  };

  requestAnimationFrame(() => {
    smoothScrollContainerTo(els.messagesContainer, calcTarget, 340, () => {
      bubble.classList.remove("msg-jump-highlight");
      void bubble.offsetWidth;
      bubble.classList.add("msg-jump-highlight");
      if (typeof updateScrollBottomBtn === "function") updateScrollBottomBtn();
    });
  });
}

async function openPeerProfilePage() {
  if (!state.activeChatUid || state.activeChatUid === "__ny2027_official__") return;
  closeFloatingReactionBar();
  if (String(state.activeChatUid).startsWith("grp_") && window.NiribiliGroups) {
    await window.NiribiliGroups.openGroupInfo(state.activeChatUid);
    return;
  }
  els.panelProfNickname.classList.add("hidden");
  els.panelProfTheme.classList.add("hidden");
  els.panelProfMedia.classList.add("hidden");
  els.panelProfPinned.classList.add("hidden");
  els.panelProfSaved.classList.add("hidden");
  els.confirmProfClear.classList.add("hidden");
  els.confirmProfDelete.classList.add("hidden");
  els.confirmProfBlock.classList.add("hidden");
  els.panelProfReport.classList.add("hidden");

  els.peerProfilePage.classList.remove("hidden");
  await refreshPeerProfilePage();
}

function closePeerProfilePage() {
  els.peerProfilePage.classList.add("hidden");
}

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

  // Show floating SVG reaction bar above message (for non-unsent messages)
  if (!isUnsent && anchorEl) {
    const myCurrentKey = msg.reactions && state.user ? normalizeReactionKey(msg.reactions[state.user.uid]) : "";
    const quickList = getActiveQuickReactions();
    els.floatingReactBar.innerHTML = "";

    quickList.forEach((item, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "floating-react-btn" + (myCurrentKey === item.key ? " selected" : "");
      b.title = item.label;
      b.setAttribute("aria-label", item.label);
      b.style.animationDelay = `${idx * 24}ms`;
      b.innerHTML = item.svg;
      b.addEventListener("click", async (e) => {
        e.stopPropagation();
        closeFloatingReactionBar();
        await toggleReaction(msg, item.key);
      });
      els.floatingReactBar.appendChild(b);
    });

    // Compact "+" button to pick more SVG icons or customize quick bar
    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "floating-react-plus";
    plusBtn.title = "More reactions & customize";
    plusBtn.setAttribute("aria-label", "More reactions");
    plusBtn.style.animationDelay = `${quickList.length * 24}ms`;
    plusBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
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

    let top = rect.top - barH - 8;
    if (top < 66) {
      top = rect.bottom + 8;
    }

    els.floatingReactBar.style.left = `${Math.round(left)}px`;
    els.floatingReactBar.style.top = `${Math.round(top)}px`;
  }

  // Show slim bottom icon tab bar on long-press (Reply, Forward, Save[peer only], Copy, Pin, Edit, Unsend, Delete)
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

function openReactionPickerModal(msg) {
  state.activeActionMsg = msg;
  state.customizingReactions = false;
  renderReactionPickerGrid();
  els.reactionPickerModal.classList.remove("hidden");
}

function closeReactionPickerModal() {
  els.reactionPickerModal.classList.add("hidden");
  state.customizingReactions = false;
  state.activeActionMsg = null;
}

function renderReactionPickerGrid() {
  const customizing = state.customizingReactions;
  const msg = state.activeActionMsg;
  const myCurrentKey = msg && msg.reactions && state.user
    ? normalizeReactionKey(msg.reactions[state.user.uid])
    : "";

  els.reactionPickerTitle.textContent = customizing
    ? `Customize Bar (${state.quickReactions.length}/6)`
    : "More Reactions";
  els.reactionPickerHint.textContent = customizing
    ? "Select 6 SVG icons for your quick reaction bar."
    : "Tap any SVG icon to react to this message.";
  els.btnToggleCustomizeReact.textContent = customizing ? "Back" : "Customize";
  els.reactionCustomizeFooter.classList.toggle("hidden", !customizing);

  els.reactionPickerGrid.innerHTML = "";
  for (const item of REACTION_ICONS) {
    const slotIndex = state.quickReactions.indexOf(item.key);
    const isSelected = customizing ? slotIndex !== -1 : myCurrentKey === item.key;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "reaction-grid-item" + (isSelected ? " active-slot" : "");
    btn.innerHTML = `${item.svg}<span>${item.label}</span>` +
      (customizing && slotIndex !== -1 ? `<span class="reaction-slot-badge">${slotIndex + 1}</span>` : "");

    btn.addEventListener("click", async () => {
      if (customizing) {
        const idx = state.quickReactions.indexOf(item.key);
        if (idx !== -1) {
          if (state.quickReactions.length <= 1) {
            showToast("Keep at least 1 reaction.");
            return;
          }
          state.quickReactions.splice(idx, 1);
        } else {
          if (state.quickReactions.length >= 6) {
            state.quickReactions.shift();
          }
          state.quickReactions.push(item.key);
        }
        await db.meta.put({ key: "quickReactions", value: [...state.quickReactions] });
        renderReactionPickerGrid();
      } else {
        const targetMsg = state.activeActionMsg;
        closeReactionPickerModal();
        if (targetMsg) await toggleReaction(targetMsg, item.key);
      }
    });

    els.reactionPickerGrid.appendChild(btn);
  }
}

function startEditingMessage(msg) {
  state.editingMsg = msg;
  els.editBannerPreview.textContent = msg.text;
  els.editBanner.classList.remove("hidden");
  els.composerInput.value = msg.text;
  els.composerInput.style.height = "auto";
  els.composerInput.style.height = Math.min(els.composerInput.scrollHeight, 130) + "px";
  els.composerInput.focus();
  els.sendBtnIcon.innerHTML = `<path d="M5 13L9.5 17.5L19.5 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function cancelEditingMessage() {
  const wasEditing = Boolean(state.editingMsg);
  state.editingMsg = null;
  els.editBanner.classList.add("hidden");
  if (wasEditing) {
    els.composerInput.value = "";
    els.composerInput.style.height = "auto";
  }
  els.sendBtnIcon.innerHTML = `<path d="M3.4 20.4L20.85 12.92C21.66 12.57 21.66 11.43 20.85 11.08L3.4 3.6C2.74 3.31 2.01 3.8 2.01 4.51L2 9.12C2 9.62 2.37 10.05 2.87 10.11L15.5 12L2.87 13.88C2.37 13.95 2 14.38 2 14.88L2.01 19.49C2.01 20.2 2.74 20.69 3.4 20.4Z" fill="currentColor"/>`;
}

function startReplyingToMessage(msg) {
  if (!msg || msg.unsent) return;
  if (state.editingMsg) cancelEditingMessage();
  const isMine = Boolean(state.user && msg.senderUid === state.user.uid);
  const isGrpChat = String(state.activeChatUid || "").startsWith("grp_") && Boolean(window.NiribiliGroups);
  let resolvedPeerName = (els.peerName.dataset.rawName || els.peerName.textContent || "Peer").trim();
  if (isGrpChat && typeof window.NiribiliGroups.resolveSenderInfo === "function") {
    const sInfo = window.NiribiliGroups.resolveSenderInfo(state.activeChatUid, msg);
    if (sInfo && sInfo.name) resolvedPeerName = sInfo.name;
  }
  const senderLabel = isMine ? "yourself" : resolvedPeerName;
  const isStickerMsg = msg.type === "sticker" || msg.mediaType === "sticker";
  const cleanReplyPreview = isStickerMsg
    ? "Sticker"
    : formatSharedContactPreview(msg.text || "");
  state.replyingToMsg = {
    clientMsgId: msg.clientMsgId,
    senderUid: msg.senderUid || "",
    senderName: isMine ? "You" : resolvedPeerName,
    text: cleanReplyPreview.slice(0, 120),
    ...(isStickerMsg ? { mediaType: "sticker", stickerId: msg.stickerId || "" } : {})
  };

  // Clean up any previous sticker thumbnail in the reply banner
  const prevThumb = els.replyBanner.querySelector(".nb-reply-banner-sticker-thumb");
  if (prevThumb) prevThumb.remove();
  els.replyBanner.classList.toggle("is-sticker-reply", isStickerMsg);

  els.replyBannerTitle.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg><span></span>`;
  els.replyBannerTitle.querySelector("span").textContent = `Replying to ${senderLabel}`;

  if (isStickerMsg) {
    if (msg.stickerData) {
      const thumbWrap = document.createElement("div");
      thumbWrap.className = "nb-reply-banner-sticker-thumb";
      const thumbImg = document.createElement("img");
      thumbImg.src = msg.stickerData;
      thumbImg.alt = "Sticker";
      thumbWrap.appendChild(thumbImg);
      els.replyBanner.insertBefore(thumbWrap, els.replyBanner.firstChild);
    }
    els.replyBannerPreview.innerHTML = `<span class="nb-reply-sticker-label"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H8.2A5.2 5.2 0 0 0 3 8.2v7.6A5.2 5.2 0 0 0 8.2 21h5.3a2 2 0 0 0 1.41-.59l5.5-5.5A2 2 0 0 0 21 13.5V8.2A5.2 5.2 0 0 0 15.8 3h-.3Z"></path><path d="M14 20.8V16a2 2 0 0 1 2-2h4.8"></path></svg><span>Sticker</span></span>`;
  } else if (typeof window.renderSmartPreviewText === "function") {
    window.renderSmartPreviewText(els.replyBannerPreview, cleanReplyPreview);
  } else {
    els.replyBannerPreview.textContent = cleanReplyPreview;
  }
  els.replyBanner.classList.remove("hidden");
  els.composerInput.focus({ preventScroll: true });
  try {
    const len = els.composerInput.value.length;
    els.composerInput.setSelectionRange(len, len);
  } catch {}
}

function cancelReplyingToMessage() {
  state.replyingToMsg = null;
  els.replyBanner.classList.remove("is-sticker-reply");
  const prevThumb = els.replyBanner.querySelector(".nb-reply-banner-sticker-thumb");
  if (prevThumb) prevThumb.remove();
  els.replyBanner.classList.add("hidden");
}

async function ensureSavedMessagesContact() {
  let savedContact = await db.contacts.get(SAVED_CHAT_UID);
  if (!savedContact) {
    savedContact = {
      uid: SAVED_CHAT_UID,
      username: "saved_messages",
      displayName: "Saved Messages",
      photoURL: "",
      lastMessage: "Your private saved messages & notes",
      lastMessageAt: Date.now(),
      unreadCount: 0,
      pinned: true,
      muted: false,
      archived: false
    };
    await db.contacts.put(savedContact);
  }
  return savedContact;
}

async function saveMessageToSavedChat(msg) {
  if (!msg || msg.unsent || !state.user) return;
  await ensureSavedMessagesContact();
  const sourceContact = await db.contacts.get(msg.chatUid);
  const isMine = msg.senderUid === state.user.uid;
  const fromName = sourceContact ? getContactDisplayName(sourceContact) : "Chat";
  const fromHandle = sourceContact ? sourceContact.username : "";
  const now = Date.now();
  const savedClientMsgId = makeClientId();
  const isVoice = msg.type === "voice" || msg.mediaType === "voice";
  const savedRecord = {
    clientMsgId: savedClientMsgId,
    chatUid: SAVED_CHAT_UID,
    senderUid: state.user.uid,
    text: msg.text,
    timestamp: now,
    status: "seen",
    reactions: {},
    savedFromUid: msg.chatUid,
    savedFromName: fromName,
    savedFromHandle: fromHandle,
    savedSenderIsMine: isMine,
    origClientMsgId: msg.clientMsgId,
    origTimestamp: msg.timestamp
  };

  if (isVoice) {
    let srcBlobRec = db.mediaBlobs && msg.clientMsgId ? await db.mediaBlobs.get(msg.clientMsgId).catch(() => null) : null;
    if ((!srcBlobRec || !srcBlobRec.blob) && db.mediaBlobs && msg.origClientMsgId) {
      srcBlobRec = await db.mediaBlobs.get(msg.origClientMsgId).catch(() => null);
    }
    if (srcBlobRec && srcBlobRec.blob && srcBlobRec.blob.size > 0) {
      const voiceBlobRecord = {
        clientMsgId: savedClientMsgId,
        ownerUid: state.user.uid || "",
        chatUid: SAVED_CHAT_UID,
        blob: srcBlobRec.blob,
        mimeType: msg.voiceMime || srcBlobRec.mimeType || "audio/webm",
        isVoice: true,
        createdAt: now,
        driveFileId: "",
        cloudinaryPublicId: "",
        cloudinaryDeleted: true
      };
      if (typeof window.saveLocalMediaBlob === "function") {
        await window.saveLocalMediaBlob(voiceBlobRecord);
      } else if (db && db.mediaBlobs) {
        await db.mediaBlobs.put(voiceBlobRecord);
      }
      savedRecord.type = "voice";
      savedRecord.mediaType = "voice";
      savedRecord.voiceDuration = Number(msg.voiceDuration || 0);
      savedRecord.voiceMime = msg.voiceMime || srcBlobRec.mimeType || "audio/webm";
      savedRecord.voicePeaks = Array.isArray(msg.voicePeaks) ? msg.voicePeaks.slice() : [];
      savedRecord.voiceAnc = Boolean(msg.voiceAnc);
    }
  }

  await db.messages.add(savedRecord);

  await db.contacts.update(SAVED_CHAT_UID, {
    lastMessage: `From ${fromName}: ${msg.text}`,
    lastMessageAt: now,
    archived: false
  });

  await refreshContacts();
  await updateDbStats();
  showToast("Saved to Saved Messages.");
}

async function openForwardModal(msg) {
  if (!msg || msg.unsent) return;
  await ensureSavedMessagesContact();
  state.forwardingMsg = msg;
  const isVoiceFwd = msg.type === "voice" || msg.mediaType === "voice";
  els.forwardPreviewBox.classList.toggle("is-voice-preview", isVoiceFwd);
  if (isVoiceFwd) {
    const peaksSrc = Array.isArray(msg.voicePeaks) && msg.voicePeaks.length > 0
      ? msg.voicePeaks
      : [0.35, 0.65, 0.48, 0.85, 0.55, 0.72, 0.42, 0.9, 0.6, 0.45, 0.78, 0.52, 0.66, 0.38, 0.74, 0.5];
    const barsHtml = peaksSrc.slice(0, 20).map((p) => {
      const h = Math.max(4, Math.min(16, Math.round(Number(p || 0.4) * 16)));
      return `<span class="forward-voice-bar" style="height:${h}px"></span>`;
    }).join("");
    const durSec = Math.max(0, Math.round(Number(msg.voiceDuration || 0)));
    const durLabel = `${Math.floor(durSec / 60)}:${String(durSec % 60).padStart(2, "0")}`;
    const safeLabel = String(msg.text || `Voice note · ${durLabel}`).replace(/[&<>"']/g, (ch) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const ancPill = msg.voiceAnc ? `<span class="forward-voice-anc">ANC</span>` : "";
    els.forwardPreviewBox.innerHTML = `
      <span class="forward-voice-icon" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
          <line x1="12" y1="19" x2="12" y2="23"></line>
          <line x1="8" y1="23" x2="16" y2="23"></line>
        </svg>
      </span>
      <div class="forward-voice-body">
        <div class="forward-voice-wave">${barsHtml}</div>
        <div class="forward-voice-meta"><span>${safeLabel}</span>${ancPill}</div>
      </div>`;
  } else {
    els.forwardPreviewBox.textContent = msg.text || "";
  }
  els.forwardSearchInput.value = "";
  renderForwardContactList();
  els.forwardModal.classList.remove("hidden");
}

function closeForwardModal() {
  els.forwardModal.classList.add("hidden");
  state.forwardingMsg = null;
}

function renderForwardContactList() {
  const q = (els.forwardSearchInput.value || "").trim().toLowerCase().replace(/^@/, "");
  const candidates = state.contacts
    .filter((c) => !c.blocked && c.uid !== "__ny2027_official__")
    .filter((c) => {
      if (!q) return true;
      return (
        (c.displayName || "").toLowerCase().includes(q) ||
        (c.nickname || "").toLowerCase().includes(q) ||
        (c.username || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.uid === SAVED_CHAT_UID) return -1;
      if (b.uid === SAVED_CHAT_UID) return 1;
      const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff !== 0) return pinDiff;
      return (b.lastMessageAt || 0) - (a.lastMessageAt || 0);
    });

  els.forwardContactList.innerHTML = "";
  if (candidates.length === 0) {
    els.forwardContactList.innerHTML = `<div style="padding:18px;text-align:center;font-size:12.5px;color:var(--text-muted);">No matching chats found.</div>`;
    return;
  }

  for (const c of candidates) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "forward-row";

    const av = document.createElement("div");
    av.className = "avatar";
    av.style.cssText = "width:36px;height:36px;font-size:13px;";
    setAvatar(av, c);

    const info = document.createElement("div");
    info.className = "forward-row-info";
    const nm = document.createElement("span");
    nm.className = "forward-row-name";
    nm.textContent = c.uid === SAVED_CHAT_UID ? "Saved Messages" : getContactDisplayName(c);
    const sub = document.createElement("span");
    sub.className = "forward-row-sub";
    sub.textContent = c.uid === SAVED_CHAT_UID ? "Save to your private notes" : ("@" + c.username);
    info.append(nm, sub);

    const pill = document.createElement("span");
    pill.className = "forward-send-pill";
    pill.textContent = c.uid === SAVED_CHAT_UID ? "Save" : "Send";

    row.append(av, info, pill);
    row.addEventListener("click", async () => {
      const msgToFwd = state.forwardingMsg;
      closeForwardModal();
      if (msgToFwd) await forwardMessageToContact(msgToFwd, c.uid);
    });
    els.forwardContactList.appendChild(row);
  }
}

async function forwardMessageToContact(msg, targetUid) {
  if (!msg || !targetUid || !state.user || targetUid === "__ny2027_official__") return;
  if (targetUid === SAVED_CHAT_UID) {
    await saveMessageToSavedChat(msg);
    return;
  }

  const targetContact = await db.contacts.get(targetUid);
  if (!targetContact) return;

  if ((msg.type === "voice" || msg.mediaType === "voice") && typeof window.forwardVoiceNoteToTarget === "function") {
    await window.forwardVoiceNoteToTarget(msg, targetUid);
    return;
  }

  const cleanText = (msg.text || "").trim();
  if (!cleanText) return;

  const clientMsgId = makeClientId();
  const timestamp = getMonotonicChatTimestamp(targetUid);

  await db.messages.add({
    clientMsgId,
    chatUid: targetUid,
    senderUid: state.user.uid,
    text: cleanText,
    timestamp,
    status: "sending",
    reactions: {},
    forwarded: true
  });

  await db.contacts.update(targetUid, {
    lastMessage: "Forwarded: " + cleanText,
    lastMessageAt: timestamp,
    archived: false
  });

  await refreshContacts();
  if (state.activeChatUid === targetUid) {
    await loadMessages(targetUid);
  }
  await updateDbStats();

  if (state.mode === "firebase" && state.firebase) {
    try {
      if (String(targetUid).startsWith("grp_") && window.NiribiliGroups) {
        await window.NiribiliGroups.fanoutGroupMessage(targetUid, {
          clientMsgId,
          text: cleanText,
          timestamp,
          forwarded: true
        });
      } else {
        const { rtdb, ref, push } = state.firebase;
        const receiverInboxRef = ref(rtdb, `inbox/${targetUid}`);
        await push(receiverInboxRef, {
          clientMsgId,
          senderUid: state.user.uid,
          senderUsername: state.user.username,
          senderName: state.user.displayName,
          senderPhoto: state.user.photoURL || "",
          text: cleanText,
          timestamp,
          forwarded: true
        });
      }
      await upgradeMessageStatus(clientMsgId, "sent");
      if (state.activeChatUid === targetUid) await loadMessages(targetUid);
    } catch (err) {
      console.error("Forward send error:", err);
      await upgradeMessageStatus(clientMsgId, "failed");
    }
  } else {
    setTimeout(async () => {
      await upgradeMessageStatus(clientMsgId, "delivered");
      if (state.activeChatUid === targetUid) await loadMessages(targetUid);
    }, 250);
  }

  showToast(`Forwarded to ${getContactDisplayName(targetContact)}.`);
}

function renderSavedFilterBar() {
  if (state.activeChatUid !== SAVED_CHAT_UID) {
    els.savedFilterBar.classList.add("hidden");
    return;
  }

  const sources = new Map();
  let hasNotes = false;
  for (const m of state.messages) {
    if (m.unsent) continue;
    if (m.savedFromUid) {
      if (!sources.has(m.savedFromUid)) {
        sources.set(m.savedFromUid, {
          uid: m.savedFromUid,
          name: m.savedFromName || "Contact",
          handle: m.savedFromHandle ? "@" + m.savedFromHandle : "",
          count: 0
        });
      }
      sources.get(m.savedFromUid).count += 1;
    } else {
      hasNotes = true;
    }
  }

  els.savedFilterBar.innerHTML = "";
  const chips = [{ key: "all", label: `All (${state.messages.filter((m) => !m.unsent).length})` }];
  if (hasNotes) {
    chips.push({ key: "__notes__", label: "My Notes" });
  }
  for (const s of sources.values()) {
    const tag = s.handle ? `${s.name} (${s.handle})` : s.name;
    chips.push({ key: s.uid, label: `${tag} · ${s.count}` });
  }

  if (state.savedFilterUid !== "all" && !chips.some((c) => c.key === state.savedFilterUid)) {
    state.savedFilterUid = "all";
  }

  for (const c of chips) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "saved-filter-chip" + (state.savedFilterUid === c.key ? " active" : "");
    btn.textContent = c.label;
    btn.addEventListener("click", () => {
      state.savedFilterUid = c.key;
      renderMessages();
    });
    els.savedFilterBar.appendChild(btn);
  }

  els.savedFilterBar.classList.remove("hidden");
}

function formatBytesCompact(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectDeviceLabel() {
  const ua = navigator.userAgent || "";
  let os = "Device";
  if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Web Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Chrome/i.test(ua)) browser = "Chrome";
  else if (/Safari/i.test(ua)) browser = "Safari";

  return `${browser} on ${os}`;
}

function renderPerChatNotifList() {
  const container = $("per-chat-notif-list");
  const sub = $("per-chat-notif-sub");
  if (!container) return;

  const list = (state.contacts || []).filter((c) => c.uid !== SAVED_CHAT_UID && c.uid !== "__ny2027_official__");
  const mutedCount = list.filter((c) => c.muted).length;
  if (sub) {
    sub.textContent = mutedCount > 0
      ? `${mutedCount} chat${mutedCount === 1 ? "" : "s"} muted`
      : "All individual chats active";
  }

  container.innerHTML = "";
  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "settings-sub-note";
    empty.textContent = "No chats yet. Start a conversation to manage per-chat alerts.";
    container.appendChild(empty);
    return;
  }

  for (const c of list) {
    const item = document.createElement("div");
    item.className = "per-chat-notif-item";

    const left = document.createElement("div");
    left.className = "per-chat-notif-left";
    const av = document.createElement("div");
    av.className = "avatar";
    av.style.width = "32px";
    av.style.height = "32px";
    av.style.fontSize = "12px";
    setAvatar(av, c);

    const textWrap = document.createElement("div");
    textWrap.style.minWidth = "0";
    const nameEl = document.createElement("div");
    nameEl.className = "per-chat-notif-name";
    nameEl.textContent = getContactDisplayName(c);
    const statusEl = document.createElement("div");
    statusEl.className = "per-chat-notif-status";
    statusEl.textContent = c.muted ? "Muted" : "Notifications On";
    textWrap.appendChild(nameEl);
    textWrap.appendChild(statusEl);

    left.appendChild(av);
    left.appendChild(textWrap);

    const switchLabel = document.createElement("label");
    switchLabel.className = "settings-switch";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !c.muted;
    cb.addEventListener("change", async () => {
      await toggleMuteChat(c.uid);
      renderPerChatNotifList();
    });
    const slider = document.createElement("span");
    slider.className = "settings-switch-slider";
    switchLabel.appendChild(cb);
    switchLabel.appendChild(slider);

    item.appendChild(left);
    item.appendChild(switchLabel);
    container.appendChild(item);
  }
}

function getFontSizeLabel(px) {
  if (px <= 12.5) return "Compact";
  if (px <= 13.5) return "Small";
  if (px <= 15) return "Default";
  if (px <= 17) return "Large";
  return "Extra Large";
}

function applyMessageFontSize(px, persist = false) {
  const clamped = Math.min(20, Math.max(12, Number(px) || 14.5));
  document.documentElement.style.setProperty("--msg-font-size", `${clamped}px`);
  const label = `${clamped}px · ${getFontSizeLabel(clamped)}`;
  const sub = $("text-size-sub");
  const readout = $("text-size-readout");
  const range = $("range-msg-font-size");
  if (sub) sub.textContent = label;
  if (readout) readout.textContent = label;
  if (range && Number(range.value) !== clamped) range.value = String(clamped);
  if (persist) setSettingsPref("niribili_msg_font_size", clamped);
}

function getEmojiSizeLabel(pct) {
  if (pct <= 80) return "Small";
  if (pct <= 95) return "Compact";
  if (pct <= 105) return "Default";
  if (pct <= 135) return "Large";
  return "Extra Large";
}

function renderEmojiSizeDemos() {
  const singleEl = $("emoji-demo-single");
  const inlineEl = $("emoji-demo-inline");
  if (singleEl) {
    singleEl.innerHTML = "";
    appendTextWithCustomEmojis(singleEl, "😍");
  }
  if (inlineEl) {
    inlineEl.innerHTML = "";
    appendTextWithCustomEmojis(inlineEl, "Hey! কেমন আছো? 😊✨");
  }
}

function applyEmojiSize(pct, persist = false, skipDemo = false) {
  const clamped = Math.min(160, Math.max(60, Number(pct) || 100));
  const scale = clamped / 100;
  document.documentElement.style.setProperty("--emoji-inline-em", `${(1.24 * scale).toFixed(3)}em`);
  document.documentElement.style.setProperty("--emoji-single-px", `${Math.round(32 * scale)}px`);
  const label = `${clamped}% · ${getEmojiSizeLabel(clamped)}`;
  const sub = $("emoji-size-sub");
  const readout = $("emoji-size-readout");
  const range = $("range-emoji-size");
  if (sub) sub.textContent = label;
  if (readout) readout.textContent = label;
  if (range && Number(range.value) !== clamped) range.value = String(clamped);
  if (!skipDemo) {
    try { renderEmojiSizeDemos(); } catch (_) {}
  }
  if (persist) setSettingsPref("niribili_emoji_size", clamped);
}

// Apply saved emoji size immediately on app load & bind slider/reset once
(function initEmojiSizeSetting() {
  const rangeEmojiSize = $("range-emoji-size");
  if (rangeEmojiSize && !rangeEmojiSize.dataset.bound) {
    rangeEmojiSize.dataset.bound = "1";
    rangeEmojiSize.addEventListener("input", () => {
      applyEmojiSize(parseFloat(rangeEmojiSize.value), true);
    });
  }
  const btnResetEmojiSize = $("btn-reset-emoji-size");
  if (btnResetEmojiSize && !btnResetEmojiSize.dataset.bound) {
    btnResetEmojiSize.dataset.bound = "1";
    btnResetEmojiSize.addEventListener("click", () => {
      applyEmojiSize(100, true);
      showToast("Emoji size reset to default.");
    });
  }
  applyEmojiSize(parseFloat(getSettingsPref("niribili_emoji_size", "100")), false, true);
})();

function getStickerSizeLabel(px) {
  if (px <= 108) return "Small";
  if (px <= 132) return "Compact";
  if (px <= 156) return "Default";
  if (px <= 188) return "Large";
  return "Extra Large";
}

function applyStickerSize(px, persist = false) {
  const clamped = Math.min(216, Math.max(96, Math.round(Number(px) || 148)));
  document.documentElement.style.setProperty("--sticker-msg-size", `${clamped}px`);
  const label = `${clamped}px · ${getStickerSizeLabel(clamped)}`;
  const sub = $("sticker-size-sub");
  const readout = $("sticker-size-readout");
  const range = $("range-sticker-size");
  const demoCard = $("sticker-size-demo-card");
  if (sub) sub.textContent = label;
  if (readout) readout.textContent = label;
  if (range && Number(range.value) !== clamped) range.value = String(clamped);
  if (demoCard) {
    const previewPx = Math.round(clamped * 0.62);
    demoCard.style.width = `${previewPx}px`;
    demoCard.style.height = `${previewPx}px`;
  }
  if (persist) setSettingsPref("niribili_sticker_size", clamped);
}
window.applyStickerSize = applyStickerSize;

// Apply saved sticker size immediately on app load & bind slider/reset once
(function initStickerSizeSetting() {
  const rangeStickerSize = $("range-sticker-size");
  if (rangeStickerSize && !rangeStickerSize.dataset.bound) {
    rangeStickerSize.dataset.bound = "1";
    rangeStickerSize.addEventListener("input", () => {
      applyStickerSize(parseFloat(rangeStickerSize.value), true);
    });
  }
  const btnResetStickerSize = $("btn-reset-sticker-size");
  if (btnResetStickerSize && !btnResetStickerSize.dataset.bound) {
    btnResetStickerSize.dataset.bound = "1";
    btnResetStickerSize.addEventListener("click", () => {
      applyStickerSize(148, true);
      showToast("Sticker size reset to default.");
    });
  }
  applyStickerSize(parseFloat(getSettingsPref("niribili_sticker_size", "148")), false);
})();

function syncDownloadPrefUI() {
  const pref = getSettingsPref("niribili_dl_pref", "wifi");
  const labels = { wifi: "Wi-Fi Only", all: "Wi-Fi & Mobile", never: "Never" };
  const sub = $("download-pref-sub");
  if (sub) sub.textContent = `Auto-download media: ${labels[pref] || "Wi-Fi Only"}`;
  const pillsWrap = $("dl-pref-pills");
  if (pillsWrap) {
    pillsWrap.querySelectorAll(".dl-pref-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.dlPref === pref);
    });
  }
}

async function openSettingsModal() {
  const signedIn = Boolean(state.user && state.user.username);
  els.settingsProfileSection.classList.toggle("hidden", !signedIn);
  els.deleteAccountBlock.classList.toggle("hidden", !signedIn);
  els.deleteConfirmBox.classList.add("hidden");

  if (signedIn) {
    setAvatar(els.settingsAvatar, state.user);
    els.settingsDisplayName.textContent = state.user.displayName;
    els.settingsHandleLabel.textContent = "@" + state.user.username;
    els.inputEditName.value = state.user.displayName || "";
    els.inputEditUsername.value = state.user.username || "";
    els.editUsernameHint.textContent = "3–20 lowercase letters, numbers, or underscores.";
    els.editUsernameHint.className = "field-hint";
    els.deleteHandlePreview.textContent = "@" + state.user.username;
  }

  const theme = document.documentElement.getAttribute("data-theme") || "dark";
  if (typeof syncThemeSwitchUI === "function") syncThemeSwitchUI(theme);

  // Sync notification toggles
  const soundToggle = $("toggle-notif-sound");
  const muteAllToggle = $("toggle-mute-all");
  if (soundToggle) soundToggle.checked = isNotifSoundEnabled();
  if (muteAllToggle) muteAllToggle.checked = isMuteAllEnabled();
  renderPerChatNotifList();

  // Sync active session info
  const devLabel = detectDeviceLabel();
  const modeText = state.mode === "firebase" ? "Firebase RTDB Live" : "Guest";
  const sessDev = $("session-device-label");
  const sessMeta = $("session-meta-label");
  const sessSub = $("active-session-sub");
  if (sessDev) sessDev.textContent = devLabel;
  if (sessSub) sessSub.textContent = `${devLabel} · Active now`;
  if (sessMeta) sessMeta.textContent = `${modeText} · IndexedDB local-first storage`;

  // Sync download prefs, text size & backup status
  syncDownloadPrefUI();
  if (typeof syncBackupSettingsUI === "function") syncBackupSettingsUI();
  applyMessageFontSize(parseFloat(getSettingsPref("niribili_msg_font_size", "14.5")), false);

  // Sync emoji size UI without re-binding duplicate listeners
  applyEmojiSize(parseFloat(getSettingsPref("niribili_emoji_size", "100")), false);

  // Collapse expandable panels on fresh open
  els.settingsModal.querySelectorAll(".settings-expand-trigger").forEach((btn) => {
    btn.setAttribute("aria-expanded", "false");
    const pId = btn.dataset.panel;
    const panel = pId ? $(pId) : null;
    if (panel) panel.classList.add("hidden");
  });

  await updateDbStats();
  els.settingsModal.classList.remove("hidden");
}

function closeSettingsModal() {
  els.settingsModal.classList.add("hidden");
  els.deleteConfirmBox.classList.add("hidden");
}

const {
  initFirebaseIfReady,
  handleGoogleSignIn,
  purgeDemoDataFromLocalDB,
  resolveFirebaseProfile,
  claimUsername,
  isActiveStatusEnabled,
  syncActiveStatusUI,
  startMyPresence,
  stopMyPresence,
  startTypingListener,
  syncPeerPresenceListeners,
  getGroupActivitySummary,
  signalMyTyping,
  clearMyTyping,
  signalMyRecording,
  clearMyRecording,
  markPeerLiveActivity,
  isPeerEffectivelyOnline,
  updateActivePeerStatus,
  togglePinChat,
  toggleMuteChat,
  toggleArchiveChat,
  getDeletedChatsMap,
  clearDeletedChatTombstone,
  deleteSingleChat,
  updateDisplayName,
  syncProfilePhotoUI,
  compressProfilePhotoFile,
  updateProfilePhoto,
  changeUsername,
  deleteAccountPermanently,
  lookupUsername,
  pushControlEnvelope,
  startInboxListener,
  stopAllRealtimeListeners,
  getAccurateNow,
  getMonotonicChatTimestamp
} = initNiribiliFirebaseCore({
  $,
  FIREBASE_CONFIG,
  SAVED_CHAT_UID,
  cancelEditingMessage,
  closeAuthModal,
  closeSettingsModal,
  closeUsernameModal,
  db,
  els,
  flashPostOfficeBadge: (...args) => flashPostOfficeBadge(...args),
  formatDeletedDateTime,
  formatLastSeen,
  getSavedDriveRefreshToken: (...args) => getSavedDriveRefreshToken(...args),
  handleIncomingChatNickname: (...args) => handleIncomingChatNickname(...args),
  handleIncomingChatTheme: (...args) => handleIncomingChatTheme(...args),
  handleIncomingEdit: (...args) => handleIncomingEdit(...args),
  handleIncomingMsgRequest: (...args) => handleIncomingMsgRequest(...args),
  handleIncomingMsgRequestAccept: (...args) => handleIncomingMsgRequestAccept(...args),
  handleIncomingMsgRequestCancel: (...args) => handleIncomingMsgRequestCancel(...args),
  handleIncomingMsgRequestDecline: (...args) => handleIncomingMsgRequestDecline(...args),
  handleIncomingPin: (...args) => handleIncomingPin(...args),
  handleIncomingReaction: (...args) => handleIncomingReaction(...args),
  handleIncomingReceipt: (...args) => handleIncomingReceipt(...args),
  handleIncomingUnsend: (...args) => handleIncomingUnsend(...args),
  ingestIncomingEnvelope: (...args) => ingestIncomingEnvelope(...args),
  isFirebaseConfigured,
  isValidHandle,
  makeClientId,
  normalizeHandle,
  openAuthModal,
  openUsernameModal,
  publishMyE2eePublicKey: (...args) => publishMyE2eePublicKey(...args),
  refreshContacts,
  renderChatList,
  resetE2eeMemoryCaches: (...args) => resetE2eeMemoryCaches(...args),
  resyncOutgoingPendingRequests: (...args) => resyncOutgoingPendingRequests(...args),
  setAvatar,
  showToast,
  state,
  stopCloudBackupListener: (...args) => stopCloudBackupListener(...args),
  syncShellState,
  updateDbStats,
  uploadBackupToFirebaseCloud: (...args) => uploadBackupToFirebaseCloud(...args),
  uploadBackupToGoogleDrive: (...args) => uploadBackupToGoogleDrive(...args)
});

const {
  E2EE_META_KEY,
  resetE2eeMemoryCaches,
  publishMyE2eePublicKey,
  fetchPeerE2eePubKey,
  encryptForPeer,
  decryptFromPeer
} = initNiribiliCrypto({
  db,
  state
});

const {
  STATUS_RANK,
  upgradeMessageStatus,
  isChatCurrentlyViewed,
  handleIncomingReceipt,
  handleIncomingReaction,
  handleIncomingEdit,
  handleIncomingUnsend,
  handleIncomingPin,
  addChatSystemNotice,
  handleIncomingChatTheme,
  handleIncomingChatNickname,
  isContactAccepted,
  sendMessageRequest,
  cancelMessageRequest,
  acceptMessageRequest,
  declineMessageRequest,
  resyncOutgoingPendingRequests,
  handleIncomingMsgRequest,
  handleIncomingMsgRequestAccept,
  handleIncomingMsgRequestDecline,
  handleIncomingMsgRequestCancel,
  syncContactLastMessage,
  clearChatOsNotifications,
  markChatReadCompletely,
  sendSeenReceiptsForChat,
  ingestIncomingEnvelope,
  scheduleRefreshContacts,
  scheduleDbStatsUpdate,
  sendMessage,
  toggleReaction,
  commitEditMessage,
  unsendMessageForBoth,
  deleteMessageForMe,
  getPinnedCycleIndex,
  setPinnedCycleIndex,
  togglePinMessage,
  updatePinnedMsgBanner,
  openPinnedMessagesPage,
  closePinnedMessagesPage,
  renderPinnedMessagesPage,
  syncBlockedComposerUI,
  setContactBlocked,
  flashPostOfficeBadge
} = initNiribiliMessaging({
  $,
  CHAT_THEMES,
  SAVED_CHAT_UID,
  appendSingleMessageToDom,
  appendTextWithCustomEmojis,
  applyChatBubbleTheme,
  cancelEditingMessage,
  cancelReplyingToMessage,
  clearDeletedChatTombstone,
  clearMyTyping,
  db,
  decryptFromPeer,
  els,
  encodeSharedContactMessage,
  encryptForPeer,
  formatDateLabel,
  formatDeletedDateTime,
  formatReactionChatListPreview,
  formatReactionNotifBody,
  formatSharedContactPreview,
  formatTime,
  getAccurateNow,
  getContactDisplayName,
  getInitials,
  getMonotonicChatTimestamp,
  isMuteAllEnabled,
  jumpToMessageBubble,
  loadMessages,
  makeClientId,
  markPeerLiveActivity,
  normalizeReactionKey,
  openChat,
  patchMessageStatusInDom,
  playNotificationPing,
  pushControlEnvelope,
  refreshContacts,
  refreshPeerProfilePage,
  renderChatList,
  resolveUserForContactShare,
  scheduleCloudAutoBackup: (...args) => scheduleCloudAutoBackup(...args),
  showToast,
  state,
  updateDbStats
});

/* =========================================================================
   12. UI RENDERING
   ========================================================================= */
async function syncShellState() {
  const signedIn = Boolean(state.user && state.user.username);

  els.guestBrand.classList.toggle("hidden", signedIn);
  els.signedInChip.classList.toggle("hidden", !signedIn);
  els.btnOpenAuth.classList.toggle("hidden", signedIn);
  els.btnSignOut.classList.toggle("hidden", !signedIn);
  const btnHdrSync = $("btn-header-sync");
  if (btnHdrSync) btnHdrSync.classList.toggle("hidden", !(signedIn && state.mode === "firebase"));
  els.emptyGuestActions.classList.toggle("hidden", signedIn);

  if (signedIn) {
    setAvatar(els.meAvatar, state.user);
    if (typeof window.applyUserBadgesToElement === "function") {
      window.applyUserBadgesToElement(els.meName, state.user.displayName, state.user.uid, { showRole: false, avatarEl: els.meAvatar, roleRowEl: document.getElementById("me-role-slot"), compactRole: true });
    } else {
      els.meName.textContent = state.user.displayName;
    }
    els.meHandle.textContent = "@" + state.user.username;

    els.emptyTitle.textContent = "Select a chat or find a @username";
    els.emptySubtitle.textContent =
      "Search any friend's @username on the left to start a 1-on-1 conversation.";

    if (state.mode === "firebase") {
      els.connectionIndicator.innerHTML = `<span class="status-dot"></span>Firebase RTDB Live`;
      startMyPresence();
      startInboxListener();
      startTypingListener();
      if (typeof autoSyncCloudBackupOnLogin === "function") autoSyncCloudBackupOnLogin();
      if (typeof autoCheckDailyDriveBackup === "function") autoCheckDailyDriveBackup();
    } else {
      els.connectionIndicator.innerHTML = `<span class="status-dot idle"></span>Offline`;
    }
  } else {
    stopAllRealtimeListeners();
    cancelEditingMessage();
    state.activeChatUid = null;
    state.showArchived = false;
    els.activeChat.classList.add("hidden");
    els.emptyChatState.classList.remove("hidden");
    els.emptyTitle.textContent = "Welcome to Niribili";
    els.emptySubtitle.textContent =
      "Quiet, private 1-on-1 messaging designed for real conversations. Sign in to claim your @username and start chatting.";
    els.connectionIndicator.innerHTML = state.firebase
      ? `<span class="status-dot"></span>Firebase Ready · Guest`
      : `<span class="status-dot idle"></span>Guest Mode`;
  }

  // Auto-heal any stale "sending" messages from older sessions (if delivery had failed, status would be "failed")
  try {
    const staleCutoff = Date.now() - 15000;
    const allMsgs = await db.messages.toArray();
    const staleIds = allMsgs
      .filter((m) => m && m.status === "sending" && (Number(m.timestamp) || 0) < staleCutoff && m.clientMsgId)
      .map((m) => m.clientMsgId);
    for (const cid of staleIds) {
      await db.messages.where("clientMsgId").equals(cid).modify({ status: "sent" });
    }
  } catch (_) {}

  await refreshContacts();
  await updateDbStats();
}

async function refreshContacts() {
  if (state.user && state.user.username) {
    await ensureSavedMessagesContact();
  }
  const all = await db.contacts.orderBy("lastMessageAt").reverse().toArray();
  state.contacts = all;
  if (state.mode === "firebase") {
    syncPeerPresenceListeners(all);
  }
  renderChatList();
  if (typeof window.updateBackUnreadBadge === "function") window.updateBackUnreadBadge();
  if (state.activeChatUid) updateActivePeerStatus();
}

function renderChatList() {
  els.chatList.innerHTML = "";

  if (!state.user || !state.user.username) {
    const avb = $("archive-view-bar"); if (avb) avb.classList.add("hidden");
    const card = document.createElement("div");
    card.className = "guest-welcome-hero";
    card.innerHTML = `
      <div class="guest-hero-top">
        <div class="guest-hero-badge" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
          </svg>
        </div>
        <h3 class="guest-hero-title">Welcome to Niribili</h3>
        <p class="guest-hero-desc">Quiet, distraction-free 1-on-1 messaging designed for real conversations.</p>
      </div>
      <div class="guest-feature-list">
        <div class="guest-feature-item">
          <span class="guest-feature-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"></path></svg>
          </span>
          <div class="guest-feature-text">
            <strong>Unique @username</strong>
            <span>Connect privately without sharing your phone number</span>
          </div>
        </div>
        <div class="guest-feature-item">
          <span class="guest-feature-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          </span>
          <div class="guest-feature-text">
            <strong>Encrypted Backups</strong>
            <span>Automatic AES-256 backups to your own Google Drive</span>
          </div>
        </div>
        <div class="guest-feature-item">
          <span class="guest-feature-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>
          </span>
          <div class="guest-feature-text">
            <strong>Instant Sync</strong>
            <span>Pick up your chats seamlessly across devices</span>
          </div>
        </div>
      </div>
    `;

    const signBtn = document.createElement("button");
    signBtn.type = "button";
    signBtn.className = "btn btn-primary";
    signBtn.style.width = "100%";
    signBtn.textContent = "Sign In / Sign Up";
    signBtn.addEventListener("click", openAuthModal);

    card.appendChild(signBtn);
    els.chatList.appendChild(card);
    return;
  }

  const incomingRequests = state.contacts.filter((c) => c.requestStatus === "incoming_pending");
  const incomingReqCount = incomingRequests.length;
  const archivedContacts = state.contacts.filter((c) => c.archived && c.requestStatus !== "incoming_pending" && c.requestStatus !== "none");
  const archivedCount = archivedContacts.length;
  const archiveViewBar = $("archive-view-bar");
  const btnArchivePinHeader = $("btn-archive-pin-header");

  if (archivedCount === 0 && !state.showArchived) {
    state.archiveRevealed = false;
  }

  const sidebarEl = document.querySelector(".sidebar");
  if (sidebarEl) {
    sidebarEl.classList.toggle("in-archive-view", Boolean(state.showArchived || state.showRequests));
  }
  if (archiveViewBar) {
    if (state.showRequests) {
      archiveViewBar.classList.remove("hidden");
      els.btnArchiveToggle.classList.remove("hidden");
      els.archiveBarLabel.textContent = "Message Requests";
      els.archiveCountBadge.textContent = String(incomingReqCount);
    } else if (state.showArchived) {
      archiveViewBar.classList.remove("hidden");
      els.btnArchiveToggle.classList.remove("hidden");
      els.archiveBarLabel.textContent = "Archived Chats";
      els.archiveCountBadge.textContent = String(archivedCount);
    } else {
      archiveViewBar.classList.add("hidden");
    }
  }

  const filter = state.searchFilter.trim().toLowerCase().replace(/^@/, "");

  // Always keep top-header Message Requests button & badge synced
  const _hdrReqBtn = $("btn-header-requests");
  const _hdrReqBadge = $("header-requests-badge");
  const _fabGrpBtn = $("btn-fab-new-group");
  if (_fabGrpBtn) {
    _fabGrpBtn.classList.toggle("hidden", state.mode === "guest");
  }
  if (_hdrReqBtn) {
    _hdrReqBtn.classList.toggle("hidden", state.mode === "guest");
    _hdrReqBtn.classList.toggle("active", Boolean(state.showRequests));
  }
  if (_hdrReqBadge) {
    _hdrReqBadge.textContent = incomingReqCount > 99 ? "99+" : String(incomingReqCount);
    _hdrReqBadge.classList.toggle("hidden", incomingReqCount <= 0);
  }

  // Dedicated Message Requests view (Clean Incoming / Sent tabs + Live Refresh)
  if (state.showRequests && !filter) {
    const outgoingRequests = state.contacts.filter((c) => c.requestStatus === "outgoing_pending");
    if (!state.requestTab) {
      state.requestTab = (incomingReqCount === 0 && outgoingRequests.length > 0) ? "sent" : "incoming";
    }
    const activeTab = state.requestTab;

    const tabsRow = document.createElement("div");
    tabsRow.className = "req-tabs-row";

    const seg = document.createElement("div");
    seg.className = "req-tabs-seg";

    const inTabBtn = document.createElement("button");
    inTabBtn.type = "button";
    inTabBtn.className = "req-tab-btn" + (activeTab === "incoming" ? " active" : "");
    inTabBtn.innerHTML = `<span>Incoming</span><span class="req-tab-count">${incomingReqCount}</span>`;
    inTabBtn.addEventListener("click", () => {
      state.requestTab = "incoming";
      renderChatList();
    });

    const sentTabBtn = document.createElement("button");
    sentTabBtn.type = "button";
    sentTabBtn.className = "req-tab-btn" + (activeTab === "sent" ? " active" : "");
    sentTabBtn.innerHTML = `<span>Sent</span><span class="req-tab-count">${outgoingRequests.length}</span>`;
    sentTabBtn.addEventListener("click", () => {
      state.requestTab = "sent";
      renderChatList();
    });

    seg.append(inTabBtn, sentTabBtn);

    const refreshBtn = document.createElement("button");
    refreshBtn.type = "button";
    refreshBtn.className = "req-refresh-btn";
    refreshBtn.title = "Check for new requests";
    refreshBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>`;
    refreshBtn.addEventListener("click", async () => {
      if (refreshBtn.disabled) return;
      refreshBtn.disabled = true;
      refreshBtn.classList.add("spinning");
      try {
        if (typeof window.pollInboxNow === "function") await window.pollInboxNow();
        await resyncOutgoingPendingRequests(true);
        await refreshContacts();
        showToast("Requests synced.");
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.classList.remove("spinning");
      }
    });

    tabsRow.append(seg, refreshBtn);
    els.chatList.appendChild(tabsRow);

    if (activeTab === "incoming") {
      if (incomingReqCount === 0) {
        const emptyReq = document.createElement("div");
        emptyReq.className = "archive-empty-card";
        emptyReq.innerHTML = `<div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">No incoming requests</div><div style="font-size:12.5px;color:var(--text-secondary);">When someone searches your @username and requests to chat, it will appear right here.</div>`;
        els.chatList.appendChild(emptyReq);
        return;
      }
      incomingRequests.sort((a, b) => (b.requestReceivedAt || b.lastMessageAt || 0) - (a.requestReceivedAt || a.lastMessageAt || 0));
      for (const reqContact of incomingRequests) {
        const card = document.createElement("div");
        card.className = "request-card-item";

        const top = document.createElement("div");
        top.className = "request-card-top";
        const av = document.createElement("div");
        av.className = "avatar";
        setAvatar(av, reqContact);
        const meta = document.createElement("div");
        meta.style.cssText = "flex:1;min-width:0;";
        const nm = document.createElement("div");
        nm.className = "chat-item-name";
        nm.textContent = getContactDisplayName(reqContact);
        const sub = document.createElement("div");
        sub.className = "chat-item-preview";
        sub.textContent = `@${reqContact.username} · Wants to message you`;
        meta.append(nm, sub);
        const tm = document.createElement("span");
        tm.className = "chat-item-time";
        tm.textContent = formatTime(reqContact.requestReceivedAt || reqContact.lastMessageAt);
        top.append(av, meta, tm);
        top.addEventListener("click", () => openChat(reqContact.uid));

        const actions = document.createElement("div");
        actions.className = "request-card-actions";
        const accBtn = document.createElement("button");
        accBtn.type = "button";
        accBtn.className = "btn btn-primary btn-sm";
        accBtn.textContent = "Accept";
        accBtn.addEventListener("click", async () => {
          accBtn.disabled = true;
          await acceptMessageRequest(reqContact.uid);
        });
        const decBtn = document.createElement("button");
        decBtn.type = "button";
        decBtn.className = "btn btn-secondary btn-sm";
        decBtn.textContent = "Decline";
        decBtn.addEventListener("click", async () => {
          decBtn.disabled = true;
          await declineMessageRequest(reqContact.uid);
        });
        actions.append(accBtn, decBtn);

        card.append(top, actions);
        els.chatList.appendChild(card);
      }
      return;
    }

    // Sent tab
    if (outgoingRequests.length === 0) {
      const emptySent = document.createElement("div");
      emptySent.className = "archive-empty-card";
      emptySent.innerHTML = `<div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">No sent requests</div><div style="font-size:12.5px;color:var(--text-secondary);">Search any @username above to send a 1-tap message request.</div>`;
      els.chatList.appendChild(emptySent);
      return;
    }
    outgoingRequests.sort((a, b) => (b.requestSentAt || b.lastMessageAt || 0) - (a.requestSentAt || a.lastMessageAt || 0));
    for (const outContact of outgoingRequests) {
      const card = document.createElement("div");
      card.className = "request-card-item";

      const top = document.createElement("div");
      top.className = "request-card-top";
      const av = document.createElement("div");
      av.className = "avatar";
      setAvatar(av, outContact);
      const meta = document.createElement("div");
      meta.style.cssText = "flex:1;min-width:0;";
      const nm = document.createElement("div");
      nm.className = "chat-item-name";
      nm.textContent = getContactDisplayName(outContact);
      const sub = document.createElement("div");
      sub.className = "chat-item-preview";
      sub.textContent = `@${outContact.username} · Waiting for acceptance`;
      meta.append(nm, sub);
      const tm = document.createElement("span");
      tm.className = "chat-item-time";
      tm.textContent = formatTime(outContact.requestSentAt || outContact.lastMessageAt);
      top.append(av, meta, tm);
      top.addEventListener("click", () => openChat(outContact.uid));

      const actions = document.createElement("div");
      actions.className = "request-card-actions";
      const resendBtn = document.createElement("button");
      resendBtn.type = "button";
      resendBtn.className = "btn btn-primary btn-sm";
      resendBtn.textContent = "Resend";
      resendBtn.addEventListener("click", async () => {
        resendBtn.disabled = true;
        await sendMessageRequest(outContact.uid);
        showToast(`Request resent to ${getContactDisplayName(outContact)}!`);
        resendBtn.disabled = false;
      });
      const canBtn = document.createElement("button");
      canBtn.type = "button";
      canBtn.className = "btn btn-secondary btn-sm";
      canBtn.textContent = "Cancel";
      canBtn.addEventListener("click", async () => {
        canBtn.disabled = true;
        await cancelMessageRequest(outContact.uid);
      });
      actions.append(resendBtn, canBtn);

      card.append(top, actions);
      els.chatList.appendChild(card);
    }
    return;
  }

  // Sync top-header Message Requests icon & unread badge
  const hdrReqBtn = $("btn-header-requests");
  const hdrReqBadge = $("header-requests-badge");
  if (hdrReqBtn) {
    hdrReqBtn.classList.toggle("hidden", state.mode === "guest");
    hdrReqBtn.classList.toggle("active", Boolean(state.showRequests));
  }
  if (hdrReqBadge) {
    hdrReqBadge.textContent = incomingReqCount > 99 ? "99+" : String(incomingReqCount);
    hdrReqBadge.classList.toggle("hidden", incomingReqCount <= 0);
  }

  // Compact inline Incoming Message Request banner at top of chat list so requests are never missed
  if (incomingReqCount > 0 && !state.showArchived && !filter) {
    const banner = document.createElement("div");
    banner.className = "incoming-req-banner";
    const firstSender = getContactDisplayName(incomingRequests[0]);
    const bannerTitle = incomingReqCount === 1
      ? "1 new message request"
      : `${incomingReqCount} new message requests`;
    const bannerSub = incomingReqCount === 1
      ? `${firstSender} wants to message you`
      : `${firstSender} and ${incomingReqCount - 1} other${incomingReqCount - 1 > 1 ? "s" : ""}`;
    banner.innerHTML = `
      <div class="incoming-req-banner-left">
        <span class="incoming-req-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><line x1="12" y1="8" x2="12" y2="12"></line><line x1="10" y1="10" x2="14" y2="10"></line></svg>
        </span>
        <div style="min-width:0;">
          <div class="incoming-req-title"></div>
          <div class="incoming-req-sub"></div>
        </div>
      </div>
      <span class="incoming-req-cta">View ›</span>
    `;
    banner.querySelector(".incoming-req-title").textContent = bannerTitle;
    banner.querySelector(".incoming-req-sub").textContent = bannerSub;
    banner.addEventListener("click", async () => {
      state.showArchived = false;
      state.showRequests = true;
      state.requestTab = "incoming";
      renderChatList();
      if (typeof window.pollInboxNow === "function") await window.pollInboxNow();
      await refreshContacts();
    });
    els.chatList.appendChild(banner);
  }

  let list = state.contacts.filter((c) => {
    if (c.requestStatus === "incoming_pending" || c.requestStatus === "none") return false;
    return state.showArchived ? Boolean(c.archived) : !c.archived;
  });

  if (filter) {
    list = state.contacts.filter(
      (c) =>
        (c.username || "").toLowerCase().includes(filter) ||
        (c.displayName || "").toLowerCase().includes(filter)
    );
  }

  list.sort((a, b) => {
    if (a.uid === SAVED_CHAT_UID) return -1;
    if (b.uid === SAVED_CHAT_UID) return 1;
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return (b.lastMessageAt || 0) - (a.lastMessageAt || 0);
  });

  if (list.length === 0) {
    if (state.showArchived && !filter) {
      const card = document.createElement("div");
      card.className = "archive-empty-card";
      card.innerHTML = `
        <div class="archive-empty-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <rect x="2" y="4" width="20" height="4" rx="1"></rect>
            <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"></path>
            <line x1="10" y1="13" x2="14" y2="13"></line>
          </svg>
        </div>
        <div class="archive-empty-title">No archived chats</div>
        <div class="archive-empty-sub">All your conversations are back in your main inbox.</div>
      `;
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "btn btn-primary btn-sm";
      backBtn.style.marginTop = "4px";
      backBtn.textContent = "← Back to All Chats";
      backBtn.addEventListener("click", () => {
        state.showArchived = false;
        if (!state.archivePinned) state.archiveRevealed = false;
        renderChatList();
      });
      card.appendChild(backBtn);
      els.chatList.appendChild(card);
      return;
    }
    const empty = document.createElement("div");
    empty.style.cssText = "padding: 28px 14px; text-align: center; font-size: 13px; color: var(--text-muted); line-height: 1.5;";
    empty.textContent = filter
      ? `No local chats match "${filter}". Press Enter or click Find to search @${filter}.`
      : "No conversations yet. Search a @username above to start chatting.";
    els.chatList.appendChild(empty);
    return;
  }

  // Telegram-style Archived Chats Box Row at top of main inbox
  if (!state.showArchived && !filter && archivedCount > 0 && (state.archivePinned || state.archiveRevealed)) {
    const archRow = document.createElement("div");
    archRow.id = "archive-folder-row";
    archRow.className = "chat-card-row archive-folder-row" + (state.archiveJustUpdated ? " archive-box-receive" : "");
    archRow.setAttribute("role", "listitem");
    state.archiveJustUpdated = false;

    const archBtn = document.createElement("button");
    archBtn.type = "button";
    archBtn.className = "chat-item";

    const archAv = document.createElement("div");
    archAv.className = "archive-folder-avatar";
    archAv.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8"></path><rect x="1" y="3" width="22" height="5" rx="1.5"></rect><path d="M10 12h4"></path><path d="M12 12v5"></path><polyline points="9.5 14.5 12 17 14.5 14.5"></polyline></svg>`;

    const archBody = document.createElement("div");
    archBody.className = "chat-item-body";
    archBody.style.justifyContent = "center";

    const archTop = document.createElement("div");
    archTop.className = "chat-item-top";

    const archNameWrap = document.createElement("div");
    archNameWrap.className = "chat-item-name-wrap";

    const archName = document.createElement("span");
    archName.className = "chat-item-name";
    archName.textContent = "Archived Chats";
    archNameWrap.appendChild(archName);

    if (state.archivePinned) {
      const pinIcon = document.createElement("span");
      pinIcon.className = "chat-badge-pin";
      pinIcon.title = "Pinned to chat list";
      pinIcon.innerHTML = `<svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 3a1 1 0 0 1 .7.29l4 4a1 1 0 0 1-.16 1.54l-3.7 2.47-.42 3.36a1 1 0 0 1-1.7.58L11.5 12l-5.79 5.79a1 1 0 0 1-1.42-1.42L10.08 10.6 6.84 7.36a1 1 0 0 1 .58-1.7l3.36-.42 2.47-3.7A1 1 0 0 1 14 1.1a1 1 0 0 1 .7.29L16 3z"/></svg>`;
      archNameWrap.appendChild(pinIcon);
    }

    const totalArchUnread = archivedContacts.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
    const countPill = document.createElement("span");
    countPill.className = "archive-count-pill" + (totalArchUnread > 0 ? " has-unread" : "");
    countPill.textContent = String(archivedCount);

    archTop.append(archNameWrap, countPill);
    archBody.append(archTop);
    archBtn.append(archAv, archBody);
    archRow.append(archBtn);

    // Tap to open Archived Chats; long-press or right-click to Pin/Hide
    let archPressTimer = null;
    let archLongPressed = false;
    let archStartX = 0;
    let archStartY = 0;

    archRow.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      archLongPressed = false;
      archStartX = e.clientX;
      archStartY = e.clientY;
      clearTimeout(archPressTimer);
      archPressTimer = setTimeout(() => {
        archLongPressed = true;
        gentleHaptic();
        openArchiveFolderModal();
      }, 420);
    });
    archRow.addEventListener("pointermove", (e) => {
      if (Math.abs(e.clientX - archStartX) > 10 || Math.abs(e.clientY - archStartY) > 10) {
        clearTimeout(archPressTimer);
      }
    });
    archRow.addEventListener("pointerup", () => clearTimeout(archPressTimer));
    archRow.addEventListener("pointercancel", () => clearTimeout(archPressTimer));
    archRow.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      clearTimeout(archPressTimer);
      openArchiveFolderModal();
    });
    archRow.addEventListener("click", () => {
      if (archLongPressed) {
        archLongPressed = false;
        return;
      }
      state.showArchived = true;
      renderChatList();
    });

    els.chatList.appendChild(archRow);
  }

  const chatListFrag = document.createDocumentFragment();
  for (const contact of list) {
    const isDeletedAcct = !(contact.isGroup || String(contact.uid || "").startsWith("grp_")) && Boolean(contact.deletedAccount);
    const row = document.createElement("div");
    row.className = "chat-card-row" + (contact.uid === state.activeChatUid ? " active" : "") + (isDeletedAcct ? " is-deleted" : "");
    row.dataset.chatUid = contact.uid;
    row.setAttribute("role", "listitem");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chat-item";

    const avWrap = document.createElement("div");
    avWrap.className = "avatar-wrap";

    const av = document.createElement("div");
    av.className = "avatar" + (isDeletedAcct ? " avatar-deleted" : "");
    setAvatar(av, contact);
    avWrap.appendChild(av);

    const pres = isActiveStatusEnabled() ? state.presenceMap.get(contact.uid) : null;
    if (isDeletedAcct) {
      const delAvBadge = document.createElement("span");
      delAvBadge.className = "deleted-avatar-badge";
      delAvBadge.title = "Deleted Account";
      delAvBadge.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
      avWrap.appendChild(delAvBadge);
    } else if (contact.uid !== SAVED_CHAT_UID && isActiveStatusEnabled() && !(pres && pres.hidden)) {
      if (typeof isPeerEffectivelyOnline === "function" ? isPeerEffectivelyOnline(contact.uid) : Boolean(pres && pres.online)) {
        const dot = document.createElement("span");
        dot.className = "online-dot presence-anim-in";
        dot.title = "Online";
        avWrap.appendChild(dot);
      } else if (pres && pres.lastSeen) {
        const compactAgo = formatCompactOfflineTime(pres.lastSeen);
        if (compactAgo) {
          const offBadge = document.createElement("span");
          offBadge.className = "offline-time-badge presence-anim-in";
          offBadge.title = `Active ${compactAgo} ago`;
          offBadge.textContent = compactAgo;
          avWrap.appendChild(offBadge);
        }
      }
    }

    const body = document.createElement("div");
    body.className = "chat-item-body";

    const top = document.createElement("div");
    top.className = "chat-item-top";

    const nameWrap = document.createElement("div");
    nameWrap.className = "chat-item-name-wrap";

    const nameEl = document.createElement("span");
    nameEl.className = "chat-item-name";
    nameEl.textContent = getContactDisplayName(contact);
    nameWrap.appendChild(nameEl);
    if (typeof window.appendBadgesToChatListRow === "function" && contact.uid !== SAVED_CHAT_UID) {
      window.appendBadgesToChatListRow(nameWrap, avWrap.querySelector(".avatar"), contact.uid);
    }
    if (window.NiribiliCall && typeof window.NiribiliCall.hasOpenRoom === "function" && window.NiribiliCall.hasOpenRoom(contact.uid)) {
      const roomPill = document.createElement("span");
      roomPill.className = "nb-chat-room-pill";
      roomPill.textContent = "Voice Room";
      roomPill.title = "Voice Room is live — open chat to join";
      nameWrap.appendChild(roomPill);
    }

    if (isDeletedAcct) {
      const delPill = document.createElement("span");
      delPill.className = "deleted-acct-pill";
      delPill.textContent = "Deleted Account";
      nameWrap.appendChild(delPill);
    } else if (contact.requestStatus === "outgoing_pending") {
      const reqPill = document.createElement("span");
      reqPill.className = "request-pending-pill";
      reqPill.textContent = "Requested";
      nameWrap.appendChild(reqPill);
    }

    if (contact.pinned) {
      const pinIcon = document.createElement("span");
      pinIcon.className = "chat-flag-icon pin";
      pinIcon.title = "Pinned";
      pinIcon.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="transform: rotate(30deg);"><path d="M16 3a1 1 0 0 1 1 1v1.2l-1.5 1.5v4.3l2.1 2.1a1 1 0 0 1-.7 1.7H13v5.7a1 1 0 1 1-2 0V14.8H7.1a1 1 0 0 1-.7-1.7L8.5 11V6.7L7 5.2V4a1 1 0 0 1 1-1h8z"/></svg>`;
      nameWrap.appendChild(pinIcon);
    }

    if (contact.muted) {
      const muteIcon = document.createElement("span");
      muteIcon.className = "chat-flag-icon";
      muteIcon.title = "Muted";
      muteIcon.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path><line x1="3" y1="3" x2="21" y2="21"></line></svg>`;
      nameWrap.appendChild(muteIcon);
    }

    const timeEl = document.createElement("span");
    timeEl.className = "chat-item-time";
    timeEl.textContent = formatTime(contact.lastMessageAt);

    top.append(nameWrap, timeEl);

    const bottom = document.createElement("div");
    bottom.className = "chat-item-bottom";

    const isGrpRow = Boolean(contact.isGroup || String(contact.uid || "").startsWith("grp_"));
    const grpActList = isGrpRow ? getGroupActivitySummary(contact.uid) : null;
    const listTypingVal = !isGrpRow && isPeerEffectivelyOnline(contact.uid) ? state.typingMap.get(contact.uid) : null;
    const isRecVoiceList = grpActList ? grpActList.mode === "recording" : (listTypingVal === "recording");
    const isTyping = grpActList ? grpActList.mode === "typing" : (Boolean(listTypingVal) && !isRecVoiceList);
    const draftText = (!grpActList && !listTypingVal && typeof window.getSmartDraftSync === "function")
      ? window.getSmartDraftSync(contact.uid)
      : "";
    const previewEl = document.createElement("span");
    previewEl.className = "chat-item-preview" + (isRecVoiceList ? " recording-text" : (isTyping ? " typing-text" : (draftText ? " has-draft" : "")));
    if (isRecVoiceList) {
      previewEl.textContent = grpActList ? grpActList.text : "recording audio...";
    } else if (isTyping) {
      previewEl.textContent = grpActList ? grpActList.text : "typing...";
    } else if (draftText) {
      const pill = document.createElement("span");
      pill.className = "draft-badge-pill";
      pill.textContent = "Draft";
      previewEl.appendChild(pill);
      const isLockedChat = Boolean(contact.locked || contact.isLocked);
      const flatDraft = isLockedChat ? "Locked draft" : draftText.replace(/\s+/g, " ").trim();
      appendTextWithCustomEmojis(previewEl, flatDraft);
    } else {
      if (typeof window.renderSmartPreviewText === "function") {
        window.renderSmartPreviewText(previewEl, formatSharedContactPreview(contact.lastMessage) || ("@" + contact.username));
      } else {
        appendTextWithCustomEmojis(previewEl, formatSharedContactPreview(contact.lastMessage) || ("@" + contact.username));
      }
    }

    bottom.appendChild(previewEl);

    if (contact.unreadCount > 0 && !isChatCurrentlyViewed(contact.uid)) {
      const badge = document.createElement("span");
      badge.className = "unread-badge" + (contact.muted ? " muted" : "");
      badge.textContent = contact.unreadCount > 99 ? "99+" : String(contact.unreadCount);
      bottom.appendChild(badge);
    } else if (
      contact.uid !== SAVED_CHAT_UID &&
      !draftText &&
      typeof window.getChatListOutStatus === "function"
    ) {
      const outSt = window.getChatListOutStatus(contact);
      if (outSt === "seen") {
        const seenPill = document.createElement("span");
        seenPill.className = "chat-seen-pill";
        seenPill.title = "Seen";
        const miniAv = document.createElement("span");
        miniAv.className = "chat-seen-mini-av";
        if (contact.photoURL) {
          const img = document.createElement("img");
          img.src = contact.photoURL;
          img.alt = "";
          img.loading = "lazy";
          miniAv.appendChild(img);
        } else {
          miniAv.textContent = (getContactDisplayName(contact) || "?").charAt(0).toUpperCase();
        }
        const lbl = document.createElement("span");
        lbl.textContent = "Seen";
        seenPill.append(miniAv, lbl);
        bottom.appendChild(seenPill);
      } else if (outSt === "delivered") {
        const tick = document.createElement("span");
        tick.className = "chat-status-tick";
        tick.title = "Delivered";
        tick.innerHTML = `<svg width="18" height="13" viewBox="0 0 26 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible"><path d="M2 8.5L6.3 12.8L14.7 3.2"/><path d="M9.2 8.5L13.5 12.8L22.5 3.2"/></svg>`;
        bottom.appendChild(tick);
      } else if (outSt === "sent") {
        const tick = document.createElement("span");
        tick.className = "chat-status-tick";
        tick.title = "Sent";
        tick.innerHTML = `<svg width="14" height="13" viewBox="0 0 18 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible"><path d="M2.5 8.5L6.8 12.8L15.5 3.2"/></svg>`;
        bottom.appendChild(tick);
      }
    }

    body.append(top, bottom);
    btn.append(avWrap, body);

    // Long-press & right-click on chat row opens the sleek floating dock (no 3-dot clutter)
    let holdTimer = null;
    let heldTriggered = false;
    let startX = 0;
    let startY = 0;

    btn.addEventListener("pointerdown", (e) => {
      if (e.button === 2) return;
      heldTriggered = false;
      startX = e.clientX;
      startY = e.clientY;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        heldTriggered = true;
        if (navigator.vibrate) { try { navigator.vibrate(14); } catch (_) {} }
        openChatActionsModal(contact.uid);
      }, 420);
    });
    btn.addEventListener("pointermove", (e) => {
      if (holdTimer && (Math.abs(e.clientX - startX) > 10 || Math.abs(e.clientY - startY) > 10)) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    });
    const cancelHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };
    btn.addEventListener("pointerup", cancelHold);
    btn.addEventListener("pointercancel", cancelHold);
    btn.addEventListener("pointerleave", cancelHold);
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      cancelHold();
      openChatActionsModal(contact.uid);
    });
    btn.addEventListener("click", () => {
      if (heldTriggered) {
        heldTriggered = false;
        return;
      }
      openChat(contact.uid);
    });

    if (state.showArchived && contact.archived) {
      row.classList.add("swipe-unarchive-wrap");

      const bg = document.createElement("div");
      bg.className = "swipe-unarchive-bg";
      bg.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V7"></path><polyline points="7 12 12 7 17 12"></polyline></svg><span class="swipe-unarchive-label">Unarchive</span>`;

      const fg = document.createElement("div");
      fg.className = "swipe-unarchive-fg";
      fg.appendChild(btn);

      row.append(bg, fg);

      // Swipe-Left gesture (touch + mouse drag) to Unarchive cleanly
      let swStartX = 0;
      let swStartY = 0;
      let swDx = 0;
      let swActive = false;
      let swLockedAxis = null;
      let swCrossed = false;
      const SWIPE_THRESHOLD = 78;
      const labelSpan = bg.querySelector(".swipe-unarchive-label");

      const onSwipeStart = (x, y) => {
        swStartX = x;
        swStartY = y;
        swDx = 0;
        swActive = true;
        swLockedAxis = null;
        swCrossed = false;
      };

      const onSwipeMove = (x, y, preventFn) => {
        if (!swActive) return;
        const dx = x - swStartX;
        const dy = y - swStartY;
        if (!swLockedAxis) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          swLockedAxis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        }
        if (swLockedAxis !== "x") return;
        if (dx >= 0) {
          swDx = 0;
          fg.style.transform = "translateX(0px)";
          row.classList.remove("swiping", "swipe-ready");
          return;
        }
        if (preventFn) preventFn();
        clearTimeout(holdTimer);
        holdTimer = null;
        swDx = Math.max(-140, dx);
        row.classList.add("swiping");
        fg.style.transform = `translateX(${swDx}px)`;

        const ready = Math.abs(swDx) >= SWIPE_THRESHOLD;
        row.classList.toggle("swipe-ready", ready);
        if (labelSpan) labelSpan.textContent = ready ? "Release to unarchive" : "Unarchive";
        if (ready && !swCrossed) {
          swCrossed = true;
          gentleHaptic();
        } else if (!ready) {
          swCrossed = false;
        }
      };

      const onSwipeEnd = async () => {
        if (!swActive) return;
        swActive = false;
        const shouldCommit = swLockedAxis === "x" && Math.abs(swDx) >= SWIPE_THRESHOLD;
        if (shouldCommit) {
          heldTriggered = true;
          row.classList.remove("swiping");
          row.classList.add("swipe-committing");
          await new Promise((r) => setTimeout(r, 220));
          await toggleArchiveChat(contact.uid);
        } else {
          if (Math.abs(swDx) > 10) heldTriggered = true;
          row.classList.remove("swiping", "swipe-ready");
          fg.style.transform = "translateX(0px)";
        }
        swDx = 0;
        swLockedAxis = null;
      };

      fg.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) onSwipeStart(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      fg.addEventListener("touchmove", (e) => {
        if (swActive && e.touches.length === 1) {
          onSwipeMove(e.touches[0].clientX, e.touches[0].clientY, () => {
            if (e.cancelable) e.preventDefault();
          });
        }
      }, { passive: false });
      fg.addEventListener("touchend", onSwipeEnd);
      fg.addEventListener("touchcancel", onSwipeEnd);

      const onWinMouseMove = (e) => {
        if (swActive) onSwipeMove(e.clientX, e.clientY);
      };
      const onWinMouseUp = () => {
        window.removeEventListener("mousemove", onWinMouseMove);
        window.removeEventListener("mouseup", onWinMouseUp);
        if (swActive) onSwipeEnd();
      };
      fg.addEventListener("mousedown", (e) => {
        if (e.button === 0) {
          onSwipeStart(e.clientX, e.clientY);
          window.addEventListener("mousemove", onWinMouseMove);
          window.addEventListener("mouseup", onWinMouseUp);
        }
      });
    } else {
      row.append(btn);
    }
    chatListFrag.appendChild(row);
  }
  els.chatList.appendChild(chatListFrag);
}

let activeOpenChatToken = 0;
let chatStickToBottom = true;
let isProgrammaticChatScroll = false;
let lastObservedScrollHeight = 0;
let bottomPinSettleTimer = null;

function scrollMessagesToBottomImmediate() {
  if (!els.messagesContainer) return;
  isProgrammaticChatScroll = true;
  els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
  lastObservedScrollHeight = els.messagesContainer.scrollHeight;
  if (typeof updateScrollBottomBtn === "function") updateScrollBottomBtn();
  requestAnimationFrame(() => {
    isProgrammaticChatScroll = false;
  });
}

function pinMessagesToBottom(force = false) {
  if (!els.messagesContainer) return;
  if (force) chatStickToBottom = true;
  if (!chatStickToBottom) return;
  scrollMessagesToBottomImmediate();
  if (typeof window.syncScheduledBarForActiveChat === "function") window.syncScheduledBarForActiveChat();
  if (typeof window.consumePendingWordEffectForChat === "function") window.consumePendingWordEffectForChat(state.activeChatUid);
  requestAnimationFrame(() => {
    if (chatStickToBottom) scrollMessagesToBottomImmediate();
  });
  if (bottomPinSettleTimer) clearTimeout(bottomPinSettleTimer);
  bottomPinSettleTimer = setTimeout(() => {
    bottomPinSettleTimer = null;
    if (chatStickToBottom) scrollMessagesToBottomImmediate();
  }, 120);
}
window.pinChatMessagesToBottom = pinMessagesToBottom;

async function openChat(uid) {
  if (typeof hideComposerSuggestPopup === "function") hideComposerSuggestPopup();
  const openToken = ++activeOpenChatToken;
  const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
  const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;

  // Load contact + messages + custom theme ALL IN PARALLEL while still on chat list (ZERO black screen, ZERO delay)
  const memContact = state.contacts.find((c) => c.uid === uid) || null;
  const themePromise = (typeof window.ensureCustomChatThemeLoaded === "function")
    ? window.ensureCustomChatThemeLoaded(uid)
    : Promise.resolve();
  const [contact, msgs] = await Promise.all([
    memContact ? Promise.resolve(memContact) : db.contacts.get(uid),
    db.messages
      .where("[chatUid+timestamp]")
      .between([uid, minKey], [uid, maxKey])
      .toArray()
      .catch(() => db.messages.where("chatUid").equals(uid).sortBy("timestamp")),
    themePromise
  ]);
  if (!contact || openToken !== activeOpenChatToken) return;
  state.chatRenderLimit = 60;

  // From here down is 100% SYNCHRONOUS (single atomic frame, zero flicker, zero black flash)
  if (typeof window.flushSmartDraftNow === "function" && state.activeChatUid && state.activeChatUid !== uid) {
    window.flushSmartDraftNow(state.activeChatUid);
  }
  clearMyTyping();
  cancelEditingMessage();
  cancelReplyingToMessage();
  closePeerProfilePage();
  closeInChatSearch();
  state.savedFilterUid = "all";
  state.activeChatUid = uid;
  if (typeof window.hideInChatIncomingBanner === "function") window.hideInChatIncomingBanner(true);
  if (typeof window.updateBackUnreadBadge === "function") window.updateBackUnreadBadge();
  if (typeof window.restoreSmartDraftToComposer === "function") {
    window.restoreSmartDraftToComposer(uid);
  }
  if (typeof window.syncScheduledBarForActiveChat === "function") {
    window.syncScheduledBarForActiveChat();
  }
  chatStickToBottom = true;

  if (els.pinnedMsgBanner) els.pinnedMsgBanner.classList.add("hidden");
  if (window.NiribiliCall && typeof window.NiribiliCall.syncCallHeaderButton === "function") {
    window.NiribiliCall.syncCallHeaderButton(contact);
  }
  setAvatar(els.peerAvatar, contact);
  if (typeof window.applyUserBadgesToElement === "function") {
    window.applyUserBadgesToElement(els.peerName, getContactDisplayName(contact), contact.uid, { showRole: false, avatarEl: els.peerAvatar });
  } else {
    els.peerName.textContent = getContactDisplayName(contact);
  }
  applyChatBubbleTheme(contact.chatTheme);
  syncBlockedComposerUI(contact);
  if (typeof window.syncNewYear2027BarForActiveChat === "function") window.syncNewYear2027BarForActiveChat();
  updateActivePeerStatus();

  state.messages = msgs;
  renderMessages({ forceScroll: true });

  els.emptyChatState.classList.add("hidden");
  els.activeChat.style.visibility = "";
  els.activeChat.classList.remove("hidden");
  els.viewApp.setAttribute("data-mobile-view", "chat");
  scrollMessagesToBottomImmediate();

  try {
    if (window.history.state && window.history.state.niribiliView === "chat") {
      window.history.replaceState({ niribiliView: "chat", chatUid: uid }, "", window.location.pathname + window.location.search);
    } else {
      window.history.pushState({ niribiliView: "chat", chatUid: uid }, "", window.location.pathname + window.location.search);
    }
  } catch {}

  // Background non-blocking housekeeping (never delays opening the chat)
  if (isChatCurrentlyViewed(uid)) {
    clearChatOsNotifications(uid);
    if (contact.unreadCount > 0) {
      contact.unreadCount = 0;
      db.contacts.update(uid, { unreadCount: 0 }).catch(() => {});
    }
  }
  const isOpeningGroup = Boolean(contact.isGroup || String(uid || "").startsWith("grp_"));
  if (isOpeningGroup && contact.deletedAccount) {
    contact.deletedAccount = false;
    contact.deletedAt = null;
    db.contacts.update(uid, { deletedAccount: false, deletedAt: null }).catch(() => {});
    syncBlockedComposerUI(contact);
  }
  const isOfficialNy = uid === "__ny2027_official__";
  if (!isOpeningGroup && !isOfficialNy && uid !== SAVED_CHAT_UID && state.mode === "firebase") {
    fetchPeerE2eePubKey(uid).catch(() => {});
  }
  scheduleRefreshContacts();
  if (!isOpeningGroup && !isOfficialNy && state.mode === "firebase" && state.firebase && uid && uid !== SAVED_CHAT_UID && !String(uid).startsWith("demo_")) {
    state.firebase.get(state.firebase.ref(state.firebase.rtdb, `users/${uid}`)).then(async (snap) => {
      const c = await db.contacts.get(uid);
      if (!c) return;
      const rawVal = snap.exists() ? (snap.val() || {}) : null;
      if (!snap.exists() || rawVal.deleted === true) {
        const remoteDelAt = (rawVal && rawVal.deletedAt) ? Number(rawVal.deletedAt) : null;
        const nextDelAt = remoteDelAt || c.deletedAt || Date.now();
        if (!c.deletedAccount || c.deletedAt !== nextDelAt) {
          await db.contacts.update(uid, { deletedAccount: true, deletedAt: nextDelAt });
          await refreshContacts();
          if (state.activeChatUid === uid) {
            const updated = await db.contacts.get(uid);
            syncBlockedComposerUI(updated);
            updateActivePeerStatus();
            await refreshPeerProfilePage();
          }
        }
        return;
      }
      const u = rawVal;
      const needsUpdate = c.deletedAccount || (u.photoURL && u.photoURL !== c.photoURL) || (u.displayName && u.displayName !== c.displayName) || (u.username && u.username !== c.username);
      if (needsUpdate) {
        await db.contacts.update(uid, {
          deletedAccount: false,
          photoURL: u.photoURL !== undefined ? u.photoURL : (c.photoURL || ""),
          displayName: u.displayName || c.displayName,
          username: u.username || c.username
        });
        await refreshContacts();
        if (state.activeChatUid === uid) {
          const updated = await db.contacts.get(uid);
          if (updated) {
            setAvatar(els.peerAvatar, updated);
            if (typeof window.applyUserBadgesToElement === "function") {
              window.applyUserBadgesToElement(els.peerName, getContactDisplayName(updated), updated.uid, { showRole: false, avatarEl: els.peerAvatar });
            } else {
              els.peerName.textContent = getContactDisplayName(updated);
            }
            syncBlockedComposerUI(updated);
            updateActivePeerStatus();
            await refreshPeerProfilePage();
          }
        }
      }
    }).catch(() => {});
  }
  if (!isOfficialNy) {
    await sendSeenReceiptsForChat(uid);
  }
}

async function loadMessages(chatUid, opts = {}) {
  const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
  const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
  const msgs = await db.messages
    .where("[chatUid+timestamp]")
    .between([chatUid, minKey], [chatUid, maxKey])
    .toArray();

  if (opts && opts.token && opts.token !== activeOpenChatToken) return;
  if (state.activeChatUid !== chatUid) return;

  msgs.sort((a, b) => (Number(a && a.timestamp) || 0) - (Number(b && b.timestamp) || 0) || (Number(a && a.id) || 0) - (Number(b && b.id) || 0));
  state.messages = msgs;
  renderMessages({ forceScroll: Boolean(opts && opts.forceScroll) });
  if (msgs.length > 0 && chatUid !== SAVED_CHAT_UID) {
    const lastMsg = msgs[msgs.length - 1];
    const curC = Array.isArray(state.contacts) ? state.contacts.find((x) => x && x.uid === chatUid) : null;
    const isLastMine = Boolean(state.user && lastMsg && lastMsg.senderUid === state.user.uid);
    const keepReactionPreview = Boolean(curC && curC.lastPreviewIsReaction && Number(curC.lastMessageAt || 0) >= Number(lastMsg && lastMsg.timestamp || 0));
    if (curC && !keepReactionPreview && lastMsg && (Boolean(curC.lastMsgFromMe) !== isLastMine || Number(curC.lastMessageAt || 0) !== Number(lastMsg.timestamp || 0))) {
      syncContactLastMessage(chatUid).then(() => scheduleRefreshContacts()).catch(() => {});
    }
  }
}

// Attach Single-Tap (peer's msg -> reactions), Swipe-to-Reply (drag horizontally), and Long-Press / Right-Click
function attachBubbleInteractions(bubbleEl, wrapEl, hintEl, msg, isOut) {
  let pressTimer = null;
  let longPressFired = false;
  let swipeFired = false;
  let dragging = false;
  let hapticTriggered = false;
  let startX = 0;
  let startY = 0;
  let currentDx = 0;
  const SWIPE_THRESHOLD = 44;

  const clearPress = () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  };

  const resetSwipeVisual = () => {
    dragging = false;
    currentDx = 0;
    hapticTriggered = false;
    wrapEl.classList.remove("swiping");
    wrapEl.classList.add("swipe-snap");
    wrapEl.style.transform = "";
    if (hintEl) {
      hintEl.style.opacity = "0";
      hintEl.style.transform = "scale(0.6)";
      hintEl.classList.remove("ready");
    }
  };

  bubbleEl.addEventListener("pointerdown", (e) => {
    if (e.button === 2) return;
    longPressFired = false;
    swipeFired = false;
    dragging = !msg.unsent;
    hapticTriggered = false;
    startX = e.clientX;
    startY = e.clientY;
    currentDx = 0;
    wrapEl.classList.remove("swipe-snap");
    clearPress();
    pressTimer = setTimeout(() => {
      pressTimer = null;
      dragging = false;
      longPressFired = true;
      gentleHaptic();
      openFloatingReactionBar(msg, bubbleEl, true, isOut);
    }, 420);
  });

  bubbleEl.addEventListener("pointermove", (e) => {
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (pressTimer && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      clearPress();
    }

    if (!dragging || msg.unsent) return;
    if (Math.abs(dy) > 26 && Math.abs(dx) < 16) {
      resetSwipeVisual();
      return;
    }

    // Incoming messages swipe right (+dx); outgoing messages swipe left (-dx)
    const dirMatch = isOut ? dx < -8 : dx > 8;
    if (!dirMatch) return;

    wrapEl.classList.add("swiping");
    const mag = Math.min(Math.abs(dx), 68);
    currentDx = isOut ? -mag : mag;
    wrapEl.style.transform = `translateX(${currentDx}px)`;

    if (hintEl) {
      const progress = Math.min(mag / SWIPE_THRESHOLD, 1);
      hintEl.style.opacity = String(progress);
      hintEl.style.transform = `scale(${0.65 + progress * 0.4})`;
      hintEl.classList.toggle("ready", mag >= SWIPE_THRESHOLD);
    }

    if (mag >= SWIPE_THRESHOLD && !hapticTriggered) {
      hapticTriggered = true;
      gentleHaptic();
    }
  });

  const finishPointer = () => {
    clearPress();
    const shouldReply = dragging && Math.abs(currentDx) >= SWIPE_THRESHOLD;
    if (Math.abs(currentDx) > 10) swipeFired = true;
    resetSwipeVisual();
    if (shouldReply) {
      startReplyingToMessage(msg);
    }
  };

  bubbleEl.addEventListener("pointerup", finishPointer);
  bubbleEl.addEventListener("pointercancel", () => { clearPress(); resetSwipeVisual(); });
  bubbleEl.addEventListener("pointerleave", () => {
    if (dragging && Math.abs(currentDx) > 0) finishPointer();
    else clearPress();
  });

  let grpTapCount = 0;
  let grpTapTimer = null;
  const isGrpBubble = String(msg.chatUid || state.activeChatUid || "").startsWith("grp_");

  bubbleEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (longPressFired || swipeFired) {
      longPressFired = false;
      swipeFired = false;
      grpTapCount = 0;
      return;
    }
    if (isGrpBubble && !msg.unsent) {
      grpTapCount += 1;
      if (grpTapTimer) clearTimeout(grpTapTimer);
      if (grpTapCount >= 3) {
        grpTapCount = 0;
        grpTapTimer = null;
        closeFloatingReactionBar();
        gentleHaptic();
        if (window.NiribiliGroups && typeof window.NiribiliGroups.openSeenInfoModal === "function") {
          window.NiribiliGroups.openSeenInfoModal(msg.chatUid || state.activeChatUid, msg);
        }
        return;
      }
      grpTapTimer = setTimeout(() => {
        grpTapCount = 0;
        grpTapTimer = null;
      }, 420);
    }
    if (!isOut && !msg.unsent) {
      openFloatingReactionBar(msg, bubbleEl, false, false);
      return;
    }
    if (isOut && !msg.unsent) {
      if (e.target && e.target.closest && e.target.closest("a, button, audio, video, .chat-img-wrap, .msg-reply-thread")) {
        return;
      }
      openMessageSeenPopup(msg, bubbleEl);
    }
  });

  bubbleEl.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    closeMessageSeenPopup();
    openFloatingReactionBar(msg, bubbleEl, true, isOut);
  });
}

/* =========================================================================
   SINGLE-TAP MESSAGE SEEN TIMESTAMP POPUP
   ========================================================================= */
let _nbSeenPopupEl = null;
let _nbSeenPopupAnchorId = null;

function formatSeenPopupDateTime(ts) {
  const n = Number(ts || 0);
  if (!n || !Number.isFinite(n)) return "";
  const d = new Date(n);
  const now = new Date();
  const timeStr = typeof formatTime === "function"
    ? formatTime(n)
    : d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  if (sameDay) return `Today, ${timeStr}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const isYest = d.getFullYear() === yest.getFullYear() && d.getMonth() === yest.getMonth() && d.getDate() === yest.getDate();
  if (isYest) return `Yesterday, ${timeStr}`;
  const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateStr}, ${timeStr}`;
}

function closeMessageSeenPopup() {
  _nbSeenPopupAnchorId = null;
  if (_nbSeenPopupEl) {
    _nbSeenPopupEl.classList.add("hidden");
  }
}

async function openMessageSeenPopup(msg, bubbleEl) {
  if (!msg || !bubbleEl) return;
  const msgKey = msg.clientMsgId || String(msg.id || msg.timestamp || "");
  if (_nbSeenPopupEl && !_nbSeenPopupEl.classList.contains("hidden") && _nbSeenPopupAnchorId === msgKey) {
    closeMessageSeenPopup();
    return;
  }

  closeFloatingReactionBar();

  // Pull freshest message data from memory or DB so live receipts always reflect immediately
  let latest = msg;
  if (msg.clientMsgId && Array.isArray(state.messages)) {
    const mem = state.messages.find((m) => m && m.clientMsgId === msg.clientMsgId);
    if (mem) latest = mem;
  }
  if (msg.clientMsgId && db && db.messages && !latest.seenAt) {
    try {
      const dbRec = await db.messages.where("clientMsgId").equals(msg.clientMsgId).first();
      if (dbRec) latest = dbRec;
    } catch {}
  }

  const rowEl = bubbleEl.closest ? bubbleEl.closest(".msg-row") : null;
  const status = (rowEl && rowEl.dataset && rowEl.dataset.msgStatus) || latest.status || "sent";
  const seenAt = Number((rowEl && rowEl.dataset && rowEl.dataset.seenAt) || latest.seenAt || 0);
  const deliveredAt = Number((rowEl && rowEl.dataset && rowEl.dataset.deliveredAt) || latest.deliveredAt || 0);
  const sentAt = Number(latest.timestamp || 0);
  const chatUid = latest.chatUid || state.activeChatUid || "";
  const isGrp = String(chatUid).startsWith("grp_");
  const isSaved = chatUid === SAVED_CHAT_UID;

  if (!_nbSeenPopupEl) {
    _nbSeenPopupEl = document.createElement("div");
    _nbSeenPopupEl.id = "nb-seen-popup";
    _nbSeenPopupEl.className = "nb-seen-popup hidden";
    _nbSeenPopupEl.setAttribute("role", "status");
    document.body.appendChild(_nbSeenPopupEl);

    document.addEventListener("click", (ev) => {
      if (!_nbSeenPopupEl || _nbSeenPopupEl.classList.contains("hidden")) return;
      if (_nbSeenPopupEl.contains(ev.target)) return;
      closeMessageSeenPopup();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") closeMessageSeenPopup();
    });
    if (els.messagesContainer) {
      els.messagesContainer.addEventListener("scroll", () => closeMessageSeenPopup(), { passive: true });
    }
  }

  const tickDoubleSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 12.5l5 5L17 7"></path><path d="M8.5 12.5l5 5L23 7"></path></svg>`;
  const tickSingleSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const clockSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>`;

  let primaryHtml = "";
  let secondaryHtml = "";

  if (isSaved) {
    primaryHtml = `<span class="nb-seen-pop-ico is-seen">${tickSingleSvg}</span><span class="nb-seen-pop-main">Saved · ${formatSeenPopupDateTime(sentAt) || "Just now"}</span>`;
  } else if (isGrp) {
    const seenList = Array.isArray(latest.seenBy) ? latest.seenBy : [];
    const seenCount = seenList.length;
    let latestGrpSeenTs = 0;
    for (const s of seenList) {
      const ts = typeof s === "object" && s ? Number(s.seenAt || 0) : 0;
      if (ts > latestGrpSeenTs) latestGrpSeenTs = ts;
    }
    const label = seenCount > 0
      ? `Seen by ${seenCount}${latestGrpSeenTs ? " · " + formatSeenPopupDateTime(latestGrpSeenTs) : ""}`
      : (status === "delivered" ? "Delivered · Not seen yet" : "Sent · Not seen yet");
    primaryHtml = `
      <span class="nb-seen-pop-ico ${seenCount > 0 ? "is-seen" : ""}">${seenCount > 0 ? tickDoubleSvg : tickSingleSvg}</span>
      <span class="nb-seen-pop-main">${label}</span>
      <button type="button" class="nb-seen-pop-grp-btn" id="btn-nb-seen-grp-info">Details ›</button>
    `;
    if (sentAt) {
      secondaryHtml = `<div class="nb-seen-pop-sub">Sent · ${formatSeenPopupDateTime(sentAt)}</div>`;
    }
  } else if (status === "seen") {
    const seenText = seenAt ? `Seen · ${formatSeenPopupDateTime(seenAt)}` : "Seen";
    primaryHtml = `<span class="nb-seen-pop-ico is-seen">${tickDoubleSvg}</span><span class="nb-seen-pop-main">${seenText}</span>`;
    if (sentAt) {
      secondaryHtml = `<div class="nb-seen-pop-sub">Sent · ${formatSeenPopupDateTime(sentAt)}</div>`;
    }
  } else if (status === "delivered") {
    const delText = deliveredAt ? `Delivered · ${formatSeenPopupDateTime(deliveredAt)}` : "Delivered · Not seen yet";
    primaryHtml = `<span class="nb-seen-pop-ico is-delivered">${tickDoubleSvg}</span><span class="nb-seen-pop-main">${delText}</span>`;
    if (sentAt) {
      secondaryHtml = `<div class="nb-seen-pop-sub">Sent · ${formatSeenPopupDateTime(sentAt)} · Not seen yet</div>`;
    }
  } else if (status === "sending") {
    primaryHtml = `<span class="nb-seen-pop-ico">${clockSvg}</span><span class="nb-seen-pop-main">Sending…</span>`;
  } else if (status === "failed") {
    primaryHtml = `<span class="nb-seen-pop-ico is-failed">!</span><span class="nb-seen-pop-main">Failed to send</span>`;
  } else {
    primaryHtml = `<span class="nb-seen-pop-ico">${tickSingleSvg}</span><span class="nb-seen-pop-main">Sent · ${formatSeenPopupDateTime(sentAt) || "Just now"}</span>`;
    secondaryHtml = `<div class="nb-seen-pop-sub">Not seen yet</div>`;
  }

  _nbSeenPopupEl.innerHTML = `<div class="nb-seen-pop-row">${primaryHtml}</div>${secondaryHtml}`;
  _nbSeenPopupEl.classList.remove("hidden");
  _nbSeenPopupAnchorId = msgKey;

  const grpInfoBtn = _nbSeenPopupEl.querySelector("#btn-nb-seen-grp-info");
  if (grpInfoBtn) {
    grpInfoBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      closeMessageSeenPopup();
      if (window.NiribiliGroups && typeof window.NiribiliGroups.openSeenInfoModal === "function") {
        window.NiribiliGroups.openSeenInfoModal(chatUid, latest);
      }
    });
  }

  // Position cleanly above the tapped bubble (or below if near the top edge)
  const rect = bubbleEl.getBoundingClientRect();
  const popRect = _nbSeenPopupEl.getBoundingClientRect();
  const margin = 10;
  let top = rect.top - popRect.height - 8;
  if (top < 64) {
    top = rect.bottom + 8;
  }
  let left = rect.right - popRect.width;
  if (left < margin) left = margin;
  if (left + popRect.width > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - popRect.width - margin);
  }
  _nbSeenPopupEl.style.top = `${Math.round(top)}px`;
  _nbSeenPopupEl.style.left = `${Math.round(left)}px`;
}

const EMOJI_PACKS = {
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

let activeEmojiPack = "facebook";
try {
  const savedPack = localStorage.getItem("niribili_emoji_pack_v3");
  if (savedPack === "twemoji") activeEmojiPack = "twitter";
  else if (savedPack && EMOJI_PACKS[savedPack]) activeEmojiPack = savedPack;
} catch (_) {}

const emojiSegmenter = typeof Intl !== "undefined" && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : null;

function isEmojiGrapheme(seg) {
  if (!seg) return false;
  if (/^[0-9#*]$/.test(seg)) return false;
  return /\p{Extended_Pictographic}/u.test(seg) || /^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(seg);
}

function graphemeToCodepoints(seg, stripFe0f, upper, pad4) {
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

function createCustomEmojiNode(grapheme) {
  const pack = EMOJI_PACKS[activeEmojiPack] || EMOJI_PACKS.facebook;
  if (!pack.baseUrl) return document.createTextNode(grapheme);

  const strippedCode = graphemeToCodepoints(grapheme, true, pack.upper, pack.pad4);
  const fullCode = graphemeToCodepoints(grapheme, false, pack.upper, pack.pad4);
  const primaryCode = pack.ext === ".svg" ? strippedCode : fullCode;
  const altCode = primaryCode === strippedCode ? fullCode : strippedCode;

  const img = document.createElement("img");
  img.className = "custom-emoji";
  img.alt = grapheme;
  img.draggable = false;
  img.loading = "lazy";
  img.decoding = "async";
  img.src = `${pack.baseUrl}${primaryCode}${pack.ext}`;

  let triedAlt = false;
  img.onerror = () => {
    if (!triedAlt && altCode && altCode !== primaryCode) {
      triedAlt = true;
      img.src = `${pack.baseUrl}${altCode}${pack.ext}`;
      return;
    }
    img.replaceWith(document.createTextNode(grapheme));
  };
  return img;
}

function segmentString(str) {
  if (emojiSegmenter) {
    return Array.from(emojiSegmenter.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

function isEmojiOnlyMessage(text) {
  const trimmed = (text || "").trim();
  if (!trimmed || trimmed.length > 24) return false;
  const segs = segmentString(trimmed).filter((s) => s.trim().length > 0);
  if (segs.length === 0 || segs.length > 3) return false;
  return segs.every((seg) => /\p{Extended_Pictographic}/u.test(seg));
}

function appendTextWithCustomEmojis(container, text) {
  if (!text) return;
  if (activeEmojiPack === "native" || !/\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]/u.test(text)) {
    container.appendChild(document.createTextNode(text));
    return;
  }
  const segs = segmentString(text);
  let buf = "";
  for (const seg of segs) {
    if (isEmojiGrapheme(seg)) {
      if (buf) {
        container.appendChild(document.createTextNode(buf));
        buf = "";
      }
      container.appendChild(createCustomEmojiNode(seg));
    } else {
      buf += seg;
    }
  }
  if (buf) container.appendChild(document.createTextNode(buf));
}

function renderEmojiPackPreviewStrip() {
  const strip = $("settings-emoji-pack-preview");
  if (!strip) return;
  strip.innerHTML = "";
  ["😍", "😂", "🔥", "❤️", "🥰", "😎", "✨"].forEach((em) => {
    const span = document.createElement("span");
    appendTextWithCustomEmojis(span, em);
    strip.appendChild(span);
  });
}

let timeFormatHandlersBound = false;
function setActiveEmojiPack(packKey) {
  if (packKey === "twemoji") packKey = "twitter";
  if (!EMOJI_PACKS[packKey]) packKey = "facebook";
  activeEmojiPack = packKey;
  try { localStorage.setItem("niribili_emoji_pack_v3", packKey); } catch (_) {}
  const lbl = $("settings-emoji-pack-label");
  if (lbl) lbl.textContent = EMOJI_PACKS[packKey].label;
  if (!timeFormatHandlersBound) {
    timeFormatHandlersBound = true;
    document.querySelectorAll("[data-time-format]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fmt = btn.getAttribute("data-time-format");
        if (!fmt) return;
        applyTimeFormat(fmt);
        showToast(fmt === "24h" ? "Time format set to 24-hour." : "Time format set to 12-hour.");
      });
    });
  }
  updateTimeFormatUI();

  document.querySelectorAll("[data-emoji-pack]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-emoji-pack") === packKey);
  });
  renderEmojiPackPreviewStrip();
  if (typeof renderChatList === "function" && Array.isArray(state.contacts) && state.contacts.length > 0) {
    renderChatList();
  }
  if (state.activeChatUid) renderMessages();
}

function appendHighlightedText(container, text, query) {
  if (!query) {
    appendTextWithCustomEmojis(container, text);
    return;
  }
  const lower = text.toLowerCase();
  const qLower = query.toLowerCase();
  let cursor = 0;
  let idx = lower.indexOf(qLower, cursor);
  while (idx !== -1) {
    if (idx > cursor) {
      appendTextWithCustomEmojis(container, text.slice(cursor, idx));
    }
    const mark = document.createElement("mark");
    mark.className = "msg-search-mark";
    appendTextWithCustomEmojis(mark, text.slice(idx, idx + query.length));
    container.appendChild(mark);
    cursor = idx + query.length;
    idx = lower.indexOf(qLower, cursor);
  }
  if (cursor < text.length) {
    appendTextWithCustomEmojis(container, text.slice(cursor));
  }
}

const NB_CONTACT_SHARE_PREFIX = "[[nb_contact:";
const NB_CONTACT_SHARE_SUFFIX = "]]";

function encodeSharedContactMessage(userObj) {
  const safePhoto = (userObj.photoURL && /^https?:\/\//i.test(userObj.photoURL) && userObj.photoURL.length <= 500)
    ? userObj.photoURL
    : "";
  const payload = {
    uid: String(userObj.uid || ""),
    username: String(userObj.username || "").replace(/^@+/, "").toLowerCase(),
    displayName: String(userObj.displayName || userObj.username || "User").slice(0, 60),
    photoURL: safePhoto,
    bio: String(userObj.bio || "").trim().slice(0, 110)
  };
  return NB_CONTACT_SHARE_PREFIX + JSON.stringify(payload) + NB_CONTACT_SHARE_SUFFIX;
}

function parseSharedContactMessage(text) {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith(NB_CONTACT_SHARE_PREFIX) || !trimmed.endsWith(NB_CONTACT_SHARE_SUFFIX)) return null;
  try {
    const rawJson = trimmed.slice(NB_CONTACT_SHARE_PREFIX.length, -NB_CONTACT_SHARE_SUFFIX.length);
    const parsed = JSON.parse(rawJson);
    if (!parsed || !parsed.username) return null;
    return {
      uid: String(parsed.uid || ""),
      username: String(parsed.username).replace(/^@+/, "").toLowerCase(),
      displayName: String(parsed.displayName || parsed.username),
      photoURL: typeof parsed.photoURL === "string" ? parsed.photoURL : "",
      bio: typeof parsed.bio === "string" ? parsed.bio : ""
    };
  } catch {
    return null;
  }
}

function formatSharedContactPreview(text) {
  if (typeof text !== "string") return text;
  const prefixMatch = text.match(/^(You: |Note: )?(.*)$/s);
  const lead = prefixMatch ? (prefixMatch[1] || "") : "";
  const body = prefixMatch ? (prefixMatch[2] || "") : text;
  const parsed = parseSharedContactMessage(body);
  if (parsed) {
    return `${lead}👤 Contact: ${parsed.displayName} (@${parsed.username})`;
  }
  return text;
}

async function resolveUserForContactShare(rawHandle) {
  const handle = String(rawHandle || "").trim().toLowerCase().replace(/^@+/, "");
  if (!handle) return null;

  // 1. Own profile
  if (state.user && String(state.user.username || "").toLowerCase() === handle) {
    return {
      uid: state.user.uid,
      username: handle,
      displayName: state.user.displayName || handle,
      photoURL: state.user.photoURL || "",
      bio: state.user.bio || ""
    };
  }

  // 2. Local contacts
  const localContact = (state.contacts || []).find(
    (c) => c && !c.isGroup && String(c.username || "").toLowerCase() === handle
  );
  if (localContact) {
    return {
      uid: localContact.uid,
      username: handle,
      displayName: localContact.displayName || handle,
      photoURL: localContact.photoURL || "",
      bio: localContact.bio || ""
    };
  }

  // 3. Any group member across loaded groups
  for (const c of (state.contacts || [])) {
    if (c && c.isGroup && Array.isArray(c.groupMembers)) {
      const m = c.groupMembers.find((gm) => gm && String(gm.username || "").toLowerCase() === handle);
      if (m) {
        return {
          uid: m.uid || "",
          username: handle,
          displayName: m.displayName || handle,
          photoURL: m.photoURL || "",
          bio: m.bio || ""
        };
      }
    }
  }

  // 4. Live Firebase lookup
  if (state.mode === "firebase" && state.firebase) {
    try {
      const { rtdb, ref, get } = state.firebase;
      const uidSnap = await get(ref(rtdb, `usernames/${handle}`));
      if (uidSnap.exists()) {
        const uid = uidSnap.val();
        const profSnap = await get(ref(rtdb, `users/${uid}`));
        const prof = profSnap.exists() ? profSnap.val() : {};
        return {
          uid,
          username: handle,
          displayName: prof.displayName || handle,
          photoURL: prof.photoURL || "",
          bio: prof.bio || ""
        };
      }
    } catch (err) {
      console.warn("Contact share Firebase lookup failed:", err);
    }
  }

  return null;
}

async function openSharedContactChat(contactData) {
  if (!contactData || !contactData.username) return;
  const cleanHandle = String(contactData.username).replace(/^@+/, "").toLowerCase();
  if (state.user && (contactData.uid === state.user.uid || String(state.user.username || "").toLowerCase() === cleanHandle)) {
    showToast("That's your own profile!");
    return;
  }

  let target = null;
  if (contactData.uid) {
    target = await db.contacts.get(contactData.uid);
  }
  if (!target) {
    const allContacts = await db.contacts.toArray();
    target = allContacts.find((c) => c && !c.isGroup && String(c.username || "").toLowerCase() === cleanHandle) || null;
  }

  let resolvedUid = target ? target.uid : contactData.uid;
  if (!target) {
    const fresh = await resolveUserForContactShare(cleanHandle);
    if (fresh && fresh.uid) resolvedUid = fresh.uid;
    if (!resolvedUid) {
      showToast(`Could not open chat for @${cleanHandle}`);
      return;
    }
    await db.contacts.put({
      uid: resolvedUid,
      username: cleanHandle,
      displayName: (fresh && fresh.displayName) || contactData.displayName || cleanHandle,
      photoURL: (fresh && fresh.photoURL) || contactData.photoURL || "",
      lastMessage: "",
      lastMessageAt: Date.now(),
      unreadCount: 0,
      pinned: false,
      muted: false,
      archived: false,
      requestStatus: state.mode === "firebase" ? "none" : "accepted"
    });
    scheduleRefreshContacts();
  } else if (target.archived) {
    await db.contacts.update(target.uid, { archived: false });
  }

  await openChat(resolvedUid);
}

function renderSharedContactCard(container, contactData) {
  container.textContent = "";
  const card = document.createElement("div");
  card.className = "nb-contact-card";

  const tag = document.createElement("div");
  tag.className = "nb-contact-card-tag";
  tag.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg><span>Contact Profile</span>`;

  const top = document.createElement("div");
  top.className = "nb-contact-card-top";

  const av = document.createElement("div");
  av.className = "nb-contact-card-av";
  if (contactData.photoURL) {
    const img = document.createElement("img");
    img.src = contactData.photoURL;
    img.alt = "";
    img.loading = "lazy";
    av.appendChild(img);
  } else {
    const initials = (contactData.displayName || contactData.username || "?")
      .split(/\s+/)
      .map((w) => w.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase();
    av.textContent = initials || "?";
  }

  const info = document.createElement("div");
  info.className = "nb-contact-card-info";
  const nameEl = document.createElement("div");
  nameEl.className = "nb-contact-card-name";
  nameEl.textContent = contactData.displayName || contactData.username;
  const handleEl = document.createElement("div");
  handleEl.className = "nb-contact-card-handle";
  handleEl.textContent = "@" + contactData.username;
  info.append(nameEl, handleEl);

  top.append(av, info);
  card.append(tag, top);

  if (contactData.bio) {
    const bioEl = document.createElement("div");
    bioEl.className = "nb-contact-card-bio";
    bioEl.textContent = contactData.bio;
    card.appendChild(bioEl);
  }

  const actions = document.createElement("div");
  actions.className = "nb-contact-card-actions";

  const msgBtn = document.createElement("button");
  msgBtn.type = "button";
  msgBtn.className = "nb-contact-card-btn primary";
  msgBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Message</span>`;
  msgBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openSharedContactChat(contactData);
  });

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "nb-contact-card-btn";
  copyBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy</span>`;
  copyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    copyText(String(contactData.username || "").replace(/^@+/, ""));
  });

  actions.append(msgBtn, copyBtn);
  card.appendChild(actions);
  container.appendChild(card);
}

function appendMentionAwareText(container, segment, searchQuery) {
  if (!segment) return;
  const mentionRe = /(^|[\s(])(@[a-zA-Z0-9_]{2,24})\b/g;
  let idx = 0;
  let m;
  const myHandle = state.user && state.user.username ? String(state.user.username).toLowerCase() : "";
  while ((m = mentionRe.exec(segment)) !== null) {
    const prefix = m[1] || "";
    const fullMention = m[2];
    const mentionStart = m.index + prefix.length;
    if (mentionStart > idx) {
      appendHighlightedText(container, segment.slice(idx, mentionStart), searchQuery);
    }
    const plainHandle = fullMention.slice(1).toLowerCase();
    const span = document.createElement("span");
    span.className = "msg-mention-pill" + (myHandle && plainHandle === myHandle ? " is-me" : "");
    span.textContent = fullMention;
    span.title = `View @${plainHandle}`;
    span.addEventListener("click", (e) => {
      e.stopPropagation();
      if (myHandle && plainHandle === myHandle) return;
      if (typeof openSharedContactChat === "function") {
        openSharedContactChat({ username: plainHandle });
      }
    });
    container.appendChild(span);
    idx = mentionStart + fullMention.length;
  }
  if (idx < segment.length) {
    appendHighlightedText(container, segment.slice(idx), searchQuery);
  }
}

function renderRichMessageText(container, text, searchQuery) {
  container.textContent = "";
  SMART_URL_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match;
  let firstPreviewUrl = "";
  while ((match = SMART_URL_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      appendMentionAwareText(container, text.slice(lastIndex, match.index), searchQuery);
    }
    const rawMatch = match[0];
    const cleanRaw = rawMatch.replace(/[.,!?;:)\]]+$/, "");
    const trailing = rawMatch.slice(cleanRaw.length);
    const normalizedHref = normalizeUrlHref(cleanRaw);
    if (!firstPreviewUrl && /^https?:\/\//i.test(normalizedHref)) {
      firstPreviewUrl = normalizedHref;
    }

    const a = document.createElement("a");
    a.className = "msg-link";
    a.href = normalizedHref;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.addEventListener("click", (e) => e.stopPropagation());
    appendHighlightedText(a, cleanRaw, searchQuery);
    container.appendChild(a);

    if (trailing) {
      appendMentionAwareText(container, trailing, searchQuery);
    }
    lastIndex = match.index + rawMatch.length;
  }
  if (lastIndex < text.length) {
    appendMentionAwareText(container, text.slice(lastIndex), searchQuery);
  }
  if (firstPreviewUrl && typeof window.appendLinkPreviewCard === "function" && container.classList && container.classList.contains("msg-text")) {
    window.appendLinkPreviewCard(container, firstPreviewUrl);
  }
}

function patchMessageStatusInDom(clientMsgId, nextStatus) {
  if (!clientMsgId) return;
  const inMem = state.messages.find((m) => m.clientMsgId === clientMsgId);
  if (inMem) inMem.status = nextStatus;
  if (!els.messagesContainer) return;
  const escId = (typeof CSS !== "undefined" && CSS.escape) ? CSS.escape(clientMsgId) : clientMsgId.replace(/"/g, '\"');
  const bubble = els.messagesContainer.querySelector(`.msg-bubble[data-msg-id="${escId}"]`);
  if (!bubble) return;
  const tickWrap = bubble.querySelector(".msg-tick-wrap");
  if (tickWrap) tickWrap.innerHTML = getTickMarkup(nextStatus || "sent");
}

function resolveDirectReplyMeta(chatUid, msg, isOut) {
  const replyTo = msg && msg.replyTo;
  if (!replyTo || chatUid === SAVED_CHAT_UID) return null;
  const myUid = (state.user && state.user.uid) || "";
  const origMsg = replyTo.clientMsgId
    ? (state.messages || []).find((m) => m && m.clientMsgId === replyTo.clientMsgId)
    : null;
  const targetUid = (origMsg && origMsg.senderUid) || replyTo.senderUid || "";
  let quotedIsMe = false;
  if (targetUid && myUid) {
    quotedIsMe = targetUid === myUid;
  } else {
    const rawName = String(replyTo.senderName || "").trim();
    if (isOut) {
      quotedIsMe = (rawName === "You" || rawName === "yourself");
    } else {
      // On incoming messages without senderUid, senderName="You" meant the sender themself (peer)
      quotedIsMe = !(rawName === "You" || rawName === "yourself");
    }
  }

  const peerContact = (state.contacts || []).find((c) => c && c.uid === chatUid);
  let peerLabel = (peerContact && (peerContact.nickname || peerContact.displayName || peerContact.username)) || "Peer";
  if (typeof getContactDisplayName === "function" && peerContact) {
    try { peerLabel = getContactDisplayName(peerContact) || peerLabel; } catch {}
  }
  peerLabel = String(peerLabel || "Peer").trim().slice(0, 28);

  let label = "";
  if (quotedIsMe) {
    label = isOut ? "Replied to yourself" : "Replied to you";
  } else {
    label = isOut ? `Replied to ${peerLabel}` : "Replied to themself";
  }
  return { isMe: quotedIsMe, label };
}

function resolveGroupReplySender(groupId, replyTo) {
  if (!replyTo) return { isMe: false, label: "Member", uid: "" };
  const origMsg = replyTo.clientMsgId
    ? (state.messages || []).find((m) => m && m.clientMsgId === replyTo.clientMsgId)
    : null;
  const targetUid = (origMsg && origMsg.senderUid) || replyTo.senderUid || "";
  const isMe = Boolean(
    (targetUid && state.user && targetUid === state.user.uid) ||
    (!targetUid && replyTo.senderName === "You")
  );
  if (isMe) return { isMe: true, label: "You", uid: targetUid };

  if (targetUid && window.NiribiliGroups && typeof window.NiribiliGroups.resolveSenderInfo === "function") {
    const sInfo = window.NiribiliGroups.resolveSenderInfo(groupId, { senderUid: targetUid });
    if (sInfo && sInfo.name && sInfo.name !== "Member") {
      return { isMe: false, label: sInfo.name, uid: targetUid };
    }
  }

  const grp = (state.contacts || []).find((c) => c && c.uid === groupId);
  const grpName = grp ? String(grp.displayName || "").trim() : "";
  const rawName = String(replyTo.senderName || "").trim();
  if (rawName && rawName !== grpName) {
    return { isMe: false, label: rawName, uid: targetUid };
  }

  // Legacy fallback: match by quoted text in loaded messages if old reply stored group name
  if (replyTo.text && Array.isArray(state.messages)) {
    const qTxt = String(replyTo.text).trim();
    const guessed = state.messages.find((m) => m && !m.unsent && m.text && String(m.text).trim().startsWith(qTxt.slice(0, 40)));
    if (guessed && guessed.senderUid) {
      if (state.user && guessed.senderUid === state.user.uid) {
        return { isMe: true, label: "You", uid: guessed.senderUid };
      }
      if (window.NiribiliGroups && typeof window.NiribiliGroups.resolveSenderInfo === "function") {
        const gInfo = window.NiribiliGroups.resolveSenderInfo(groupId, { senderUid: guessed.senderUid });
        if (gInfo && gInfo.name) return { isMe: false, label: gInfo.name, uid: guessed.senderUid };
      }
    }
  }
  return { isMe: false, label: "Member", uid: targetUid };
}

const STICKER_REPLY_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H8.2A5.2 5.2 0 0 0 3 8.2v7.6A5.2 5.2 0 0 0 8.2 21h5.3a2 2 0 0 0 1.41-.59l5.5-5.5A2 2 0 0 0 21 13.5V8.2A5.2 5.2 0 0 0 15.8 3h-.3Z"></path><path d="M14 20.8V16a2 2 0 0 1 2-2h4.8"></path><circle cx="9.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><circle cx="14.2" cy="10.2" r="0.9" fill="currentColor" stroke="none"></circle><path d="M9.2 13.4c.8 1 2.2 1.3 3.4.8"></path></svg>`;

function buildReplyThreadElement(msg, isOut, isGroupChat) {
  const isQuotedUnsent = Boolean(
    msg.replyTo.unsent ||
    (msg.replyTo.clientMsgId && state.messages.some((x) => x && x.unsent && x.clientMsgId === msg.replyTo.clientMsgId))
  );
  const origMsg = msg.replyTo.clientMsgId
    ? (state.messages || []).find((m) => m && m.clientMsgId === msg.replyTo.clientMsgId)
    : null;
  const isStickerReply = !isQuotedUnsent && Boolean(
    msg.replyTo.mediaType === "sticker" ||
    (origMsg && (origMsg.type === "sticker" || origMsg.mediaType === "sticker")) ||
    /^(?:🎨\s*)?sticker$/i.test(String(msg.replyTo.text || "").trim())
  );

  const replySenderRaw = msg.replyTo.senderName || "";
  const directReplyMeta = !isGroupChat ? resolveDirectReplyMeta(state.activeChatUid, msg, isOut) : null;
  const showReplySender = (isGroupChat && Boolean(replySenderRaw || msg.replyTo.senderUid)) || Boolean(directReplyMeta);

  const threadBtn = document.createElement("button");
  threadBtn.type = "button";
  threadBtn.className = "msg-reply-thread"
    + (isQuotedUnsent ? " is-unsent" : "")
    + (showReplySender ? " has-reply-sender" : "")
    + (isStickerReply ? " is-sticker-reply" : "");

  let senderTag = null;
  if (showReplySender) {
    const resolvedReply = isGroupChat
      ? resolveGroupReplySender(state.activeChatUid, msg.replyTo)
      : { isMe: directReplyMeta.isMe, label: directReplyMeta.label, uid: state.activeChatUid };
    const isReplyToMe = resolvedReply.isMe;
    const replySenderLabel = resolvedReply.label;
    senderTag = document.createElement("span");
    senderTag.className = "msg-reply-sender";
    senderTag.style.color = isReplyToMe
      ? "var(--chat-accent, #60a5fa)"
      : (isGroupChat ? window.NiribiliGroups.pickSenderColor(resolvedReply.uid || replySenderLabel) : "#c4b5fd");
    senderTag.innerHTML = `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg><span></span>`;
    senderTag.querySelector("span").textContent = replySenderLabel;
  }

  if (isStickerReply) {
    const metaCol = document.createElement("div");
    metaCol.className = "msg-reply-sticker-meta";
    if (senderTag) metaCol.appendChild(senderTag);
    const labelEl = document.createElement("span");
    labelEl.className = "msg-reply-text nb-reply-sticker-label";
    labelEl.innerHTML = `${STICKER_REPLY_SVG}<span>Sticker</span>`;
    metaCol.appendChild(labelEl);

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "msg-reply-sticker-thumb";

    const mountThumbImg = (dataUrl) => {
      if (!dataUrl) return;
      thumbWrap.innerHTML = "";
      const img = document.createElement("img");
      img.src = dataUrl;
      img.alt = "Sticker";
      img.loading = "lazy";
      img.decoding = "async";
      thumbWrap.appendChild(img);
    };

    if (origMsg && origMsg.stickerData) {
      mountThumbImg(origMsg.stickerData);
    } else {
      thumbWrap.innerHTML = STICKER_REPLY_SVG;
      const targetMsgId = msg.replyTo.clientMsgId || "";
      const targetStickerId = msg.replyTo.stickerId || "";
      if (db && (targetMsgId || targetStickerId)) {
        (async () => {
          try {
            let foundData = "";
            if (targetMsgId && db.messages) {
              const dbMsg = await db.messages.where("clientMsgId").equals(targetMsgId).first();
              if (dbMsg && dbMsg.stickerData && !dbMsg.unsent) foundData = dbMsg.stickerData;
            }
            if (!foundData && targetStickerId && db.stickers) {
              const dbStk = await db.stickers.get(targetStickerId);
              if (dbStk && dbStk.dataUrl) foundData = dbStk.dataUrl;
            }
            if (foundData) mountThumbImg(foundData);
          } catch {}
        })();
      }
    }

    threadBtn.append(metaCol, thumbWrap);
  } else {
    if (senderTag) threadBtn.appendChild(senderTag);
    const txtEl = document.createElement("span");
    txtEl.className = "msg-reply-text";
    if (isQuotedUnsent) {
      txtEl.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg><span>Message unsent</span>`;
    } else if (typeof window.renderSmartPreviewText === "function") {
      window.renderSmartPreviewText(txtEl, msg.replyTo.text || "");
    } else {
      appendTextWithCustomEmojis(txtEl, msg.replyTo.text || "");
    }
    threadBtn.appendChild(txtEl);
  }

  threadBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!isQuotedUnsent && msg.replyTo.clientMsgId) jumpToMessageBubble(msg.replyTo.clientMsgId);
  });
  return threadBtn;
}

function formatCallLogDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s <= 0) return "";
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
  if (mins > 0) return rem > 0 ? `${mins} min ${rem} sec` : `${mins} min`;
  return `${rem} sec`;
}

function buildCallLogCardEl(msg) {
  const myUid = (state.user && state.user.uid) || "__me__";
  const isOutgoing = typeof msg.isOutgoingCall === "boolean"
    ? msg.isOutgoingCall
    : (!msg.isMissedIncoming && (msg.senderUid === myUid || msg.senderUid === "__me__"));

  const isVideo = msg.callMode === "video";
  const dur = Math.max(0, Math.floor(Number(msg.durationSec) || 0));
  const isMissed = dur <= 0;

  const wrap = document.createElement("div");
  wrap.className = "nb-call-log-wrap " + (isOutgoing ? "is-outgoing" : "is-incoming");
  const card = document.createElement("div");
  card.className = "nb-call-log-card " + (isOutgoing ? "is-outgoing" : "is-incoming") + (isMissed ? " is-missed-card" : "");
  card.title = "Tap to call again";

  const row = document.createElement("div");
  row.className = "nb-call-log-row";

  const ico = document.createElement("span");
  ico.className = "nb-call-log-ico " + (isMissed ? "is-missed" : (isVideo ? "is-video" : "is-audio"));
  ico.innerHTML = isVideo
    ? `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2.5" ry="2.5"></rect></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>`;

  const body = document.createElement("div");
  body.className = "nb-call-log-body";

  const title = document.createElement("div");
  title.className = "nb-call-log-title";
  const prefix = msg.isGroupCall ? "Group " : "";
  const baseLabel = isVideo ? `${prefix}Video call` : `${prefix}Audio call`;
  if (isMissed) {
    title.textContent = msg.isMissedIncoming
      ? (isVideo ? `Missed ${prefix.toLowerCase()}video call` : `Missed ${prefix.toLowerCase()}audio call`)
      : baseLabel;
  } else {
    title.textContent = baseLabel;
  }

  const sub = document.createElement("div");
  sub.className = "nb-call-log-sub";
  const durText = formatCallLogDuration(dur);
  const dirArrow = isOutgoing
    ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>`
    : `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="7" x2="7" y2="17"></line><polyline points="17 17 7 17 7 7"></polyline></svg>`;
  const subLabel = durText
    ? durText
    : (msg.isMissedIncoming ? "Missed call" : "No answer");
  sub.innerHTML = `${dirArrow}<span>${subLabel}</span>`;

  body.appendChild(title);
  body.appendChild(sub);
  row.appendChild(ico);
  row.appendChild(body);
  card.appendChild(row);

  const foot = document.createElement("div");
  foot.className = "nb-call-log-foot";
  const cta = document.createElement("span");
  cta.className = "nb-call-log-cta";
  cta.textContent = isMissed ? "Call back" : "Call again";
  const timeEl = document.createElement("span");
  timeEl.className = "nb-call-log-time";
  timeEl.textContent = typeof formatTime === "function" ? formatTime(msg.timestamp || Date.now()) : "";
  foot.appendChild(cta);
  foot.appendChild(timeEl);
  card.appendChild(foot);

  card.addEventListener("click", () => {
    const target = msg.chatUid || state.activeChatUid;
    if (target && window.NiribiliCall && typeof window.NiribiliCall.openOrJoinVoiceRoom === "function") {
      window.NiribiliCall.openOrJoinVoiceRoom(target, isVideo ? "video" : "audio");
    }
  });
  wrap.appendChild(card);
  return wrap;
}

function renderOfficialNy2027Greeting(textNode) {
  const starSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" fill="#FDE047"/></svg>`;
  const diamondSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3L14.4 9.6L21 12L14.4 14.4L12 21L9.6 14.4L3 12L9.6 9.6L12 3Z" fill="#FBBF24"/></svg>`;
  const sealSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke="#FBBF24" stroke-width="1.4" opacity="0.72"/><path d="M12 6.2L13.5 10.5L17.8 12L13.5 13.5L12 17.8L10.5 13.5L6.2 12L10.5 10.5L12 6.2Z" fill="#FEF08A"/></svg>`;
  textNode.innerHTML = `
    <div class="ny2027-card">
      <div class="ny2027-card-head">
        <div class="ny2027-card-en-row">${starSvg}<span class="ny2027-card-en-title">Happy New Year 2027</span>${starSvg}</div>
        <div class="ny2027-card-bn-title">শুভ নববর্ষ ২০২৭</div>
      </div>
      <div class="ny2027-card-divider">${diamondSvg}</div>
      <p class="ny2027-card-bn is-salutation">প্রিয় নিরিবিলি ব্যবহারকারী,</p>
      <p class="ny2027-card-bn">নতুন বছর ২০২৭-এর প্রথম প্রহরে নিরিবিলি টিমের পক্ষ থেকে আপনাকে এবং আপনার প্রিয়জনদের জানাই আন্তরিক শুভেচ্ছা ও অভিনন্দন।</p>
      <p class="ny2027-card-bn">বিগত বছরে নিরিবিলির ওপর আপনার আস্থা ও ভালোবাসা আমাদের সবচেয়ে বড় অনুপ্রেরণা। আমাদের লক্ষ্য সবসময়ই একটাই—আপনার প্রিয় মানুষদের সাথে নিরবচ্ছিন্ন, নিরাপদ এবং আন্তরিক যোগাযোগের সেরা অভিজ্ঞতা নিশ্চিত করা।</p>
      <p class="ny2027-card-bn">নতুন বছর ২০২৭ আপনার জীবনে বয়ে আনুক অনাবিল শান্তি, সুস্বাস্থ্য, সাফল্য এবং অসংখ্য সুন্দর স্মৃতি।</p>
      <p class="ny2027-card-en-quote">Wishing you a peaceful, prosperous &amp; inspiring 2027 ahead.</p>
      <div class="ny2027-card-sign">
        <span class="ny2027-card-sign-bn">শুভেচ্ছান্তে,</span>
        <span class="ny2027-card-sign-en">${sealSvg}<span>Niribili Team</span></span>
      </div>
    </div>`;
}

function appendSingleMessageToDom(msg, opts = {}) {
  if (!els.messagesContainer || !msg) return;
  const forceScroll = opts.forceScroll !== false;
  const prevScrollBottom =
    els.messagesContainer.scrollHeight - els.messagesContainer.scrollTop - els.messagesContainer.clientHeight;
  const shouldScroll = forceScroll || chatStickToBottom || prevScrollBottom < 140;

  const prevMsg = state.messages.length > 0 ? state.messages[state.messages.length - 1] : null;
  const wasEmpty = state.messages.length === 0;
  state.messages.push(msg);

  if (wasEmpty) {
    els.messagesContainer.innerHTML = "";
  }

  const prevDateLabel = prevMsg ? formatDateLabel(prevMsg.timestamp) : "";
  const dateLabel = formatDateLabel(msg.timestamp);
  if (dateLabel !== prevDateLabel) {
    const sep = document.createElement("div");
    sep.className = "date-separator";
    sep.textContent = dateLabel;
    els.messagesContainer.appendChild(sep);
  }

  if (msg.type === "call_log") {
    els.messagesContainer.appendChild(buildCallLogCardEl(msg));
    if (shouldScroll) {
      chatStickToBottom = true;
      els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
    }
    return;
  }

  if (msg.isSystem || msg.senderUid === "__system__") {
    const notice = document.createElement("div");
    notice.className = "chat-system-notice";
    notice.textContent = msg.text || "";
    els.messagesContainer.appendChild(notice);
    if (shouldScroll) {
      chatStickToBottom = true;
      els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
    }
    return;
  }

  const isOut = Boolean(state.user && msg.senderUid === state.user.uid);
  const isGrouped = Boolean(
    prevMsg &&
    !prevMsg.isSystem &&
    prevMsg.senderUid === msg.senderUid &&
    dateLabel === prevDateLabel &&
    (msg.timestamp - prevMsg.timestamp) < 120000
  );

  const isGroupChat = String(state.activeChatUid || "").startsWith("grp_") && Boolean(window.NiribiliGroups);
  const row = document.createElement("div");
  row.className = "msg-row " + (isOut ? "out" : "in") + (isGrouped ? " grouped" : "") + (!isOut && isGroupChat ? " grp-msg" : "");

  if (!isOut && isGroupChat) {
    const avCol = document.createElement("div");
    avCol.className = "grp-side-av-col";
    const sideAv = window.NiribiliGroups.buildSideAvatarEl(state.activeChatUid, msg);
    if (sideAv) avCol.appendChild(sideAv);
    row.appendChild(avCol);
  }

  const wrap = document.createElement("div");
  wrap.className = "msg-bubble-wrap";

  const bubble = document.createElement("div");
  const isStickerMsg = !msg.unsent && (msg.type === "sticker" || msg.mediaType === "sticker");
  const isPureEmojiMsg = !msg.unsent && !isStickerMsg && msg.type !== "image" && !msg.imageUrl && isEmojiOnlyMessage(msg.text || "");
  bubble.className = "msg-bubble" + (isStickerMsg ? " is-sticker" : "") + (isPureEmojiMsg ? " emoji-only" : "");
  bubble.dataset.msgId = msg.clientMsgId || "";
  bubble.title = isOut ? "Long press for actions" : "Tap to react · Long press for actions";

  const textNode = document.createElement("div");
  textNode.className = "msg-text";
  const isOfficialNyGreeting = msg.chatUid === "__ny2027_official__" && msg.clientMsgId === "ny2027_official_greeting_v1" && !msg.unsent;
  const sharedContactData = (!msg.unsent && !isStickerMsg && msg.type !== "image" && !msg.imageUrl)
    ? parseSharedContactMessage(msg.text || "")
    : null;
  if (isOfficialNyGreeting) {
    bubble.classList.add("ny2027-official-bubble");
    renderOfficialNy2027Greeting(textNode);
  } else if (sharedContactData) {
    bubble.classList.add("has-contact-card");
    renderSharedContactCard(textNode, sharedContactData);
  } else if (isStickerMsg) {
    if (typeof window.renderStickerMessageContent === "function") {
      window.renderStickerMessageContent(textNode, msg);
    } else {
      renderRichMessageText(textNode, "🎨 Sticker", state.chatSearchQuery);
    }
  } else if (msg.type === "voice" || msg.mediaType === "voice") {
    if (typeof window.renderVoiceMessageContent === "function") {
      window.renderVoiceMessageContent(textNode, msg);
    } else {
      renderRichMessageText(textNode, msg.text || "🎤 Voice note", state.chatSearchQuery);
    }
  } else if (msg.type === "image" || msg.imageUrl) {
    if (typeof window.renderPhotoMessageContent === "function") {
      window.renderPhotoMessageContent(textNode, msg, state.chatSearchQuery);
    } else {
      renderRichMessageText(textNode, msg.text || "📷 Photo", state.chatSearchQuery);
    }
  } else {
    renderRichMessageText(textNode, msg.text || "", state.chatSearchQuery);
  }

  const meta = document.createElement("div");
  meta.className = "msg-meta";
  const timeSpan = document.createElement("span");
  timeSpan.textContent = formatTime(msg.timestamp);
  meta.appendChild(timeSpan);

  if (isOut && !msg.unsent) {
    const tickWrap = document.createElement("span");
    tickWrap.className = "msg-tick-wrap";
    const resolvedStatus = isGroupChat && typeof window.NiribiliGroups.resolveGroupTickStatus === "function"
      ? window.NiribiliGroups.resolveGroupTickStatus(state.activeChatUid, msg)
      : (msg.status || "sending");
    tickWrap.innerHTML = getTickMarkup(resolvedStatus);
    meta.appendChild(tickWrap);
  }

  if (!isOut && !isGrouped && !msg.unsent && isGroupChat) {
    const senderBar = window.NiribiliGroups.buildSenderLabelEl(state.activeChatUid, msg);
    if (senderBar) bubble.appendChild(senderBar);
  }

  if (msg.forwarded && !msg.unsent) {
    const fwdTag = document.createElement("div");
    fwdTag.className = "msg-forwarded-tag";
    fwdTag.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg><span>Forwarded</span>`;
    bubble.appendChild(fwdTag);
  }

  bubble.append(textNode, meta);

  if (msg.replyTo && !msg.unsent) {
    wrap.appendChild(buildReplyThreadElement(msg, isOut, isGroupChat));
  }

  const swipeHint = document.createElement("div");
  swipeHint.className = "swipe-reply-hint";
  swipeHint.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>`;
  wrap.appendChild(swipeHint);

  attachBubbleInteractions(bubble, wrap, swipeHint, msg, isOut);
  wrap.appendChild(bubble);
  row.appendChild(wrap);

  els.messagesContainer.appendChild(row);
  if (shouldScroll) {
    chatStickToBottom = true;
    els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
  } else if (typeof updateScrollBottomBtn === "function") {
    updateScrollBottomBtn();
  }
}

function renderMessages(opts = {}) {
  const forceScroll = Boolean(opts && opts.forceScroll);
  const prevScrollBottom =
    els.messagesContainer.scrollHeight - els.messagesContainer.scrollTop - els.messagesContainer.clientHeight;
  const wasNearBottom = forceScroll || chatStickToBottom || prevScrollBottom < 120;

  els.messagesContainer.innerHTML = "";

  if (state.messages.length === 0) {
    const hint = document.createElement("div");
    hint.className = "date-separator";
    hint.textContent = "Private, encrypted conversation";
    els.messagesContainer.appendChild(hint);
    return;
  }

  let lastDateLabel = "";
  let prevSenderUid = null;
  let prevTs = 0;

  renderSavedFilterBar();
  const visibleMessages = state.activeChatUid === SAVED_CHAT_UID && state.savedFilterUid !== "all"
    ? state.messages.filter((m) =>
        state.savedFilterUid === "__notes__"
          ? !m.savedFromUid
          : m.savedFromUid === state.savedFilterUid
      )
    : state.messages;

  if (visibleMessages.length === 0) {
    const hint = document.createElement("div");
    hint.className = "date-separator";
    hint.textContent = "No saved messages match this filter.";
    els.messagesContainer.appendChild(hint);
    updatePinnedMsgBanner();
    return;
  }

  const renderLimit = Math.max(60, Number(state.chatRenderLimit || 60));
  const hiddenOlderCount = Math.max(0, visibleMessages.length - renderLimit);
  const slicedMessages = hiddenOlderCount > 0 ? visibleMessages.slice(hiddenOlderCount) : visibleMessages;

  const frag = document.createDocumentFragment();
  if (hiddenOlderCount > 0) {
    const loadMoreBtn = document.createElement("button");
    loadMoreBtn.type = "button";
    loadMoreBtn.className = "date-separator";
    loadMoreBtn.style.cssText = "cursor:pointer;border:1px solid rgba(255,255,255,0.14);background:rgba(15,21,35,0.65);color:#cbd5e1;padding:6px 14px;border-radius:999px;font-size:12px;margin:8px auto 12px;display:block;";
    loadMoreBtn.textContent = `Load older messages (${hiddenOlderCount} more)`;
    loadMoreBtn.addEventListener("click", () => {
      const prevH = els.messagesContainer.scrollHeight;
      const prevTop = els.messagesContainer.scrollTop;
      state.chatRenderLimit = renderLimit + 80;
      renderMessages({ forceScroll: false });
      const newH = els.messagesContainer.scrollHeight;
      els.messagesContainer.scrollTop = prevTop + (newH - prevH);
    });
    frag.appendChild(loadMoreBtn);
  }
  const isGroupChatRender = String(state.activeChatUid || "").startsWith("grp_") && Boolean(window.NiribiliGroups);
  const seenAvatarsByMsgId = isGroupChatRender && typeof window.NiribiliGroups.buildSeenAvatarsMap === "function"
    ? window.NiribiliGroups.buildSeenAvatarsMap(state.activeChatUid, slicedMessages)
    : null;

  for (let msgIdx = 0; msgIdx < slicedMessages.length; msgIdx++) {
    const msg = slicedMessages[msgIdx];
    const nextMsg = slicedMessages[msgIdx + 1] || null;
    const isLastInBurst = !(
      nextMsg &&
      !nextMsg.isSystem &&
      nextMsg.senderUid === msg.senderUid &&
      formatDateLabel(nextMsg.timestamp) === formatDateLabel(msg.timestamp) &&
      (nextMsg.timestamp - msg.timestamp) < 120000
    );
    const dateLabel = formatDateLabel(msg.timestamp);
    if (dateLabel !== lastDateLabel) {
      const sep = document.createElement("div");
      sep.className = "date-separator";
      sep.textContent = dateLabel;
      frag.appendChild(sep);
      lastDateLabel = dateLabel;
      prevSenderUid = null;
    }

    if (msg.type === "call_log") {
      frag.appendChild(buildCallLogCardEl(msg));
      prevSenderUid = null;
      prevTs = msg.timestamp || 0;
      continue;
    }

    if (msg.isSystem || msg.senderUid === "__system__") {
      const notice = document.createElement("div");
      notice.className = "chat-system-notice";
      notice.textContent = msg.text || "";
      frag.appendChild(notice);
      prevSenderUid = null;
      prevTs = msg.timestamp || 0;
      continue;
    }

    const isOut = Boolean(state.user && msg.senderUid === state.user.uid);
    const isGrouped = prevSenderUid === msg.senderUid && (msg.timestamp - prevTs) < 120000;
    const reactionValues = msg.reactions ? Object.entries(msg.reactions).filter(([, v]) => Boolean(v)) : [];

    const grpBurstCls = (!isOut && isGroupChatRender)
      ? (!isGrouped && isLastInBurst ? " grp-burst-single"
        : (!isGrouped && !isLastInBurst ? " grp-burst-first"
        : (isGrouped && !isLastInBurst ? " grp-burst-mid" : " grp-burst-last")))
      : "";
    const row = document.createElement("div");
    row.className =
      "msg-row " +
      (isOut ? "out" : "in") +
      (isGrouped ? " grouped" : "") +
      (!isOut && isGroupChatRender ? " grp-msg" : "") +
      grpBurstCls +
      (reactionValues.length > 0 ? " has-reactions" : "");

    if (!isOut && isGroupChatRender) {
      const avCol = document.createElement("div");
      avCol.className = "grp-side-av-col";
      if (isLastInBurst) {
        const sideAv = window.NiribiliGroups.buildSideAvatarEl(state.activeChatUid, msg);
        if (sideAv) avCol.appendChild(sideAv);
      }
      row.appendChild(avCol);
    }

    const wrap = document.createElement("div");
    wrap.className = "msg-bubble-wrap";

    const bubble = document.createElement("div");
    const isStickerMsg = !msg.unsent && (msg.type === "sticker" || msg.mediaType === "sticker");
    const isPureEmojiMsg = !msg.unsent && !isStickerMsg && isEmojiOnlyMessage(msg.text || "");
    bubble.className = "msg-bubble" + (msg.unsent ? " unsent" : "") + (isStickerMsg ? " is-sticker" : "") + (isPureEmojiMsg ? " emoji-only" : "");
    bubble.dataset.msgId = msg.clientMsgId || "";
    bubble.title = msg.unsent
      ? "Long press to delete for you"
      : (isOut ? "Long press for actions" : "Tap to react · Long press for actions");

    const textNode = document.createElement("div");
    textNode.className = "msg-text";
    const isOfficialNyGreeting = msg.chatUid === "__ny2027_official__" && msg.clientMsgId === "ny2027_official_greeting_v1" && !msg.unsent;
    const sharedContactData = (!msg.unsent && !isStickerMsg && msg.type !== "image" && !msg.imageUrl)
      ? parseSharedContactMessage(msg.text || "")
      : null;
    if (msg.unsent) {
      const unsentLabel = isOut ? "You unsent a message" : "This message was unsent";
      textNode.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;opacity:0.75"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg><span>${unsentLabel}</span>`;
    } else if (isOfficialNyGreeting) {
      bubble.classList.add("ny2027-official-bubble");
      renderOfficialNy2027Greeting(textNode);
    } else if (sharedContactData) {
      bubble.classList.add("has-contact-card");
      renderSharedContactCard(textNode, sharedContactData);
    } else if (isStickerMsg) {
      if (typeof window.renderStickerMessageContent === "function") {
        window.renderStickerMessageContent(textNode, msg);
      } else {
        renderRichMessageText(textNode, "🎨 Sticker", state.chatSearchQuery);
      }
    } else if (msg.type === "voice" || msg.mediaType === "voice") {
      if (typeof window.renderVoiceMessageContent === "function") {
        window.renderVoiceMessageContent(textNode, msg);
      } else {
        renderRichMessageText(textNode, msg.text || "🎤 Voice note", state.chatSearchQuery);
      }
    } else if (msg.type === "image" || msg.imageUrl) {
      if (typeof window.renderPhotoMessageContent === "function") {
        window.renderPhotoMessageContent(textNode, msg, state.chatSearchQuery);
      } else {
        renderRichMessageText(textNode, msg.text || "📷 Photo", state.chatSearchQuery);
      }
    } else {
      renderRichMessageText(textNode, msg.text || "", state.chatSearchQuery);
    }

    const meta = document.createElement("div");
    meta.className = "msg-meta";

    if (msg.pinned && !msg.unsent) {
      const pinTag = document.createElement("span");
      pinTag.className = "pinned-tag";
      pinTag.title = "Pinned";
      pinTag.innerHTML = `<svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg>`;
      meta.appendChild(pinTag);
    }

    if (msg.edited && !msg.unsent) {
      const ed = document.createElement("span");
      ed.className = "edited-tag";
      ed.textContent = "edited";
      meta.appendChild(ed);
    }

    const timeSpan = document.createElement("span");
    timeSpan.textContent = formatTime(msg.timestamp);
    meta.appendChild(timeSpan);

    if (isOut && !msg.unsent) {
      const tickWrap = document.createElement("span");
      tickWrap.className = "msg-tick-wrap" + (isGroupChatRender ? " grp-tick-clickable" : "");
      const resolvedStatus = isGroupChatRender && typeof window.NiribiliGroups.resolveGroupTickStatus === "function"
        ? window.NiribiliGroups.resolveGroupTickStatus(state.activeChatUid, msg)
        : (msg.status || "sent");
      tickWrap.innerHTML = getTickMarkup(resolvedStatus);
      if (isGroupChatRender && typeof window.NiribiliGroups.openSeenInfoModal === "function") {
        tickWrap.title = "Tap to see who read this";
        tickWrap.addEventListener("click", (e) => {
          e.stopPropagation();
          window.NiribiliGroups.openSeenInfoModal(state.activeChatUid, msg);
        });
      }
      meta.appendChild(tickWrap);
    }

    // Render Saved Source Header Chip inside Saved Messages chat
    if (state.activeChatUid === SAVED_CHAT_UID && msg.savedFromUid && !msg.unsent) {
      const srcChip = document.createElement("button");
      srcChip.type = "button";
      srcChip.className = "saved-source-chip";
      srcChip.title = "Jump to original chat";
      const who = msg.savedFromName || "Contact";
      const handleTag = msg.savedFromHandle ? ` (@${msg.savedFromHandle})` : "";
      srcChip.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg><span></span>`;
      srcChip.querySelector("span").textContent = `From ${who}${handleTag}`;
      srcChip.addEventListener("click", async (e) => {
        e.stopPropagation();
        const targetChat = msg.savedFromUid;
        const targetMsg = msg.origClientMsgId;
        const existsContact = await db.contacts.get(targetChat);
        if (!existsContact) {
          showToast("Original chat no longer exists.");
          return;
        }
        await openChat(targetChat);
        if (targetMsg) {
          setTimeout(() => jumpToMessageBubble(targetMsg), 80);
        }
      });
      bubble.appendChild(srcChip);
    }

    if (!isOut && !isGrouped && !msg.unsent && isGroupChatRender) {
      const senderBar = window.NiribiliGroups.buildSenderLabelEl(state.activeChatUid, msg);
      if (senderBar) bubble.appendChild(senderBar);
    }

    if (msg.forwarded && !msg.unsent) {
      const fwdTag = document.createElement("div");
      fwdTag.className = "msg-forwarded-tag";
      fwdTag.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 17 20 12 15 7"></polyline><path d="M4 18v-2a4 4 0 0 1 4-4h12"></path></svg><span>Forwarded</span>`;
      bubble.appendChild(fwdTag);
    }

    bubble.append(textNode, meta);

    // Render Clean Message-Only Reply Quote right above bubble (never leak unsent text)
    if (msg.replyTo && !msg.unsent) {
      wrap.appendChild(buildReplyThreadElement(msg, isOut, isGroupChatRender));
    }

    // Swipe-to-Reply floating icon hint behind bubble
    const swipeHint = document.createElement("div");
    swipeHint.className = "swipe-reply-hint";
    swipeHint.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"></polyline><path d="M20 18v-2a4 4 0 0 0-4-4H4"></path></svg>`;
    wrap.appendChild(swipeHint);

    attachBubbleInteractions(bubble, wrap, swipeHint, msg, isOut);
    wrap.appendChild(bubble);

    // Render Custom SVG Reaction Chips
    if (reactionValues.length > 0) {
      const counts = new Map();
      for (const [uid, rawKey] of reactionValues) {
        const key = normalizeReactionKey(rawKey);
        if (!counts.has(key)) counts.set(key, { count: 0, mine: false });
        const entry = counts.get(key);
        entry.count += 1;
        if (state.user && uid === state.user.uid) entry.mine = true;
      }

      const rRow = document.createElement("div");
      rRow.className = "reactions-row";
      for (const [key, info] of counts.entries()) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "reaction-chip" + (info.mine ? " mine" : "");
        chip.innerHTML = info.count > 1
          ? `${getReactionSvg(key)}<span>${info.count}</span>`
          : getReactionSvg(key);
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleReaction(msg, key);
        });
        rRow.appendChild(chip);
      }
      wrap.appendChild(rRow);
    }

    row.appendChild(wrap);
    frag.appendChild(row);

    if (isGroupChatRender && seenAvatarsByMsgId && msg.clientMsgId && seenAvatarsByMsgId.has(msg.clientMsgId)) {
      const seenList = seenAvatarsByMsgId.get(msg.clientMsgId);
      const seenRow = window.NiribiliGroups.buildSeenAvatarsRowEl(state.activeChatUid, msg, seenList);
      if (seenRow) {
        const seenLine = document.createElement("div");
        seenLine.className = "grp-seen-row-line";
        seenLine.appendChild(seenRow);
        frag.appendChild(seenLine);
      }
    }

    prevSenderUid = msg.senderUid;
    prevTs = msg.timestamp;
  }

  els.messagesContainer.appendChild(frag);
  updatePinnedMsgBanner();
  if (wasNearBottom) {
    pinMessagesToBottom(forceScroll);
  } else if (typeof updateScrollBottomBtn === "function") {
    updateScrollBottomBtn();
  }
}

async function updateDbStats(includeByteEstimate = false) {
  const [chatCount, msgCount] = await Promise.all([
    db.contacts.count(),
    db.messages.count()
  ]);
  els.dbCountLabel.textContent = `${msgCount} ${msgCount === 1 ? "msg" : "msgs"} local`;
  els.statChats.textContent = String(chatCount);
  els.statMsgs.textContent = String(msgCount);
  els.statMode.textContent =
    state.mode === "firebase" ? "Firebase RTDB" : "Guest";

  const storageSub = $("settings-storage-sub");
  if (storageSub) {
    if (includeByteEstimate) {
      try {
        const [allContacts, allMsgs] = await Promise.all([db.contacts.toArray(), db.messages.toArray()]);
        const approxBytes = new Blob([JSON.stringify({ allContacts, allMsgs })]).size;
        storageSub.textContent = `${formatBytesCompact(approxBytes)} local · ${chatCount} chats, ${msgCount} msgs`;
      } catch (_) {
        storageSub.textContent = `${chatCount} chats · ${msgCount} messages local`;
      }
    } else {
      storageSub.textContent = `${chatCount} chats · ${msgCount} messages local`;
    }
  }
}

function renderSearchFeedback(result) {
  els.searchFeedback.innerHTML = "";
  els.searchFeedback.classList.remove("hidden");

  if (result.error) {
    const p = document.createElement("div");
    p.className = "search-status";
    p.textContent = result.error;
    els.searchFeedback.appendChild(p);
    return;
  }

  const u = result.user;
  const card = document.createElement("div");
  card.className = "search-result-card";

  const info = document.createElement("div");
  info.className = "search-result-info";

  const av = document.createElement("div");
  av.className = "avatar avatar-sm";
  setAvatar(av, u);

  const meta = document.createElement("div");
  meta.className = "me-meta";
  meta.innerHTML = `<div class="me-name"></div><div class="me-handle"></div>`;
  meta.querySelector(".me-name").textContent = u.displayName;
  meta.querySelector(".me-handle").textContent = "@" + u.username;

  info.append(av, meta);

  const existingInState = state.contacts.find((c) => c.uid === u.uid);
  const isIncomingPending = Boolean(existingInState && existingInState.requestStatus === "incoming_pending");
  const startBtn = document.createElement("button");
  startBtn.type = "button";
  startBtn.className = "btn btn-primary btn-sm";
  startBtn.textContent = existingInState && isContactAccepted(existingInState)
    ? "Chat"
    : (isIncomingPending
        ? "Accept"
        : (existingInState && existingInState.requestStatus === "outgoing_pending" ? "Pending" : "Request"));
  startBtn.addEventListener("click", async () => {
    startBtn.disabled = true;
    let exists = await db.contacts.get(u.uid);
    if (exists && exists.requestStatus === "incoming_pending") {
      els.searchInput.value = "";
      state.searchFilter = "";
      els.searchFeedback.classList.add("hidden");
      await acceptMessageRequest(u.uid);
      return;
    }
    const shouldSendNow = !exists || exists.requestStatus === "none";
    if (!exists) {
      await db.contacts.put({
        uid: u.uid,
        username: u.username,
        displayName: u.displayName,
        photoURL: u.photoURL || "",
        lastMessage: "",
        lastMessageAt: Date.now(),
        unreadCount: 0,
        pinned: false,
        muted: false,
        archived: false,
        requestStatus: "none"
      });
    } else if (exists.archived) {
      await db.contacts.update(u.uid, { archived: false });
    }
    state.showArchived = false;
    state.showRequests = false;
    els.searchInput.value = "";
    state.searchFilter = "";
    els.searchFeedback.classList.add("hidden");
    await openChat(u.uid);
    if (shouldSendNow && u.uid !== SAVED_CHAT_UID) {
      await sendMessageRequest(u.uid);
      showToast(`Message request sent to @${u.username}!`);
    }
  });

  card.append(info, startBtn);
  els.searchFeedback.appendChild(card);
}

/* =========================================================================
   13. EVENT LISTENERS
   ========================================================================= */
if (els.btnThemeToggle) els.btnThemeToggle.addEventListener("click", toggleTheme);
const btnHeaderRequests = $("btn-header-requests");
if (btnHeaderRequests) {
  btnHeaderRequests.addEventListener("click", async () => {
    state.showArchived = false;
    state.showRequests = !state.showRequests;
    if (state.showRequests) {
      state.searchFilter = "";
      if (els.searchInput) els.searchInput.value = "";
      renderChatList();
      if (typeof window.pollInboxNow === "function") {
        await window.pollInboxNow();
      }
      await refreshContacts();
    } else {
      renderChatList();
    }
  });
}
els.btnSettingsTheme.addEventListener("click", toggleTheme);

// Emoji Pack Selector in Settings
document.querySelectorAll("[data-emoji-pack]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const packKey = btn.getAttribute("data-emoji-pack");
    setActiveEmojiPack(packKey);
    renderEmojiSizeDemos();
    showToast(`Emoji pack: ${EMOJI_PACKS[packKey].label}`);
  });
});
setActiveEmojiPack(activeEmojiPack);
els.btnOpenAuth.addEventListener("click", openAuthModal);
els.btnEmptySignin.addEventListener("click", openAuthModal);

els.btnCloseAuth.addEventListener("click", closeAuthModal);
els.authModal.addEventListener("click", (e) => {
  if (e.target === els.authModal) closeAuthModal();
});

els.btnCloseUsername.addEventListener("click", closeUsernameModal);
els.usernameModal.addEventListener("click", (e) => {
  if (e.target === els.usernameModal) closeUsernameModal();
});

els.btnGoogleSignin.addEventListener("click", handleGoogleSignIn);

// Send seen receipts & auto-sync inbox/requests when user returns or reconnects
let _lastWakeSyncAt = 0;
const syncInboxAndRequestsOnWake = () => {
  if (document.hidden || state.mode !== "firebase" || !state.user) return;
  const now = Date.now();
  if (now - _lastWakeSyncAt < 15000) return;
  _lastWakeSyncAt = now;
  if (typeof window.pollInboxNow === "function") {
    window.pollInboxNow().catch(() => {});
  }
  resyncOutgoingPendingRequests(false).catch(() => {});
};
const checkAndSendSeen = () => {
  if (state.activeChatUid && isChatCurrentlyViewed(state.activeChatUid)) {
    sendSeenReceiptsForChat(state.activeChatUid);
  }
  syncInboxAndRequestsOnWake();
};
document.addEventListener("visibilitychange", checkAndSendSeen);
window.addEventListener("focus", checkAndSendSeen);
window.addEventListener("online", syncInboxAndRequestsOnWake);

// Telegram-style Archived Chats Pin / Hide + Pull-Down Reveal
state.archivePinned = getSettingsPref("niribili_archive_pinned", "1") !== "0";

function openArchiveFolderModal() {
  const modal = $("archive-folder-modal");
  const iconEl = $("icon-archive-folder-pin");
  const labelEl = $("label-archive-folder-pin");
  const badgeEl = $("badge-archive-folder-pin");
  if (!modal) return;

  const pinSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';
  const unpinSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"></path><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"></path><path d="M2 2l20 20"></path><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h11"></path></svg>';

  if (iconEl) iconEl.innerHTML = state.archivePinned ? unpinSvg : pinSvg;
  if (labelEl) labelEl.textContent = state.archivePinned ? "Unpin & hide from list" : "Pin to chat list";
  if (badgeEl) badgeEl.classList.toggle("hidden", !state.archivePinned);
  clearArchiveAutoHide();
  modal.classList.remove("hidden");
}

function closeArchiveFolderModal() {
  const modal = $("archive-folder-modal");
  if (modal) modal.classList.add("hidden");
}

async function toggleArchiveFolderPin() {
  const nextPinned = !state.archivePinned;
  state.archivePinned = nextPinned;
  setSettingsPref("niribili_archive_pinned", nextPinned ? "1" : "0");

  if (!nextPinned) {
    state.archiveRevealed = false;
    const archRow = $("archive-folder-row");
    if (archRow && !state.showArchived) {
      archRow.classList.add("archive-hiding");
      await new Promise((r) => setTimeout(r, 230));
    }
    showToast("Archived Chats hidden. Pull down chat list to reveal.");
  } else {
    state.archiveRevealed = true;
    showToast("Archived Chats pinned to top.");
  }
  renderChatList();
}

const archiveFolderModal = $("archive-folder-modal");
if (archiveFolderModal) {
  archiveFolderModal.addEventListener("click", (e) => {
    if (e.target === archiveFolderModal) closeArchiveFolderModal();
  });
}

const btnArchiveFolderOpen = $("btn-archive-folder-open");
if (btnArchiveFolderOpen) {
  btnArchiveFolderOpen.addEventListener("click", () => {
    closeArchiveFolderModal();
    state.showArchived = true;
    renderChatList();
  });
}

const btnArchiveFolderPin = $("btn-archive-folder-pin");
if (btnArchiveFolderPin) {
  btnArchiveFolderPin.addEventListener("click", async () => {
    closeArchiveFolderModal();
    await toggleArchiveFolderPin();
  });
}

const btnArchivePinHeader = $("btn-archive-pin-header");
if (btnArchivePinHeader) {
  btnArchivePinHeader.addEventListener("click", async () => {
    await toggleArchiveFolderPin();
  });
}

// Archive View Back Button
els.btnArchiveToggle.addEventListener("click", () => {
  state.showArchived = false;
  state.showRequests = false;
  if (!state.archivePinned) state.archiveRevealed = false;
  renderChatList();
});

// Telegram-style Pull-Down Gesture on Chat List to Reveal Hidden Archived Chats
(function setupArchivePullDown() {
  const pullHint = $("archive-pull-hint");
  const pullLabel = $("archive-pull-label");
  if (!pullHint || !pullLabel) return;

  let pulling = false;
  let startY = 0;
  let pullDist = 0;
  let crossedThreshold = false;
  const THRESHOLD = 56;

  function canPullToReveal() {
    if (state.showArchived || state.archivePinned || state.archiveRevealed) return false;
    const hasArchived = state.contacts.some((c) => c.archived);
    return hasArchived && els.chatList.scrollTop <= 2;
  }

  function onPullStart(clientY) {
    if (!canPullToReveal()) return;
    pulling = true;
    startY = clientY;
    pullDist = 0;
    crossedThreshold = false;
    pullHint.classList.add("pulling");
  }

  function onPullMove(clientY, preventFn) {
    if (!pulling) return;
    const dy = clientY - startY;
    if (dy <= 0) {
      pullDist = 0;
      pullHint.style.height = "0px";
      pullHint.style.opacity = "0";
      return;
    }
    if (preventFn) preventFn();
    // Smooth elastic resistance
    pullDist = Math.min(76, dy * 0.55);
    pullHint.style.height = `${pullDist}px`;
    pullHint.style.opacity = String(Math.min(1, pullDist / 42));

    const isReady = pullDist >= THRESHOLD;
    pullHint.classList.toggle("ready", isReady);
    pullLabel.textContent = isReady ? "Release for archive" : "Pull down for archive";
    if (isReady && !crossedThreshold) {
      crossedThreshold = true;
      gentleHaptic();
    } else if (!isReady) {
      crossedThreshold = false;
    }
  }

  function onPullEnd() {
    if (!pulling) return;
    pulling = false;
    pullHint.classList.remove("pulling", "ready");
    pullHint.style.height = "0px";
    pullHint.style.opacity = "0";
    if (pullDist >= THRESHOLD) {
      state.archiveRevealed = true;
      renderChatList();
      scheduleArchiveAutoHide();
    }
    pullDist = 0;
  }

  // Touch support (Android / iOS)
  els.chatList.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) onPullStart(e.touches[0].clientY);
  }, { passive: true });
  els.chatList.addEventListener("touchmove", (e) => {
    if (pulling && e.touches.length === 1) {
      onPullMove(e.touches[0].clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    }
  }, { passive: false });
  els.chatList.addEventListener("touchend", onPullEnd);
  els.chatList.addEventListener("touchcancel", onPullEnd);

  // Mouse drag support (Desktop preview)
  els.chatList.addEventListener("mousedown", (e) => {
    if (e.button === 0) onPullStart(e.clientY);
  });
  window.addEventListener("mousemove", (e) => {
    if (pulling) onPullMove(e.clientY);
  });
  window.addEventListener("mouseup", onPullEnd);

  // Push/Swipe UP on chat list to immediately tuck away temporarily revealed Archived Chats
  let pushUpStartY = 0;
  let trackingPushUp = false;
  els.chatList.addEventListener("touchstart", (e) => {
    if (!state.archivePinned && state.archiveRevealed && !state.showArchived && e.touches.length === 1) {
      trackingPushUp = true;
      pushUpStartY = e.touches[0].clientY;
    }
  }, { passive: true });
  els.chatList.addEventListener("touchmove", (e) => {
    if (!trackingPushUp || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - pushUpStartY;
    if (dy < -28) {
      trackingPushUp = false;
      hideRevealedArchiveSmooth();
    }
  }, { passive: true });
  els.chatList.addEventListener("touchend", () => { trackingPushUp = false; });
  els.chatList.addEventListener("wheel", (e) => {
    if (!state.archivePinned && state.archiveRevealed && !state.showArchived && e.deltaY > 18) {
      hideRevealedArchiveSmooth();
    }
  }, { passive: true });
})();

let archiveAutoHideTimer = null;
function clearArchiveAutoHide() {
  if (archiveAutoHideTimer) {
    clearTimeout(archiveAutoHideTimer);
    archiveAutoHideTimer = null;
  }
}
async function hideRevealedArchiveSmooth() {
  clearArchiveAutoHide();
  if (state.archivePinned || !state.archiveRevealed || state.showArchived) return;
  const archRow = $("archive-folder-row");
  if (archRow) {
    archRow.classList.add("archive-hiding");
    await new Promise((r) => setTimeout(r, 230));
  }
  state.archiveRevealed = false;
  renderChatList();
}
function scheduleArchiveAutoHide() {
  clearArchiveAutoHide();
  if (state.archivePinned || !state.archiveRevealed) return;
  archiveAutoHideTimer = setTimeout(() => {
    hideRevealedArchiveSmooth();
  }, 5000);
}

// Peer Profile / Chat Info Page (opened via top-right Info icon, not header name/avatar)
els.btnClosePeerProfile.addEventListener("click", closePeerProfilePage);

// In-Chat Search Bar listeners
els.inputChatSearch.addEventListener("input", scheduleInChatSearch);
els.inputChatSearch.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    stepInChatSearch(e.shiftKey ? 1 : -1);
  } else if (e.key === "Escape") {
    closeInChatSearch();
  }
});
els.btnChatSearchPrev.addEventListener("click", () => stepInChatSearch(-1));
els.btnChatSearchNext.addEventListener("click", () => stepInChatSearch(1));
els.btnCloseChatSearch.addEventListener("click", closeInChatSearch);

els.btnProfMute.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  await toggleMuteChat(state.activeChatUid);
  await refreshPeerProfilePage();
});

els.btnProfPin.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  await togglePinChat(state.activeChatUid);
  await refreshPeerProfilePage();
});

async function toggleChatNotifEncrypt(chatUid) {
  if (!chatUid || chatUid === SAVED_CHAT_UID) return false;
  const contact = await db.contacts.get(chatUid);
  if (!contact) return false;
  const nextVal = !Boolean(contact.notifEncrypt);
  await db.contacts.update(chatUid, { notifEncrypt: nextVal });
  if (state.mode === "firebase" && state.user && state.firebase) {
    try {
      const { rtdb, ref, set, remove } = state.firebase;
      const privRef = ref(rtdb, `pushSubs/${state.user.uid}/_privacy/${chatUid}`);
      if (nextVal) {
        await set(privRef, true);
      } else {
        await remove(privRef);
      }
    } catch (err) {
      console.warn("Notif privacy RTDB sync error:", err);
    }
  }
  await refreshContacts();
  showToast(
    nextVal
      ? "Encrypted notifications ON — alerts will hide message text."
      : "Encrypted notifications OFF — alerts will show message text normally."
  );
  return nextVal;
}
window.toggleChatNotifEncrypt = toggleChatNotifEncrypt;

const btnProfNotifEncrypt = $("btn-prof-notif-encrypt");
if (btnProfNotifEncrypt) {
  btnProfNotifEncrypt.addEventListener("click", async () => {
    if (!state.activeChatUid) return;
    await toggleChatNotifEncrypt(state.activeChatUid);
    await refreshPeerProfilePage();
  });
}

els.btnProfCopyHandle.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  const contact = await db.contacts.get(state.activeChatUid);
  if (!contact) return;
  copyText(String(contact.username || "").replace(/^@+/, ""));
  els.btnProfCopyHandle.classList.add("copied");
  els.iconProfCopy.innerHTML = `<polyline points="20 6 9 17 4 12"></polyline>`;
  setTimeout(() => {
    els.btnProfCopyHandle.classList.remove("copied");
    els.iconProfCopy.innerHTML = `<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>`;
  }, 1400);
});

els.btnProfMessage.addEventListener("click", () => {
  closePeerProfilePage();
  if (!els.composerForm.classList.contains("hidden")) {
    els.composerInput.focus();
  }
});

els.profileNicknameLine.addEventListener("click", () => {
  els.panelProfNickname.classList.remove("hidden");
});

els.btnProfPinnedToggle.addEventListener("click", () => {
  els.panelProfPinned.classList.toggle("hidden");
});

els.btnProfSavedToggle.addEventListener("click", () => {
  els.panelProfSaved.classList.toggle("hidden");
});

// Pinned Message Banner click (jump & cycle) + unpin button
els.pinnedMsgBar.addEventListener("click", () => {
  const pinned = state.messages.filter((m) => !m.unsent && m.pinned);
  if (pinned.length === 0) return;
  const target = pinned[getPinnedCycleIndex() % pinned.length];
  jumpToMessageBubble(target.clientMsgId);
  if (pinned.length > 1) {
    setPinnedCycleIndex((getPinnedCycleIndex() + 1) % pinned.length);
    updatePinnedMsgBanner();
  }
});

els.btnUnpinBanner.addEventListener("click", (e) => {
  e.stopPropagation();
  openPinnedMessagesPage();
});

els.btnClosePinnedPage.addEventListener("click", closePinnedMessagesPage);

els.btnPinnedUnpinAll.addEventListener("click", () => {
  els.pinnedUnpinAllConfirm.classList.toggle("hidden");
});

els.btnCancelUnpinAll.addEventListener("click", () => {
  els.pinnedUnpinAllConfirm.classList.add("hidden");
});

els.btnConfirmUnpinAll.addEventListener("click", async () => {
  els.pinnedUnpinAllConfirm.classList.add("hidden");
  const pinned = state.messages.filter((m) => !m.unsent && m.pinned);
  if (pinned.length === 0) return;
  for (const pm of pinned) {
    await db.messages.where("clientMsgId").equals(pm.clientMsgId).modify({ pinned: false });
    await pushControlEnvelope(pm.chatUid, {
      type: "pin",
      targetMsgId: pm.clientMsgId,
      pinned: false
    });
  }
  if (state.activeChatUid) {
    await loadMessages(state.activeChatUid);
  }
  showToast(`Unpinned ${pinned.length} message${pinned.length > 1 ? "s" : ""}.`);
});

// Block / Unblock handlers
els.btnProfBlock.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  const contact = await db.contacts.get(state.activeChatUid);
  if (!contact) return;
  if (contact.blocked) {
    await setContactBlocked(contact.uid, false);
  } else {
    els.confirmProfBlock.classList.toggle("hidden");
  }
});
els.btnCancelProfBlock.addEventListener("click", () => {
  els.confirmProfBlock.classList.add("hidden");
});
els.btnConfirmProfBlock.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  els.confirmProfBlock.classList.add("hidden");
  await setContactBlocked(state.activeChatUid, true);
});
els.btnUnblockBanner.addEventListener("click", async () => {
  if (state.activeChatUid) await setContactBlocked(state.activeChatUid, false);
});

// Report User handlers
let selectedReportReason = "Spam";
els.btnProfReport.addEventListener("click", () => {
  els.panelProfReport.classList.toggle("hidden");
});
els.btnCancelReport.addEventListener("click", () => {
  els.panelProfReport.classList.add("hidden");
  els.inputReportNote.value = "";
});
els.reportReasonGrid.querySelectorAll(".report-reason-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    els.reportReasonGrid.querySelectorAll(".report-reason-chip").forEach((c) => c.classList.remove("selected"));
    chip.classList.add("selected");
    selectedReportReason = chip.dataset.reason || "Spam";
  });
});

async function handleSubmitReport(andBlock) {
  if (!state.activeChatUid) return;
  const contact = await db.contacts.get(state.activeChatUid);
  if (!contact) return;
  const note = els.inputReportNote.value.trim();
  const prev = await db.meta.get("userReports");
  const reports = Array.isArray(prev?.value) ? prev.value : [];
  reports.push({
    targetUid: contact.uid,
    targetUsername: contact.username,
    reason: selectedReportReason,
    note,
    timestamp: Date.now()
  });
  await db.meta.put({ key: "userReports", value: reports });
  els.panelProfReport.classList.add("hidden");
  els.inputReportNote.value = "";
  if (andBlock) {
    await setContactBlocked(contact.uid, true);
    showToast(`Reported (@${contact.username}) & blocked.`);
  } else {
    showToast(`Report submitted for @${contact.username}.`);
  }
}

els.btnSubmitReport.addEventListener("click", () => handleSubmitReport(false));
els.btnSubmitReportBlock.addEventListener("click", () => handleSubmitReport(true));

els.btnProfSearchQuick.addEventListener("click", openInChatSearch);

function closeNicknameEditForms() {
  if (els.formProfNickname) els.formProfNickname.classList.add("hidden");
  const fMy = $("form-my-nickname");
  if (fMy) fMy.classList.add("hidden");
  const cPeer = $("nick-card-peer");
  const cSelf = $("nick-card-self");
  if (cPeer) cPeer.classList.remove("is-editing");
  if (cSelf) cSelf.classList.remove("is-editing");
}

els.btnProfNicknameToggle.addEventListener("click", () => {
  els.panelProfNickname.classList.toggle("hidden");
  // Never auto-open keyboard when opening Nicknames; start clean in view mode
  closeNicknameEditForms();
});

const rowEditPeerNick = $("row-edit-peer-nick");
const rowEditSelfNick = $("row-edit-self-nick");
if (rowEditPeerNick) {
  rowEditPeerNick.addEventListener("click", () => {
    const wasHidden = els.formProfNickname.classList.contains("hidden");
    closeNicknameEditForms();
    if (wasHidden) {
      els.formProfNickname.classList.remove("hidden");
      const cPeer = $("nick-card-peer");
      if (cPeer) cPeer.classList.add("is-editing");
      els.inputProfNickname.focus();
      const len = els.inputProfNickname.value.length;
      try { els.inputProfNickname.setSelectionRange(len, len); } catch {}
    }
  });
}
if (rowEditSelfNick) {
  rowEditSelfNick.addEventListener("click", () => {
    const fMy = $("form-my-nickname");
    const inMy = $("input-my-nickname");
    if (!fMy || !inMy) return;
    const wasHidden = fMy.classList.contains("hidden");
    closeNicknameEditForms();
    if (wasHidden) {
      fMy.classList.remove("hidden");
      const cSelf = $("nick-card-self");
      if (cSelf) cSelf.classList.add("is-editing");
      inMy.focus();
      const len = inMy.value.length;
      try { inMy.setSelectionRange(len, len); } catch {}
    }
  });
}

async function saveSharedNickname(role, rawValue) {
  if (!state.activeChatUid || !state.user) return;
  const uid = state.activeChatUid;
  const contact = await db.contacts.get(uid);
  if (!contact || contact.deletedAccount) return;
  const nick = (rawValue || "").trim().slice(0, 32);
  const prevNick = (role === "peer" ? (contact.nickname || "") : (contact.myNickname || "")).trim();
  if (prevNick === nick) {
    showToast("No nickname changes to save.");
    return;
  }

  if (role === "peer") {
    await db.contacts.update(uid, { nickname: nick });
  } else {
    await db.contacts.update(uid, { myNickname: nick });
  }

  const targetName = contact.displayName || ("@" + contact.username);
  const sysText = role === "peer"
    ? (nick ? `You set ${targetName}'s nickname to ${nick}` : `You cleared ${targetName}'s nickname`)
    : (nick ? `You set your nickname to ${nick}` : `You cleared your nickname`);
  await addChatSystemNotice(uid, sysText);

  const updated = await db.contacts.get(uid);
  if (updated) els.peerName.textContent = getContactDisplayName(updated);
  await refreshContacts();
  await refreshPeerProfilePage();

  if (uid !== SAVED_CHAT_UID && isContactAccepted(contact)) {
    await pushControlEnvelope(uid, {
      type: "chat_nickname",
      targetUid: role === "peer" ? uid : state.user.uid,
      nickname: nick
    });
  }
  if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
  showToast(
    role === "peer"
      ? (nick ? `Nickname set to "${nick}"` : "Nickname reset")
      : (nick ? `Your nickname set to "${nick}"` : "Your nickname reset")
  );
}

els.formProfNickname.addEventListener("submit", async (e) => {
  e.preventDefault();
  await saveSharedNickname("peer", els.inputProfNickname.value);
  closeNicknameEditForms();
});

els.btnClearNickname.addEventListener("click", async () => {
  await saveSharedNickname("peer", "");
  closeNicknameEditForms();
});

const formMyNickname = $("form-my-nickname");
const inputMyNickname = $("input-my-nickname");
const btnClearMyNickname = $("btn-clear-my-nickname");
if (formMyNickname && inputMyNickname) {
  formMyNickname.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveSharedNickname("self", inputMyNickname.value);
    closeNicknameEditForms();
  });
}
if (btnClearMyNickname) {
  btnClearMyNickname.addEventListener("click", async () => {
    await saveSharedNickname("self", "");
    closeNicknameEditForms();
  });
}

els.btnProfThemeToggle.addEventListener("click", () => {
  els.panelProfTheme.classList.toggle("hidden");
});

els.btnProfSearchToggle.addEventListener("click", openInChatSearch);

els.btnProfMediaToggle.addEventListener("click", async () => {
  els.panelProfMedia.classList.toggle("hidden");
  if (!els.panelProfMedia.classList.contains("hidden")) {
    const validMsgs = state.messages.filter((m) => !m.unsent);
    renderProfileMediaContent(extractLinksFromMessages(validMsgs));
  }
});

els.tabProfLinks.addEventListener("click", () => {
  profileMediaTab = "links";
  const validMsgs = state.messages.filter((m) => !m.unsent);
  renderProfileMediaContent(extractLinksFromMessages(validMsgs));
});

els.tabProfMedia.addEventListener("click", () => {
  profileMediaTab = "media";
  renderProfileMediaContent([]);
});

els.btnProfArchive.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  await toggleArchiveChat(state.activeChatUid);
  await refreshPeerProfilePage();
});

els.btnProfClearMsgs.addEventListener("click", () => {
  els.confirmProfClear.classList.toggle("hidden");
});
els.btnCancelProfClear.addEventListener("click", () => {
  els.confirmProfClear.classList.add("hidden");
});
els.btnConfirmProfClear.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  const uid = state.activeChatUid;
  await db.messages.where("chatUid").equals(uid).delete();
  await db.contacts.update(uid, { lastMessage: "", unreadCount: 0 });
  els.confirmProfClear.classList.add("hidden");
  await refreshContacts();
  await loadMessages(uid);
  await updateDbStats();
  await refreshPeerProfilePage();
  showToast("Local messages cleared.");
});

els.btnProfDeleteChat.addEventListener("click", () => {
  els.confirmProfDelete.classList.toggle("hidden");
});
els.btnCancelProfDelete.addEventListener("click", () => {
  els.confirmProfDelete.classList.add("hidden");
});
els.btnConfirmProfDelete.addEventListener("click", async () => {
  if (!state.activeChatUid) return;
  const uid = state.activeChatUid;
  closePeerProfilePage();
  await deleteSingleChat(uid);
});

// Top-right Chat Info Icon -> opens Peer Profile / Chat Info page directly
els.btnActiveChatMenu.addEventListener("click", () => {
  if (!state.activeChatUid) return;
  if (state.activeChatUid === SAVED_CHAT_UID) {
    openChatActionsModal(SAVED_CHAT_UID);
  } else {
    openPeerProfilePage();
  }
});
els.btnCloseChatActions.addEventListener("click", closeChatActionsModal);
els.chatActionsModal.addEventListener("click", (e) => {
  if (e.target === els.chatActionsModal) closeChatActionsModal();
});

els.btnActionPin.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const uid = state.menuTargetUid;
  closeChatActionsModal();
  await togglePinChat(uid);
});

els.btnActionMute.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const uid = state.menuTargetUid;
  closeChatActionsModal();
  await toggleMuteChat(uid);
});

els.btnActionArchive.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const uid = state.menuTargetUid;
  closeChatActionsModal();
  await toggleArchiveChat(uid);
});

els.btnActionBlock.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const c = await db.contacts.get(state.menuTargetUid);
  if (!c) return;
  els.deleteChatConfirm.classList.add("hidden");
  if (c.blocked) {
    els.blockChatConfirmText.textContent = "Unblock this user so they can message you again?";
    els.btnConfirmBlockChat.textContent = "Unblock";
  } else {
    els.blockChatConfirmText.textContent = "Block this user? They won't be able to send you messages until you unblock them.";
    els.btnConfirmBlockChat.textContent = "Block";
  }
  els.blockChatConfirm.classList.remove("hidden");
});

els.btnCancelBlockChat.addEventListener("click", () => {
  els.blockChatConfirm.classList.add("hidden");
});

els.btnConfirmBlockChat.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const uid = state.menuTargetUid;
  closeChatActionsModal();
  const c = await db.contacts.get(uid);
  if (!c) return;
  const nextBlocked = !c.blocked;
  await db.contacts.update(uid, { blocked: nextBlocked });
  await refreshContacts();
  if (state.activeChatUid === uid) syncBlockedComposerUI({ ...c, blocked: nextBlocked });
  showToast(nextBlocked ? "User blocked." : "User unblocked.");
});

// Integrated Header Search Controls & Profile Chip Quick-Open
if (els.btnToggleHomeSearch && els.homeSearchPanel) {
  els.btnToggleHomeSearch.addEventListener("click", () => {
    const opening = els.homeSearchPanel.classList.contains("hidden");
    els.homeSearchPanel.classList.toggle("hidden", !opening);
    els.btnToggleHomeSearch.classList.toggle("active", opening);
    if (opening) {
      els.searchInput.focus();
    } else {
      els.searchInput.value = "";
      state.searchFilter = "";
      els.searchFeedback.classList.add("hidden");
      renderChatList();
    }
  });
}

const btnClearHomeSearch = $("btn-clear-home-search");
const syncHomeSearchClearUI = () => {
  const hasVal = Boolean(els.searchInput && els.searchInput.value.trim().length > 0);
  if (btnClearHomeSearch) btnClearHomeSearch.classList.toggle("hidden", !hasVal);
  if (els.searchForm) els.searchForm.classList.toggle("has-value", hasVal);
};
if (els.searchInput) {
  els.searchInput.addEventListener("input", syncHomeSearchClearUI);
  syncHomeSearchClearUI();
}
if (btnClearHomeSearch) {
  btnClearHomeSearch.addEventListener("click", () => {
    if (els.searchInput) {
      els.searchInput.value = "";
      els.searchInput.focus();
    }
    state.searchFilter = "";
    if (els.searchFeedback) els.searchFeedback.classList.add("hidden");
    syncHomeSearchClearUI();
    renderChatList();
  });
}
if (els.signedInChip && els.btnSettings) {
  els.signedInChip.addEventListener("click", () => {
    els.btnSettings.click();
  });
  els.signedInChip.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.btnSettings.click();
    }
  });
}

els.btnActionDeleteChat.addEventListener("click", () => {
  els.blockChatConfirm.classList.add("hidden");
  els.deleteChatConfirm.classList.remove("hidden");
});
els.btnCancelDeleteChat.addEventListener("click", () => {
  els.deleteChatConfirm.classList.add("hidden");
});
els.btnConfirmDeleteChat.addEventListener("click", async () => {
  if (!state.menuTargetUid) return;
  const uid = state.menuTargetUid;
  closeChatActionsModal();
  await deleteSingleChat(uid);
});

// Dismiss floating reaction bar & slim bottom action bar on outside tap or scroll
els.floatingReactBackdrop.addEventListener("click", closeFloatingReactionBar);
const btnScrollBottom = $("btn-scroll-bottom");
let scrollFabRaf = 0;

let lastScrollBtnHidden = true;

function updateScrollBottomBtn() {
  if (!btnScrollBottom || !els.messagesContainer) return;
  const el = els.messagesContainer;
  const shouldHide = (el.scrollHeight - el.scrollTop - el.clientHeight) <= 160;
  if (shouldHide !== lastScrollBtnHidden) {
    lastScrollBtnHidden = shouldHide;
    btnScrollBottom.classList.toggle("is-hidden", shouldHide);
  }
}

if (btnScrollBottom) {
  btnScrollBottom.addEventListener("click", () => {
    chatStickToBottom = true;
    btnScrollBottom.classList.add("is-hidden");
    smoothScrollContainerTo(
      els.messagesContainer,
      () => els.messagesContainer.scrollHeight - els.messagesContainer.clientHeight,
      320,
      () => {
        pinMessagesToBottom(true);
      }
    );
  });
}

const cancelPendingAutoPin = () => {
  if (bottomPinSettleTimer) {
    clearTimeout(bottomPinSettleTimer);
    bottomPinSettleTimer = null;
  }
};
els.messagesContainer.addEventListener("touchstart", cancelPendingAutoPin, { passive: true });
els.messagesContainer.addEventListener("wheel", cancelPendingAutoPin, { passive: true });
els.messagesContainer.addEventListener("pointerdown", cancelPendingAutoPin, { passive: true });

els.messagesContainer.addEventListener("scroll", () => {
  if (state.activeActionMsg) closeFloatingReactionBar();
  if (scrollFabRaf) return;
  scrollFabRaf = requestAnimationFrame(() => {
    scrollFabRaf = 0;
    if (!isProgrammaticChatScroll) {
      const el = els.messagesContainer;
      const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      lastObservedScrollHeight = el.scrollHeight;
      chatStickToBottom = distFromBottom <= 72;
      if (!chatStickToBottom) cancelPendingAutoPin();
    }
    updateScrollBottomBtn();
  });
}, { passive: true });

// Slim Bottom Icon Action Bar handlers
els.btnMsgCopy.addEventListener("click", () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) copyText(msg.text);
});

els.btnMsgReply.addEventListener("click", () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) startReplyingToMessage(msg);
});

els.btnMsgForward.addEventListener("click", async () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) await openForwardModal(msg);
});

els.btnCloseForward.addEventListener("click", closeForwardModal);
els.forwardModal.addEventListener("click", (e) => {
  if (e.target === els.forwardModal) closeForwardModal();
});
els.forwardSearchInput.addEventListener("input", renderForwardContactList);

els.btnMsgSave.addEventListener("click", async () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) await saveMessageToSavedChat(msg);
});

els.btnCancelReply.addEventListener("click", cancelReplyingToMessage);

els.btnMsgPin.addEventListener("click", async () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) await togglePinMessage(msg);
});

els.btnMsgEdit.addEventListener("click", () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg && !msg.unsent) startEditingMessage(msg);
});

els.btnMsgUnsend.addEventListener("click", async () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg) await unsendMessageForBoth(msg);
});

els.btnMsgDeleteMe.addEventListener("click", async () => {
  const msg = state.activeActionMsg;
  closeFloatingReactionBar();
  if (msg) await deleteMessageForMe(msg);
});

// Reaction Picker & Customizer Modal handlers
els.btnCloseReactionPicker.addEventListener("click", closeReactionPickerModal);
els.reactionPickerModal.addEventListener("click", (e) => {
  if (e.target === els.reactionPickerModal) closeReactionPickerModal();
});

els.btnToggleCustomizeReact.addEventListener("click", () => {
  state.customizingReactions = !state.customizingReactions;
  renderReactionPickerGrid();
});

els.btnResetReactions.addEventListener("click", async () => {
  state.quickReactions = [...DEFAULT_QUICK_REACTIONS];
  await db.meta.put({ key: "quickReactions", value: [...state.quickReactions] });
  renderReactionPickerGrid();
  showToast("Quick reactions reset.");
});

els.btnSaveReactions.addEventListener("click", () => {
  if (state.quickReactions.length < 6) {
    for (const k of DEFAULT_QUICK_REACTIONS) {
      if (state.quickReactions.length >= 6) break;
      if (!state.quickReactions.includes(k)) state.quickReactions.push(k);
    }
    db.meta.put({ key: "quickReactions", value: [...state.quickReactions] });
  }
  state.customizingReactions = false;
  renderReactionPickerGrid();
  showToast("Quick reaction bar saved!");
});

els.btnCancelEdit.addEventListener("click", cancelEditingMessage);

// Initial @username claim
els.usernameInput.addEventListener("input", () => {
  const cleaned = normalizeHandle(els.usernameInput.value);
  els.usernameInput.value = cleaned;
  if (!cleaned) {
    els.usernameHint.textContent = "3–20 characters: lowercase letters, numbers, underscores.";
    els.usernameHint.className = "field-hint";
  } else if (!isValidHandle(cleaned)) {
    els.usernameHint.textContent = "Use 3–20 lowercase letters, numbers, or underscores only.";
    els.usernameHint.className = "field-hint err";
  } else {
    els.usernameHint.textContent = `Looks good: @${cleaned}`;
    els.usernameHint.className = "field-hint ok";
  }
});

let usernameCheckTimer = null;
let usernameCheckSeq = 0;
let lastCheckedHandle = "";
let lastCheckedAvailable = null;

const setUsernameAvailBadge = (status) => {
  const badge = $("username-avail-badge");
  if (!badge) return;
  badge.className = "username-avail-badge";
  if (status === "checking") {
    badge.classList.add("checking");
    badge.title = "Checking availability...";
    badge.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>`;
  } else if (status === "ok") {
    badge.classList.add("ok");
    badge.title = "Username available";
    badge.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (status === "taken") {
    badge.classList.add("taken");
    badge.title = "Username already taken";
    badge.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  } else {
    badge.classList.add("hidden");
    badge.innerHTML = "";
  }
};

if (els.usernameInput) {
  els.usernameInput.addEventListener("input", () => {
    const raw = els.usernameInput.value;
    const handle = normalizeHandle(raw);
    if (usernameCheckTimer) clearTimeout(usernameCheckTimer);
    lastCheckedHandle = "";
    lastCheckedAvailable = null;

    if (!handle) {
      setUsernameAvailBadge("hide");
      els.usernameHint.textContent = "3–20 characters: lowercase letters, numbers, underscores.";
      els.usernameHint.className = "field-hint";
      return;
    }
    if (!isValidHandle(handle)) {
      setUsernameAvailBadge("taken");
      els.usernameHint.textContent = "Use 3–20 lowercase letters, numbers, or underscores only.";
      els.usernameHint.className = "field-hint err";
      return;
    }

    setUsernameAvailBadge("checking");
    els.usernameHint.textContent = `Checking @${handle}...`;
    els.usernameHint.className = "field-hint";
    const mySeq = ++usernameCheckSeq;

    usernameCheckTimer = setTimeout(async () => {
      try {
        let exists = false;
        if (state.mode === "firebase" && state.firebase) {
          const snap = await state.firebase.get(state.firebase.ref(state.firebase.rtdb, `usernames/${handle}`));
          exists = snap.exists();
        }
        if (mySeq !== usernameCheckSeq) return;
        lastCheckedHandle = handle;
        lastCheckedAvailable = !exists;
        if (exists) {
          setUsernameAvailBadge("taken");
          els.usernameHint.textContent = `@${handle} is already taken. Try another.`;
          els.usernameHint.className = "field-hint err";
        } else {
          setUsernameAvailBadge("ok");
          els.usernameHint.textContent = `@${handle} is available!`;
          els.usernameHint.className = "field-hint ok";
        }
      } catch (_) {
        if (mySeq !== usernameCheckSeq) return;
        setUsernameAvailBadge("hide");
      }
    }, 320);
  });
}

els.usernameForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nameInp = $("setup-display-name-input");
  const customName = nameInp ? nameInp.value.trim() : "";
  if (!customName || customName.length < 1) {
    els.usernameHint.textContent = "Please enter your display name.";
    els.usernameHint.className = "field-hint err";
    if (nameInp) nameInp.focus();
    return;
  }

  const handle = normalizeHandle(els.usernameInput.value);
  if (!isValidHandle(handle)) {
    setUsernameAvailBadge("taken");
    els.usernameHint.textContent = "Use 3–20 lowercase letters, numbers, or underscores only.";
    els.usernameHint.className = "field-hint err";
    return;
  }
  if (lastCheckedHandle === handle && lastCheckedAvailable === false) {
    setUsernameAvailBadge("taken");
    els.usernameHint.textContent = `@${handle} is already taken. Try another.`;
    els.usernameHint.className = "field-hint err";
    return;
  }

  els.btnClaimUsername.disabled = true;
  els.btnClaimUsername.textContent = "Saving profile...";
  try {
    await claimUsername(handle, customName);
    showToast(`Welcome, ${customName} (@${handle})!`);
  } catch (err) {
    setUsernameAvailBadge("taken");
    els.usernameHint.textContent = err.message || "Could not claim username.";
    els.usernameHint.className = "field-hint err";
  } finally {
    els.btnClaimUsername.disabled = false;
    els.btnClaimUsername.textContent = "Save Profile & Start Chatting";
  }
});

// Search @username
els.searchInput.addEventListener("input", () => {
  state.searchFilter = els.searchInput.value;
  if (!state.searchFilter.trim()) {
    els.searchFeedback.classList.add("hidden");
  }
  renderChatList();
});

els.searchForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.user || !state.user.username) {
    openAuthModal();
    return;
  }
  const handle = normalizeHandle(els.searchInput.value);
  if (!handle) {
    els.searchFeedback.classList.add("hidden");
    return;
  }
  if (!isValidHandle(handle)) {
    renderSearchFeedback({ error: "Enter a valid @username (3–20 letters, numbers, _)." });
    return;
  }

  els.searchFeedback.classList.remove("hidden");
  els.searchFeedback.innerHTML = `<div class="search-status">Searching @${handle}...</div>`;

  try {
    const result = await lookupUsername(handle);
    renderSearchFeedback(result);
  } catch (err) {
    console.error("Lookup error:", err);
    renderSearchFeedback({ error: "Lookup failed. Check connection or RTDB rules." });
  }
});

let suppressNextPopstateClose = false;
function closeActiveChatToList(fromPopstate = false) {
  activeOpenChatToken++;
  clearMyTyping();
  cancelEditingMessage();
  cancelReplyingToMessage();
  closePeerProfilePage();
  closeInChatSearch();
  state.activeChatUid = null;
  state.messages = [];
  if (typeof window.hideInChatIncomingBanner === "function") window.hideInChatIncomingBanner(true);
  if (typeof window.updateBackUnreadBadge === "function") window.updateBackUnreadBadge();
  if (els.messagesContainer) {
    els.messagesContainer.innerHTML = "";
    els.messagesContainer.scrollTop = 0;
    lastObservedScrollHeight = 0;
  }
  if (els.pinnedMsgBanner) els.pinnedMsgBanner.classList.add("hidden");
  els.activeChat.classList.add("hidden");
  els.emptyChatState.classList.remove("hidden");
  if (typeof window.flushSmartDraftNow === "function" && state.activeChatUid && !state.editingMsg) {
    window.flushSmartDraftNow(state.activeChatUid);
  }
  els.viewApp.setAttribute("data-mobile-view", "list");
  renderChatList();

  if (!fromPopstate) {
    try {
      if (window.history.state && window.history.state.niribiliView === "chat") {
        suppressNextPopstateClose = true;
        window.history.back();
      }
    } catch {}
  }
}

els.btnMobileBack.addEventListener("click", () => {
  closeActiveChatToList(false);
});

function handleReturnToAppFocus() {
  if (!document.hidden && state.activeChatUid && isChatCurrentlyViewed(state.activeChatUid)) {
    sendSeenReceiptsForChat(state.activeChatUid);
  }
}
document.addEventListener("visibilitychange", handleReturnToAppFocus);
window.addEventListener("focus", handleReturnToAppFocus);

window.addEventListener("popstate", () => {
  if (suppressNextPopstateClose) {
    suppressNextPopstateClose = false;
    return;
  }
  // Gracefully close any top-level modal/overlay first
  const lightbox = document.getElementById("photo-lightbox");
  if (lightbox && !lightbox.classList.contains("hidden")) {
    const closeBtn = document.getElementById("btn-lightbox-close");
    if (closeBtn) closeBtn.click();
    else lightbox.classList.add("hidden");
    try { window.history.pushState({ niribiliView: "chat", chatUid: state.activeChatUid || "" }, "", window.location.pathname + window.location.search); } catch {}
    return;
  }
  const schedPickerSheet = document.getElementById("schedule-msg-sheet");
  if (schedPickerSheet && !schedPickerSheet.classList.contains("hidden")) {
    schedPickerSheet.classList.add("hidden");
    try { window.history.pushState({ niribiliView: "chat", chatUid: state.activeChatUid || "" }, "", window.location.pathname + window.location.search); } catch {}
    return;
  }
  const schedListSheet = document.getElementById("scheduled-list-sheet");
  if (schedListSheet && !schedListSheet.classList.contains("hidden")) {
    schedListSheet.classList.add("hidden");
    try { window.history.pushState({ niribiliView: "chat", chatUid: state.activeChatUid || "" }, "", window.location.pathname + window.location.search); } catch {}
    return;
  }
  const customThemePage = document.getElementById("custom-theme-page");
  if (customThemePage && !customThemePage.classList.contains("hidden")) {
    customThemePage.classList.add("hidden");
    try { window.history.pushState({ niribiliView: "chat", chatUid: state.activeChatUid || "" }, "", window.location.pathname + window.location.search); } catch {}
    return;
  }
  const adminModal = document.getElementById("admin-panel-modal");
  if (adminModal && !adminModal.classList.contains("hidden")) {
    adminModal.classList.add("hidden");
    return;
  }
  if (els.settingsModal && !els.settingsModal.classList.contains("hidden")) {
    if (typeof closeSettingsModal === "function") closeSettingsModal();
    else els.settingsModal.classList.add("hidden");
    return;
  }
  const peerProfilePage = document.getElementById("peer-profile-page");
  if (peerProfilePage && !peerProfilePage.classList.contains("hidden")) {
    closePeerProfilePage();
    try { window.history.pushState({ niribiliView: "chat", chatUid: state.activeChatUid || "" }, "", window.location.pathname + window.location.search); } catch {}
    return;
  }
  if (state.activeChatUid || els.viewApp.getAttribute("data-mobile-view") === "chat") {
    closeActiveChatToList(true);
  }
});

initInChatBackgroundAlertSystem({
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
});

initBatterySaverMode({
  $,
  showToast
});

const btnSendMsgReq = $("btn-send-msg-request");
if (btnSendMsgReq) {
  btnSendMsgReq.addEventListener("click", async () => {
    if (state.activeChatUid) await sendMessageRequest(state.activeChatUid);
  });
}
const btnResendMsgReq = $("btn-resend-msg-request");
if (btnResendMsgReq) {
  btnResendMsgReq.addEventListener("click", async () => {
    if (!state.activeChatUid) return;
    btnResendMsgReq.disabled = true;
    await sendMessageRequest(state.activeChatUid);
    showToast("Message request resent!");
    btnResendMsgReq.disabled = false;
  });
}
const btnCancelMsgReq = $("btn-cancel-msg-request");
if (btnCancelMsgReq) {
  btnCancelMsgReq.addEventListener("click", async () => {
    if (state.activeChatUid) await cancelMessageRequest(state.activeChatUid);
  });
}
const btnAcceptMsgReq = $("btn-accept-msg-request");
if (btnAcceptMsgReq) {
  btnAcceptMsgReq.addEventListener("click", async () => {
    if (state.activeChatUid) await acceptMessageRequest(state.activeChatUid);
  });
}
const btnDeclineMsgReq = $("btn-decline-msg-request");
if (btnDeclineMsgReq) {
  btnDeclineMsgReq.addEventListener("click", async () => {
    if (state.activeChatUid) await declineMessageRequest(state.activeChatUid);
  });
}

let _composerResizeRaf = 0;
state._composerWasMultiLine = false;
els.composerInput.addEventListener("input", () => {
  const val = els.composerInput.value;
  const mightWrap = state._composerWasMultiLine || val.length > 26 || val.includes("\n");
  if (mightWrap && !_composerResizeRaf) {
    _composerResizeRaf = requestAnimationFrame(() => {
      _composerResizeRaf = 0;
      els.composerInput.style.height = "auto";
      const nextH = Math.min(els.composerInput.scrollHeight, 130);
      els.composerInput.style.height = nextH + "px";
      state._composerWasMultiLine = nextH > 46;
    });
  }

  if (state.activeChatUid && !state.editingMsg) {
    if (val.trim().length > 0) {
      signalMyTyping(state.activeChatUid);
    } else {
      clearMyTyping();
    }
    if (typeof window.scheduleSmartDraftSave === "function") {
      window.scheduleSmartDraftSave(state.activeChatUid, val);
    }
  }
});

els.composerInput.addEventListener("keydown", (e) => {
  // Enter always inserts a new line; messages are sent strictly via the Send button
  if (e.key === "Escape" && state.editingMsg) {
    cancelEditingMessage();
  }
});

// Live VisualViewport lock: 0px gap above mobile keyboard & fixed header/pinned bar at all times
(function setupVisualViewportLock() {
  const root = document.documentElement;
  let baseHeight = window.innerHeight;
  let wasKeyboardOpen = false;

  let lastVvh = -1;
  let lastVvt = -1;
  let lastKbOpen = null;

  function syncViewport() {
    const vv = window.visualViewport;
    const vvh = vv ? Math.round(vv.height) : window.innerHeight;
    const vvt = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
    if (!wasKeyboardOpen && vvh > baseHeight) {
      baseHeight = vvh;
    }
    const kbOpen = vv ? (vvh < Math.max(baseHeight, window.innerHeight) - 110) : false;
    if (!kbOpen) {
      const lockedH = Math.max(baseHeight, window.innerHeight, vvh);
      if (lockedH > 0) root.style.setProperty("--chat-wallpaper-h", `${lockedH}px`);
    }
    const vvhChanged = vvh !== lastVvh;
    if (vvhChanged) {
      root.style.setProperty("--vvh", `${vvh}px`);
      lastVvh = vvh;
    }
    if (vvt !== lastVvt) {
      root.style.setProperty("--vvt", `${vvt}px`);
      lastVvt = vvt;
    }
    if (kbOpen !== lastKbOpen) {
      root.classList.toggle("keyboard-open", kbOpen);
      lastKbOpen = kbOpen;
    }

    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
    if (((kbOpen && !wasKeyboardOpen) || (vvhChanged && chatStickToBottom)) && els.messagesContainer) {
      pinMessagesToBottom(false);
    }
    wasKeyboardOpen = kbOpen;
  }

  let vpSyncRaf = 0;
  const scheduleSyncViewport = () => {
    if (vpSyncRaf) return;
    vpSyncRaf = requestAnimationFrame(() => {
      vpSyncRaf = 0;
      syncViewport();
    });
  };
  syncViewport();
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", scheduleSyncViewport, { passive: true });
    window.visualViewport.addEventListener("scroll", scheduleSyncViewport, { passive: true });
  }
  window.addEventListener("resize", scheduleSyncViewport, { passive: true });
  window.addEventListener("orientationchange", () => {
    baseHeight = window.innerHeight;
    setTimeout(scheduleSyncViewport, 120);
  });
})();

let lastComposerBlurAt = 0;
els.composerInput.addEventListener("blur", () => {
  lastComposerBlurAt = Date.now();
});

// Keep mobile keyboard open when tapping Send (prevent button from stealing focus)
if (els.btnSend) {
  const keepInputFocusOnSend = (e) => {
    if (document.activeElement === els.composerInput) {
      e.preventDefault();
    }
  };
  els.btnSend.addEventListener("pointerdown", keepInputFocusOnSend);
  els.btnSend.addEventListener("mousedown", keepInputFocusOnSend);
}

els.composerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const wasFocused = document.activeElement === els.composerInput || (Date.now() - lastComposerBlurAt < 450);
  const val = els.composerInput.value;
  if (typeof window.hasPendingChatPhoto === "function" && window.hasPendingChatPhoto()) {
    els.composerInput.value = "";
    els.composerInput.style.height = "auto";
    if (typeof window.clearSmartDraft === "function") window.clearSmartDraft(state.activeChatUid);
    await window.submitPendingChatPhoto(val.trim());
    return;
  }
  if (!val.trim()) return;
  els.composerInput.value = "";
  els.composerInput.style.height = "auto";
  if (!state.editingMsg && typeof window.clearSmartDraft === "function") {
    window.clearSmartDraft(state.activeChatUid);
  }
  if (wasFocused) {
    els.composerInput.focus({ preventScroll: true });
  }
  hideComposerSuggestPopup();
  sendMessage(val);
});

const { hideComposerSuggestPopup } = initComposerSuggestPopup({
  $,
  SAVED_CHAT_UID,
  els,
  state
});

// Dedicated Full-Screen Settings Page Handlers
els.btnSettings.addEventListener("click", openSettingsModal);
els.btnCloseSettings.addEventListener("click", closeSettingsModal);

// Accordion expand/collapse rows
els.settingsModal.querySelectorAll(".settings-expand-trigger").forEach((btn) => {
  btn.addEventListener("click", () => {
    const panelId = btn.dataset.panel;
    const panel = panelId ? $(panelId) : null;
    if (!panel) return;
    const isOpen = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", isOpen ? "false" : "true");
    panel.classList.toggle("hidden", isOpen);
    if (!isOpen && panelId === "panel-per-chat-notif") {
      renderPerChatNotifList();
    }
  });
});

// Notification toggles
const toggleActiveStatus = $("toggle-active-status");
if (toggleActiveStatus) {
  syncActiveStatusUI();
  toggleActiveStatus.addEventListener("change", () => {
    const enabled = Boolean(toggleActiveStatus.checked);
    try {
      localStorage.setItem("niribili_hide_active_status", enabled ? "0" : "1");
    } catch {}
    syncActiveStatusUI();
    if (state.mode === "firebase" && state.firebase && state.user) {
      const { rtdb, ref, update } = state.firebase;
      update(ref(rtdb, `users/${state.user.uid}`), { hideActiveStatus: !enabled }).catch(() => {});
      if (enabled) {
        startMyPresence();
        showToast("Active status turned on.");
      } else {
        stopMyPresence(true);
        showToast("Active status hidden — you won't see others' status either.");
      }
    }
    renderChatList();
    if (typeof updateActivePeerStatus === "function") updateActivePeerStatus();
    if (typeof refreshPeerProfilePage === "function") refreshPeerProfilePage();
  });
}

const toggleNotifSound = $("toggle-notif-sound");
if (toggleNotifSound) {
  toggleNotifSound.addEventListener("change", () => {
    setSettingsPref("niribili_notif_sound", toggleNotifSound.checked ? "1" : "0");
    showToast(toggleNotifSound.checked ? "Notification sound enabled" : "Notification sound muted");
  });
}

const toggleMuteAll = $("toggle-mute-all");
if (toggleMuteAll) {
  toggleMuteAll.addEventListener("change", () => {
    setSettingsPref("niribili_mute_all", toggleMuteAll.checked ? "1" : "0");
    showToast(toggleMuteAll.checked ? "All notifications muted" : "Notifications unmuted");
  });
}

// Clear Cache (UI & filter caches only; keeps all chats intact)
const btnClearCache = $("btn-clear-cache");
if (btnClearCache) {
  btnClearCache.addEventListener("click", () => {
    state.savedFilterUid = "all";
    if (els.searchInput) els.searchInput.value = "";
    if (els.searchFeedback) els.searchFeedback.classList.add("hidden");
    showToast("Temporary cache cleared. Your chats are safe.");
  });
}

// Message Text Size slider & reset
const rangeMsgFontSize = $("range-msg-font-size");
if (rangeMsgFontSize) {
  rangeMsgFontSize.addEventListener("input", () => {
    applyMessageFontSize(parseFloat(rangeMsgFontSize.value), true);
  });
}
const btnResetFontSize = $("btn-reset-font-size");
if (btnResetFontSize) {
  btnResetFontSize.addEventListener("click", () => {
    applyMessageFontSize(14.5, true);
    showToast("Text size reset to default");
  });
}
applyMessageFontSize(parseFloat(getSettingsPref("niribili_msg_font_size", "14.5")), false);

// Download Preferences pills
const dlPrefPills = $("dl-pref-pills");
if (dlPrefPills) {
  dlPrefPills.querySelectorAll(".dl-pref-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pref = btn.dataset.dlPref || "wifi";
      setSettingsPref("niribili_dl_pref", pref);
      syncDownloadPrefUI();
      showToast("Download preference saved");
    });
  });
}

const {
  autoCheckDailyDriveBackup,
  autoSyncCloudBackupOnLogin,
  ensureDriveAccessToken,
  getSavedDriveRefreshToken,
  restoreBackupFromFirebaseCloud,
  scheduleCloudAutoBackup,
  stopCloudBackupListener,
  syncBackupSettingsUI,
  uploadBackupToFirebaseCloud,
  uploadBackupToGoogleDrive
} = initNiribiliBackup({
  $,
  E2EE_META_KEY,
  SAVED_CHAT_UID,
  STATUS_RANK,
  db,
  els,
  formatBytesCompact,
  getActiveTimeFormat: () => activeTimeFormat,
  getDeletedChatsMap,
  getSettingsPref,
  loadMessages,
  refreshContacts,
  renderPerChatNotifList,
  setSettingsPref,
  showToast,
  state,
  updateDbStats
});

let copyHandleFeedbackTimer = null;
els.btnCopyHandle.addEventListener("click", () => {
  if (state.user && state.user.username) {
    copyText(String(state.user.username || "").replace(/^@+/, ""));
    els.btnCopyHandle.classList.add("copied");
    els.btnCopyHandle.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>Copied`;
    clearTimeout(copyHandleFeedbackTimer);
    copyHandleFeedbackTimer = setTimeout(() => {
      els.btnCopyHandle.classList.remove("copied");
      els.btnCopyHandle.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
    }, 1800);
  }
});

const inputProfilePhoto = $("input-profile-photo");
const btnHeroChangePhoto = $("btn-hero-change-photo");
const btnChangeProfilePhoto = $("btn-change-profile-photo");
const btnRemoveProfilePhoto = $("btn-remove-profile-photo");

const openPhotoPicker = () => {
  if (!state.user) {
    showToast("Sign in first to update your profile picture.");
    return;
  }
  if (inputProfilePhoto) {
    inputProfilePhoto.value = "";
    inputProfilePhoto.click();
  }
};

if (btnHeroChangePhoto) btnHeroChangePhoto.addEventListener("click", openPhotoPicker);
if (btnChangeProfilePhoto) btnChangeProfilePhoto.addEventListener("click", openPhotoPicker);

if (inputProfilePhoto) {
  inputProfilePhoto.addEventListener("change", async () => {
    const file = inputProfilePhoto.files && inputProfilePhoto.files[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      showToast("Please choose a valid image file.");
      return;
    }
    if (typeof window.openAvatarCropper === "function") {
      window.openAvatarCropper(file);
    } else {
      try {
        const url = await compressProfilePhotoFile(file);
        await updateProfilePhoto(url);
      } catch (err) {
        showToast(err.message || "Could not update profile picture.");
      }
    }
  });
}

if (btnRemoveProfilePhoto) {
  btnRemoveProfilePhoto.addEventListener("click", async () => {
    btnRemoveProfilePhoto.disabled = true;
    try {
      await updateProfilePhoto("");
    } catch (err) {
      console.error("Remove photo error:", err);
      showToast("Could not remove profile picture.");
    } finally {
      btnRemoveProfilePhoto.disabled = false;
    }
  });
}

// Keep Edit Profile preview synced whenever Settings opens
const origOpenSettingsAnchor = $("btn-settings");
if (origOpenSettingsAnchor) {
  origOpenSettingsAnchor.addEventListener("click", () => {
    setTimeout(() => { if (typeof syncProfilePhotoUI === "function") syncProfilePhotoUI(); }, 40);
  });
}

els.formEditName.addEventListener("submit", async (e) => {
  e.preventDefault();
  const val = els.inputEditName.value.trim();
  if (!val) return;
  els.btnSaveName.disabled = true;
  els.btnSaveName.textContent = "Saving...";
  try {
    await updateDisplayName(val);
  } catch (err) {
    console.error("Update name error:", err);
    showToast(err.message || "Could not update name.");
  } finally {
    els.btnSaveName.disabled = false;
    els.btnSaveName.textContent = "Save";
  }
});

els.inputEditUsername.addEventListener("input", () => {
  const cleaned = normalizeHandle(els.inputEditUsername.value);
  els.inputEditUsername.value = cleaned;
  if (!cleaned) {
    els.editUsernameHint.textContent = "3–20 lowercase letters, numbers, or underscores.";
    els.editUsernameHint.className = "field-hint";
  } else if (!isValidHandle(cleaned)) {
    els.editUsernameHint.textContent = "Use 3–20 lowercase letters, numbers, or underscores only.";
    els.editUsernameHint.className = "field-hint err";
  } else {
    els.editUsernameHint.textContent = `Ready to update to @${cleaned}`;
    els.editUsernameHint.className = "field-hint ok";
  }
});

els.formEditUsername.addEventListener("submit", async (e) => {
  e.preventDefault();
  const handle = normalizeHandle(els.inputEditUsername.value);
  if (!isValidHandle(handle)) {
    els.editUsernameHint.textContent = "Use 3–20 lowercase letters, numbers, or underscores only.";
    els.editUsernameHint.className = "field-hint err";
    return;
  }

  els.btnSaveUsername.disabled = true;
  els.btnSaveUsername.textContent = "...";
  try {
    await changeUsername(handle);
    els.editUsernameHint.textContent = `Updated to @${handle}`;
    els.editUsernameHint.className = "field-hint ok";
  } catch (err) {
    console.error("Change username error:", err);
    els.editUsernameHint.textContent = err.message || "Could not update username. Check RTDB rules.";
    els.editUsernameHint.className = "field-hint err";
  } finally {
    els.btnSaveUsername.disabled = false;
    els.btnSaveUsername.textContent = "Update";
  }
});

els.btnClearLocalDb.addEventListener("click", async () => {
  await Promise.all([db.messages.clear(), db.contacts.clear()]);
  cancelEditingMessage();
  state.activeChatUid = null;
  state.contacts = [];
  state.messages = [];
  els.activeChat.classList.add("hidden");
  els.emptyChatState.classList.remove("hidden");
  await refreshContacts();
  await updateDbStats();
  showToast("Local chats cleared from IndexedDB.");
});

els.btnSignOut.addEventListener("click", async () => {
  stopAllRealtimeListeners();
  cancelEditingMessage();
  if (state.mode === "firebase" && state.firebase) {
    await state.firebase.signOut(state.firebase.auth);
  }
  if (typeof window.clearAllMediaObjectUrls === "function") {
    window.clearAllMediaObjectUrls();
  }
  if (typeof resetE2eeMemoryCaches === "function") {
    resetE2eeMemoryCaches();
  }
  await Promise.all([
    db.messages.clear(),
    db.contacts.clear(),
    db.meta.clear(),
    db.mediaBlobs ? db.mediaBlobs.clear() : Promise.resolve()
  ]).catch(() => {});
  try {
    const keysToRemove = [
      "nb_turbo_outbox_v1",
      "niribili_admin_passcode_v1",
      "niribili_usage_totals_v1",
      "niribili_link_preview_cache_v1",
      "niribili_badges_cache_v1",
      "niribili_drive_refresh_token",
      "niribili_drive_access_token",
      "niribili_drive_token_exp",
      "niribili_drive_email"
    ];
    keysToRemove.forEach((k) => { try { localStorage.removeItem(k); } catch {} });
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("smart_draft_") || k.startsWith("scheduled_messages_"))) {
        try { localStorage.removeItem(k); } catch {}
      }
    }
    try { sessionStorage.removeItem("niribili_admin_passcode_v1"); } catch {}
  } catch {}
  state.mode = "guest";
  state.user = null;
  state.activeChatUid = null;
  state.contacts = [];
  state.messages = [];
  closeSettingsModal();
  showToast("Signed out and cleared local session data.");
  await syncShellState();
});

els.btnTriggerDelete.addEventListener("click", () => {
  els.deleteConfirmBox.classList.remove("hidden");
});

els.btnCancelDelete.addEventListener("click", () => {
  els.deleteConfirmBox.classList.add("hidden");
});

els.btnConfirmDelete.addEventListener("click", async () => {
  els.btnConfirmDelete.disabled = true;
  els.btnConfirmDelete.textContent = "Deleting...";
  try {
    await deleteAccountPermanently();
  } catch (err) {
    console.error("Delete account error:", err);
    showToast(err.message || "Could not delete account. Check RTDB rules.");
  } finally {
    els.btnConfirmDelete.disabled = false;
    els.btnConfirmDelete.textContent = "Yes, Delete Everything";
  }
});

/* =========================================================================
   14. BOOTSTRAP
   ========================================================================= */
async function boot() {
  try {
    const savedTheme = localStorage.getItem("relay_theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      applyTheme(savedTheme);
    }
  } catch (_) {}

  try {
    const savedReacts = await db.meta.get("quickReactions");
    if (savedReacts && Array.isArray(savedReacts.value) && savedReacts.value.length > 0) {
      state.quickReactions = savedReacts.value.slice(0, 6);
    }
  } catch (_) {}

  try { await syncShellState(); } catch (e) { console.warn("syncShellState boot warn:", e); }

  const fbReady = await Promise.race([
    initFirebaseIfReady().catch(() => false),
    new Promise((r) => setTimeout(() => r(false), 5000))
  ]);
  const SYNC_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>`;
  const CHECK_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  let headerSyncResetTimer = null;

  window.setHeaderSyncVisual = function setHeaderSyncVisual(phase) {
    const btn = $("btn-header-sync");
    if (!btn) return;
    if (headerSyncResetTimer) {
      clearTimeout(headerSyncResetTimer);
      headerSyncResetTimer = null;
    }
    btn.classList.remove("syncing", "synced-ok");
    if (phase === "syncing") {
      btn.innerHTML = SYNC_ICON_SVG;
      btn.classList.add("syncing");
      btn.setAttribute("title", "Syncing...");
    } else if (phase === "done") {
      btn.innerHTML = CHECK_ICON_SVG;
      btn.classList.add("synced-ok");
      btn.setAttribute("title", "All chats synced");
      headerSyncResetTimer = setTimeout(() => {
        btn.classList.remove("synced-ok");
        btn.innerHTML = SYNC_ICON_SVG;
        btn.setAttribute("title", "Sync chats now");
      }, 1800);
    } else {
      btn.innerHTML = SYNC_ICON_SVG;
      btn.setAttribute("title", "Sync chats now");
    }
  };

  // Top-right Sync & Hard Reload button (pokes Firebase, flushes pending messages, updates SW, and reloads full PWA)
  const btnHeaderSync = $("btn-header-sync");
  if (btnHeaderSync) {
    btnHeaderSync.setAttribute("title", "Sync Firebase & Reload App");
    btnHeaderSync.addEventListener("click", async () => {
      if (btnHeaderSync.classList.contains("syncing")) return;
      window.setHeaderSyncVisual("syncing");
      showToast("Syncing Firebase & reloading app...");
      const raceTimeout = (p, ms) => Promise.race([
        Promise.resolve(p).catch(() => {}),
        new Promise((r) => setTimeout(r, ms))
      ]);
      try {
        if (state.mode === "firebase" && state.firebase && state.user) {
          try {
            if (typeof state.firebase.goOffline === "function" && typeof state.firebase.goOnline === "function") {
              state.firebase.goOffline(state.firebase.rtdb);
              state.firebase.goOnline(state.firebase.rtdb);
            }
          } catch (_) {}
          await raceTimeout(
            Promise.all([
              window.NiribiliTurboNet ? window.NiribiliTurboNet.flushOutbox(true) : Promise.resolve(),
              typeof window.pollInboxNow === "function" ? window.pollInboxNow() : Promise.resolve(),
              restoreBackupFromFirebaseCloud(true).catch(() => {}),
              uploadBackupToFirebaseCloud("manual", true).catch(() => {})
            ]),
            2600
          );
        }
        if ("serviceWorker" in navigator) {
          await raceTimeout(
            navigator.serviceWorker.getRegistrations().then((regs) =>
              Promise.all(regs.map((reg) => reg.update().catch(() => {})))
            ),
            1200
          );
        }
      } catch (_) {}
      try {
        if (state.activeChatUid) {
          sessionStorage.setItem("nb_reopen_chat_after_reload", state.activeChatUid);
        }
      } catch (_) {}
      setTimeout(() => {
        try {
          window.location.reload();
        } catch (_) {
          window.location.href = window.location.href;
        }
      }, 180);
    });
  }

  initNiribiliTurboNet({
    $,
    FIREBASE_CONFIG,
    patchMessageStatusInDom,
    showToast,
    state,
    upgradeMessageStatus
  });

  const hideBootSplash = () => {
    const sp = $("app-boot-splash");
    if (sp) sp.classList.add("hidden-splash");
  };

  await purgeDemoDataFromLocalDB();

  if (fbReady && state.firebase) {
    let initialAuthResolved = false;
    const splashFallback = setTimeout(async () => {
      if (!initialAuthResolved) {
        initialAuthResolved = true;
        await syncShellState();
        hideBootSplash();
      }
    }, 4000);

    state.firebase.onAuthStateChanged(state.firebase.auth, async (fbUser) => {
      if (fbUser) {
        try { await resolveFirebaseProfile(fbUser); } catch (e) { console.warn("resolveFirebaseProfile warn:", e); }
        if (window.NiribiliTurboNet) {
          window.NiribiliTurboNet.startConnectionWatcher();
          window.NiribiliTurboNet.flushOutbox(false);
        }
        try {
          const hasNotifChat = Boolean(new URLSearchParams(location.search).get("chat"));
          const reopenUid = sessionStorage.getItem("nb_reopen_chat_after_reload");
          if (reopenUid) {
            sessionStorage.removeItem("nb_reopen_chat_after_reload");
            if (!hasNotifChat) {
              setTimeout(() => { openChat(reopenUid).catch(() => {}); }, 250);
            }
          }
        } catch (_) {}
        if (typeof window.subscribeMyMediaPermission === "function") {
          window.subscribeMyMediaPermission(fbUser.uid);
        }
        if (typeof window.subscribeMyStickerPermission === "function") {
          window.subscribeMyStickerPermission(fbUser.uid);
        }
      } else {
        if (typeof window.unsubscribeMyMediaPermission === "function") {
          window.unsubscribeMyMediaPermission();
        }
        if (typeof window.unsubscribeMyStickerPermission === "function") {
          window.unsubscribeMyStickerPermission();
        }
        state.mode = "guest";
        state.user = null;
        await syncShellState();
      }
      if (!initialAuthResolved) {
        initialAuthResolved = true;
        clearTimeout(splashFallback);
        hideBootSplash();
      }
    });
  } else {
    await syncShellState();
    hideBootSplash();
  }
}

boot();

initPwaSupport({
  $,
  closeSettingsModal,
  db,
  openChat,
  refreshContacts,
  showToast,
  state
});

initNiribiliCloudinaryHDMedia({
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
});

initNiribiliAdminPanel({
  $,
  db,
  getSavedDriveRefreshToken,
  showToast,
  state
});

initNiribiliUiFeatures({
  $,
  SAVED_CHAT_UID,
  addChatSystemNotice,
  appendSingleMessageToDom,
  applyChatBubbleTheme,
  cancelReplyingToMessage,
  closePeerProfilePage,
  db,
  els,
  encryptForPeer,
  getAccurateNow,
  getContactDisplayName,
  ingestIncomingEnvelope,
  isChatCurrentlyViewed,
  isContactAccepted,
  loadMessages,
  makeClientId,
  patchMessageStatusInDom,
  pushControlEnvelope,
  scheduleCloudAutoBackup,
  scheduleDbStatsUpdate,
  scheduleRefreshContacts,
  showToast,
  state,
  upgradeMessageStatus
});
  
initNiribiliGroupsV1({
  $,
  SAVED_CHAT_UID,
  appendSingleMessageToDom,
  closeAuthModal,
  db,
  els,
  formatSharedContactPreview,
  formatTime,
  getAccurateNow,
  getContactDisplayName,
  getInitials,
  isContactAccepted,
  isMuteAllEnabled,
  loadMessages,
  makeClientId,
  openChat,
  openInChatSearch,
  patchMessageStatusInDom,
  playNotificationPing,
  pushControlEnvelope,
  refreshContacts,
  refreshPeerProfilePage,
  renderMessages,
  scheduleCloudAutoBackup,
  scheduleRefreshContacts,
  setAvatar,
  showToast,
  state,
  syncBlockedComposerUI,
  syncShellState,
  updateActivePeerStatus
});

initNiribiliVoiceCalling({
  $,
  SAVED_CHAT_UID,
  appendSingleMessageToDom,
  closeSettingsModal,
  db,
  formatCallLogDuration,
  isContactAccepted,
  makeClientId,
  openChat,
  pushControlEnvelope,
  renderChatList,
  setAvatar,
  showToast,
  state
});

initNiribiliStickers({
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
  triggerBackgroundPush: (...args) => typeof window.triggerBackgroundPush === "function" && window.triggerBackgroundPush(...args),
  upgradeMessageStatus
});
