// Niribili UI Features (Custom Theme Studio, User Badges, Seen Status, Smart Drafts, Word Effects, Scheduled Messages)
export function initNiribiliUiFeatures(deps) {
  const {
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
  } = deps;

    // Dedicated Full-Screen Custom Theme Studio (Inside <script type="module"> so state, db, showToast are in scope)
    (function initCustomThemeStudio() {
      const page = document.getElementById("custom-theme-page");
      const btnOpen = document.getElementById("btn-open-custom-theme-page");
      if (!page || !btnOpen) return;

      const btnBack = document.getElementById("cts-btn-back");
      const btnApplyTop = document.getElementById("cts-btn-apply-top");
      const fileInput = document.getElementById("cts-image-input");
      const btnPick = document.getElementById("cts-btn-pick-img");
      const btnCenter = document.getElementById("cts-btn-center-img");
      const btnClear = document.getElementById("cts-btn-clear-img");
      const btnApply = document.getElementById("cts-btn-apply");
      const btnReset = document.getElementById("cts-btn-reset");

      const photoPalWrap = document.getElementById("cts-photo-palettes-wrap");
      const photoPalEl = document.getElementById("cts-photo-palettes");
      const curatedPalEl = document.getElementById("cts-curated-palettes");
      const outSwatchesEl = document.getElementById("cts-out-swatches");
      const inSwatchesEl = document.getElementById("cts-in-swatches");

      const slBarOpacity = document.getElementById("cts-bar-opacity");
      const slZoom = document.getElementById("cts-zoom");
      const slOpacity = document.getElementById("cts-opacity");
      const slBlur = document.getElementById("cts-blur");
      const slFade = document.getElementById("cts-fade");
      const valBarOpacity = document.getElementById("cts-val-bar-opacity");
      const valZoom = document.getElementById("cts-val-zoom");
      const valOpacity = document.getElementById("cts-val-opacity");
      const valBlur = document.getElementById("cts-val-blur");
      const valFade = document.getElementById("cts-val-fade");

      const colBg = document.getElementById("cts-color-bg");
      const colOut = document.getElementById("cts-color-out");
      const colIn = document.getElementById("cts-color-in");
      const colBar = document.getElementById("cts-color-bar");

      const prevWrap = document.getElementById("cts-preview");
      const prevBg = document.getElementById("cts-preview-bg");
      const prevFade = document.getElementById("cts-preview-fade");
      const dragHint = document.getElementById("cts-drag-hint");
      const mockAv = document.getElementById("cts-mock-av");
      const mockPeerName = document.getElementById("cts-mock-peer-name");
      const mockPills = [
        document.getElementById("cts-mock-back"),
        document.getElementById("cts-mock-peer"),
        document.getElementById("cts-mock-info")
      ].filter(Boolean);
      const mockComposerBar = document.getElementById("cts-mock-composer-bar");
      const mockInput = document.getElementById("cts-mock-input");
      const mockSend = document.getElementById("cts-mock-send");
      const prevInList = [document.getElementById("cts-preview-in-1"), document.getElementById("cts-preview-in")].filter(Boolean);
      const prevOutList = [document.getElementById("cts-preview-out-1"), document.getElementById("cts-preview-out")].filter(Boolean);

      const CURATED_PALETTES = [
        { name: "Midnight Blue", bg: "#090d16", out: "#3b6ef5", inC: "#1a2130", bar: "#0f1523" },
        { name: "Emerald Sage", bg: "#08120e", out: "#2d8a68", inC: "#172420", bar: "#0e1a15" },
        { name: "Dusty Rose", bg: "#140c10", out: "#c25978", inC: "#261a20", bar: "#1d1217" },
        { name: "Lavender Dusk", bg: "#0f0d18", out: "#7c6ae6", inC: "#201d30", bar: "#171424" },
        { name: "Terracotta", bg: "#140e0b", out: "#c86442", inC: "#261c18", bar: "#1e1612" },
        { name: "Ocean Teal", bg: "#071216", out: "#228799", inC: "#162429", bar: "#0e1b20" },
        { name: "Espresso Gold", bg: "#120f0b", out: "#b5843c", inC: "#241f18", bar: "#1b1712" },
        { name: "Slate Minimal", bg: "#0a0b0e", out: "#4b5563", inC: "#1c1f26", bar: "#13151a" }
      ];

      const OUT_SWATCHES = [
        "#3b6ef5", "#2d8a68", "#7c6ae6", "#c25978",
        "#c86442", "#228799", "#b5843c", "#52627a",
        "#4f772d", "#8b5cf6"
      ];

      const IN_SWATCHES = [
        "#1a2130", "#172420", "#261a20", "#201d30",
        "#241f18", "#1c1f26", "#2b2f3a", "#eef2f7"
      ];

      let photoPalettes = [];
      let draft = {
        imageDataUrl: "",
        posX: 50,
        posY: 50,
        zoom: 106,
        opacity: 100,
        blur: 0,
        fade: 25,
        bgColor: "#090d16",
        outColor: "#3b6ef5",
        inColor: "#1a2130",
        barColor: "#0f1523",
        barOpacity: 86
      };

      function contrastText(hex) {
        try {
          const clean = String(hex || "#000000").replace("#", "");
          const r = parseInt(clean.slice(0, 2), 16) || 0;
          const g = parseInt(clean.slice(2, 4), 16) || 0;
          const b = parseInt(clean.slice(4, 6), 16) || 0;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          return lum > 0.62 ? "#111827" : "#ffffff";
        } catch {
          return "#ffffff";
        }
      }

      function hexToRgba(hex, alpha) {
        const clean = String(hex || "#000000").replace("#", "");
        const r = parseInt(clean.slice(0, 2), 16) || 0;
        const g = parseInt(clean.slice(2, 4), 16) || 0;
        const b = parseInt(clean.slice(4, 6), 16) || 0;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }

      function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = 0, s = 0;
        const l = (max + min) / 2;
        if (max !== min) {
          const d = max - min;
          s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
          switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
          }
        }
        return [h * 360, s * 100, l * 100];
      }

      function hslToHex(h, s, l) {
        h = ((h % 360) + 360) % 360;
        s = Math.max(0, Math.min(100, s)) / 100;
        l = Math.max(0, Math.min(100, l)) / 100;
        const a = s * Math.min(l, 1 - l);
        const f = (n) => {
          const k = (n + h / 30) % 12;
          const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
          return Math.round(255 * color).toString(16).padStart(2, "0");
        };
        return `#${f(0)}${f(8)}${f(4)}`;
      }

      function extractPhotoPalettes(dataUrl) {
        return new Promise((resolve) => {
          if (!dataUrl) { resolve([]); return; }
          const img = new Image();
          img.onerror = () => resolve([]);
          img.onload = () => {
            try {
              const size = 48;
              const canvas = document.createElement("canvas");
              canvas.width = size;
              canvas.height = size;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              ctx.drawImage(img, 0, 0, size, size);
              const data = ctx.getImageData(0, 0, size, size).data;

              const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSum: 0, sSum: 0, lSum: 0 }));
              let fallbackW = 0, fbH = 0, fbS = 0;

              for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] < 180) continue;
                const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
                if (l < 9 || l > 92) continue;
                fallbackW += 1;
                fbH += h;
                fbS += s;
                if (s < 14) continue;
                const bIdx = Math.floor(h / 30) % 12;
                const midScore = 1 - Math.abs(l - 48) / 50;
                const weight = (0.35 + (s / 100) * 1.15) * Math.max(0.2, midScore);
                buckets[bIdx].w += weight;
                buckets[bIdx].hSum += h * weight;
                buckets[bIdx].sSum += s * weight;
                buckets[bIdx].lSum += l * weight;
              }

              const ranked = buckets
                .filter((b) => b.w > 0)
                .map((b) => ({ w: b.w, h: b.hSum / b.w, s: b.sSum / b.w, l: b.lSum / b.w }))
                .sort((a, b) => b.w - a.w);

              const primary = ranked[0] || {
                h: fallbackW > 0 ? fbH / fallbackW : 215,
                s: fallbackW > 0 ? Math.max(18, fbS / fallbackW) : 28,
                l: 45
              };

              let secondary = ranked.find((b) => {
                const diff = Math.abs(b.h - primary.h);
                return Math.min(diff, 360 - diff) >= 35;
              });
              if (!secondary) {
                secondary = { h: (primary.h + 32) % 360, s: Math.max(38, primary.s), l: 46 };
              }

              const h1 = primary.h;
              const s1 = Math.max(36, Math.min(64, primary.s * 0.9));
              const h2 = secondary.h;
              const s2 = Math.max(36, Math.min(62, secondary.s * 0.9));

              resolve([
                {
                  name: "Photo Match",
                  bg: hslToHex(h1, Math.min(26, s1 * 0.45), 8),
                  out: hslToHex(h1, s1, 44),
                  inC: hslToHex(h1, Math.min(20, s1 * 0.35), 16),
                  bar: hslToHex(h1, Math.min(22, s1 * 0.4), 12)
                },
                {
                  name: "Soft Moody",
                  bg: hslToHex(h1, 16, 7),
                  out: hslToHex(h1, Math.max(24, s1 * 0.62), 36),
                  inC: hslToHex(h1, 14, 15),
                  bar: hslToHex(h1, 15, 11)
                },
                {
                  name: "Accent Tone",
                  bg: hslToHex(h1, 20, 8),
                  out: hslToHex(h2, s2, 44),
                  inC: hslToHex(h1, 16, 17),
                  bar: hslToHex(h1, 18, 12)
                },
                {
                  name: "Clean Contrast",
                  bg: hslToHex(h1, 18, 9),
                  out: hslToHex(h1, Math.min(58, s1), 40),
                  inC: hslToHex(h1, 16, 92),
                  bar: hslToHex(h1, 16, 13)
                }
              ]);
            } catch {
              resolve([]);
            }
          };
          img.src = dataUrl;
        });
      }

      function renderPaletteRow(container, palettes) {
        if (!container) return;
        container.innerHTML = "";
        palettes.forEach((p) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "cts-palette-chip";
          if (draft.outColor.toLowerCase() === p.out.toLowerCase() && draft.inColor.toLowerCase() === p.inC.toLowerCase()) {
            btn.classList.add("active");
          }
          btn.innerHTML = `<span class="cts-palette-dots"><i style="background:${p.out}"></i><i style="background:${p.inC}"></i></span><span class="cts-palette-name">${p.name}</span>`;
          btn.addEventListener("click", () => {
            draft.bgColor = p.bg;
            draft.outColor = p.out;
            draft.inColor = p.inC;
            if (p.bar) draft.barColor = p.bar;
            syncStudioPreview();
          });
          container.appendChild(btn);
        });
      }

      function renderSwatches(container, colors, currentHex, onPick) {
        if (!container) return;
        container.innerHTML = "";
        colors.forEach((hex) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "cts-swatch-dot" + (currentHex.toLowerCase() === hex.toLowerCase() ? " active" : "");
          btn.style.backgroundColor = hex;
          btn.setAttribute("aria-label", hex);
          btn.addEventListener("click", () => onPick(hex));
          container.appendChild(btn);
        });
      }

      function compressThemeImage(file) {
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onerror = () => resolve("");
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => resolve("");
            img.onload = () => {
              const MAX = 900;
              let w = img.naturalWidth || img.width;
              let h = img.naturalHeight || img.height;
              if (w > MAX || h > MAX) {
                if (w >= h) { h = Math.round((h * MAX) / w); w = MAX; }
                else { w = Math.round((w * MAX) / h); h = MAX; }
              }
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(img, 0, 0, w, h);
              try {
                resolve(canvas.toDataURL("image/webp", 0.72));
              } catch {
                resolve(canvas.toDataURL("image/jpeg", 0.72));
              }
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
      }

      function syncStudioPreview() {
        valBarOpacity.textContent = `${draft.barOpacity}%`;
        valZoom.textContent = `${draft.zoom}%`;
        valOpacity.textContent = `${draft.opacity}%`;
        valBlur.textContent = `${draft.blur} px`;
        valFade.textContent = `${draft.fade}%`;
        slBarOpacity.value = String(draft.barOpacity);
        slZoom.value = String(draft.zoom);
        slOpacity.value = String(draft.opacity);
        slBlur.value = String(draft.blur);
        slFade.value = String(draft.fade);
        colBg.value = draft.bgColor;
        colOut.value = draft.outColor;
        colIn.value = draft.inColor;
        colBar.value = draft.barColor;

        prevWrap.style.backgroundColor = draft.bgColor;
        if (draft.imageDataUrl) {
          prevBg.style.backgroundImage = `url("${draft.imageDataUrl}")`;
          prevBg.style.backgroundPosition = `${draft.posX}% ${draft.posY}%`;
          prevBg.style.transform = `scale(${draft.zoom / 100})`;
          prevBg.style.opacity = String(draft.opacity / 100);
          prevBg.style.filter = `blur(${draft.blur}px)`;
          btnClear.classList.remove("hidden");
          btnCenter.classList.remove("hidden");
          dragHint.classList.remove("hidden");
        } else {
          prevBg.style.backgroundImage = "none";
          prevBg.style.opacity = "0";
          btnClear.classList.add("hidden");
          btnCenter.classList.add("hidden");
          dragHint.classList.add("hidden");
        }
        prevFade.style.backgroundColor = hexToRgba(draft.bgColor, draft.fade / 100);

        const outTxt = contrastText(draft.outColor);
        const inTxt = contrastText(draft.inColor);
        const barAlpha = Number(draft.barOpacity ?? 86) / 100;
        const barRgba = hexToRgba(draft.barColor || "#0f1523", barAlpha);
        const barTxt = contrastText(draft.barColor || "#0f1523");

        prevOutList.forEach((el) => { el.style.background = draft.outColor; el.style.color = outTxt; });
        prevInList.forEach((el) => { el.style.background = draft.inColor; el.style.color = inTxt; });

        mockPills.forEach((el) => {
          el.style.backgroundColor = barRgba;
          el.style.color = barTxt;
        });
        if (mockComposerBar) {
          mockComposerBar.style.backgroundColor = barRgba;
          mockComposerBar.style.color = barTxt;
        }
        if (mockInput) {
          mockInput.style.color = barTxt;
        }
        if (mockSend) {
          mockSend.style.backgroundColor = draft.outColor;
          mockSend.style.color = outTxt;
        }

        if (photoPalettes.length > 0 && draft.imageDataUrl) {
          photoPalWrap.classList.remove("hidden");
          renderPaletteRow(photoPalEl, photoPalettes);
        } else {
          photoPalWrap.classList.add("hidden");
        }
        renderPaletteRow(curatedPalEl, CURATED_PALETTES);
        renderSwatches(outSwatchesEl, OUT_SWATCHES, draft.outColor, (hex) => {
          draft.outColor = hex;
          syncStudioPreview();
        });
        renderSwatches(inSwatchesEl, IN_SWATCHES, draft.inColor, (hex) => {
          draft.inColor = hex;
          syncStudioPreview();
        });
      }

      // Direct finger/mouse drag to move wallpaper inside the locked miniature preview
      let isDragging = false;
      let startX = 0;
      let startY = 0;
      let startPosX = 50;
      let startPosY = 50;

      prevWrap.addEventListener("pointerdown", (e) => {
        if (!draft.imageDataUrl) return;
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        startPosX = draft.posX;
        startPosY = draft.posY;
        prevWrap.classList.add("dragging");
        try { prevWrap.setPointerCapture(e.pointerId); } catch {}
      });

      prevWrap.addEventListener("pointermove", (e) => {
        if (!isDragging) return;
        const rect = prevWrap.getBoundingClientRect();
        const dxPct = ((e.clientX - startX) / Math.max(rect.width, 1)) * 100;
        const dyPct = ((e.clientY - startY) / Math.max(rect.height, 1)) * 100;
        draft.posX = Math.max(0, Math.min(100, Math.round((startPosX - dxPct) * 10) / 10));
        draft.posY = Math.max(0, Math.min(100, Math.round((startPosY - dyPct) * 10) / 10));
        prevBg.style.backgroundPosition = `${draft.posX}% ${draft.posY}%`;
      });

      const endDrag = () => {
        if (!isDragging) return;
        isDragging = false;
        prevWrap.classList.remove("dragging");
      };
      prevWrap.addEventListener("pointerup", endDrag);
      prevWrap.addEventListener("pointercancel", endDrag);

      function ensureBgLayers() {
        const host = document.getElementById("active-chat");
        if (!host) return {};
        let bgLayer = host.querySelector(".custom-chat-bg-layer");
        let fadeLayer = host.querySelector(".custom-chat-fade-layer");
        if (!bgLayer) {
          bgLayer = document.createElement("div");
          bgLayer.className = "custom-chat-bg-layer";
          host.insertBefore(bgLayer, host.firstChild);
        }
        if (!fadeLayer) {
          fadeLayer = document.createElement("div");
          fadeLayer.className = "custom-chat-fade-layer";
          bgLayer.insertAdjacentElement("afterend", fadeLayer);
        }
        return { host, bgLayer, fadeLayer };
      }

      function applyCustomThemeObject(cfg, targetUid = "") {
        const { host, bgLayer, fadeLayer } = ensureBgLayers();
        if (!host || !cfg) return;
        const ownerUid = targetUid || state.activeChatUid || "";
        const presetBg = host.querySelector(".preset-chat-bg-layer");
        if (presetBg) presetBg.style.display = "none";
        host.classList.add("has-custom-theme");
        host.style.backgroundColor = cfg.bgColor || "#090d16";
        host.style.backgroundImage = "none";

        if (cfg.imageDataUrl) {
          const blurPx = Number(cfg.blur ?? 0);
          const zoomVal = Number(cfg.zoom ?? 100);
          const fastImgUrl = cfg._blobUrl || (cfg._blobUrl = dataUrlToBlobUrl(cfg.imageDataUrl));
          bgLayer.style.display = "block";
          bgLayer.style.backgroundPosition = `${Number(cfg.posX ?? 50)}% ${Number(cfg.posY ?? 50)}%`;
          // Avoid GPU layer scale rasterization blur on Android Chrome when sharp & default zoom
          if (blurPx > 0) {
            bgLayer.style.transform = `scale(${Math.max(1.06, zoomVal / 100)})`;
          } else if (zoomVal > 107) {
            bgLayer.style.transform = `scale(${zoomVal / 100})`;
          } else {
            bgLayer.style.transform = "none";
          }
          bgLayer.style.opacity = String((Number(cfg.opacity ?? 100)) / 100);
          if (blurPx > 0 && cfg.bakedBgUrl) {
            const fastBaked = cfg._bakedBlobUrl || (cfg._bakedBlobUrl = dataUrlToBlobUrl(cfg.bakedBgUrl));
            if (bgLayer.dataset.activeBgUrl !== fastBaked) {
              bgLayer.style.backgroundImage = `url("${fastBaked}")`;
              bgLayer.dataset.activeBgUrl = fastBaked;
            }
            bgLayer.style.filter = "none";
          } else if (blurPx > 0) {
            if (bgLayer.dataset.activeBgUrl !== fastImgUrl) {
              bgLayer.style.backgroundImage = `url("${fastImgUrl}")`;
              bgLayer.dataset.activeBgUrl = fastImgUrl;
            }
            bgLayer.style.filter = `blur(${blurPx}px)`;
            bakeBlurredWallpaperAsync(cfg, () => {
              if (
                cfg._bakedBlobUrl &&
                Number(cfg.blur ?? 0) > 0 &&
                host.classList.contains("has-custom-theme") &&
                (!ownerUid || state.activeChatUid === ownerUid)
              ) {
                bgLayer.style.backgroundImage = `url("${cfg._bakedBlobUrl}")`;
                bgLayer.dataset.activeBgUrl = cfg._bakedBlobUrl;
                bgLayer.style.filter = "none";
              }
            });
          } else {
            if (bgLayer.dataset.activeBgUrl !== fastImgUrl) {
              bgLayer.style.backgroundImage = `url("${fastImgUrl}")`;
              bgLayer.dataset.activeBgUrl = fastImgUrl;
            }
            bgLayer.style.filter = "none";
          }
        } else {
          bgLayer.style.display = "none";
          bgLayer.style.backgroundImage = "none";
          bgLayer.dataset.activeBgUrl = "";
        }
        fadeLayer.style.display = "block";
        fadeLayer.style.backgroundColor = hexToRgba(cfg.bgColor || "#000000", (Number(cfg.fade ?? 25)) / 100);

        const barCol = cfg.barColor || "#0f1523";
        const barOp = Number(cfg.barOpacity ?? 86) / 100;
        const barTxt = contrastText(barCol);
        const isDarkBar = barTxt === "#ffffff";
        const barMuted = isDarkBar ? "rgba(255,255,255,0.68)" : "rgba(17,24,39,0.62)";
        const barInputBg = isDarkBar
          ? `rgba(255, 255, 255, ${Math.max(0.08, Math.min(0.16, barOp * 0.16))})`
          : `rgba(17, 24, 39, ${Math.max(0.07, Math.min(0.14, barOp * 0.14))})`;
        const barBorder = isDarkBar ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.13)";
        const barShadow = isDarkBar
          ? "0 6px 20px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08)"
          : "0 5px 18px rgba(15, 23, 42, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.65)";
        const callBorder = isDarkBar ? "rgba(255, 255, 255, 0.18)" : "rgba(15, 23, 42, 0.16)";
        const callBg = isDarkBar ? "rgba(255, 255, 255, 0.07)" : "rgba(15, 23, 42, 0.05)";

        host.style.setProperty("--custom-bar-bg", hexToRgba(barCol, barOp));
        host.style.setProperty("--custom-bar-input-bg", barInputBg);
        host.style.setProperty("--custom-bar-text", barTxt);
        host.style.setProperty("--custom-bar-muted", barMuted);
        host.style.setProperty("--custom-bar-border", barBorder);
        host.style.setProperty("--custom-bar-shadow", barShadow);
        host.style.setProperty("--custom-call-border", callBorder);
        host.style.setProperty("--custom-call-bg", callBg);

        const outCol = cfg.outColor || "#3b6ef5";
        const inCol = cfg.inColor || "#1a2130";
        const inTxt = contrastText(inCol);
        const isDarkIn = inTxt === "#ffffff";

        host.style.setProperty("--bubble-out-bg", outCol);
        host.style.setProperty("--bubble-out-border", "rgba(255,255,255,0.14)");
        host.style.setProperty("--bubble-out-text", contrastText(outCol));
        host.style.setProperty("--bubble-in-bg", inCol);
        host.style.setProperty("--bubble-in-border", isDarkIn ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.1)");
        host.style.setProperty("--bubble-in-text", inTxt);
        host.style.setProperty("--chat-accent", outCol);
        host.style.setProperty("--chat-send-bg", outCol);

        // Theme-harmonized Reply Quote Pill palette (matches custom theme in both Light & Dark modes)
        host.style.setProperty("--reply-bg", `color-mix(in srgb, ${inCol} 80%, ${outCol} 20%)`);
        host.style.setProperty("--reply-bg-hover", `color-mix(in srgb, ${inCol} 72%, ${outCol} 28%)`);
        host.style.setProperty("--reply-text", inTxt);
        host.style.setProperty("--reply-border", isDarkIn ? `color-mix(in srgb, ${outCol} 30%, rgba(255,255,255,0.14))` : `color-mix(in srgb, ${outCol} 24%, rgba(15,23,42,0.1))`);
        host.style.setProperty("--reply-sender-color", isDarkIn ? `color-mix(in srgb, ${outCol} 42%, #ffffff 58%)` : `color-mix(in srgb, ${outCol} 82%, #0f172a 18%)`);

        const appliedName = document.getElementById("prof-theme-applied-name");
        const previewPill = document.getElementById("prof-theme-preview-bubble");
        if (appliedName) appliedName.textContent = "Custom Theme";
        if (previewPill) {
          previewPill.style.background = cfg.outColor || "#3b6ef5";
          previewPill.style.color = contrastText(cfg.outColor || "#3b6ef5");
        }
      }

      const customThemeCache = new Map();
      window.invalidateCustomThemeCache = function invalidateCustomThemeCache(uidKey, newCfg) {
        if (!uidKey) return;
        if (newCfg) {
          const copy = { posX: 50, posY: 50, zoom: 106, barColor: "#0f1523", barOpacity: 86, ...newCfg };
          delete copy.bakedBgUrl;
          customThemeCache.set(uidKey, copy);
          bakeBlurredWallpaperAsync(copy);
        } else {
          customThemeCache.delete(uidKey);
        }
      };

      const blobUrlCache = new Map();
      const predecodedImages = new Map();

      function dataUrlToBlobUrl(dataUrl) {
        if (!dataUrl || typeof dataUrl !== "string") return "";
        if (!dataUrl.startsWith("data:")) return dataUrl;
        if (blobUrlCache.has(dataUrl)) return blobUrlCache.get(dataUrl);
        try {
          const commaIdx = dataUrl.indexOf(",");
          if (commaIdx === -1) return dataUrl;
          const header = dataUrl.slice(0, commaIdx);
          const mimeMatch = header.match(/data:([^;]+)/);
          const mime = mimeMatch ? mimeMatch[1] : "image/webp";
          const b64 = dataUrl.slice(commaIdx + 1);
          const bin = atob(b64);
          const len = bin.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: mime });
          const objUrl = URL.createObjectURL(blob);
          blobUrlCache.set(dataUrl, objUrl);
          return objUrl;
        } catch {
          return dataUrl;
        }
      }

      function predecodeWallpaper(url) {
        if (!url) return;
        const fastUrl = dataUrlToBlobUrl(url);
        if (predecodedImages.has(fastUrl)) return;
        try {
          const im = new Image();
          im.decoding = "async";
          im.src = fastUrl;
          predecodedImages.set(fastUrl, im);
          if (typeof im.decode === "function") im.decode().catch(() => {});
        } catch {}
      }

      // Gently optimize only very heavy wallpapers (>450KB) while preserving crisp HD resolution (1440px, 0.86 quality)
      function optimizeHeavyThemeInBackground(uidKey, cfg) {
        if (!uidKey || !cfg || !cfg.imageDataUrl || cfg._optDone) return;
        if (cfg.imageDataUrl.length <= 600000) { cfg._optDone = true; return; }
        cfg._optDone = true;
        const run = () => {
          const im = new Image();
          im.onload = async () => {
            try {
              const maxD = 1440;
              let w = im.naturalWidth || im.width;
              let h = im.naturalHeight || im.height;
              if (w > maxD || h > maxD) {
                if (w >= h) { h = Math.round((h * maxD) / w); w = maxD; }
                else { w = Math.round((w * maxD) / h); h = maxD; }
              }
              const c = document.createElement("canvas");
              c.width = w; c.height = h;
              c.getContext("2d").drawImage(im, 0, 0, w, h);
              let compact = "";
              try { compact = c.toDataURL("image/webp", 0.86); } catch {}
              if (!compact || !compact.startsWith("data:image/webp")) compact = c.toDataURL("image/jpeg", 0.86);
              if (compact && compact.length < cfg.imageDataUrl.length * 0.85) {
                cfg.imageDataUrl = compact;
                cfg._blobUrl = dataUrlToBlobUrl(compact);
                predecodeWallpaper(cfg._blobUrl);
                if (db && db.meta) {
                  const toSave = { ...cfg };
                  delete toSave._blobUrl;
                  delete toSave._bakedBlobUrl;
                  delete toSave._optDone;
                  delete toSave.bakedBgUrl;
                  await db.meta.put({ key: `custom_theme_${uidKey}`, value: toSave }).catch(() => {});
                }
              }
            } catch {}
          };
          im.src = cfg._blobUrl || cfg.imageDataUrl;
        };
        if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 2500 });
        else setTimeout(run, 900);
      }

      window.ensureCustomChatThemeLoaded = async function ensureCustomChatThemeLoaded(chatUid) {
        if (!chatUid) return;
        if (customThemeCache.has(chatUid)) {
          const c = customThemeCache.get(chatUid);
          if (c.imageDataUrl && !c._blobUrl) c._blobUrl = dataUrlToBlobUrl(c.imageDataUrl);
          predecodeWallpaper(c._bakedBlobUrl || c.bakedBgUrl || c._blobUrl || c.imageDataUrl);
          return;
        }
        if (!db || !db.meta) return;
        const rec = await db.meta.get(`custom_theme_${chatUid}`).catch(() => null);
        if (rec && rec.value) {
          const cfg = { posX: 50, posY: 50, zoom: 106, barColor: "#0f1523", barOpacity: 86, ...rec.value };
          if (cfg.imageDataUrl) cfg._blobUrl = dataUrlToBlobUrl(cfg.imageDataUrl);
          customThemeCache.set(chatUid, cfg);
          predecodeWallpaper(cfg._blobUrl || cfg.imageDataUrl);
          bakeBlurredWallpaperAsync(cfg);
          optimizeHeavyThemeInBackground(chatUid, cfg);
        }
      };

      function bakeBlurredWallpaperAsync(cfg, onDone) {
        if (!cfg || !cfg.imageDataUrl || !(Number(cfg.blur ?? 0) > 0)) return;
        if (cfg.bakedBgUrl) {
          if (!cfg._bakedBlobUrl) cfg._bakedBlobUrl = dataUrlToBlobUrl(cfg.bakedBgUrl);
          if (typeof onDone === "function") onDone();
          return;
        }
        const blurPx = Number(cfg.blur || 0);
        const bakeImg = new Image();
        bakeImg.onload = () => {
          try {
            const maxD = 640;
            let bw = bakeImg.naturalWidth || bakeImg.width;
            let bh = bakeImg.naturalHeight || bakeImg.height;
            if (bw > maxD || bh > maxD) {
              if (bw >= bh) { bh = Math.round((bh * maxD) / bw); bw = maxD; }
              else { bw = Math.round((bw * maxD) / bh); bh = maxD; }
            }
            const c = document.createElement("canvas");
            c.width = bw; c.height = bh;
            const ctx = c.getContext("2d");
            if ("filter" in ctx) {
              ctx.filter = `blur(${Math.max(1, Math.round(blurPx * 0.85))}px)`;
              ctx.drawImage(bakeImg, -12, -12, bw + 24, bh + 24);
              let baked = "";
              try { baked = c.toDataURL("image/webp", 0.7); } catch { baked = c.toDataURL("image/jpeg", 0.7); }
              if (baked) {
                cfg.bakedBgUrl = baked;
                cfg._bakedBlobUrl = dataUrlToBlobUrl(baked);
                predecodeWallpaper(cfg._bakedBlobUrl);
                if (typeof onDone === "function") onDone();
              }
            }
          } catch {}
        };
        bakeImg.src = cfg._blobUrl || cfg.imageDataUrl;
      }

      async function preloadAllCustomThemes() {
        if (!db || !db.meta) return;
        try {
          const allMeta = await db.meta.toArray();
          for (const rec of allMeta) {
            if (rec && typeof rec.key === "string" && rec.key.startsWith("custom_theme_") && rec.value) {
              const uidKey = rec.key.slice("custom_theme_".length);
              const cfg = { posX: 50, posY: 50, zoom: 106, barColor: "#0f1523", barOpacity: 86, ...rec.value };
              if (cfg.imageDataUrl) cfg._blobUrl = dataUrlToBlobUrl(cfg.imageDataUrl);
              customThemeCache.set(uidKey, cfg);
              predecodeWallpaper(cfg._blobUrl || cfg.imageDataUrl);
              bakeBlurredWallpaperAsync(cfg);
              optimizeHeavyThemeInBackground(uidKey, cfg);
            }
          }
        } catch {}
      }
      preloadAllCustomThemes();

      const FRESH_THEME_BASE = {
        imageDataUrl: "",
        bgColor: "#090d16",
        outColor: "#3b6ef5",
        inColor: "#1a2130",
        barColor: "#0f1523",
        barOpacity: 86,
        blur: 0,
        fade: 25,
        opacity: 100,
        posX: 50,
        posY: 50,
        zoom: 100
      };

      window.applyCachedCustomChatThemeSync = function applyCachedCustomChatThemeSync(chatUid) {
        if (!chatUid || !customThemeCache.has(chatUid)) return false;
        const cfg = { ...FRESH_THEME_BASE, ...customThemeCache.get(chatUid) };
        if (!(Number(cfg.blur ?? 0) > 0)) { delete cfg.bakedBgUrl; delete cfg._bakedBlobUrl; }
        draft = { ...cfg };
        applyCustomThemeObject(cfg, chatUid);
        return true;
      };

      window.loadAndApplyCustomChatTheme = async function loadAndApplyCustomChatTheme(chatUid) {
        if (!chatUid || !db || !db.meta) return;
        if (customThemeCache.has(chatUid)) {
          const cached = { ...FRESH_THEME_BASE, ...customThemeCache.get(chatUid) };
          if (!(Number(cached.blur ?? 0) > 0)) { delete cached.bakedBgUrl; delete cached._bakedBlobUrl; }
          draft = { ...cached };
          applyCustomThemeObject(cached, chatUid);
          return;
        }
        const rec = await db.meta.get(`custom_theme_${chatUid}`).catch(() => null);
        if (rec && rec.value) {
          const cfg = { ...FRESH_THEME_BASE, ...rec.value };
          if (!(Number(cfg.blur ?? 0) > 0)) { delete cfg.bakedBgUrl; delete cfg._bakedBlobUrl; }
          customThemeCache.set(chatUid, cfg);
          if (Number(cfg.blur ?? 0) > 0) bakeBlurredWallpaperAsync(cfg);
          draft = { ...cfg };
          applyCustomThemeObject(cfg, chatUid);
        }
      };

      async function openStudioPage() {
        const uid = state.activeChatUid;
        photoPalettes = [];
        const peerNameText = (els.peerName && els.peerName.textContent) ? els.peerName.textContent.trim() : "Chat Preview";
        if (mockPeerName) mockPeerName.textContent = peerNameText;
        if (mockAv) mockAv.textContent = (peerNameText[0] || "N").toUpperCase();

        if (uid && db && db.meta) {
          const rec = await db.meta.get(`custom_theme_${uid}`).catch(() => null);
          if (rec && rec.value) {
            draft = { posX: 50, posY: 50, zoom: 106, barColor: "#0f1523", barOpacity: 86, ...draft, ...rec.value };
          }
        }
        if (draft.imageDataUrl) {
          photoPalettes = await extractPhotoPalettes(draft.imageDataUrl);
        }
        syncStudioPreview();
        page.classList.remove("hidden");
      }

      function closeStudioPage() {
        page.classList.add("hidden");
      }

      function makeSyncImageDataUrl(dataUrl) {
        return new Promise((resolve) => {
          if (!dataUrl) { resolve(""); return; }
          if (dataUrl.length <= 160000) { resolve(dataUrl); return; }
          const img = new Image();
          img.onerror = () => resolve(dataUrl);
          img.onload = () => {
            try {
              const MAX = 1280;
              let w = img.naturalWidth || img.width;
              let h = img.naturalHeight || img.height;
              if (w > MAX || h > MAX) {
                if (w >= h) { h = Math.round((h * MAX) / w); w = MAX; }
                else { w = Math.round((w * MAX) / h); h = MAX; }
              }
              const c = document.createElement("canvas");
              c.width = w; c.height = h;
              c.getContext("2d").drawImage(img, 0, 0, w, h);
              try { resolve(c.toDataURL("image/webp", 0.85)); }
              catch { resolve(c.toDataURL("image/jpeg", 0.85)); }
            } catch {
              resolve(dataUrl);
            }
          };
          img.src = dataUrl;
        });
      }

      async function saveAndApply() {
        const uid = state.activeChatUid;
        if (!uid) {
          showToast("Open a chat first to apply a custom theme.");
          return;
        }
        try {
          const savedCfg = { ...draft, updatedAt: Date.now() };
          await db.meta.put({ key: `custom_theme_${uid}`, value: savedCfg });
          const cachedCopy = { ...savedCfg };
          delete cachedCopy.bakedBgUrl;
          customThemeCache.set(uid, cachedCopy);
          bakeBlurredWallpaperAsync(cachedCopy);
          await db.contacts.update(uid, { chatTheme: "custom" }).catch(() => {});
          const memContact = state.contacts.find((c) => c.uid === uid);
          if (memContact) memContact.chatTheme = "custom";
          applyCustomThemeObject(savedCfg, uid);
          await addChatSystemNotice(uid, "You updated the custom chat theme");
          closeStudioPage();
          if (typeof closePeerProfilePage === "function") closePeerProfilePage();
          showToast("Custom theme applied for both sides!");

          // Sync custom theme to the other user in real time
          const contact = memContact || (await db.contacts.get(uid).catch(() => null));
          if (contact && uid !== SAVED_CHAT_UID && isContactAccepted(contact)) {
            const syncImg = await makeSyncImageDataUrl(savedCfg.imageDataUrl);
            await pushControlEnvelope(uid, {
              type: "chat_theme",
              chatTheme: "custom",
              themeLabel: "Custom Theme",
              customTheme: { ...savedCfg, imageDataUrl: syncImg }
            });
          }
          if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
        } catch (err) {
          console.error("Custom theme save failed:", err);
          showToast("Could not save custom theme. Please try again.");
        }
      }

      btnOpen.addEventListener("click", openStudioPage);
      btnBack.addEventListener("click", closeStudioPage);
      btnApplyTop.addEventListener("click", saveAndApply);
      btnApply.addEventListener("click", saveAndApply);

      btnPick.addEventListener("click", () => {
        fileInput.value = "";
        fileInput.click();
      });
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const dataUrl = await compressThemeImage(file);
        if (dataUrl) {
          draft.imageDataUrl = dataUrl;
          draft.posX = 50;
          draft.posY = 50;
          draft.zoom = 106;
          photoPalettes = await extractPhotoPalettes(dataUrl);
          if (photoPalettes.length > 0) {
            draft.bgColor = photoPalettes[0].bg;
            draft.outColor = photoPalettes[0].out;
            draft.inColor = photoPalettes[0].inC;
            if (photoPalettes[0].bar) draft.barColor = photoPalettes[0].bar;
          }
          syncStudioPreview();
        }
      });
      btnCenter.addEventListener("click", () => {
        draft.posX = 50;
        draft.posY = 50;
        draft.zoom = 106;
        syncStudioPreview();
      });
      btnClear.addEventListener("click", () => {
        draft.imageDataUrl = "";
        photoPalettes = [];
        syncStudioPreview();
      });

      slBarOpacity.addEventListener("input", () => { draft.barOpacity = Number(slBarOpacity.value); syncStudioPreview(); });
      slZoom.addEventListener("input", () => { draft.zoom = Number(slZoom.value); syncStudioPreview(); });
      slOpacity.addEventListener("input", () => { draft.opacity = Number(slOpacity.value); syncStudioPreview(); });
      slBlur.addEventListener("input", () => { draft.blur = Number(slBlur.value); syncStudioPreview(); });
      slFade.addEventListener("input", () => { draft.fade = Number(slFade.value); syncStudioPreview(); });
      colBg.addEventListener("input", () => { draft.bgColor = colBg.value; syncStudioPreview(); });
      colOut.addEventListener("input", () => { draft.outColor = colOut.value; syncStudioPreview(); });
      colIn.addEventListener("input", () => { draft.inColor = colIn.value; syncStudioPreview(); });
      colBar.addEventListener("input", () => { draft.barColor = colBar.value; syncStudioPreview(); });

      btnReset.addEventListener("click", async () => {
        const uid = state.activeChatUid;
        draft = { imageDataUrl: "", posX: 50, posY: 50, zoom: 106, opacity: 100, blur: 0, fade: 25, bgColor: "#090d16", outColor: "#3b6ef5", inColor: "#1a2130", barColor: "#0f1523", barOpacity: 86 };
        photoPalettes = [];
        syncStudioPreview();
        if (uid) {
          customThemeCache.delete(uid);
          await db.meta.delete(`custom_theme_${uid}`).catch(() => {});
          await db.contacts.update(uid, { chatTheme: "ocean" }).catch(() => {});
          const memContact = state.contacts.find((c) => c.uid === uid);
          if (memContact) memContact.chatTheme = "ocean";
          applyChatBubbleTheme("ocean");
          await addChatSystemNotice(uid, "You changed the theme to Midnight Ocean");
          const contact = memContact || (await db.contacts.get(uid).catch(() => null));
          if (contact && uid !== SAVED_CHAT_UID && isContactAccepted(contact)) {
            await pushControlEnvelope(uid, {
              type: "chat_theme",
              chatTheme: "ocean",
              themeLabel: "Midnight Ocean"
            });
          }
          showToast("Theme reset for both sides.");
        }
      });

      syncStudioPreview();
    })();

    // =========================================================================
    // INSTAGRAM-STYLE SCHEDULED MESSAGES (Long-Press Send + Wheel Picker + Auto-Send)
    // =========================================================================
    (function initUserBadgesSystem() {
      const BADGES_LS_KEY = "niribili_badges_cache_v1";
      let badgesMap = {};
      let badgesUnsub = null;

      try {
        const cached = JSON.parse(localStorage.getItem(BADGES_LS_KEY) || "{}");
        if (cached && typeof cached === "object") badgesMap = cached;
      } catch {}

      let svgUidSeq = 0;

      // Iconic smooth 8-lobe verified seal (Meta/Instagram-grade) with unique per-instance gradient ID
      function makeVerifiedSvg() {
        const g = `nbvg_${++svgUidSeq}`;
        return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g}" x1="12%" y1="8%" x2="88%" y2="92%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="48%" stop-color="#1D9BF0"/><stop offset="100%" stop-color="#0077E6"/></linearGradient></defs><path d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z" fill="url(#${g})"/><path d="M8.6 12.25l2.25 2.35 4.9-5.15" stroke="#FFFFFF" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      }

      const ROLE_CONFIG = {
        founder: {
          label: "Founder",
          cls: "role-founder",
          frameCls: "nb-frame-founder",
          makeIconSvg() {
            const g1 = `nbfg1_${++svgUidSeq}`;
            const g2 = `nbfg2_${++svgUidSeq}`;
            // Bespoke Sovereign Shield-Diamond Crest (unique faceted heraldic emblem)
            return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g1}" x1="10%" y1="5%" x2="90%" y2="95%"><stop offset="0%" stop-color="#38BDF8"/><stop offset="50%" stop-color="#2563EB"/><stop offset="100%" stop-color="#1E3A8A"/></linearGradient><linearGradient id="${g2}" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="52%" stop-color="#FACC15"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs><path d="M12 1.8L20.5 5.6V12.2C20.5 17.3 16.85 20.95 12 22.4C7.15 20.95 3.5 17.3 3.5 12.2V5.6L12 1.8Z" fill="url(#${g1})" stroke="url(#${g2})" stroke-width="1.65" stroke-linejoin="round"/><path d="M12 6.2L13.65 10.35L17.8 12L13.65 13.65L12 17.8L10.35 13.65L6.2 12L10.35 10.35L12 6.2Z" fill="url(#${g2})"/><circle cx="12" cy="12" r="1.35" fill="#FFFFFF"/></svg>`;
          }
        },
        queen: {
          label: "Queen",
          cls: "role-queen",
          frameCls: "nb-frame-queen",
          makeIconSvg() {
            const g1 = `nbqg1_${++svgUidSeq}`;
            const g2 = `nbqg2_${++svgUidSeq}`;
            // Bespoke Royal Rose-Gold Tiara with Pearl Finials & Faceted Ruby Jewel
            return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g1}" x1="10%" y1="10%" x2="90%" y2="90%"><stop offset="0%" stop-color="#FFF1F2"/><stop offset="48%" stop-color="#FDA4AF"/><stop offset="100%" stop-color="#E11D48"/></linearGradient><linearGradient id="${g2}" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="55%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs><path d="M2.6 17.4L4.4 9.2L8.9 12.6L12 5.4L15.1 12.6L19.6 9.2L21.4 17.4C18.5 18.6 15.3 19.2 12 19.2C8.7 19.2 5.5 18.6 2.6 17.4Z" fill="url(#${g1})" stroke="url(#${g2})" stroke-width="1.25" stroke-linejoin="round"/><circle cx="12" cy="4.2" r="1.45" fill="#FFFBEB"/><circle cx="4.1" cy="8.1" r="1.15" fill="#FFE4E6"/><circle cx="19.9" cy="8.1" r="1.15" fill="#FFE4E6"/><path d="M12 11.4L13.7 14L12 16.5L10.3 14L12 11.4Z" fill="#FFFFFF"/></svg>`;
          }
        },
        founders_queen: {
          label: "Founder's Queen",
          cls: "role-founders-queen",
          frameCls: "nb-frame-founders-queen",
          makeIconSvg() {
            const g1 = `nbfqg1_${++svgUidSeq}`;
            const g2 = `nbfqg2_${++svgUidSeq}`;
            // Bespoke Crowned Ruby-Heart Sovereign Medallion (Royal Crown over Faceted Glowing Heart)
            return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g1}" x1="12%" y1="8%" x2="88%" y2="92%"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="45%" stop-color="#F43F5E"/><stop offset="100%" stop-color="#9F1239"/></linearGradient><linearGradient id="${g2}" x1="10%" y1="10%" x2="90%" y2="90%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="55%" stop-color="#FACC15"/><stop offset="100%" stop-color="#D97706"/></linearGradient></defs><path d="M7.4 7.6L8.4 3.4L10.7 5.2L12 2.4L13.3 5.2L15.6 3.4L16.6 7.6H7.4Z" fill="url(#${g2})" stroke="#FFFBEB" stroke-width="0.7" stroke-linejoin="round"/><path d="M12 21.4C12 21.4 3.6 16.3 3.6 11.1C3.6 8.5 5.6 6.8 8 6.8C9.6 6.8 11.1 7.7 12 9C12.9 7.7 14.4 6.8 16 6.8C18.4 6.8 20.4 8.5 20.4 11.1C20.4 16.3 12 21.4 12 21.4Z" fill="url(#${g1})" stroke="url(#${g2})" stroke-width="1.25" stroke-linejoin="round"/><path d="M12 11.4L13.3 13.7L12 16L10.7 13.7L12 11.4Z" fill="#FFF1F2"/></svg>`;
          }
        },
        premium: {
          label: "Premium",
          cls: "role-premium",
          frameCls: "nb-frame-premium",
          makeIconSvg() {
            const g1 = `nbpg1_${++svgUidSeq}`;
            return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g1}" x1="10%" y1="10%" x2="90%" y2="90%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="50%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#B45309"/></linearGradient></defs><path d="M6.5 3.5H17.5L22 9.5L12 21L2 9.5L6.5 3.5Z" fill="url(#${g1})" stroke="#FEF3C7" stroke-width="1.1" stroke-linejoin="round"/><path d="M2.5 9.5H21.5M7 3.5L9.5 9.5L12 20.5M17 3.5L14.5 9.5L12 20.5" stroke="rgba(255,255,255,0.45)" stroke-width="1"/></svg>`;
          }
        },
        og: {
          label: "OG",
          cls: "role-og",
          frameCls: "nb-frame-og",
          makeIconSvg() {
            const g1 = `nbog1_${++svgUidSeq}`;
            return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="${g1}" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="#FDF4FF"/><stop offset="50%" stop-color="#C084FC"/><stop offset="100%" stop-color="#7C3AED"/></linearGradient></defs><path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" fill="url(#${g1})"/><circle cx="12" cy="12" r="1.8" fill="#FFFFFF"/></svg>`;
          }
        }
      };

      function getUserBadgeInfo(uid) {
        if (!uid) return { verified: false, badge: "none" };
        if (uid === "__ny2027_official__") return { verified: true, badge: "none" };
        const rec = badgesMap[uid];
        if (!rec || typeof rec !== "object") return { verified: false, badge: "none" };
        const badgeKey = typeof rec.badge === "string" && ROLE_CONFIG[rec.badge] ? rec.badge : "none";
        return { verified: Boolean(rec.verified), badge: badgeKey };
      }
      window.getUserBadgeInfo = getUserBadgeInfo;

      function applyAvatarRing(avatarEl, badgeKey) {
        if (!avatarEl) return;
        const wrap = avatarEl.closest(".avatar-wrap");
        const target = wrap || avatarEl;
        target.classList.remove("nb-frame-founder", "nb-frame-queen", "nb-frame-founders-queen", "nb-frame-premium", "nb-frame-og");
        avatarEl.classList.remove("nb-ring-founder", "nb-ring-premium", "nb-ring-og");
        const cfg = ROLE_CONFIG[badgeKey];
        if (cfg && cfg.frameCls) target.classList.add(cfg.frameCls);
      }

      function createVerifiedEl(large = false) {
        const span = document.createElement("span");
        span.className = "nb-verified-tick" + (large ? " lg" : "");
        span.title = "Verified";
        span.innerHTML = makeVerifiedSvg();
        return span;
      }

      function createRoleBadgeEl(badgeKey, large = false) {
        const cfg = ROLE_CONFIG[badgeKey];
        if (!cfg) return null;
        const span = document.createElement("span");
        span.className = `nb-role-badge ${cfg.cls}` + (large ? " lg" : "");
        span.title = cfg.label;
        span.innerHTML = `<span class="nb-role-icon">${cfg.makeIconSvg()}</span><span>${cfg.label}</span>`;
        return span;
      }

      window.applyUserBadgesToElement = function (nameEl, rawName, uid, opts = {}) {
        if (!nameEl) return;
        const cleanName = String(rawName || "");
        nameEl.dataset.rawName = cleanName;
        nameEl.textContent = cleanName;

        const info = getUserBadgeInfo(uid);
        applyAvatarRing(opts.avatarEl, info.badge);

        if (info.verified) {
          nameEl.appendChild(createVerifiedEl(Boolean(opts.largeTick)));
        }
        if (opts.showRole && info.badge !== "none") {
          const roleEl = createRoleBadgeEl(info.badge, false);
          if (roleEl) nameEl.appendChild(roleEl);
        }
        if (opts.roleRowEl) {
          opts.roleRowEl.innerHTML = "";
          if (info.badge !== "none") {
            const roleEl = createRoleBadgeEl(info.badge, !opts.compactRole);
            if (roleEl) {
              if (opts.compactRole) roleEl.classList.add("sm");
              opts.roleRowEl.appendChild(roleEl);
            }
            opts.roleRowEl.classList.remove("hidden");
          } else {
            opts.roleRowEl.classList.add("hidden");
          }
        }
      };

      window.appendBadgesToChatListRow = function (nameWrap, avatarEl, uid) {
        const info = getUserBadgeInfo(uid);
        applyAvatarRing(avatarEl, info.badge);
        if (info.verified) {
          nameWrap.appendChild(createVerifiedEl(false));
        }
        if (info.badge !== "none") {
          const roleEl = createRoleBadgeEl(info.badge, false);
          if (roleEl) nameWrap.appendChild(roleEl);
        }
      };

      function refreshAllVisibleBadges() {
        if (state.user && els.meName) {
          window.applyUserBadgesToElement(els.meName, state.user.displayName, state.user.uid, { showRole: false, avatarEl: els.meAvatar, roleRowEl: document.getElementById("me-role-slot"), compactRole: true });
        }
        if (state.activeChatUid && els.peerName) {
          const c = state.contacts.find((x) => x.uid === state.activeChatUid);
          if (c) {
            window.applyUserBadgesToElement(els.peerName, getContactDisplayName(c), c.uid, { showRole: false, avatarEl: els.peerAvatar });
            if (els.profilePeerName && els.peerProfilePage && !els.peerProfilePage.classList.contains("hidden")) {
              window.applyUserBadgesToElement(els.profilePeerName, c.displayName || ("@" + c.username), c.uid, {
                showRole: false,
                largeTick: true,
                avatarEl: els.profilePeerAvatar,
                roleRowEl: document.getElementById("profile-peer-badge-row")
              });
            }
          }
        }
        scheduleRefreshContacts();
      }

      window.startLiveBadgesListener = function () {
        if (typeof badgesUnsub === "function") {
          try { badgesUnsub(); } catch {}
          badgesUnsub = null;
        }
        if (state.mode !== "firebase" || !state.firebase || !state.user) return;
        try {
          const { rtdb, ref, onValue } = state.firebase;
          badgesUnsub = onValue(ref(rtdb, "mediaPermissions/_badges"), (snap) => {
            const val = snap.exists() && typeof snap.val() === "object" && snap.val() ? snap.val() : {};
            badgesMap = val;
            try { localStorage.setItem(BADGES_LS_KEY, JSON.stringify(val)); } catch {}
            refreshAllVisibleBadges();
          });
        } catch {}
      };
    })();

    (function initChatListSeenStatus() {
      const outStatusMap = new Map(); // chatUid -> { clientMsgId, status, timestamp }

      window.updateChatListOutStatus = function (chatUid, clientMsgId, status, timestamp) {
        if (!chatUid || !status) return;
        const cur = outStatusMap.get(chatUid);
        const ts = Number(timestamp || 0);
        if (cur && cur.clientMsgId !== clientMsgId && ts > 0 && cur.timestamp > ts) return;
        outStatusMap.set(chatUid, { clientMsgId, status, timestamp: ts || (cur ? cur.timestamp : Date.now()) });
        const mem = state.contacts.find((c) => c.uid === chatUid);
        if (mem) {
          mem.lastOutStatus = status;
          mem.lastMsgFromMe = true;
        }
        if (db && db.contacts) {
          db.contacts.update(chatUid, { lastOutStatus: status, lastOutMsgId: clientMsgId, lastMsgFromMe: true }).catch(() => {});
        }
        scheduleRefreshContacts();
      };

      window.clearChatListOutStatus = function (chatUid) {
        if (!chatUid) return;
        outStatusMap.set(chatUid, { clientMsgId: "", status: "", timestamp: Date.now() });
        const mem = state.contacts.find((c) => c.uid === chatUid);
        if (mem) {
          mem.lastMsgFromMe = false;
          mem.lastOutStatus = "";
        }
        if (db && db.contacts) {
          db.contacts.update(chatUid, { lastMsgFromMe: false, lastOutStatus: "" }).catch(() => {});
        }
      };

      window.getChatListOutStatus = function (contact) {
        if (!contact || !contact.uid) return "";
        // Never show Seen/tick indicator when the latest message is from the other person
        const lm = String(contact.lastMessage || "");
        const looksOutgoing = lm.startsWith("You: ");
        if (contact.lastMsgFromMe === false) return "";
        if (!looksOutgoing && contact.lastMsgFromMe !== true) return "";
        if (lm && !looksOutgoing) return "";
        if (outStatusMap.has(contact.uid)) {
          const cached = outStatusMap.get(contact.uid);
          return (cached && cached.status) ? cached.status : "";
        }
        return contact.lastOutStatus || "";
      };

      let hydratedOnce = false;
      window.hydrateChatListSeenStatuses = async function (force = false) {
        if (hydratedOnce && !force) return;
        if (!db || !db.contacts || !db.messages || !state.user) return;
        hydratedOnce = true;
        try {
          const minKey = typeof window.Dexie === "function" ? window.Dexie.minKey : -Infinity;
          const maxKey = typeof window.Dexie === "function" ? window.Dexie.maxKey : Infinity;
          const contacts = await db.contacts.toArray();
          let changed = false;
          for (const c of contacts) {
            if (!c || !c.uid || c.uid === SAVED_CHAT_UID) continue;
            let lastMsg = await db.messages
              .where("[chatUid+timestamp]")
              .between([c.uid, minKey], [c.uid, maxKey])
              .last()
              .catch(() => null);
            if (!lastMsg) {
              const arr = await db.messages.where("chatUid").equals(c.uid).sortBy("timestamp").catch(() => []);
              if (arr && arr.length > 0) lastMsg = arr[arr.length - 1];
            }
            if (!lastMsg) continue;
            if (lastMsg.senderUid === state.user.uid && lastMsg.status) {
              outStatusMap.set(c.uid, {
                clientMsgId: lastMsg.clientMsgId || "",
                status: lastMsg.status,
                timestamp: lastMsg.timestamp || 0
              });
              if (c.lastOutStatus !== lastMsg.status || !c.lastMsgFromMe) {
                await db.contacts.update(c.uid, { lastOutStatus: lastMsg.status, lastMsgFromMe: true }).catch(() => {});
                changed = true;
              }
            } else {
              outStatusMap.set(c.uid, { clientMsgId: "", status: "", timestamp: lastMsg.timestamp || 0 });
              if (c.lastMsgFromMe !== false || c.lastOutStatus) {
                await db.contacts.update(c.uid, { lastOutStatus: "", lastMsgFromMe: false }).catch(() => {});
                changed = true;
              }
            }
          }
          if (changed || outStatusMap.size > 0) scheduleRefreshContacts();
        } catch {}
      };

      setTimeout(() => { window.hydrateChatListSeenStatuses(); }, 700);
    })();

    (function initSmartDrafts() {
      const DRAFT_PREFIX = "smart_draft_";
      const draftCache = new Map(); // chatUid -> { text, updatedAt }
      let saveTimer = null;
      let dirtyUid = null;

      function persistDraftToDb(uid, text) {
        if (!uid || !db || !db.meta) return;
        const key = `${DRAFT_PREFIX}${uid}`;
        if (text && text.trim().length > 0) {
          db.meta.put({ key, value: { text, updatedAt: Date.now() } }).catch(() => {});
        } else {
          db.meta.delete(key).catch(() => {});
        }
      }

      window.getSmartDraftSync = function (uid) {
        if (!uid) return "";
        const rec = draftCache.get(uid);
        return rec && typeof rec.text === "string" ? rec.text : "";
      };

      window.scheduleSmartDraftSave = function (uid, rawText) {
        if (!uid) return;
        const text = String(rawText || "");
        const prev = draftCache.get(uid);
        const hadDraft = Boolean(prev && prev.text && prev.text.trim().length > 0);
        const hasDraft = text.trim().length > 0;

        if (hasDraft) {
          draftCache.set(uid, { text, updatedAt: Date.now() });
        } else {
          draftCache.delete(uid);
        }

        dirtyUid = uid;
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          saveTimer = null;
          const targetUid = dirtyUid;
          dirtyUid = null;
          if (!targetUid) return;
          const cur = draftCache.get(targetUid);
          persistDraftToDb(targetUid, cur ? cur.text : "");
          scheduleRefreshContacts();
        }, 550);

        if (hadDraft !== hasDraft) {
          scheduleRefreshContacts();
        }
      };

      window.flushSmartDraftNow = function (uid) {
        const targetUid = uid || dirtyUid || state.activeChatUid;
        if (saveTimer) {
          clearTimeout(saveTimer);
          saveTimer = null;
        }
        dirtyUid = null;
        if (!targetUid) return;
        // Capture latest composer value if flushing the currently active chat (and not editing a sent message)
        if (targetUid === state.activeChatUid && !state.editingMsg && els.composerInput) {
          const curVal = String(els.composerInput.value || "");
          if (curVal.trim().length > 0) {
            draftCache.set(targetUid, { text: curVal, updatedAt: Date.now() });
          } else {
            draftCache.delete(targetUid);
          }
        }
        const cur = draftCache.get(targetUid);
        persistDraftToDb(targetUid, cur ? cur.text : "");
        scheduleRefreshContacts();
      };

      window.clearSmartDraft = function (uid) {
        if (!uid) return;
        if (dirtyUid === uid && saveTimer) {
          clearTimeout(saveTimer);
          saveTimer = null;
          dirtyUid = null;
        }
        const existed = draftCache.has(uid);
        draftCache.delete(uid);
        persistDraftToDb(uid, "");
        if (existed) scheduleRefreshContacts();
      };

      window.restoreSmartDraftToComposer = function (uid) {
        if (!els.composerInput) return;
        const text = window.getSmartDraftSync(uid);
        els.composerInput.value = text;
        els.composerInput.style.height = "auto";
        if (text) {
          requestAnimationFrame(() => {
            if (!els.composerInput || state.activeChatUid !== uid) return;
            els.composerInput.style.height = "auto";
            const nextH = Math.min(els.composerInput.scrollHeight, 130);
            els.composerInput.style.height = nextH + "px";
            state._composerWasMultiLine = nextH > 46;
          });
        } else {
          state._composerWasMultiLine = false;
        }
      };

      // Flush on tab hide, mobile back, or browser close so zero characters are ever lost
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && state.activeChatUid && !state.editingMsg) {
          window.flushSmartDraftNow(state.activeChatUid);
        }
      });
      window.addEventListener("pagehide", () => {
        if (state.activeChatUid && !state.editingMsg) {
          window.flushSmartDraftNow(state.activeChatUid);
        }
      });

      // Load all per-chat drafts from local IndexedDB into RAM cache on startup (0ms restore!)
      async function loadAllSmartDrafts() {
        if (!db || !db.meta) return;
        try {
          const allMeta = await db.meta.toArray();
          let loadedAny = false;
          for (const rec of allMeta) {
            if (rec && typeof rec.key === "string" && rec.key.startsWith(DRAFT_PREFIX) && rec.value && rec.value.text) {
              const uid = rec.key.slice(DRAFT_PREFIX.length);
              if (uid && !draftCache.has(uid) && String(rec.value.text).trim().length > 0) {
                draftCache.set(uid, rec.value);
                loadedAny = true;
              }
            }
          }
          if (loadedAny) {
            scheduleRefreshContacts();
            if (state.activeChatUid && !state.editingMsg && els.composerInput && !els.composerInput.value) {
              window.restoreSmartDraftToComposer(state.activeChatUid);
            }
          }
        } catch {}
      }
      loadAllSmartDrafts();
    })();

    (function initWordEffects() {
      const stage = document.getElementById("word-effect-stage");
      if (!stage) return;

      const PENDING_WE_KEY = "pending_word_effects_v1";

      // Custom Sculpted SVG Vector Art (Zero generic emojis, layered depth, 60fps GPU)
      const SVG = {
        // Aesthetic Sunrise over Silky Dawn Clouds (clean, poetic — NO heart stuck inside sun!)
        sunHero: `<svg viewBox="0 0 120 120" fill="none"><defs><radialGradient id="weSunCore" cx="50%" cy="46%" r="52%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="52%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#F97316"/></radialGradient><linearGradient id="weCloud1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFFBEB" stop-opacity="0.96"/><stop offset="100%" stop-color="#FDE68A" stop-opacity="0.72"/></linearGradient><linearGradient id="weCloud2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF3C7" stop-opacity="0.88"/><stop offset="100%" stop-color="#FDBA74" stop-opacity="0.62"/></linearGradient></defs><circle cx="60" cy="56" r="24" fill="url(#weSunCore)"/><g stroke="#FDE68A" stroke-width="2.2" stroke-linecap="round" opacity="0.85"><line x1="60" y1="18" x2="60" y2="26"/><line x1="33" y1="29" x2="39" y2="35"/><line x1="87" y1="29" x2="81" y2="35"/><line x1="22" y1="54" x2="30" y2="54"/><line x1="90" y1="54" x2="98" y2="54"/></g><path d="M22 82C16.5 82 12 77.8 12 72.5C12 67.6 15.8 63.6 20.6 63.1C22.4 56.2 28.7 51 36.2 51C42.9 51 48.6 55 51.1 60.8C52.8 60 54.6 59.5 56.6 59.5C63.1 59.5 68.4 64.5 68.9 70.9C73 71.7 76 75.2 76 79.4C76 80.8 75.7 82 75 82H22Z" fill="url(#weCloud1)"/><path d="M56 86C51.6 86 48 82.6 48 78.4C48 74.5 51.1 71.3 55 70.9C56.6 65.2 61.8 61 68 61C73.7 61 78.5 64.5 80.5 69.5C82 68.9 83.6 68.5 85.4 68.5C91.2 68.5 96 73 96 78.5C96 82.7 92.6 86 88.4 86H56Z" fill="url(#weCloud2)"/></svg>`,
        // Romantic Rose-Gold Sunrise over Pastel Blush Clouds + Graceful Tiny Soaring Birds & Sparkles
        sunLoveHero: `<svg viewBox="0 0 120 120" fill="none"><defs><radialGradient id="weSLCore" cx="50%" cy="46%" r="54%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="48%" stop-color="#FBBF24"/><stop offset="100%" stop-color="#FB7185"/></radialGradient><linearGradient id="weSLCloud1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFF1F2" stop-opacity="0.96"/><stop offset="100%" stop-color="#FBCFE8" stop-opacity="0.76"/></linearGradient><linearGradient id="weSLCloud2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FEF3C7" stop-opacity="0.92"/><stop offset="100%" stop-color="#FDA4AF" stop-opacity="0.68"/></linearGradient></defs><circle cx="60" cy="56" r="25" fill="url(#weSLCore)"/><g stroke="#FDE68A" stroke-width="2" stroke-linecap="round" opacity="0.88"><line x1="60" y1="16" x2="60" y2="24"/><line x1="33" y1="28" x2="39" y2="34"/><line x1="87" y1="28" x2="81" y2="34"/><line x1="21" y1="53" x2="29" y2="53"/><line x1="91" y1="53" x2="99" y2="53"/></g><path d="M24 37C27 34.5 30 35.5 31.5 37.5C33 35.5 36 34.5 39 37" stroke="#FEF9C3" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/><path d="M84 34L85.8 38.2L90 40L85.8 41.8L84 46L82.2 41.8L78 40L82.2 38.2L84 34Z" fill="#FEF08A"/><path d="M20 82C14.8 82 10.5 77.8 10.5 72.5C10.5 67.6 14.3 63.6 19.1 63.1C20.9 56.2 27.2 51 34.7 51C41.4 51 47.1 55 49.6 60.8C51.3 60 53.1 59.5 55.1 59.5C61.6 59.5 66.9 64.5 67.4 70.9C71.5 71.7 74.5 75.2 74.5 79.4C74.5 80.8 74.2 82 73.5 82H20Z" fill="url(#weSLCloud1)"/><path d="M55 86C50.6 86 47 82.6 47 78.4C47 74.5 50.1 71.3 54 70.9C55.6 65.2 60.8 61 67 61C72.7 61 77.5 64.5 79.5 69.5C81 68.9 82.6 68.5 84.4 68.5C90.2 68.5 95 73 95 78.5C95 82.7 91.6 86 87.4 86H55Z" fill="url(#weSLCloud2)"/></svg>`,
        sunRays: `<svg viewBox="0 0 200 200" fill="none"><circle cx="100" cy="100" r="76" fill="url(#weHaloG)"/><defs><radialGradient id="weHaloG"><stop offset="0%" stop-color="#FDE047" stop-opacity="0.48"/><stop offset="56%" stop-color="#FB923C" stop-opacity="0.16"/><stop offset="100%" stop-color="#FB923C" stop-opacity="0"/></radialGradient></defs></svg>`,
        sunRaysRose: `<svg viewBox="0 0 200 200" fill="none"><circle cx="100" cy="100" r="80" fill="url(#weHaloRG)"/><defs><radialGradient id="weHaloRG"><stop offset="0%" stop-color="#FDE68A" stop-opacity="0.52"/><stop offset="48%" stop-color="#FB7185" stop-opacity="0.22"/><stop offset="100%" stop-color="#F43F5E" stop-opacity="0"/></radialGradient></defs></svg>`,
        goldPetal: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3C21 9 24 15 21 23C19.2 27.2 16 29 16 29C16 29 12.8 27.2 11 23C8 15 11 9 16 3Z" fill="#FDE047" fill-opacity="0.88"/><path d="M16 6C18.5 11 19.5 16 17.5 23" stroke="#FEF9C3" stroke-width="1.4" stroke-linecap="round"/></svg>`,
        roseGoldPetal: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3C21.5 9 24.5 15.5 21 23.5C19 27.4 16 29 16 29C16 29 13 27.4 11 23.5C7.5 15.5 10.5 9 16 3Z" fill="#FDA4AF" fill-opacity="0.9"/><path d="M16 6C18.5 11 19.2 16 17.4 23" stroke="#FEF3C7" stroke-width="1.3" stroke-linecap="round"/></svg>`,
        goldSpark: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 2L19.2 12.8L30 16L19.2 19.2L16 30L12.8 19.2L2 16L12.8 12.8L16 2Z" fill="#FEF08A"/></svg>`,
        miniSun: `<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="7" fill="#FBBF24"/><g stroke="#FDE047" stroke-width="2" stroke-linecap="round"><line x1="16" y1="3" x2="16" y2="6"/><line x1="16" y1="26" x2="16" y2="29"/><line x1="3" y1="16" x2="6" y2="16"/><line x1="26" y1="16" x2="29" y2="16"/></g></svg>`,

        // Aesthetic Dreamy Crescent Moon over Silver-Mist Clouds with Hanging Starlight Pendants (NO heart glued onto moon!)
        moonHero: `<svg viewBox="0 0 120 120" fill="none"><defs><linearGradient id="weMoonG" x1="20%" y1="15%" x2="85%" y2="85%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="55%" stop-color="#E0E7FF"/><stop offset="100%" stop-color="#818CF8"/></linearGradient><linearGradient id="weNCloud" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E0E7FF" stop-opacity="0.72"/><stop offset="100%" stop-color="#6366F1" stop-opacity="0.42"/></linearGradient></defs><path d="M68 18C50 21 38 37 40 56C42 73 57 84 74 81C58 88 38 79 30 62C22 45 31 25 49 18C55.5 15.6 62 15.6 68 18Z" fill="url(#weMoonG)"/><line x1="76" y1="30" x2="76" y2="48" stroke="#E0E7FF" stroke-opacity="0.55" stroke-width="1.2"/><path d="M76 46L78 51.5L83.5 53.5L78 55.5L76 61L74 55.5L68.5 53.5L74 51.5L76 46Z" fill="#FEF08A"/><line x1="90" y1="22" x2="90" y2="34" stroke="#E0E7FF" stroke-opacity="0.45" stroke-width="1"/><path d="M90 32L91.4 35.6L95 37L91.4 38.4L90 42L88.6 38.4L85 37L88.6 35.6L90 32Z" fill="#E0E7FF"/><path d="M24 88C19 88 15 84.2 15 79.4C15 75 18.4 71.4 22.8 71C24.5 65 30 60.5 36.8 60.5C42.8 60.5 48 64.2 50.2 69.5C51.8 68.8 53.6 68.4 55.5 68.4C61.8 68.4 67 73.2 67 79.2C67 84 63.2 88 58.2 88H24Z" fill="url(#weNCloud)"/></svg>`,
        moonLoveHero: `<svg viewBox="0 0 120 120" fill="none"><defs><linearGradient id="weMLMoon" x1="18%" y1="14%" x2="82%" y2="88%"><stop offset="0%" stop-color="#FEF9C3"/><stop offset="52%" stop-color="#F5D0FE"/><stop offset="100%" stop-color="#A78BFA"/></linearGradient><linearGradient id="weMLCloud" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FCE7F3" stop-opacity="0.78"/><stop offset="100%" stop-color="#A78BFA" stop-opacity="0.45"/></linearGradient></defs><path d="M68 18C50 21 38 37 40 56C42 73 57 84 74 81C58 88 38 79 30 62C22 45 31 25 49 18C55.5 15.6 62 15.6 68 18Z" fill="url(#weMLMoon)"/><line x1="77" y1="28" x2="77" y2="47" stroke="#FBCFE8" stroke-opacity="0.65" stroke-width="1.2"/><path d="M77 45L79.2 50.8L85 53L79.2 55.2L77 61L74.8 55.2L69 53L74.8 50.8L77 45Z" fill="#FEF08A"/><line x1="92" y1="20" x2="92" y2="33" stroke="#FBCFE8" stroke-opacity="0.5" stroke-width="1"/><path d="M92 31L93.5 34.8L97.2 36.2L93.5 37.6L92 41.4L90.5 37.6L86.8 36.2L90.5 34.8L92 31Z" fill="#FBCFE8"/><path d="M24 88C19 88 15 84.2 15 79.4C15 75 18.4 71.4 22.8 71C24.5 65 30 60.5 36.8 60.5C42.8 60.5 48 64.2 50.2 69.5C51.8 68.8 53.6 68.4 55.5 68.4C61.8 68.4 67 73.2 67 79.2C67 84 63.2 88 58.2 88H24Z" fill="url(#weMLCloud)"/></svg>`,
        star4: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 1.5L19.2 12.8L30.5 16L19.2 19.2L16 30.5L12.8 19.2L1.5 16L12.8 12.8L16 1.5Z" fill="#E0E7FF"/></svg>`,
        starGold: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3L19 13L29 16L19 19L16 29L13 19L3 16L13 13L16 3Z" fill="#FDE68A"/></svg>`,
        miniMoon: `<svg viewBox="0 0 32 32" fill="none"><path d="M21 6C14 8 10 15 12 22C13.5 26.5 18 29 23 28C16 30.5 8.5 26.5 6.5 19.5C4.5 12.5 8.5 5.5 15.5 4.2C17.5 3.9 19.5 4.6 21 6Z" fill="#C7D2FE"/></svg>`,

        // Premium Crystal-Layered Love Heart (Outer aura + glossy 3D rose-crimson core + soft glass highlight)
        heartHero: `<svg viewBox="0 0 110 110" fill="none"><defs><radialGradient id="weLoveAura" cx="50%" cy="48%" r="50%"><stop offset="0%" stop-color="#FB7185" stop-opacity="0.55"/><stop offset="65%" stop-color="#F43F5E" stop-opacity="0.16"/><stop offset="100%" stop-color="#F43F5E" stop-opacity="0"/></radialGradient><linearGradient id="weLoveCore" x1="22%" y1="14%" x2="82%" y2="88%"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="36%" stop-color="#F43F5E"/><stop offset="76%" stop-color="#E11D48"/><stop offset="100%" stop-color="#881337"/></linearGradient><linearGradient id="weLoveRim" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="#FFF1F2" stop-opacity="0.9"/><stop offset="100%" stop-color="#FDA4AF" stop-opacity="0.15"/></linearGradient></defs><circle cx="55" cy="55" r="50" fill="url(#weLoveAura)"/><path d="M55 90C55 90 18 66.2 18 39.2C18 26.2 28 17 39.8 17C46.8 17 52.3 20.9 55 26.2C57.7 20.9 63.2 17 70.2 17C82 17 92 26.2 92 39.2C92 66.2 55 90 55 90Z" fill="url(#weLoveCore)" stroke="url(#weLoveRim)" stroke-width="1.6"/><path d="M30 35C31.2 27.8 36.8 24 43 24.4" stroke="#FFF1F2" stroke-width="3.6" stroke-linecap="round" opacity="0.82"/><circle cx="29" cy="43" r="2.2" fill="#FFF1F2" opacity="0.72"/><path d="M84 22L86.2 27.8L92 30L86.2 32.2L84 38L81.8 32.2L76 30L81.8 27.8L84 22Z" fill="#FEF08A"/></svg>`,
        miniHeart: `<svg viewBox="0 0 32 32" fill="none"><defs><linearGradient id="weMH1" x1="20%" y1="10%" x2="80%" y2="90%"><stop offset="0%" stop-color="#FDA4AF"/><stop offset="100%" stop-color="#F43F5E"/></linearGradient></defs><path d="M16 28C16 28 4.2 20.4 4.2 11.6C4.2 7.3 7.4 4.5 11.2 4.5C13.5 4.5 15.2 5.8 16 7.5C16.8 5.8 18.5 4.5 20.8 4.5C24.6 4.5 27.8 7.3 27.8 11.6C27.8 20.4 16 28 16 28Z" fill="url(#weMH1)"/><path d="M9.2 10.6C9.7 8.4 11.4 7.3 13.2 7.5" stroke="#FFF1F2" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/></svg>`,
        miniHeartSoft: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 27.5C16 27.5 4.5 20 4.5 11.6C4.5 7.5 7.6 4.8 11.2 4.8C13.5 4.8 15.2 6 16 7.6C16.8 6 18.5 4.8 20.8 4.8C24.4 4.8 27.5 7.5 27.5 11.6C27.5 20 16 27.5 16 27.5Z" fill="#FBCFE8" fill-opacity="0.78"/></svg>`,

        // Ultra-clean symmetrical Jewel Rose-Blush Blossom Heart & mini rose/pearl particle icons
        kissHero: `<svg viewBox="0 0 112 112" fill="none"><defs><radialGradient id="weKGlow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FDA4AF" stop-opacity="0.62"/><stop offset="48%" stop-color="#F43F5E" stop-opacity="0.24"/><stop offset="100%" stop-color="#F43F5E" stop-opacity="0"/></radialGradient><linearGradient id="weKOuter" x1="20%" y1="12%" x2="80%" y2="90%"><stop offset="0%" stop-color="#FFF1F2" stop-opacity="0.95"/><stop offset="45%" stop-color="#FDA4AF" stop-opacity="0.88"/><stop offset="100%" stop-color="#F43F5E" stop-opacity="0.68"/></linearGradient><linearGradient id="weKCore" x1="25%" y1="10%" x2="78%" y2="92%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="38%" stop-color="#FB7185"/><stop offset="78%" stop-color="#E11D48"/><stop offset="100%" stop-color="#9F1239"/></linearGradient></defs><circle cx="56" cy="56" r="52" fill="url(#weKGlow)"/><path d="M56 18C62 30 74 34 74 34C74 34 62 38 56 50C50 38 38 34 38 34C38 34 50 30 56 18Z" fill="#FFF1F2" opacity="0.22"/><path d="M56 89C56 89 23 68.5 23 44.5C23 32.8 31.8 24.5 42.2 24.5C48.4 24.5 53.2 27.9 56 32.4C58.8 27.9 63.6 24.5 69.8 24.5C80.2 24.5 89 32.8 89 44.5C89 68.5 56 89 56 89Z" fill="url(#weKOuter)" opacity="0.45"/><path d="M56 82C56 82 29 64.5 29 45.2C29 36.2 35.8 29.8 43.8 29.8C48.6 29.8 52.6 32.5 56 36.6C59.4 32.5 63.4 29.8 68.2 29.8C76.2 29.8 83 36.2 83 45.2C83 64.5 56 82 56 82Z" fill="url(#weKCore)" stroke="#FFF1F2" stroke-width="1.4" stroke-opacity="0.72"/><path d="M37 42.5C38.4 37.2 42.2 34.8 46.8 35" stroke="#FFF1F2" stroke-width="2.8" stroke-linecap="round" opacity="0.82"/><circle cx="36.5" cy="49" r="1.8" fill="#FFF1F2" opacity="0.7"/><path d="M84 22L86.2 28L92 30.2L86.2 32.4L84 38.4L81.8 32.4L76 30.2L81.8 28L84 22Z" fill="#FEF9C3"/><path d="M24 28L25.4 31.8L29.2 33.2L25.4 34.6L24 38.4L22.6 34.6L18.8 33.2L22.6 31.8L24 28Z" fill="#FDE68A" opacity="0.9"/><circle cx="80" cy="72" r="2.6" fill="#FFE4E6" opacity="0.8"/></svg>`,
        miniKiss: `<svg viewBox="0 0 32 32" fill="none"><defs><radialGradient id="weMRose" cx="50%" cy="42%" r="58%"><stop offset="0%" stop-color="#FFF1F2"/><stop offset="52%" stop-color="#FDA4AF"/><stop offset="100%" stop-color="#E11D48"/></radialGradient></defs><circle cx="16" cy="14" r="7" fill="url(#weMRose)" opacity="0.95"/><path d="M16 21C11 21 7 17.6 8.2 12.6C9.2 8.4 13.4 9.5 16 12.2C18.6 9.5 22.8 8.4 23.8 12.6C25 17.6 21 21 16 21Z" fill="#FB7185" fill-opacity="0.72"/><path d="M13 13.8C14.2 11.8 17.8 11.8 19 13.8C17.8 15.8 14.2 15.8 13 13.8Z" fill="#FFF1F2" opacity="0.8"/><path d="M16 21L16 27" stroke="#6EE7B7" stroke-width="1.6" stroke-linecap="round" opacity="0.78"/></svg>`,
        blushPearl: `<svg viewBox="0 0 28 28" fill="none"><defs><radialGradient id="weBPearl" cx="38%" cy="34%" r="62%"><stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="48%" stop-color="#FECDD3" stop-opacity="0.78"/><stop offset="100%" stop-color="#F43F5E" stop-opacity="0"/></radialGradient></defs><circle cx="14" cy="14" r="11" fill="url(#weBPearl)"/></svg>`,

        missHero: `<svg viewBox="0 0 100 100" fill="none"><defs><linearGradient id="weMissG" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DD3FC"/><stop offset="100%" stop-color="#6366F1"/></linearGradient></defs><path d="M22 62C36 28 64 28 78 62" stroke="#BAE6FD" stroke-width="2.5" stroke-dasharray="4 5" stroke-linecap="round"/><path d="M26 70C26 70 15 62.8 15 54.6C15 50.8 18 48 21.5 48C23.6 48 25.1 49.1 26 50.6C26.9 49.1 28.4 48 30.5 48C34 48 37 50.8 37 54.6C37 62.8 26 70 26 70Z" fill="url(#weMissG)"/><path d="M74 70C74 70 63 62.8 63 54.6C63 50.8 66 48 69.5 48C71.6 48 73.1 49.1 74 50.6C74.9 49.1 76.4 48 78.5 48C82 48 85 50.8 85 54.6C85 62.8 74 70 74 70Z" fill="url(#weMissG)"/><circle cx="50" cy="36" r="4.5" fill="#E0F2FE"/></svg>`,
        blueSpark: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 2L19 13L30 16L19 19L16 30L13 19L2 16L13 13L16 2Z" fill="#7DD3FC"/></svg>`,
        blueHeart: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 27C16 27 5 19.8 5 11.8C5 8 7.9 5.4 11.4 5.4C13.6 5.4 15.2 6.6 16 8.2C16.8 6.6 18.4 5.4 20.6 5.4C24.1 5.4 27 8 27 11.8C27 19.8 16 27 16 27Z" fill="#60A5FA"/></svg>`,

        sorryHero: `<svg viewBox="0 0 100 100" fill="none"><defs><radialGradient id="wePetalG" cx="50%" cy="40%" r="60%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="65%" stop-color="#FBCFE8"/><stop offset="100%" stop-color="#F472B6"/></radialGradient></defs><g fill="url(#wePetalG)" opacity="0.94"><ellipse cx="50" cy="30" rx="14" ry="20"/><ellipse cx="50" cy="70" rx="14" ry="20"/><ellipse cx="30" cy="50" rx="20" ry="14"/><ellipse cx="70" cy="50" rx="20" ry="14"/><ellipse cx="36" cy="36" rx="13" ry="18" transform="rotate(-45 36 36)"/><ellipse cx="64" cy="36" rx="13" ry="18" transform="rotate(45 64 36)"/></g><circle cx="50" cy="50" r="11" fill="#FDE68A"/></svg>`,
        softPetal: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 3C22 9 25 16 21 24C19 27.5 16 29 16 29C16 29 13 27.5 11 24C7 16 10 9 16 3Z" fill="#FCE7F3" fill-opacity="0.9"/></svg>`,

        // Happy New Year 2027 Sculpted Celestial Crest (Classy Casual/Formal & Romantic Heart-Halo)
        nyCrest: `<svg viewBox="0 0 120 80" fill="none"><defs><linearGradient id="weNyGold" x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="45%" stop-color="#FDE68A"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient></defs><path d="M22 58C34 45 48 40 60 40C72 40 86 45 98 58" stroke="url(#weNyGold)" stroke-width="1.5" stroke-linecap="round" opacity="0.72"/><path d="M60 10L64.2 26.8L81 31L64.2 35.2L60 52L55.8 35.2L39 31L55.8 26.8L60 10Z" fill="url(#weNyGold)"/><path d="M29 22L31 27.6L36.6 29.6L31 31.6L29 37.2L27 31.6L21.4 29.6L27 27.6L29 22Z" fill="#FEF9C3" opacity="0.92"/><path d="M91 22L93 27.6L98.6 29.6L93 31.6L91 37.2L89 31.6L83.4 29.6L89 27.6L91 22Z" fill="#FEF9C3" opacity="0.92"/><circle cx="44" cy="18" r="1.8" fill="#FDE68A" opacity="0.85"/><circle cx="76" cy="18" r="1.8" fill="#FDE68A" opacity="0.85"/></svg>`,
        nyLoveCrest: `<svg viewBox="0 0 120 80" fill="none"><defs><linearGradient id="weNyLGold" x1="10%" y1="0%" x2="90%" y2="100%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="50%" stop-color="#FDE68A"/><stop offset="100%" stop-color="#FDA4AF"/></linearGradient><linearGradient id="weNyLHeart" x1="20%" y1="10%" x2="80%" y2="90%"><stop offset="0%" stop-color="#FECDD3"/><stop offset="45%" stop-color="#FB7185"/><stop offset="100%" stop-color="#E11D48"/></linearGradient></defs><path d="M20 58C33 44 47 39 60 39C73 39 87 44 100 58" stroke="url(#weNyLGold)" stroke-width="1.5" stroke-linecap="round" opacity="0.78"/><path d="M60 51C60 51 42 39.2 42 26.8C42 20.5 46.8 16 52.6 16C56 16 58.7 17.9 60 20.5C61.3 17.9 64 16 67.4 16C73.2 16 78 20.5 78 26.8C78 39.2 60 51 60 51Z" fill="url(#weNyLHeart)" stroke="#FFF1F2" stroke-width="1.3" stroke-opacity="0.85"/><path d="M48 24.8C48.8 21.4 51.5 19.6 54.4 19.8" stroke="#FFF1F2" stroke-width="2" stroke-linecap="round" opacity="0.85"/><path d="M28 19L30.2 25.2L36.4 27.4L30.2 29.6L28 35.8L25.8 29.6L19.6 27.4L25.8 25.2L28 19Z" fill="#FEF08A"/><path d="M92 19L94.2 25.2L100.4 27.4L94.2 29.6L92 35.8L89.8 29.6L83.6 27.4L89.8 25.2L92 19Z" fill="#FEF08A"/><circle cx="60" cy="8" r="2.2" fill="#FEF9C3"/></svg>`,
        nyHaloGold: `<svg viewBox="0 0 200 200" fill="none"><circle cx="100" cy="100" r="82" fill="url(#weNyHG)"/><defs><radialGradient id="weNyHG"><stop offset="0%" stop-color="#FEF08A" stop-opacity="0.46"/><stop offset="48%" stop-color="#F59E0B" stop-opacity="0.16"/><stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/></radialGradient></defs></svg>`,
        nyHaloRose: `<svg viewBox="0 0 200 200" fill="none"><circle cx="100" cy="100" r="84" fill="url(#weNyHR)"/><defs><radialGradient id="weNyHR"><stop offset="0%" stop-color="#FDE68A" stop-opacity="0.48"/><stop offset="45%" stop-color="#FB7185" stop-opacity="0.22"/><stop offset="100%" stop-color="#E11D48" stop-opacity="0"/></radialGradient></defs></svg>`,
        goldRibbon: `<svg viewBox="0 0 28 28" fill="none"><path d="M6 5C13 7 19 11 22 23C16 20 11 16 6 5Z" fill="#FDE047" fill-opacity="0.92"/><path d="M8 7C13 10 17 14 20 21" stroke="#FFFBEB" stroke-width="1.2" stroke-linecap="round"/></svg>`,
        silverRibbon: `<svg viewBox="0 0 28 28" fill="none"><path d="M22 5C15 7 9 11 6 23C12 20 17 16 22 5Z" fill="#E2E8F0" fill-opacity="0.88"/><path d="M20 7C15 10 11 14 8 21" stroke="#FFFFFF" stroke-width="1.2" stroke-linecap="round"/></svg>`,
        roseRibbon: `<svg viewBox="0 0 28 28" fill="none"><path d="M6 5C13 7 19 11 22 23C16 20 11 16 6 5Z" fill="#FDA4AF" fill-opacity="0.92"/><path d="M8 7C13 10 17 14 20 21" stroke="#FFF1F2" stroke-width="1.2" stroke-linecap="round"/></svg>`,
        diamondSpark: `<svg viewBox="0 0 32 32" fill="none"><path d="M16 2L18.8 13.2L30 16L18.8 18.8L16 30L13.2 18.8L2 16L13.2 13.2L16 2Z" fill="#FFFBEB"/></svg>`
      };

      const NEW_YEAR_RE = /(?:h+a*p+y+|h+e+p+i*y*|h+p+y+|h+a+p+i+)\s*(?:(?:n+e*w+|nw)\s*(?:y+e*a*r+s?|yr+s?)|n\.?\s*y\.?\b)|(?:happy|heppy|hpy|hapi)\s*new\s*year|(?:happy|heppy|hpy)\s*2027|\bh\.?\s*n\.?\s*y+\.?(?:2027|'?27)?\b|\bnew\s*year(?:'?s)?\s*(?:2027|wishes|eve)?\b|\b(?:welcome|hello|cheers\s*to)\s*2027\b|\b(?:shuvo|suvo)\s*(?:noboborsh?o|notun\s*(?:bochor|bosor))\b|\b(?:notun\s*(?:bochor|bosor)(?:er)?|noboborsh?er)\s*(?:shubhech+a|shuvech+a|suvech+a|mubarak|ovinand[ao]n)\b|\bnoboborsh?o\b|(?:হ্যাপি|হাপি|হেপি)\s*(?:নিউ\s*ই(?:য়|য়|য)ার|নিউই(?:য়|য়|য)ার|২০২৭)|শুভ\s*(?:নববর্ষ|নতুন\s*বছর)|(?:নববর্ষের|নতুন\s*বছরের)\s*(?:শুভেচ্ছা|অভিনন্দন)|নতুন\s*বছর\s*শুভ\s*হোক|স্বাগতম?\s*২০২৭/i;
      const MORNING_RE = /(?:good|gd)\s*(?:morning|mrng|morn)|\bg\.?m\.?\b|\b(?:shuvo|suvo)\s*sokal\b|শুভ\s*সকাল/i;
      const NIGHT_RE = /(?:good|gd)\s*(?:night|nyt|8)|\bg\.?n\.?\b|\bsweet\s*dreams\b|\b(?:shuvo|suvo)\s*ratri\b|শুভ\s*রাত্রি|ঘুমায়\s*যাও|ঘুমিয়ে\s*পড়ো/i;
      const AFFECTION_RE = /(?<!\d\s)\bjan\b(?!\s*\d)|\b(?:jaa+n+|janu+|jaanu+|kolijaa*|bab[eyu]+|bby|bb|shonaa*|sonaa*|pakhi|jaanpakhi|janpakhi|moyna|love|luv|my\s*(?:love|heart|world|life|dear)|darling|sweetheart|sweet[iy]e?|honey|cutie|wifey|hubby|bou|jamai|(?:val|bhal)obash[ai]|priyo(?:tom[a]?)?|jaan-?e-?man)\b|জানু|জানপাখি|সোনাপাখি|জান(?![ু]?[যয়য়]ার)|কলিজা|বেবি|বাবু|সোনা|পাখি|ম[য়য়]না|বউ|জামাই|ভাল[ো]?বাস[াি]|প্রি[য়য়](?:তমা|তম)?|সুইটহার্ট|ডার্লিং|হানি|কিউটি|লাভ|❤️|❤|💖|💕|💗|💓|💞|💘|💝|🥰|😍|😘|💋|🫶|🌹|💑|💏/i;

      const EFFECTS = {
        new_year_2027_love: {
          id: "new_year_2027_love",
          style: "new_year_2027_love",
          crestSvg: SVG.nyLoveCrest,
          raysSvg: SVG.nyHaloRose,
          yearText: "2027",
          titleText: "Happy New Year",
          defaultSub: "My Love ♥",
          subSuffix: " ♥",
          yearGrad: "linear-gradient(110deg, #fffbeb 0%, #fde68a 26%, #fda4af 52%, #fb7185 74%, #fef3c7 100%)",
          yearGlow: "rgba(251, 113, 133, 0.52)",
          titleGrad: "linear-gradient(135deg, #fffbeb 0%, #fde68a 42%, #fda4af 100%)",
          subCol: "#fecdd3",
          subGlow: "rgba(244, 63, 94, 0.44)",
          burstSvgs: [SVG.miniHeart, SVG.goldSpark, SVG.diamondSpark],
          particles: [SVG.miniHeart, SVG.roseRibbon, SVG.goldSpark, SVG.roseGoldPetal, SVG.miniHeartSoft, SVG.goldRibbon],
          glow: "radial-gradient(circle at 50% 34%, rgba(251,191,36,0.34), rgba(244,63,94,0.24) 48%, rgba(15,23,42,0.12) 76%, transparent 92%)",
          ringColor: "rgba(253,164,175,0.58)"
        },
        new_year_2027: {
          id: "new_year_2027",
          style: "new_year_2027",
          crestSvg: SVG.nyCrest,
          raysSvg: SVG.nyHaloGold,
          yearText: "2027",
          titleText: "Happy New Year",
          defaultSub: "New Beginnings",
          yearGrad: "linear-gradient(110deg, #fffbeb 0%, #fde68a 26%, #f59e0b 50%, #fef9c3 74%, #fbbf24 100%)",
          yearGlow: "rgba(251, 191, 36, 0.48)",
          titleGrad: "linear-gradient(135deg, #fffbeb 0%, #fde68a 48%, #fbbf24 100%)",
          subCol: "#fef3c7",
          subGlow: "rgba(251, 191, 36, 0.4)",
          particles: [SVG.goldRibbon, SVG.silverRibbon, SVG.goldSpark, SVG.diamondSpark, SVG.starGold],
          glow: "radial-gradient(circle at 50% 32%, rgba(251,191,36,0.34), rgba(99,102,241,0.18) 50%, rgba(15,23,42,0.14) 76%, transparent 92%)",
          ringColor: "rgba(253,224,71,0.56)"
        },
        good_morning_love: {
          id: "good_morning_love",
          style: "sunrise_love",
          heroSvg: SVG.sunLoveHero,
          raysSvg: SVG.sunRaysRose,
          titleText: "Good Morning",
          defaultSub: "My Love ♥",
          subSuffix: " ♥",
          titleGrad: "linear-gradient(135deg, #fffbeb 0%, #fde68a 42%, #fda4af 100%)",
          subCol: "#fecdd3",
          burstSvgs: [SVG.miniHeart, SVG.goldSpark],
          particles: [SVG.miniHeart, SVG.roseGoldPetal, SVG.goldSpark, SVG.miniHeartSoft],
          glow: "radial-gradient(circle at 50% 24%, rgba(251,191,36,0.34), rgba(244,63,94,0.22) 46%, transparent 76%)",
          ringColor: "rgba(253,164,175,0.56)"
        },
        good_morning: {
          id: "good_morning",
          style: "sunrise",
          heroSvg: SVG.sunHero,
          raysSvg: SVG.sunRays,
          titleText: "Good Morning",
          defaultSub: "Rise & Shine",
          titleGrad: "linear-gradient(135deg, #fef9c3 0%, #fbbf24 58%, #fb923c 100%)",
          subCol: "#fde68a",
          particles: [SVG.goldPetal, SVG.goldSpark, SVG.miniSun],
          glow: "radial-gradient(circle at 50% 22%, rgba(251,191,36,0.36), rgba(249,115,22,0.14) 44%, transparent 74%)",
          ringColor: "rgba(253,224,71,0.52)"
        },
        good_night_love: {
          id: "good_night_love",
          style: "night_love",
          heroSvg: SVG.moonLoveHero,
          titleText: "Good Night",
          defaultSub: "Sweet Dreams ♥",
          subSuffix: " ♥",
          titleGrad: "linear-gradient(135deg, #fef9c3 0%, #e0e7ff 46%, #f9a8d4 100%)",
          subCol: "#f5d0fe",
          burstSvgs: [SVG.miniHeart, SVG.starGold],
          particles: [SVG.miniHeart, SVG.miniMoon, SVG.starGold, SVG.miniHeartSoft],
          glow: "radial-gradient(circle at 50% 22%, rgba(129,140,248,0.36), rgba(236,72,153,0.18) 46%, transparent 76%)",
          ringColor: "rgba(244,114,182,0.50)"
        },
        good_night: {
          id: "good_night",
          style: "night",
          heroSvg: SVG.moonHero,
          titleText: "Good Night",
          defaultSub: "Sweet Dreams",
          titleGrad: "linear-gradient(135deg, #fef9c3 0%, #e0e7ff 55%, #a5b4fc 100%)",
          subCol: "#c7d2fe",
          particles: [SVG.miniMoon, SVG.star4, SVG.starGold],
          glow: "radial-gradient(circle at 50% 22%, rgba(99,102,241,0.38), rgba(30,58,138,0.16) 46%, transparent 76%)",
          ringColor: "rgba(165,180,252,0.48)"
        },
        love: {
          id: "love",
          style: "love",
          heroClass: "heartbeat",
          heroSvg: SVG.heartHero,
          burstSvgs: [SVG.miniHeart, SVG.goldSpark],
          particles: [SVG.miniHeart, SVG.miniHeartSoft, SVG.roseGoldPetal, SVG.goldSpark],
          glow: "radial-gradient(circle at 50% 62%, rgba(244,63,94,0.34), rgba(190,18,60,0.14) 48%, transparent 76%)",
          ringColor: "rgba(251,113,133,0.62)"
        },
        kiss: {
          id: "kiss",
          style: "kiss_trail",
          glow: "radial-gradient(circle at 50% 44%, rgba(251,113,133,0.24), rgba(244,63,94,0.10) 46%, transparent 76%)",
          ringColor: "rgba(253,164,175,0.52)"
        },
        miss_you: {
          id: "miss_you",
          style: "gentle",
          heroSvg: SVG.missHero,
          particles: [SVG.blueSpark, SVG.blueHeart, SVG.star4],
          glow: "radial-gradient(circle at 50% 46%, rgba(56,189,248,0.30), rgba(99,102,241,0.11) 48%, transparent 74%)",
          ringColor: "rgba(125,211,252,0.52)"
        },
        sorry: {
          id: "sorry",
          style: "gentle",
          heroSvg: SVG.sorryHero,
          particles: [SVG.softPetal, SVG.goldSpark, SVG.star4],
          glow: "radial-gradient(circle at 50% 54%, rgba(244,114,182,0.22), rgba(226,232,240,0.12) 48%, transparent 74%)",
          ringColor: "rgba(251,207,232,0.55)"
        },
        valo_lage_na: {
          id: "valo_lage_na",
          style: "rain_mood",
          glow: "linear-gradient(180deg, rgba(15,23,42,0.42) 0%, rgba(30,58,138,0.16) 46%, rgba(15,23,42,0.28) 100%)"
        }
      };

      const STANDALONE_RULES = [
        { fx: EFFECTS.valo_lage_na, patterns: [/\b(valo|bhalo|vhalo|val|bhal)\s*(lage|lagche|lagteche|lagtese|lagse)\s*na+\b/i, /\b(val|bhal|vhal)l+ag(e|che|tese|teche)?\s*na+\b/i, /\b(valo|bhalo|vhalo)lag(e|che|tese|teche)?na+\b/i, /ভাল[ো]?\s*(লাগে|লাগছে|লাগতেছে)\s*না/, /ভাল্লাগ[ো]?\s*না/, /\bmon\s+kharap\b/i, /মন\s*খারাপ/] },
        { fx: EFFECTS.kiss, patterns: [/\bumm+a+h*\b/i, /\bkiss\b/i, /চুমু/, /😘/, /💋/] },
        { fx: EFFECTS.love, patterns: [/\bi\s*love\s*you\b/i, /\blove\s*you\b/i, /\bluv\s*u\b/i, /\b(valo|bhalo)bash?i\b/i, /ভালোবাসি/, /ভালবাসি/, /\bkolijaa*\b/i, /কলিজা/] },
        { fx: EFFECTS.miss_you, patterns: [/\bmiss\s*(you|u)\b/i, /মিস\s*করছি/, /মনে\s*পড়/] },
        { fx: EFFECTS.sorry, patterns: [/\bsorry\b/i, /মাফ\s*কর/, /সরি/] }
      ];

      let lastPlayedAt = 0;
      let coalesceTimer = null;
      let coalescedPayload = null;
      const pendingByChat = new Map();

      function matchCuratedEffect(text) {
        const clean = String(text || "").trim();
        if (!clean) return null;
        const hasAffection = AFFECTION_RE.test(clean);
        // Priority 1: Happy New Year 2027 (Casual/Formal & Romantic combos)
        if (NEW_YEAR_RE.test(clean)) {
          return hasAffection ? EFFECTS.new_year_2027_love : EFFECTS.new_year_2027;
        }
        // Priority 2: Romantic Good Morning / Good Night combos (with jaan, kolija, baby, etc.)
        if (MORNING_RE.test(clean)) {
          return hasAffection ? EFFECTS.good_morning_love : EFFECTS.good_morning;
        }
        if (NIGHT_RE.test(clean)) {
          return hasAffection ? EFFECTS.good_night_love : EFFECTS.good_night;
        }
        // Priority 3: Standalone curated effects
        for (const rule of STANDALONE_RULES) {
          if (rule.patterns.some((re) => re.test(clean))) return rule.fx;
        }
        return null;
      }

      function extractPetNameLabel(text) {
        const m = String(text || "").match(/(?<!\d\s)\b(jan)\b(?!\s*\d)|\b(jaa+n+|janu+|jaanu+|kolijaa*|bab[eyu]+|bby|bb|shonaa*|sonaa*|pakhi|jaanpakhi|janpakhi|moyna|darling|sweetheart|sweet[iy]e?|honey|cutie|wifey|hubby|bou|jamai|priyo(?:tom[a]?)?|jaan-?e-?man)\b|(জানু|জানপাখি|সোনাপাখি|জান(?![ু]?[যয়য়]ার)|কলিজা|বেবি|বাবু|সোনা|পাখি|ম[য়য়]না|বউ|জামাই|ভাল[ো]?বাসা|প্রি[য়য়](?:তমা|তম)?|সুইটহার্ট|ডার্লিং|হানি|কিউটি)/i);
        if (!m) return "";
        const raw = (m[1] || m[2] || m[3] || "").trim();
        if (!raw) return "";
        if (/^(?:bb|bby)$/i.test(raw)) return "Baby";
        return raw.charAt(0).toUpperCase() + raw.slice(1);
      }

      let extendedResetTimer = null;

      function playCuratedEffect(fx, rawText = "", opts = {}) {
        if (!fx) return;
        const now = Date.now();
        if (now - lastPlayedAt < 950) return;
        lastPlayedAt = now;

        const isExt = Boolean(opts && opts.extended);
        const durMult = isExt ? 1.45 : 1;
        if (extendedResetTimer) {
          clearTimeout(extendedResetTimer);
          extendedResetTimer = null;
        }
        stage.classList.toggle("we-extended", isExt);
        if (isExt) {
          extendedResetTimer = setTimeout(() => {
            stage.classList.remove("we-extended");
            extendedResetTimer = null;
          }, 4200);
        }

        const frag = document.createDocumentFragment();

        if (fx.glow) {
          const glowEl = document.createElement("div");
          glowEl.className = "we-glow";
          glowEl.style.background = fx.glow;
          frag.appendChild(glowEl);
          setTimeout(() => glowEl.remove(), isExt ? 4050 : 2800);
        }

        if (fx.raysSvg) {
          const rays = document.createElement("div");
          rays.className = "we-sun-rays";
          rays.innerHTML = fx.raysSvg;
          frag.appendChild(rays);
          setTimeout(() => rays.remove(), isExt ? 3850 : 2700);
        }

        // Dedicated Happy New Year 2027 choreographer (Classy Casual/Formal & Romantic Heart-Halo)
        if (fx.style === "new_year_2027" || fx.style === "new_year_2027_love") {
          const isRomantic = fx.style === "new_year_2027_love";
          const cleanupMs = isExt ? 5100 : 4000;

          // 0. Luminous atmospheric aurora sweep + romantic heartbeat halo
          const aurora = document.createElement("div");
          aurora.className = "we-ny-aurora";
          aurora.style.background = isRomantic
            ? "radial-gradient(ellipse at 50% 24%, rgba(251,113,133,0.28) 0%, rgba(253,224,71,0.18) 38%, transparent 72%)"
            : "radial-gradient(ellipse at 50% 22%, rgba(253,224,71,0.26) 0%, rgba(99,102,241,0.18) 42%, transparent 74%)";
          frag.appendChild(aurora);
          setTimeout(() => aurora.remove(), cleanupMs);

          if (isRomantic) {
            const loveHalo = document.createElement("div");
            loveHalo.className = "we-ny-love-halo";
            frag.appendChild(loveHalo);
            setTimeout(() => loveHalo.remove(), cleanupMs);
          }

          // 1. Concentric celebratory ripple rings behind the 2027 centerpiece
          for (let r = 0; r < 3; r++) {
            const ring = document.createElement("div");
            ring.className = "we-ripple";
            ring.style.top = "44%";
            ring.style.setProperty("--we-ring", fx.ringColor);
            ring.style.setProperty("--we-delay", `${(0.12 + r * 0.28).toFixed(2)}s`);
            frag.appendChild(ring);
            setTimeout(() => ring.remove(), isExt ? 3400 : 2600);
          }

          // 2. Choreographed aerial fireworks (4 crisp sky bursts, lightweight 60fps)
          const fireworks = isRomantic
            ? [
                { x: 18, y: 20, s: 1.06, d: 0.04, core: "rgba(253, 164, 175, 0.96)", cols: ["#fda4af", "#fde68a", "#fb7185", "#fff1f2"] },
                { x: 82, y: 18, s: 1.10, d: 0.28, core: "rgba(253, 224, 71, 0.94)",  cols: ["#fde68a", "#fbcfe8", "#fbbf24", "#fffbeb"] },
                { x: 74, y: 34, s: 0.88, d: 0.62, core: "rgba(244, 63, 94, 0.92)",   cols: ["#fb7185", "#fef08a", "#f9a8d4", "#ffe4e6"] },
                { x: 24, y: 35, s: 0.86, d: 0.92, core: "rgba(251, 191, 36, 0.90)",  cols: ["#fde68a", "#fda4af", "#fef9c3", "#f472b6"] }
              ]
            : [
                { x: 18, y: 20, s: 1.08, d: 0.04, core: "rgba(253, 224, 71, 0.96)",  cols: ["#fde68a", "#fbbf24", "#fffbeb", "#e2e8f0"] },
                { x: 82, y: 18, s: 1.12, d: 0.28, core: "rgba(254, 240, 138, 0.94)", cols: ["#fef08a", "#93c5fd", "#f59e0b", "#ffffff"] },
                { x: 74, y: 34, s: 0.88, d: 0.62, core: "rgba(186, 230, 253, 0.92)", cols: ["#bae6fd", "#fde68a", "#c7d2fe", "#ffffff"] },
                { x: 24, y: 35, s: 0.86, d: 0.92, core: "rgba(251, 191, 36, 0.90)",  cols: ["#fef9c3", "#fde68a", "#bae6fd", "#f59e0b"] }
              ];

          fireworks.forEach((fw) => {
            const fwEl = document.createElement("div");
            fwEl.className = "we-ny-firework";
            fwEl.style.setProperty("--fw-x", `${fw.x}%`);
            fwEl.style.setProperty("--fw-y", `${fw.y}%`);
            fwEl.style.setProperty("--fw-s", `${fw.s}`);
            fwEl.style.setProperty("--fw-d", `${fw.d}s`);
            fwEl.style.setProperty("--fw-core", fw.core);

            const core = document.createElement("div");
            core.className = "we-ny-fw-core";
            fwEl.appendChild(core);

            const rayCount = 12;
            for (let k = 0; k < rayCount; k++) {
              const ray = document.createElement("div");
              ray.className = "we-ny-fw-ray";
              const angle = Math.round((k / rayCount) * 360 + (Math.random() * 10 - 5));
              const len = 42 + Math.round(Math.random() * 26);
              ray.style.setProperty("--ray-a", `${angle}deg`);
              ray.style.setProperty("--ray-len", `${len}px`);
              ray.style.setProperty("--ray-col", fw.cols[k % fw.cols.length]);
              fwEl.appendChild(ray);
            }

            const sparkCount = 8;
            for (let sp = 0; sp < sparkCount; sp++) {
              const angle = (sp / sparkCount) * Math.PI * 2 + (Math.random() * 0.25 - 0.12);
              const dist = 46 + Math.round(Math.random() * 44);
              const sx = Math.round(Math.cos(angle) * dist);
              const sy = Math.round(Math.sin(angle) * dist);
              const dot = document.createElement("div");
              const useHeartSpark = isRomantic && sp % 3 === 0;
              dot.className = "we-ny-fw-spark" + (useHeartSpark ? " svg-spark" : "");
              if (useHeartSpark) {
                dot.innerHTML = SVG.miniHeart;
                dot.style.setProperty("--sp-s", `${13 + Math.round(Math.random() * 4)}px`);
              } else {
                dot.style.setProperty("--sp-s", `${4.5 + Math.round(Math.random() * 3)}px`);
                dot.style.setProperty("--sp-col", fw.cols[sp % fw.cols.length]);
              }
              dot.style.setProperty("--sp-x", `${sx}px`);
              dot.style.setProperty("--sp-y", `${sy}px`);
              dot.style.setProperty("--sp-d", `${(fw.d + 0.05 + (sp % 3) * 0.03).toFixed(2)}s`);
              fwEl.appendChild(dot);
            }

            frag.appendChild(fwEl);
            setTimeout(() => fwEl.remove(), cleanupMs);
          });

          // 3. Subtle twinkling sky stars
          const starSvgs = isRomantic ? [SVG.goldSpark, SVG.diamondSpark] : [SVG.starGold, SVG.diamondSpark, SVG.star4];
          for (let s = 0; s < 6; s++) {
            const st = document.createElement("div");
            st.className = "we-twinkle-star";
            st.innerHTML = starSvgs[s % starSvgs.length];
            st.style.setProperty("--we-x", `${10 + s * 15 + Math.round(Math.random() * 4)}%`);
            st.style.setProperty("--we-y", `${9 + Math.round(Math.random() * 24)}%`);
            st.style.setProperty("--we-size", `${12 + Math.round(Math.random() * 8)}px`);
            st.style.setProperty("--we-dur", `${((2.0 + Math.random() * 0.7) * durMult).toFixed(2)}s`);
            st.style.setProperty("--we-delay", `${(Math.random() * 0.45).toFixed(2)}s`);
            frag.appendChild(st);
            setTimeout(() => st.remove(), cleanupMs);
          }

          // 4. Radial micro-burst around centerpiece
          const burstList = isRomantic ? (fx.burstSvgs || [SVG.miniHeart, SVG.goldSpark]) : [SVG.goldSpark, SVG.diamondSpark];
          const burstCount = isRomantic ? 8 : 6;
          for (let b = 0; b < burstCount; b++) {
            const angle = (b / burstCount) * Math.PI * 2 + (Math.random() * 0.28 - 0.14);
            const dist = 76 + Math.round(Math.random() * 52);
            const bx = Math.round(Math.cos(angle) * dist);
            const by = Math.round(Math.sin(angle) * dist);
            const el = document.createElement("div");
            el.className = "we-burst";
            el.style.top = "44%";
            el.innerHTML = burstList[b % burstList.length];
            el.style.setProperty("--we-bx", `${bx}px`);
            el.style.setProperty("--we-by", `${by}px`);
            el.style.setProperty("--we-size", `${14 + Math.round(Math.random() * 8)}px`);
            el.style.setProperty("--we-rot", `${Math.round((Math.random() - 0.5) * 60)}deg`);
            el.style.setProperty("--we-delay", `${(0.12 + b * 0.032).toFixed(2)}s`);
            frag.appendChild(el);
            setTimeout(() => el.remove(), 2250);
          }

          // 5. Grand 2027 Centerpiece (Crest + Metallic 2027 + Calligraphy + Personalized Subtitle)
          const center = document.createElement("div");
          center.className = "we-ny-centerpiece";

          const crest = document.createElement("div");
          crest.className = "we-ny-crest" + (isRomantic ? " romantic" : "");
          crest.innerHTML = fx.crestSvg;
          center.appendChild(crest);

          const yearEl = document.createElement("div");
          yearEl.className = "we-ny-year";
          yearEl.style.setProperty("--we-ny-year-grad", fx.yearGrad);
          yearEl.style.setProperty("--we-ny-year-glow", fx.yearGlow);
          yearEl.textContent = fx.yearText;
          center.appendChild(yearEl);

          const titleEl = document.createElement("div");
          titleEl.className = "we-ny-title";
          titleEl.style.setProperty("--we-ny-title-grad", fx.titleGrad);
          titleEl.textContent = fx.titleText;
          center.appendChild(titleEl);

          const pet = isRomantic && fx.subSuffix ? extractPetNameLabel(rawText) : "";
          const subStr = pet ? `${pet}${fx.subSuffix}` : (fx.defaultSub || "");
          if (subStr) {
            const subEl = document.createElement("div");
            subEl.className = "we-ny-sub";
            subEl.style.setProperty("--we-ny-sub-col", fx.subCol);
            subEl.style.setProperty("--we-ny-sub-glow", fx.subGlow);
            subEl.textContent = subStr;
            center.appendChild(subEl);
          }
          frag.appendChild(center);
          setTimeout(() => center.remove(), cleanupMs);

          // 6. Graceful falling champagne confetti, ribbons & sparkles
          const confettiSvgs = fx.particles || [SVG.goldRibbon, SVG.goldSpark];
          const confettiCount = 14;
          for (let i = 0; i < confettiCount; i++) {
            const c = document.createElement("div");
            c.className = "we-ny-confetti";
            c.innerHTML = confettiSvgs[i % confettiSvgs.length];
            const x = 5 + Math.random() * 90;
            const size = 14 + Math.round(Math.random() * 9);
            const dur = ((2.2 + Math.random() * 0.75) * durMult).toFixed(2);
            const delay = (Math.random() * 0.75).toFixed(2);
            const swayDir = i % 2 === 0 ? 1 : -1;
            c.style.setProperty("--nc-x", `${x.toFixed(1)}%`);
            c.style.setProperty("--nc-s", `${size}px`);
            c.style.setProperty("--nc-dur", `${dur}s`);
            c.style.setProperty("--nc-d", `${delay}s`);
            c.style.setProperty("--nc-sway1", `${swayDir * (14 + Math.round(Math.random() * 18))}px`);
            c.style.setProperty("--nc-sway2", `${-swayDir * (12 + Math.round(Math.random() * 20))}px`);
            c.style.setProperty("--nc-drift", `${swayDir * (16 + Math.round(Math.random() * 24))}px`);
            c.style.setProperty("--nc-rot", `${Math.round((Math.random() - 0.5) * 240)}deg`);
            c.style.setProperty("--nc-op", "0.92");
            frag.appendChild(c);
            setTimeout(() => c.remove(), Math.ceil((parseFloat(dur) + parseFloat(delay)) * 1000) + 180);
          }

          // 7. Rising crystal hearts (romantic) or rising golden starlight embers (standard)
          const riseList = isRomantic
            ? [SVG.miniHeart, SVG.miniHeartSoft, SVG.roseGoldPetal, SVG.goldSpark]
            : [SVG.goldSpark, SVG.diamondSpark, SVG.starGold];
          const riseCount = isRomantic ? 10 : 6;
          for (let h = 0; h < riseCount; h++) {
            const p = document.createElement("div");
            p.className = "we-particle";
            p.innerHTML = riseList[h % riseList.length];
            const x = 6 + Math.random() * 88;
            const size = isRomantic ? (15 + Math.round(Math.random() * 11)) : (12 + Math.round(Math.random() * 8));
            const dur = ((2.1 + Math.random() * 0.8) * durMult).toFixed(2);
            const delay = (0.08 + Math.random() * 0.55).toFixed(2);
            const swayDir = h % 2 === 0 ? 1 : -1;
            p.style.setProperty("--we-x", `${x.toFixed(1)}%`);
            p.style.setProperty("--we-size", `${size}px`);
            p.style.setProperty("--we-dur", `${dur}s`);
            p.style.setProperty("--we-delay", `${delay}s`);
            p.style.setProperty("--we-sway1", `${swayDir * (14 + Math.round(Math.random() * 16))}px`);
            p.style.setProperty("--we-sway2", `${-swayDir * (12 + Math.round(Math.random() * 16))}px`);
            p.style.setProperty("--we-drift", `${swayDir * (16 + Math.round(Math.random() * 22))}px`);
            p.style.setProperty("--we-rot", `${Math.round((Math.random() - 0.5) * 44)}deg`);
            p.style.setProperty("--we-op", "0.92");
            frag.appendChild(p);
            setTimeout(() => p.remove(), Math.ceil((parseFloat(dur) + parseFloat(delay)) * 1000) + 180);
          }

          stage.appendChild(frag);
          return;
        }

        // Dedicated Flying Kiss Trail choreographer (curved heart trail -> petal & sparkle bloom)
        if (fx.style === "kiss_trail") {
          const arcWrap = document.createElement("div");
          arcWrap.className = "we-kiss-arc-svg";
          arcWrap.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
            <defs>
              <linearGradient id="weKTrailGrad" x1="22%" y1="86%" x2="52%" y2="40%">
                <stop offset="0%" stop-color="#FDA4AF" stop-opacity="0.15"/>
                <stop offset="52%" stop-color="#FB7185" stop-opacity="0.9"/>
                <stop offset="100%" stop-color="#FEF08A" stop-opacity="0.95"/>
              </linearGradient>
            </defs>
            <path class="we-kiss-ribbon glow" d="M 22 84 C 36 74, 68 62, 50 42" stroke="url(#weKTrailGrad)" stroke-width="2.4" pathLength="260"/>
            <path class="we-kiss-ribbon" d="M 22 84 C 36 74, 68 62, 50 42" stroke="url(#weKTrailGrad)" stroke-width="0.95" pathLength="260"/>
          </svg>`;
          frag.appendChild(arcWrap);
          setTimeout(() => arcWrap.remove(), 1450);

          const flyer = document.createElement("div");
          flyer.className = "we-kiss-flyer";
          flyer.innerHTML = SVG.miniHeart;
          frag.appendChild(flyer);
          setTimeout(() => flyer.remove(), 900);

          // Staggered heart & sparkle trail breadcrumbs along the curve
          const trailPts = [
            { x: 26, y: 81, d: 0.06, s: 12, svg: SVG.miniHeartSoft },
            { x: 35, y: 74, d: 0.14, s: 15, svg: SVG.goldSpark },
            { x: 47, y: 67, d: 0.22, s: 14, svg: SVG.miniHeart },
            { x: 57, y: 59, d: 0.30, s: 13, svg: SVG.roseGoldPetal },
            { x: 58, y: 51, d: 0.38, s: 16, svg: SVG.goldSpark },
            { x: 53, y: 45, d: 0.46, s: 14, svg: SVG.miniHeartSoft }
          ];
          for (const pt of trailPts) {
            const dot = document.createElement("div");
            dot.className = "we-kiss-trail-dot";
            dot.innerHTML = pt.svg;
            dot.style.setProperty("--kt-x", `${pt.x}%`);
            dot.style.setProperty("--kt-y", `${pt.y}%`);
            dot.style.setProperty("--kt-s", `${pt.s}px`);
            dot.style.setProperty("--kt-d", `${pt.d}s`);
            dot.style.setProperty("--kt-dx", `${Math.round((Math.random() - 0.5) * 26)}px`);
            frag.appendChild(dot);
            setTimeout(() => dot.remove(), 1550);
          }

          // Apex soft blush flash & 2 delicate ripples right as the flying heart arrives
          const apexGlow = document.createElement("div");
          apexGlow.className = "we-kiss-apex-glow";
          frag.appendChild(apexGlow);
          setTimeout(() => apexGlow.remove(), 1800);

          for (let r = 0; r < 2; r++) {
            const ring = document.createElement("div");
            ring.className = "we-ripple";
            ring.style.top = "42%";
            ring.style.setProperty("--we-ring", fx.ringColor);
            ring.style.setProperty("--we-delay", `${(0.54 + r * 0.22).toFixed(2)}s`);
            frag.appendChild(ring);
            setTimeout(() => ring.remove(), 2200);
          }

          // Radial 360-degree petal, heart & champagne-sparkle bloom at apex
          const bloomSvgs = [SVG.roseGoldPetal, SVG.miniHeart, SVG.goldSpark, SVG.miniHeartSoft, SVG.softPetal, SVG.blushPearl];
          const bloomCount = 18;
          for (let b = 0; b < bloomCount; b++) {
            const angle = (b / bloomCount) * Math.PI * 2 + (Math.random() * 0.28 - 0.14);
            const dist = 62 + Math.round(Math.random() * 98);
            const bx = Math.round(Math.cos(angle) * dist);
            const by = Math.round(Math.sin(angle) * dist);
            const el = document.createElement("div");
            el.className = "we-kiss-bloom-p" + (b % 5 === 4 ? " soft" : "");
            el.innerHTML = bloomSvgs[b % bloomSvgs.length];
            el.style.setProperty("--kb-x", `${bx}px`);
            el.style.setProperty("--kb-y", `${by}px`);
            el.style.setProperty("--kb-s", `${13 + Math.round(Math.random() * 12)}px`);
            el.style.setProperty("--kb-r", `${Math.round((Math.random() - 0.5) * 110)}deg`);
            el.style.setProperty("--kb-d", `${(0.54 + (b % 6) * 0.035).toFixed(3)}s`);
            frag.appendChild(el);
            setTimeout(() => el.remove(), 2450);
          }

          stage.appendChild(frag);
          return;
        }

        // Dedicated Monsoon Window Drizzle choreographer for "Valo lage na"
        if (fx.style === "rain_mood") {
          const mistConfigs = [
            { left: "-8%", sx: "-24px", ex: "28px", d: "0s" },
            { left: "38%", sx: "22px", ex: "-26px", d: "0.18s" }
          ];
          mistConfigs.forEach((mc) => {
            const mist = document.createElement("div");
            mist.className = "we-rain-mist";
            mist.style.left = mc.left;
            mist.style.setProperty("--rm-sx", mc.sx);
            mist.style.setProperty("--rm-ex", mc.ex);
            mist.style.setProperty("--rm-d", mc.d);
            frag.appendChild(mist);
            setTimeout(() => mist.remove(), 3150);
          });

          const streakCount = 26;
          for (let i = 0; i < streakCount; i++) {
            const drop = document.createElement("div");
            drop.className = "we-rain-streak";
            const xPct = (3 + (i * 3.75) + (Math.random() * 2.5 - 1.25)) % 98;
            const hPx = 46 + Math.round(Math.random() * 48);
            const wPx = (1.7 + Math.random() * 1.1).toFixed(2);
            const dur = (0.78 + Math.random() * 0.52).toFixed(2);
            const delay = (Math.random() * 0.85).toFixed(2);
            const op = (0.58 + Math.random() * 0.36).toFixed(2);
            drop.style.setProperty("--rs-x", `${xPct.toFixed(1)}%`);
            drop.style.setProperty("--rs-h", `${hPx}px`);
            drop.style.setProperty("--rs-w", `${wPx}px`);
            drop.style.setProperty("--rs-dur", `${dur}s`);
            drop.style.setProperty("--rs-d", `${delay}s`);
            drop.style.setProperty("--rs-op", op);
            frag.appendChild(drop);
            setTimeout(() => drop.remove(), 3200);
          }

          const rippleSpots = [
            { x: 18, y: 74, s: 38, d: 0.42 },
            { x: 46, y: 80, s: 48, d: 0.68 },
            { x: 76, y: 72, s: 40, d: 0.88 },
            { x: 31, y: 86, s: 44, d: 1.15 },
            { x: 64, y: 84, s: 46, d: 1.38 },
            { x: 84, y: 78, s: 36, d: 1.62 },
            { x: 52, y: 70, s: 42, d: 1.85 }
          ];
          rippleSpots.forEach((rp) => {
            const rip = document.createElement("div");
            rip.className = "we-rain-ripple";
            rip.style.setProperty("--rr-x", `${rp.x}%`);
            rip.style.setProperty("--rr-y", `${rp.y}%`);
            rip.style.setProperty("--rr-s", `${rp.s}px`);
            rip.style.setProperty("--rr-d", `${rp.d}s`);
            frag.appendChild(rip);
            setTimeout(() => rip.remove(), 3300);
          });

          const beadSpots = [
            { x: 16, y: 26, s: 5.5, dy: 72, d: 0.25 },
            { x: 38, y: 34, s: 6.5, dy: 88, d: 0.55 },
            { x: 62, y: 22, s: 5, dy: 64, d: 0.4 },
            { x: 79, y: 38, s: 6, dy: 78, d: 0.72 },
            { x: 50, y: 46, s: 5.5, dy: 68, d: 0.9 }
          ];
          beadSpots.forEach((bd) => {
            const bead = document.createElement("div");
            bead.className = "we-rain-bead";
            bead.style.setProperty("--rb-x", `${bd.x}%`);
            bead.style.setProperty("--rb-y", `${bd.y}%`);
            bead.style.setProperty("--rb-s", `${bd.s}px`);
            bead.style.setProperty("--rb-dy", `${bd.dy}px`);
            bead.style.setProperty("--rb-d", `${bd.d}s`);
            frag.appendChild(bead);
            setTimeout(() => bead.remove(), 3350);
          });

          // Distant soft cloud-lightning glow (silent double-pulse on upper horizon)
          const lightning = document.createElement("div");
          lightning.className = "we-rain-lightning";
          frag.appendChild(lightning);
          setTimeout(() => lightning.remove(), 3000);

          // Secondary concentric echo rings on 3 main puddle ripples
          [
            { x: 46, y: 80, s: 58, d: 0.86 },
            { x: 31, y: 86, s: 54, d: 1.33 },
            { x: 64, y: 84, s: 56, d: 1.56 }
          ].forEach((rp) => {
            const echo = document.createElement("div");
            echo.className = "we-rain-ripple";
            echo.style.setProperty("--rr-x", `${rp.x}%`);
            echo.style.setProperty("--rr-y", `${rp.y}%`);
            echo.style.setProperty("--rr-s", `${rp.s}px`);
            echo.style.setProperty("--rr-d", `${rp.d}s`);
            frag.appendChild(echo);
            setTimeout(() => echo.remove(), 3350);
          });

          // 4 translucent wind-blown rain-soaked leaves drifting softly across the breeze
          const rainLeafSvg = `<svg viewBox="0 0 32 32" fill="none"><path d="M26 5C16 6 9 12 6 24C16 24 24 18 26 5Z" fill="#94A3B8" fill-opacity="0.72" stroke="#E0F2FE" stroke-opacity="0.65" stroke-width="1.1"/><path d="M7 23C12 18 18 13 24 7" stroke="#BAE6FD" stroke-opacity="0.8" stroke-width="1.1" stroke-linecap="round"/></svg>`;
          const leafConfigs = [
            { x: 82, y: 12, s: 20, mx: -48, my: 118, ex: -115, ey: 255, r0: -12, r1: 28, r2: 72, dur: 2.7, d: 0.12 },
            { x: 64, y: 8,  s: 17, mx: -38, my: 132, ex: -92,  ey: 270, r0: 16,  r1: -22, r2: 44, dur: 2.9, d: 0.45 },
            { x: 90, y: 28, s: 19, mx: -54, my: 108, ex: -128, ey: 235, r0: -25, r1: 18, r2: 64, dur: 2.6, d: 0.78 },
            { x: 42, y: 14, s: 16, mx: -34, my: 124, ex: -84,  ey: 248, r0: 8,   r1: 36, r2: 80, dur: 2.8, d: 1.05 }
          ];
          leafConfigs.forEach((lf) => {
            const el = document.createElement("div");
            el.className = "we-rain-leaf";
            el.innerHTML = rainLeafSvg;
            el.style.setProperty("--rl-x", `${lf.x}%`);
            el.style.setProperty("--rl-y", `${lf.y}%`);
            el.style.setProperty("--rl-s", `${lf.s}px`);
            el.style.setProperty("--rl-mx", `${lf.mx}px`);
            el.style.setProperty("--rl-my", `${lf.my}px`);
            el.style.setProperty("--rl-ex", `${lf.ex}px`);
            el.style.setProperty("--rl-ey", `${lf.ey}px`);
            el.style.setProperty("--rl-r0", `${lf.r0}deg`);
            el.style.setProperty("--rl-r1", `${lf.r1}deg`);
            el.style.setProperty("--rl-r2", `${lf.r2}deg`);
            el.style.setProperty("--rl-dur", `${lf.dur}s`);
            el.style.setProperty("--rl-d", `${lf.d}s`);
            frag.appendChild(el);
            setTimeout(() => el.remove(), 3500);
          });

          stage.appendChild(frag);
          return;
        }

        if (fx.ringColor) {
          for (let r = 0; r < 2; r++) {
            const ring = document.createElement("div");
            ring.className = "we-ripple";
            ring.style.setProperty("--we-ring", fx.ringColor);
            ring.style.setProperty("--we-delay", `${(r * 0.32).toFixed(2)}s`);
            frag.appendChild(ring);
            setTimeout(() => ring.remove(), isExt ? 3000 : 2200);
          }
        }

        // Radial micro-burst around centerpiece for Love / Kiss / Romantic Sunrise & Night
        if (fx.burstSvgs && fx.burstSvgs.length > 0) {
          const burstCount = 6;
          for (let b = 0; b < burstCount; b++) {
            const angle = (b / burstCount) * Math.PI * 2 + (Math.random() * 0.35 - 0.17);
            const dist = 68 + Math.round(Math.random() * 44);
            const bx = Math.round(Math.cos(angle) * dist);
            const by = Math.round(Math.sin(angle) * dist);
            const el = document.createElement("div");
            el.className = "we-burst";
            el.innerHTML = fx.burstSvgs[b % fx.burstSvgs.length];
            el.style.setProperty("--we-bx", `${bx}px`);
            el.style.setProperty("--we-by", `${by}px`);
            el.style.setProperty("--we-size", `${14 + Math.round(Math.random() * 8)}px`);
            el.style.setProperty("--we-rot", `${Math.round((Math.random() - 0.5) * 60)}deg`);
            el.style.setProperty("--we-delay", `${(0.08 + b * 0.03).toFixed(2)}s`);
            frag.appendChild(el);
            setTimeout(() => el.remove(), 1800);
          }
        }

        if (fx.style === "night" || fx.style === "night_love") {
          const starSvgs = [SVG.star4, SVG.starGold];
          for (let s = 0; s < 6; s++) {
            const st = document.createElement("div");
            st.className = "we-twinkle-star";
            st.innerHTML = starSvgs[s % starSvgs.length];
            st.style.setProperty("--we-x", `${10 + s * 15 + Math.round(Math.random() * 5)}%`);
            st.style.setProperty("--we-y", `${10 + Math.round(Math.random() * 24)}%`);
            st.style.setProperty("--we-size", `${13 + Math.round(Math.random() * 9)}px`);
            st.style.setProperty("--we-dur", `${((1.8 + Math.random() * 0.7) * durMult).toFixed(2)}s`);
            st.style.setProperty("--we-delay", `${(Math.random() * 0.4).toFixed(2)}s`);
            frag.appendChild(st);
            setTimeout(() => st.remove(), isExt ? 4100 : 2800);
          }
        }

        if (fx.heroSvg) {
          const hero = document.createElement("div");
          hero.className = "we-hero-svg" + (fx.heroClass ? " " + fx.heroClass : "") + (fx.titleText ? " with-title" : "");
          hero.innerHTML = fx.heroSvg;
          frag.appendChild(hero);
          setTimeout(() => hero.remove(), isExt ? 3650 : 2450);
        }

        if (fx.titleText) {
          const titleWrap = document.createElement("div");
          titleWrap.className = "we-title-wrap";
          const mainEl = document.createElement("div");
          mainEl.className = "we-title-main";
          if (fx.titleGrad) mainEl.style.setProperty("--we-title-grad", fx.titleGrad);
          mainEl.textContent = fx.titleText;
          titleWrap.appendChild(mainEl);

          const pet = fx.subSuffix ? extractPetNameLabel(rawText) : "";
          const subStr = pet ? `${pet}${fx.subSuffix}` : (fx.defaultSub || "");
          if (subStr) {
            const subEl = document.createElement("div");
            subEl.className = "we-title-sub";
            if (fx.subCol) subEl.style.setProperty("--we-sub-col", fx.subCol);
            subEl.textContent = subStr;
            titleWrap.appendChild(subEl);
          }
          frag.appendChild(titleWrap);
          setTimeout(() => titleWrap.remove(), isExt ? 4050 : 2850);
        }

        const list = fx.particles || [SVG.goldSpark];
        const count = (fx.style === "night" || fx.style === "night_love") ? 13 : 16;
        for (let i = 0; i < count; i++) {
          const isBokeh = i % 4 === 3;
          const p = document.createElement("div");
          p.className = "we-particle" + (isBokeh ? " soft-depth" : "");
          p.innerHTML = list[i % list.length];
          const x = 6 + Math.random() * 88;
          const size = isBokeh ? (28 + Math.round(Math.random() * 12)) : (16 + Math.round(Math.random() * 13));
          const dur = ((isBokeh ? (2.25 + Math.random() * 0.75) : (1.85 + Math.random() * 0.8)) * durMult).toFixed(2);
          const delay = (Math.random() * 0.48).toFixed(2);
          const swayDir = i % 2 === 0 ? 1 : -1;
          const sway1 = swayDir * (14 + Math.round(Math.random() * 18));
          const sway2 = -swayDir * (12 + Math.round(Math.random() * 20));
          const drift = swayDir * (16 + Math.round(Math.random() * 28));
          const rot = Math.round((Math.random() - 0.5) * 48);
          p.style.setProperty("--we-x", `${x.toFixed(1)}%`);
          p.style.setProperty("--we-size", `${size}px`);
          p.style.setProperty("--we-dur", `${dur}s`);
          p.style.setProperty("--we-delay", `${delay}s`);
          p.style.setProperty("--we-sway1", `${sway1}px`);
          p.style.setProperty("--we-sway2", `${sway2}px`);
          p.style.setProperty("--we-drift", `${drift}px`);
          p.style.setProperty("--we-rot", `${rot}deg`);
          p.style.setProperty("--we-op", isBokeh ? "0.52" : "0.96");
          frag.appendChild(p);
          setTimeout(() => p.remove(), Math.ceil((parseFloat(dur) + parseFloat(delay)) * 1000) + 140);
        }

        stage.appendChild(frag);
      }

      // Trigger immediately on normal send, or coalesce bursts (e.g. multiple scheduled msgs) so ONLY the LAST message determines the effect!
      window.triggerWordEffectForMessage = function (chatUid, text, opts = {}) {
        if (!chatUid) return;
        if (typeof window.isBatterySaverActive === "function" && window.isBatterySaverActive()) return;
        if (opts && opts.onlyIfMatched && !matchCuratedEffect(text)) return;
        if (opts && opts.coalesce) {
          coalescedPayload = { chatUid, text: String(text || "") };
          if (coalesceTimer) clearTimeout(coalesceTimer);
          coalesceTimer = setTimeout(() => {
            coalesceTimer = null;
            const latest = coalescedPayload;
            coalescedPayload = null;
            if (!latest || state.activeChatUid !== latest.chatUid) return;
            const fx = matchCuratedEffect(latest.text);
            if (fx) playCuratedEffect(fx, latest.text);
          }, 160);
          return;
        }
        const fx = matchCuratedEffect(text);
        if (fx) playCuratedEffect(fx, text);
      };

      // When receiver is NOT viewing this chat yet (or opens app later after scheduled/group messages arrived),
      // store the pending effect so opening the chat plays it (with onlyIfMatched preserving group effects across plain replies).
      window.recordPendingWordEffectForChat = function (chatUid, text, ts, opts = {}) {
        if (!chatUid) return;
        if (typeof window.isBatterySaverActive === "function" && window.isBatterySaverActive()) return;
        if (opts && opts.onlyIfMatched && !matchCuratedEffect(text)) return;
        const prev = pendingByChat.get(chatUid);
        const msgTs = Number(ts || Date.now());
        if (prev && prev.ts > msgTs) return;
        pendingByChat.set(chatUid, { text: String(text || ""), ts: msgTs });
        if (db && db.meta) {
          db.meta.put({ key: PENDING_WE_KEY, value: Object.fromEntries(pendingByChat) }).catch(() => {});
        }
      };

      window.consumePendingWordEffectForChat = function (chatUid) {
        if (!chatUid || !pendingByChat.has(chatUid)) return;
        const entry = pendingByChat.get(chatUid);
        pendingByChat.delete(chatUid);
        if (db && db.meta) {
          db.meta.put({ key: PENDING_WE_KEY, value: Object.fromEntries(pendingByChat) }).catch(() => {});
        }
        const fx = matchCuratedEffect(entry && entry.text);
        if (fx) {
          setTimeout(() => {
            if (state.activeChatUid === chatUid) playCuratedEffect(fx, entry && entry.text, { extended: true });
          }, 360);
        }
      };

      // Play pending effect if user unlocks phone or switches back to an already-open chat
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && state.activeChatUid && isChatCurrentlyViewed(state.activeChatUid)) {
          window.consumePendingWordEffectForChat(state.activeChatUid);
        }
      });

      // Restore any persisted pending effects on startup
      setTimeout(async () => {
        if (!db || !db.meta) return;
        const rec = await db.meta.get(PENDING_WE_KEY).catch(() => null);
        if (rec && rec.value && typeof rec.value === "object") {
          for (const [uid, val] of Object.entries(rec.value)) {
            if (!pendingByChat.has(uid) && val) pendingByChat.set(uid, val);
          }
          if (!document.hidden && state.activeChatUid && isChatCurrentlyViewed(state.activeChatUid) && pendingByChat.has(state.activeChatUid)) {
            window.consumePendingWordEffectForChat(state.activeChatUid);
          }
        }
      }, 250);
    })();

    /* =========================================================================
       NEW YEAR 2027 LIVE COUNTDOWN, MIDNIGHT FINALE & SYNCED FIREWORKS BLAST
       ========================================================================= */
    (function initNewYear2027LiveSpecial() {
      const stage = document.getElementById("word-effect-stage");
      const bar = document.getElementById("ny-2027-bar");
      const labelEl = document.getElementById("ny-2027-label");
      const timerEl = document.getElementById("ny-2027-timer");
      const blastBtn = document.getElementById("btn-ny-firework-blast");
      const homeBar = document.getElementById("home-ny-2027-bar");
      const homeTitleEl = document.getElementById("home-ny-title");
      const homeSubEl = document.getElementById("home-ny-sub");
      const homeTimerEl = document.getElementById("home-ny-timer");
      if (!stage || !bar) return;

      const WINDOW_START = new Date(2026, 11, 30, 0, 0, 0).getTime();
      const MIDNIGHT_2027 = new Date(2027, 0, 1, 0, 0, 0).getTime();
      // Home & 1-on-1 countdown auto-hide right after 12:10 AM on Jan 1, 2027
      const COUNTDOWN_END = new Date(2027, 0, 1, 0, 10, 0).getTime();
      // Group Blast stays active for 3 full days (Jan 1, 2, 3, 2027)
      const GROUP_BLAST_END = new Date(2027, 0, 4, 0, 0, 0).getTime();
      const MIDNIGHT_DONE_KEY = "ny_2027_midnight_played";

      const LOCAL_BLAST_COOLDOWN_MS = 1500;
      const REMOTE_SENDER_COOLDOWN_MS = 1200;

      const PALETTES = [
        { core: "rgba(253, 224, 71, 0.96)",  cols: ["#fde68a", "#fbbf24", "#fffbeb", "#e2e8f0"] },
        { core: "rgba(253, 164, 175, 0.96)", cols: ["#fda4af", "#fb7185", "#fde68a", "#fff1f2"] },
        { core: "rgba(125, 211, 252, 0.94)", cols: ["#7dd3fc", "#38bdf8", "#fef08a", "#ffffff"] },
        { core: "rgba(110, 231, 183, 0.94)", cols: ["#6ee7b7", "#34d399", "#fde68a", "#fffbeb"] },
        { core: "rgba(196, 181, 253, 0.94)", cols: ["#c4b5fd", "#a78bfa", "#f9a8d4", "#fffbeb"] }
      ];

      let lastCountShown = -1;
      let lastLocalBlastAt = 0;
      let cooldownTimer = null;
      const lastRemoteBlastBySender = new Map();

      function isActiveGroupChat() {
        return Boolean(state.activeChatUid && String(state.activeChatUid).startsWith("grp_"));
      }

      function spawnSyncedFirework(xPct, yPct, paletteIdx = 0, senderTag = "") {
        if (typeof window.isBatterySaverActive === "function" && window.isBatterySaverActive()) return;
        // Hard cap concurrent firework containers on stage to guarantee locked 60fps
        if (stage.querySelectorAll(".we-ny-firework").length >= 10) return;
        const pal = PALETTES[Math.abs(Number(paletteIdx) || 0) % PALETTES.length];
        const x = Math.max(10, Math.min(90, Number(xPct) || 50));
        const y = Math.max(12, Math.min(66, Number(yPct) || 28));
        const scale = (1.02 + Math.random() * 0.32).toFixed(2);

        const fwEl = document.createElement("div");
        fwEl.className = "we-ny-firework";
        fwEl.style.setProperty("--fw-x", `${x.toFixed(1)}%`);
        fwEl.style.setProperty("--fw-y", `${y.toFixed(1)}%`);
        fwEl.style.setProperty("--fw-s", scale);
        fwEl.style.setProperty("--fw-d", "0s");
        fwEl.style.setProperty("--fw-core", pal.core);

        const core = document.createElement("div");
        core.className = "we-ny-fw-core";
        fwEl.appendChild(core);

        const rayCount = 12;
        for (let k = 0; k < rayCount; k++) {
          const ray = document.createElement("div");
          ray.className = "we-ny-fw-ray";
          const angle = Math.round((k / rayCount) * 360 + (Math.random() * 10 - 5));
          const len = 46 + Math.round(Math.random() * 28);
          ray.style.setProperty("--ray-a", `${angle}deg`);
          ray.style.setProperty("--ray-len", `${len}px`);
          ray.style.setProperty("--ray-col", pal.cols[k % pal.cols.length]);
          fwEl.appendChild(ray);
        }

        const sparkCount = 8;
        for (let sp = 0; sp < sparkCount; sp++) {
          const angle = (sp / sparkCount) * Math.PI * 2 + (Math.random() * 0.25 - 0.12);
          const dist = 50 + Math.round(Math.random() * 48);
          const dot = document.createElement("div");
          dot.className = "we-ny-fw-spark";
          dot.style.setProperty("--sp-s", `${5 + Math.round(Math.random() * 3)}px`);
          dot.style.setProperty("--sp-col", pal.cols[sp % pal.cols.length]);
          dot.style.setProperty("--sp-x", `${Math.round(Math.cos(angle) * dist)}px`);
          dot.style.setProperty("--sp-y", `${Math.round(Math.sin(angle) * dist)}px`);
          dot.style.setProperty("--sp-d", `${(0.04 + (sp % 3) * 0.03).toFixed(2)}s`);
          fwEl.appendChild(dot);
        }

        if (senderTag) {
          const tag = document.createElement("div");
          tag.className = "we-ny-fw-tag";
          tag.textContent = senderTag;
          fwEl.appendChild(tag);
        }

        stage.appendChild(fwEl);
        setTimeout(() => fwEl.remove(), 1750);
      }

      // Smooth 60fps sky barrage (3 big crisp multi-color fireworks per tap!)
      function launchFireworkSalvo(leadX, leadY, leadPalette, senderTag = "", count = 3) {
        const salvoSize = Math.max(1, Math.min(4, Number(count) || 3));
        spawnSyncedFirework(leadX, leadY, leadPalette, senderTag);
        for (let i = 1; i < salvoSize; i++) {
          const delayMs = i * 140 + Math.round(Math.random() * 50);
          const rx = Math.round(14 + Math.random() * 72);
          const ry = Math.round(14 + Math.random() * 46);
          const rp = (leadPalette + i) % PALETTES.length;
          setTimeout(() => {
            spawnSyncedFirework(rx, ry, rp, "");
          }, delayMs);
        }
      }

      function showCountdownNumber(num) {
        if (document.hidden) return;
        const el = document.createElement("div");
        el.className = "we-ny-countdown-num";
        el.textContent = String(num);
        stage.appendChild(el);
        setTimeout(() => el.remove(), 980);
        if (navigator.vibrate) {
          try { navigator.vibrate(18); } catch {}
        }
      }

      function playMidnight2027Finale() {
        if (typeof window.triggerWordEffectForMessage === "function") {
          window.triggerWordEffectForMessage(state.activeChatUid || "ny2027", "Happy New Year 2027!");
        }
        const bursts = [
          { x: 18, y: 20, p: 0, t: 100 },
          { x: 82, y: 18, p: 1, t: 280 },
          { x: 50, y: 16, p: 2, t: 480 },
          { x: 24, y: 36, p: 3, t: 720 },
          { x: 76, y: 34, p: 4, t: 960 },
          { x: 38, y: 24, p: 0, t: 1240 },
          { x: 64, y: 26, p: 1, t: 1520 },
          { x: 50, y: 40, p: 2, t: 1800 }
        ];
        bursts.forEach((b) => {
          setTimeout(() => spawnSyncedFirework(b.x, b.y, b.p, ""), b.t);
        });
        if (navigator.vibrate) {
          try { navigator.vibrate([40, 60, 40, 60, 120]); } catch {}
        }
      }
      window.playMidnight2027Finale = playMidnight2027Finale;

      function launchSyncedFireworkBlast() {
        // Strictly group-only & anti-spam cooldown enforced
        if (!isActiveGroupChat()) return false;
        const now = Date.now();
        if (now < WINDOW_START || now > GROUP_BLAST_END) return false;
        if (now - lastLocalBlastAt < LOCAL_BLAST_COOLDOWN_MS) return false;
        lastLocalBlastAt = now;

        const x = Math.round(16 + Math.random() * 68);
        const y = Math.round(16 + Math.random() * 38);
        const paletteIdx = Math.floor(Math.random() * PALETTES.length);

        launchFireworkSalvo(x, y, paletteIdx, "", 3);
        if (blastBtn) {
          blastBtn.classList.add("is-pop", "is-cooldown");
          blastBtn.disabled = true;
          setTimeout(() => blastBtn.classList.remove("is-pop"), 150);
          if (cooldownTimer) clearTimeout(cooldownTimer);
          cooldownTimer = setTimeout(() => {
            blastBtn.classList.remove("is-cooldown");
            blastBtn.disabled = false;
            cooldownTimer = null;
          }, LOCAL_BLAST_COOLDOWN_MS);
        }
        if (navigator.vibrate) {
          try { navigator.vibrate([18, 28, 18]); } catch {}
        }

        const targetUid = state.activeChatUid;
        if (targetUid && String(targetUid).startsWith("grp_") && state.mode === "firebase" && typeof pushControlEnvelope === "function") {
          pushControlEnvelope(targetUid, {
            type: "ny_firework_tap",
            x,
            y,
            paletteIdx,
            salvo: 3
          }).catch(() => {});
        }
        return true;
      }
      window.launchSyncedFireworkBlast = launchSyncedFireworkBlast;

      window.handleIncomingNyFireworkTap = function (env) {
        if (!env || !env.senderUid || !env.groupId) return;
        if (!String(env.groupId).startsWith("grp_")) return;
        if (state.user && env.senderUid === state.user.uid) return;
        const now = Date.now();
        if (now > GROUP_BLAST_END) return;
        const ts = Number(env.timestamp || 0);
        if (ts > 0 && Math.abs(now - ts) > 15000) return;
        // Per-sender anti-spam guard
        const prevFromSender = lastRemoteBlastBySender.get(env.senderUid) || 0;
        if (now - prevFromSender < REMOTE_SENDER_COOLDOWN_MS) return;
        lastRemoteBlastBySender.set(env.senderUid, now);

        const targetChatUid = env.groupId;
        if (!isChatCurrentlyViewed(targetChatUid)) return;
        const rawName = String(env.senderName || env.senderUsername || "Friend").trim();
        const shortName = rawName.split(/\s+/)[0].slice(0, 14) || "Friend";
        launchFireworkSalvo(env.x, env.y, env.paletteIdx, `✦ ${shortName}`, Math.min(3, Number(env.salvo) || 3));
        if (navigator.vibrate) {
          try { navigator.vibrate(14); } catch {}
        }
      };

      if (blastBtn) {
        blastBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          launchSyncedFireworkBlast();
        });
      }

      const NY_OFFICIAL_UID = "__ny2027_official__";
      const NY_OFFICIAL_DELIVERED_KEY = "ny_2027_official_chat_v2";
      const OFFICIAL_WINDOW_END = new Date(2027, 0, 6, 0, 0, 0).getTime();
      const NY_OFFICIAL_GREETING_TEXT = [
        "Happy New Year 2027 · শুভ নববর্ষ ২০২৭",
        "",
        "প্রিয় নিরিবিলি ব্যবহারকারী,",
        "নতুন বছর ২০২৭-এর প্রথম প্রহরে নিরিবিলি টিমের পক্ষ থেকে আপনাকে এবং আপনার প্রিয়জনদের জানাই আন্তরিক শুভেচ্ছা ও অভিনন্দন।",
        "",
        "বিগত বছরে নিরিবিলির ওপর আপনার আস্থা ও ভালোবাসা আমাদের সবচেয়ে বড় অনুপ্রেরণা। আমাদের লক্ষ্য সবসময়ই একটাই—আপনার প্রিয় মানুষদের সাথে নিরবচ্ছিন্ন, নিরাপদ এবং আন্তরিক যোগাযোগের সেরা অভিজ্ঞতা নিশ্চিত করা।",
        "",
        "নতুন বছর ২০২৭ আপনার জীবনে বয়ে আনুক অনাবিল শান্তি, সুস্বাস্থ্য, সাফল্য এবং অসংখ্য সুন্দর স্মৃতি।",
        "",
        "Wishing you a peaceful, prosperous & inspiring 2027 ahead.",
        "",
        "শুভেচ্ছান্তে,",
        "Niribili Team"
      ].join("\n");
      const NY_OFFICIAL_PREVIEW_TEXT = "Happy New Year 2027 · নিরিবিলি টিমের পক্ষ থেকে আন্তরিক শুভেচ্ছা ও অভিনন্দন।";
      let deliveringOfficial = false;
      let sanitizedOfficialForUid = "";

      async function sanitizeOfficialNewYear2027Chat() {
        if (!db || !db.contacts || !db.messages || !state.user || !state.user.uid) return;
        const myUid = String(state.user.uid);
        if (sanitizedOfficialForUid === myUid) return;
        sanitizedOfficialForUid = myUid;
        try {
          const existingContact = await db.contacts.get(NY_OFFICIAL_UID).catch(() => null);
          if (!existingContact) return;

          const allMsgs = await db.messages.where("chatUid").equals(NY_OFFICIAL_UID).toArray().catch(() => []);
          const strayIds = allMsgs
            .filter((m) => m && m.id != null && m.clientMsgId !== "ny2027_official_greeting_v1")
            .map((m) => m.id);
          if (strayIds.length > 0) {
            await db.messages.bulkDelete(strayIds).catch(() => {});
          }

          const greetingMsg = allMsgs.find((m) => m && m.clientMsgId === "ny2027_official_greeting_v1");
          if (greetingMsg && greetingMsg.id != null && greetingMsg.text !== NY_OFFICIAL_GREETING_TEXT) {
            await db.messages.update(greetingMsg.id, { text: NY_OFFICIAL_GREETING_TEXT }).catch(() => {});
          }

          await db.contacts.update(NY_OFFICIAL_UID, {
            displayName: "Happy New Year",
            username: "",
            chatTheme: "ny_lanterns_2027",
            isOfficialBroadcast: true,
            lastMessage: NY_OFFICIAL_PREVIEW_TEXT,
            lastMsgFromMe: false,
            lastOutStatus: "",
            lastPreviewIsReaction: false
          }).catch(() => {});

          if (typeof scheduleRefreshContacts === "function") {
            scheduleRefreshContacts();
          }
          if (state.activeChatUid === NY_OFFICIAL_UID && typeof loadMessages === "function") {
            await loadMessages(NY_OFFICIAL_UID).catch(() => {});
          }
        } catch (err) {
          console.warn("Official NY 2027 sanitize warn:", err);
        }
      }

      async function deliverOfficialNewYear2027Chat(opts = {}) {
        if (deliveringOfficial || !db || !db.contacts || !db.messages) return false;
        const force = Boolean(opts && opts.force);
        if (!force && (!state.user || !state.user.username)) return false;
        const userScope = (state.user && state.user.uid) ? `_${state.user.uid}` : "";
        const deliveredKey = `${NY_OFFICIAL_DELIVERED_KEY}${userScope}`;
        if (!force) {
          let done = false;
          try { done = localStorage.getItem(deliveredKey) === "1"; } catch {}
          if (done) return false;
        }
        deliveringOfficial = true;
        try {
          const ts = Math.max(MIDNIGHT_2027, Date.now());
          const greetingText = NY_OFFICIAL_GREETING_TEXT;
          const previewText = NY_OFFICIAL_PREVIEW_TEXT;

          const existingContact = await db.contacts.get(NY_OFFICIAL_UID).catch(() => null);
          if (!existingContact) {
            await db.contacts.put({
              uid: NY_OFFICIAL_UID,
              displayName: "Happy New Year",
              username: "",
              photoURL: "",
              chatTheme: "ny_lanterns_2027",
              isOfficialBroadcast: true,
              requestStatus: "accepted",
              unreadCount: state.activeChatUid === NY_OFFICIAL_UID ? 0 : 1,
              lastMessage: previewText,
              lastMessageAt: ts,
              lastMsgFromMe: false,
              lastOutStatus: "",
              lastPreviewIsReaction: false
            });
          } else {
            await db.contacts.update(NY_OFFICIAL_UID, {
              displayName: "Happy New Year",
              username: "",
              chatTheme: "ny_lanterns_2027",
              isOfficialBroadcast: true,
              lastMessage: previewText
            }).catch(() => {});
          }

          const existingMsg = await db.messages.where("clientMsgId").equals("ny2027_official_greeting_v1").first().catch(() => null);
          if (!existingMsg) {
            await db.messages.add({
              clientMsgId: "ny2027_official_greeting_v1",
              chatUid: NY_OFFICIAL_UID,
              senderUid: NY_OFFICIAL_UID,
              senderName: "Niribili Team",
              text: greetingText,
              timestamp: ts,
              status: "delivered",
              reactions: {}
            });
          } else if (existingMsg.id != null) {
            await db.messages.update(existingMsg.id, { text: greetingText }).catch(() => {});
          }

          try { localStorage.setItem(deliveredKey, "1"); } catch {}

          if (typeof window.recordPendingWordEffectForChat === "function") {
            window.recordPendingWordEffectForChat(NY_OFFICIAL_UID, "Happy New Year 2027!", ts);
          }
          if (typeof scheduleRefreshContacts === "function") {
            scheduleRefreshContacts();
          }

          // Fire 12:00 AM Push / Local Notification + In-App Banner
          const shouldNotify = opts.notify !== false;
          if (shouldNotify) {
            const notifTitle = "Happy New Year 2027";
            const notifBody = "নিরিবিলি টিমের পক্ষ থেকে আপনাকে ও আপনার প্রিয়জনদের জানাই নতুন বছর ২০২৭-এর আন্তরিক শুভেচ্ছা!";
            if (typeof Notification !== "undefined" && Notification.permission === "granted") {
              if ("serviceWorker" in navigator && navigator.serviceWorker.ready) {
                navigator.serviceWorker.ready.then((reg) => {
                  if (reg && typeof reg.showNotification === "function") {
                    return reg.showNotification(notifTitle, {
                      body: notifBody,
                      icon: "/icon-192.png?v=2",
                      badge: "/badge-96.png?v=3",
                      tag: "ny2027-official",
                      renotify: true,
                      vibrate: [120, 60, 140],
                      data: {
                        chatUid: NY_OFFICIAL_UID,
                        isGroup: false,
                        url: `/?chat=${encodeURIComponent(NY_OFFICIAL_UID)}`
                      }
                    });
                  }
                }).catch(() => {});
              } else {
                try { new Notification(notifTitle, { body: notifBody, icon: "/icon-192.png?v=2", tag: "ny2027-official" }); } catch {}
              }
            }
            if (state.activeChatUid && state.activeChatUid !== NY_OFFICIAL_UID && typeof window.showInChatIncomingBanner === "function") {
              window.showInChatIncomingBanner({
                chatUid: NY_OFFICIAL_UID,
                title: "Happy New Year",
                subtitle: "Niribili Team · Official",
                text: previewText,
                photoURL: "",
                isGroup: false,
                timestamp: ts
              });
            }
          }
          return true;
        } catch (err) {
          console.warn("Official NY 2027 delivery failed:", err);
          return false;
        } finally {
          deliveringOfficial = false;
        }
      }
      window.deliverOfficialNewYear2027Chat = deliverOfficialNewYear2027Chat;

      function tickCountdown() {
        const now = Date.now();
        if (now >= MIDNIGHT_2027 && now <= OFFICIAL_WINDOW_END) {
          deliverOfficialNewYear2027Chat({ notify: true });
        }
        sanitizeOfficialNewYear2027Chat();

        const inCountdownWindow = now >= WINDOW_START && now <= COUNTDOWN_END;
        const inGroupBlastWindow = now >= WINDOW_START && now <= GROUP_BLAST_END;
        const isGroup = isActiveGroupChat();
        const isOfficial = state.activeChatUid === NY_OFFICIAL_UID;

        // Home countdown bar: visible until 12:10 AM
        if (homeBar) {
          homeBar.classList.toggle("hidden", !inCountdownWindow);
        }

        // Chat pill bar:
        // - In Groups: visible for 3 full days (countdown + Blast before 12:00 AM, Happy New Year 2027 + Blast for 3 days)
        // - In 1-on-1 DMs: countdown ONLY until 12:10 AM (NO Blast button!)
        // - In Official NY Chat: hidden (clean reading experience)
        const showChatBar = !isOfficial && (isGroup ? inGroupBlastWindow : inCountdownWindow);
        bar.classList.toggle("hidden", !showChatBar);
        if (blastBtn) {
          blastBtn.classList.toggle("hidden", !(isGroup && inGroupBlastWindow));
        }

        const diffMs = MIDNIGHT_2027 - now;
        if (diffMs > 0) {
          const totalSec = Math.ceil(diffMs / 1000);
          const hrs = Math.floor(totalSec / 3600);
          const mins = Math.floor((totalSec % 3600) / 60);
          const secs = totalSec % 60;
          const pad = (n) => String(n).padStart(2, "0");
          const formatted = `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
          const isFinalMin = totalSec <= 60;

          if (labelEl) labelEl.textContent = "2027 in";
          if (timerEl) {
            timerEl.textContent = formatted;
            timerEl.classList.remove("hidden");
          }
          bar.classList.remove("is-celebrating");
          bar.classList.toggle("is-final-minute", isFinalMin);

          if (homeBar && inCountdownWindow) {
            homeBar.classList.remove("is-celebrating");
            homeBar.classList.toggle("is-final-minute", isFinalMin);
            if (homeTitleEl) homeTitleEl.textContent = "New Year 2027 Special";
            if (homeSubEl) homeSubEl.textContent = isFinalMin ? "Get ready for midnight!" : "Midnight celebration countdown";
            if (homeTimerEl) {
              homeTimerEl.textContent = formatted;
              homeTimerEl.classList.remove("hidden");
            }
          }

          if (totalSec <= 10 && totalSec >= 1 && lastCountShown !== totalSec) {
            lastCountShown = totalSec;
            showCountdownNumber(totalSec);
          }
        } else {
          bar.classList.remove("is-final-minute");
          bar.classList.add("is-celebrating");
          if (labelEl) labelEl.textContent = "Happy New Year 2027";
          if (timerEl) timerEl.classList.add("hidden");

          if (homeBar && inCountdownWindow) {
            homeBar.classList.remove("is-final-minute");
            homeBar.classList.add("is-celebrating");
            if (homeTitleEl) homeTitleEl.textContent = "✦ Happy New Year 2027!";
            if (homeSubEl) homeSubEl.textContent = "Celebrate with Blast in any group";
            if (homeTimerEl) homeTimerEl.classList.add("hidden");
          }

          if (Math.abs(diffMs) <= 600000 && !document.hidden && state.user && state.user.username) {
            let already = false;
            try { already = localStorage.getItem(MIDNIGHT_DONE_KEY) === "1"; } catch {}
            if (!already) {
              try { localStorage.setItem(MIDNIGHT_DONE_KEY, "1"); } catch {}
              playMidnight2027Finale();
            }
          }
        }
      }

      window.syncNewYear2027BarForActiveChat = tickCountdown;
      tickCountdown();
      let _lastPostCountdownTick = 0;
      const nyCountdownTimer = setInterval(() => {
        const now = Date.now();
        if (now > GROUP_BLAST_END && now > OFFICIAL_WINDOW_END) {
          tickCountdown();
          clearInterval(nyCountdownTimer);
          return;
        }
        if (document.hidden) return;
        if (now > COUNTDOWN_END) {
          if (now - _lastPostCountdownTick < 60000) return;
          _lastPostCountdownTick = now;
        }
        tickCountdown();
      }, 1000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && Date.now() <= Math.max(GROUP_BLAST_END, OFFICIAL_WINDOW_END)) {
          tickCountdown();
        }
      });
    })();

    (function initScheduledMessages() {
      const SCHED_META_KEY = "scheduled_messages_v1";
      const INCOMING_SCHED_KEY = "incoming_scheduled_v1";
      const CANCELED_SCHED_KEY = "canceled_sched_ids_v1";

      const barBtn = document.getElementById("scheduled-msg-bar");
      const barText = document.getElementById("scheduled-msg-bar-text");
      const barNext = document.getElementById("scheduled-msg-bar-next");
      const pickerOverlay = document.getElementById("schedule-msg-sheet");
      const btnCancel = document.getElementById("sched-btn-cancel");
      const btnConfirm = document.getElementById("sched-btn-confirm");
      const wheelDate = document.getElementById("sched-wheel-date");
      const wheelHour = document.getElementById("sched-wheel-hour");
      const wheelMin = document.getElementById("sched-wheel-min");

      const listOverlay = document.getElementById("scheduled-list-sheet");
      const btnListClose = document.getElementById("sched-list-close");
      const listCountEl = document.getElementById("sched-list-count");
      const listBody = document.getElementById("sched-list-body");

      if (!barBtn || !pickerOverlay || !els.btnSend || !els.composerInput) return;

      let scheduledItems = [];
      let incomingScheduled = [];
      let canceledSchedMap = {};
      let pendingDraftText = "";
      let pendingChatUid = "";
      let pendingReply = null;
      let dateOptions = [];
      let selDateIdx = 0;
      let selHour = 9;
      let selMin = 0;
      let nextDispatchTimer = null;
      let dispatchingNow = false;
      let releasingIncoming = false;
      let suppressSendClickUntil = 0;
      let schedLoadPromise = null;
      let loadedDbInstance = null;

      const ITEM_H = 48;

      function pad2(n) { return String(n).padStart(2, "0"); }
      function getNowSafe() { return Math.max(Date.now(), getAccurateNow()); }

      function formatScheduledShort(ts) {
        const d = new Date(ts);
        const now = new Date();
        const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
        const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const isTom = d.getFullYear() === tom.getFullYear() && d.getMonth() === tom.getMonth() && d.getDate() === tom.getDate();
        const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        if (sameDay) return `Today at ${timeStr}`;
        if (isTom) return `Tomorrow at ${timeStr}`;
        const dateStr = d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
        return `${dateStr} at ${timeStr}`;
      }

      function formatCountdown(ts) {
        const diffMs = ts - Date.now();
        if (diffMs <= 0) return "sending…";
        const mins = Math.ceil(diffMs / 60000);
        if (mins < 60) return `in ${mins}m`;
        const hrs = Math.floor(mins / 60);
        const remM = mins % 60;
        if (hrs < 24) return remM > 0 ? `in ${hrs}h ${remM}m` : `in ${hrs}h`;
        const days = Math.floor(hrs / 24);
        return `in ${days}d`;
      }

      async function saveScheduledToDb() {
        if (!db || !db.meta) return;
        await db.meta.put({ key: SCHED_META_KEY, value: scheduledItems }).catch(() => {});
        syncScheduledBar();
        armNextDispatchTimer();
      }

      async function saveIncomingScheduledToDb() {
        if (!db || !db.meta) return;
        await db.meta.put({ key: INCOMING_SCHED_KEY, value: incomingScheduled }).catch(() => {});
        armNextDispatchTimer();
      }

      async function saveCanceledSchedToDb() {
        if (!db || !db.meta) return;
        const cutoff = Date.now() - 35 * 86400000;
        for (const k of Object.keys(canceledSchedMap)) {
          if (canceledSchedMap[k] < cutoff) delete canceledSchedMap[k];
        }
        await db.meta.put({ key: CANCELED_SCHED_KEY, value: canceledSchedMap }).catch(() => {});
      }

      function ensureSchedLoaded() {
        if (!db || !db.meta) return Promise.resolve(false);
        if (schedLoadPromise && loadedDbInstance === db) return schedLoadPromise;
        const targetDb = db;
        loadedDbInstance = targetDb;
        schedLoadPromise = (async () => {
          try {
            const [recOut, recIn, recCancel] = await Promise.all([
              targetDb.meta.get(SCHED_META_KEY).catch(() => null),
              targetDb.meta.get(INCOMING_SCHED_KEY).catch(() => null),
              targetDb.meta.get(CANCELED_SCHED_KEY).catch(() => null)
            ]);
            if (loadedDbInstance !== targetDb) return false;
            scheduledItems = (recOut && Array.isArray(recOut.value)) ? recOut.value : [];
            incomingScheduled = (recIn && Array.isArray(recIn.value)) ? recIn.value : [];
            canceledSchedMap = (recCancel && recCancel.value && typeof recCancel.value === "object") ? recCancel.value : {};
            syncScheduledBar();
            armNextDispatchTimer();
            return true;
          } catch {
            loadedDbInstance = null;
            schedLoadPromise = null;
            return false;
          }
        })();
        return schedLoadPromise;
      }

      window.onScheduledAuthReady = async function () {
        await ensureSchedLoaded();
        await Promise.all([
          syncPendingPreUploads(),
          checkDueScheduledMessages(),
          checkDueIncomingScheduled()
        ]);
      };

      function syncScheduledBar() {
        if (db && db.meta && loadedDbInstance !== db) {
          ensureSchedLoaded();
        }
        const uid = state.activeChatUid;
        if (!uid) {
          barBtn.classList.add("hidden");
          return;
        }
        const mine = scheduledItems
          .filter((it) => it.chatUid === uid)
          .sort((a, b) => a.scheduledAt - b.scheduledAt);
        if (mine.length === 0) {
          barBtn.classList.add("hidden");
        } else {
          barText.textContent = `${mine.length} scheduled ${mine.length === 1 ? "message" : "messages"}`;
          if (barNext) {
            barNext.textContent = formatCountdown(mine[0].scheduledAt);
          }
          barBtn.classList.remove("hidden");
        }
      }
      window.syncScheduledBarForActiveChat = syncScheduledBar;

      function withTimeout(promise, ms) {
        return Promise.race([
          promise,
          new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))
        ]);
      }

      // Pre-upload scheduled message to recipient's Firebase inbox immediately (E2EE encrypted, hidden until deliverAt).
      // Guaranteed to deliver even if sender's phone is 100% OFF at scheduled time!
      async function preUploadScheduledItem(item) {
        if (!item || item.preUploaded || !state.user) return Boolean(item && item.preUploaded);
        if (item.chatUid === SAVED_CHAT_UID || String(item.chatUid || "").startsWith("grp_")) return false;
        if (state.mode !== "firebase" || !state.firebase || !navigator.onLine) return false;
        try {
          const { rtdb, ref, push } = state.firebase;
          const cleanText = String(item.text || "").trim();
          if (!cleanText) return false;
          const payload = {
            type: "sched_msg",
            schedId: item.id,
            clientMsgId: item.clientMsgId,
            senderUid: state.user.uid,
            senderUsername: state.user.username,
            senderName: state.user.displayName,
            senderPhoto: state.user.photoURL || "",
            text: cleanText,
            deliverAt: item.scheduledAt,
            timestamp: item.scheduledAt,
            serverTs: state.firebase.serverTimestamp ? state.firebase.serverTimestamp() : Date.now()
          };
          if (item.replyTo) payload.replyTo = item.replyTo;
          const secretFields = { text: cleanText };
          if (item.replyTo) secretFields.replyTo = item.replyTo;
          let enc = null;
          try {
            enc = await withTimeout(encryptForPeer(item.chatUid, secretFields), 3000);
          } catch {}
          if (enc) {
            payload.text = "🔒 Encrypted message";
            delete payload.replyTo;
            Object.assign(payload, enc);
            item.wasEncrypted = true;
          }
          await withTimeout(push(ref(rtdb, `inbox/${item.chatUid}`), payload), 6000);
          item.preUploaded = true;
          await saveScheduledToDb();
          return true;
        } catch (err) {
          console.warn("Scheduled pre-upload deferred (will retry when online):", err);
          return false;
        }
      }

      async function syncPendingPreUploads() {
        await ensureSchedLoaded();
        if (!state.user || state.mode !== "firebase" || !state.firebase || !navigator.onLine) return;
        const now = getNowSafe();
        const pending = scheduledItems.filter((it) => !it.preUploaded && it.chatUid !== SAVED_CHAT_UID && !String(it.chatUid || "").startsWith("grp_") && it.scheduledAt > now);
        for (const it of pending) {
          await preUploadScheduledItem(it);
        }
        if (pending.length > 0 && !listOverlay.classList.contains("hidden")) {
          renderScheduledListSheet();
        }
      }

      // Receiver-side handlers for offline-proof scheduled envelopes
      window.handleIncomingScheduledEnvelope = async function (envelope) {
        await ensureSchedLoaded();
        if (!envelope || !envelope.senderUid) return;
        const schedId = envelope.schedId || "";
        if (schedId && canceledSchedMap[schedId]) return;
        const deliverAt = Number(envelope.deliverAt || envelope.timestamp || 0);
        const now = getNowSafe();
        if (!deliverAt || deliverAt <= now) {
          const readyEnv = { ...envelope, scheduledDeliverAt: deliverAt || now };
          delete readyEnv.type;
          await ingestIncomingEnvelope(readyEnv);
          return;
        }
        // Not due yet: hide silently in local IndexedDB until deliverAt (zero notification/UI leak)
        if (!incomingScheduled.some((x) => x.schedId === schedId && schedId)) {
          incomingScheduled.push({
            schedId: schedId || makeClientId(),
            clientMsgId: envelope.clientMsgId || "",
            deliverAt,
            envelope
          });
          incomingScheduled.sort((a, b) => a.deliverAt - b.deliverAt);
          await saveIncomingScheduledToDb();
        }
      };

      window.handleIncomingScheduledCancel = async function (envelope) {
        await ensureSchedLoaded();
        if (!envelope) return;
        const schedId = envelope.schedId || "";
        const clientMsgId = envelope.clientMsgId || "";
        if (schedId) {
          canceledSchedMap[schedId] = Date.now();
          await saveCanceledSchedToDb();
          const before = incomingScheduled.length;
          incomingScheduled = incomingScheduled.filter((x) => x.schedId !== schedId);
          if (incomingScheduled.length !== before) await saveIncomingScheduledToDb();
        }
        if (clientMsgId && db && db.messages) {
          const existing = await db.messages.where("clientMsgId").equals(clientMsgId).first().catch(() => null);
          if (existing) {
            await db.messages.delete(existing.id).catch(() => {});
            if (state.activeChatUid === existing.chatUid) {
              await loadMessages(existing.chatUid);
            }
            scheduleRefreshContacts();
          }
        }
      };

      window.handleIncomingScheduledRelease = async function (envelope) {
        await ensureSchedLoaded();
        if (!envelope || !envelope.schedId) return;
        const idx = incomingScheduled.findIndex((x) => x.schedId === envelope.schedId);
        if (idx === -1) return;
        const [item] = incomingScheduled.splice(idx, 1);
        await saveIncomingScheduledToDb();
        const releaseTs = Number(envelope.releaseTs || getNowSafe());
        const readyEnv = { ...item.envelope, scheduledDeliverAt: releaseTs };
        delete readyEnv.type;
        await ingestIncomingEnvelope(readyEnv);
      };

      async function checkDueIncomingScheduled() {
        await ensureSchedLoaded();
        if (releasingIncoming || !state.user || incomingScheduled.length === 0) return;
        const now = getNowSafe();
        const due = incomingScheduled.filter((x) => x.deliverAt <= now);
        if (due.length === 0) return;
        releasingIncoming = true;
        try {
          const dueIds = new Set(due.map((x) => x.schedId));
          incomingScheduled = incomingScheduled.filter((x) => !dueIds.has(x.schedId));
          await saveIncomingScheduledToDb();
          for (const item of due) {
            if (item.schedId && canceledSchedMap[item.schedId]) continue;
            const readyEnv = { ...item.envelope, scheduledDeliverAt: item.deliverAt };
            delete readyEnv.type;
            await ingestIncomingEnvelope(readyEnv);
          }
        } finally {
          releasingIncoming = false;
        }
      }

      function buildDateOptions() {
        const list = [];
        const base = new Date();
        base.setHours(0, 0, 0, 0);
        for (let i = 0; i < 30; i++) {
          const d = new Date(base.getTime() + i * 86400000);
          const label = i === 0
            ? "Today"
            : d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
          list.push({ date: d, label, isToday: i === 0 });
        }
        return list;
      }

      function populateWheel(colEl, items, onIndexChange) {
        colEl.innerHTML = "";
        const topPad = document.createElement("div");
        topPad.className = "sched-wheel-pad";
        colEl.appendChild(topPad);
        items.forEach((label, idx) => {
          const div = document.createElement("div");
          div.className = "sched-wheel-item";
          div.textContent = label;
          div.addEventListener("click", () => {
            colEl.scrollTo({ top: idx * ITEM_H, behavior: "smooth" });
          });
          colEl.appendChild(div);
        });
        const botPad = document.createElement("div");
        botPad.className = "sched-wheel-pad";
        colEl.appendChild(botPad);

        let rafId = 0;
        colEl.onscroll = () => {
          if (rafId) return;
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            const idx = Math.max(0, Math.min(items.length - 1, Math.round(colEl.scrollTop / ITEM_H)));
            const nodes = colEl.querySelectorAll(".sched-wheel-item");
            nodes.forEach((n, i) => n.classList.toggle("active", i === idx));
            onIndexChange(idx);
          });
        };
      }

      function setWheelIndex(colEl, idx, smooth = false) {
        colEl.scrollTo({ top: idx * ITEM_H, behavior: smooth ? "smooth" : "auto" });
        const nodes = colEl.querySelectorAll(".sched-wheel-item");
        nodes.forEach((n, i) => n.classList.toggle("active", i === idx));
      }

      function getSelectedTimestamp() {
        const dOpt = dateOptions[selDateIdx] || dateOptions[0];
        const d = new Date(dOpt.date.getTime());
        d.setHours(selHour, selMin, 0, 0);
        return d.getTime();
      }

      function updateConfirmButtonLabel() {
        const ts = getSelectedTimestamp();
        const dOpt = dateOptions[selDateIdx] || dateOptions[0];
        const timeStr = `${pad2(selHour)}:${pad2(selMin)}`;
        if (ts <= Date.now() + 15000) {
          btnConfirm.disabled = true;
          btnConfirm.textContent = "Pick a future time";
        } else {
          btnConfirm.disabled = false;
          btnConfirm.textContent = dOpt.isToday
            ? `Send today at ${timeStr}`
            : `Send ${dOpt.label} at ${timeStr}`;
        }
      }

      function openSchedulePicker() {
        const text = els.composerInput.value.trim();
        if (!text) {
          showToast("Type a message first, then hold Send to schedule.");
          return;
        }
        if (!state.activeChatUid || !state.user) return;
        pendingDraftText = text;
        pendingChatUid = state.activeChatUid;
        pendingReply = state.replyingToMsg ? { ...state.replyingToMsg } : null;

        const def = new Date(Date.now() + 10 * 60000);
        dateOptions = buildDateOptions();
        selDateIdx = (def.getDate() === new Date().getDate()) ? 0 : 1;
        selHour = def.getHours();
        selMin = def.getMinutes();

        populateWheel(wheelDate, dateOptions.map((d) => d.label), (i) => { selDateIdx = i; updateConfirmButtonLabel(); });
        populateWheel(wheelHour, Array.from({ length: 24 }, (_, h) => pad2(h)), (i) => { selHour = i; updateConfirmButtonLabel(); });
        populateWheel(wheelMin, Array.from({ length: 60 }, (_, m) => pad2(m)), (i) => { selMin = i; updateConfirmButtonLabel(); });

        pickerOverlay.classList.remove("hidden");
        requestAnimationFrame(() => {
          setWheelIndex(wheelDate, selDateIdx, false);
          setWheelIndex(wheelHour, selHour, false);
          setWheelIndex(wheelMin, selMin, false);
          updateConfirmButtonLabel();
        });
      }

      function closeSchedulePicker() {
        pickerOverlay.classList.add("hidden");
      }



      btnCancel.addEventListener("click", closeSchedulePicker);
      pickerOverlay.addEventListener("click", (e) => {
        if (e.target === pickerOverlay) closeSchedulePicker();
      });

      btnConfirm.addEventListener("click", async () => {
        await ensureSchedLoaded();
        const ts = getSelectedTimestamp();
        if (ts <= Date.now() + 10000) {
          showToast("Please pick a future time.");
          return;
        }
        const item = {
          id: makeClientId(),
          clientMsgId: makeClientId(),
          chatUid: pendingChatUid,
          text: pendingDraftText,
          replyTo: pendingReply,
          scheduledAt: ts,
          createdAt: Date.now(),
          preUploaded: false
        };

        btnConfirm.disabled = true;
        btnConfirm.textContent = "Scheduling…";

        scheduledItems.push(item);
        scheduledItems.sort((a, b) => a.scheduledAt - b.scheduledAt);
        await saveScheduledToDb();

        // Wait for cloud pre-upload BEFORE closing sheet so user can safely go offline right after!
        const synced = (item.chatUid === SAVED_CHAT_UID) ? true : await preUploadScheduledItem(item);

        els.composerInput.value = "";
        els.composerInput.style.height = "auto";
        if (typeof window.clearSmartDraft === "function") window.clearSmartDraft(pendingChatUid);
        cancelReplyingToMessage();
        closeSchedulePicker();
        if (synced) {
          showToast(`Scheduled ✓ for ${formatScheduledShort(ts)} (Cloud-ready)`);
        } else {
          showToast(`Scheduled locally for ${formatScheduledShort(ts)} — connect internet once to sync`);
        }
      });

      // Long-press on Send button (380ms) -> Schedule picker; short tap -> normal 0ms send
      let lpTimer = null;
      const cancelLongPress = () => {
        if (lpTimer) {
          clearTimeout(lpTimer);
          lpTimer = null;
        }
      };

      els.btnSend.addEventListener("pointerdown", () => {
        cancelLongPress();
        lpTimer = setTimeout(() => {
          lpTimer = null;
          suppressSendClickUntil = Date.now() + 650;
          try { if (navigator.vibrate) navigator.vibrate(15); } catch {}
          openSchedulePicker();
        }, 380);
      });
      els.btnSend.addEventListener("pointerup", cancelLongPress);
      els.btnSend.addEventListener("pointerleave", cancelLongPress);
      els.btnSend.addEventListener("pointercancel", cancelLongPress);
      els.btnSend.addEventListener("contextmenu", (e) => e.preventDefault());
      els.btnSend.addEventListener("click", (e) => {
        if (Date.now() < suppressSendClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      // Scheduled Messages List Sheet
      function renderScheduledListSheet() {
        const uid = state.activeChatUid;
        const mine = scheduledItems.filter((it) => it.chatUid === uid).sort((a, b) => a.scheduledAt - b.scheduledAt);
        if (listCountEl) listCountEl.textContent = String(mine.length);
        listBody.innerHTML = "";
        if (mine.length === 0) {
          listOverlay.classList.add("hidden");
          return;
        }
        mine.forEach((item) => {
          const wrap = document.createElement("div");
          wrap.className = "sched-list-item";

          const metaRow = document.createElement("div");
          metaRow.className = "sched-list-meta-row";

          const meta = document.createElement("div");
          meta.className = "sched-list-meta";
          meta.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15.5 14"></polyline></svg>`;
          const metaSpan = document.createElement("span");
          metaSpan.textContent = `${formatScheduledShort(item.scheduledAt)} · ${formatCountdown(item.scheduledAt)}`;
          meta.appendChild(metaSpan);

          const statusEl = document.createElement("span");
          const isGroupSched = String(item.chatUid || "").startsWith("grp_");
          const isReady = item.chatUid === SAVED_CHAT_UID || isGroupSched || Boolean(item.preUploaded);
          statusEl.className = `sched-list-status ${isReady ? "ready" : "waiting"}`;
          statusEl.innerHTML = `<span class="sched-list-status-dot"></span><span>${item.chatUid === SAVED_CHAT_UID ? "Saved" : (isGroupSched ? "Group scheduled" : (item.preUploaded ? "Cloud-ready" : "Waiting for net"))}</span>`;

          metaRow.append(meta, statusEl);

          const bubble = document.createElement("div");
          bubble.className = "sched-list-bubble";
          bubble.textContent = item.text;

          const acts = document.createElement("div");
          acts.className = "sched-list-actions";

          const btnNow = document.createElement("button");
          btnNow.type = "button";
          btnNow.className = "sched-list-act-btn";
          btnNow.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg><span>Send now</span>`;
          btnNow.addEventListener("click", async () => {
            await dispatchScheduledItem(item, { sendNow: true });
            renderScheduledListSheet();
          });

          const btnDel = document.createElement("button");
          btnDel.type = "button";
          btnDel.className = "sched-list-act-btn danger";
          btnDel.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg><span>Delete</span>`;
          btnDel.addEventListener("click", async () => {
            scheduledItems = scheduledItems.filter((x) => x.id !== item.id);
            await saveScheduledToDb();
            renderScheduledListSheet();
            showToast("Scheduled message deleted.");
            if (item.preUploaded && item.chatUid !== SAVED_CHAT_UID && state.mode === "firebase" && state.firebase) {
              pushControlEnvelope(item.chatUid, {
                type: "sched_cancel",
                schedId: item.id,
                clientMsgId: item.clientMsgId
              }).catch(() => {});
            }
          });

          acts.append(btnNow, btnDel);
          wrap.append(metaRow, bubble, acts);
          listBody.appendChild(wrap);
        });
      }

      barBtn.addEventListener("click", () => {
        renderScheduledListSheet();
        if (scheduledItems.some((it) => it.chatUid === state.activeChatUid)) {
          listOverlay.classList.remove("hidden");
        }
      });
      btnListClose.addEventListener("click", () => listOverlay.classList.add("hidden"));
      listOverlay.addEventListener("click", (e) => {
        if (e.target === listOverlay) listOverlay.classList.add("hidden");
      });

      // Finalize a due or "Send now" scheduled message on sender's side
      async function dispatchScheduledItem(item, opts = {}) {
        await ensureSchedLoaded();
        if (!item || !state.user) return;
        const sendNow = !!opts.sendNow;
        scheduledItems = scheduledItems.filter((x) => x.id !== item.id);
        await saveScheduledToDb();

        const receiverUid = item.chatUid;
        const cleanText = String(item.text || "").trim();
        if (!cleanText || !receiverUid) return;
        const isSavedChat = receiverUid === SAVED_CHAT_UID;
        const clientMsgId = item.clientMsgId || makeClientId();
        const nowAccurate = getNowSafe();
        const timestamp = sendNow ? nowAccurate : Math.min(item.scheduledAt || nowAccurate, nowAccurate);

        const alreadyExists = await db.messages.where("clientMsgId").equals(clientMsgId).first().catch(() => null);
        if (!alreadyExists) {
          const msgObj = {
            clientMsgId,
            chatUid: receiverUid,
            senderUid: state.user.uid,
            text: cleanText,
            timestamp,
            status: (isSavedChat || (item.preUploaded && !sendNow)) ? "sent" : "sending",
            reactions: {},
            replyTo: item.replyTo || null
          };
          if (isSavedChat) msgObj.status = "seen";

          if (state.activeChatUid === receiverUid) {
            appendSingleMessageToDom(msgObj);
            if (typeof window.triggerWordEffectForMessage === "function") {
              window.triggerWordEffectForMessage(receiverUid, cleanText, { coalesce: true });
            }
          }

          await Promise.all([
            db.messages.add(msgObj),
            db.contacts.update(receiverUid, {
              lastMessage: (isSavedChat ? "Note: " : "You: ") + cleanText,
              lastMessageAt: timestamp
            }).catch(() => {})
          ]);
          scheduleRefreshContacts();
          scheduleDbStatsUpdate();
        }

        if (!isSavedChat && state.mode === "firebase" && state.firebase) {
          const isGroupChat = String(receiverUid).startsWith("grp_");
          try {
            if (isGroupChat) {
              if (!window.NiribiliGroups || typeof window.NiribiliGroups.fanoutGroupMessage !== "function") {
                throw new Error("Group engine unavailable");
              }
              const grpPayload = {
                clientMsgId,
                text: cleanText,
                timestamp,
                scheduledDeliverAt: timestamp
              };
              if (item.replyTo) grpPayload.replyTo = item.replyTo;
              const ok = await window.NiribiliGroups.fanoutGroupMessage(receiverUid, grpPayload);
              if (!ok) throw new Error("Group scheduled delivery failed");
              const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
              if (upgraded && state.activeChatUid === receiverUid) {
                patchMessageStatusInDom(clientMsgId, "sent");
              }
            } else if (item.preUploaded) {
              const pushBody = cleanText;
              if (sendNow) {
                await pushControlEnvelope(receiverUid, {
                  type: "sched_release",
                  schedId: item.id,
                  clientMsgId,
                  releaseTs: timestamp
                });
                if (typeof triggerBackgroundPush === "function") {
                  const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                  triggerBackgroundPush(receiverUid, senderLabel, pushBody, `chat-${state.user.uid}`, state.user.uid, { timestamp });
                }
              } else if (Math.abs(nowAccurate - (item.scheduledAt || nowAccurate)) <= 120000 && navigator.onLine) {
                if (typeof triggerBackgroundPush === "function") {
                  const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                  triggerBackgroundPush(receiverUid, senderLabel, pushBody, `chat-${state.user.uid}`, state.user.uid, { timestamp });
                }
              }
              const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
              if (upgraded && state.activeChatUid === receiverUid) {
                patchMessageStatusInDom(clientMsgId, "sent");
              }
            } else {
              // Was scheduled offline -> push full encrypted payload now
              const { rtdb, ref, push } = state.firebase;
              const payload = {
                clientMsgId,
                senderUid: state.user.uid,
                senderUsername: state.user.username,
                senderName: state.user.displayName,
                senderPhoto: state.user.photoURL || "",
                text: cleanText,
                timestamp,
                scheduledDeliverAt: timestamp,
                serverTs: state.firebase.serverTimestamp ? state.firebase.serverTimestamp() : timestamp
              };
              if (item.replyTo) payload.replyTo = item.replyTo;
              const secretFields = { text: cleanText };
              if (item.replyTo) secretFields.replyTo = item.replyTo;
              const enc = await encryptForPeer(receiverUid, secretFields);
              if (enc) {
                payload.text = "🔒 Encrypted message";
                delete payload.replyTo;
                Object.assign(payload, enc);
              }
              await push(ref(rtdb, `inbox/${receiverUid}`), payload);
              if (typeof triggerBackgroundPush === "function") {
                const senderLabel = state.user.displayName || ("@" + (state.user.username || "User"));
                triggerBackgroundPush(receiverUid, senderLabel, cleanText, `chat-${state.user.uid}`, state.user.uid, { timestamp });
              }
              const upgraded = await upgradeMessageStatus(clientMsgId, "sent");
              if (upgraded && state.activeChatUid === receiverUid) {
                patchMessageStatusInDom(clientMsgId, "sent");
              }
            }
            if (typeof scheduleCloudAutoBackup === "function") scheduleCloudAutoBackup("auto");
          } catch (err) {
            console.error("Scheduled send error:", err);
            await db.messages.where("clientMsgId").equals(clientMsgId).modify({ status: "failed" }).catch(() => {});
            if (state.activeChatUid === receiverUid) patchMessageStatusInDom(clientMsgId, "failed");
          }
        }
      }

      async function checkDueScheduledMessages() {
        await ensureSchedLoaded();
        if (dispatchingNow || !state.user || scheduledItems.length === 0) return;
        const now = getNowSafe();
        const due = scheduledItems.filter((it) => it.scheduledAt <= now);
        if (due.length === 0) return;
        dispatchingNow = true;
        try {
          for (const item of due) {
            await dispatchScheduledItem(item, { sendNow: false });
          }
          if (!listOverlay.classList.contains("hidden")) renderScheduledListSheet();
        } finally {
          dispatchingNow = false;
        }
      }

      function armNextDispatchTimer() {
        if (nextDispatchTimer) {
          clearTimeout(nextDispatchTimer);
          nextDispatchTimer = null;
        }
        const times = [];
        scheduledItems.forEach((it) => times.push(it.scheduledAt));
        incomingScheduled.forEach((it) => times.push(it.deliverAt));
        if (times.length === 0) return;
        const nextTs = Math.min(...times);
        const delay = Math.max(400, Math.min(nextTs - getNowSafe() + 200, 10000));
        nextDispatchTimer = setTimeout(() => {
          checkDueScheduledMessages();
          checkDueIncomingScheduled();
          armNextDispatchTimer();
        }, delay);
      }

      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          syncPendingPreUploads();
          checkDueScheduledMessages();
          checkDueIncomingScheduled();
        }
      });
      window.addEventListener("focus", () => {
        syncPendingPreUploads();
        checkDueScheduledMessages();
        checkDueIncomingScheduled();
      });
      window.addEventListener("online", () => {
        syncPendingPreUploads();
        checkDueScheduledMessages();
      });
      setInterval(() => {
        if (scheduledItems.length > 0) {
          checkDueScheduledMessages();
          if (state.activeChatUid && !barBtn.classList.contains("hidden")) syncScheduledBar();
        }
        if (incomingScheduled.length > 0) checkDueIncomingScheduled();
      }, 3000);
      ensureSchedLoaded();
    })();
}
