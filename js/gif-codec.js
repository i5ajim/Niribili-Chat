// =========================================================================
// NIRIBILI CHAT — ULTRA-LITE ANIMATED STICKER & GIF CODEC (ZERO-DEPENDENCY)
// Pure-JS GIF89a Decoder/Encoder + Animated WebP + Telegram MP4/WebM Support
// =========================================================================

export function uint8ArrayToDataUrl(bytes, mime = "image/gif") {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

export function isGifBytes(bytes) {
  if (!bytes || bytes.length < 6) return false;
  return (
    bytes[0] === 0x47 && // G
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x38 && // 8
    (bytes[4] === 0x37 || bytes[4] === 0x39) && // 7 or 9
    bytes[5] === 0x61 // a
  );
}

export function isAnimatedWebpBytes(bytes) {
  if (!bytes || bytes.length < 24) return false;
  // RIFF .... WEBP
  if (
    bytes[0] !== 0x52 || bytes[1] !== 0x49 || bytes[2] !== 0x46 || bytes[3] !== 0x46 ||
    bytes[8] !== 0x57 || bytes[9] !== 0x45 || bytes[10] !== 0x42 || bytes[11] !== 0x50
  ) {
    return false;
  }
  // Scan chunks for VP8X with animation bit (0x02) or ANIM chunk
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const c0 = bytes[offset];
    const c1 = bytes[offset + 1];
    const c2 = bytes[offset + 2];
    const c3 = bytes[offset + 3];
    const chunkSize =
      bytes[offset + 4] |
      (bytes[offset + 5] << 8) |
      (bytes[offset + 6] << 16) |
      (bytes[offset + 7] << 24);
    if (c0 === 0x41 && c1 === 0x4e && c2 === 0x49 && c3 === 0x4d) {
      return true; // "ANIM"
    }
    if (c0 === 0x56 && c1 === 0x50 && c2 === 0x38 && c3 === 0x58 && offset + 9 <= bytes.length) {
      if ((bytes[offset + 8] & 0x02) !== 0) return true; // VP8X animation flag
    }
    if (chunkSize < 0) break;
    offset += 8 + chunkSize + (chunkSize & 1);
  }
  return false;
}

export function detectStickerMediaKind(bytes, mime = "", name = "") {
  const lowerMime = String(mime || "").toLowerCase();
  const lowerName = String(name || "").toLowerCase();
  if (isGifBytes(bytes) || lowerMime === "image/gif" || lowerName.endsWith(".gif")) {
    return "gif";
  }
  if (isAnimatedWebpBytes(bytes)) {
    return "animated-webp";
  }
  if (
    lowerMime.startsWith("video/") ||
    lowerName.endsWith(".mp4") ||
    lowerName.endsWith(".webm")
  ) {
    return "video";
  }
  return "static";
}

// =========================================================================
// PURE-JS GIF89a DECODER (with LZW + Transparency + Disposal Methods 0-3)
// =========================================================================

function decodeGifLzw(minCodeSize, data, pixelCount) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  const out = new Uint8Array(pixelCount);

  const prefix = new Int32Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4096);

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let nextCode = eoiCode + 1;
  let prevCode = -1;
  let firstChar = 0;

  let bitPos = 0;
  const totalBits = data.length * 8;
  let outPos = 0;

  const readCode = () => {
    if (bitPos + codeSize > totalBits) return eoiCode;
    const bytePos = bitPos >> 3;
    const bitOffset = bitPos & 7;
    let val = data[bytePos] | ((data[bytePos + 1] || 0) << 8) | ((data[bytePos + 2] || 0) << 16);
    val = (val >> bitOffset) & codeMask;
    bitPos += codeSize;
    return val;
  };

  while (outPos < pixelCount) {
    const code = readCode();
    if (code === clearCode) {
      codeSize = minCodeSize + 1;
      codeMask = (1 << codeSize) - 1;
      nextCode = eoiCode + 1;
      prevCode = -1;
      continue;
    }
    if (code === eoiCode) break;

    if (prevCode === -1) {
      if (code < clearCode) {
        out[outPos++] = code;
        prevCode = code;
        firstChar = code;
      }
      continue;
    }

    let inCode = code;
    let stackTop = 0;
    if (code >= nextCode) {
      if (code > nextCode) break;
      stack[stackTop++] = firstChar;
      inCode = prevCode;
    }

    while (inCode >= clearCode && stackTop < 4096) {
      stack[stackTop++] = suffix[inCode];
      inCode = prefix[inCode];
    }
    firstChar = inCode & 0xff;
    stack[stackTop++] = firstChar;

    while (stackTop > 0 && outPos < pixelCount) {
      out[outPos++] = stack[--stackTop];
    }

    if (nextCode < 4096) {
      prefix[nextCode] = prevCode;
      suffix[nextCode] = firstChar;
      nextCode++;
      if (nextCode > codeMask && codeSize < 12) {
        codeSize++;
        codeMask = (1 << codeSize) - 1;
      }
    }
    prevCode = code;
  }

  return out;
}

