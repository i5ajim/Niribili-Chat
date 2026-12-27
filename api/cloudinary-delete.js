const crypto = require("crypto");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(500).json({ error: "Missing Cloudinary env vars on Vercel" });
  }

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  } catch {
    return res.status(400).json({ error: "Invalid JSON body" });
  }

  const rawIds = Array.isArray(body.publicIds)
    ? body.publicIds
    : (body.publicId ? [body.publicId] : []);

  const publicIds = rawIds
    .map((id) => String(id || "").trim())
    .filter((id) => id.length > 0 && id.length <= 240);

  if (publicIds.length === 0) {
    return res.status(200).json({ ok: true, deleted: [] });
  }

  const deleted = [];
  const failed = [];

  await Promise.allSettled(
    publicIds.slice(0, 25).map(async (publicId) => {
      try {
        const timestamp = Math.floor(Date.now() / 1000);
        const toSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
        const signature = crypto.createHash("sha1").update(toSign).digest("hex");

        const form = new URLSearchParams();
        form.append("public_id", publicId);
        form.append("timestamp", String(timestamp));
        form.append("api_key", apiKey);
        form.append("signature", signature);

        const resp = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: form.toString()
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && (data.result === "ok" || data.result === "not found")) {
          deleted.push(publicId);
        } else {
          failed.push({ publicId, error: data.error?.message || data.result || resp.status });
        }
      } catch (err) {
        failed.push({ publicId, error: err.message || "Destroy failed" });
      }
    })
  );

  return res.status(200).json({ ok: true, deleted, failed });
};
