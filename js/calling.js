    /* =========================================================================
       NIRIBILI TELEGRAM-STYLE VOICE ROOM (NO PUSH / NO RINGTONE / INSTANT JOIN)
       Ultra-Low-Net WebRTC Opus (16 kbps FEC+DTX) + Mutual-Consent Local Recording
       ========================================================================= */
export function initNiribiliVoiceCalling(deps) {
  const {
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
  } = deps;

      const CALL_REC_SETTING_KEY = "niribili_allow_call_rec_v1";
      const CALL_FLASH_ENABLED_KEY = "niribili_show_call_flash_v1";
      const CALL_BG_KEEPALIVE_KEY = "niribili_call_bg_keepalive_v1";
      const LOCAL_PIP_DEFAULT_KEY = "nb_call_pip_default_v1";
      const ICE_SERVERS = [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
        { urls: "stun:stun3.l.google.com:19302" },
        { urls: "stun:stun4.l.google.com:19302" },
        { urls: "stun:stun.cloudflare.com:3478" }
      ];

      const btnStartCall = $("btn-start-voice-call");
      const toggleAllowCallRec = $("toggle-allow-call-recording");
      const toggleCallFlashEnabled = $("toggle-call-flash-enabled");
      const toggleCallBgKeepAlive = $("toggle-call-bg-keepalive");
      const settingsPipSizeWrap = $("nb-settings-pip-size");
      const roomBar = $("nb-voice-room-bar");
      const roomTitleEl = $("nb-voice-room-title");
      const roomSubEl = $("nb-voice-room-sub");
      const btnRoomJoin = $("btn-voice-room-join");
      const overlay = $("nb-call-overlay");
      const miniPill = $("nb-call-mini-pill");
      const miniAvatarEl = $("nb-call-mini-avatar");
      const miniVidPausedPill = $("nb-mini-vid-paused-pill");
      const miniNameEl = $("nb-call-mini-name");
      const miniLabel = $("nb-call-mini-label");
      const miniRecDot = $("nb-call-mini-rec");
      const miniActions = $("nb-call-mini-actions");
      const miniRemoteVideoEl = $("nb-call-mini-remote-video");
      const miniLocalVideoEl = $("nb-call-mini-local-video");
      const miniVidMutedBadge = $("nb-mini-vid-muted");
      const miniVidCamOffBadge = $("nb-mini-vid-camoff");
      const btnMiniExpand = $("btn-mini-expand");
      const btnMiniMute = $("btn-mini-mute");
      const btnMiniCam = $("btn-mini-cam");
      const btnMiniEnd = $("btn-mini-end");
      const btnMinimize = $("btn-call-minimize");
      const netDot = $("nb-call-net-dot");
      const netText = $("nb-call-net-text");
      const recBadge = $("nb-call-rec-badge");
      const recTimerEl = $("nb-call-rec-timer");
      const avatarRing = $("nb-call-avatar-ring");
      const avatarEl = $("nb-call-avatar");
      const nameEl = $("nb-call-name");
      const remotePausedCard = $("nb-call-remote-paused-card");
      const remotePausedMsg = $("nb-call-remote-paused-msg");
      const statusEl = $("nb-call-status");
      const netBarsEl = $("nb-call-net-bars");
      const videoPeerPill = $("nb-call-video-peer-pill");
      const vpNameEl = $("nb-call-vp-name");
      const vpTimeEl = $("nb-call-vp-time");
      const btnRecPause = $("btn-call-rec-pause");
      const recMenu = $("nb-call-rec-menu");
      const btnRecModeVideo = $("btn-rec-mode-video");
      const btnRecModeAudio = $("btn-rec-mode-audio");
      const recPrompt = $("nb-call-rec-prompt");
      const recPromptText = $("nb-call-rec-prompt-text");
      const btnRecAllow = $("btn-call-rec-allow");
      const btnRecDecline = $("btn-call-rec-decline");
      const incomingCtrls = $("nb-call-incoming-controls");
      const activeCtrls = $("nb-call-active-controls");
      const btnMute = $("btn-call-mute");
      const muteLabel = $("nb-call-mute-label");
      const btnRecord = $("btn-call-record");
      const recLabel = $("nb-call-rec-label");
      const btnSpeaker = $("btn-call-speaker");
      const speakerLabel = $("nb-call-speaker-label");
      const btnHangup = $("btn-call-hangup");
      const btnCam = $("btn-call-cam");
      const camIconEl = $("nb-call-cam-icon");
      const camLabel = $("nb-call-cam-label");
      const callModeMenu = $("nb-call-mode-menu");
      const btnCallModeAudio = $("btn-call-mode-audio");
      const btnCallModeVideo = $("btn-call-mode-video");
      const remoteVideoEl = $("nb-call-remote-video");
      const localPipEl = $("nb-call-local-pip");
      const localVideoEl = $("nb-call-local-video");
      const localPausedAvatarEl = $("nb-call-local-paused-avatar");
      const pipResizeHandle = $("nb-call-pip-resize");
      const btnFlipCam = $("btn-call-flip-cam");
      const flipCamLabel = $("nb-call-flip-label");
      const btnCallQuality = $("btn-call-quality");
      const btnCallFlash = $("btn-call-flash");
      const callFlashLabel = $("nb-call-flash-label");
      const callFlashFrame = $("nb-call-flash-frame");
      const callFlashMenu = $("nb-call-flash-menu");
      const callFlashModeSub = $("nb-call-flash-mode-sub");
      const callFlashRange = $("nb-call-flash-range");
      const callFlashPct = $("nb-call-flash-pct");
      const btnCallTorch = $("btn-call-torch");
      const callTorchState = $("nb-call-torch-state");
      const btnCallSnap = $("btn-call-snap");
      const callSnapFx = $("nb-call-snap-fx");
      const callQualityLabel = $("nb-call-quality-label");
      const callQualityMenu = $("nb-call-quality-menu");
      const groupVideoGridEl = $("nb-call-group-video-grid");
      const remoteAudioEl = $("nb-call-remote-audio");

      if (incomingCtrls) incomingCtrls.classList.add("hidden");

      function isCallRecordingAllowedBySetting() {
        return localStorage.getItem(CALL_REC_SETTING_KEY) !== "0";
      }
      function isCallFlashUiEnabled() {
        return localStorage.getItem(CALL_FLASH_ENABLED_KEY) !== "0";
      }
      function isCallBgKeepAliveEnabled() {
        return localStorage.getItem(CALL_BG_KEEPALIVE_KEY) !== "0";
      }
      if (toggleAllowCallRec) {
        toggleAllowCallRec.checked = isCallRecordingAllowedBySetting();
        toggleAllowCallRec.addEventListener("change", () => {
          localStorage.setItem(CALL_REC_SETTING_KEY, toggleAllowCallRec.checked ? "1" : "0");
          showToast(toggleAllowCallRec.checked
            ? "Call recording permission enabled (still asks before recording)."
            : "Call recording disabled — incoming record requests will be declined.");
        });
      }
      if (toggleCallBgKeepAlive) {
        toggleCallBgKeepAlive.checked = isCallBgKeepAliveEnabled();
        toggleCallBgKeepAlive.addEventListener("change", () => {
          const enabled = Boolean(toggleCallBgKeepAlive.checked);
          localStorage.setItem(CALL_BG_KEEPALIVE_KEY, enabled ? "1" : "0");
          if (callState !== "idle") {
            if (enabled) startBgCallKeepAlive();
            else stopBgCallKeepAlive();
          }
          showToast(enabled
            ? "Screen-Off Background Calling enabled."
            : "Screen-Off Background Calling disabled.");
        });
      }

      // Live open Voice Rooms advertised by peers: Map<peerUid, { roomId, peerName, openedAt }>
      const openRoomsMap = new Map();

      function detectDeviceProfile() {
        const mem = Number(navigator.deviceMemory || 0);
        const cores = Number(navigator.hardwareConcurrency || 0);
        const ua = navigator.userAgent || "";
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        const bsActive = Boolean(typeof window.isBatterySaverActive === "function" && window.isBatterySaverActive());
        let tier = "high";
        if (bsActive || (mem > 0 && mem <= 3) || (cores > 0 && cores <= 4)) {
          tier = "low";
        } else if (isMobile && ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 6))) {
          tier = "mid";
        } else if (isMobile && mem === 0 && cores === 0) {
          // Safari/iOS or browsers hiding deviceMemory/hardwareConcurrency: start safe at mid
          tier = "mid";
        }
        const profiles = {
          low:  { tier: "low",  maxCaptureW: 480,  maxCaptureH: 360, maxCaptureFps: 20, maxAutoTier: "smooth_sd", maxRxH: 360, maxRxFps: 22, maxRxBps: 400000  },
          mid:  { tier: "mid",  maxCaptureW: 960,  maxCaptureH: 540, maxCaptureFps: 24, maxAutoTier: "hd",        maxRxH: 540, maxRxFps: 25, maxRxBps: 950000  },
          high: { tier: "high", maxCaptureW: 1280, maxCaptureH: 720, maxCaptureFps: 25, maxAutoTier: "super_hd",  maxRxH: 720, maxRxFps: 25, maxRxBps: 1450000 }
        };
        return { ...profiles[tier], mem, cores, isMobile, bsActive };
      }
      function detectLowRamDevice() {
        return detectDeviceProfile().tier === "low";
      }
      function isWeakNetworkNow() {
        try {
          if (window.NiribiliTurboNet && typeof window.NiribiliTurboNet.isLowBandwidth === "function" && window.NiribiliTurboNet.isLowBandwidth()) {
            return true;
          }
          const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
          if (conn) {
            if (conn.saveData) return true;
            if (/2g|3g/i.test(String(conn.effectiveType || ""))) return true;
            if (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 1.5) return true;
            if (typeof conn.rtt === "number" && conn.rtt > 260) return true;
          }
        } catch {}
        return false;
      }
      let deviceProfileCached = detectDeviceProfile();
      let isLowRamDeviceCached = deviceProfileCached.tier === "low";
      let runtimeDevicePressure = 0; // 0 = healthy, 1 = mild CPU/decode lag, 2 = heavy CPU/decode lag
      let cleanDeviceStreak = 0;
      let remotePeerRxCap = null;    // { devTier, maxH, maxFps, maxBps, freeze, decodeLag, rxLoss, ts }
      let callCtrlDc = null;
      const groupPeerDcs = new Map();
      let lastRxCapSentTs = 0;
      let lastScaleChangeTs = 0;
      let lastAppliedVideoEncKey = "";
      let lastPlayoutDelayMap = new WeakMap();
      let remoteTrackMuteGraceTimer = 0;
      let hudHidden = false;
      let iceRestartTimer = 0;
      let reconnectGraceTimer = 0;
      let prevStatsSample = null;
      let prevEncodeSample = null;
      let prevDecodeSample = null;
      let emaRttMs = 0;
      let emaLossPct = 0;
      let emaJitterMs = 0;
      let cleanUpgradeStreak = 0;
      let prevVideoFreezes = 0;
      let prevFreezeDurSec = 0;
      function getEffectiveDeviceProfile() {
        const base = detectDeviceProfile();
        deviceProfileCached = base;
        isLowRamDeviceCached = base.tier === "low" || runtimeDevicePressure >= 2;
        if (runtimeDevicePressure >= 2) {
          return { ...base, tier: "low", maxCaptureW: 480, maxCaptureH: 360, maxCaptureFps: 24, maxAutoTier: "low", maxRxH: 270, maxRxFps: 20, maxRxBps: 280000 };
        }
        if (runtimeDevicePressure === 1) {
          if (base.tier === "low") {
            return { ...base, tier: "low", maxCaptureW: 480, maxCaptureH: 360, maxCaptureFps: 20, maxAutoTier: "low", maxRxH: 270, maxRxFps: 20, maxRxBps: 280000 };
          }
          if (base.tier === "mid") {
            return { ...base, tier: "low", maxCaptureW: 480, maxCaptureH: 360, maxCaptureFps: 24, maxAutoTier: "smooth_sd", maxRxH: 360, maxRxFps: 24, maxRxBps: 450000 };
          }
          return { ...base, tier: "mid", maxCaptureW: 640, maxCaptureH: 360, maxCaptureFps: 30, maxAutoTier: "balanced", maxRxH: 480, maxRxFps: 30, maxRxBps: 800000 };
        }
        return base;
      }
      function setNetSignalLevel(lvl) {
        if (!netBarsEl) return;
        const clamped = Math.max(1, Math.min(4, Number(lvl) || 1));
        netBarsEl.classList.remove("lvl-1", "lvl-2", "lvl-3", "lvl-4");
        netBarsEl.classList.add(`lvl-${clamped}`);
      }

      let pc = null;
      let localStream = null;
      let remoteStream = null;
      let remoteVideoStream = null;
      let isVideoSwapped = false;
      let activeRoomId = "";
      let peerUid = "";
      let peerInfo = null;
      let roomRole = ""; // "host" | "joiner"
      let callState = "idle"; // idle | waiting | connecting | active
      let pendingIceQueue = [];
      let isMuted = false;
      let isBoosted = false;
      let callMode = "audio"; // "audio" | "video"
      let lastMiniLocalTrackId = "";
      const LOCAL_PIP_POS_KEY = "nb_call_local_pip_pos_v1";
      const LOCAL_PIP_SIZE_KEY = "nb_call_local_pip_size_v1";
      const LOCAL_PIP_ASPECT = 1.393; // portrait 112x156
      const LOCAL_PIP_DEFAULT_MAP = { small: 84, medium: 112, large: 162 };
      let localPipDefaultKey = localStorage.getItem(LOCAL_PIP_DEFAULT_KEY) || "medium";
      if (!LOCAL_PIP_DEFAULT_MAP[localPipDefaultKey]) localPipDefaultKey = "medium";
      let localPipNormPos = { rx: 1, ry: 0 }; // 0..1 normalized across screen (default top-right)
      let localPipWidth = LOCAL_PIP_DEFAULT_MAP[localPipDefaultKey];
      try {
        const savedPipW = Number(localStorage.getItem(LOCAL_PIP_SIZE_KEY) || 0);
        if (savedPipW >= 74 && savedPipW <= 220) localPipWidth = Math.round(savedPipW);
      } catch {}
      let applyLocalPipSizeExternal = null;
      let syncLocalPipHudPositionExternal = null;
      function setHudHidden(nextHidden, animatePip = true) {
        hudHidden = Boolean(nextHidden);
        if (overlay) overlay.classList.toggle("is-hud-hidden", hudHidden);
        if (typeof syncLocalPipHudPositionExternal === "function") {
          syncLocalPipHudPositionExternal(animatePip);
        }
      }
      function syncPipDefaultSettingsUi() {
        if (!settingsPipSizeWrap) return;
        settingsPipSizeWrap.querySelectorAll("[data-pip-default]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.getAttribute("data-pip-default") === localPipDefaultKey);
        });
      }
      if (settingsPipSizeWrap) {
        syncPipDefaultSettingsUi();
        settingsPipSizeWrap.querySelectorAll("[data-pip-default]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-pip-default");
            if (!LOCAL_PIP_DEFAULT_MAP[k]) return;
            localPipDefaultKey = k;
            localPipWidth = LOCAL_PIP_DEFAULT_MAP[k];
            try {
              localStorage.setItem(LOCAL_PIP_DEFAULT_KEY, k);
              localStorage.setItem(LOCAL_PIP_SIZE_KEY, String(localPipWidth));
            } catch {}
            syncPipDefaultSettingsUi();
            if (typeof applyLocalPipSizeExternal === "function") {
              applyLocalPipSizeExternal(localPipWidth, true, false);
            }
            const lbl = k === "small" ? "Small" : (k === "large" ? "Large" : "Medium");
            showToast(`Default camera panel size: ${lbl}`);
          });
        });
      }
      let isCamPaused = false;
      let isRemoteCamPaused = false;
      const groupPeerCamPaused = new Map(); // Map<memberUid, boolean>
      let camFacingMode = "user";
      const cameraDeviceCache = { list: [], frontId: "", backId: "", warmed: false };
      async function warmCameraDeviceCache(force = false) {
        if (cameraDeviceCache.warmed && !force && cameraDeviceCache.list.length > 0) return cameraDeviceCache;
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== "function") return cameraDeviceCache;
        try {
          const all = await navigator.mediaDevices.enumerateDevices();
          const vids = all.filter((d) => d.kind === "videoinput" && d.deviceId);
          cameraDeviceCache.list = vids;
          const isAuxLens = (lbl) => /macro|depth|tof|ir\b|infrared|mono|tele|wide|ultra|virtual|obs/i.test(lbl || "");
          const front = vids.find((d) => /front|user|selfie|facetime/i.test(d.label || "") && !isAuxLens(d.label))
            || vids.find((d) => /front|user|selfie|facetime/i.test(d.label || ""));
          const back = vids.find((d) => /back|rear|environment/i.test(d.label || "") && !isAuxLens(d.label))
            || vids.find((d) => /back|rear|environment/i.test(d.label || ""));
          cameraDeviceCache.frontId = front ? front.deviceId : "";
          cameraDeviceCache.backId = back ? back.deviceId : "";
          cameraDeviceCache.warmed = vids.length > 0;
        } catch {}
        return cameraDeviceCache;
      }
      const VIDEO_QUALITY_KEY = "nb_video_quality_v1";
      const VIDEO_QUALITY_PRESETS = {
        auto:     { key: "auto",     shortLabel: "Auto",     name: "Auto",       width: 960,  height: 540, fps: 24, maxBitrate: 760000,  grpBitrate: 380000,  scaleDown: 1.0, deg: "balanced",           cls: "q-auto"     },
        ultralow: { key: "ultralow", shortLabel: "2G/3G",    name: "Ultra-Low",  width: 320,  height: 240, fps: 15, maxBitrate: 150000,  grpBitrate: 110000,  scaleDown: 1.0, deg: "maintain-framerate", cls: "q-ultralow" },
        saver:    { key: "saver",    shortLabel: "Saver",    name: "Data Saver", width: 480,  height: 360, fps: 20, maxBitrate: 320000,  grpBitrate: 210000,  scaleDown: 1.0, deg: "balanced",           cls: "q-saver"    },
        medium:   { key: "medium",   shortLabel: "HD",       name: "HD",         width: 960,  height: 540, fps: 24, maxBitrate: 920000,  grpBitrate: 500000,  scaleDown: 1.0, deg: "balanced",           cls: "q-medium"   },
        ultra:    { key: "ultra",    shortLabel: "Ultra HD", name: "Ultra HD",   width: 1280, height: 720, fps: 25, maxBitrate: 1380000, grpBitrate: 760000,  scaleDown: 1.0, deg: "balanced",           cls: "q-ultra"    }
      };
      // 6-tier Low-Latency High-Clarity Adaptive Video Ladder (24-25fps = sharper per frame at ~30% less data!)
      const ADAPTIVE_TIER_ORDER = ["ultra_low", "low", "smooth_sd", "balanced", "hd", "super_hd"];
      const ADAPTIVE_VIDEO_TIERS = {
        ultra_low: { key: "ultra_low", label: "2G/3G Smooth",   short: "240p", bps: 130000,  minBps: 85000,   fps: 15, targetH: 240, deg: "maintain-framerate" },
        low:       { key: "low",       label: "Low-Net Clear",  short: "300p", bps: 235000,  minBps: 140000,  fps: 20, targetH: 300, deg: "balanced" },
        smooth_sd: { key: "smooth_sd", label: "Clear 400p",     short: "400p", bps: 400000,  minBps: 240000,  fps: 24, targetH: 400, deg: "balanced" },
        balanced:  { key: "balanced",  label: "Crisp 540p",     short: "540p", bps: 660000,  minBps: 400000,  fps: 24, targetH: 540, deg: "balanced" },
        hd:        { key: "hd",        label: "HD Clear",       short: "540p", bps: 920000,  minBps: 580000,  fps: 24, targetH: 540, deg: "balanced" },
        super_hd:  { key: "super_hd",  label: "Ultra Clear",    short: "720p", bps: 1350000, minBps: 850000,  fps: 25, targetH: 720, deg: "balanced" }
      };
      let videoQualityKey = (localStorage.getItem(VIDEO_QUALITY_KEY) || "auto");
      if (!VIDEO_QUALITY_PRESETS[videoQualityKey]) videoQualityKey = "auto";
      let autoNetTick = 0;
      let autoLastTier = "smooth_sd";
      function getVideoPreset() {
        return VIDEO_QUALITY_PRESETS[videoQualityKey] || VIDEO_QUALITY_PRESETS.auto;
      }
      const CALL_FLASH_PREF_KEY = "nb_call_flash_pref_v2";
      const CALL_FLASH_TONES = {
        off:  { key: "off",  cls: "",           label: "Flash"  },
        warm: { key: "warm", cls: "flash-warm", label: "Warm"   },
        max:  { key: "max",  cls: "flash-max",  label: "Bright" },
        rose: { key: "rose", cls: "flash-rose", label: "Rose"   },
        cool: { key: "cool", cls: "flash-cool", label: "Cool"   }
      };
      let callFlashTone = "off";
      let callFlashBrightness = 85; // 35..100
      let isHardwareTorchOn = false;
      let hasHardwareTorch = false;
      try {
        const savedFlash = JSON.parse(localStorage.getItem(CALL_FLASH_PREF_KEY) || "null");
        if (savedFlash && typeof savedFlash.brightness === "number") {
          callFlashBrightness = Math.max(35, Math.min(100, Math.round(savedFlash.brightness)));
        }
      } catch {}
      function persistFlashPref() {
        try {
          localStorage.setItem(CALL_FLASH_PREF_KEY, JSON.stringify({ brightness: callFlashBrightness }));
        } catch {}
      }
      function checkTrackTorchSupport(track) {
        hasHardwareTorch = false;
        if (!track || typeof track.getCapabilities !== "function") return false;
        try {
          const caps = track.getCapabilities();
          if (caps && caps.torch) hasHardwareTorch = true;
        } catch {}
        return hasHardwareTorch;
      }
      async function setHardwareTorch(enable) {
        const vt = localStream ? localStream.getVideoTracks()[0] : null;
        if (!vt || typeof vt.applyConstraints !== "function") {
          isHardwareTorchOn = false;
          syncCallFlashUi();
          return false;
        }
        try {
          await vt.applyConstraints({ advanced: [{ torch: Boolean(enable) }] });
          isHardwareTorchOn = Boolean(enable);
          syncCallFlashUi();
          return true;
        } catch {
          isHardwareTorchOn = false;
          syncCallFlashUi();
          return false;
        }
      }
      if (toggleCallFlashEnabled) {
        toggleCallFlashEnabled.checked = isCallFlashUiEnabled();
        toggleCallFlashEnabled.addEventListener("change", () => {
          const enabled = Boolean(toggleCallFlashEnabled.checked);
          localStorage.setItem(CALL_FLASH_ENABLED_KEY, enabled ? "1" : "0");
          if (!enabled) {
            callFlashTone = "off";
            if (isHardwareTorchOn) setHardwareTorch(false);
            if (callFlashMenu) callFlashMenu.classList.add("hidden");
          }
          syncCallFlashUi();
          showToast(enabled
            ? "Video Call Flash button enabled."
            : "Video Call Flash UI completely hidden.");
        });
      }
      function syncCallFlashUi() {
        const isVidActive = (callMode === "video" && callState !== "idle");
        const flashAllowed = isCallFlashUiEnabled();
        const showFlashUi = isVidActive && flashAllowed;
        if (!showFlashUi) {
          callFlashTone = "off";
          if (isHardwareTorchOn) {
            isHardwareTorchOn = false;
          }
          if (!isVidActive) hasHardwareTorch = false;
          if (callFlashMenu) callFlashMenu.classList.add("hidden");
        }
        const tone = CALL_FLASH_TONES[callFlashTone] || CALL_FLASH_TONES.off;
        const pct = Math.max(35, Math.min(100, Number(callFlashBrightness) || 85));
        const ratio = (pct - 35) / 65; // 0..1
        const padPx = Math.round(14 + ratio * 20);      // 14px..34px ring-light frame
        const topPx = Math.round(62 + ratio * 18);      // 62px..80px
        const botPx = Math.round(108 + ratio * 18);     // 108px..126px
        const glowAlpha = (0.52 + ratio * 0.48).toFixed(2);
        if (overlay) {
          overlay.style.setProperty("--nb-flash-pad", `${padPx}px`);
          overlay.style.setProperty("--nb-flash-top", `${topPx}px`);
          overlay.style.setProperty("--nb-flash-bottom", `${botPx}px`);
          overlay.style.setProperty("--nb-flash-alpha", glowAlpha);
          overlay.classList.remove("has-call-flash", "has-flash-warm", "has-flash-max", "has-flash-rose", "has-flash-cool");
          if (showFlashUi && tone.cls && !isHardwareTorchOn) {
            overlay.classList.add("has-call-flash", "has-" + tone.cls);
          }
        }
        if (btnCallFlash) {
          btnCallFlash.classList.toggle("hidden", !showFlashUi);
          btnCallFlash.classList.remove("flash-warm", "flash-max", "flash-rose", "flash-cool", "flash-torch");
          if (showFlashUi && isHardwareTorchOn) {
            btnCallFlash.classList.add("flash-torch");
          } else if (showFlashUi && tone.cls) {
            btnCallFlash.classList.add(tone.cls);
          }
        }
        if (callFlashLabel) {
          callFlashLabel.textContent = isHardwareTorchOn ? "Torch" : tone.label;
        }
        if (callFlashRange) callFlashRange.value = String(pct);
        if (callFlashPct) callFlashPct.textContent = `${pct}%`;
        if (callFlashModeSub) {
          callFlashModeSub.textContent = isHardwareTorchOn
            ? "Rear LED Active"
            : (tone.key === "off" ? (hasHardwareTorch ? "Screen / LED" : "Screen Light") : `${tone.label} · ${pct}%`);
        }
        if (callFlashMenu) {
          callFlashMenu.querySelectorAll("[data-flash-tone]").forEach((b) => {
            b.classList.toggle("is-selected", b.getAttribute("data-flash-tone") === tone.key);
          });
        }
        if (btnCallTorch) {
          const showTorch = showFlashUi && (hasHardwareTorch || camFacingMode === "environment");
          btnCallTorch.classList.toggle("hidden", !showTorch);
          btnCallTorch.classList.toggle("is-on", isHardwareTorchOn);
        }
        if (callTorchState) {
          callTorchState.textContent = isHardwareTorchOn ? "ON" : "OFF";
        }
        if (btnCallSnap) btnCallSnap.classList.toggle("hidden", !isVidActive);
        if (btnFlipCam) {
          btnFlipCam.classList.toggle("hidden", !isVidActive);
          btnFlipCam.classList.toggle("is-back", camFacingMode === "environment");
        }
        if (flipCamLabel) {
          flipCamLabel.textContent = camFacingMode === "environment" ? "Back" : "Front";
        }
      }
      function syncQualityButtonUi() {
        const q = getVideoPreset();
        if (btnCallQuality) {
          btnCallQuality.classList.toggle("hidden", callMode !== "video" || callState === "idle");
          btnCallQuality.classList.remove("q-auto", "q-ultralow", "q-saver", "q-medium", "q-ultra");
          btnCallQuality.classList.add(q.cls);
        }
        if (callQualityLabel) callQualityLabel.textContent = q.shortLabel;
        if (callQualityMenu) {
          callQualityMenu.querySelectorAll("[data-vid-q]").forEach((el) => {
            el.classList.toggle("is-selected", el.getAttribute("data-vid-q") === q.key);
          });
        }
        syncCallFlashUi();
      }
      function broadcastCamPausedState() {
        if (callMode !== "video" || callState === "idle") return;
        const effectivePaused = Boolean(isCamPaused || autoPausedCamForScreenOff);
        if (isGroupCall && activeGroupId) {
          for (const mUid of groupPeerPcs.keys()) {
            sendCallSignal(mUid, {
              type: "grp_call_cam_state",
              groupId: activeGroupId,
              paused: effectivePaused
            });
          }
        } else if (peerUid && activeRoomId) {
          sendCallSignal(peerUid, {
            type: "call_cam_state",
            callId: activeRoomId,
            paused: effectivePaused
          });
        }
      }
      let callStartTs = 0;
      let callTimerInt = 0;
      let boostCtx = null;
      let boostGain = null;

      // Mutual-consent local recording state (0 MB DB / 0 bandwidth)
      let isRecActive = false;
      let isRecWaiting = false;
      let recStartTs = 0;
      let recTimerInt = 0;
      let isGroupCall = false;
      let activeGroupId = "";
      const groupPeerPcs = new Map();        // Map<memberUid, RTCPeerConnection>
      const groupPeerStreams = new Map();    // Map<memberUid, MediaStream>
      const groupPeerAudioEls = new Map();   // Map<memberUid, HTMLAudioElement>
      const groupPeerIceQueues = new Map();  // Map<memberUid, RTCIceCandidateInit[]>
      const groupPeerNames = new Map();      // Map<memberUid, string>
      const openGroupRoomsMap = new Map();   // Map<groupId, Map<memberUid, { peerName, openedAt }>>
      let groupWaveTimer = 0;
      let groupWaveCtx = null;
      let groupWaveAnalysers = new Map();    // Map<memberUid, { an, buf }>
      let myRoomPresencePayload = null;

      function getMyRoomPresence() {
        return myRoomPresencePayload;
      }

      async function publishMyRoomPresence(targetUid, roomId, mode = callMode) {
        if (!targetUid || !roomId || state.mode !== "firebase" || !state.firebase || !state.user) return;
        const { rtdb, ref, set, onDisconnect } = state.firebase;
        const payload = {
          roomId,
          targetUid,
          mode: mode === "video" ? "video" : "audio",
          peerName: state.user.displayName || state.user.username || "Friend",
          openedAt: Date.now()
        };
        myRoomPresencePayload = payload;
        try {
          const rRef = ref(rtdb, `presence/${state.user.uid}/voiceRoom`);
          onDisconnect(rRef).remove().catch(() => {});
          await set(rRef, payload);
        } catch (err) {
          console.warn("Voice room presence publish error:", err);
        }
      }

      function clearMyRoomPresence() {
        myRoomPresencePayload = null;
        if (state.mode !== "firebase" || !state.firebase || !state.user) return;
        try {
          const { rtdb, ref, remove } = state.firebase;
          remove(ref(rtdb, `presence/${state.user.uid}/voiceRoom`)).catch(() => {});
        } catch {}
      }

      function syncPeerPresenceRoom(uid, roomData) {
        if (!uid || !state.user) return;
        if (roomData && roomData.roomId && String(roomData.targetUid || "").startsWith("grp_")) {
          const gid = String(roomData.targetUid);
          const age = roomData.openedAt ? (Date.now() - Number(roomData.openedAt)) : 0;
          if (age > 60 * 60 * 1000) return;
          if (!openGroupRoomsMap.has(gid)) openGroupRoomsMap.set(gid, new Map());
          openGroupRoomsMap.get(gid).set(uid, {
            peerName: roomData.peerName || "Member",
            mode: roomData.mode === "video" ? "video" : "audio",
            openedAt: Number(roomData.openedAt) || Date.now()
          });
          syncVoiceRoomBarForChat(state.activeChatUid);
          if (isGroupCall && activeGroupId === gid && callState !== "idle" && uid !== state.user.uid) {
            ensureGroupPeerConnection(uid, roomData.peerName || "Member", String(state.user.uid) > String(uid));
          }
          return;
        }
        let removedGrp = false;
        for (const [gid, membersMap] of openGroupRoomsMap.entries()) {
          if (membersMap.delete(uid)) {
            removedGrp = true;
            if (membersMap.size === 0) openGroupRoomsMap.delete(gid);
          }
        }
        if (removedGrp) syncVoiceRoomBarForChat(state.activeChatUid);

        if (roomData && roomData.roomId && roomData.targetUid === state.user.uid) {
          const age = roomData.openedAt ? (Date.now() - Number(roomData.openedAt)) : 0;
          if (age > 30 * 60 * 1000) {
            if (openRoomsMap.has(uid)) {
              openRoomsMap.delete(uid);
              syncVoiceRoomBarForChat(state.activeChatUid);
            }
            return;
          }
          const c = state.contacts.find((x) => x.uid === uid);
          if (c && c.blocked) return;
          if (callState === "waiting" && peerUid === uid) {
            handleSignal({
              type: "call_room_open",
              senderUid: uid,
              senderName: roomData.peerName || (c && (c.nickname || c.displayName)) || "Friend",
              callId: roomData.roomId,
              timestamp: roomData.openedAt || Date.now()
            });
            return;
          }
          const prev = openRoomsMap.get(uid);
          if (!prev || prev.roomId !== roomData.roomId) {
            openRoomsMap.set(uid, {
              roomId: roomData.roomId,
              mode: roomData.mode === "video" ? "video" : "audio",
              peerName: roomData.peerName || (c && (c.nickname || c.displayName)) || "Friend",
              openedAt: Date.now(),
              fromPresence: true
            });
          }
          syncVoiceRoomBarForChat(state.activeChatUid);
        } else {
          const prev = openRoomsMap.get(uid);
          if (prev && prev.fromPresence) {
            openRoomsMap.delete(uid);
            if (prev.roomId && !loggedCallRoomIds.has(prev.roomId) && !(callState !== "idle" && peerUid === uid)) {
              saveCallSummaryBubble(uid, prev.roomId, prev.mode || "audio", false, 0, true);
            }
            syncVoiceRoomBarForChat(state.activeChatUid);
          }
        }
      }
      let recAudioCtx = null;
      let recMediaRecorder = null;
      let recChunks = [];
      let recMime = "audio/webm";

      function fmtSec(sec) {
        const s = Math.max(0, Math.floor(sec));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      }

      function mungeLowBandwidthOpusSdp(sdp) {
        if (!sdp) return sdp;
        const lines = sdp.split("\r\n");
        let opusPt = null;
        const videoPts = [];
        let inVideoSection = false;
        for (const l of lines) {
          if (l.startsWith("m=video ")) inVideoSection = true;
          else if (l.startsWith("m=")) inVideoSection = false;
          if (!opusPt) {
            const m = l.match(/^a=rtpmap:(\d+) opus\/48000/i);
            if (m) opusPt = m[1];
          }
          if (inVideoSection) {
            const vm = l.match(/^a=rtpmap:(\d+) (VP8|H264|VP9)\/90000/i);
            if (vm) videoPts.push(vm[1]);
          }
        }
        const weak = isWeakNetworkNow();
        const devProf = getEffectiveDeviceProfile();
        let out = [...lines];
        if (opusPt) {
          const opusBps = weak ? 20000 : 38000;
          const maxRate = weak ? 24000 : 48000;
          const params = `minptime=10;ptime=20;useinbandfec=1;usedtx=1;stereo=0;sprop-stereo=0;maxaveragebitrate=${opusBps};maxplaybackrate=${maxRate};cbr=0`;
          let foundFmtp = false;
          out = out.map((l) => {
            if (l.startsWith(`a=fmtp:${opusPt} `)) {
              foundFmtp = true;
              return `a=fmtp:${opusPt} ${params}`;
            }
            return l;
          });
          if (!foundFmtp) {
            const idx = out.findIndex((l) => l.startsWith(`a=rtpmap:${opusPt} `));
            if (idx >= 0) out.splice(idx + 1, 0, `a=fmtp:${opusPt} ${params}`);
          }
        }
        // Smooth video ramp-up: prevent WebRTC from blasting 1.5Mbps in the first 2 seconds and freezing low-net/low-end phones
        if (callMode === "video" && videoPts.length > 0) {
          const startKbps = weak ? 180 : (devProf.tier === "low" ? 280 : (devProf.tier === "mid" ? 420 : 560));
          const minKbps = 95;
          const primaryPt = videoPts[0];
          let patchedFmtp = false;
          out = out.map((l) => {
            if (l.startsWith(`a=fmtp:${primaryPt} `)) {
              patchedFmtp = true;
              if (/x-google-start-bitrate=/i.test(l)) return l;
              return `${l};x-google-start-bitrate=${startKbps};x-google-min-bitrate=${minKbps}`;
            }
            return l;
          });
          if (!patchedFmtp) {
            const idx = out.findIndex((l) => l.startsWith(`a=rtpmap:${primaryPt} `));
            if (idx >= 0) {
              out.splice(idx + 1, 0, `a=fmtp:${primaryPt} x-google-start-bitrate=${startKbps};x-google-min-bitrate=${minKbps}`);
            }
          }
        }
        return out.join("\r\n");
      }

      let glareRebroadcastedRoomId = "";

      function hasOpenRoom(uid) {
        if (!uid) return false;
        const room = openRoomsMap.get(uid);
        if (!room) return false;
        if ((Date.now() - room.openedAt) > 30 * 60 * 1000) {
          openRoomsMap.delete(uid);
          return false;
        }
        return true;
      }

      async function sendCallSignal(targetUid, payload) {
        if (!targetUid || state.mode !== "firebase" || !state.firebase || !state.user) return false;
        try {
          const ok = await pushControlEnvelope(targetUid, {
            ...payload,
            text: `[${(payload && payload.type) || "call_signal"}]`
          });
          if (!ok) {
            console.warn("Voice room signal delivery returned false:", payload && payload.type);
          }
          return Boolean(ok);
        } catch (err) {
          console.warn("Voice room signal error:", err);
          return false;
        }
      }

      const hdrCallLabel = $("nb-hdr-call-label");

      function syncHeaderCallCapsule(chatUid) {
        if (!btnStartCall) return;
        const target = chatUid || state.activeChatUid;
        if (!target) {
          btnStartCall.classList.remove("is-expanded", "is-muted", "is-video-call");
          return;
        }
        // 1. Active / Waiting / Connecting call with this peer -> always-green glowing capsule with audio/video icon
        if (callState !== "idle" && peerUid === target) {
          btnStartCall.classList.add("is-expanded");
          btnStartCall.classList.remove("is-muted");
          btnStartCall.classList.toggle("is-video-call", callMode === "video");
          if (hdrCallLabel) {
            if (callState === "active") {
              hdrCallLabel.textContent = fmtSec((Date.now() - callStartTs) / 1000);
            } else if (callState === "connecting") {
              hdrCallLabel.textContent = "Joining...";
            } else {
              hdrCallLabel.textContent = "Waiting...";
            }
          }
          return;
        }
        // 2. Group Voice/Video Room active?
        if (String(target).startsWith("grp_")) {
          const gMap = openGroupRoomsMap.get(target);
          if (gMap && gMap.size > 0) {
            btnStartCall.classList.add("is-expanded");
            btnStartCall.classList.remove("is-muted");
            const hasVid = Array.from(gMap.values()).some((v) => v && v.mode === "video");
            btnStartCall.classList.toggle("is-video-call", hasVid);
            if (hdrCallLabel) hdrCallLabel.textContent = hasVid ? `Video (${gMap.size})` : `Join (${gMap.size})`;
            return;
          }
        }
        // 3. Peer has an open Voice/Video Room -> glowing green capsule right inside the header pill!
        const room = openRoomsMap.get(target);
        if (room && (Date.now() - room.openedAt) <= 30 * 60 * 1000) {
          btnStartCall.classList.add("is-expanded");
          btnStartCall.classList.remove("is-muted");
          btnStartCall.classList.toggle("is-video-call", room.mode === "video");
          if (hdrCallLabel) hdrCallLabel.textContent = room.mode === "video" ? "Join Video" : "Join";
          return;
        }
        // 4. Idle -> clean circular phone icon inside the pill
        btnStartCall.classList.remove("is-expanded", "is-muted", "is-video-call");
      }

      function syncVoiceRoomBarForChat(chatUid) {
        const target = chatUid || state.activeChatUid;
        if (target) {
          const room = openRoomsMap.get(target);
          if (room && (Date.now() - room.openedAt) > 30 * 60 * 1000) {
            openRoomsMap.delete(target);
          }
        }
        syncHeaderCallCapsule(target);
        // Keep the below-header bar hidden since the glowing Join capsule now lives seamlessly inside the header pill
        if (roomBar) roomBar.classList.add("hidden");
      }

      let lastMainStageTrackId = "";
      let lastPipStageTrackId = "";

      function syncVideoStageStreams() {
        const isVid = callMode === "video" && callState !== "idle";
        const swapped = Boolean(isVid && !isGroupCall && isVideoSwapped);
        const localVt = localStream
          ? (localStream.getVideoTracks().find((t) => t.readyState === "live") || localStream.getVideoTracks()[0] || null)
          : null;
        const remoteVt = (!isGroupCall && remoteVideoStream)
          ? (remoteVideoStream.getVideoTracks().find((t) => t.readyState === "live" && !t.muted) || remoteVideoStream.getVideoTracks()[0] || null)
          : null;
        const hasLiveLocal = Boolean(localVt && localVt.readyState === "live");
        const hasLiveRemote = Boolean(remoteVt && remoteVt.readyState === "live" && !remoteVt.muted);

        if (!isVid) {
          if (remoteVideoEl) {
            remoteVideoEl.classList.add("hidden");
            remoteVideoEl.classList.remove("is-mirrored", "is-flipping");
          }
          if (localPipEl) {
            localPipEl.classList.remove("is-showing-remote", "is-cam-paused", "is-back-cam");
          }
          return { swapped: false, mainPausedNow: false, pipPausedNow: false, hasMainVideo: false, hasLiveRemote: false };
        }

        const mainVt = swapped ? localVt : remoteVt;
        const pipVt = swapped ? remoteVt : localVt;
        const mainPausedNow = swapped
          ? Boolean(isCamPaused)
          : Boolean(!isGroupCall && isRemoteCamPaused && callState === "active");
        const pipPausedNow = swapped
          ? Boolean(isRemoteCamPaused || !hasLiveRemote)
          : Boolean(isCamPaused || !hasLiveLocal);
        const hasMainVideo = !isGroupCall && Boolean(
          mainVt &&
          mainVt.readyState === "live" &&
          (swapped ? !isCamPaused : (!isRemoteCamPaused && !mainVt.muted))
        );

        if (remoteVideoEl && !isGroupCall) {
          const wantMainId = mainVt ? `${swapped ? "L" : "R"}:${mainVt.id}` : "";
          if (wantMainId !== lastMainStageTrackId || (mainVt && !remoteVideoEl.srcObject)) {
            lastMainStageTrackId = wantMainId;
            remoteVideoEl.srcObject = mainVt ? new MediaStream([mainVt]) : null;
          }
          remoteVideoEl.muted = true; // Peer audio always plays exclusively via #nb-call-remote-audio
          remoteVideoEl.classList.toggle("is-mirrored", swapped && camFacingMode !== "environment");
          if (hasMainVideo) {
            remoteVideoEl.classList.remove("hidden");
            overlay.classList.add("has-remote-video");
            if (remoteVideoEl.paused) remoteVideoEl.play().catch(() => {});
          } else {
            overlay.classList.remove("has-remote-video");
          }
        }

        if (localVideoEl) {
          const wantPipId = pipVt ? `${swapped ? "R" : "L"}:${pipVt.id}` : "";
          if (wantPipId !== lastPipStageTrackId || (pipVt && !localVideoEl.srcObject)) {
            lastPipStageTrackId = wantPipId;
            localVideoEl.srcObject = pipVt ? new MediaStream([pipVt]) : null;
          }
          if (pipVt && !pipPausedNow && localVideoEl.paused) {
            localVideoEl.play().catch(() => {});
          }
        }
        if (localPipEl) {
          localPipEl.classList.toggle("is-showing-remote", swapped);
          localPipEl.classList.toggle("is-cam-paused", pipPausedNow);
          localPipEl.classList.toggle("is-back-cam", !swapped && camFacingMode === "environment");
          const pipBadgeText = localPipEl.querySelector(".nb-call-local-paused-badge span");
          if (pipBadgeText) {
            pipBadgeText.textContent = (swapped && !isRemoteCamPaused && !hasLiveRemote)
              ? (callState === "active" ? "No Video" : "Waiting")
              : "Paused";
          }
        }

        return { swapped, mainPausedNow, pipPausedNow, hasMainVideo, hasLiveRemote };
      }

      function syncCallUi() {
        syncVoiceRoomBarForChat(state.activeChatUid);
        if (callState === "idle") {
          overlay.classList.add("hidden");
          overlay.classList.remove("is-remote-cam-paused");
          if (remotePausedCard) remotePausedCard.classList.add("hidden");
          if (miniVidPausedPill) miniVidPausedPill.classList.add("hidden");
          miniPill.classList.add("hidden");
          if (miniActions) miniActions.classList.add("hidden");
          if (recMenu) recMenu.classList.add("hidden");
          if (callFlashMenu) callFlashMenu.classList.add("hidden");
          recPrompt.classList.add("hidden");
          return;
        }
        const lowRamNow = detectLowRamDevice();
        isLowRamDeviceCached = lowRamNow;
        overlay.classList.toggle("is-low-ram", lowRamNow);
        if (miniPill) miniPill.classList.toggle("is-low-ram", lowRamNow);

        const displayName = (peerInfo && (peerInfo.nickname || peerInfo.displayName || peerInfo.username)) || "Friend";
        const isVid = callMode === "video";
        const stage = syncVideoStageStreams();
        const showSelfOnCenter = Boolean(stage.swapped && stage.mainPausedNow);
        nameEl.textContent = showSelfOnCenter ? "You" : displayName;
        if (miniNameEl) miniNameEl.textContent = displayName;
        if (vpNameEl) vpNameEl.textContent = displayName;
        setAvatar(avatarEl, showSelfOnCenter ? (state.user || { displayName: "You", photoURL: "" }) : (peerInfo || { displayName, photoURL: "" }));
        if (miniAvatarEl) setAvatar(miniAvatarEl, peerInfo || { displayName, photoURL: "" });
        if (localPausedAvatarEl) {
          if (stage.swapped) {
            setAvatar(localPausedAvatarEl, peerInfo || { displayName, photoURL: "" });
          } else if (state.user) {
            setAvatar(localPausedAvatarEl, state.user);
          }
        }

        const mainPausedNow = stage.mainPausedNow;
        overlay.classList.toggle("is-live", callState === "active");
        overlay.classList.toggle("is-recording", isRecActive);
        overlay.classList.toggle("is-video-mode", isVid);
        overlay.classList.toggle("is-remote-cam-paused", mainPausedNow);
        if (remotePausedCard) {
          remotePausedCard.classList.toggle("hidden", !mainPausedNow);
        }
        if (remotePausedMsg && mainPausedNow) {
          remotePausedMsg.textContent = stage.swapped
            ? "You paused your camera"
            : `${displayName} paused their camera`;
        }
        if (mainPausedNow) {
          overlay.classList.remove("has-remote-video");
          setHudHidden(false, true);
        }
        if (videoPeerPill) {
          videoPeerPill.classList.toggle("hidden", !(isVid && callState === "active" && !mainPausedNow));
        }
        if (localPipEl) {
          const wasHidden = localPipEl.classList.contains("hidden");
          localPipEl.classList.toggle("hidden", !isVid);
          if (isVid && wasHidden && typeof syncLocalPipHudPositionExternal === "function") {
            syncLocalPipHudPositionExternal(false);
          }
        }
        if (remoteVideoEl && !isVid) remoteVideoEl.classList.add("hidden");
        if (groupVideoGridEl) groupVideoGridEl.classList.toggle("hidden", !(isVid && isGroupCall));
        syncQualityButtonUi();
        if (callQualityMenu && !isVid) callQualityMenu.classList.add("hidden");
        if (callFlashMenu && !isVid) callFlashMenu.classList.add("hidden");
        if (recMenu && !isVid) recMenu.classList.add("hidden");
        const setIconIfChanged = (el, key, svgHtml) => {
          if (!el || el.dataset.icoKey === key) return;
          el.dataset.icoKey = key;
          el.innerHTML = svgHtml;
        };
        const ICON_CAM_OFF = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;
        const ICON_CAM_ON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2.5" ry="2.5"></rect></svg>`;
        if (btnCam) {
          btnCam.classList.toggle("hidden", !isVid);
          btnCam.classList.toggle("is-active", isCamPaused);
          btnCam.title = isCamPaused ? "Resume video" : "Pause video";
          btnCam.setAttribute("aria-label", btnCam.title);
          setIconIfChanged(camIconEl, isCamPaused ? "cam_off" : "cam_on", isCamPaused ? ICON_CAM_OFF : ICON_CAM_ON);
          if (camLabel) camLabel.textContent = isCamPaused ? "Paused" : "Video";
        }
        if (miniPill) {
          miniPill.classList.toggle("is-video-pip", isVid);
        }
        if (btnMiniExpand) btnMiniExpand.classList.toggle("hidden", !isVid);
        if (btnMiniCam) {
          btnMiniCam.classList.toggle("hidden", !isVid);
          btnMiniCam.classList.toggle("is-active", isCamPaused);
          setIconIfChanged(btnMiniCam, isCamPaused ? "cam_off" : "cam_on", isCamPaused ? ICON_CAM_OFF : ICON_CAM_ON);
          btnMiniCam.title = isCamPaused ? "Resume video" : "Pause video";
        }
        if (miniVidMutedBadge) miniVidMutedBadge.classList.toggle("hidden", !isMuted);
        if (miniVidCamOffBadge) miniVidCamOffBadge.classList.toggle("hidden", !isCamPaused);
        if (typeof syncMiniVideoStreams === "function") syncMiniVideoStreams();
        avatarRing.classList.toggle("is-ringing", callState === "waiting" || callState === "connecting");
        const liveDotEl = $("nb-call-live-dot");
        if (liveDotEl) liveDotEl.classList.toggle("hidden", callState !== "active");
        if (incomingCtrls) incomingCtrls.classList.add("hidden");
        if (activeCtrls) activeCtrls.classList.remove("hidden");

        const ICON_MIC_ON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"></rect><path d="M5 10v1a7 7 0 0 0 14 0v-1"></path><line x1="12" y1="18" x2="12" y2="22"></line><line x1="8.5" y1="22" x2="15.5" y2="22"></line></svg>`;
        const ICON_MIC_OFF = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="2" x2="22" y2="22"></line><path d="M9 9v2a3 3 0 0 0 5.12 2.12"></path><path d="M15 9.3V5a3 3 0 0 0-5.94-.6"></path><path d="M17 16.9A7 7 0 0 1 5 11v-1"></path><path d="M19 10v1a7 7 0 0 1-.16 1.5"></path><line x1="12" y1="18" x2="12" y2="22"></line><line x1="8.5" y1="22" x2="15.5" y2="22"></line></svg>`;
        const ICON_REC_IDLE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9" stroke-opacity="0.82"></circle><circle cx="12" cy="12" r="4.6" fill="#f43f5e" stroke="none"></circle></svg>`;
        const ICON_REC_STOP = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6.5" y="6.5" width="11" height="11" rx="2.8" fill="currentColor" stroke="none"></rect></svg>`;
        const ICON_EARPIECE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5.5 6.8 9H4a1.5 1.5 0 0 0-1.5 1.5v3A1.5 1.5 0 0 0 4 15h2.8L11 18.5V5.5z"></path><path d="M15.2 9.4a3.8 3.8 0 0 1 0 5.2" stroke-opacity="0.85"></path></svg>`;
        const ICON_SPEAKER_ON = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5.5 6.8 9H4a1.5 1.5 0 0 0-1.5 1.5v3A1.5 1.5 0 0 0 4 15h2.8L11 18.5V5.5z" fill="currentColor"></path><path d="M15.2 8.8a4.6 4.6 0 0 1 0 6.4"></path><path d="M18.6 5.8a8.8 8.8 0 0 1 0 12.4"></path></svg>`;

        btnMute.classList.toggle("is-active", isMuted);
        btnMute.title = isMuted ? "Unmute microphone" : "Mute microphone";
        btnMute.setAttribute("aria-label", btnMute.title);
        const muteIconEl = $("nb-call-mute-icon");
        setIconIfChanged(muteIconEl, isMuted ? "mic_off" : "mic_on", isMuted ? ICON_MIC_OFF : ICON_MIC_ON);
        if (muteLabel) muteLabel.textContent = isMuted ? "Unmute" : "Mute";
        if (btnMiniMute) {
          btnMiniMute.classList.toggle("is-active", isMuted);
          setIconIfChanged(btnMiniMute, isMuted ? "mic_off" : "mic_on", isMuted ? ICON_MIC_OFF : ICON_MIC_ON);
          btnMiniMute.title = isMuted ? "Unmute microphone" : "Mute microphone";
        }

        btnSpeaker.classList.toggle("is-active", isBoosted);
        btnSpeaker.title = isBoosted ? "Speaker ON (tap for normal)" : "Normal Phone (tap for Speaker)";
        btnSpeaker.setAttribute("aria-label", btnSpeaker.title);
        const spkIconEl = $("nb-call-speaker-icon");
        setIconIfChanged(spkIconEl, isBoosted ? "spk_on" : "spk_ear", isBoosted ? ICON_SPEAKER_ON : ICON_EARPIECE);
        if (speakerLabel) speakerLabel.textContent = isBoosted ? "Speaker" : "Phone";

        btnRecord.classList.toggle("is-recording", isRecActive);
        btnRecord.classList.toggle("is-asking", !isRecActive && isRecWaiting);
        btnRecord.title = isRecActive ? "Stop recording" : (isRecWaiting ? "Tap to cancel request" : "Record call");
        btnRecord.setAttribute("aria-label", btnRecord.title);
        const recIconEl = $("nb-call-rec-icon");
        setIconIfChanged(recIconEl, isRecActive ? "rec_stop" : "rec_idle", isRecActive ? ICON_REC_STOP : ICON_REC_IDLE);
        if (recLabel) recLabel.textContent = isRecActive ? "Stop" : (isRecWaiting ? "Asking..." : "Record");
        recBadge.classList.toggle("hidden", !isRecActive);
        miniRecDot.classList.toggle("hidden", !isRecActive);

        if (callState === "waiting") {
          statusEl.textContent = `Voice Room live · Waiting for ${displayName} to join...`;
          miniLabel.textContent = "Calling...";
        } else if (callState === "connecting") {
          statusEl.textContent = "Joining Voice Room...";
          miniLabel.textContent = "Joining...";
        } else if (callState === "active") {
          const elapsed = fmtCallClock((Date.now() - (callStartTs || Date.now())) / 1000);
          statusEl.textContent = elapsed;
          miniLabel.textContent = elapsed;
          if (vpTimeEl) vpTimeEl.textContent = elapsed;
        }
        if (typeof syncCallMediaSession === "function") syncCallMediaSession();
      }

      function fmtCallClock(totalSec) {
        const s = Math.max(0, Math.floor(totalSec || 0));
        const hrs = Math.floor(s / 3600);
        const mins = Math.floor((s % 3600) / 60);
        const secs = s % 60;
        const pad = (n) => String(n).padStart(2, "0");
        return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
      }

      function tuneReceiverPlayoutSmoothness(targetPc, tierKey, jitterMs = 0) {
        if (!targetPc || typeof targetPc.getReceivers !== "function") return;
        const vidBaseMap = {
          ultra_low: 0.135,
          low:       0.095,
          smooth_sd: 0.068,
          balanced:  0.052,
          hd:        0.042,
          super_hd:  0.035
        };
        const audBaseMap = {
          ultra_low: 0.08,
          low:       0.06,
          smooth_sd: 0.045,
          balanced:  0.035,
          hd:        0.028,
          super_hd:  0.025
        };
        const jitterExtraSec = jitterMs > 25 ? Math.min(0.055, (jitterMs - 25) / 1000) : 0;
        const vidDelay = Math.min(0.18, (vidBaseMap[tierKey] || 0.055) + jitterExtraSec);
        const audDelay = Math.min(0.11, (audBaseMap[tierKey] || 0.035) + jitterExtraSec * 0.45);
        try {
          targetPc.getReceivers().forEach((r) => {
            if (!r) return;
            const kind = r.track ? r.track.kind : "video";
            const targetSec = kind === "audio" ? audDelay : vidDelay;
            const prevSec = lastPlayoutDelayMap.get(r);
            // Only update when delta >= 12ms so we never perturb the jitter buffer unnecessarily!
            if (typeof prevSec === "number" && Math.abs(prevSec - targetSec) < 0.012) return;
            lastPlayoutDelayMap.set(r, targetSec);
            if ("playoutDelayHint" in r) {
              try { r.playoutDelayHint = targetSec; } catch {}
            }
            if ("jitterBufferTarget" in r) {
              try { r.jitterBufferTarget = Math.round(targetSec * 1000); } catch {}
            }
          });
        } catch {}
      }

      function computeSmartScaleDown(track, targetH) {
        if (!targetH || targetH <= 0) return 1.0;
        let srcH = 0;
        try {
          const st = track && typeof track.getSettings === "function" ? track.getSettings() : null;
          if (st) {
            // Handle portrait vs landscape capture cleanly using the shorter edge
            const w = Number(st.width || 0);
            const h = Number(st.height || 0);
            if (w > 0 && h > 0) srcH = Math.min(w, h);
          }
        } catch {}
        if (!srcH) {
          const devProf = getEffectiveDeviceProfile();
          srcH = videoQualityKey === "auto" ? devProf.maxCaptureH : getVideoPreset().height;
        }
        if (srcH <= targetH * 1.08) return 1.0;
        const raw = srcH / targetH;
        // Quantize to encoder-friendly steps so hardware codecs don't glitch
        const steps = [1.0, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0];
        let best = 1.0;
        let bestDiff = Infinity;
        for (const s of steps) {
          const d = Math.abs(s - raw);
          if (d < bestDiff) { bestDiff = d; best = s; }
        }
        return best;
      }

      async function setVideoSenderParamsSafe(sender, cfg) {
        if (!sender || typeof sender.getParameters !== "function") return;
        try {
          const vp = sender.getParameters();
          if (!vp.encodings || vp.encodings.length === 0) vp.encodings = [{}];
          const enc = vp.encodings[0];
          enc.maxBitrate = Math.max(85000, Math.round(cfg.bps));
          enc.maxFramerate = Math.max(12, Math.min(30, Math.round(cfg.fps)));
          enc.scaleResolutionDownBy = Math.max(1.0, Math.min(3.5, Number(cfg.scale) || 1.0));
          try {
            enc.priority = "medium";
            enc.networkPriority = "medium";
          } catch {}
          // Enable L1T2 temporal scalability for smooth motion under packet loss
          if (cfg.useTemporal !== false) {
            try { enc.scalabilityMode = "L1T2"; } catch {}
          }
          vp.degradationPreference = cfg.deg || "balanced";
          if (sender.track && "contentHint" in sender.track) {
            try {
              sender.track.contentHint = vp.degradationPreference === "maintain-framerate" ? "motion" : "";
            } catch {}
          }
          try {
            await sender.setParameters(vp);
          } catch {
            // Fallback cleanly if browser/codec rejects scalabilityMode
            try {
              if (vp.encodings && vp.encodings[0] && "scalabilityMode" in vp.encodings[0]) {
                delete vp.encodings[0].scalabilityMode;
              }
              await sender.setParameters(vp);
            } catch {}
          }
        } catch {}
      }

      function handleIncomingCtrlMessage(rawData) {
        if (!rawData || typeof rawData !== "string") return;
        try {
          const msg = JSON.parse(rawData);
          if (!msg || msg.t !== "rx_cap") return;
          remotePeerRxCap = {
            devTier: msg.devTier || "mid",
            maxH: Math.max(180, Math.min(720, Number(msg.maxH) || 480)),
            maxFps: Math.max(15, Math.min(30, Number(msg.maxFps) || 24)),
            maxBps: Math.max(110000, Math.min(2000000, Number(msg.maxBps) || 760000)),
            freeze: Boolean(msg.freeze),
            decodeLag: Boolean(msg.decodeLag),
            rxLoss: Number(msg.rxLoss || 0),
            ts: Date.now()
          };
          // If remote low-end peer is actively freezing or lagging on decode, immediately step down our outgoing stream!
          if (callMode === "video" && videoQualityKey === "auto" && (remotePeerRxCap.freeze || remotePeerRxCap.decodeLag)) {
            const curIdx = Math.max(0, ADAPTIVE_TIER_ORDER.indexOf(autoLastTier));
            if (curIdx > 0) {
              const stepped = ADAPTIVE_TIER_ORDER[curIdx - 1];
              autoLastTier = stepped;
              cleanUpgradeStreak = 0;
              const tier = ADAPTIVE_VIDEO_TIERS[stepped];
              const pcsAll = isGroupCall ? Array.from(groupPeerPcs.values()) : (pc ? [pc] : []);
              const grpFactor = isGroupCall ? Math.max(1, groupPeerPcs.size * 0.65) : 1;
              for (const pConn of pcsAll) {
                const vs = pConn.getSenders().find((s) => s.track && s.track.kind === "video");
                if (vs) {
                  const targetH = Math.min(tier.targetH, remotePeerRxCap.maxH);
                  const targetFps = Math.min(tier.fps, remotePeerRxCap.maxFps);
                  const targetBps = Math.min(Math.round(tier.bps / grpFactor), remotePeerRxCap.maxBps);
                  const scale = computeSmartScaleDown(vs.track, targetH);
                  lastScaleChangeTs = Date.now();
                  lastAppliedVideoEncKey = `${Math.round(targetBps / 25000)}|${targetFps}|${scale}|${tier.deg}`;
                  setVideoSenderParamsSafe(vs, { bps: targetBps, fps: targetFps, scale, deg: tier.deg });
                }
              }
            }
          }
        } catch {}
      }

      function attachCallControlDataChannel(dc, memberUid = "") {
        if (!dc) return;
        const sendInitialCap = () => {
          if (dc.readyState !== "open" || callMode !== "video") return;
          const prof = getEffectiveDeviceProfile();
          const weak = isWeakNetworkNow();
          try {
            dc.send(JSON.stringify({
              t: "rx_cap",
              devTier: prof.tier,
              maxH: weak ? Math.min(prof.maxRxH, 360) : prof.maxRxH,
              maxFps: weak ? Math.min(prof.maxRxFps, 24) : prof.maxRxFps,
              maxBps: weak ? Math.min(prof.maxRxBps, 420000) : prof.maxRxBps,
              freeze: false,
              decodeLag: runtimeDevicePressure > 0,
              rxLoss: 0
            }));
          } catch {}
        };
        dc.onopen = sendInitialCap;
        dc.onmessage = (ev) => {
          if (ev && typeof ev.data === "string") handleIncomingCtrlMessage(ev.data);
        };
        dc.onclose = () => {
          if (memberUid) groupPeerDcs.delete(memberUid);
          else if (callCtrlDc === dc) callCtrlDc = null;
        };
        if (memberUid) groupPeerDcs.set(memberUid, dc);
        else callCtrlDc = dc;
        if (dc.readyState === "open") sendInitialCap();
      }

      function sendRxCapabilityFeedback(payload) {
        const now = Date.now();
        if (!payload.freeze && !payload.decodeLag && (now - lastRxCapSentTs) < 3500) return;
        lastRxCapSentTs = now;
        const serialized = JSON.stringify({ t: "rx_cap", ...payload });
        if (isGroupCall) {
          for (const gdc of groupPeerDcs.values()) {
            if (gdc && gdc.readyState === "open") {
              try { gdc.send(serialized); } catch {}
            }
          }
        } else if (callCtrlDc && callCtrlDc.readyState === "open") {
          try { callCtrlDc.send(serialized); } catch {}
        }
      }

      function applySmartVideoCodecPreferences(conn) {
        try {
          if (typeof RTCRtpSender === "undefined" || typeof RTCRtpSender.getCapabilities !== "function") return;
          const caps = RTCRtpSender.getCapabilities("video");
          if (!caps || !Array.isArray(caps.codecs) || caps.codecs.length === 0) return;
          const devProf = getEffectiveDeviceProfile();
          const weakNet = isWeakNetworkNow();
          // Separate H.264 Constrained Baseline (42e01f / packetization-mode=1) from risky High/Main profiles
          const h264Cb = caps.codecs.filter((c) => /h264/i.test(c.mimeType) && /profile-level-id=42e0/i.test(c.sdpFmtpLine || "") && /packetization-mode=1/i.test(c.sdpFmtpLine || ""));
          const h264Other = caps.codecs.filter((c) => /h264/i.test(c.mimeType) && !h264Cb.includes(c));
          const vp8 = caps.codecs.filter((c) => /vp8/i.test(c.mimeType));
          const vp9 = caps.codecs.filter((c) => /vp9/i.test(c.mimeType));
          const rest = caps.codecs.filter((c) => !/h264|vp8|vp9/i.test(c.mimeType));
          // Low-end devices & weak networks: VP8 first (ultra-smooth motion, fast loss recovery, zero Android H264 overshoot freeze!)
          // Mid/High devices on good networks: H.264 Constrained Baseline first (hardware-accelerated 30fps, low heat), VP8 right behind.
          const preferVp8First = devProf.tier === "low" || weakNet;
          const ordered = preferVp8First
            ? [...vp8, ...h264Cb, ...h264Other, ...vp9, ...rest]
            : [...h264Cb, ...vp8, ...h264Other, ...vp9, ...rest];
          const vTrans = conn.getTransceivers().find((tr) => tr.sender && tr.sender.track && tr.sender.track.kind === "video");
          if (vTrans && typeof vTrans.setCodecPreferences === "function" && ordered.length > 0) {
            vTrans.setCodecPreferences(ordered);
          }
        } catch {}
      }

      async function applyAdaptiveNetworkTelemetry(targetPc, isGroup = false) {
        if (!targetPc || typeof targetPc.getStats !== "function") return;
        try {
          const stats = await targetPc.getStats();
          let rttMs = 0;
          let availOutBps = 0;
          let packetsLost = 0;
          let packetsRecv = 0;
          let limitReason = "none";
          let videoFreezes = 0;
          let freezeDurSec = 0;
          let rxJitterMs = 0;
          let framesEncoded = 0;
          let totalEncodeTime = 0;
          let framesDecoded = 0;
          let totalDecodeTime = 0;
          let framesDropped = 0;
          let txFps = 0;
          let rxFps = 0;

          stats.forEach((r) => {
            if (r.type === "candidate-pair" && (r.state === "succeeded" || r.nominated)) {
              if (typeof r.currentRoundTripTime === "number") rttMs = r.currentRoundTripTime * 1000;
              if (typeof r.availableOutgoingBitrate === "number" && r.availableOutgoingBitrate > 0) {
                availOutBps = r.availableOutgoingBitrate;
              }
            }
            if (r.type === "inbound-rtp" && !r.isRemote) {
              if (typeof r.packetsLost === "number") packetsLost += Math.max(0, r.packetsLost);
              if (typeof r.packetsReceived === "number") packetsRecv += Math.max(0, r.packetsReceived);
              if (r.kind === "video") {
                if (typeof r.freezeCount === "number") videoFreezes += r.freezeCount;
                if (typeof r.totalFreezesDuration === "number") freezeDurSec += r.totalFreezesDuration;
                if (typeof r.jitter === "number") rxJitterMs = Math.max(rxJitterMs, r.jitter * 1000);
                if (typeof r.framesDecoded === "number") framesDecoded += r.framesDecoded;
                if (typeof r.totalDecodeTime === "number") totalDecodeTime += r.totalDecodeTime;
                if (typeof r.framesDropped === "number") framesDropped += r.framesDropped;
                if (typeof r.framesPerSecond === "number") rxFps = Math.max(rxFps, r.framesPerSecond);
              }
            }
            if (r.type === "outbound-rtp" && r.kind === "video") {
              if (r.qualityLimitationReason) limitReason = r.qualityLimitationReason;
              if (typeof r.framesEncoded === "number") framesEncoded += r.framesEncoded;
              if (typeof r.totalEncodeTime === "number") totalEncodeTime += r.totalEncodeTime;
              if (typeof r.framesPerSecond === "number") txFps = Math.max(txFps, r.framesPerSecond);
            }
          });

          let lossPct = 0;
          if (prevStatsSample) {
            const dLost = Math.max(0, packetsLost - prevStatsSample.lost);
            const dRecv = Math.max(0, packetsRecv - prevStatsSample.recv);
            if (dLost + dRecv > 4) lossPct = (dLost / (dLost + dRecv)) * 100;
          }
          prevStatsSample = { lost: packetsLost, recv: packetsRecv };

          // Real-time encode & decode frame time measurement (detects CPU/GPU thermal throttling on ANY phone!)
          let avgEncodeMs = 0;
          if (prevEncodeSample && framesEncoded > prevEncodeSample.frames) {
            const df = framesEncoded - prevEncodeSample.frames;
            const dt = Math.max(0, totalEncodeTime - prevEncodeSample.time);
            avgEncodeMs = (dt / df) * 1000;
          }
          prevEncodeSample = { frames: framesEncoded, time: totalEncodeTime };

          let avgDecodeMs = 0;
          let deltaDropped = 0;
          if (prevDecodeSample) {
            const df = Math.max(0, framesDecoded - prevDecodeSample.frames);
            const dt = Math.max(0, totalDecodeTime - prevDecodeSample.time);
            if (df > 0) avgDecodeMs = (dt / df) * 1000;
            deltaDropped = Math.max(0, framesDropped - prevDecodeSample.dropped);
          }
          prevDecodeSample = { frames: framesDecoded, time: totalDecodeTime, dropped: framesDropped };

          const freezeSpike = videoFreezes > prevVideoFreezes || (freezeDurSec - prevFreezeDurSec) > 0.25;
          prevVideoFreezes = videoFreezes;
          prevFreezeDurSec = freezeDurSec;

          // Update dynamic runtime device pressure (adapts automatically to CPU/GPU load!)
          const heavyDeviceLag = (limitReason === "cpu" && (txFps > 0 && txFps < 16)) || avgEncodeMs > 36 || avgDecodeMs > 30 || deltaDropped >= 8;
          const mildDeviceLag = limitReason === "cpu" || avgEncodeMs > 25 || avgDecodeMs > 20 || deltaDropped >= 4;
          if (heavyDeviceLag) {
            runtimeDevicePressure = 2;
            cleanDeviceStreak = 0;
          } else if (mildDeviceLag) {
            runtimeDevicePressure = Math.max(runtimeDevicePressure, 1);
            cleanDeviceStreak = 0;
          } else {
            cleanDeviceStreak += 1;
            if (cleanDeviceStreak >= 6 && runtimeDevicePressure > 0) {
              runtimeDevicePressure -= 1;
              cleanDeviceStreak = 0;
            }
          }

          const devProf = getEffectiveDeviceProfile();

          // Smooth RTT, loss & jitter with EMA so brief spikes don't cause quality yo-yoing
          if (rttMs > 0) emaRttMs = emaRttMs > 0 ? (emaRttMs * 0.55 + rttMs * 0.45) : rttMs;
          emaLossPct = emaLossPct * 0.5 + lossPct * 0.5;
          if (rxJitterMs > 0) emaJitterMs = emaJitterMs > 0 ? (emaJitterMs * 0.6 + rxJitterMs * 0.4) : rxJitterMs;
          const effRtt = emaRttMs || rttMs;
          const effLoss = Math.max(lossPct, emaLossPct);
          const effJitter = emaJitterMs || rxJitterMs;

          // Report our receiver capability & freeze/decode status to remote peer over DataChannel
          if (callMode === "video") {
            const weakRxNow = effLoss > 4 || effRtt > 340 || isWeakNetworkNow();
            sendRxCapabilityFeedback({
              devTier: devProf.tier,
              maxH: weakRxNow ? Math.min(devProf.maxRxH, 360) : devProf.maxRxH,
              maxFps: weakRxNow ? Math.min(devProf.maxRxFps, 24) : devProf.maxRxFps,
              maxBps: weakRxNow ? Math.min(devProf.maxRxBps, 420000) : devProf.maxRxBps,
              freeze: freezeSpike,
              decodeLag: avgDecodeMs > 22 || deltaDropped >= 5,
              rxLoss: Math.round(effLoss * 10) / 10
            });
          }

          // Compute network-desired tier across 6 low-latency, high-clarity levels
          let netTier = "balanced";
          if (effRtt > 560 || effLoss > 9.5 || (availOutBps > 0 && availOutBps < 160000)) {
            netTier = "ultra_low";
          } else if (effRtt > 380 || effLoss > 5.0 || freezeSpike || (availOutBps > 0 && availOutBps < 280000)) {
            netTier = "low";
          } else if (effRtt > 260 || effLoss > 2.5 || effJitter > 50 || limitReason === "bandwidth" || (availOutBps > 0 && availOutBps < 480000)) {
            netTier = "smooth_sd";
          } else if (effRtt > 175 || effLoss > 1.3 || (availOutBps > 0 && availOutBps < 750000)) {
            netTier = "balanced";
          } else if (effRtt > 0 && effRtt < 115 && effLoss < 0.7 && effJitter < 22 && (availOutBps === 0 || availOutBps > 1450000)) {
            netTier = "super_hd";
          } else if (effRtt > 0 && effRtt < 175 && effLoss < 1.2 && (availOutBps === 0 || availOutBps > 950000)) {
            netTier = "hd";
          }

          // Cap by local device capability (hardware + live thermal/CPU pressure)
          const devMaxIdx = Math.max(0, ADAPTIVE_TIER_ORDER.indexOf(devProf.maxAutoTier));
          let desiredIdx = Math.min(ADAPTIVE_TIER_ORDER.indexOf(netTier), devMaxIdx);

          // Cap by remote peer's reported capability (if fresh within 20s)
          const remoteCapFresh = remotePeerRxCap && (Date.now() - remotePeerRxCap.ts) < 20000 ? remotePeerRxCap : null;
          if (remoteCapFresh) {
            const remoteMaxTier = remoteCapFresh.maxH <= 240 ? "ultra_low"
              : (remoteCapFresh.maxH <= 300 ? "low"
              : (remoteCapFresh.maxH <= 400 ? "smooth_sd"
              : (remoteCapFresh.maxH <= 540 ? "hd" : "super_hd")));
            desiredIdx = Math.min(desiredIdx, ADAPTIVE_TIER_ORDER.indexOf(remoteMaxTier));
          }

          const curIdx = Math.max(0, ADAPTIVE_TIER_ORDER.indexOf(autoLastTier));
          let nextIdx = curIdx;
          const severeDrop = freezeSpike || effLoss > 6.5 || heavyDeviceLag || (remoteCapFresh && (remoteCapFresh.freeze || remoteCapFresh.decodeLag));

          if (desiredIdx < curIdx) {
            // Instant downshift (1 step normally, or straight to desired on severe congestion/freeze)
            cleanUpgradeStreak = 0;
            nextIdx = severeDrop ? desiredIdx : Math.max(desiredIdx, curIdx - 1);
          } else if (desiredIdx > curIdx) {
            // Fast hysteresis upshift: require 2 consecutive clean samples (~4s) + bandwidth headroom
            const candTier = ADAPTIVE_VIDEO_TIERS[ADAPTIVE_TIER_ORDER[Math.min(ADAPTIVE_TIER_ORDER.length - 1, curIdx + 1)]];
            const hasBwHeadroom = availOutBps === 0 || availOutBps >= candTier.bps * 1.12;
            if (hasBwHeadroom && !mildDeviceLag && effLoss < 1.2) {
              cleanUpgradeStreak += 1;
              if (cleanUpgradeStreak >= 2) {
                cleanUpgradeStreak = 0;
                nextIdx = Math.min(ADAPTIVE_TIER_ORDER.length - 1, curIdx + 1);
              }
            } else {
              cleanUpgradeStreak = 0;
            }
          } else {
            cleanUpgradeStreak = 0;
          }

          const nextTier = ADAPTIVE_TIER_ORDER[Math.max(0, Math.min(ADAPTIVE_TIER_ORDER.length - 1, nextIdx))];
          const tierObj = ADAPTIVE_VIDEO_TIERS[nextTier] || ADAPTIVE_VIDEO_TIERS.smooth_sd;
          autoLastTier = nextTier;

          // Update live signal strength bars & compact pill text
          const sigLevel = (nextTier === "ultra_low" || nextTier === "low") ? 1 : (nextTier === "smooth_sd" ? 2 : (nextTier === "balanced" ? 3 : 4));
          setNetSignalLevel(sigLevel);
          if (netDot && netText && targetPc.connectionState === "connected") {
            const rttBadge = effRtt > 0 ? `${Math.round(effRtt)}ms` : "P2P";
            if (nextTier === "ultra_low" || nextTier === "low") {
              netDot.style.background = "#f97316";
              netText.textContent = callMode === "video" ? `${tierObj.label} · ${rttBadge}` : `Low-Net Clear · ${rttBadge}`;
            } else if (nextTier === "smooth_sd") {
              netDot.style.background = "#facc15";
              netText.textContent = callMode === "video" ? `${tierObj.label} · ${rttBadge}` : `Clear Audio · ${rttBadge}`;
            } else {
              netDot.style.background = "#22c55e";
              netText.textContent = callMode === "video"
                ? `${tierObj.label} · ${rttBadge}`
                : `Crystal HD · ${rttBadge}`;
            }
          }
          // Show live Auto tier resolution on the quality pill when in Auto mode
          if (callMode === "video" && videoQualityKey === "auto" && callQualityLabel) {
            callQualityLabel.textContent = `Auto · ${tierObj.short}`;
          }

          // Tune receiver jitter buffer / playout delay smoothly (only writes when changed >= 15ms!)
          const pcsAll = isGroup ? Array.from(groupPeerPcs.values()) : [targetPc];
          for (const pConn of pcsAll) {
            tuneReceiverPlayoutSmoothness(pConn, nextTier, effJitter);
          }

          // Adapt audio bitrate smoothly (18–44 kbps with priority high for crystal-clear voice)
          const audioSender = targetPc.getSenders().find((s) => s.track && s.track.kind === "audio");
          if (audioSender && typeof audioSender.getParameters === "function") {
            const ap = audioSender.getParameters();
            if (!ap.encodings || ap.encodings.length === 0) ap.encodings = [{}];
            const targetAudioBps = nextTier === "ultra_low" ? 18000 : (nextTier === "low" ? 22000 : (nextTier === "smooth_sd" ? 28000 : (nextTier === "super_hd" ? 44000 : 36000)));
            if (ap.encodings[0].maxBitrate !== targetAudioBps) {
              ap.encodings[0].maxBitrate = targetAudioBps;
              audioSender.setParameters(ap).catch(() => {});
            }
          }

          // Adapt video bitrate, FPS, and resolution scale smoothly WITHOUT restarting camera
          if (callMode === "video" && videoQualityKey === "auto") {
            const grpFactor = isGroup ? Math.max(1, groupPeerPcs.size * 0.65) : 1;
            let targetBps = Math.round(tierObj.bps / grpFactor);
            let targetFps = Math.min(tierObj.fps, devProf.maxCaptureFps);
            let targetH = Math.min(tierObj.targetH, devProf.maxCaptureH);
            if (remoteCapFresh) {
              targetBps = Math.min(targetBps, remoteCapFresh.maxBps);
              targetFps = Math.min(targetFps, remoteCapFresh.maxFps);
              targetH = Math.min(targetH, remoteCapFresh.maxH);
            }
            // Smooth bitrate pacing: leave ~18% headroom for audio + FEC/RTX so router buffers never bloat!
            if (availOutBps > 0 && !isGroup) {
              const pacedBps = Math.round(availOutBps * 0.82);
              targetBps = Math.max(tierObj.minBps, Math.min(targetBps, pacedBps));
            }
            targetBps = Math.max(90000, targetBps);
            const nowMs = Date.now();
            const canChangeScale = severeDrop || (nowMs - lastScaleChangeTs) >= 4000;

            for (const pConn of pcsAll) {
              const vs = pConn.getSenders().find((s) => s.track && s.track.kind === "video");
              if (!vs || typeof vs.getParameters !== "function") continue;
              const curParams = vs.getParameters();
              const curScale = (curParams.encodings && curParams.encodings[0] && curParams.encodings[0].scaleResolutionDownBy) || 1.0;
              const desiredScale = computeSmartScaleDown(vs.track, targetH);
              const nextScale = canChangeScale ? desiredScale : curScale;
              const bpsBucket = Math.round(targetBps / 25000);
              const encKey = `${bpsBucket}|${targetFps}|${nextScale}|${tierObj.deg}`;
              if (encKey !== lastAppliedVideoEncKey) {
                if (nextScale !== curScale) lastScaleChangeTs = nowMs;
                lastAppliedVideoEncKey = encKey;
                setVideoSenderParamsSafe(vs, {
                  bps: targetBps,
                  fps: targetFps,
                  scale: nextScale,
                  deg: tierObj.deg
                });
              }
            }
          }
        } catch {}
      }

      function startCallTimer() {
        if (callTimerInt) clearInterval(callTimerInt);
        if (!callStartTs) callStartTs = Date.now();
        saveActiveCallCheckpoint();
        let cpTick = 0;
        const initElapsed = fmtCallClock((Date.now() - callStartTs) / 1000);
        if (statusEl) statusEl.textContent = initElapsed;
        if (vpTimeEl) vpTimeEl.textContent = initElapsed;
        callTimerInt = setInterval(() => {
          if (callState !== "active") return;
          cpTick += 1;
          if ((cpTick % 2) === 0) saveActiveCallCheckpoint();
          const elapsed = fmtCallClock((Date.now() - callStartTs) / 1000);
          statusEl.textContent = elapsed;
          miniLabel.textContent = elapsed;
          if (vpTimeEl) vpTimeEl.textContent = elapsed;
          if (hdrCallLabel && state.activeChatUid === peerUid) hdrCallLabel.textContent = elapsed;
          if (document.hidden && isCallBgKeepAliveEnabled()) {
            if (bgKeepAliveAudioEl && bgKeepAliveAudioEl.paused) bgKeepAliveAudioEl.play().catch(() => {});
            if (remoteAudioEl && remoteAudioEl.srcObject && remoteAudioEl.paused) remoteAudioEl.play().catch(() => {});
            if (isGroupCall) {
              for (const ael of groupPeerAudioEls.values()) {
                if (ael && ael.srcObject && ael.paused) ael.play().catch(() => {});
              }
            }
          }
          if (callMode === "video" && !document.hidden) {
            const isMin = miniPill && !miniPill.classList.contains("hidden");
            const mainPausedNow = (!isGroupCall && isVideoSwapped) ? isCamPaused : isRemoteCamPaused;
            const pipPausedNow = (!isGroupCall && isVideoSwapped) ? isRemoteCamPaused : isCamPaused;
            if (!isMin) {
              if (!mainPausedNow && remoteVideoEl && remoteVideoEl.srcObject && remoteVideoEl.paused) {
                remoteVideoEl.play().catch(() => {});
              }
              if (!pipPausedNow && localVideoEl && localVideoEl.srcObject && localVideoEl.paused) {
                localVideoEl.play().catch(() => {});
              }
            } else if (!isRemoteCamPaused && miniRemoteVideoEl && miniRemoteVideoEl.srcObject && miniRemoteVideoEl.paused) {
              miniRemoteVideoEl.play().catch(() => {});
            }
          }
          // Run multi-metric EMA adaptive network controller every 2 seconds (fast low-net recovery!)
          if (++autoNetTick % 2 === 0) {
            if (!isGroupCall && pc) {
              applyAdaptiveNetworkTelemetry(pc, false);
            } else if (isGroupCall && groupPeerPcs.size > 0) {
              const firstGroupPc = groupPeerPcs.values().next().value;
              if (firstGroupPc) applyAdaptiveNetworkTelemetry(firstGroupPc, true);
            }
          }
        }, 1000);
      }

      let aecDspCtx = null;
      let aecTxGain = null;
      let aecProcessedStream = null;
      let aecRemoteMeterCtx = null;
      let aecDuckTimer = 0;

      function teardownAntiEchoDsp() {
        if (aecDuckTimer) { clearInterval(aecDuckTimer); aecDuckTimer = 0; }
        if (aecProcessedStream) {
          try { aecProcessedStream.getTracks().forEach((t) => t.stop()); } catch {}
          aecProcessedStream = null;
        }
        if (aecDspCtx) { try { aecDspCtx.close(); } catch {} aecDspCtx = null; }
        if (aecRemoteMeterCtx) { try { aecRemoteMeterCtx.close(); } catch {} aecRemoteMeterCtx = null; }
        aecTxGain = null;
        if (avatarRing) {
          avatarRing.style.setProperty("--nb-voice-level", "0");
          avatarRing.classList.remove("is-speaking");
        }
        if (miniPill) {
          miniPill.style.setProperty("--nb-voice-level", "0");
          miniPill.classList.remove("is-speaking");
        }
      }

      function buildAntiEchoOutgoingStream(rawMicStream) {
        teardownAntiEchoDsp();
        // Mobile video calls: use native hardware AEC/NS/AGC directly on low/mid devices to eliminate AudioContext CPU/thread contention!
        const devProf = getEffectiveDeviceProfile();
        if (callMode === "video" && (devProf.tier === "low" || (devProf.isMobile && devProf.tier === "mid"))) {
          return rawMicStream;
        }
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC || !rawMicStream || rawMicStream.getAudioTracks().length === 0) return rawMicStream;
          aecDspCtx = new AC();
          if (aecDspCtx.state === "suspended") aecDspCtx.resume().catch(() => {});
          const src = aecDspCtx.createMediaStreamSource(rawMicStream);
          // 95Hz high-pass removes rumble & mic handling noise while preserving natural warm voice
          const hpf = aecDspCtx.createBiquadFilter();
          hpf.type = "highpass";
          hpf.frequency.value = 95;
          hpf.Q.value = 0.7;
          // Gentle vocal clarity presence boost (+2.2 dB @ 2.8 kHz) makes speech crisp on phone speakers & low net
          const presence = aecDspCtx.createBiquadFilter();
          presence.type = "peaking";
          presence.frequency.value = 2800;
          presence.Q.value = 1.1;
          presence.gain.value = 2.2;
          // Gentle speech compressor keeps voice evenly intelligible even on weak networks
          const comp = aecDspCtx.createDynamicsCompressor();
          comp.threshold.value = -24;
          comp.knee.value = 18;
          comp.ratio.value = 3.2;
          comp.attack.value = 0.005;
          comp.release.value = 0.14;
          // Smart anti-echo ducking gain (never routes to speakers — 100% zero sidetone!)
          aecTxGain = aecDspCtx.createGain();
          aecTxGain.gain.value = isMuted ? 0 : 1.0;
          const dest = aecDspCtx.createMediaStreamDestination();
          src.connect(hpf);
          hpf.connect(presence);
          presence.connect(comp);
          comp.connect(aecTxGain);
          aecTxGain.connect(dest);
          aecProcessedStream = dest.stream;
          return aecProcessedStream;
        } catch {
          return rawMicStream;
        }
      }

      function startRemoteAntiEchoDuckMonitor(stream) {
        if (aecDuckTimer) { clearInterval(aecDuckTimer); aecDuckTimer = 0; }
        if (aecRemoteMeterCtx) { try { aecRemoteMeterCtx.close(); } catch {} aecRemoteMeterCtx = null; }
        // On low-end phones in active video mode without DSP ducking, skip extra AudioContext analyser completely to save CPU/RAM
        if (callMode === "video" && !aecTxGain && isLowRamDeviceCached) return;
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          aecRemoteMeterCtx = new AC();
          if (aecRemoteMeterCtx.state === "suspended") aecRemoteMeterCtx.resume().catch(() => {});
          let remoteAnalyser = null;
          if (stream && stream.getAudioTracks().length > 0) {
            remoteAnalyser = aecRemoteMeterCtx.createAnalyser();
            remoteAnalyser.fftSize = isLowRamDeviceCached ? 128 : 256;
            // Passive analysis only — NOT connected to destination so native Chrome hardware AEC stays 100% intact!
            aecRemoteMeterCtx.createMediaStreamSource(stream).connect(remoteAnalyser);
          }
          const rBuf = remoteAnalyser ? new Uint8Array(remoteAnalyser.frequencyBinCount) : null;
          const calcRms = (an, buf) => {
            if (!an || !buf) return 0;
            an.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            return Math.sqrt(sum / buf.length);
          };
          let smoothWave = 0;
          let lastWaveStr = "";
          let lastSpeaking = false;
          let lastDuckGain = -1;
          const pollMs = callMode === "video"
            ? (isLowRamDeviceCached ? 200 : 120)
            : (isLowRamDeviceCached ? 80 : 55);
          aecDuckTimer = setInterval(() => {
            if (document.hidden && !aecTxGain) return;
            // Skip RMS work during full-screen live video when no DSP ducking is active and mini pill is hidden
            const miniHidden = !miniPill || miniPill.classList.contains("hidden");
            const fullVidVisible = overlay && !overlay.classList.contains("hidden") && overlay.classList.contains("has-remote-video");
            if (!aecTxGain && miniHidden && fullVidVisible) return;
            const remoteRms = calcRms(remoteAnalyser, rBuf);
            if (!document.hidden) {
              const waveSourceRms = remoteRms;
              const rawLvl = waveSourceRms < 0.016 ? 0 : Math.min(1, (waveSourceRms - 0.012) * 6.0);
              smoothWave = rawLvl > smoothWave
                ? smoothWave * 0.45 + rawLvl * 0.55
                : smoothWave * 0.78 + rawLvl * 0.22;
              if (smoothWave < 0.012) smoothWave = 0;
              const isPeerSpeaking = smoothWave > 0.06;
              const waveStr = smoothWave === 0 ? "0" : smoothWave.toFixed(2);
              if (waveStr !== lastWaveStr || isPeerSpeaking !== lastSpeaking) {
                lastWaveStr = waveStr;
                lastSpeaking = isPeerSpeaking;
                if (avatarRing && overlay && !overlay.classList.contains("hidden") && !overlay.classList.contains("has-remote-video")) {
                  avatarRing.style.setProperty("--nb-voice-level", waveStr);
                  avatarRing.classList.toggle("is-speaking", isPeerSpeaking);
                }
                if (miniPill && !miniPill.classList.contains("hidden")) {
                  miniPill.style.setProperty("--nb-voice-level", waveStr);
                  miniPill.classList.toggle("is-speaking", isPeerSpeaking);
                }
              }
            }
            if (!aecTxGain || !aecDspCtx) return;
            const now = aecDspCtx.currentTime;
            if (isMuted) {
              if (lastDuckGain !== 0) {
                lastDuckGain = 0;
                aecTxGain.gain.setTargetAtTime(0, now, 0.015);
              }
              return;
            }
            // Gentle full-duplex ducking when remote loudspeaker is loud (keeps natural double-talk clear)
            const targetGain = remoteRms > 0.065 ? 0.42 : 1.0;
            if (targetGain !== lastDuckGain) {
              lastDuckGain = targetGain;
              aecTxGain.gain.setTargetAtTime(targetGain, now, targetGain < 1 ? 0.03 : 0.14);
            }
          }, pollMs);
        } catch {}
      }

      async function getLocalMicStream() {
        try {
          return await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: { ideal: true },
              noiseSuppression: { ideal: true },
              autoGainControl: { ideal: true },
              voiceIsolation: true,
              channelCount: { ideal: 1 },
              sampleRate: { ideal: 48000 },
              googEchoCancellation: true,
              googEchoCancellation2: true,
              googDAEchoCancellation: true,
              googAutoGainControl: true,
              googNoiseSuppression: true,
              googNoiseSuppression2: true,
              googHighpassFilter: true,
              googTypingNoiseDetection: true
            }
          });
        } catch {
          return await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          });
        }
      }

      function getSmartVideoCaptureConstraints(preset = getVideoPreset()) {
        const devProf = getEffectiveDeviceProfile();
        const weakNet = isWeakNetworkNow();
        let capW = preset.width;
        let capH = preset.height;
        let capFps = preset.fps;
        if (preset.key === "auto") {
          capW = devProf.maxCaptureW;
          capH = devProf.maxCaptureH;
          capFps = devProf.maxCaptureFps;
          if (weakNet) {
            capW = Math.min(capW, 480);
            capH = Math.min(capH, 360);
            capFps = Math.min(capFps, 24);
          }
        } else if (devProf.tier === "low") {
          // Even if a low-end device picks a higher manual preset, keep capture FPS hardware-safe
          capFps = Math.min(capFps, 24);
        }
        return {
          width: { ideal: capW },
          height: { ideal: capH },
          frameRate: { ideal: capFps, max: capFps },
          resizeMode: "crop-and-scale"
        };
      }

      async function getLocalMediaStream(mode) {
        if (mode !== "video") return getLocalMicStream();
        const audioCfg = {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
          voiceIsolation: true,
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48000 },
          googEchoCancellation: true,
          googEchoCancellation2: true,
          googDAEchoCancellation: true,
          googAutoGainControl: true,
          googNoiseSuppression: true,
          googNoiseSuppression2: true,
          googHighpassFilter: true
        };
        const vCap = getSmartVideoCaptureConstraints();
        try {
          return await navigator.mediaDevices.getUserMedia({
            audio: audioCfg,
            video: {
              facingMode: { ideal: camFacingMode },
              ...vCap
            }
          });
        } catch {
          try {
            return await navigator.mediaDevices.getUserMedia({
              audio: audioCfg,
              video: { facingMode: { ideal: camFacingMode }, width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 24 } }
            });
          } catch {
            try {
              return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            } catch {
              showToast("Camera unavailable — joining with audio only.");
              return getLocalMicStream();
            }
          }
        }
      }

      function attachLocalVideoPreview(stream) {
        const vTracks = stream ? stream.getVideoTracks() : [];
        if (vTracks.length > 0) {
          // Reset cached track IDs so camera flips or quality switches refresh immediately
          lastPipStageTrackId = "";
          if (isVideoSwapped) lastMainStageTrackId = "";
          checkTrackTorchSupport(vTracks[0]);
          warmCameraDeviceCache(false);
          syncVideoStageStreams();
          syncCallFlashUi();
        } else {
          if (!isVideoSwapped && localVideoEl) localVideoEl.srcObject = null;
          if (isVideoSwapped && remoteVideoEl) remoteVideoEl.srcObject = null;
          lastPipStageTrackId = "";
          hasHardwareTorch = false;
          isHardwareTorchOn = false;
          syncCallFlashUi();
        }
      }

      async function applyVideoSenderEncoding(sender, isGroup = false) {
        if (!sender || typeof sender.getParameters !== "function") return;
        const q = getVideoPreset();
        const devProf = getEffectiveDeviceProfile();
        const weakNet = isWeakNetworkNow();
        const grpPeers = isGroup ? Math.max(1, groupPeerPcs.size) : 1;
        let targetBps = isGroup ? q.grpBitrate : q.maxBitrate;
        let targetFps = q.fps;
        let targetScale = q.scaleDown;
        let targetDeg = q.deg || "maintain-framerate";

        if (q.key === "auto") {
          const initTierKey = weakNet ? "low" : (devProf.tier === "low" ? "smooth_sd" : (devProf.tier === "mid" ? "balanced" : "hd"));
          autoLastTier = initTierKey;
          const tObj = ADAPTIVE_VIDEO_TIERS[initTierKey] || ADAPTIVE_VIDEO_TIERS.smooth_sd;
          const grpFactor = isGroup ? Math.max(1, grpPeers * 0.65) : 1;
          targetBps = Math.round(tObj.bps / grpFactor);
          targetFps = Math.min(tObj.fps, devProf.maxCaptureFps);
          targetScale = computeSmartScaleDown(sender.track, Math.min(tObj.targetH, devProf.maxCaptureH));
          targetDeg = tObj.deg;
        } else if (isGroup && grpPeers >= 3) {
          targetBps = Math.min(targetBps, Math.round(targetBps * (2.2 / grpPeers)));
          targetFps = Math.min(targetFps, 20);
          targetScale = Math.max(targetScale, 1.5);
        }

        lastAppliedVideoEncKey = `${Math.round(targetBps / 25000)}|${targetFps}|${targetScale}|${targetDeg}`;
        await setVideoSenderParamsSafe(sender, {
          bps: Math.max(95000, targetBps),
          fps: Math.max(12, targetFps),
          scale: targetScale,
          deg: targetDeg
        });
      }

      async function applyVideoQualityPreset(nextKey) {
        if (!VIDEO_QUALITY_PRESETS[nextKey]) return;
        videoQualityKey = nextKey;
        lastAppliedVideoEncKey = "";
        lastScaleChangeTs = 0;
        try { localStorage.setItem(VIDEO_QUALITY_KEY, nextKey); } catch {}
        const q = getVideoPreset();
        syncQualityButtonUi();
        if (callMode !== "video" || !localStream) {
          showToast(`Camera quality: ${q.name}`);
          return;
        }
        const vCap = getSmartVideoCaptureConstraints(q);
        const vTrack = localStream.getVideoTracks()[0];
        let appliedLive = false;
        if (vTrack && typeof vTrack.applyConstraints === "function") {
          try {
            await vTrack.applyConstraints(vCap);
            appliedLive = true;
          } catch {}
        }
        if (!appliedLive) {
          try {
            const curDevId = (vTrack && vTrack.getSettings) ? (vTrack.getSettings().deviceId || "") : "";
            localStream.getVideoTracks().forEach((ot) => {
              localStream.removeTrack(ot);
              try { ot.stop(); } catch {}
            });
            await new Promise((r) => setTimeout(r, 45));
            const vConstraint = curDevId
              ? { deviceId: { exact: curDevId }, ...vCap }
              : { facingMode: { ideal: camFacingMode }, ...vCap };
            const fresh = await navigator.mediaDevices.getUserMedia({ video: vConstraint })
              .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: camFacingMode } } }));
            const newVt = fresh.getVideoTracks()[0];
            if (newVt) {
              newVt.enabled = !isCamPaused;
              try { if ("contentHint" in newVt) newVt.contentHint = "motion"; } catch {}
              localStream.addTrack(newVt);
              attachLocalVideoPreview(localStream);
              if (pc) {
                const vs = pc.getSenders().find((s) => (s.track && s.track.kind === "video") || (s.dtmf === null && !s.track));
                if (vs) await vs.replaceTrack(newVt).catch(() => {});
              }
              for (const gpc of groupPeerPcs.values()) {
                const gvs = gpc.getSenders().find((s) => s.track && s.track.kind === "video");
                if (gvs) await gvs.replaceTrack(newVt).catch(() => {});
              }
            }
          } catch {}
        }
        if (pc) {
          const vs = pc.getSenders().find((s) => s.track && s.track.kind === "video");
          if (vs) await applyVideoSenderEncoding(vs, false);
        }
        for (const gpc of groupPeerPcs.values()) {
          const gvs = gpc.getSenders().find((s) => s.track && s.track.kind === "video");
          if (gvs) await applyVideoSenderEncoding(gvs, true);
        }
        if (netText && callState === "active" && !isGroupCall) {
          netText.textContent = q.key === "auto" ? "Auto Smooth · Adapting" : `${q.name} Video · Live`;
        }
        showToast(q.key === "auto" ? "Auto Smart Smooth enabled (Network + Device)" : `Video quality: ${q.name} (${q.height}p)`);
      }

      function syncMiniVideoStreams() {
        if (!miniPill) return;
        const isVid = callMode === "video" && callState !== "idle";
        miniPill.classList.toggle("is-video-pip", isVid);
        const isMiniVisible = !miniPill.classList.contains("hidden");
        if (!isVid || !isMiniVisible) {
          miniPill.classList.remove("has-mini-remote-video");
          if (miniVidPausedPill) miniVidPausedPill.classList.add("hidden");
          if (miniRemoteVideoEl) { miniRemoteVideoEl.srcObject = null; miniRemoteVideoEl.classList.add("hidden"); }
          if (miniLocalVideoEl) { miniLocalVideoEl.srcObject = null; miniLocalVideoEl.classList.add("hidden"); }
          lastMiniLocalTrackId = "";
          return;
        }
        // Pick active remote video stream (1-on-1 or first active unpaused group tile)
        let rStream = null;
        if (!isGroupCall && !isRemoteCamPaused && remoteVideoStream) {
          rStream = remoteVideoStream;
        } else if (isGroupCall && groupVideoGridEl) {
          const tiles = groupVideoGridEl.querySelectorAll(".nb-call-grp-tile:not(.is-paused)");
          for (const tile of tiles) {
            const v = tile.querySelector("video");
            if (v && v.srcObject && v.srcObject.getVideoTracks().some((t) => t.readyState === "live" && t.enabled && !t.muted)) {
              rStream = v.srcObject;
              break;
            }
          }
        }
        const hasLiveRemote = Boolean(
          !(!isGroupCall && isRemoteCamPaused) &&
          rStream && rStream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled && !t.muted)
        );
        if (miniVidPausedPill) {
          miniVidPausedPill.classList.toggle("hidden", !(!isGroupCall && isRemoteCamPaused && callState === "active"));
        }
        if (miniRemoteVideoEl) {
          if (hasLiveRemote) {
            if (miniRemoteVideoEl.srcObject !== rStream) {
              miniRemoteVideoEl.srcObject = rStream;
            }
            miniRemoteVideoEl.classList.remove("hidden");
            miniPill.classList.add("has-mini-remote-video");
            miniRemoteVideoEl.play().catch(() => {});
          } else {
            miniRemoteVideoEl.classList.add("hidden");
            miniPill.classList.remove("has-mini-remote-video");
          }
        }
        if (miniLocalVideoEl) {
          const localVt = localStream ? localStream.getVideoTracks().find((t) => t.readyState === "live") : null;
          if (localVt && !isCamPaused) {
            if (lastMiniLocalTrackId !== localVt.id || !miniLocalVideoEl.srcObject) {
              lastMiniLocalTrackId = localVt.id;
              miniLocalVideoEl.srcObject = new MediaStream([localVt]);
            }
            miniLocalVideoEl.classList.toggle("is-back-cam", camFacingMode === "environment");
            miniLocalVideoEl.classList.remove("hidden");
            miniLocalVideoEl.play().catch(() => {});
          } else {
            miniLocalVideoEl.classList.add("hidden");
          }
        }
      }

      function attachRemoteVideo(stream) {
        if (!remoteVideoEl || !stream) return;
        const vTracks = stream.getVideoTracks();
        if (!vTracks || vTracks.length === 0) return;
        remoteVideoStream = stream;
        lastMainStageTrackId = "";
        if (isVideoSwapped) lastPipStageTrackId = "";
        if (remoteTrackMuteGraceTimer) { clearTimeout(remoteTrackMuteGraceTimer); remoteTrackMuteGraceTimer = 0; }
        syncCallUi();
        vTracks.forEach((vt) => {
          vt.onmute = () => {
            // Brief 200-800ms packet jitter on mobile fires onmute; hold last smooth frame instead of flashing to avatar!
            if (isRemoteCamPaused) { syncCallUi(); return; }
            if (remoteTrackMuteGraceTimer) clearTimeout(remoteTrackMuteGraceTimer);
            remoteTrackMuteGraceTimer = setTimeout(() => {
              remoteTrackMuteGraceTimer = 0;
              if (callState !== "idle" && vt.muted) syncCallUi();
            }, 1400);
          };
          vt.onunmute = () => {
            if (remoteTrackMuteGraceTimer) { clearTimeout(remoteTrackMuteGraceTimer); remoteTrackMuteGraceTimer = 0; }
            syncCallUi();
            if (remoteVideoEl && remoteVideoEl.srcObject && remoteVideoEl.paused) {
              remoteVideoEl.play().catch(() => {});
            }
          };
          vt.onended = () => {
            if (remoteTrackMuteGraceTimer) { clearTimeout(remoteTrackMuteGraceTimer); remoteTrackMuteGraceTimer = 0; }
            syncCallUi();
          };
        });
      }

      function updateGroupTilePausedUi(memberUid) {
        if (!groupVideoGridEl || !memberUid) return;
        const tile = groupVideoGridEl.querySelector(`[data-grp-vid="${memberUid}"]`);
        if (!tile) return;
        const paused = Boolean(groupPeerCamPaused.get(memberUid));
        tile.classList.toggle("is-paused", paused);
        syncMiniVideoStreams();
      }

      function renderGroupVideoTile(memberUid, memberName, stream) {
        if (!groupVideoGridEl || !stream) return;
        let tile = groupVideoGridEl.querySelector(`[data-grp-vid="${memberUid}"]`);
        if (!tile) {
          tile = document.createElement("div");
          tile.className = "nb-call-grp-tile";
          tile.setAttribute("data-grp-vid", memberUid);
          const vid = document.createElement("video");
          vid.autoplay = true;
          vid.playsInline = true;
          vid.muted = true; // Group member audio plays exclusively via groupPeerAudioEls (prevents double-audio echo!)

          const pausedBox = document.createElement("div");
          pausedBox.className = "nb-call-grp-paused";
          const pausedAv = document.createElement("div");
          pausedAv.className = "avatar nb-call-grp-paused-avatar";
          const grpMembers = activeGroupId ? getGroupMemberList(activeGroupId) : [];
          const memberObj = grpMembers.find((m) => m && m.uid === memberUid) || { uid: memberUid, displayName: memberName || "Member", photoURL: "" };
          setAvatar(pausedAv, memberObj);
          const pausedBadge = document.createElement("span");
          pausedBadge.className = "nb-call-grp-paused-badge";
          pausedBadge.textContent = "Paused";
          pausedBox.appendChild(pausedAv);
          pausedBox.appendChild(pausedBadge);

          const lbl = document.createElement("span");
          lbl.className = "nb-call-grp-tile-name";
          lbl.textContent = memberName || "Member";
          tile.appendChild(vid);
          tile.appendChild(pausedBox);
          tile.appendChild(lbl);
          groupVideoGridEl.appendChild(tile);
        }
        tile.classList.toggle("is-paused", Boolean(groupPeerCamPaused.get(memberUid)));
        const vidEl = tile.querySelector("video");
        if (vidEl) {
          vidEl.srcObject = stream;
          vidEl.play().catch(() => {});
        }
        syncMiniVideoStreams();
      }

      async function applyAudioOutputRoute(useLoudSpeaker) {
        if (!remoteAudioEl) return;
        try {
          if (navigator.audioSession && "type" in navigator.audioSession) {
            navigator.audioSession.type = "play-and-record";
          }
        } catch {}
        remoteAudioEl.muted = false;
        // Normal mode starts soft (private ear-level); Speaker mode switches to full 100% loudspeaker
        remoteAudioEl.volume = useLoudSpeaker ? 1.0 : 0.38;
        if (typeof remoteAudioEl.setSinkId === "function" && navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const outputs = devices.filter((d) => d.kind === "audiooutput");
            if (outputs.length > 0) {
              if (useLoudSpeaker) {
                const spk = outputs.find((d) => /speaker/i.test(d.label || "")) || outputs.find((d) => d.deviceId === "default") || outputs[0];
                if (spk) await remoteAudioEl.setSinkId(spk.deviceId).catch(() => {});
              } else {
                const ear = outputs.find((d) => /earpiece|communications|handset|receiver/i.test(d.label || "")) || outputs.find((d) => d.deviceId === "communications");
                if (ear) await remoteAudioEl.setSinkId(ear.deviceId).catch(() => {});
              }
            }
          } catch {}
        }
      }

      function attachRemoteAudio(stream) {
        remoteStream = stream;
        if (remoteAudioEl) {
          remoteAudioEl.playsInline = true;
          remoteAudioEl.srcObject = stream;
          applyAudioOutputRoute(isBoosted);
          remoteAudioEl.play().catch(() => {});
        }
        startRemoteAntiEchoDuckMonitor(stream);
      }

      // IMPORTANT: Never route playback through AudioContext.destination (it breaks Android Chrome hardware AEC & causes massive echo!).
      function setupSpeakerBoost(enable) {
        isBoosted = Boolean(enable);
        if (boostCtx) { try { boostCtx.close(); } catch {} boostCtx = null; boostGain = null; }
        applyAudioOutputRoute(isBoosted);
        syncCallUi();
        if (callState === "active") {
          showToast(isBoosted ? "Speaker ON" : "Normal Phone Audio");
        }
      }

      function triggerSeamlessIceRestart(conn) {
        if (!conn || conn !== pc || callState === "idle" || isGroupCall || !peerUid || !activeRoomId) return;
        if (conn.signalingState !== "stable") return;
        (async () => {
          try {
            const offer = await conn.createOffer({
              iceRestart: true,
              offerToReceiveAudio: true,
              offerToReceiveVideo: callMode === "video"
            });
            offer.sdp = mungeLowBandwidthOpusSdp(offer.sdp);
            await conn.setLocalDescription(offer);
            await sendCallSignal(peerUid, {
              type: "call_ice_restart_offer",
              callId: activeRoomId,
              sdp: offer.sdp
            });
          } catch (err) {
            console.warn("ICE restart offer error:", err);
          }
        })();
      }

      function createPeerConnection() {
        if (pc) { try { pc.close(); } catch {} pc = null; }
        if (callCtrlDc) { try { callCtrlDc.close(); } catch {} callCtrlDc = null; }
        if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = 0; }
        if (reconnectGraceTimer) { clearTimeout(reconnectGraceTimer); reconnectGraceTimer = 0; }
        prevStatsSample = null;
        prevEncodeSample = null;
        prevDecodeSample = null;
        remotePeerRxCap = null;
        runtimeDevicePressure = 0;
        cleanDeviceStreak = 0;
        lastRxCapSentTs = 0;
        lastScaleChangeTs = 0;
        lastAppliedVideoEncKey = "";
        lastPlayoutDelayMap = new WeakMap();
        emaRttMs = 0;
        emaLossPct = 0;
        emaJitterMs = 0;
        cleanUpgradeStreak = 0;
        prevVideoFreezes = 0;
        prevFreezeDurSec = 0;
        const devProf = getEffectiveDeviceProfile();
        autoLastTier = isWeakNetworkNow() ? "low" : (devProf.tier === "low" ? "smooth_sd" : (devProf.tier === "mid" ? "balanced" : "hd"));
        const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS, iceCandidatePoolSize: 4, bundlePolicy: "max-bundle", rtcpMuxPolicy: "require" });
        // Unordered, unreliable P2P control channel for zero-latency receiver capability & freeze feedback
        if (callMode === "video") {
          if (roomRole === "host") {
            try {
              const dc = conn.createDataChannel("nb_video_ctrl", { ordered: false, maxRetransmits: 0 });
              attachCallControlDataChannel(dc, "");
            } catch {}
          }
          conn.ondatachannel = (ev) => {
            if (ev && ev.channel && ev.channel.label === "nb_video_ctrl") {
              attachCallControlDataChannel(ev.channel, "");
            }
          };
        }
        if (localStream) {
          const txStream = buildAntiEchoOutgoingStream(localStream);
          const initAudioBps = isWeakNetworkNow() ? 20000 : 36000;
          txStream.getAudioTracks().forEach((t) => {
            const sender = conn.addTrack(t, txStream);
            try {
              if (sender && typeof sender.getParameters === "function") {
                const p = sender.getParameters();
                if (!p.encodings || p.encodings.length === 0) p.encodings = [{}];
                p.encodings[0].maxBitrate = initAudioBps;
                try {
                  p.encodings[0].priority = "high";
                  p.encodings[0].networkPriority = "high";
                } catch {}
                sender.setParameters(p).catch(() => {});
              }
            } catch {}
          });
          if (callMode === "video") {
            localStream.getVideoTracks().forEach((vt) => {
              try { if ("contentHint" in vt) vt.contentHint = "motion"; } catch {}
              const vSender = conn.addTrack(vt, localStream);
              applyVideoSenderEncoding(vSender, false);
            });
            applySmartVideoCodecPreferences(conn);
          }
        }
        conn.onicecandidate = (ev) => {
          if (ev.candidate && peerUid && activeRoomId) {
            sendCallSignal(peerUid, {
              type: "call_ice",
              callId: activeRoomId,
              candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
            });
          }
        };
        conn.ontrack = (ev) => {
          try {
            if (ev.receiver) {
              const isVidTrack = ev.track && ev.track.kind === "video";
              const initDelay = isVidTrack
                ? (isWeakNetworkNow() ? 0.08 : 0.04)
                : (isWeakNetworkNow() ? 0.045 : 0.025);
              lastPlayoutDelayMap.set(ev.receiver, initDelay);
              if ("playoutDelayHint" in ev.receiver) ev.receiver.playoutDelayHint = initDelay;
              if ("jitterBufferTarget" in ev.receiver) ev.receiver.jitterBufferTarget = Math.round(initDelay * 1000);
            }
          } catch {}
          const stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
          if (ev.track && ev.track.kind === "video") {
            attachRemoteVideo(stream);
          } else {
            attachRemoteAudio(stream);
            if (stream.getVideoTracks && stream.getVideoTracks().length > 0) {
              attachRemoteVideo(stream);
            }
          }
        };
        conn.onconnectionstatechange = () => {
          if (conn !== pc) return;
          const st = conn.connectionState;
          if (st === "connected") {
            if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = 0; }
            if (reconnectGraceTimer) { clearTimeout(reconnectGraceTimer); reconnectGraceTimer = 0; }
            callState = "active";
            setNetSignalLevel(4);
            netDot.style.background = "#22c55e";
            netText.textContent = callMode === "video" ? "Auto Smooth · Live" : "Crystal HD · Live";
            startCallTimer();
            syncCallUi();
            if (callMode === "video") broadcastCamPausedState();
          } else if (st === "disconnected") {
            setNetSignalLevel(1);
            netDot.style.background = "#f59e0b";
            netText.textContent = "Weak Net · Reconnecting...";
            hudHidden = false;
            if (overlay) overlay.classList.remove("is-hud-hidden");
            if (!iceRestartTimer) {
              const restartDelayMs = roomRole === "host" ? 1400 : 3400;
              iceRestartTimer = setTimeout(() => {
                iceRestartTimer = 0;
                if (conn === pc && (conn.connectionState === "disconnected" || conn.connectionState === "failed")) {
                  triggerSeamlessIceRestart(conn);
                }
              }, restartDelayMs);
            }
          } else if (st === "failed") {
            setNetSignalLevel(1);
            netDot.style.background = "#ef4444";
            netText.textContent = "Reconnecting...";
            triggerSeamlessIceRestart(conn);
            if (!reconnectGraceTimer) {
              reconnectGraceTimer = setTimeout(() => {
                reconnectGraceTimer = 0;
                if (conn === pc && conn.connectionState === "failed" && (callState === "active" || callState === "connecting")) {
                  leaveVoiceRoom(false, "Voice Room ended (connection lost).");
                }
              }, 8500);
            }
          } else if (st === "closed") {
            if (callState === "active" || callState === "connecting") {
              leaveVoiceRoom(false, "Voice Room ended.");
            }
          }
        };
        return conn;
      }

      async function flushPendingIce() {
        if (!pc || !pc.remoteDescription) return;
        while (pendingIceQueue.length > 0) {
          const c = pendingIceQueue.shift();
          try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
        }
      }

      // ---- Mutual-Consent Local-Only HD Call Recording (True MP3 Audio + Universal FastStart MP4 Video · Zero DB / Zero Bandwidth) ----
      let recVideoTimer = 0;
      let recRafId = 0;
      let recCanvasStream = null;
      let activeRecCanvas = null;
      let recSnapPauseUntil = 0;
      let recAudioProcNode = null;
      let recAudioSilentGain = null;
      let recMp3Active = false;
      let recMp3Encoder = null;
      let recMp3Chunks = [];
      let recMp4Active = false;
      let recMp4Muxer = null;
      let recMp4Target = null;
      let recMp4VideoEncoder = null;
      let recMp4AudioEncoder = null;
      let recMp4StopInFlight = false;
      let recMp4StartTsSnapshot = 0;
      let recLameLoadPromise = null;
      let recMp4MuxerModPromise = null;

      function ensureLameJsLoaded() {
        if (typeof window.lamejs !== "undefined" && typeof window.lamejs.Mp3Encoder === "function") {
          return Promise.resolve(window.lamejs);
        }
        if (recLameLoadPromise) return recLameLoadPromise;
        recLameLoadPromise = new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "/js/vendor/lame.min.js";
          s.async = true;
          s.onload = () => {
            if (typeof window.lamejs !== "undefined" && typeof window.lamejs.Mp3Encoder === "function") {
              resolve(window.lamejs);
            } else {
              recLameLoadPromise = null;
              reject(new Error("lamejs failed to initialize"));
            }
          };
          s.onerror = () => {
            recLameLoadPromise = null;
            reject(new Error("Failed to load lame.min.js"));
          };
          document.head.appendChild(s);
        });
        return recLameLoadPromise;
      }

      function ensureMp4MuxerLoaded() {
        if (!recMp4MuxerModPromise) {
          recMp4MuxerModPromise = import("/js/vendor/mp4-muxer.mjs").catch((err) => {
            recMp4MuxerModPromise = null;
            throw err;
          });
        }
        return recMp4MuxerModPromise;
      }

      async function pickWebCodecsH264Config(width, height, bitrate, framerate) {
        if (typeof VideoEncoder !== "function" || typeof VideoEncoder.isConfigSupported !== "function") return null;
        const codecs = ["avc1.42001f", "avc1.4d002a", "avc1.640028", "avc1.42E01E"];
        for (const codec of codecs) {
          const candidates = [
            { codec, width, height, bitrate, framerate, avc: { format: "avc" }, hardwareAcceleration: "prefer-hardware", latencyMode: "realtime" },
            { codec, width, height, bitrate, framerate, avc: { format: "avc" }, hardwareAcceleration: "prefer-hardware" },
            { codec, width, height, bitrate, framerate, avc: { format: "avc" }, latencyMode: "realtime" },
            { codec, width, height, bitrate, framerate, avc: { format: "avc" } }
          ];
          for (const cfg of candidates) {
            try {
              const res = await VideoEncoder.isConfigSupported(cfg);
              if (res && res.supported) return cfg;
            } catch {}
          }
        }
        return null;
      }

      async function pickWebCodecsAacConfig(sampleRate, numberOfChannels) {
        if (typeof AudioEncoder !== "function" || typeof AudioEncoder.isConfigSupported !== "function") return null;
        const candidates = [
          { codec: "mp4a.40.2", sampleRate, numberOfChannels, bitrate: 192000 },
          { codec: "mp4a.40.2", sampleRate, numberOfChannels, bitrate: 128000 },
          { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels, bitrate: 128000 }
        ];
        for (const cfg of candidates) {
          try {
            const res = await AudioEncoder.isConfigSupported(cfg);
            if (res && res.supported) return cfg;
          } catch {}
        }
        return null;
      }

      function pickRecMime(isVideoRec = false) {
        const list = isVideoRec
          ? [
              "video/mp4;codecs=avc1.4D401F,mp4a.40.2",
              "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
              "video/mp4;codecs=avc1.640028,mp4a.40.2",
              "video/mp4",
              "video/webm;codecs=h264,opus",
              "video/webm;codecs=vp9,opus",
              "video/webm;codecs=vp8,opus",
              "video/webm"
            ]
          : ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
        for (const m of list) {
          try { if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m; } catch {}
        }
        return "";
      }

      function formatRecDurationTag(durationMs) {
        const totalSec = Math.max(1, Math.round(Math.max(0, Number(durationMs) || 0) / 1000));
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        const p2 = (n) => String(n).padStart(2, "0");
        if (h > 0) return `${h}h${p2(m)}m${p2(s)}s`;
        if (m > 0) return `${m}m${p2(s)}s`;
        return `${s}s`;
      }

      function formatRecStartTimeTag(startTs) {
        const d = new Date(Number(startTs) || Date.now());
        const p2 = (n) => String(n).padStart(2, "0");
        const yyyy = d.getFullYear();
        const mm = p2(d.getMonth() + 1);
        const dd = p2(d.getDate());
        let h24 = d.getHours();
        const ampm = h24 >= 12 ? "PM" : "AM";
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        const min = p2(d.getMinutes());
        return `${yyyy}-${mm}-${dd}_${p2(h12)}-${min}${ampm}`;
      }

      function buildCallRecordingFilename(ext, startTs, durationMs, peerNameOverride = "") {
        // Always use the peer's real Profile Name (not nickname)
        const rawName = peerNameOverride || (peerInfo && (peerInfo.displayName || peerInfo.username)) || "Call";
        const safePeer = String(rawName)
          .trim()
          .replace(/[\\/:*?"<>|]+/g, "")
          .replace(/\s+/g, "_")
          .slice(0, 32) || "Call";
        const timeTag = formatRecStartTimeTag(startTs);
        const durTag = formatRecDurationTag(durationMs);
        return `${safePeer}_${timeTag}_${durTag}.${ext}`;
      }

      function buildCallSnapshotFilename(tsMs = Date.now()) {
        const rawName = (peerInfo && (peerInfo.displayName || peerInfo.username)) || "Call";
        const safePeer = String(rawName)
          .trim()
          .replace(/[\\/:*?"<>|]+/g, "")
          .replace(/\s+/g, "_")
          .slice(0, 32) || "Call";
        const d = new Date(Number(tsMs) || Date.now());
        const p2 = (n) => String(n).padStart(2, "0");
        const yyyy = d.getFullYear();
        const mm = p2(d.getMonth() + 1);
        const dd = p2(d.getDate());
        const h24 = d.getHours();
        const ampm = h24 >= 12 ? "PM" : "AM";
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        const min = p2(d.getMinutes());
        const sec = p2(d.getSeconds());
        return `${safePeer}_${yyyy}-${mm}-${dd}_${p2(h12)}-${min}-${sec}${ampm}_SS.jpg`;
      }

      let callSaveFxPhaseTimer = 0;
      let callSaveFxHideTimer = 0;
      function triggerCallSaveIndicator() {
        const el = $("nb-call-save-fx");
        if (!el) return;
        clearTimeout(callSaveFxPhaseTimer);
        clearTimeout(callSaveFxHideTimer);
        el.classList.remove("is-done");
        el.classList.add("is-saving");
        callSaveFxPhaseTimer = setTimeout(() => {
          el.classList.remove("is-saving");
          el.classList.add("is-done");
        }, 420);
        callSaveFxHideTimer = setTimeout(() => {
          el.classList.remove("is-saving", "is-done");
        }, 1650);
      }

      function saveRecordedBlobToPhone(blob, mime, isVideoRec = false, startTs = Date.now(), durationMs = 0, peerNameOverride = "") {
        if (!blob || blob.size === 0) return;
        const ext = isVideoRec
          ? (mime && mime.includes("mp4") ? "mp4" : "webm")
          : (mime && (mime.includes("mpeg") || mime.includes("mp3")) ? "mp3" : (mime && mime.includes("mp4") ? "m4a" : "webm"));
        const filename = buildCallRecordingFilename(ext, startTs, durationMs, peerNameOverride);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try { document.body.removeChild(a); } catch {}
          try { URL.revokeObjectURL(url); } catch {}
        }, 2000);
        triggerCallSaveIndicator();
        const sizeLabel = blob.size >= 1024 * 1024
          ? `${(blob.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(blob.size / 1024))} KB`;
        showToast(`${isVideoRec ? "HD MP4 Video" : "MP3 Audio"} saved (${sizeLabel})`);
      }

      // =========================================================================
      // CRASH RECOVERY ENGINE: Active Call Log Checkpoint + IndexedDB Rec Vault
      // =========================================================================
      const ACTIVE_CALL_CP_KEY = "nb_active_call_checkpoint_v1";
      const REC_VAULT_DB = "niribili_rec_crash_vault_v1";
      let recVaultDbPromise = null;
      let recVaultActive = false;
      let recVaultKind = "";
      let recVaultFlushInt = 0;
      let recVaultPendingMp3 = [];
      let recVaultPendingMp4 = [];
      let recVaultSavedVidCfg = false;
      let recVaultSavedAudCfg = false;
      let recVaultMetaCache = null;

      function saveActiveCallCheckpoint() {
        try {
          if (callState === "idle" || !peerUid || !activeRoomId) return;
          const cp = {
            roomId: activeRoomId,
            peerUid,
            mode: callMode || "audio",
            wasGroup: Boolean(isGroupCall),
            wasCaller: roomRole !== "joiner",
            callStartTs: callStartTs || 0,
            lastAliveTs: Date.now(),
            wasConnected: callState === "active" && callStartTs > 0
          };
          localStorage.setItem(ACTIVE_CALL_CP_KEY, JSON.stringify(cp));
        } catch {}
      }

      function clearActiveCallCheckpoint(onlyRoomId = "") {
        try {
          if (onlyRoomId) {
            const raw = localStorage.getItem(ACTIVE_CALL_CP_KEY);
            if (!raw) return;
            const cp = JSON.parse(raw);
            if (cp && cp.roomId && cp.roomId !== onlyRoomId) return;
          }
          localStorage.removeItem(ACTIVE_CALL_CP_KEY);
        } catch {}
      }

      function openRecVaultDb() {
        if (recVaultDbPromise) return recVaultDbPromise;
        recVaultDbPromise = new Promise((resolve) => {
          try {
            if (typeof indexedDB === "undefined") { resolve(null); return; }
            const req = indexedDB.open(REC_VAULT_DB, 1);
            req.onupgradeneeded = () => {
              const idb = req.result;
              if (!idb.objectStoreNames.contains("meta")) {
                idb.createObjectStore("meta", { keyPath: "id" });
              }
              if (!idb.objectStoreNames.contains("chunks")) {
                idb.createObjectStore("chunks", { autoIncrement: true });
              }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        return recVaultDbPromise;
      }

      async function recVaultClear() {
        recVaultActive = false;
        recVaultKind = "";
        recVaultPendingMp3 = [];
        recVaultPendingMp4 = [];
        recVaultSavedVidCfg = false;
        recVaultSavedAudCfg = false;
        recVaultMetaCache = null;
        if (recVaultFlushInt) { clearInterval(recVaultFlushInt); recVaultFlushInt = 0; }
        try {
          const idb = await openRecVaultDb();
          if (!idb) return;
          await new Promise((resolve) => {
            const tx = idb.transaction(["meta", "chunks"], "readwrite");
            tx.objectStore("meta").clear();
            tx.objectStore("chunks").clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          });
        } catch {}
      }

      async function recVaultInit(metaObj) {
        await recVaultClear();
        recVaultActive = true;
        recVaultKind = metaObj.kind;
        recVaultMetaCache = {
          id: "active",
          ...metaObj,
          lastTs: metaObj.startTs || Date.now(),
          pausedAccumMs: 0,
          totalBytes: 0
        };
        try {
          const idb = await openRecVaultDb();
          if (!idb) return;
          await new Promise((resolve) => {
            const tx = idb.transaction(["meta"], "readwrite");
            tx.objectStore("meta").put(recVaultMetaCache);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          });
        } catch {}
        if (recVaultFlushInt) clearInterval(recVaultFlushInt);
        recVaultFlushInt = setInterval(() => {
          flushRecVaultPending();
        }, 2800);
      }

      async function flushRecVaultPending() {
        if (!recVaultActive || !recVaultMetaCache) return;
        // Hard safety cap (~150MB) so we never exhaust device quota during marathon recordings
        if (recTotalBytes > 150 * 1024 * 1024) {
          recVaultPendingMp3 = [];
          recVaultPendingMp4 = [];
          return;
        }
        const mp3Batch = recVaultPendingMp3;
        const mp4Batch = recVaultPendingMp4;
        if (mp3Batch.length === 0 && mp4Batch.length === 0) return;
        recVaultPendingMp3 = [];
        recVaultPendingMp4 = [];

        try {
          const idb = await openRecVaultDb();
          if (!idb) return;
          let addedBytes = 0;
          let mergedMp3 = null;
          if (mp3Batch.length > 0) {
            let totalLen = 0;
            for (const c of mp3Batch) totalLen += c.byteLength;
            mergedMp3 = new Uint8Array(totalLen);
            let off = 0;
            for (const c of mp3Batch) {
              mergedMp3.set(c, off);
              off += c.byteLength;
            }
            addedBytes += totalLen;
          }
          if (mp4Batch.length > 0) {
            for (const item of mp4Batch) addedBytes += (item.data ? item.data.byteLength : 0);
          }
          recVaultMetaCache.lastTs = (recPaused && recPausedAt > 0) ? recPausedAt : Date.now();
          recVaultMetaCache.pausedAccumMs = recPausedAccumMs || 0;
          recVaultMetaCache.totalBytes = (recVaultMetaCache.totalBytes || 0) + addedBytes;

          await new Promise((resolve) => {
            const tx = idb.transaction(["meta", "chunks"], "readwrite");
            const cs = tx.objectStore("chunks");
            if (mergedMp3 && mergedMp3.byteLength > 0) {
              cs.add({ stream: "mp3", data: mergedMp3 });
            }
            for (const item of mp4Batch) {
              cs.add(item);
            }
            tx.objectStore("meta").put(recVaultMetaCache);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
            tx.onabort = () => resolve();
          });
        } catch {}
      }

      async function recVaultReadDraft() {
        try {
          const idb = await openRecVaultDb();
          if (!idb) return null;
          return await new Promise((resolve) => {
            const tx = idb.transaction(["meta", "chunks"], "readonly");
            const metaReq = tx.objectStore("meta").get("active");
            const chunksReq = tx.objectStore("chunks").getAll();
            let meta = null;
            let chunks = [];
            metaReq.onsuccess = () => { meta = metaReq.result || null; };
            chunksReq.onsuccess = () => { chunks = chunksReq.result || []; };
            tx.oncomplete = () => {
              if (!meta || !chunks.length || !(meta.totalBytes > 0)) resolve(null);
              else resolve({ meta, chunks });
            };
            tx.onerror = () => resolve(null);
            tx.onabort = () => resolve(null);
          });
        } catch {
          return null;
        }
      }

      async function recoverCrashedCallLog() {
        try {
          const raw = localStorage.getItem(ACTIVE_CALL_CP_KEY);
          if (!raw) return;
          const cp = JSON.parse(raw);
          if (!cp || !cp.peerUid || !cp.roomId) {
            localStorage.removeItem(ACTIVE_CALL_CP_KEY);
            return;
          }
          if (callState !== "idle" && activeRoomId === cp.roomId) return;
          const durSec = (cp.wasConnected && cp.callStartTs > 0 && cp.lastAliveTs > cp.callStartTs)
            ? Math.max(1, Math.round((cp.lastAliveTs - cp.callStartTs) / 1000))
            : 0;
          await saveCallSummaryBubble(
            cp.peerUid,
            cp.roomId,
            cp.mode || "audio",
            Boolean(cp.wasGroup),
            durSec,
            false,
            cp.wasCaller !== false
          );
          clearActiveCallCheckpoint(cp.roomId);
        } catch {}
      }

      async function checkCrashedRecordingRecovery() {
        if (isRecActive) return;
        const draft = await recVaultReadDraft();
        if (!draft) return;
        const bar = $("nb-rec-recovery-bar");
        const metaEl = $("nb-rec-recovery-meta");
        const btnSave = $("btn-rec-recover-save");
        const btnDismiss = $("btn-rec-recover-dismiss");
        if (!bar || !btnSave || !btnDismiss) return;

        const { meta, chunks } = draft;
        const durMs = Math.max(1000, (meta.lastTs || Date.now()) - (meta.startTs || Date.now()) - (meta.pausedAccumMs || 0));
        const durLabel = formatRecDurationTag(durMs);
        const sizeLabel = fmtRecSize(meta.totalBytes || 0);
        const kindLabel = meta.kind === "mp4" ? "Video" : "Audio";
        if (metaEl) {
          metaEl.textContent = `${meta.peerName || "Call"} · ${kindLabel} · ${durLabel} · ${sizeLabel}`;
        }
        bar.classList.remove("hidden");

        btnSave.onclick = async () => {
          btnSave.disabled = true;
          btnSave.textContent = "Saving...";
          try {
            if (meta.kind === "mp3") {
              const parts = chunks.filter((c) => c && c.stream === "mp3" && c.data).map((c) => c.data);
              const blob = new Blob(parts, { type: "audio/mpeg" });
              saveRecordedBlobToPhone(blob, "audio/mpeg", false, meta.startTs, durMs, meta.peerName || "Call");
            } else if (meta.kind === "mp4") {
              const muxerMod = await ensureMp4MuxerLoaded();
              if (!muxerMod || !muxerMod.Muxer || !muxerMod.ArrayBufferTarget) {
                throw new Error("MP4 muxer unavailable");
              }
              const target = new muxerMod.ArrayBufferTarget();
              const muxer = new muxerMod.Muxer({
                target,
                video: { codec: "avc", width: meta.videoWidth || 540, height: meta.videoHeight || 960 },
                audio: { codec: "aac", numberOfChannels: meta.numberOfChannels || 2, sampleRate: meta.sampleRate || 48000 },
                fastStart: "in-memory",
                firstTimestampBehavior: "offset"
              });
              let sawVidKey = false;
              let firstVidMeta = null;
              let firstAudMeta = null;
              for (const item of chunks) {
                if (!item || !item.data) continue;
                if (item.stream === "v") {
                  if (item.decoderConfig && !firstVidMeta) firstVidMeta = { decoderConfig: item.decoderConfig };
                  if (!sawVidKey && item.type !== "key") continue;
                  sawVidKey = true;
                  const evc = new EncodedVideoChunk({
                    type: item.type === "key" ? "key" : "delta",
                    timestamp: Number(item.timestamp) || 0,
                    duration: Number(item.duration) || 40000,
                    data: item.data
                  });
                  muxer.addVideoChunk(evc, firstVidMeta || undefined);
                  firstVidMeta = null;
                } else if (item.stream === "a") {
                  if (item.decoderConfig && !firstAudMeta) firstAudMeta = { decoderConfig: item.decoderConfig };
                  const eac = new EncodedAudioChunk({
                    type: item.type === "key" ? "key" : "delta",
                    timestamp: Number(item.timestamp) || 0,
                    duration: Number(item.duration) || 21333,
                    data: item.data
                  });
                  muxer.addAudioChunk(eac, firstAudMeta || undefined);
                  firstAudMeta = null;
                }
              }
              muxer.finalize();
              const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });
              saveRecordedBlobToPhone(mp4Blob, "video/mp4", true, meta.startTs, durMs, meta.peerName || "Call");
            }
            await recVaultClear();
            bar.classList.add("hidden");
          } catch (err) {
            console.warn("Recovered recording save error:", err);
            showToast("Could not rebuild recovered recording.");
            btnSave.disabled = false;
            btnSave.textContent = "Save";
          }
        };

        btnDismiss.onclick = async () => {
          await recVaultClear();
          bar.classList.add("hidden");
        };
      }

      function drawCoverVideo(ctx, vidEl, x, y, w, h, mirror = false) {
        if (!vidEl || !vidEl.videoWidth || !vidEl.videoHeight) return false;
        const vw = vidEl.videoWidth;
        const vh = vidEl.videoHeight;
        const scale = Math.max(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = x + (w - dw) / 2;
        const dy = y + (h - dh) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        if (mirror) {
          ctx.translate(x + w, y);
          ctx.scale(-1, 1);
          ctx.drawImage(vidEl, (w - dw) / 2, (h - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(vidEl, dx, dy, dw, dh);
        }
        ctx.restore();
        return true;
      }

      function drawRemotePausedCanvasCard(ctx, w, h, peerLabel, avatarImg) {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#0b1930");
        grad.addColorStop(0.55, "#060d1c");
        grad.addColorStop(1, "#030712");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const cx = w / 2;
        const cy = h * 0.44;
        const r = Math.round(Math.min(w, h) * 0.14);

        // Soft ambient glow ring
        const glow = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.2);
        glow.addColorStop(0, "rgba(56, 189, 248, 0.28)");
        glow.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Avatar circle
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
          const s = Math.max((r * 2) / avatarImg.naturalWidth, (r * 2) / avatarImg.naturalHeight);
          const dw = avatarImg.naturalWidth * s;
          const dh = avatarImg.naturalHeight * s;
          ctx.drawImage(avatarImg, cx - dw / 2, cy - dh / 2, dw, dh);
        } else {
          ctx.fillStyle = "#1e3a5f";
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.fillStyle = "#f8fafc";
          ctx.font = `800 ${Math.round(r * 0.72)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(peerLabel || "F").slice(0, 2).toUpperCase(), cx, cy);
        }
        ctx.restore();

        ctx.strokeStyle = "rgba(251, 191, 36, 0.75)";
        ctx.lineWidth = Math.max(3, Math.round(r * 0.06));
        ctx.beginPath();
        ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
        ctx.stroke();

        // Name & Paused Pill
        ctx.fillStyle = "#ffffff";
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.052)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(String(peerLabel || "Friend"), cx, cy + r + Math.round(r * 0.34));

        const pillW = Math.round(Math.min(w, h) * 0.32);
        const pillH = Math.round(Math.min(w, h) * 0.068);
        const pillX = cx - pillW / 2;
        const pillY = cy + r + Math.round(r * 0.92);
        const pr = pillH / 2;
        ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
        ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pillX + pr, pillY);
        ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH, pr);
        ctx.arcTo(pillX + pillW, pillY + pillH, pillX, pillY + pillH, pr);
        ctx.arcTo(pillX, pillY + pillH, pillX, pillY, pr);
        ctx.arcTo(pillX, pillY, pillX + pillW, pillY, pr);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fef3c7";
        ctx.font = `800 ${Math.round(pillH * 0.46)}px system-ui, sans-serif`;
        ctx.textBaseline = "middle";
        ctx.fillText("CAMERA PAUSED", cx, pillY + pillH / 2);
      }

      let recPaused = false;
      let recPausedAt = 0;
      let recPausedAccumMs = 0;
      let recTotalBytes = 0;
      let recRamWarned = false;
      let recAudioOnlyPref = false;
      let recConsentTimer = 0;

      function fmtRecSize(bytes) {
        const b = Number(bytes || 0);
        if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
        return `${(b / (1024 * 1024)).toFixed(1)} MB`;
      }

      function syncRecPauseUi() {
        if (recBadge) recBadge.classList.toggle("is-paused", recPaused);
        if (btnRecPause) {
          const canPause = isRecActive && (
            recMp3Active ||
            recMp4Active ||
            (Boolean(recMediaRecorder) && typeof recMediaRecorder.pause === "function")
          );
          btnRecPause.classList.toggle("hidden", !canPause);
          btnRecPause.title = recPaused ? "Resume recording" : "Pause recording";
          btnRecPause.innerHTML = recPaused
            ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`
            : `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>`;
        }
      }

      function float32ToInt16(floatArr) {
        const len = floatArr.length;
        const out = new Int16Array(len);
        for (let i = 0; i < len; i++) {
          const s = Math.max(-1, Math.min(1, floatArr[i]));
          out[i] = s < 0 ? (s * 0x8000) | 0 : (s * 0x7fff) | 0;
        }
        return out;
      }

      function cleanupRecAudioNodes() {
        if (recAudioProcNode) {
          try { recAudioProcNode.onaudioprocess = null; } catch {}
          try { recAudioProcNode.disconnect(); } catch {}
          recAudioProcNode = null;
        }
        if (recAudioSilentGain) {
          try { recAudioSilentGain.disconnect(); } catch {}
          recAudioSilentGain = null;
        }
      }

      async function startLocalRecordingSession(asInitiator, audioOnlyOverride = false) {
        if (isRecActive) return;
        isRecActive = true;
        isRecWaiting = false;
        recPaused = false;
        recPausedAt = 0;
        recPausedAccumMs = 0;
        recTotalBytes = 0;
        recRamWarned = false;
        recStartTs = Date.now();
        recMp4StartTsSnapshot = recStartTs;
        const recordWithVideo = (callMode === "video") && !audioOnlyOverride;
        const recTagEl = $("nb-call-rec-tag");
        const recSizeEl = $("nb-call-rec-size");
        if (recTagEl) recTagEl.textContent = recordWithVideo ? "MP4 HD" : "MP3";
        if (recTimerEl) recTimerEl.textContent = "0:00";
        if (recSizeEl) { recSizeEl.textContent = ""; recSizeEl.classList.add("hidden"); }
        if (recTimerInt) clearInterval(recTimerInt);
        recTimerInt = setInterval(() => {
          if (!isRecActive) return;
          const activeMs = (recPaused && recPausedAt > 0 ? recPausedAt : Date.now()) - recStartTs - recPausedAccumMs;
          if (recTagEl) recTagEl.textContent = recPaused ? "PAUSED" : (recordWithVideo ? "MP4 HD" : "MP3");
          if (recTimerEl) recTimerEl.textContent = fmtSec(activeMs / 1000);
          if (recSizeEl) {
            if (recTotalBytes > 0) {
              recSizeEl.textContent = fmtRecSize(recTotalBytes);
              recSizeEl.classList.remove("hidden");
            } else {
              recSizeEl.classList.add("hidden");
            }
          }
        }, 1000);

        if (asInitiator) {
          try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) throw new Error("No AudioContext");
            recAudioCtx = new AC();
            if (recAudioCtx.state === "suspended") await recAudioCtx.resume().catch(() => {});
            if (!isRecActive) {
              try { recAudioCtx.close(); } catch {}
              recAudioCtx = null;
              return;
            }
            const dest = recAudioCtx.createMediaStreamDestination();
            // Warm studio recording chain: 80Hz sub-rumble filter + gentle mastering compressor
            const mixHpf = recAudioCtx.createBiquadFilter();
            mixHpf.type = "highpass";
            mixHpf.frequency.value = 80;
            const mixComp = recAudioCtx.createDynamicsCompressor();
            mixComp.threshold.value = -20;
            mixComp.knee.value = 18;
            mixComp.ratio.value = 3.2;
            mixComp.attack.value = 0.004;
            mixComp.release.value = 0.16;
            mixHpf.connect(mixComp);
            mixComp.connect(dest);

            const localRecSrcStream = aecProcessedStream || localStream;
            if (localRecSrcStream && localRecSrcStream.getAudioTracks().length > 0) {
              const localGain = recAudioCtx.createGain();
              localGain.gain.value = 0.98;
              recAudioCtx.createMediaStreamSource(localRecSrcStream).connect(localGain);
              localGain.connect(mixHpf);
            }
            if (remoteStream && remoteStream.getAudioTracks().length > 0) {
              const remoteGain = recAudioCtx.createGain();
              remoteGain.gain.value = 1.15;
              recAudioCtx.createMediaStreamSource(remoteStream).connect(remoteGain);
              remoteGain.connect(mixHpf);
            }
            if (isGroupCall) {
              for (const gSt of groupPeerStreams.values()) {
                if (gSt && gSt.getAudioTracks().length > 0) {
                  const gGain = recAudioCtx.createGain();
                  gGain.gain.value = 1.0;
                  recAudioCtx.createMediaStreamSource(gSt).connect(gGain);
                  gGain.connect(mixHpf);
                }
              }
            }

            const lowRam = isLowRamDeviceCached;
            const warnLimit = lowRam ? 95 * 1024 * 1024 : 220 * 1024 * 1024;
            const trackRecBytes = (delta) => {
              recTotalBytes += delta;
              if (!recRamWarned && recTotalBytes >= warnLimit) {
                recRamWarned = true;
                showToast("Recording size is getting large — stop soon to save safely on this device.");
              }
            };

            // =================================================================
            // PATH A: AUDIO CALL RECORDING -> REAL 192 KBPS STUDIO MP3 (.mp3)
            // =================================================================
            if (!recordWithVideo) {
              let startedMp3 = false;
              try {
                const lame = await ensureLameJsLoaded();
                if (!isRecActive) return;
                const sampleRate = Math.round(recAudioCtx.sampleRate || 48000);
                recMp3Encoder = new lame.Mp3Encoder(2, sampleRate, 192);
                recMp3Chunks = [];
                recMp3Active = true;
                recVaultInit({
                  kind: "mp3",
                  peerName: (peerInfo && (peerInfo.displayName || peerInfo.username)) || "Call",
                  startTs: recStartTs
                }).catch(() => {});

                const proc = recAudioCtx.createScriptProcessor(4096, 2, 2);
                const silentGain = recAudioCtx.createGain();
                silentGain.gain.value = 0;
                proc.onaudioprocess = (e) => {
                  if (!isRecActive || !recMp3Active || recPaused || !recMp3Encoder) return;
                  try {
                    const leftF32 = e.inputBuffer.getChannelData(0);
                    const rightF32 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : leftF32;
                    const left16 = float32ToInt16(leftF32);
                    const right16 = float32ToInt16(rightF32);
                    const mp3Buf = recMp3Encoder.encodeBuffer(left16, right16);
                    if (mp3Buf && mp3Buf.length > 0) {
                      const copy = new Uint8Array(mp3Buf);
                      recMp3Chunks.push(copy);
                      if (recVaultActive && recVaultKind === "mp3") recVaultPendingMp3.push(copy);
                      trackRecBytes(copy.byteLength);
                    }
                  } catch {}
                };
                mixComp.connect(proc);
                proc.connect(silentGain);
                silentGain.connect(recAudioCtx.destination);
                recAudioProcNode = proc;
                recAudioSilentGain = silentGain;
                startedMp3 = true;
              } catch (mp3Err) {
                console.warn("MP3 encoder init fallback:", mp3Err);
                recMp3Active = false;
                recMp3Encoder = null;
                recMp3Chunks = [];
                cleanupRecAudioNodes();
              }

              if (startedMp3) {
                syncCallUi();
                syncRecPauseUi();
                showToast("Studio MP3 recording started (192 kbps · local only).");
                return;
              }
            }

            // =================================================================
            // PATH B: VIDEO CALL RECORDING -> LOW-GPU CANVAS + UNIVERSAL FASTSTART MP4
            // =================================================================
            let streamToRecord = dest.stream;
            const isMobileRec = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
            let nativeRecBps = lowRam ? 1700000 : (isMobileRec ? 2500000 : 3400000);
            if (recordWithVideo) {
              const isMinStart = miniPill && !miniPill.classList.contains("hidden");
              const stageRemStart = (!isGroupCall && isVideoSwapped) ? localVideoEl : remoteVideoEl;
              const stageLocStart = (!isGroupCall && isVideoSwapped) ? remoteVideoEl : localVideoEl;
              const probeRem = (isMinStart && miniRemoteVideoEl && miniRemoteVideoEl.videoWidth) ? miniRemoteVideoEl : stageRemStart;
              const probeLoc = (isMinStart && miniLocalVideoEl && miniLocalVideoEl.videoWidth) ? miniLocalVideoEl : stageLocStart;
              const srcVid = (probeRem && probeRem.videoWidth > 0) ? probeRem : ((probeLoc && probeLoc.videoWidth > 0) ? probeLoc : null);
              const srcLong = srcVid ? Math.max(srcVid.videoWidth || 0, srcVid.videoHeight || 0) : 0;
              const capLongEdge = lowRam ? 800 : (isMobileRec ? 960 : 1280);
              const targetLongEdge = srcLong > 0 ? Math.max(640, Math.min(capLongEdge, srcLong)) : capLongEdge;
              const recFps = (lowRam || isMobileRec) ? 24 : 25;
              const recFrameGapMs = 1000 / recFps;

              let cw = lowRam ? 450 : (isMobileRec ? 540 : 720);
              let ch = lowRam ? 800 : (isMobileRec ? 960 : 1280);
              if (!isGroupCall && srcVid && srcVid.videoWidth > 0 && srcVid.videoHeight > 0) {
                const ar = srcVid.videoWidth / srcVid.videoHeight;
                if (ar >= 1) {
                  cw = targetLongEdge;
                  ch = Math.round(targetLongEdge / ar);
                } else {
                  ch = targetLongEdge;
                  cw = Math.round(targetLongEdge * ar);
                }
                cw = Math.max(480, cw - (cw % 2));
                ch = Math.max(480, ch - (ch % 2));
              }
              const pxCount = cw * ch;
              nativeRecBps = lowRam
                ? (pxCount >= 400000 ? 1850000 : 1450000)
                : (isMobileRec
                  ? (pxCount >= 500000 ? 2600000 : 2100000)
                  : (pxCount >= 800000 ? 3600000 : 2800000));

              const canvas = document.createElement("canvas");
              canvas.width = cw;
              canvas.height = ch;
              activeRecCanvas = canvas;
              const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true }) || canvas.getContext("2d");
              if (ctx) {
                ctx.imageSmoothingEnabled = true;
                try { ctx.imageSmoothingQuality = "medium"; } catch {}
              }
              const peerLabelForRec = (peerInfo && (peerInfo.displayName || peerInfo.username)) || "Friend";
              let recAvatarImg = null;
              if (peerInfo && peerInfo.photoURL) {
                try {
                  recAvatarImg = new Image();
                  recAvatarImg.crossOrigin = "anonymous";
                  recAvatarImg.src = peerInfo.photoURL;
                } catch {}
              }
              const drawFrame = () => {
                if (!ctx || recPaused) return;
                ctx.fillStyle = "#08121f";
                ctx.fillRect(0, 0, canvas.width, canvas.height);

                // Group video call recording: composite all live group tiles cleanly!
                const grpVids = (isGroupCall && groupVideoGridEl)
                  ? Array.from(groupVideoGridEl.querySelectorAll(".nb-call-grp-tile:not(.is-paused) video")).filter((v) => v.videoWidth > 0 && v.videoHeight > 0)
                  : [];
                if (grpVids.length > 0) {
                  const cols = grpVids.length === 1 ? 1 : 2;
                  const rows = Math.ceil(grpVids.length / cols);
                  const cellW = Math.floor(canvas.width / cols);
                  const cellH = Math.floor(canvas.height / rows);
                  grpVids.forEach((v, idx) => {
                    const col = idx % cols;
                    const row = Math.floor(idx / cols);
                    drawCoverVideo(ctx, v, col * cellW, row * cellH, cellW, cellH, false);
                  });
                  return;
                }

                const isMin = miniPill && !miniPill.classList.contains("hidden");
                const stageRem = (!isGroupCall && isVideoSwapped) ? localVideoEl : remoteVideoEl;
                const stageLoc = (!isGroupCall && isVideoSwapped) ? remoteVideoEl : localVideoEl;
                const activeRemote = (isMin && miniRemoteVideoEl && miniRemoteVideoEl.videoWidth) ? miniRemoteVideoEl : stageRem;
                const activeLocal = (isMin && miniLocalVideoEl && miniLocalVideoEl.videoWidth) ? miniLocalVideoEl : stageLoc;
                let drewRemote = false;
                if (isRemoteCamPaused) {
                  drawRemotePausedCanvasCard(ctx, canvas.width, canvas.height, peerLabelForRec, recAvatarImg);
                  drewRemote = true;
                } else {
                  drewRemote = drawCoverVideo(ctx, activeRemote, 0, 0, canvas.width, canvas.height, false);
                }
                if (!drewRemote && activeLocal && !isCamPaused) {
                  drawCoverVideo(ctx, activeLocal, 0, 0, canvas.width, canvas.height, camFacingMode === "user");
                } else if (drewRemote && activeLocal && !isCamPaused && activeLocal.videoWidth > 0) {
                  const pipFrac = Math.max(0.18, Math.min(0.36, (localPipWidth / 112) * 0.255));
                  const pw = Math.round(Math.min(canvas.width, canvas.height) * pipFrac);
                  const ph = Math.round(pw * LOCAL_PIP_ASPECT);
                  const padX = Math.round(canvas.width * 0.032);
                  const padY = Math.round(canvas.height * 0.032);
                  const rx = Math.max(0, Math.min(1, Number(localPipNormPos.rx) || 0));
                  const ry = Math.max(0, Math.min(1, Number(localPipNormPos.ry) || 0));
                  const px = Math.round(padX + rx * Math.max(0, canvas.width - pw - padX * 2));
                  const py = Math.round(padY + ry * Math.max(0, canvas.height - ph - padY * 2));
                  const r = Math.max(10, Math.round(pw * 0.13));

                  // Zero-GPU-blur crisp rounded PiP frame (avoids expensive per-frame shadowBlur pass)
                  ctx.save();
                  ctx.beginPath();
                  ctx.moveTo(px + r, py);
                  ctx.arcTo(px + pw, py, px + pw, py + ph, r);
                  ctx.arcTo(px + pw, py + ph, px, py + ph, r);
                  ctx.arcTo(px, py + ph, px, py, r);
                  ctx.arcTo(px, py, px + pw, py, r);
                  ctx.closePath();
                  ctx.clip();
                  drawCoverVideo(ctx, activeLocal, px, py, pw, ph, camFacingMode === "user");
                  ctx.restore();
                  ctx.strokeStyle = "rgba(255,255,255,0.48)";
                  ctx.lineWidth = Math.max(2, Math.round(pw * 0.015));
                  ctx.beginPath();
                  ctx.moveTo(px + r, py);
                  ctx.arcTo(px + pw, py, px + pw, py + ph, r);
                  ctx.arcTo(px + pw, py + ph, px, py + ph, r);
                  ctx.arcTo(px, py + ph, px, py, r);
                  ctx.arcTo(px, py, px + pw, py, r);
                  ctx.closePath();
                  ctx.stroke();
                }
              };

              // Try Universal FastStart MP4 via WebCodecs (H.264 + AAC) + mp4-muxer
              let startedUniversalMp4 = false;
              if (typeof VideoEncoder === "function" && typeof AudioEncoder === "function" && typeof VideoFrame === "function" && typeof AudioData === "function") {
                try {
                  const [muxerMod, h264Cfg, aacCfg] = await Promise.all([
                    ensureMp4MuxerLoaded(),
                    pickWebCodecsH264Config(cw, ch, nativeRecBps, recFps),
                    pickWebCodecsAacConfig(Math.round(recAudioCtx.sampleRate || 48000), 2)
                  ]);
                  if (!isRecActive) return;
                  if (muxerMod && muxerMod.Muxer && muxerMod.ArrayBufferTarget && h264Cfg && aacCfg) {
                    const target = new muxerMod.ArrayBufferTarget();
                    const muxer = new muxerMod.Muxer({
                      target,
                      video: { codec: "avc", width: cw, height: ch },
                      audio: { codec: "aac", numberOfChannels: aacCfg.numberOfChannels, sampleRate: aacCfg.sampleRate },
                      fastStart: "in-memory",
                      firstTimestampBehavior: "offset"
                    });

                    const vEnc = new VideoEncoder({
                      output: (chunk, meta) => {
                        try {
                          muxer.addVideoChunk(chunk, meta);
                          trackRecBytes(chunk.byteLength || 0);
                          if (recVaultActive && recVaultKind === "mp4" && chunk.byteLength > 0 && recTotalBytes <= 150 * 1024 * 1024) {
                            const buf = new Uint8Array(chunk.byteLength);
                            chunk.copyTo(buf);
                            let dCfg = null;
                            if (!recVaultSavedVidCfg && meta && meta.decoderConfig) {
                              recVaultSavedVidCfg = true;
                              dCfg = meta.decoderConfig;
                            }
                            recVaultPendingMp4.push({
                              stream: "v",
                              type: chunk.type,
                              timestamp: chunk.timestamp,
                              duration: chunk.duration || 0,
                              data: buf,
                              decoderConfig: dCfg
                            });
                          }
                        } catch {}
                      },
                      error: (e) => console.warn("VideoEncoder error:", e)
                    });
                    vEnc.configure(h264Cfg);

                    const aEnc = new AudioEncoder({
                      output: (chunk, meta) => {
                        try {
                          muxer.addAudioChunk(chunk, meta);
                          trackRecBytes(chunk.byteLength || 0);
                          if (recVaultActive && recVaultKind === "mp4" && chunk.byteLength > 0 && recTotalBytes <= 150 * 1024 * 1024) {
                            const buf = new Uint8Array(chunk.byteLength);
                            chunk.copyTo(buf);
                            let dCfg = null;
                            if (!recVaultSavedAudCfg && meta && meta.decoderConfig) {
                              recVaultSavedAudCfg = true;
                              dCfg = meta.decoderConfig;
                            }
                            recVaultPendingMp4.push({
                              stream: "a",
                              type: chunk.type,
                              timestamp: chunk.timestamp,
                              duration: chunk.duration || 0,
                              data: buf,
                              decoderConfig: dCfg
                            });
                          }
                        } catch {}
                      },
                      error: (e) => console.warn("AudioEncoder error:", e)
                    });
                    aEnc.configure(aacCfg);

                    recMp4Muxer = muxer;
                    recMp4Target = target;
                    recMp4VideoEncoder = vEnc;
                    recMp4AudioEncoder = aEnc;
                    recMp4Active = true;
                    recVaultInit({
                      kind: "mp4",
                      peerName: (peerInfo && (peerInfo.displayName || peerInfo.username)) || "Call",
                      startTs: recStartTs,
                      videoWidth: cw,
                      videoHeight: ch,
                      sampleRate: aacCfg.sampleRate || 48000,
                      numberOfChannels: aacCfg.numberOfChannels || 2
                    }).catch(() => {});

                    // Synchronized PCM -> AAC audio capture
                    let audioSamplesEncoded = 0;
                    const ctxSr = Math.round(recAudioCtx.sampleRate || 48000);
                    const proc = recAudioCtx.createScriptProcessor(2048, 2, 2);
                    const silentGain = recAudioCtx.createGain();
                    silentGain.gain.value = 0;
                    proc.onaudioprocess = (e) => {
                      if (!isRecActive || !recMp4Active || recPaused || !recMp4AudioEncoder || recMp4AudioEncoder.state !== "configured") return;
                      try {
                        const ch0 = e.inputBuffer.getChannelData(0);
                        const ch1 = e.inputBuffer.numberOfChannels > 1 ? e.inputBuffer.getChannelData(1) : ch0;
                        const numFrames = ch0.length;
                        const planar = new Float32Array(numFrames * 2);
                        planar.set(ch0, 0);
                        planar.set(ch1, numFrames);
                        const tsUs = Math.round((audioSamplesEncoded / ctxSr) * 1000000);
                        const ad = new AudioData({
                          format: "f32-planar",
                          sampleRate: ctxSr,
                          numberOfFrames: numFrames,
                          numberOfChannels: 2,
                          timestamp: tsUs,
                          data: planar
                        });
                        recMp4AudioEncoder.encode(ad);
                        ad.close();
                        audioSamplesEncoded += numFrames;
                      } catch {}
                    };
                    mixComp.connect(proc);
                    proc.connect(silentGain);
                    silentGain.connect(recAudioCtx.destination);
                    recAudioProcNode = proc;
                    recAudioSilentGain = silentGain;

                    // Monotonic constant-cadence H.264 frame capture (keyframe every 2 seconds)
                    let videoFrameIdx = 0;
                    const frameDurUs = Math.round(1000000 / recFps);
                    const keyEvery = recFps * 2;
                    let lastEncodePerf = 0;

                    const encodeOneCanvasFrame = () => {
                      if (!isRecActive || !recMp4Active || recPaused || !recMp4VideoEncoder || recMp4VideoEncoder.state !== "configured") return;
                      if (performance.now() < recSnapPauseUntil) return;
                      if (recMp4VideoEncoder.encodeQueueSize >= 3) return;
                      try {
                        drawFrame();
                        const tsUs = Math.round(videoFrameIdx * (1000000 / recFps));
                        const vf = new VideoFrame(canvas, { timestamp: tsUs, duration: frameDurUs });
                        recMp4VideoEncoder.encode(vf, { keyFrame: (videoFrameIdx % keyEvery) === 0 });
                        vf.close();
                        videoFrameIdx += 1;
                      } catch {}
                    };

                    const tickMp4Raf = (nowTs) => {
                      if (!isRecActive || !recMp4Active) { recRafId = 0; return; }
                      if (!recPaused && !document.hidden && (nowTs - lastEncodePerf) >= (recFrameGapMs - 2)) {
                        lastEncodePerf = nowTs;
                        encodeOneCanvasFrame();
                      }
                      recRafId = requestAnimationFrame(tickMp4Raf);
                    };
                    encodeOneCanvasFrame();
                    lastEncodePerf = performance.now();
                    recRafId = requestAnimationFrame(tickMp4Raf);
                    // Background heartbeat so frames keep encoding if screen dims or tab hides briefly
                    recVideoTimer = setInterval(() => {
                      if (!isRecActive || !recMp4Active || recPaused) return;
                      const nowP = performance.now();
                      if (nowP < recSnapPauseUntil) return;
                      if (document.hidden || (nowP - lastEncodePerf) >= (recFrameGapMs * 1.4)) {
                        lastEncodePerf = nowP;
                        encodeOneCanvasFrame();
                      }
                    }, Math.round(recFrameGapMs));

                    startedUniversalMp4 = true;
                  }
                } catch (mp4Err) {
                  console.warn("WebCodecs MP4 init fallback to MediaRecorder:", mp4Err);
                  recMp4Active = false;
                  try { if (recMp4VideoEncoder) recMp4VideoEncoder.close(); } catch {}
                  try { if (recMp4AudioEncoder) recMp4AudioEncoder.close(); } catch {}
                  recMp4VideoEncoder = null;
                  recMp4AudioEncoder = null;
                  recMp4Muxer = null;
                  recMp4Target = null;
                  cleanupRecAudioNodes();
                }
              }

              if (startedUniversalMp4) {
                syncCallUi();
                syncRecPauseUi();
                showToast("HD MP4 recording started (Universal H.264 + AAC · local only).");
                return;
              }

              // Fallback: MediaRecorder (single continuous file without 1s timeslice fragmentation)
              let lastDrawTs = 0;
              const tickRecRaf = (nowTs) => {
                if (!isRecActive) { recRafId = 0; return; }
                if (!recPaused && !document.hidden && nowTs >= recSnapPauseUntil && (nowTs - lastDrawTs) >= (recFrameGapMs - 2)) {
                  lastDrawTs = nowTs;
                  try { drawFrame(); } catch {}
                }
                recRafId = requestAnimationFrame(tickRecRaf);
              };
              drawFrame();
              recRafId = requestAnimationFrame(tickRecRaf);
              recCanvasStream = canvas.captureStream(recFps);
              const tracks = [...recCanvasStream.getVideoTracks(), ...dest.stream.getAudioTracks()];
              streamToRecord = new MediaStream(tracks);
            }

            // Fallback MediaRecorder path (only if lamejs or WebCodecs unavailable)
            recChunks = [];
            recMime = pickRecMime(recordWithVideo) || (recordWithVideo ? "video/mp4" : "audio/webm");
            const bitrateOnlyOpts = recordWithVideo
              ? { videoBitsPerSecond: nativeRecBps, audioBitsPerSecond: lowRam ? 128000 : 192000 }
              : { audioBitsPerSecond: lowRam ? 128000 : 192000 };
            const opts = recMime ? { ...bitrateOnlyOpts, mimeType: recMime } : { ...bitrateOnlyOpts };
            try {
              recMediaRecorder = new MediaRecorder(streamToRecord, opts);
            } catch {
              try {
                recMediaRecorder = new MediaRecorder(streamToRecord, bitrateOnlyOpts);
              } catch {
                recMediaRecorder = new MediaRecorder(streamToRecord);
              }
              recMime = recMediaRecorder.mimeType || (recordWithVideo ? "video/mp4" : "audio/webm");
            }
            const fallbackStartTs = recStartTs;
            recMediaRecorder.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) {
                recChunks.push(ev.data);
                trackRecBytes(ev.data.size);
              }
            };
            recMediaRecorder.onstop = () => {
              if (recRafId) { cancelAnimationFrame(recRafId); recRafId = 0; }
              if (recVideoTimer) { clearTimeout(recVideoTimer); clearInterval(recVideoTimer); recVideoTimer = 0; }
              if (recCanvasStream) {
                try { recCanvasStream.getTracks().forEach((t) => t.stop()); } catch {}
                recCanvasStream = null;
              }
              const durMs = Math.max(1000, Date.now() - fallbackStartTs);
              const blob = new Blob(recChunks, { type: recMime || (recordWithVideo ? "video/mp4" : "audio/webm") });
              recChunks = [];
              recTotalBytes = 0;
              if (recAudioCtx) { try { recAudioCtx.close(); } catch {} recAudioCtx = null; }
              saveRecordedBlobToPhone(blob, recMime, recordWithVideo, fallbackStartTs, durMs);
            };
            // Start WITHOUT timeslice so container writes a single valid continuous file (no 3s fragment bug)
            recMediaRecorder.start();
          } catch (err) {
            console.warn("Local call rec error:", err);
            showToast("Could not start local recording on this browser.");
            stopLocalRecordingSession(true);
            return;
          }
        }
        syncCallUi();
        syncRecPauseUi();
        showToast(asInitiator
          ? (recordWithVideo ? "HD Video recording started (local only)." : "Studio audio recording started (local only).")
          : "Call is being recorded (mutual consent).");
      }

      function stopLocalRecordingSession(notifyPeer = false) {
        if (!isRecActive && !isRecWaiting) return;
        const wasActive = isRecActive;
        const activeDurationMs = Math.max(
          1000,
          ((recPaused && recPausedAt > 0 ? recPausedAt : Date.now()) - (recStartTs || Date.now()) - recPausedAccumMs)
        );
        const startTsSnap = recStartTs || recMp4StartTsSnapshot || Date.now();

        isRecActive = false;
        isRecWaiting = false;
        recPaused = false;
        recPausedAt = 0;
        recPausedAccumMs = 0;
        if (recConsentTimer) { clearTimeout(recConsentTimer); recConsentTimer = 0; }
        if (recTimerInt) { clearInterval(recTimerInt); recTimerInt = 0; }
        if (recRafId) { cancelAnimationFrame(recRafId); recRafId = 0; }
        if (recVideoTimer) { clearTimeout(recVideoTimer); clearInterval(recVideoTimer); recVideoTimer = 0; }

        // Finalize True MP3 Audio Recording
        if (recMp3Active) {
          recMp3Active = false;
          cleanupRecAudioNodes();
          try {
            if (recMp3Encoder) {
              const tail = recMp3Encoder.flush();
              if (tail && tail.length > 0) recMp3Chunks.push(new Uint8Array(tail));
            }
            const mp3Blob = new Blob(recMp3Chunks, { type: "audio/mpeg" });
            recMp3Chunks = [];
            recMp3Encoder = null;
            recTotalBytes = 0;
            if (recAudioCtx) { try { recAudioCtx.close(); } catch {} recAudioCtx = null; }
            saveRecordedBlobToPhone(mp3Blob, "audio/mpeg", false, startTsSnap, activeDurationMs);
            recVaultClear().catch(() => {});
          } catch (e) {
            console.warn("MP3 finalize error:", e);
            recMp3Chunks = [];
            recMp3Encoder = null;
            if (recAudioCtx) { try { recAudioCtx.close(); } catch {} recAudioCtx = null; }
            recVaultClear().catch(() => {});
          }
        }
        // Finalize Universal FastStart MP4 Video Recording
        else if (recMp4Active && !recMp4StopInFlight) {
          recMp4Active = false;
          recMp4StopInFlight = true;
          cleanupRecAudioNodes();
          const vEnc = recMp4VideoEncoder;
          const aEnc = recMp4AudioEncoder;
          const muxer = recMp4Muxer;
          const target = recMp4Target;
          const ctxToClose = recAudioCtx;
          recMp4VideoEncoder = null;
          recMp4AudioEncoder = null;
          recMp4Muxer = null;
          recMp4Target = null;
          recAudioCtx = null;
          recTotalBytes = 0;

          (async () => {
            try {
              const flushes = [];
              if (vEnc && vEnc.state === "configured") flushes.push(vEnc.flush().catch(() => {}));
              if (aEnc && aEnc.state === "configured") flushes.push(aEnc.flush().catch(() => {}));
              await Promise.all(flushes);
              try { if (vEnc && vEnc.state !== "closed") vEnc.close(); } catch {}
              try { if (aEnc && aEnc.state !== "closed") aEnc.close(); } catch {}
              if (muxer && target) {
                muxer.finalize();
                const mp4Blob = new Blob([target.buffer], { type: "video/mp4" });
                saveRecordedBlobToPhone(mp4Blob, "video/mp4", true, startTsSnap, activeDurationMs);
              }
            } catch (e) {
              console.warn("MP4 finalize error:", e);
              showToast("Could not finalize MP4 video recording.");
            } finally {
              if (ctxToClose) { try { ctxToClose.close(); } catch {} }
              recMp4StopInFlight = false;
              recVaultClear().catch(() => {});
            }
          })();
        }
        // Fallback MediaRecorder Stop
        else if (recMediaRecorder && recMediaRecorder.state !== "inactive") {
          try { recMediaRecorder.stop(); } catch {}
        } else {
          cleanupRecAudioNodes();
          if (recCanvasStream) {
            try { recCanvasStream.getTracks().forEach((t) => t.stop()); } catch {}
            recCanvasStream = null;
          }
          if (recAudioCtx) {
            try { recAudioCtx.close(); } catch {}
            recAudioCtx = null;
          }
          recTotalBytes = 0;
        }

        activeRecCanvas = null;
        recSnapPauseUntil = 0;
        recMediaRecorder = null;
        if (notifyPeer && wasActive && !isGroupCall && peerUid && activeRoomId) {
          sendCallSignal(peerUid, { type: "call_rec_stop", callId: activeRoomId });
        }
        syncRecPauseUi();
        syncCallUi();
      }

      // ---- Group Voice Mesh Helpers (Zero Firebase Rule Changes) ----
      function teardownGroupMesh() {
        if (groupWaveTimer) { clearInterval(groupWaveTimer); groupWaveTimer = 0; }
        if (groupWaveCtx) { try { groupWaveCtx.close(); } catch {} groupWaveCtx = null; }
        groupWaveAnalysers.clear();
        for (const gdc of groupPeerDcs.values()) { try { gdc.close(); } catch {} }
        groupPeerDcs.clear();
        for (const gpc of groupPeerPcs.values()) { try { gpc.close(); } catch {} }
        groupPeerPcs.clear();
        groupPeerStreams.clear();
        groupPeerIceQueues.clear();
        groupPeerNames.clear();
        groupPeerCamPaused.clear();
        for (const ael of groupPeerAudioEls.values()) {
          try { ael.pause(); ael.srcObject = null; ael.remove(); } catch {}
        }
        groupPeerAudioEls.clear();
        if (groupVideoGridEl) {
          groupVideoGridEl.innerHTML = "";
          groupVideoGridEl.classList.add("hidden");
        }
      }

      function getGroupMemberList(groupId) {
        const grp = state.contacts.find((c) => c && c.uid === groupId);
        if (!grp || !Array.isArray(grp.groupMembers)) return [];
        return grp.groupMembers.filter((m) => m && m.uid && m.uid !== state.user?.uid && !String(m.uid).startsWith("demo_"));
      }

      function updateGroupStatusText() {
        if (!isGroupCall || callState === "idle") return;
        const count = 1 + groupPeerPcs.size;
        const elapsed = fmtCallClock((Date.now() - callStartTs) / 1000);
        if (netText) {
          netText.textContent = count > 1 ? `Group Live · ${count} in room` : "Group Voice Room · Open";
        }
        if (statusEl) {
          statusEl.textContent = count > 1 ? `${count} in room · ${elapsed}` : elapsed;
        }
        if (miniLabel) miniLabel.textContent = elapsed;
        if (hdrCallLabel && state.activeChatUid === peerUid) hdrCallLabel.textContent = elapsed;
      }

      function startGroupWaveMonitor() {
        if (groupWaveTimer) { clearInterval(groupWaveTimer); groupWaveTimer = 0; }
        if (groupWaveCtx) { try { groupWaveCtx.close(); } catch {} groupWaveCtx = null; }
        groupWaveAnalysers.clear();
        if (groupPeerStreams.size === 0) return;
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          groupWaveCtx = new AC();
          if (groupWaveCtx.state === "suspended") groupWaveCtx.resume().catch(() => {});
          for (const [uid, st] of groupPeerStreams.entries()) {
            if (st && st.getAudioTracks().length > 0) {
              const an = groupWaveCtx.createAnalyser();
              an.fftSize = isLowRamDeviceCached ? 128 : 256;
              groupWaveCtx.createMediaStreamSource(st).connect(an);
              groupWaveAnalysers.set(uid, { an, buf: new Uint8Array(an.frequencyBinCount) });
            }
          }
          if (groupWaveAnalysers.size === 0) return;
          let smoothWave = 0;
          let lastWaveStr = "";
          let lastSpeaking = false;
          const pollMs = callMode === "video"
            ? (isLowRamDeviceCached ? 150 : 100)
            : (isLowRamDeviceCached ? 95 : 65);
          groupWaveTimer = setInterval(() => {
            if (document.hidden) return;
            let maxRms = 0;
            for (const entry of groupWaveAnalysers.values()) {
              entry.an.getByteTimeDomainData(entry.buf);
              let sum = 0;
              for (let i = 0; i < entry.buf.length; i++) {
                const v = (entry.buf[i] - 128) / 128;
                sum += v * v;
              }
              const rms = Math.sqrt(sum / entry.buf.length);
              if (rms > maxRms) maxRms = rms;
            }
            const rawLvl = maxRms < 0.016 ? 0 : Math.min(1, (maxRms - 0.012) * 6.0);
            smoothWave = rawLvl > smoothWave
              ? smoothWave * 0.45 + rawLvl * 0.55
              : smoothWave * 0.78 + rawLvl * 0.22;
            if (smoothWave < 0.012) smoothWave = 0;
            const speaking = smoothWave > 0.06;
            const waveStr = smoothWave === 0 ? "0" : smoothWave.toFixed(2);
            if (waveStr !== lastWaveStr || speaking !== lastSpeaking) {
              lastWaveStr = waveStr;
              lastSpeaking = speaking;
              if (avatarRing && overlay && !overlay.classList.contains("hidden") && callMode !== "video") {
                avatarRing.style.setProperty("--nb-voice-level", waveStr);
                avatarRing.classList.toggle("is-speaking", speaking);
              }
              if (miniPill && !miniPill.classList.contains("hidden")) {
                miniPill.style.setProperty("--nb-voice-level", waveStr);
                miniPill.classList.toggle("is-speaking", speaking);
              }
            }
          }, pollMs);
        } catch {}
      }

      async function ensureGroupPeerConnection(memberUid, memberName, shouldOffer) {
        if (!isGroupCall || !activeGroupId || !memberUid || memberUid === state.user?.uid) return null;
        if (memberName) groupPeerNames.set(memberUid, memberName);
        if (groupPeerPcs.has(memberUid)) return groupPeerPcs.get(memberUid);

        const gpc = new RTCPeerConnection({ iceServers: ICE_SERVERS, iceCandidatePoolSize: 4, bundlePolicy: "max-bundle", rtcpMuxPolicy: "require" });
        groupPeerPcs.set(memberUid, gpc);
        if (!groupPeerIceQueues.has(memberUid)) groupPeerIceQueues.set(memberUid, []);
        if (callMode === "video") {
          if (shouldOffer) {
            try {
              const gdc = gpc.createDataChannel("nb_video_ctrl", { ordered: false, maxRetransmits: 0 });
              attachCallControlDataChannel(gdc, memberUid);
            } catch {}
          }
          gpc.ondatachannel = (ev) => {
            if (ev && ev.channel && ev.channel.label === "nb_video_ctrl") {
              attachCallControlDataChannel(ev.channel, memberUid);
            }
          };
        }

        const txStream = aecProcessedStream || localStream;
        if (txStream) {
          const grpAudioBps = isWeakNetworkNow() ? 18000 : 30000;
          txStream.getAudioTracks().forEach((t) => {
            const gs = gpc.addTrack(t, txStream);
            try {
              if (gs && typeof gs.getParameters === "function") {
                const gp = gs.getParameters();
                if (!gp.encodings || gp.encodings.length === 0) gp.encodings = [{}];
                gp.encodings[0].maxBitrate = grpAudioBps;
                try { gp.encodings[0].priority = "high"; gp.encodings[0].networkPriority = "high"; } catch {}
                gs.setParameters(gp).catch(() => {});
              }
            } catch {}
          });
        }
        if (callMode === "video" && localStream) {
          localStream.getVideoTracks().forEach((vt) => {
            try { if ("contentHint" in vt) vt.contentHint = "motion"; } catch {}
            const gvs = gpc.addTrack(vt, localStream);
            applyVideoSenderEncoding(gvs, true);
          });
          applySmartVideoCodecPreferences(gpc);
        }

        gpc.onicecandidate = (ev) => {
          if (ev.candidate && isGroupCall && activeGroupId) {
            sendCallSignal(memberUid, {
              type: "grp_call_ice",
              groupId: activeGroupId,
              candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
            });
          }
        };

        gpc.ontrack = (ev) => {
          try {
            if (ev.receiver) {
              const isVidTrack = ev.track && ev.track.kind === "video";
              const initDelay = isVidTrack
                ? (isWeakNetworkNow() ? 0.085 : 0.045)
                : (isWeakNetworkNow() ? 0.05 : 0.028);
              lastPlayoutDelayMap.set(ev.receiver, initDelay);
              if ("playoutDelayHint" in ev.receiver) ev.receiver.playoutDelayHint = initDelay;
              if ("jitterBufferTarget" in ev.receiver) ev.receiver.jitterBufferTarget = Math.round(initDelay * 1000);
            }
          } catch {}
          const stream = (ev.streams && ev.streams[0]) ? ev.streams[0] : new MediaStream([ev.track]);
          if (ev.track && ev.track.kind === "video") {
            renderGroupVideoTile(memberUid, groupPeerNames.get(memberUid) || "Member", stream);
            return;
          }
          groupPeerStreams.set(memberUid, stream);
          if (stream.getVideoTracks && stream.getVideoTracks().length > 0) {
            renderGroupVideoTile(memberUid, groupPeerNames.get(memberUid) || "Member", stream);
          }
          let ael = groupPeerAudioEls.get(memberUid);
          if (!ael) {
            ael = document.createElement("audio");
            ael.autoplay = true;
            ael.playsInline = true;
            ael.style.display = "none";
            document.body.appendChild(ael);
            groupPeerAudioEls.set(memberUid, ael);
          }
          ael.srcObject = stream;
          ael.volume = isBoosted ? 1.0 : 0.38;
          ael.play().catch(() => {});
          startGroupWaveMonitor();
          updateGroupStatusText();
        };

        gpc.onconnectionstatechange = () => {
          if (gpc.connectionState === "connected" && callMode === "video") {
            sendCallSignal(memberUid, { type: "grp_call_cam_state", groupId: activeGroupId, paused: isCamPaused });
          }
          if (gpc.connectionState === "failed" || gpc.connectionState === "closed") {
            removeGroupPeer(memberUid);
          } else {
            updateGroupStatusText();
          }
        };

        updateGroupStatusText();
        if (shouldOffer) {
          try {
            const offer = await gpc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: callMode === "video" });
            offer.sdp = mungeLowBandwidthOpusSdp(offer.sdp);
            await gpc.setLocalDescription(offer);
            const ld = gpc.localDescription;
            await sendCallSignal(memberUid, {
              type: "grp_call_offer",
              groupId: activeGroupId,
              sdp: ld ? { type: ld.type, sdp: ld.sdp } : offer
            });
          } catch (err) {
            console.warn("Group call offer error:", err);
          }
        }
        return gpc;
      }

      function removeGroupPeer(memberUid) {
        const gpc = groupPeerPcs.get(memberUid);
        if (gpc) { try { gpc.close(); } catch {} groupPeerPcs.delete(memberUid); }
        groupPeerStreams.delete(memberUid);
        groupPeerIceQueues.delete(memberUid);
        groupPeerCamPaused.delete(memberUid);
        const ael = groupPeerAudioEls.get(memberUid);
        if (ael) { try { ael.pause(); ael.srcObject = null; ael.remove(); } catch {} groupPeerAudioEls.delete(memberUid); }
        if (groupVideoGridEl) {
          const tile = groupVideoGridEl.querySelector(`[data-grp-vid="${memberUid}"]`);
          if (tile) tile.remove();
        }
        if (isGroupCall) {
          startGroupWaveMonitor();
          updateGroupStatusText();
        }
      }

      let isOpeningRoom = false;
      let callWakeLock = null;
      let bgKeepAliveAudioEl = null;
      let bgSilentWavUrl = "";
      let lastMediaSessionKey = "";
      let autoPausedCamForScreenOff = false;
      let isUsingRawBgAudio = false;

      function createSilentKeepAliveWavUrl() {
        if (bgSilentWavUrl) return bgSilentWavUrl;
        try {
          // 1-second 8kHz 8-bit unsigned mono PCM WAV (0x80 = exact digital silence, 0 dB audible output)
          // Keeps Android Chrome / iOS Safari Foreground Media Service alive when phone screen turns off!
          const sampleRate = 8000;
          const numSamples = sampleRate;
          const buf = new ArrayBuffer(44 + numSamples);
          const v = new DataView(buf);
          const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
          writeStr(0, "RIFF");
          v.setUint32(4, 36 + numSamples, true);
          writeStr(8, "WAVE");
          writeStr(12, "fmt ");
          v.setUint32(16, 16, true);
          v.setUint16(20, 1, true);          // PCM
          v.setUint16(22, 1, true);          // Mono
          v.setUint32(24, sampleRate, true); // SampleRate
          v.setUint32(28, sampleRate, true); // ByteRate
          v.setUint16(32, 1, true);          // BlockAlign
          v.setUint16(34, 8, true);          // BitsPerSample
          writeStr(36, "data");
          v.setUint32(40, numSamples, true);
          new Uint8Array(buf, 44).fill(0x80);
          bgSilentWavUrl = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
        } catch {}
        return bgSilentWavUrl;
      }

      function ensureBgKeepAliveAudioEl() {
        if (!bgKeepAliveAudioEl) {
          const url = createSilentKeepAliveWavUrl();
          if (!url) return null;
          bgKeepAliveAudioEl = document.createElement("audio");
          bgKeepAliveAudioEl.src = url;
          bgKeepAliveAudioEl.loop = true;
          bgKeepAliveAudioEl.playsInline = true;
          bgKeepAliveAudioEl.preload = "auto";
          bgKeepAliveAudioEl.volume = 0.02; // Non-zero volume keeps OS Foreground Media Service active; PCM bytes are pure silence
          bgKeepAliveAudioEl.setAttribute("aria-hidden", "true");
          bgKeepAliveAudioEl.style.display = "none";
          document.body.appendChild(bgKeepAliveAudioEl);
        }
        return bgKeepAliveAudioEl;
      }

      function primeBgKeepAliveInGesture() {
        if (!isCallBgKeepAliveEnabled()) return;
        try {
          if (navigator.audioSession && "type" in navigator.audioSession) {
            navigator.audioSession.type = "play-and-record";
          }
        } catch {}
        const el = ensureBgKeepAliveAudioEl();
        if (el && el.paused) {
          el.play().catch(() => {});
        }
      }

      function syncCallMediaSession() {
        if (!("mediaSession" in navigator)) return;
        if (callState === "idle" || !isCallBgKeepAliveEnabled()) {
          if (lastMediaSessionKey) {
            lastMediaSessionKey = "";
            try { navigator.mediaSession.metadata = null; } catch {}
            try { navigator.mediaSession.playbackState = "none"; } catch {}
          }
          return;
        }
        const displayName = (peerInfo && (peerInfo.nickname || peerInfo.displayName || peerInfo.username)) || "Friend";
        const modeTitle = callMode === "video" ? "Niribili Video Call" : "Niribili Voice Call";
        const stateText = isMuted ? `${modeTitle} · Muted` : `${modeTitle} · Live`;
        const photoUrl = (peerInfo && peerInfo.photoURL) ? String(peerInfo.photoURL) : "";
        const msKey = `${displayName}|${stateText}|${photoUrl}`;
        if (msKey !== lastMediaSessionKey) {
          lastMediaSessionKey = msKey;
          try {
            const artwork = photoUrl
              ? [{ src: photoUrl, sizes: "192x192", type: "image/png" }]
              : [];
            navigator.mediaSession.metadata = new MediaMetadata({
              title: displayName,
              artist: stateText,
              album: "Niribili Chat",
              artwork
            });
          } catch {}
        }
        try { navigator.mediaSession.playbackState = "playing"; } catch {}
        try {
          if (typeof navigator.mediaSession.setMicrophoneActive === "function") {
            navigator.mediaSession.setMicrophoneActive(!isMuted);
          }
        } catch {}
        try {
          if (typeof navigator.mediaSession.setCameraActive === "function") {
            navigator.mediaSession.setCameraActive(callMode === "video" && !isCamPaused && !autoPausedCamForScreenOff);
          }
        } catch {}
      }

      function startBgCallKeepAlive() {
        if (!isCallBgKeepAliveEnabled() || callState === "idle") return;
        primeBgKeepAliveInGesture();
        syncCallMediaSession();
        if ("mediaSession" in navigator && typeof navigator.mediaSession.setActionHandler === "function") {
          const bindHandler = (action, fn) => {
            try { navigator.mediaSession.setActionHandler(action, fn); } catch {}
          };
          bindHandler("togglemicrophone", () => {
            if (callState !== "idle" && btnMute) btnMute.click();
          });
          bindHandler("togglecamera", () => {
            if (callState !== "idle" && callMode === "video" && btnCam) btnCam.click();
          });
          bindHandler("hangup", () => {
            if (callState !== "idle") leaveVoiceRoom(true, "Call ended from lock screen.");
          });
          bindHandler("play", () => {
            if (callState === "idle") return;
            const el = ensureBgKeepAliveAudioEl();
            if (el && el.paused) el.play().catch(() => {});
            if (remoteAudioEl && remoteAudioEl.srcObject && remoteAudioEl.paused) remoteAudioEl.play().catch(() => {});
            if (isMuted && btnMute) btnMute.click();
            syncCallMediaSession();
          });
          bindHandler("pause", () => {
            // Never let lock-screen or Bluetooth headset pause button kill the background keep-alive!
            if (callState === "idle") return;
            if (!isMuted && btnMute) btnMute.click();
            else if (isMuted && btnMute) btnMute.click();
            const el = ensureBgKeepAliveAudioEl();
            if (el) setTimeout(() => { if (callState !== "idle" && el.paused) el.play().catch(() => {}); }, 40);
            try { navigator.mediaSession.playbackState = "playing"; } catch {}
          });
        }
      }

      function stopBgCallKeepAlive() {
        lastMediaSessionKey = "";
        autoPausedCamForScreenOff = false;
        isUsingRawBgAudio = false;
        if (bgKeepAliveAudioEl) {
          try { bgKeepAliveAudioEl.pause(); bgKeepAliveAudioEl.currentTime = 0; } catch {}
        }
        if ("mediaSession" in navigator) {
          try { navigator.mediaSession.metadata = null; } catch {}
          try { navigator.mediaSession.playbackState = "none"; } catch {}
          if (typeof navigator.mediaSession.setActionHandler === "function") {
            ["togglemicrophone", "togglecamera", "hangup", "play", "pause"].forEach((act) => {
              try { navigator.mediaSession.setActionHandler(act, null); } catch {}
            });
          }
        }
      }

      async function switchOutgoingAudioTrack(useRawHardwareMic) {
        if (callState === "idle" || !localStream) return;
        const rawTrack = localStream.getAudioTracks().find((t) => t.readyState === "live") || null;
        const dspTrack = aecProcessedStream
          ? (aecProcessedStream.getAudioTracks().find((t) => t.readyState === "live") || null)
          : null;
        const targetTrack = useRawHardwareMic ? rawTrack : (dspTrack || rawTrack);
        if (!targetTrack) return;
        targetTrack.enabled = !isMuted;
        isUsingRawBgAudio = Boolean(useRawHardwareMic && rawTrack);
        const allPcs = isGroupCall ? Array.from(groupPeerPcs.values()) : (pc ? [pc] : []);
        for (const pConn of allPcs) {
          const sender = pConn.getSenders().find((s) => s.track && s.track.kind === "audio");
          if (sender && sender.track !== targetTrack) {
            await sender.replaceTrack(targetTrack).catch(() => {});
          }
        }
      }

      async function recoverEndedTracksOnForeground() {
        if (callState === "idle" || !localStream) return;
        // 1. Recover mic track if mobile OS ended it during deep sleep
        const liveAudio = localStream.getAudioTracks().find((t) => t.readyState === "live");
        if (!liveAudio) {
          try {
            const freshMic = await getLocalMicStream();
            const newAt = freshMic.getAudioTracks()[0];
            if (newAt) {
              localStream.getAudioTracks().forEach((old) => {
                localStream.removeTrack(old);
                try { old.stop(); } catch {}
              });
              newAt.enabled = !isMuted;
              localStream.addTrack(newAt);
              const txStream = buildAntiEchoOutgoingStream(localStream);
              const sendAt = txStream.getAudioTracks()[0] || newAt;
              sendAt.enabled = !isMuted;
              const allPcs = isGroupCall ? Array.from(groupPeerPcs.values()) : (pc ? [pc] : []);
              for (const pConn of allPcs) {
                const as = pConn.getSenders().find((s) => (s.track && s.track.kind === "audio") || (s.dtmf !== null && !s.track));
                if (as) await as.replaceTrack(sendAt).catch(() => {});
              }
            }
          } catch {}
        }

        // 2. Auto-resume camera if it was softly paused for screen-off, or re-acquire if OS killed the camera track
        if (callMode === "video") {
          const wasAutoPaused = autoPausedCamForScreenOff;
          autoPausedCamForScreenOff = false;
          const liveVideo = localStream.getVideoTracks().find((t) => t.readyState === "live");
          if (!liveVideo && !isCamPaused) {
            try {
              const q = getVideoPreset();
              const freshCam = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: camFacingMode }, width: { ideal: q.width }, height: { ideal: q.height } }
              }).catch(() => navigator.mediaDevices.getUserMedia({ video: true }));
              const newVt = freshCam.getVideoTracks()[0];
              if (newVt) {
                localStream.getVideoTracks().forEach((old) => {
                  localStream.removeTrack(old);
                  try { old.stop(); } catch {}
                });
                newVt.enabled = !isCamPaused;
                try { if ("contentHint" in newVt) newVt.contentHint = "motion"; } catch {}
                localStream.addTrack(newVt);
                attachLocalVideoPreview(localStream);
                const allPcs = isGroupCall ? Array.from(groupPeerPcs.values()) : (pc ? [pc] : []);
                for (const pConn of allPcs) {
                  const vs = pConn.getSenders().find((s) => (s.track && s.track.kind === "video") || (s.dtmf === null && !s.track));
                  if (vs) await vs.replaceTrack(newVt).catch(() => {});
                }
              }
            } catch {}
          } else if (wasAutoPaused && liveVideo) {
            localStream.getVideoTracks().forEach((vt) => { vt.enabled = !isCamPaused; });
          }
          if (wasAutoPaused) {
            broadcastCamPausedState();
            syncCallUi();
          }
        }
      }

      async function acquireCallWakeLock() {
        try {
          if (callState === "idle" || callWakeLock || !navigator.wakeLock || typeof navigator.wakeLock.request !== "function") return;
          // In audio-only calls with Screen-Off Background Calling ON, allow the phone screen to turn off naturally to save battery!
          // In video calls (or when background mode is OFF), keep the screen awake while viewing the call.
          if (callMode !== "video" && isCallBgKeepAliveEnabled()) return;
          callWakeLock = await navigator.wakeLock.request("screen");
          callWakeLock.addEventListener("release", () => { callWakeLock = null; });
        } catch {}
      }
      function releaseCallWakeLock() {
        if (!callWakeLock) return;
        const wl = callWakeLock;
        callWakeLock = null;
        try { wl.release().catch(() => {}); } catch {}
      }

      async function openOrJoinGroupVoiceRoom(groupId, requestedMode) {
        if (!groupId || !state.user || state.mode !== "firebase" || !state.firebase) {
          showToast("Sign in online to start a Group Call.");
          return;
        }
        if (isOpeningRoom) return;
        const grp = state.contacts.find((c) => c.uid === groupId) || await db.contacts.get(groupId);
        if (!grp) return;
        if (callState !== "idle") {
          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
          return;
        }
        isOpeningRoom = true;
        primeBgKeepAliveInGesture();
        try {
          const existingGMap = openGroupRoomsMap.get(groupId);
          const existingHasVid = Boolean(existingGMap && Array.from(existingGMap.values()).some((v) => v && v.mode === "video"));
          const effectiveMode = requestedMode || (existingHasVid ? "video" : "audio");
          callMode = effectiveMode === "video" ? "video" : "audio";
          isCamPaused = false;
          isRemoteCamPaused = false;
          isVideoSwapped = false;
          remoteVideoStream = null;
          lastMainStageTrackId = "";
          lastPipStageTrackId = "";
          callStartTs = 0;
          groupPeerCamPaused.clear();
          camFacingMode = "user";
          try {
            localStream = await getLocalMediaStream(callMode);
          } catch {
            stopBgCallKeepAlive();
            showToast("Microphone/camera permission is required for Group Call.");
            return;
          }
          if (callMode === "video") attachLocalVideoPreview(localStream);
          buildAntiEchoOutgoingStream(localStream);
          isGroupCall = true;
          activeGroupId = groupId;
          activeRoomId = "gcall_" + groupId;
          peerUid = groupId;
          peerInfo = grp;
          isMuted = false;
          isBoosted = false;
          callState = "active";
          callStartTs = Date.now();
          window.__niribiliVoiceRecordingActive = true;
          startBgCallKeepAlive();
          acquireCallWakeLock();

          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
          if (netDot) netDot.style.background = "#22c55e";
          if (callTimerInt) clearInterval(callTimerInt);
          callTimerInt = setInterval(() => {
            if (callState === "active" && isGroupCall) {
              updateGroupStatusText();
              if (document.hidden && isCallBgKeepAliveEnabled()) {
                if (bgKeepAliveAudioEl && bgKeepAliveAudioEl.paused) bgKeepAliveAudioEl.play().catch(() => {});
                for (const ael of groupPeerAudioEls.values()) {
                  if (ael && ael.srcObject && ael.paused) ael.play().catch(() => {});
                }
              }
              if (++autoNetTick % 2 === 0 && groupPeerPcs.size > 0) {
                const firstGroupPc = groupPeerPcs.values().next().value;
                if (firstGroupPc) applyAdaptiveNetworkTelemetry(firstGroupPc, true);
              }
            }
          }, 1000);
          syncCallUi();
          updateGroupStatusText();

          await publishMyRoomPresence(groupId, activeRoomId, callMode);
          const members = getGroupMemberList(groupId);
          const gMap = openGroupRoomsMap.get(groupId);
          for (const m of members) {
            sendCallSignal(m.uid, {
              type: "grp_call_join",
              groupId,
              mode: callMode,
              senderName: state.user.displayName || state.user.username || "Member"
            });
            if (gMap && gMap.has(m.uid)) {
              ensureGroupPeerConnection(m.uid, gMap.get(m.uid).peerName || m.displayName || "Member", String(state.user.uid) > String(m.uid));
            }
          }
          showToast("Group Voice Room opened!");
        } finally {
          isOpeningRoom = false;
        }
      }

      // ---- Telegram-Style Room Create / Join / Leave (Zero Notifications, Zero Ringtones) ----
      async function openOrJoinVoiceRoom(targetUid, requestedMode) {
        if (!targetUid || targetUid === "__ny2027_official__") return;
        if (targetUid && String(targetUid).startsWith("grp_")) {
          return openOrJoinGroupVoiceRoom(targetUid, requestedMode);
        }
        if (isOpeningRoom) return;
        const existingRoom = openRoomsMap.get(targetUid);

        if (!targetUid || !state.user || state.mode !== "firebase" || !state.firebase) {
          showToast("Sign in online to start a call.");
          return;
        }
        if (callState !== "idle") {
          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
          return;
        }
        isOpeningRoom = true;
        primeBgKeepAliveInGesture();
        try {
          const contact = state.contacts.find((c) => c.uid === targetUid) || await db.contacts.get(targetUid);
          if (!contact || contact.isGroup || targetUid === SAVED_CHAT_UID || contact.blocked || contact.deletedAccount) {
            stopBgCallKeepAlive();
            return;
          }

          const isJoiningExisting = Boolean(existingRoom && (Date.now() - existingRoom.openedAt) <= 30 * 60 * 1000);
          callMode = (requestedMode === "video" || (!requestedMode && isJoiningExisting && existingRoom.mode === "video")) ? "video" : "audio";
          isCamPaused = false;
          isRemoteCamPaused = false;
          isVideoSwapped = false;
          remoteVideoStream = null;
          lastMainStageTrackId = "";
          lastPipStageTrackId = "";
          callStartTs = 0;
          camFacingMode = "user";

          try {
            localStream = await getLocalMediaStream(callMode);
          } catch {
            stopBgCallKeepAlive();
            showToast(callMode === "video" ? "Camera/mic permission is required for Video Call." : "Microphone permission is required for Voice Call.");
            return;
          }
          if (callMode === "video") attachLocalVideoPreview(localStream);

          peerUid = targetUid;
          peerInfo = contact;
          isMuted = false;
          isBoosted = false;
          pendingIceQueue = [];
          window.__niribiliVoiceRecordingActive = true;
          startBgCallKeepAlive();
          acquireCallWakeLock();

          glareRebroadcastedRoomId = "";

        if (isJoiningExisting) {
          activeRoomId = existingRoom.roomId;
          roomRole = "joiner";
          callState = "connecting";
          openRoomsMap.delete(targetUid);
          if (typeof renderChatList === "function") renderChatList();
          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
          netDot.style.background = "#22c55e";
          netText.textContent = "Low-Net HD · Joining";
          syncCallUi();
          const sentJoin = await sendCallSignal(peerUid, {
            type: "call_room_join",
            callId: activeRoomId
          });
          if (!sentJoin) {
            leaveVoiceRoom(false, "Could not join Voice Room — check your internet.");
          }
        } else {
          activeRoomId = makeClientId();
          roomRole = "host";
          callState = "waiting";
          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
          netDot.style.background = "#818cf8";
          netText.textContent = "Voice Room · Open";
          syncCallUi();
          // Dual-channel broadcast: persistent RTDB presence + instant inbox envelope
          await Promise.all([
            publishMyRoomPresence(peerUid, activeRoomId, callMode),
            sendCallSignal(peerUid, {
              type: "call_room_open",
              callId: activeRoomId,
              mode: callMode
            })
          ]);
        }
        } finally {
          isOpeningRoom = false;
        }
      }

      const loggedCallRoomIds = new Set();
      async function saveCallSummaryBubble(targetUid, roomId, mode, wasGroup, durSec, isMissedIncoming = false, isOutgoingCall = true) {
        if (!targetUid || !roomId || loggedCallRoomIds.has(roomId)) return;
        loggedCallRoomIds.add(roomId);
        // Prevent duplicate logs if a call was already saved before reload/crash recovery
        try {
          const existing = await db.messages
            .where("chatUid").equals(targetUid)
            .filter((m) => m && m.type === "call_log" && typeof m.clientMsgId === "string" && m.clientMsgId.startsWith(`calllog_${roomId}_`))
            .first();
          if (existing) {
            clearActiveCallCheckpoint(roomId);
            return;
          }
        } catch {}
        const now = Date.now();
        const isVid = mode === "video";
        const durStr = formatCallLogDuration(durSec);
        const outgoing = !isMissedIncoming && Boolean(isOutgoingCall);
        const preview = durStr
          ? `${isVid ? "📹 Video call" : "📞 Audio call"} · ${durStr}`
          : (isMissedIncoming
              ? (isVid ? "📹 Missed video call" : "📞 Missed audio call")
              : `${isVid ? "📹 Video call" : "📞 Audio call"} · No answer`);
        const callMsg = {
          chatUid: targetUid,
          clientMsgId: `calllog_${roomId}_${now}`,
          senderUid: outgoing ? ((state.user && state.user.uid) || "__me__") : targetUid,
          type: "call_log",
          callMode: isVid ? "video" : "audio",
          isGroupCall: Boolean(wasGroup),
          isMissedIncoming: Boolean(isMissedIncoming),
          isOutgoingCall: outgoing,
          durationSec: Math.max(0, Math.floor(durSec || 0)),
          text: preview,
          timestamp: now,
          status: "seen"
        };
        try {
          await db.messages.add(callMsg);
          clearActiveCallCheckpoint(roomId);
        } catch {}
        // Only show call preview in Home Chat List when the other person called (not for my own outgoing calls)
        if (!outgoing) {
          try {
            const c = await db.contacts.get(targetUid);
            if (c) {
              c.lastMessage = preview;
              c.lastTimestamp = now;
              await db.contacts.put(c);
            }
            const memC = state.contacts.find((x) => x && x.uid === targetUid);
            if (memC) {
              memC.lastMessage = preview;
              memC.lastTimestamp = now;
            }
          } catch {}
        }
        if (state.activeChatUid === targetUid && typeof appendSingleMessageToDom === "function") {
          appendSingleMessageToDom(callMsg, { forceScroll: true });
        }
        if (typeof renderChatList === "function") renderChatList();
      }

      function leaveVoiceRoom(notifyPeer = true, toastMsg = "") {
        const logPeerUid = peerUid;
        const logRoomId = activeRoomId;
        const logMode = callMode;
        const logWasGroup = isGroupCall;
        const logDurSec = (callState === "active" && callStartTs > 0)
          ? Math.max(1, Math.round((Date.now() - callStartTs) / 1000))
          : 0;
        if (logPeerUid && logRoomId && callState !== "idle") {
          const wasCaller = roomRole !== "joiner";
          saveCallSummaryBubble(logPeerUid, logRoomId, logMode, logWasGroup, logDurSec, false, wasCaller);
        }
        stopLocalRecordingSession(false);
        if (recConsentTimer) { clearTimeout(recConsentTimer); recConsentTimer = 0; }
        if (iceRestartTimer) { clearTimeout(iceRestartTimer); iceRestartTimer = 0; }
        if (reconnectGraceTimer) { clearTimeout(reconnectGraceTimer); reconnectGraceTimer = 0; }
        if (remoteTrackMuteGraceTimer) { clearTimeout(remoteTrackMuteGraceTimer); remoteTrackMuteGraceTimer = 0; }
        if (callCtrlDc) { try { callCtrlDc.close(); } catch {} callCtrlDc = null; }
        prevStatsSample = null;
        prevEncodeSample = null;
        prevDecodeSample = null;
        remotePeerRxCap = null;
        runtimeDevicePressure = 0;
        cleanDeviceStreak = 0;
        lastRxCapSentTs = 0;
        lastScaleChangeTs = 0;
        lastAppliedVideoEncKey = "";
        lastPlayoutDelayMap = new WeakMap();
        emaRttMs = 0;
        emaLossPct = 0;
        emaJitterMs = 0;
        cleanUpgradeStreak = 0;
        prevVideoFreezes = 0;
        prevFreezeDurSec = 0;
        hudHidden = false;
        if (recMenu) recMenu.classList.add("hidden");
        if (callFlashMenu) callFlashMenu.classList.add("hidden");
        if (isHardwareTorchOn) setHardwareTorch(false);
        clearMyRoomPresence();
        if (callTimerInt) { clearInterval(callTimerInt); callTimerInt = 0; }
        if (isGroupCall) {
          if (notifyPeer && activeGroupId) {
            for (const mUid of groupPeerPcs.keys()) {
              sendCallSignal(mUid, { type: "grp_call_leave", groupId: activeGroupId });
            }
            const members = getGroupMemberList(activeGroupId);
            for (const m of members) {
              if (!groupPeerPcs.has(m.uid)) {
                sendCallSignal(m.uid, { type: "grp_call_leave", groupId: activeGroupId });
              }
            }
          }
          teardownGroupMesh();
          isGroupCall = false;
          activeGroupId = "";
        } else if (notifyPeer && peerUid && activeRoomId) {
          sendCallSignal(peerUid, {
            type: "call_room_close",
            callId: activeRoomId,
            mode: logMode
          });
        }
        setupSpeakerBoost(false);
        teardownAntiEchoDsp();
        if (pc) { try { pc.close(); } catch {} pc = null; }
        if (localStream) {
          try { localStream.getTracks().forEach((t) => t.stop()); } catch {}
          localStream = null;
        }
        remoteStream = null;
        remoteVideoStream = null;
        isVideoSwapped = false;
        lastMainStageTrackId = "";
        lastPipStageTrackId = "";
        if (remoteAudioEl) remoteAudioEl.srcObject = null;
        if (remoteVideoEl) {
          remoteVideoEl.srcObject = null;
          remoteVideoEl.classList.add("hidden");
          remoteVideoEl.classList.remove("is-mirrored", "is-flipping");
        }
        if (localVideoEl) localVideoEl.srcObject = null;
        if (localPipEl) {
          localPipEl.classList.add("hidden");
          localPipEl.classList.remove("is-showing-remote", "is-flipping", "is-cam-paused", "is-back-cam");
        }
        if (miniRemoteVideoEl) { miniRemoteVideoEl.srcObject = null; miniRemoteVideoEl.classList.add("hidden"); }
        if (miniLocalVideoEl) { miniLocalVideoEl.srcObject = null; miniLocalVideoEl.classList.add("hidden"); }
        lastMiniLocalTrackId = "";
        if (miniPill) miniPill.classList.remove("is-video-pip", "has-mini-remote-video");
        overlay.classList.remove("is-video-mode", "has-remote-video", "is-hud-hidden", "is-remote-cam-paused");
        activeRoomId = "";
        peerUid = "";
        peerInfo = null;
        roomRole = "";
        pendingIceQueue = [];
        glareRebroadcastedRoomId = "";
        isMuted = false;
        isBoosted = false;
        callMode = "audio";
        isCamPaused = false;
        isRemoteCamPaused = false;
        groupPeerCamPaused.clear();
        callFlashTone = "off";
        isHardwareTorchOn = false;
        hasHardwareTorch = false;
        camFacingMode = "user";
        callStartTs = 0;
        callState = "idle";
        stopBgCallKeepAlive();
        releaseCallWakeLock();
        window.__niribiliVoiceRecordingActive = false;
        syncCallUi();
        if (toastMsg) showToast(toastMsg);
      }

      document.addEventListener("visibilitychange", () => {
        if (callState === "idle") return;
        if (document.visibilityState === "hidden") {
          if (!isCallBgKeepAliveEnabled()) return;
          // Screen turned off or app backgrounded: keep call audio 100% alive!
          try {
            if (navigator.audioSession && "type" in navigator.audioSession) {
              navigator.audioSession.type = "play-and-record";
            }
          } catch {}
          if (bgKeepAliveAudioEl && bgKeepAliveAudioEl.paused) bgKeepAliveAudioEl.play().catch(() => {});
          if (remoteAudioEl && remoteAudioEl.srcObject && remoteAudioEl.paused) remoteAudioEl.play().catch(() => {});
          // Hot-swap to native hardware-AEC mic track so Android suspending AudioContext NEVER silences your voice!
          switchOutgoingAudioTrack(true).catch(() => {});
          // In Video Calls, softly pause outgoing camera while screen is locked so OS doesn't kill the call for background camera use
          if (callMode === "video" && !isCamPaused && localStream) {
            const liveVts = localStream.getVideoTracks().filter((t) => t.readyState === "live");
            if (liveVts.length > 0) {
              autoPausedCamForScreenOff = true;
              liveVts.forEach((vt) => { vt.enabled = false; });
              broadcastCamPausedState();
            }
          }
          syncCallMediaSession();
        } else if (document.visibilityState === "visible") {
          acquireCallWakeLock();
          if (isCallBgKeepAliveEnabled() && bgKeepAliveAudioEl && bgKeepAliveAudioEl.paused) {
            bgKeepAliveAudioEl.play().catch(() => {});
          }
          if (aecDspCtx && aecDspCtx.state === "suspended") {
            aecDspCtx.resume().then(() => {
              if (callState !== "idle" && isUsingRawBgAudio) switchOutgoingAudioTrack(false).catch(() => {});
            }).catch(() => {});
          } else if (isUsingRawBgAudio) {
            switchOutgoingAudioTrack(false).catch(() => {});
          }
          if (aecRemoteMeterCtx && aecRemoteMeterCtx.state === "suspended") aecRemoteMeterCtx.resume().catch(() => {});
          if (groupWaveCtx && groupWaveCtx.state === "suspended") groupWaveCtx.resume().catch(() => {});
          if (remoteAudioEl && remoteAudioEl.srcObject && remoteAudioEl.paused) remoteAudioEl.play().catch(() => {});
          if (isGroupCall) {
            for (const ael of groupPeerAudioEls.values()) {
              if (ael && ael.srcObject && ael.paused) ael.play().catch(() => {});
            }
          }
          recoverEndedTracksOnForeground().catch(() => {});
          if (callMode === "video") {
            const isMin = miniPill && !miniPill.classList.contains("hidden");
            if (!isMin) {
              if (remoteVideoEl && remoteVideoEl.srcObject && remoteVideoEl.paused) remoteVideoEl.play().catch(() => {});
              if (localVideoEl && localVideoEl.srcObject && localVideoEl.paused) localVideoEl.play().catch(() => {});
            } else {
              if (miniRemoteVideoEl && miniRemoteVideoEl.srcObject && miniRemoteVideoEl.paused) miniRemoteVideoEl.play().catch(() => {});
              if (miniLocalVideoEl && miniLocalVideoEl.srcObject && miniLocalVideoEl.paused) miniLocalVideoEl.play().catch(() => {});
            }
          }
          if (!isGroupCall && pc && (pc.connectionState === "disconnected" || pc.connectionState === "failed")) {
            triggerSeamlessIceRestart(pc);
          }
          syncCallMediaSession();
        }
      });

      // Flush active call checkpoint + recording vault when backgrounded or page hides (never tears down call!)
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          saveActiveCallCheckpoint();
          if (recVaultActive) flushRecVaultPending();
        }
      });
      window.addEventListener("pagehide", () => {
        saveActiveCallCheckpoint();
        if (recVaultActive) flushRecVaultPending();
      });

      // Only tear down on real tab close/reload (NOT pagehide, which mobile browsers can fire when locking screen!)
      window.addEventListener("beforeunload", () => {
        saveActiveCallCheckpoint();
        if (recVaultActive) flushRecVaultPending();
        if (callState !== "idle") {
          try { leaveVoiceRoom(true, ""); } catch {}
        }
      });

      async function handleSignal(env) {
        if (!env || !env.type || !env.senderUid || !state.user) return;
        const type = env.type;

        // 0. Group Voice Room mesh signals
        if (type === "grp_call_join" && env.groupId) {
          const gid = env.groupId;
          if (!openGroupRoomsMap.has(gid)) openGroupRoomsMap.set(gid, new Map());
          openGroupRoomsMap.get(gid).set(env.senderUid, { peerName: env.senderName || "Member", mode: env.mode === "video" ? "video" : "audio", openedAt: Date.now() });
          syncVoiceRoomBarForChat(state.activeChatUid);
          if (isGroupCall && activeGroupId === gid && env.senderUid !== state.user.uid) {
            ensureGroupPeerConnection(env.senderUid, env.senderName || "Member", String(state.user.uid) > String(env.senderUid));
          }
          return;
        }
        if (type === "grp_call_leave" && env.groupId) {
          const gid = env.groupId;
          const gm = openGroupRoomsMap.get(gid);
          if (gm) {
            gm.delete(env.senderUid);
            if (gm.size === 0) openGroupRoomsMap.delete(gid);
          }
          if (isGroupCall && activeGroupId === gid) removeGroupPeer(env.senderUid);
          syncVoiceRoomBarForChat(state.activeChatUid);
          return;
        }
        if (type === "grp_call_cam_state" && env.groupId && isGroupCall && activeGroupId === env.groupId) {
          groupPeerCamPaused.set(env.senderUid, Boolean(env.paused));
          updateGroupTilePausedUi(env.senderUid);
          return;
        }
        if (type === "grp_call_offer" && env.groupId && env.sdp && isGroupCall && activeGroupId === env.groupId) {
          const gpc = await ensureGroupPeerConnection(env.senderUid, env.senderName || "Member", false);
          if (!gpc) return;
          try {
            await gpc.setRemoteDescription(new RTCSessionDescription(env.sdp));
            const q = groupPeerIceQueues.get(env.senderUid) || [];
            while (q.length > 0) {
              const cand = q.shift();
              await gpc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
            const ans = await gpc.createAnswer();
            ans.sdp = mungeLowBandwidthOpusSdp(ans.sdp);
            await gpc.setLocalDescription(ans);
            const ld = gpc.localDescription;
            await sendCallSignal(env.senderUid, {
              type: "grp_call_answer",
              groupId: activeGroupId,
              sdp: ld ? { type: ld.type, sdp: ld.sdp } : ans
            });
          } catch (err) {
            console.warn("Group call answer error:", err);
          }
          return;
        }
        if (type === "grp_call_answer" && env.groupId && env.sdp && isGroupCall && activeGroupId === env.groupId) {
          const gpc = groupPeerPcs.get(env.senderUid);
          if (!gpc) return;
          try {
            await gpc.setRemoteDescription(new RTCSessionDescription(env.sdp));
            const q = groupPeerIceQueues.get(env.senderUid) || [];
            while (q.length > 0) {
              const cand = q.shift();
              await gpc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }
          } catch (err) {
            console.warn("Group call remote answer error:", err);
          }
          return;
        }
        if (type === "grp_call_ice" && env.groupId && env.candidate && isGroupCall && activeGroupId === env.groupId) {
          const gpc = groupPeerPcs.get(env.senderUid);
          if (gpc && gpc.remoteDescription) {
            await gpc.addIceCandidate(new RTCIceCandidate(env.candidate)).catch(() => {});
          } else {
            if (!groupPeerIceQueues.has(env.senderUid)) groupPeerIceQueues.set(env.senderUid, []);
            groupPeerIceQueues.get(env.senderUid).push(env.candidate);
          }
          return;
        }

        // 1. Peer opened a Voice Room -> show silent Telegram-style Join bar inside their chat (NO push, NO ringtone!)
        if (type === "call_room_open") {
          if (env.timestamp && (Date.now() - Number(env.timestamp)) > 30 * 60 * 1000) return;
          const c = state.contacts.find((x) => x.uid === env.senderUid) || await db.contacts.get(env.senderUid);
          if (c && c.blocked) return;
          const incomingRoomId = env.callId || makeClientId();

          // Simultaneous-open glare resolution: if BOTH users opened a Voice Room at the same time, auto-connect!
          if (callState === "waiting" && peerUid === env.senderUid) {
            if (String(state.user.uid) > String(env.senderUid)) {
              activeRoomId = incomingRoomId;
              roomRole = "joiner";
              callState = "connecting";
              openRoomsMap.delete(env.senderUid);
              netDot.style.background = "#22c55e";
              netText.textContent = "Low-Net HD · Joining";
              syncCallUi();
              await sendCallSignal(peerUid, {
                type: "call_room_join",
                callId: activeRoomId
              });
            } else if (glareRebroadcastedRoomId !== incomingRoomId) {
              glareRebroadcastedRoomId = incomingRoomId;
              await sendCallSignal(peerUid, {
                type: "call_room_open",
                callId: activeRoomId
              });
            }
            return;
          }

          openRoomsMap.set(env.senderUid, {
            roomId: incomingRoomId,
            mode: env.mode === "video" ? "video" : "audio",
            peerName: env.senderName || (c && (c.nickname || c.displayName)) || "Friend",
            openedAt: Date.now()
          });
          syncVoiceRoomBarForChat(state.activeChatUid);
          if (typeof renderChatList === "function") renderChatList();
          return;
        }

        // 2. Peer closed/left their Voice Room -> hide Join bar & end if currently connected to that room
        if (type === "call_room_close" || type === "call_hangup") {
          const prevOpen = openRoomsMap.get(env.senderUid);
          openRoomsMap.delete(env.senderUid);
          syncVoiceRoomBarForChat(state.activeChatUid);
          if (callState !== "idle" && peerUid === env.senderUid && (!env.callId || env.callId === activeRoomId)) {
            leaveVoiceRoom(false, "Voice Room closed.");
          } else {
            const missedRoomId = env.callId || (prevOpen && prevOpen.roomId);
            const missedMode = env.mode || (prevOpen && prevOpen.mode) || "audio";
            if (missedRoomId && !loggedCallRoomIds.has(missedRoomId)) {
              saveCallSummaryBubble(env.senderUid, missedRoomId, missedMode, false, 0, true);
            }
          }
          if (typeof renderChatList === "function") renderChatList();
          return;
        }

        // 3. Peer tapped "Join" on our open Voice Room -> Host creates ultra-low-net WebRTC offer automatically
        if (type === "call_room_join") {
          if (callState === "waiting" && roomRole === "host" && peerUid === env.senderUid && (!env.callId || env.callId === activeRoomId)) {
            callState = "connecting";
            netDot.style.background = "#22c55e";
            netText.textContent = "Low-Net HD · Connecting";
            syncCallUi();
            pc = createPeerConnection();
            try {
              const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: callMode === "video" });
              offer.sdp = mungeLowBandwidthOpusSdp(offer.sdp);
              await pc.setLocalDescription(offer);
              await sendCallSignal(peerUid, {
                type: "call_offer",
                callId: activeRoomId,
                sdp: offer.sdp
              });
            } catch (err) {
              console.error("Room offer error:", err);
              leaveVoiceRoom(true, "Could not connect Voice Room.");
            }
          }
          return;
        }

        // 4. Joiner receives host's WebRTC offer -> auto-answers immediately so talking starts seamlessly
        if (type === "call_offer") {
          if (callState === "connecting" && roomRole === "joiner" && peerUid === env.senderUid && (!env.callId || env.callId === activeRoomId)) {
            pc = createPeerConnection();
            try {
              await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: env.sdp }));
              await flushPendingIce();
              const answer = await pc.createAnswer();
              answer.sdp = mungeLowBandwidthOpusSdp(answer.sdp);
              await pc.setLocalDescription(answer);
              await sendCallSignal(peerUid, {
                type: "call_answer",
                callId: activeRoomId,
                sdp: answer.sdp
              });
            } catch (err) {
              console.error("Room answer error:", err);
              leaveVoiceRoom(true, "Connection failed.");
            }
          }
          return;
        }

        if (callState === "idle" || !peerUid || env.senderUid !== peerUid) return;
        if (env.callId && activeRoomId && env.callId !== activeRoomId) return;

        if (type === "call_cam_state") {
          const nextPaused = Boolean(env.paused);
          const changed = nextPaused !== isRemoteCamPaused;
          isRemoteCamPaused = nextPaused;
          syncCallUi();
          if (!isRemoteCamPaused && remoteVideoEl && remoteVideoEl.srcObject) {
            remoteVideoEl.play().catch(() => {});
          }
          if (changed && callState === "active") {
            const who = (peerInfo && (peerInfo.nickname || peerInfo.displayName)) || "Friend";
            showToast(isRemoteCamPaused ? `${who} paused their camera` : `${who} resumed camera`);
          }
          return;
        }

        if (type === "call_ice_restart_offer" && pc && env.sdp) {
          try {
            if (pc.signalingState !== "stable") {
              const isPolite = String(state.user.uid) < String(peerUid);
              if (!isPolite) return;
              await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
            }
            await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: env.sdp }));
            await flushPendingIce();
            const ans = await pc.createAnswer();
            ans.sdp = mungeLowBandwidthOpusSdp(ans.sdp);
            await pc.setLocalDescription(ans);
            await sendCallSignal(peerUid, {
              type: "call_ice_restart_answer",
              callId: activeRoomId,
              sdp: ans.sdp
            });
          } catch (err) {
            console.warn("ICE restart answer error:", err);
          }
          return;
        }
        if (type === "call_ice_restart_answer" && pc && env.sdp) {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: env.sdp }));
            await flushPendingIce();
          } catch (err) {
            console.warn("ICE restart remote answer error:", err);
          }
          return;
        }

        if (type === "call_answer" && pc && roomRole === "host") {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription({ type: "answer", sdp: env.sdp }));
            await flushPendingIce();
          } catch (err) {
            console.warn("Set remote answer err:", err);
          }
        } else if (type === "call_ice" && env.candidate) {
          if (pc && pc.remoteDescription) {
            try { await pc.addIceCandidate(new RTCIceCandidate(env.candidate)); } catch {}
          } else {
            pendingIceQueue.push(env.candidate);
          }
        } else if (type === "call_rec_request" && callState === "active") {
          if (!isCallRecordingAllowedBySetting()) {
            sendCallSignal(peerUid, {
              type: "call_rec_response",
              callId: activeRoomId,
              allowed: false,
              reason: "disabled_in_settings"
            });
            return;
          }
          const who = (peerInfo && (peerInfo.nickname || peerInfo.displayName)) || env.senderName || "Friend";
          const modeTxt = (callMode === "video" && !env.audioOnly) ? "video call" : "call audio";
          recPromptText.textContent = `${who} wants to record this ${modeTxt}. Both sides will see REC, and it saves locally only.`;
          setHudHidden(false, true);
          recPrompt.classList.remove("hidden");
          overlay.classList.remove("hidden");
          miniPill.classList.add("hidden");
        } else if (type === "call_rec_response" && callState === "active") {
          isRecWaiting = false;
          if (recConsentTimer) { clearTimeout(recConsentTimer); recConsentTimer = 0; }
          if (env.allowed) {
            startLocalRecordingSession(true, recAudioOnlyPref);
          } else {
            syncCallUi();
            const who = (peerInfo && (peerInfo.nickname || peerInfo.displayName)) || "Friend";
            showToast(env.reason === "disabled_in_settings"
              ? `${who} has call recording disabled in Settings.`
              : `${who} declined call recording.`);
          }
        } else if (type === "call_rec_stop") {
          if (isRecActive) {
            stopLocalRecordingSession(false);
            showToast("Recording stopped.");
          }
        }
      }

      function hideCallModeMenu() {
        if (callModeMenu) callModeMenu.classList.add("hidden");
      }
      function toggleCallModeMenu() {
        if (!callModeMenu || !btnStartCall) return;
        if (!callModeMenu.classList.contains("hidden")) {
          hideCallModeMenu();
          return;
        }
        const rect = btnStartCall.getBoundingClientRect();
        const menuW = 166;
        const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.right - menuW));
        const top = Math.min(window.innerHeight - 130, rect.bottom + 8);
        callModeMenu.style.left = `${Math.round(left)}px`;
        callModeMenu.style.top = `${Math.round(top)}px`;
        callModeMenu.classList.remove("hidden");
      }
      if (btnStartCall) {
        btnStartCall.title = "Audio or Video Call";
        btnStartCall.addEventListener("click", (e) => {
          e.stopPropagation();
          const target = state.activeChatUid;
          if (!target) return;
          if (callState !== "idle") {
            hideCallModeMenu();
            overlay.classList.remove("hidden");
            miniPill.classList.add("hidden");
            return;
          }
          // If there is already a live room waiting to join, join directly!
          if (String(target).startsWith("grp_")) {
            const gm = openGroupRoomsMap.get(target);
            if (gm && gm.size > 0) {
              hideCallModeMenu();
              openOrJoinVoiceRoom(target);
              return;
            }
          } else if (hasOpenRoom(target)) {
            hideCallModeMenu();
            openOrJoinVoiceRoom(target);
            return;
          }
          toggleCallModeMenu();
        });
      }
      if (btnCallModeAudio) {
        btnCallModeAudio.addEventListener("click", (e) => {
          e.stopPropagation();
          hideCallModeMenu();
          if (state.activeChatUid) openOrJoinVoiceRoom(state.activeChatUid, "audio");
        });
      }
      if (btnCallModeVideo) {
        btnCallModeVideo.addEventListener("click", (e) => {
          e.stopPropagation();
          hideCallModeMenu();
          if (state.activeChatUid) openOrJoinVoiceRoom(state.activeChatUid, "video");
        });
      }
      document.addEventListener("pointerdown", (e) => {
        if (!callModeMenu || callModeMenu.classList.contains("hidden")) return;
        if (callModeMenu.contains(e.target) || (btnStartCall && btnStartCall.contains(e.target))) return;
        hideCallModeMenu();
      });
      if (btnCam) {
        btnCam.addEventListener("click", () => {
          if (callMode !== "video" || !localStream) return;
          isCamPaused = !isCamPaused;
          localStream.getVideoTracks().forEach((vt) => { vt.enabled = !isCamPaused; });
          if (isCamPaused && isHardwareTorchOn) setHardwareTorch(false);
          broadcastCamPausedState();
          syncCallUi();
          showToast(isCamPaused ? "Camera paused" : "Camera resumed");
        });
      }
      // ---- Fast, Android-Safe Camera Switch (Main Rear/Front Lens Only + Zero HAL Stall) ----
      let isFlippingCam = false;
      async function switchCameraSmoothly() {
        if (callMode !== "video" || !localStream || isFlippingCam) return;
        isFlippingCam = true;
        const nextFacing = camFacingMode === "user" ? "environment" : "user";
        const softCfg = getSmartVideoCaptureConstraints();
        const relaxedCfg = {
          width: { ideal: (softCfg.width && softCfg.width.ideal) || 960 },
          height: { ideal: (softCfg.height && softCfg.height.ideal) || 540 },
          frameRate: { ideal: Math.min(24, (softCfg.frameRate && softCfg.frameRate.ideal) || 24) }
        };
        const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

        // Instant visual feedback on whichever video surface currently displays self-camera
        const isSelfOnStage = !isGroupCall && isVideoSwapped;
        const flipTargetEl = isSelfOnStage ? remoteVideoEl : localPipEl;
        const flipVideoEl = isSelfOnStage ? remoteVideoEl : localVideoEl;
        const stageFlipFx = $("nb-call-stage-flip-fx");
        if (flipTargetEl) flipTargetEl.classList.add("is-flipping");
        if (isSelfOnStage && stageFlipFx) stageFlipFx.classList.add("is-active");
        if (btnFlipCam) btnFlipCam.classList.add("is-switching");
        if (isHardwareTorchOn) {
          await setHardwareTorch(false);
        }

        const oldTracks = localStream.getVideoTracks();
        const currentDevId = (oldTracks[0] && oldTracks[0].getSettings) ? (oldTracks[0].getSettings().deviceId || "") : "";
        let newCam = null;
        let releasedOld = false;

        const releaseOldTracks = async (waitMs = 95) => {
          if (releasedOld) return;
          releasedOld = true;
          oldTracks.forEach((ot) => {
            localStream.removeTrack(ot);
            try { ot.stop(); } catch {}
          });
          if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
        };

        const isAuxLensLabel = (lbl) => /macro|depth|tof|ir\b|infrared|mono|tele|wide|ultra|virtual|obs/i.test(lbl || "");

        const tryAcquire = async (constraints, requireDifferentDevice = true) => {
          try {
            const cand = await navigator.mediaDevices.getUserMedia(constraints);
            const ct = cand.getVideoTracks()[0];
            if (!ct) {
              cand.getTracks().forEach((t) => { try { t.stop(); } catch {} });
              return null;
            }
            const cid = ct.getSettings ? (ct.getSettings().deviceId || "") : "";
            const cFacing = ct.getSettings ? (ct.getSettings().facingMode || "") : "";
            const switchedOk = !requireDifferentDevice || !currentDevId || cid !== currentDevId || (cFacing && cFacing === nextFacing);
            if (switchedOk) return cand;
            cand.getTracks().forEach((t) => { try { t.stop(); } catch {} });
            return null;
          } catch {
            return null;
          }
        };

        try {
          if (isMobileUa) {
            // Mobile Android/iOS: release active camera track first with 95ms Camera2 HAL teardown grace
            // Use relaxedCfg (no crop-and-scale / no strict max fps) so rear sensor NEVER falls back to 4K/1080p!
            await releaseOldTracks(95);
            newCam =
              (await tryAcquire({ video: { facingMode: { exact: nextFacing }, ...relaxedCfg } }, true)) ||
              (await tryAcquire({ video: { facingMode: { ideal: nextFacing }, ...relaxedCfg } }, true)) ||
              (await tryAcquire({ video: { facingMode: { exact: nextFacing } } }, true));

            // Last-resort deviceId fallback only if facingMode didn't switch (filtering out macro/depth/IR/tele/wide sensors)
            if (!newCam) {
              await warmCameraDeviceCache(true);
              const vids = cameraDeviceCache.list || [];
              const primaryMatch = vids.find((d) =>
                d.deviceId !== currentDevId &&
                !isAuxLensLabel(d.label) &&
                (nextFacing === "environment" ? /back|rear|environment/i.test(d.label || "") : /front|user|selfie/i.test(d.label || ""))
              ) || vids.find((d) => d.deviceId !== currentDevId && !isAuxLensLabel(d.label));
              if (primaryMatch) {
                newCam =
                  (await tryAcquire({ video: { deviceId: { exact: primaryMatch.deviceId }, ...relaxedCfg } }, true)) ||
                  (await tryAcquire({ video: { deviceId: { exact: primaryMatch.deviceId } } }, true));
              }
            }
          } else {
            // Desktop: try direct facingMode or next non-auxiliary camera, releasing old track if busy
            await warmCameraDeviceCache(false);
            const vids = (cameraDeviceCache.list || []).filter((d) => !isAuxLensLabel(d.label));
            const curIdx = vids.findIndex((d) => d.deviceId === currentDevId);
            const nextDeskCam = vids.length > 1 ? vids[(curIdx + 1 + vids.length) % vids.length] : null;
            newCam = await tryAcquire({ video: { facingMode: { exact: nextFacing }, ...relaxedCfg } }, true);
            if (!newCam && nextDeskCam && nextDeskCam.deviceId !== currentDevId) {
              newCam = await tryAcquire({ video: { deviceId: { exact: nextDeskCam.deviceId }, ...relaxedCfg } }, true);
            }
            if (!newCam) {
              await releaseOldTracks(45);
              if (nextDeskCam && nextDeskCam.deviceId !== currentDevId) {
                newCam =
                  (await tryAcquire({ video: { deviceId: { exact: nextDeskCam.deviceId }, ...relaxedCfg } }, true)) ||
                  (await tryAcquire({ video: { deviceId: { exact: nextDeskCam.deviceId } } }, true));
              }
              if (!newCam) {
                newCam = await tryAcquire({ video: { facingMode: { ideal: nextFacing }, ...relaxedCfg } }, true);
              }
            }
          }

          // Safety restore if device only has 1 usable camera
          if (!newCam) {
            if (releasedOld) {
              newCam =
                (await tryAcquire({ video: { facingMode: { ideal: camFacingMode }, ...relaxedCfg } }, false)) ||
                (await tryAcquire({ video: true }, false));
            }
            showToast("Only one camera available on this device.");
          } else {
            const nt = newCam.getVideoTracks()[0];
            const actualFacing = (nt && nt.getSettings) ? (nt.getSettings().facingMode || "") : "";
            camFacingMode = (actualFacing === "environment" || actualFacing === "user") ? actualFacing : nextFacing;
            if (!releasedOld) {
              oldTracks.forEach((ot) => {
                localStream.removeTrack(ot);
                try { ot.stop(); } catch {}
              });
            }
          }

          const newTrack = newCam ? newCam.getVideoTracks()[0] : null;
          if (newTrack) {
            // Clamp oversized rear sensor captures (e.g. 1080p/4K) immediately so encoding/preview never lags
            try {
              const ns = newTrack.getSettings ? newTrack.getSettings() : null;
              if (ns && (Number(ns.width || 0) > 1280 || Number(ns.height || 0) > 1280 || Number(ns.frameRate || 0) > 30)) {
                await newTrack.applyConstraints(relaxedCfg).catch(() => {});
              }
            } catch {}
            newTrack.enabled = !isCamPaused;
            try {
              if ("contentHint" in newTrack) {
                newTrack.contentHint = getVideoPreset().deg === "maintain-framerate" ? "motion" : "";
              }
            } catch {}
            localStream.addTrack(newTrack);
            attachLocalVideoPreview(localStream);

            // Replace track on all active RTCPeerConnections in parallel (without stalling local preview)
            const swaps = [];
            if (pc) {
              const vs = pc.getSenders().find((s) => (s.track && s.track.kind === "video") || (s.dtmf === null && !s.track));
              if (vs) {
                swaps.push(vs.replaceTrack(newTrack).then(() => applyVideoSenderEncoding(vs, false)).catch(() => {}));
              }
            }
            for (const gpc of groupPeerPcs.values()) {
              const gvs = gpc.getSenders().find((s) => s.track && s.track.kind === "video");
              if (gvs) {
                swaps.push(gvs.replaceTrack(newTrack).then(() => applyVideoSenderEncoding(gvs, true)).catch(() => {}));
              }
            }
            Promise.all(swaps).catch(() => {});
          }

          // Smoothly finish flip animation right as the new frame actually paints (no black/gray flash)
          await new Promise((resolve) => {
            let done = false;
            const finish = () => { if (!done) { done = true; resolve(); } };
            if (flipVideoEl) {
              if (typeof flipVideoEl.requestVideoFrameCallback === "function") {
                try {
                  flipVideoEl.requestVideoFrameCallback(() => requestAnimationFrame(finish));
                } catch {
                  flipVideoEl.addEventListener("loadeddata", finish, { once: true });
                }
              } else {
                flipVideoEl.addEventListener("loadeddata", finish, { once: true });
              }
              if (flipVideoEl.paused) flipVideoEl.play().catch(() => {});
            }
            setTimeout(finish, 420);
          });
          syncCallUi();
        } catch {
          showToast("Could not switch camera on this device.");
        } finally {
          if (localPipEl) localPipEl.classList.remove("is-flipping");
          if (remoteVideoEl) remoteVideoEl.classList.remove("is-flipping");
          if (stageFlipFx) stageFlipFx.classList.remove("is-active");
          if (btnFlipCam) setTimeout(() => btnFlipCam.classList.remove("is-switching"), 160);
          isFlippingCam = false;
        }
      }
      if (btnFlipCam) {
        btnFlipCam.addEventListener("click", (e) => {
          e.stopPropagation();
          switchCameraSmoothly();
        });
      }

      // ---- Freely Draggable (Full Corners + HUD-Aware Shift), Resizable & 1-Tap Swappable Video PiP ----
      if (localPipEl) {
        let pipHudShiftTimer = 0;
        const getPipSizeBounds = () => {
          const minW = 74;
          const maxW = Math.max(132, Math.min(220, Math.round(window.innerWidth * 0.54)));
          return { minW, maxW };
        };
        const getLocalPipFullBounds = () => {
          const w = localPipEl.offsetWidth || localPipWidth || 112;
          const h = localPipEl.offsetHeight || Math.round(w * LOCAL_PIP_ASPECT);
          const minX = 8;
          const maxX = Math.max(minX, window.innerWidth - w - 8);
          const minY = 10;
          const maxY = Math.max(minY, window.innerHeight - h - 10);
          return { minX, maxX, minY, maxY };
        };
        const getLocalPipHudSafeBounds = () => {
          const full = getLocalPipFullBounds();
          const w = localPipEl.offsetWidth || localPipWidth || 112;
          const h = localPipEl.offsetHeight || Math.round(w * LOCAL_PIP_ASPECT);
          const topClear = 64;
          const bottomClear = callMode === "video" ? 132 : 96;
          const minY = Math.min(full.maxY, Math.max(full.minY, topClear));
          const maxY = Math.max(minY, Math.min(full.maxY, window.innerHeight - h - bottomClear));
          return { minX: full.minX, maxX: full.maxX, minY, maxY };
        };
        const placeLocalPipAt = (x, y, animate = false) => {
          if (animate) {
            localPipEl.classList.add("is-hud-shifting");
            clearTimeout(pipHudShiftTimer);
            pipHudShiftTimer = setTimeout(() => localPipEl.classList.remove("is-hud-shifting"), 290);
          } else {
            localPipEl.classList.remove("is-hud-shifting");
          }
          localPipEl.style.left = `${Math.round(x)}px`;
          localPipEl.style.top = `${Math.round(y)}px`;
          localPipEl.style.right = "auto";
          localPipEl.style.bottom = "auto";
        };
        const syncLocalPipHudPosition = (animate = true) => {
          if (!localPipEl) return;
          const full = getLocalPipFullBounds();
          const rx = Math.max(0, Math.min(1, Number(localPipNormPos.rx) || 0));
          const ry = Math.max(0, Math.min(1, Number(localPipNormPos.ry) || 0));
          const x = full.minX + rx * (full.maxX - full.minX);
          let y = full.minY + ry * (full.maxY - full.minY);
          if (!hudHidden) {
            const safe = getLocalPipHudSafeBounds();
            y = Math.min(safe.maxY, Math.max(safe.minY, y));
          }
          placeLocalPipAt(x, y, animate);
        };
        syncLocalPipHudPositionExternal = syncLocalPipHudPosition;

        const applyLocalPipPos = (x, y, persist = false) => {
          const b = getLocalPipFullBounds();
          const cx = Math.min(b.maxX, Math.max(b.minX, x));
          const cy = Math.min(b.maxY, Math.max(b.minY, y));
          placeLocalPipAt(cx, cy, false);
          localPipNormPos = {
            rx: b.maxX > b.minX ? (cx - b.minX) / (b.maxX - b.minX) : 1,
            ry: b.maxY > b.minY ? (cy - b.minY) / (b.maxY - b.minY) : 0
          };
          if (persist) {
            try { localStorage.setItem(LOCAL_PIP_POS_KEY, JSON.stringify(localPipNormPos)); } catch {}
          }
        };
        const applyLocalPipSize = (nextW, persist = false) => {
          const { minW, maxW } = getPipSizeBounds();
          const cw = Math.round(Math.min(maxW, Math.max(minW, Number(nextW) || 112)));
          const ch = Math.round(cw * LOCAL_PIP_ASPECT);
          localPipWidth = cw;
          localPipEl.style.setProperty("--nb-pip-w", `${cw}px`);
          localPipEl.style.setProperty("--nb-pip-h", `${ch}px`);
          // Scale paused circular avatar & pill badge proportionally so they NEVER overlap the thin border at any size
          const isCompact = cw <= 94;
          localPipEl.classList.toggle("is-compact-pip", isCompact);
          const avPx = Math.round(Math.max(28, Math.min(82, cw * 0.42)));
          const badgeFs = Math.round(Math.max(7.2, Math.min(12, cw * (isCompact ? 0.095 : 0.08))) * 10) / 10;
          const badgePx = Math.round(Math.max(4, Math.min(10, cw * 0.062)));
          const badgeIco = Math.round(Math.max(8, Math.min(11, cw * 0.085)));
          localPipEl.style.setProperty("--nb-pip-av", `${avPx}px`);
          localPipEl.style.setProperty("--nb-pip-badge-fs", `${badgeFs}px`);
          localPipEl.style.setProperty("--nb-pip-badge-px", `${badgePx}px`);
          localPipEl.style.setProperty("--nb-pip-badge-ico", `${badgeIco}px`);
          localPipEl.style.setProperty("--nb-pip-badge-gap", isCompact ? "2px" : "4px");
          localPipEl.style.borderRadius = `${Math.max(14, Math.min(24, Math.round(cw * 0.175)))}px`;
          if (persist) {
            try { localStorage.setItem(LOCAL_PIP_SIZE_KEY, String(cw)); } catch {}
          }
          // Re-clamp position so enlarging never pushes the PiP outside the screen
          if (!localPipEl.classList.contains("hidden")) {
            syncLocalPipHudPosition(false);
          }
        };
        applyLocalPipSizeExternal = applyLocalPipSize;
        const restoreLocalPipPos = () => {
          applyLocalPipSize(localPipWidth, false, false);
          let saved = null;
          try { saved = JSON.parse(localStorage.getItem(LOCAL_PIP_POS_KEY) || "null"); } catch {}
          if (saved && typeof saved.rx === "number" && typeof saved.ry === "number") {
            localPipNormPos = {
              rx: Math.max(0, Math.min(1, saved.rx)),
              ry: Math.max(0, Math.min(1, saved.ry))
            };
          } else {
            localPipNormPos = { rx: 1, ry: 0 };
          }
          syncLocalPipHudPosition(false);
        };
        restoreLocalPipPos();
        window.addEventListener("resize", () => {
          if (!localPipEl.classList.contains("hidden")) {
            applyLocalPipSize(localPipWidth, false, false);
            syncLocalPipHudPosition(false);
          }
        });

        // Smooth Corner Drag-to-Resize Handle
        if (pipResizeHandle) {
          let rszActive = false, rszPtrId = null, rszStartX = 0, rszStartY = 0, rszOrigW = 112;
          pipResizeHandle.addEventListener("pointerdown", (e) => {
            e.stopPropagation();
            if (e.button !== undefined && e.button !== 0) return;
            rszActive = true;
            rszPtrId = e.pointerId;
            rszStartX = e.clientX;
            rszStartY = e.clientY;
            rszOrigW = localPipEl.offsetWidth || localPipWidth || 112;
            localPipEl.classList.add("is-resizing");
            try { pipResizeHandle.setPointerCapture(e.pointerId); } catch {}
          });
          pipResizeHandle.addEventListener("pointermove", (e) => {
            if (!rszActive || e.pointerId !== rszPtrId) return;
            e.stopPropagation();
            const dx = e.clientX - rszStartX;
            const dy = (e.clientY - rszStartY) / LOCAL_PIP_ASPECT;
            const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            applyLocalPipSize(rszOrigW + delta, false, false);
          });
          const endPipResize = (e) => {
            if (!rszActive || (e && rszPtrId !== null && e.pointerId !== rszPtrId)) return;
            if (e) e.stopPropagation();
            rszActive = false;
            rszPtrId = null;
            localPipEl.classList.remove("is-resizing");
            try { if (e) pipResizeHandle.releasePointerCapture(e.pointerId); } catch {}
            applyLocalPipSize(localPipWidth, true, true);
            syncLocalPipHudPosition(true);
          };
          pipResizeHandle.addEventListener("pointerup", endPipResize);
          pipResizeHandle.addEventListener("pointercancel", endPipResize);
          pipResizeHandle.addEventListener("click", (e) => e.stopPropagation());
        }

        // Single-finger Drag + Two-finger Pinch-to-Resize + 1-Tap Main/PiP Swap
        let pipDrag = false, pipDragMoved = false, pipHadPinch = false;
        let pipPtrId = null, pipStartX = 0, pipStartY = 0, pipOrigL = 0, pipOrigT = 0;
        const activePipPointers = new Map();
        let pinchStartDist = 0, pinchOrigW = 112;

        localPipEl.addEventListener("pointerdown", (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          if (pipResizeHandle && (e.target === pipResizeHandle || pipResizeHandle.contains(e.target))) return;
          activePipPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePipPointers.size === 2) {
            pipDrag = false;
            pipDragMoved = true;
            pipHadPinch = true;
            pipPtrId = null;
            localPipEl.classList.remove("is-dragging");
            localPipEl.classList.add("is-resizing");
            const pts = Array.from(activePipPointers.values());
            pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
            pinchOrigW = localPipEl.offsetWidth || localPipWidth || 112;
            try { localPipEl.setPointerCapture(e.pointerId); } catch {}
            return;
          }
          pipDrag = true;
          pipDragMoved = false;
          pipHadPinch = false;
          pipPtrId = e.pointerId;
          const rect = localPipEl.getBoundingClientRect();
          pipStartX = e.clientX;
          pipStartY = e.clientY;
          pipOrigL = rect.left;
          pipOrigT = rect.top;
          localPipEl.classList.remove("is-hud-shifting");
          localPipEl.classList.add("is-dragging");
          try { localPipEl.setPointerCapture(e.pointerId); } catch {}
        });
        localPipEl.addEventListener("pointermove", (e) => {
          if (activePipPointers.has(e.pointerId)) {
            activePipPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }
          if (activePipPointers.size === 2 && pinchStartDist > 0) {
            const pts = Array.from(activePipPointers.values());
            const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            applyLocalPipSize(pinchOrigW * (curDist / pinchStartDist), false, false);
            return;
          }
          if (!pipDrag || e.pointerId !== pipPtrId) return;
          const dx = e.clientX - pipStartX;
          const dy = e.clientY - pipStartY;
          if (!pipDragMoved && Math.hypot(dx, dy) >= 7) {
            pipDragMoved = true;
          }
          if (pipDragMoved) {
            applyLocalPipPos(pipOrigL + dx, pipOrigT + dy, false);
          }
        });
        const endPipDrag = (e, cancelled = false) => {
          if (e) activePipPointers.delete(e.pointerId);
          if (pinchStartDist > 0 && activePipPointers.size < 2) {
            pinchStartDist = 0;
            localPipEl.classList.remove("is-resizing");
            applyLocalPipSize(localPipWidth, true, true);
            syncLocalPipHudPosition(true);
          }
          if (!pipDrag || (e && pipPtrId !== null && e.pointerId !== pipPtrId)) return;
          const wasDrag = pipDragMoved;
          const wasPinch = pipHadPinch;
          pipDrag = false;
          pipPtrId = null;
          localPipEl.classList.remove("is-dragging");
          try { if (e) localPipEl.releasePointerCapture(e.pointerId); } catch {}
          if (wasDrag) {
            const rect = localPipEl.getBoundingClientRect();
            applyLocalPipPos(rect.left, rect.top, true);
            // If HUD is visible and user dropped PiP in the HUD zone, gently clear the HUD;
            // when HUD later hides, it glides right back into the exact corner they placed it!
            if (!hudHidden) syncLocalPipHudPosition(true);
          } else if (!cancelled && !wasPinch && !isGroupCall && callMode === "video" && callState !== "idle") {
            // 1-Tap on PiP cleanly swaps Main full-screen video <-> PiP video!
            isVideoSwapped = !isVideoSwapped;
            syncCallUi();
          }
        };
        localPipEl.addEventListener("pointerup", (e) => endPipDrag(e, false));
        localPipEl.addEventListener("pointercancel", (e) => endPipDrag(e, true));
      }
      let snapSavedTimer = 0;
      let isSnapBusy = false;
      function captureCleanCallSnapshot() {
        if (isSnapBusy || callMode !== "video" || callState === "idle") return;
        isSnapBusy = true;
        const releaseBusyTimer = setTimeout(() => { isSnapBusy = false; }, 2200);

        const finishBusy = () => {
          clearTimeout(releaseBusyTimer);
          setTimeout(() => { isSnapBusy = false; }, 350);
        };

        // Briefly pause recording canvas writes while taking snapshot so GPU pipeline never stalls
        if (isRecActive) {
          recSnapPauseUntil = performance.now() + 220;
        }

        const saveBlobToDownloads = (blob, tmpCanvas) => {
          if (tmpCanvas) {
            try { tmpCanvas.width = 0; tmpCanvas.height = 0; } catch {}
          }
          if (!blob) {
            finishBusy();
            if (typeof showToast === "function") showToast("Could not save snapshot");
            return;
          }
          let blobUrl = "";
          try {
            blobUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = buildCallSnapshotFilename(Date.now());
            a.rel = "noopener";
            document.body.appendChild(a);
            a.click();
            a.remove();
            const urlToRevoke = blobUrl;
            blobUrl = "";
            setTimeout(() => { try { URL.revokeObjectURL(urlToRevoke); } catch {} }, 10000);
            if (btnCallSnap) {
              btnCallSnap.classList.add("is-saved");
              clearTimeout(snapSavedTimer);
              snapSavedTimer = setTimeout(() => btnCallSnap.classList.remove("is-saved"), 900);
            }
            triggerCallSaveIndicator();
          } catch {
            if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch {} }
            if (typeof showToast === "function") showToast("Could not save snapshot");
          } finally {
            finishBusy();
          }
        };

        // Fast zero-contention path when video recording is active: read directly from already-composited recording canvas via async toBlob
        if (isRecActive && activeRecCanvas && activeRecCanvas.width > 0 && activeRecCanvas.height > 0 && typeof activeRecCanvas.toBlob === "function") {
          try {
            activeRecCanvas.toBlob((blob) => saveBlobToDownloads(blob, null), "image/jpeg", 0.90);
            return;
          } catch {}
        }

        const isMin = miniPill && !miniPill.classList.contains("hidden");
        const stageRem = (!isGroupCall && isVideoSwapped) ? localVideoEl : remoteVideoEl;
        const stageLoc = (!isGroupCall && isVideoSwapped) ? remoteVideoEl : localVideoEl;
        const activeRemote = (isMin && miniRemoteVideoEl && miniRemoteVideoEl.videoWidth) ? miniRemoteVideoEl : stageRem;
        const activeLocal = (isMin && miniLocalVideoEl && miniLocalVideoEl.videoWidth) ? miniLocalVideoEl : stageLoc;
        const groupVids = (isGroupCall && groupVideoGridEl)
          ? Array.from(groupVideoGridEl.querySelectorAll(".nb-call-grp-tile:not(.is-paused) video")).filter((v) => v.videoWidth > 0 && v.videoHeight > 0)
          : [];

        let cw = 0, ch = 0;
        if (groupVids.length > 0) {
          cw = 720;
          ch = 960;
        } else if (isRemoteCamPaused) {
          cw = 720;
          ch = 1280;
        } else {
          const primaryVid = (activeRemote && activeRemote.videoWidth > 0) ? activeRemote
            : ((activeLocal && !isCamPaused && activeLocal.videoWidth > 0) ? activeLocal : null);
          if (!primaryVid) {
            finishBusy();
            if (typeof showToast === "function") showToast("No live video frame yet");
            return;
          }
          cw = primaryVid.videoWidth;
          ch = primaryVid.videoHeight;
          const longEdge = Math.max(cw, ch);
          if (longEdge > 1280) {
            const s = 1280 / longEdge;
            cw = Math.round(cw * s);
            ch = Math.round(ch * s);
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(320, cw);
        canvas.height = Math.max(320, ch);
        const ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
        if (!ctx) {
          finishBusy();
          return;
        }
        ctx.imageSmoothingEnabled = true;
        try { ctx.imageSmoothingQuality = "medium"; } catch {}
        ctx.fillStyle = "#08121f";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (groupVids.length > 0) {
          const cols = groupVids.length === 1 ? 1 : 2;
          const rows = Math.ceil(groupVids.length / cols);
          const cellW = Math.floor(canvas.width / cols);
          const cellH = Math.floor(canvas.height / rows);
          groupVids.forEach((v, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            drawCoverVideo(ctx, v, col * cellW, row * cellH, cellW, cellH, false);
          });
        } else {
          let drewRemote = false;
          if (isRemoteCamPaused) {
            const peerLabel = (peerInfo && (peerInfo.nickname || peerInfo.displayName || peerInfo.username)) || "Friend";
            drawRemotePausedCanvasCard(ctx, canvas.width, canvas.height, peerLabel, null);
            drewRemote = true;
          } else {
            drewRemote = drawCoverVideo(ctx, activeRemote, 0, 0, canvas.width, canvas.height, false);
          }
          if (!drewRemote && activeLocal && !isCamPaused) {
            drawCoverVideo(ctx, activeLocal, 0, 0, canvas.width, canvas.height, camFacingMode === "user");
          } else if (drewRemote && activeLocal && !isCamPaused && activeLocal.videoWidth > 0) {
            const pipFrac = Math.max(0.18, Math.min(0.36, (localPipWidth / 112) * 0.255));
            const pw = Math.round(Math.min(canvas.width, canvas.height) * pipFrac);
            const ph = Math.round(pw * LOCAL_PIP_ASPECT);
            const padX = Math.round(canvas.width * 0.032);
            const padY = Math.round(canvas.height * 0.032);
            const rx = Math.max(0, Math.min(1, Number(localPipNormPos.rx) || 0));
            const ry = Math.max(0, Math.min(1, Number(localPipNormPos.ry) || 0));
            const px = Math.round(padX + rx * Math.max(0, canvas.width - pw - padX * 2));
            const py = Math.round(padY + ry * Math.max(0, canvas.height - ph - padY * 2));
            const r = Math.max(10, Math.round(pw * 0.13));
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(px + r, py);
            ctx.arcTo(px + pw, py, px + pw, py + ph, r);
            ctx.arcTo(px + pw, py + ph, px, py + ph, r);
            ctx.arcTo(px, py + ph, px, py, r);
            ctx.arcTo(px, py, px + pw, py, r);
            ctx.closePath();
            ctx.clip();
            drawCoverVideo(ctx, activeLocal, px, py, pw, ph, camFacingMode === "user");
            ctx.restore();
            ctx.strokeStyle = "rgba(255,255,255,0.46)";
            ctx.lineWidth = Math.max(2, Math.round(pw * 0.016));
            ctx.beginPath();
            ctx.moveTo(px + r, py);
            ctx.arcTo(px + pw, py, px + pw, py + ph, r);
            ctx.arcTo(px + pw, py + ph, px, py + ph, r);
            ctx.arcTo(px, py + ph, px, py, r);
            ctx.arcTo(px, py, px + pw, py, r);
            ctx.closePath();
            ctx.stroke();
          }
        }

        // Async off-main-thread JPEG encoding (zero UI freeze / zero GPU pipeline deadlock!)
        if (typeof canvas.toBlob === "function") {
          try {
            canvas.toBlob((blob) => saveBlobToDownloads(blob, canvas), "image/jpeg", 0.90);
            return;
          } catch {}
        }
        try {
          const dataUrl = canvas.toDataURL("image/jpeg", 0.90);
          const binStr = atob(dataUrl.split(",")[1]);
          const bytes = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
          saveBlobToDownloads(new Blob([bytes], { type: "image/jpeg" }), canvas);
        } catch {
          try { canvas.width = 0; canvas.height = 0; } catch {}
          finishBusy();
          if (typeof showToast === "function") showToast("Could not save snapshot");
        }
      }
      if (btnCallSnap) {
        btnCallSnap.addEventListener("click", (e) => {
          e.stopPropagation();
          captureCleanCallSnapshot();
        });
      }
      // ---- Pro Studio Flash Popover & Real Rear LED Torch ----
      if (btnCallFlash && callFlashMenu) {
        btnCallFlash.addEventListener("click", (e) => {
          e.stopPropagation();
          if (callQualityMenu) callQualityMenu.classList.add("hidden");
          callFlashMenu.classList.toggle("hidden");
        });
        callFlashMenu.addEventListener("click", (e) => e.stopPropagation());
        callFlashMenu.querySelectorAll("[data-flash-tone]").forEach((toneBtn) => {
          toneBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const toneKey = toneBtn.getAttribute("data-flash-tone") || "off";
            if (isHardwareTorchOn && toneKey !== "off") {
              await setHardwareTorch(false);
            }
            callFlashTone = CALL_FLASH_TONES[toneKey] ? toneKey : "off";
            syncCallFlashUi();
          });
        });
        if (callFlashRange) {
          callFlashRange.addEventListener("input", (e) => {
            e.stopPropagation();
            callFlashBrightness = Math.max(35, Math.min(100, Number(callFlashRange.value) || 85));
            if (callFlashTone === "off" && !isHardwareTorchOn) {
              callFlashTone = "warm";
            }
            persistFlashPref();
            syncCallFlashUi();
          });
        }
        if (btnCallTorch) {
          btnCallTorch.addEventListener("click", async (e) => {
            e.stopPropagation();
            if (isCamPaused) {
              showToast("Resume camera first to use Rear LED Torch.");
              return;
            }
            if (!hasHardwareTorch) {
              const vt = localStream ? localStream.getVideoTracks()[0] : null;
              checkTrackTorchSupport(vt);
            }
            const nextState = !isHardwareTorchOn;
            const ok = await setHardwareTorch(nextState);
            if (!ok && nextState) {
              showToast("Hardware LED torch not supported on this lens/browser — using Studio Screen Light.");
              callFlashTone = "max";
              syncCallFlashUi();
            } else {
              if (nextState) callFlashTone = "off";
              syncCallFlashUi();
              showToast(nextState ? "Rear LED Torch ON" : "Rear LED Torch OFF");
            }
          });
        }
        document.addEventListener("pointerdown", (e) => {
          if (callFlashMenu.classList.contains("hidden")) return;
          if (callFlashMenu.contains(e.target) || btnCallFlash.contains(e.target)) return;
          callFlashMenu.classList.add("hidden");
        });
      }
      if (btnCallQuality && callQualityMenu) {
        btnCallQuality.addEventListener("click", (e) => {
          e.stopPropagation();
          if (callFlashMenu) callFlashMenu.classList.add("hidden");
          callQualityMenu.classList.toggle("hidden");
        });
        callQualityMenu.querySelectorAll("[data-vid-q]").forEach((optBtn) => {
          optBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const key = optBtn.getAttribute("data-vid-q");
            callQualityMenu.classList.add("hidden");
            if (key) applyVideoQualityPreset(key);
          });
        });
        document.addEventListener("pointerdown", (e) => {
          if (callQualityMenu.classList.contains("hidden")) return;
          if (callQualityMenu.contains(e.target) || btnCallQuality.contains(e.target)) return;
          callQualityMenu.classList.add("hidden");
        });
      }
      if (btnRoomJoin) {
        btnRoomJoin.addEventListener("click", () => {
          if (state.activeChatUid) openOrJoinVoiceRoom(state.activeChatUid);
        });
      }
      if (btnHangup) btnHangup.addEventListener("click", () => leaveVoiceRoom(true, "Left Voice Room."));
      const BUBBLE_POS_KEY = "nb_call_bubble_pos_v1";
      const VID_PIP_POS_KEY = "nb_call_vid_pip_pos_v1";
      function clampBubblePos(x, y) {
        const isVidPip = callMode === "video";
        const w = isVidPip ? 118 : 54;
        const h = isVidPip ? 168 : 92;
        const pad = 10;
        const maxX = Math.max(pad, window.innerWidth - w - pad);
        const maxY = Math.max(pad, window.innerHeight - h - pad);
        return {
          x: Math.min(maxX, Math.max(pad, x)),
          y: Math.min(maxY, Math.max(pad, y))
        };
      }
      function hideMiniActions() {
        if (miniActions) miniActions.classList.add("hidden");
      }
      function positionMiniActions() {
        if (!miniPill || !miniActions) return;
        const rect = miniPill.getBoundingClientRect();
        const isVidPip = callMode === "video";
        miniActions.classList.toggle("is-video-dock", isVidPip);
        const actW = isVidPip ? (miniActions.offsetWidth || 118) : Math.max(miniActions.offsetWidth || 0, 96);
        const actH = isVidPip ? (miniActions.offsetHeight || 82) : Math.max(miniActions.offsetHeight || 0, 44);
        let ax, ay;
        if (isVidPip) {
          ax = rect.left + (rect.width - actW) / 2;
          ax = Math.max(8, Math.min(window.innerWidth - actW - 8, ax));
          const placeBelow = (rect.bottom + actH + 12 <= window.innerHeight);
          miniActions.classList.toggle("is-above", !placeBelow);
          ay = placeBelow ? rect.bottom + 6 : rect.top - actH - 6;
          ay = Math.max(8, Math.min(window.innerHeight - actH - 8, ay));
        } else {
          miniActions.classList.remove("is-above");
          ax = (rect.left > window.innerWidth / 2)
            ? rect.left - actW - 10
            : rect.right + 10;
          ax = Math.max(10, Math.min(window.innerWidth - actW - 10, ax));
          ay = rect.top + (rect.height - actH) / 2;
          ay = Math.max(10, Math.min(window.innerHeight - actH - 10, ay));
        }
        miniActions.style.left = `${Math.round(ax)}px`;
        miniActions.style.top = `${Math.round(ay)}px`;
      }
      function openFullCallFromBubble() {
        hideMiniActions();
        miniPill.classList.add("hidden");
        syncMiniVideoStreams();
        overlay.classList.remove("hidden");
        if (callMode === "video") {
          if (remoteVideoEl && remoteVideoEl.srcObject) remoteVideoEl.play().catch(() => {});
          if (localVideoEl && localVideoEl.srcObject) localVideoEl.play().catch(() => {});
        }
      }
      let bubbleCurX = 0;
      let bubbleCurY = 96;
      let bubbleSettleTimer = 0;
      function applyBubblePos(x, y, persist = false, animate = false) {
        if (!miniPill) return;
        const pos = clampBubblePos(x, y);
        bubbleCurX = Math.round(pos.x);
        bubbleCurY = Math.round(pos.y);
        if (animate) {
          miniPill.classList.add("is-settling");
          clearTimeout(bubbleSettleTimer);
          bubbleSettleTimer = setTimeout(() => miniPill.classList.remove("is-settling"), 360);
        } else {
          miniPill.classList.remove("is-settling");
        }
        miniPill.style.setProperty("--nb-mini-x", `${bubbleCurX}px`);
        miniPill.style.setProperty("--nb-mini-y", `${bubbleCurY}px`);
        if (persist) {
          const key = callMode === "video" ? VID_PIP_POS_KEY : BUBBLE_POS_KEY;
          try { localStorage.setItem(key, JSON.stringify({ x: bubbleCurX, y: bubbleCurY })); } catch {}
        }
      }
      function restoreBubblePos() {
        if (!miniPill) return;
        const isVidPip = callMode === "video";
        const key = isVidPip ? VID_PIP_POS_KEY : BUBBLE_POS_KEY;
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(key) || "null"); } catch {}
        if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
          applyBubblePos(saved.x, saved.y, false, false);
        } else {
          applyBubblePos(window.innerWidth - (isVidPip ? 130 : 74), isVidPip ? 88 : 92, false, false);
        }
      }
      if (miniPill) {
        let dragActive = false;
        let dragMoved = false;
        let dragPointerId = null;
        let startClientX = 0, startClientY = 0;
        let startLeft = 0, startTop = 0;
        let dragMaxX = 0, dragMaxY = 0;
        let dragPendingX = 0, dragPendingY = 0;
        let dragRafId = 0;
        let tapCount = 0;
        let tapResetTimer = 0;

        miniPill.addEventListener("pointerdown", (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          dragActive = true;
          dragMoved = false;
          dragPointerId = e.pointerId;
          clearTimeout(bubbleSettleTimer);
          miniPill.classList.remove("is-settling");
          const isVidPip = callMode === "video";
          const bw = isVidPip ? 118 : 54;
          const bh = isVidPip ? 168 : 92;
          dragMaxX = Math.max(10, window.innerWidth - bw - 10);
          dragMaxY = Math.max(10, window.innerHeight - bh - 10);
          startClientX = e.clientX;
          startClientY = e.clientY;
          startLeft = bubbleCurX;
          startTop = bubbleCurY;
          dragPendingX = bubbleCurX;
          dragPendingY = bubbleCurY;
          miniPill.classList.add("is-dragging");
          try { miniPill.setPointerCapture(e.pointerId); } catch {}
        });

        miniPill.addEventListener("pointermove", (e) => {
          if (!dragActive || e.pointerId !== dragPointerId) return;
          const dx = e.clientX - startClientX;
          const dy = e.clientY - startClientY;
          if (!dragMoved && Math.hypot(dx, dy) >= 6) {
            dragMoved = true;
            hideMiniActions();
          }
          if (dragMoved) {
            dragPendingX = Math.min(dragMaxX, Math.max(10, startLeft + dx));
            dragPendingY = Math.min(dragMaxY, Math.max(10, startTop + dy));
            if (!dragRafId) {
              dragRafId = requestAnimationFrame(() => {
                dragRafId = 0;
                bubbleCurX = Math.round(dragPendingX);
                bubbleCurY = Math.round(dragPendingY);
                miniPill.style.setProperty("--nb-mini-x", `${bubbleCurX}px`);
                miniPill.style.setProperty("--nb-mini-y", `${bubbleCurY}px`);
              });
            }
          }
        });

        const finishBubbleDrag = (e, cancelled) => {
          if (!dragActive || (e && dragPointerId !== null && e.pointerId !== dragPointerId)) return;
          const wasDrag = dragMoved;
          dragActive = false;
          dragPointerId = null;
          if (dragRafId) {
            cancelAnimationFrame(dragRafId);
            dragRafId = 0;
          }
          miniPill.classList.remove("is-dragging");
          try { if (e) miniPill.releasePointerCapture(e.pointerId); } catch {}
          if (wasDrag) {
            // Gentle magnetic edge snap on horizontal axis for native PiP feel
            const snapX = (dragPendingX + (callMode === "video" ? 59 : 27) < window.innerWidth / 2)
              ? 10
              : dragMaxX;
            applyBubblePos(snapX, dragPendingY, true, true);
          } else if (!cancelled) {
            tapCount += 1;
            clearTimeout(tapResetTimer);
            if (tapCount >= 3) {
              tapCount = 0;
              openFullCallFromBubble();
              return;
            }
            if (miniActions) {
              if (tapCount === 1) {
                const isHidden = miniActions.classList.contains("hidden");
                if (isHidden) {
                  miniActions.classList.remove("hidden");
                  positionMiniActions();
                } else {
                  hideMiniActions();
                }
              }
            }
            tapResetTimer = setTimeout(() => { tapCount = 0; }, 520);
          }
        };

        miniPill.addEventListener("pointerup", (e) => finishBubbleDrag(e, false));
        miniPill.addEventListener("pointercancel", (e) => finishBubbleDrag(e, true));
        miniPill.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openFullCallFromBubble();
          }
        });
        document.addEventListener("pointerdown", (e) => {
          if (!miniActions || miniActions.classList.contains("hidden")) return;
          if (miniActions.contains(e.target) || miniPill.contains(e.target)) return;
          hideMiniActions();
        });
        window.addEventListener("resize", () => {
          if (!miniPill.classList.contains("hidden")) {
            applyBubblePos(bubbleCurX, bubbleCurY, false, false);
            if (miniActions && !miniActions.classList.contains("hidden")) positionMiniActions();
          }
        });
      }
      if (btnMiniExpand) {
        btnMiniExpand.addEventListener("click", (e) => {
          e.stopPropagation();
          openFullCallFromBubble();
        });
      }
      if (btnMiniMute) {
        btnMiniMute.addEventListener("click", (e) => {
          e.stopPropagation();
          if (btnMute) btnMute.click();
        });
      }
      if (btnMiniCam) {
        btnMiniCam.addEventListener("click", (e) => {
          e.stopPropagation();
          if (btnCam) btnCam.click();
        });
      }
      if (btnMiniEnd) {
        btnMiniEnd.addEventListener("click", (e) => {
          e.stopPropagation();
          hideMiniActions();
          leaveVoiceRoom(true, "Left Voice Room.");
        });
      }
      if (btnMinimize) {
        btnMinimize.addEventListener("click", () => {
          if (callState === "idle") return;
          overlay.classList.add("hidden");
          if (callMode === "video") {
            try { if (remoteVideoEl) remoteVideoEl.pause(); } catch {}
            try { if (localVideoEl) localVideoEl.pause(); } catch {}
          }
          restoreBubblePos();
          miniPill.classList.remove("hidden");
          syncMiniVideoStreams();
        });
      }
      if (btnMute) {
        btnMute.addEventListener("click", () => {
          if (!localStream) return;
          isMuted = !isMuted;
          localStream.getAudioTracks().forEach((t) => { t.enabled = !isMuted; });
          if (aecProcessedStream) {
            aecProcessedStream.getAudioTracks().forEach((t) => { t.enabled = !isMuted; });
          }
          if (aecTxGain && aecDspCtx) {
            aecTxGain.gain.setTargetAtTime(isMuted ? 0 : 1.0, aecDspCtx.currentTime, 0.015);
          }
          syncCallUi();
        });
      }
      if (btnSpeaker) {
        btnSpeaker.addEventListener("click", () => {
          setupSpeakerBoost(!isBoosted);
          for (const ael of groupPeerAudioEls.values()) {
            try { ael.volume = isBoosted ? 1.0 : 0.38; } catch {}
          }
        });
      }
      function hideRecModeMenu() {
        if (recMenu) recMenu.classList.add("hidden");
      }
      function requestCallRecordingWithMode(audioOnlyMode) {
        hideRecModeMenu();
        recAudioOnlyPref = Boolean(audioOnlyMode);
        if (callState !== "active") {
          showToast("Wait for the other person to join first.");
          return;
        }
        if (isRecActive || isRecWaiting) return;
        isRecWaiting = true;
        if (recConsentTimer) { clearTimeout(recConsentTimer); recConsentTimer = 0; }
        syncCallUi();
        if (isGroupCall) {
          isRecWaiting = false;
          startLocalRecordingSession(true, recAudioOnlyPref);
          return;
        }
        sendCallSignal(peerUid, {
          type: "call_rec_request",
          callId: activeRoomId,
          audioOnly: recAudioOnlyPref
        });
        showToast("Waiting for permission from the other side... (tap Record again to cancel)");
        recConsentTimer = setTimeout(() => {
          recConsentTimer = 0;
          if (isRecWaiting && !isRecActive) {
            isRecWaiting = false;
            syncCallUi();
            showToast("Recording request timed out — no response.");
          }
        }, 25000);
      }

      if (btnRecord) {
        btnRecord.addEventListener("click", (e) => {
          e.stopPropagation();
          if (callState !== "active") {
            showToast("Wait for the other person to join the Voice Room first.");
            return;
          }
          if (isRecActive) {
            hideRecModeMenu();
            stopLocalRecordingSession(true);
            return;
          }
          if (!isCallRecordingAllowedBySetting()) {
            showToast("Enable 'Allow Call Recording' in Settings first.");
            return;
          }
          if (isRecWaiting) {
            // Tap again while waiting cancels the pending request cleanly
            isRecWaiting = false;
            if (recConsentTimer) { clearTimeout(recConsentTimer); recConsentTimer = 0; }
            syncCallUi();
            showToast("Recording request cancelled.");
            return;
          }
          // On video calls, let user choose Video+Audio OR Ultra-Light Audio Only (ideal for low-RAM phones)
          if (callMode === "video" && recMenu) {
            recMenu.classList.toggle("hidden");
            return;
          }
          requestCallRecordingWithMode(true);
        });
      }
      if (btnRecModeVideo) {
        btnRecModeVideo.addEventListener("click", (e) => {
          e.stopPropagation();
          requestCallRecordingWithMode(false);
        });
      }
      if (btnRecModeAudio) {
        btnRecModeAudio.addEventListener("click", (e) => {
          e.stopPropagation();
          requestCallRecordingWithMode(true);
        });
      }
      if (btnRecPause) {
        btnRecPause.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!isRecActive) return;
          if (recMp3Active || recMp4Active) {
            if (!recPaused) {
              recPaused = true;
              recPausedAt = Date.now();
              syncRecPauseUi();
              showToast("Recording paused");
            } else {
              if (recPausedAt > 0) {
                recPausedAccumMs += (Date.now() - recPausedAt);
                recPausedAt = 0;
              }
              recPaused = false;
              syncRecPauseUi();
              showToast("Recording resumed");
            }
            return;
          }
          if (!recMediaRecorder) return;
          try {
            if (!recPaused && recMediaRecorder.state === "recording" && typeof recMediaRecorder.pause === "function") {
              recMediaRecorder.pause();
              recPaused = true;
              recPausedAt = Date.now();
              syncRecPauseUi();
              showToast("Recording paused");
            } else if (recPaused && recMediaRecorder.state === "paused" && typeof recMediaRecorder.resume === "function") {
              recMediaRecorder.resume();
              if (recPausedAt > 0) {
                recPausedAccumMs += (Date.now() - recPausedAt);
                recPausedAt = 0;
              }
              recPaused = false;
              syncRecPauseUi();
              showToast("Recording resumed");
            }
          } catch {
            showToast("Pause/Resume not supported on this browser.");
          }
        });
      }
      if (btnRecAllow) {
        btnRecAllow.addEventListener("click", () => {
          recPrompt.classList.add("hidden");
          sendCallSignal(peerUid, { type: "call_rec_response", callId: activeRoomId, allowed: true });
          startLocalRecordingSession(false);
        });
      }
      if (btnRecDecline) {
        btnRecDecline.addEventListener("click", () => {
          recPrompt.classList.add("hidden");
          sendCallSignal(peerUid, { type: "call_rec_response", callId: activeRoomId, allowed: false, reason: "declined" });
          showToast("Call recording declined.");
        });
      }
      // Close Record Mode menu on outside click
      document.addEventListener("pointerdown", (e) => {
        if (!recMenu || recMenu.classList.contains("hidden")) return;
        if (recMenu.contains(e.target) || (btnRecord && btnRecord.contains(e.target))) return;
        hideRecModeMenu();
      });
      // Cinema Mode: tap full-screen video background in video call to cleanly toggle HUD
      if (overlay) {
        overlay.addEventListener("click", (e) => {
          const mainPausedNow = (!isGroupCall && isVideoSwapped) ? isCamPaused : isRemoteCamPaused;
          if (callMode !== "video" || callState !== "active" || mainPausedNow) return;
          const t = e.target;
          if (!t) return;
          if (
            t.closest(".nb-call-top-bar") ||
            t.closest(".nb-call-bottom-wrap") ||
            t.closest(".nb-call-local-pip") ||
            t.closest(".nb-call-quality-wrap") ||
            t.closest(".nb-call-flash-wrap") ||
            t.closest("button")
          ) return;
          setHudHidden(!hudHidden, true);
        });
      }

      function syncCallHeaderButton(contact) {
        if (!btnStartCall) return;
        const isGrp = Boolean(contact && (contact.isGroup || String(contact.uid || "").startsWith("grp_")));
        const canCall = Boolean(
          contact &&
          contact.uid !== SAVED_CHAT_UID &&
          contact.uid !== "__ny2027_official__" &&
          !contact.blocked &&
          !contact.deletedAccount &&
          (isGrp || isContactAccepted(contact))
        );
        btnStartCall.classList.toggle("hidden", !canCall);
        syncVoiceRoomBarForChat(contact ? contact.uid : null);
      }

      // Run crash recovery for any call log or recording interrupted by an app crash
      setTimeout(() => {
        recoverCrashedCallLog().catch(() => {});
        checkCrashedRecordingRecovery().catch(() => {});
      }, 1500);

      window.NiribiliCall = {
        openOrJoinVoiceRoom,
        handleSignal,
        syncCallHeaderButton,
        leaveVoiceRoom,
        hasOpenRoom,
        getMyRoomPresence,
        syncPeerPresenceRoom
      };
}