export function decodeGifFrames(bytes) {
  if (!isGifBytes(bytes)) {
    throw new Error("Invalid GIF header");
  }

  let pos = 6;
  const width = bytes[pos] | (bytes[pos + 1] << 8);
  const height = bytes[pos + 2] | (bytes[pos + 3] << 8);
  const packed = bytes[pos + 4];
  pos += 7; // width(2) + height(2) + packed(1) + bgColor(1) + aspect(1)

  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 1 << ((packed & 0x07) + 1) : 0;
  let gct = null;
  if (hasGct) {
    gct = bytes.subarray(pos, pos + gctSize * 3);
    pos += gctSize * 3;
  }

  const readSubBlocks = () => {
    const chunks = [];
    let total = 0;
    while (pos < bytes.length) {
      const len = bytes[pos++];
      if (len === 0) break;
      const end = Math.min(pos + len, bytes.length);
      chunks.push(bytes.subarray(pos, end));
      total += end - pos;
      pos = end;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return merged;
  };

  const skipSubBlocks = () => {
    while (pos < bytes.length) {
      const len = bytes[pos++];
      if (len === 0) break;
      pos += len;
    }
  };

  const canvasRgba = new Uint8ClampedArray(width * height * 4);
  const frames = [];

  let gceDelayMs = 100;
  let gceDisposal = 0;
  let gceHasTrans = false;
  let gceTransIndex = -1;

  while (pos < bytes.length) {
    const blockId = bytes[pos++];
    if (blockId === 0x3b) break; // Trailer

    if (blockId === 0x21) {
      // Extension
      const label = bytes[pos++];
      if (label === 0xf9) {
        // Graphic Control Extension
        const blockSize = bytes[pos++];
        if (blockSize >= 4 && pos + 4 <= bytes.length) {
          const gcePacked = bytes[pos];
          gceDisposal = (gcePacked >> 2) & 0x07;
          gceHasTrans = (gcePacked & 0x01) !== 0;
          const delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8);
          gceDelayMs = Math.max(20, (delayCs <= 1 ? 10 : delayCs) * 10);
          gceTransIndex = bytes[pos + 3];
        }
        pos += blockSize;
        if (pos < bytes.length && bytes[pos] === 0) pos++;
      } else {
        skipSubBlocks();
      }
      continue;
    }

    if (blockId === 0x2c) {
      // Image Descriptor
      if (pos + 9 > bytes.length) break;
      const left = bytes[pos] | (bytes[pos + 1] << 8);
      const top = bytes[pos + 2] | (bytes[pos + 3] << 8);
      const fw = bytes[pos + 4] | (bytes[pos + 5] << 8);
      const fh = bytes[pos + 6] | (bytes[pos + 7] << 8);
      const imgPacked = bytes[pos + 8];
      pos += 9;

      const hasLct = (imgPacked & 0x80) !== 0;
      const interlaced = (imgPacked & 0x40) !== 0;
      const lctSize = hasLct ? 1 << ((imgPacked & 0x07) + 1) : 0;
      let colorTable = gct;
      if (hasLct) {
        colorTable = bytes.subarray(pos, pos + lctSize * 3);
        pos += lctSize * 3;
      }

      const minCodeSize = bytes[pos++];
      const lzwData = readSubBlocks();
      const indices = decodeGifLzw(minCodeSize, lzwData, fw * fh);

      let prevSnapshot = null;
      if (gceDisposal === 3) {
        prevSnapshot = new Uint8ClampedArray(canvasRgba);
      }

      // Composite frame onto full canvas
      if (colorTable && fw > 0 && fh > 0) {
        const writeRow = (srcRow, dstRow) => {
          const cy = top + dstRow;
          if (cy < 0 || cy >= height) return;
          const srcBase = srcRow * fw;
          const dstBase = cy * width;
          for (let x = 0; x < fw; x++) {
            const cx = left + x;
            if (cx < 0 || cx >= width) continue;
            const ci = indices[srcBase + x];
            if (gceHasTrans && ci === gceTransIndex) continue;
            const rgbPos = ci * 3;
            const dstIdx = (dstBase + cx) * 4;
            canvasRgba[dstIdx] = colorTable[rgbPos] || 0;
            canvasRgba[dstIdx + 1] = colorTable[rgbPos + 1] || 0;
            canvasRgba[dstIdx + 2] = colorTable[rgbPos + 2] || 0;
            canvasRgba[dstIdx + 3] = 255;
          }
        };

        if (interlaced) {
          const starts = [0, 4, 2, 1];
          const steps = [8, 8, 4, 2];
          let srcRow = 0;
          for (let p = 0; p < 4; p++) {
            for (let y = starts[p]; y < fh; y += steps[p]) {
              writeRow(srcRow++, y);
            }
          }
        } else {
          for (let y = 0; y < fh; y++) {
            writeRow(y, y);
          }
        }
      }

      // Snapshot composited frame to an offscreen canvas
      const frameCanvas = document.createElement("canvas");
      frameCanvas.width = width;
      frameCanvas.height = height;
      const fctx = frameCanvas.getContext("2d");
      fctx.putImageData(new ImageData(new Uint8ClampedArray(canvasRgba), width, height), 0, 0);

      frames.push({
        canvas: frameCanvas,
        delayMs: gceDelayMs
      });

      // Apply disposal for next frame
      if (gceDisposal === 2) {
        for (let y = 0; y < fh; y++) {
          const cy = top + y;
          if (cy < 0 || cy >= height) continue;
          for (let x = 0; x < fw; x++) {
            const cx = left + x;
            if (cx < 0 || cx >= width) continue;
            const dstIdx = (cy * width + cx) * 4;
            canvasRgba[dstIdx] = 0;
            canvasRgba[dstIdx + 1] = 0;
            canvasRgba[dstIdx + 2] = 0;
            canvasRgba[dstIdx + 3] = 0;
          }
        }
      } else if (gceDisposal === 3 && prevSnapshot) {
        canvasRgba.set(prevSnapshot);
      }

      // Reset GCE state
      gceDelayMs = 100;
      gceDisposal = 0;
      gceHasTrans = false;
      gceTransIndex = -1;
      continue;
    }

    // Unknown block — stop safely
    break;
  }

  return { width, height, frames };
}

