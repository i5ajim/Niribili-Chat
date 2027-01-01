// Vercel Serverless Function: Safe GIF / Sticker URL Proxy for Keyboard & Clipboard Import
// Bypasses browser CORS blocks when users paste or import GIF links from Tenor, Giphy, Klipy, Gboard, etc.

const ALLOWED_HOST_RE = /(?:^|\.)(?:tenor\.com|giphy\.com|klipy\.com|klipy\.co|gstatic\.com|googleusercontent\.com|ggpht\.com|imgur\.com|imgflip\.com|wikimedia\.org|discord(?:app)?\.net|discordapp\.com|cloudinary\.com|redd\.it|redditmedia\.com)$/i;
const MAX_BYTES = 4 * 1024 * 1024; // 4 MB safety cap

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const rawUrl = String((req.query && req.query.url) || "").trim();
  if (!rawUrl) return res.status(400).json({ error: "Missing url parameter" });

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: "Invalid URL" });
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return res.status(400).json({ error: "Unsupported protocol" });
  }
  if (!ALLOWED_HOST_RE.test(parsed.hostname)) {
    return res.status(403).json({ error: "Host not allowed" });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      redirect: "follow",
      headers: {
        "User-Agent": "NiribiliChat/1.0 (Sticker Importer)",
        Accept: "image/gif,image/webp,image/png,image/jpeg,video/mp4,video/webm,*/*;q=0.8"
      }
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: "Upstream fetch failed", status: upstream.status });
    }

    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const isMedia = contentType.startsWith("image/") || contentType.startsWith("video/");
    if (!isMedia) {
      return res.status(415).json({ error: "URL is not an image or GIF" });
    }

    const contentLen = Number(upstream.headers.get("content-length") || 0);
    if (contentLen > MAX_BYTES) {
      return res.status(413).json({ error: "Media too large (max 4MB)" });
    }

    const arrBuf = await upstream.arrayBuffer();
    if (arrBuf.byteLength === 0 || arrBuf.byteLength > MAX_BYTES) {
      return res.status(413).json({ error: "Invalid or oversized media" });
    }

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(Buffer.from(arrBuf));
  } catch (err) {
    return res.status(502).json({ error: "Proxy error", message: err && err.message ? err.message : "Fetch failed" });
  }
}
