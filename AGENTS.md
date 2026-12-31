# Niribili Chat — Architecture & Contributor Guide

Niribili Chat is a zero-build-step, browser-native PWA messaging app powered by Dexie.js (IndexedDB), Firebase Auth + Realtime Database, WebCrypto E2EE (ECDH P-256 + AES-GCM), WebRTC audio/video calling, Cloudinary HD media, and Vercel serverless API routes.

## Directory Structure

```text
.
├── index.html               # HTML shell, SVG defs, pre-paint theme script, <link> tags, <script type="module" src="/js/app.js">
├── sw.js                    # PWA Service Worker (APP_SHELL precache + Web Push handler)
├── manifest.json            # Web App Manifest
├── vercel.json              # Vercel routing & headers
├── api/                     # Vercel serverless functions
│   ├── admin-stats.js       # Owner admin panel usage stats
│   ├── cloudinary-delete.js # Cloudinary media cleanup
│   ├── drive-auth.js        # Google Drive OAuth start
│   ├── drive-callback.js    # Google Drive OAuth callback
│   ├── drive-refresh.js     # Google Drive silent token refresh
│   └── send-push.js         # VAPID Web Push dispatcher
├── css/                     # Stylesheets (loaded in exact cascade order in index.html)
│   ├── base.css             # Design tokens (dark/light), reset, shared inputs/buttons, 2-panel shell
│   ├── chat.css             # Chat panel, message bubbles, Home header, composer, wallpapers, mobile layout
│   ├── modals-settings.css  # Modals, action sheets, scheduled messages, Settings page, floating glass header
│   ├── features.css         # Backup cards, Cloudinary lightbox, avatar cropper, Admin Panel, badges, voice notes, Battery Saver
│   ├── calling.css          # WebRTC audio/video calling UI, Cinema HUD, PiP, recording controls
│   └── groups.css           # Group chat & group info styles
└── js/                      # Native ES modules (no bundler / no transpilation)
    ├── app.js               # Entry point: Firebase config, Dexie DB, app state, DOM refs, utilities, UI rendering, event listeners, bootstrap, and module wiring
    ├── firebase-core.js     # Firebase Auth/RTDB engine, Presence & Typing, Chat Actions, Account Management, Post Office pipeline
    ├── crypto.js            # True End-to-End Encryption (ECDH P-256 + AES-GCM 256-bit)
    ├── messaging.js         # Messaging & sync engine (receipts, reactions, edits, unsend, pins, message requests, send/ingest, blocking)
    ├── calling.js           # WebRTC audio/video calling engine, Cinema HUD, PiP, screen-off MediaSession, HD recording
    ├── groups.js            # Groups V1 engine (group creation, member management, roles, group messaging)
    ├── media.js             # Cloudinary HD photo/video pipeline, voice notes, avatar cropper, link previews
    ├── ui-features.js       # Custom Theme Studio, User Badges/Frames, Seen Status, Smart Drafts, Word Effects, Scheduled Messages
    ├── backup.js            # Encrypted Google Drive (drive.appdata), Firebase Cloud auto-sync, and local .niribili phone backup
    ├── system-controls.js   # In-chat background alerts, Battery Saver mode controller, Composer @mention & /share popup
    ├── network-pwa.js       # Turbo-Net zero-drop low-bandwidth delivery engine, PWA install prompt, VAPID Web Push
    └── admin.js             # Owner-only Admin Panel (5-tap trigger + Firebase/Cloudinary stats)
```

## Module & Dependency Conventions

- **No bundler**: Every file in `/js/` is a native browser ES module loaded via `/js/app.js`.
- **Dependency injection (`deps`)**: Feature modules export `initNiribili*(deps)` functions (or feature-specific `init*(deps)` functions) invoked from `/js/app.js`. Shared helpers exported back to `app.js` are returned from the initializer.
- **TDZ safety**: When passing callbacks destructured from modules initialized later in `/js/app.js`, wrap them in arrow functions (e.g., `(...args) => fn(...args)`).
- **Live mutable values**: For mutable primitives (such as `activeTimeFormat` or `pinnedCycleIndex`), pass getter/setter functions in `deps` rather than raw values.
- **Globals & inline handlers**: Preserve all `window.*` hooks used across modules or HTML event handlers.

## Service Worker (`sw.js`) Rules

Whenever you **add, rename, or remove** any file in `/css/` or `/js/`:
1. Update the `APP_SHELL` array in `sw.js`.
2. Bump `CACHE_NAME` (e.g., `niribili-pwa-v14` → `niribili-pwa-v15`) so installed PWAs evict stale caches.

## Verification Checklist

Before committing changes:
1. **Syntax check**:
   ```bash
   node --check sw.js && for f in js/*.js; do node --check "$f"; done
   ```
2. **Headless browser test**: Serve the repo over local HTTP and load `index.html` in headless Chromium (390×844 mobile viewport) to verify:
   - All `/css/*.css` and `/js/*.js` files return HTTP `200`.
   - `0` JS console errors and `0` uncaught `pageerror`s.
   - Core flows work (Home shell, Demo Group chat, sending a message, `@mention` popup, Settings modal, theme toggle, local `.niribili` backup export).