// =========================================================================
// ANIMATED WEBP & VIDEO FRAME EXTRACTORS
// =========================================================================

export async function decodeAnimatedWebpFrames(bytes) {
  if (typeof window.ImageDecoder === "function") {
    try {
      const decoder = new window.ImageDecoder({
        data: bytes,
        type: "image/webp"
      });
      await decoder.tracks.ready;
      const track = decoder.tracks.selectedTrack;
      const count = Math.min(track ? track.frameCount : 1, 60);
      const frames = [];
      let width = 0;
      let height = 0;

      for (let i = 0; i < count; i++) {
        const result = await decoder.decode({ frameIndex: i, completeFramesOnly: true });
        const vf = result.image;
        width = vf.displayWidth || vf.codedWidth || 256;
        height = vf.displayHeight || vf.codedHeight || 256;
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const ctx = c.getContext("2d");
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(vf, 0, 0, width, height);
        const delayMs = Math.max(20, Math.round((vf.duration || 80000) / 1000));
        vf.close();
        frames.push({ canvas: c, delayMs });
      }
      decoder.close();
      if (frames.length > 0) {
        return { width, height, frames };
      }
    } catch (err) {
      console.warn("ImageDecoder WebP fallback:", err);
    }
  }
  return null;
}

export async function decodeVideoFileToFrames(file, maxFrames = 18, maxDurationSec = 3.0) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";

    const cleanup = () => {
      try { URL.revokeObjectURL(url); } catch {}
    };

    video.onerror = () => {
      cleanup();
      reject(new Error("Could not decode video sticker"));
    };

    video.onloadedmetadata = async () => {
      try {
        const duration = Math.min(
          Math.max(0.4, Number(video.duration) || 1.5),
          maxDurationSec
        );
        const vw = video.videoWidth || 256;
        const vh = video.videoHeight || 256;
        const targetCount = Math.max(6, Math.min(maxFrames, Math.round(duration * 10)));
        const step = duration / targetCount;
        const delayMs = Math.max(40, Math.round(step * 1000));
        const frames = [];

        for (let i = 0; i < targetCount; i++) {
          const seekTime = Math.min(duration - 0.02, i * step);
          await new Promise((res) => {
            const onSeeked = () => {
              video.removeEventListener("seeked", onSeeked);
              res();
            };
            video.addEventListener("seeked", onSeeked, { once: true });
            try {
              video.currentTime = seekTime;
            } catch {
              res();
            }
          });
          const c = document.createElement("canvas");
          c.width = vw;
          c.height = vh;
          const ctx = c.getContext("2d");
          ctx.drawImage(video, 0, 0, vw, vh);
          frames.push({ canvas: c, delayMs });
        }

        cleanup();
        resolve({ width: vw, height: vh, frames });
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.src = url;
  });
}

// =========================================================================
// FRAME SUBSAMPLING (Preserves Natural Playback Speed While Cutting Size)
// =========================================================================

export function subsampleFrames(frames, maxFrames = 18) {
  if (!Array.isArray(frames) || frames.length <= maxFrames) {
    return frames.map((f) => ({ canvas: f.canvas, delayMs: f.delayMs }));
  }
  const out = [];
  const ratio = frames.length / maxFrames;
  for (let i = 0; i < maxFrames; i++) {
    const startIdx = Math.floor(i * ratio);
    const endIdx = Math.min(frames.length, Math.floor((i + 1) * ratio));
    let totalDelay = 0;
    for (let j = startIdx; j < Math.max(startIdx + 1, endIdx); j++) {
      totalDelay += Math.max(20, Number(frames[j].delayMs) || 80);
    }
    out.push({
      canvas: frames[startIdx].canvas,
      delayMs: Math.max(30, Math.min(1000, totalDelay))
    });
  }
  return out;
}

// =========================================================================
// PURE-JS GIF89a ENCODER (Fast Quantizer + Transparency + Variable LZW)
// =========================================================================

function buildPaletteAndIndices(rgbaList, maxColors = 64) {
  // Reserve index 0 for transparency
  const colorCount = Math.max(8, Math.min(255, maxColors));
  // 5-bit per channel histogram (32768 buckets)
  const hist = new Uint32Array(32768);
  const sumR = new Uint32Array(32768);
  const sumG = new Uint32Array(32768);
  const sumB = new Uint32Array(32768);

  let hasTransparent = false;

  for (const rgba of rgbaList) {
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 128) {
        hasTransparent = true;
        continue;
      }
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      hist[key]++;
      sumR[key] += r;
      sumG[key] += g;
      sumB[key] += b;
    }
  }

  // Collect populated buckets sorted by frequency
  const buckets = [];
  for (let k = 0; k < 32768; k++) {
    const cnt = hist[k];
    if (cnt > 0) {
      buckets.push({
        key: k,
        cnt,
        r: Math.round(sumR[k] / cnt),
        g: Math.round(sumG[k] / cnt),
        b: Math.round(sumB[k] / cnt)
      });
    }
  }
  buckets.sort((a, b) => b.cnt - a.cnt);

  // Select diverse top colors (popularity + minimum perceptual distance)
  const paletteRgb = [];
  // Index 0 = transparent placeholder (black)
  paletteRgb.push([0, 0, 0]);

  const minDistSq = colorCount <= 32 ? 900 : (colorCount <= 64 ? 420 : (colorCount <= 128 ? 180 : 64));
  for (let i = 0; i < buckets.length && paletteRgb.length < colorCount; i++) {
    const cand = buckets[i];
    let tooClose = false;
    for (let j = 1; j < paletteRgb.length; j++) {
      const dr = cand.r - paletteRgb[j][0];
      const dg = cand.g - paletteRgb[j][1];
      const db = cand.b - paletteRgb[j][2];
      if (dr * dr + dg * dg + db * db < minDistSq) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      paletteRgb.push([cand.r, cand.g, cand.b]);
    }
  }
  // Fill remaining slots with next most frequent colors
  if (paletteRgb.length < colorCount) {
    for (let i = 0; i < buckets.length && paletteRgb.length < colorCount; i++) {
      const cand = buckets[i];
      let exists = false;
      for (let j = 1; j < paletteRgb.length; j++) {
        if (
          Math.abs(cand.r - paletteRgb[j][0]) < 4 &&
          Math.abs(cand.g - paletteRgb[j][1]) < 4 &&
          Math.abs(cand.b - paletteRgb[j][2]) < 4
        ) {
          exists = true;
          break;
        }
      }
      if (!exists) {
        paletteRgb.push([cand.r, cand.g, cand.b]);
      }
    }
  }

  // Round palette table size up to next power of 2 (min 4)
  let bits = 2;
  while ((1 << bits) < paletteRgb.length && bits < 8) bits++;
  const tableSize = 1 << bits;
  const palette = new Uint8Array(tableSize * 3);
  for (let i = 0; i < paletteRgb.length; i++) {
    palette[i * 3] = paletteRgb[i][0];
    palette[i * 3 + 1] = paletteRgb[i][1];
    palette[i * 3 + 2] = paletteRgb[i][2];
  }

  // Fast 15-bit LUT for mapping pixels -> palette index
  const lut = new Int16Array(32768);
  lut.fill(-1);
  const palLen = paletteRgb.length;

  const findNearest = (r, g, b, key) => {
    const cached = lut[key];
    if (cached !== -1) return cached;
    let bestIdx = 1;
    let bestDist = 0x7fffffff;
    for (let j = 1; j < palLen; j++) {
      const dr = r - paletteRgb[j][0];
      const dg = g - paletteRgb[j][1];
      const db = b - paletteRgb[j][2];
      // Weighted perceptual RGB distance
      const d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = j;
        if (d === 0) break;
      }
    }
    lut[key] = bestIdx;
    return bestIdx;
  };

  const indexedFrames = rgbaList.map((rgba) => {
    const pxCount = rgba.length >> 2;
    const out = new Uint8Array(pxCount);
    for (let p = 0, i = 0; p < pxCount; p++, i += 4) {
      if (rgba[i + 3] < 128) {
        out[p] = 0;
      } else {
        const r = rgba[i];
        const g = rgba[i + 1];
        const b = rgba[i + 2];
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        out[p] = findNearest(r, g, b, key);
      }
    }
    return out;
  });

  return {
    palette,
    colorBits: bits,
    hasTransparent,
    indexedFrames
  };
}

function encodeGifLzw(indices, minCodeSize) {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;

  const outBytes = [];
  let bitBuf = 0;
  let bitCount = 0;

  const writeCode = (code, size) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  // Hash table for (prefix << 8 | suffix) -> code
  const HASH_SIZE = 5003;
  const hashKeys = new Int32Array(HASH_SIZE);
  const hashVals = new Int16Array(HASH_SIZE);
  hashKeys.fill(-1);

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let maxCode = (1 << codeSize) - 1;

  writeCode(clearCode, codeSize);

  let prefix = indices[0] || 0;

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const combined = (prefix << 8) | k;
    let h = ((combined * 2654435761) >>> 0) % HASH_SIZE;
    let found = -1;

    while (hashKeys[h] !== -1) {
      if (hashKeys[h] === combined) {
        found = hashVals[h];
        break;
      }
      h++;
      if (h >= HASH_SIZE) h = 0;
    }

    if (found !== -1) {
      prefix = found;
    } else {
      writeCode(prefix, codeSize);
      if (nextCode < 4096) {
        hashKeys[h] = combined;
        hashVals[h] = nextCode++;
        if (nextCode > maxCode + 1 && codeSize < 12) {
          codeSize++;
          maxCode = (1 << codeSize) - 1;
        }
      } else {
        writeCode(clearCode, codeSize);
        hashKeys.fill(-1);
        codeSize = minCodeSize + 1;
        nextCode = eoiCode + 1;
        maxCode = (1 << codeSize) - 1;
      }
      prefix = k;
    }
  }

  writeCode(prefix, codeSize);
  writeCode(eoiCode, codeSize);
  if (bitCount > 0) {
    outBytes.push(bitBuf & 0xff);
  }

  return outBytes;
}

/**
 * Encodes an array of `{ canvas, delayMs }` frames into a compact GIF89a Uint8Array.
 */
export function encodeFramesToGifBytes(frames, width, height, options = {}) {
  const { maxColors = 128 } = options;
  const rgbaList = frames.map((f) => {
    const ctx = f.canvas.getContext("2d", { willReadFrequently: true });
    return ctx.getImageData(0, 0, width, height).data;
  });

  const { palette, colorBits, hasTransparent, indexedFrames } = buildPaletteAndIndices(rgbaList, maxColors);
  const minCodeSize = Math.max(2, colorBits);
  const frameCount = indexedFrames.length;
  const pxCount = width * height;

  // Determine which frames can safely use lossless inter-frame delta compression
  // (Safe whenever no previously opaque pixel becomes transparent in the current frame)
  const canDelta = new Uint8Array(frameCount);
  for (let i = 1; i < frameCount; i++) {
    if (!hasTransparent) {
      canDelta[i] = 1;
      continue;
    }
    const prev = indexedFrames[i - 1];
    const curr = indexedFrames[i];
    let safe = true;
    for (let p = 0; p < pxCount; p++) {
      if (curr[p] === 0 && prev[p] !== 0) {
        safe = false;
        break;
      }
    }
    canDelta[i] = safe ? 1 : 0;
  }

  const chunks = [];
  const pushBytes = (arr) => chunks.push(arr instanceof Uint8Array ? arr : new Uint8Array(arr));

  // Header: GIF89a
  pushBytes([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

  // Logical Screen Descriptor
  const gctFlag = 0x80 | ((colorBits - 1) << 4) | (colorBits - 1);
  pushBytes([
    width & 0xff, (width >> 8) & 0xff,
    height & 0xff, (height >> 8) & 0xff,
    gctFlag,
    0, // bg color index
    0  // pixel aspect ratio
  ]);

  // Global Color Table
  pushBytes(palette);

  // NETSCAPE 2.0 Application Extension (infinite loop)
  pushBytes([
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00
  ]);

  for (let i = 0; i < frameCount; i++) {
    const delayCs = Math.max(2, Math.min(65535, Math.round((frames[i].delayMs || 80) / 10)));
    // Disposal 1 (keep canvas) if next frame deltas off this one; else Disposal 2 (clean restore)
    const nextUsesDelta = (i + 1 < frameCount) && canDelta[i + 1] === 1;
    const disposal = nextUsesDelta ? 1 : 2;

    let left = 0;
    let top = 0;
    let fw = width;
    let fh = height;
    let frameIndices = indexedFrames[i];
    let frameHasTrans = hasTransparent;

    // CRITICAL: In GIF89a, disposal=2 only clears the frame's own [left, top, fw, fh] sub-rect.
    // Only use a cropped delta sub-rect when disposal=1 (nextUsesDelta); otherwise emit the full
    // canvas so disposal=2 cleanly wipes the entire frame with zero ghosting/trailing layers!
    if (i > 0 && canDelta[i] === 1 && nextUsesDelta) {
      const prev = indexedFrames[i - 1];
      const curr = indexedFrames[i];
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < height; y++) {
        const rowOff = y * width;
        for (let x = 0; x < width; x++) {
          const p = rowOff + x;
          if (curr[p] !== prev[p]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX) {
        // Identical frame: emit a 1x1 transparent patch (~15 bytes)
        left = 0;
        top = 0;
        fw = 1;
        fh = 1;
        frameIndices = new Uint8Array([0]);
        frameHasTrans = true;
      } else {
        left = minX;
        top = minY;
        fw = maxX - minX + 1;
        fh = maxY - minY + 1;
        const sub = new Uint8Array(fw * fh);
        let dst = 0;
        for (let y = minY; y <= maxY; y++) {
          const rowOff = y * width;
          for (let x = minX; x <= maxX; x++) {
            const p = rowOff + x;
            sub[dst++] = curr[p] === prev[p] ? 0 : curr[p];
          }
        }
        frameIndices = sub;
        frameHasTrans = true;
      }
    }

    const packedGce = (disposal << 2) | (frameHasTrans ? 1 : 0);

    // Graphic Control Extension
    pushBytes([
      0x21, 0xf9, 0x04,
      packedGce,
      delayCs & 0xff, (delayCs >> 8) & 0xff,
      0, // transparent color index = 0
      0
    ]);

    // Image Descriptor
    pushBytes([
      0x2c,
      left & 0xff, (left >> 8) & 0xff,
      top & 0xff, (top >> 8) & 0xff,
      fw & 0xff, (fw >> 8) & 0xff,
      fh & 0xff, (fh >> 8) & 0xff,
      0 // no local color table, not interlaced
    ]);

    // LZW Image Data
    const lzwBytes = encodeGifLzw(frameIndices, minCodeSize);
    pushBytes([minCodeSize]);
    for (let pos = 0; pos < lzwBytes.length; pos += 255) {
      const end = Math.min(pos + 255, lzwBytes.length);
      const len = end - pos;
      const sub = new Uint8Array(len + 1);
      sub[0] = len;
      for (let j = 0; j < len; j++) sub[j + 1] = lzwBytes[pos + j];
      pushBytes(sub);
    }
    pushBytes([0]); // block terminator
  }

  // Trailer
  pushBytes([0x3b]);

  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}
