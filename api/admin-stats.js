const crypto = require("crypto");

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-passcode");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const expectedPasscode = (process.env.ADMIN_PASSCODE || "").trim();
  if (!expectedPasscode) {
    return res.status(500).json({
      error: "ADMIN_PASSCODE is not set on Vercel yet. Add ADMIN_PASSCODE in Vercel Environment Variables and redeploy."
    });
  }

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  } catch {
    body = {};
  }

  const provided = String(req.headers["x-admin-passcode"] || body.passcode || "").trim();
  if (!safeCompare(provided, expectedPasscode)) {
    return res.status(401).json({ error: "Invalid admin passcode." });
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

  let cloudinary = { ok: false, error: "Missing Cloudinary env vars on Vercel" };

  if (cloudName && apiKey && apiSecret) {
    try {
      const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
      const headers = { Authorization: `Basic ${basicAuth}` };

      const [usageResp, resResp] = await Promise.all([
        fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`, { method: "GET", headers }),
        fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image?max_results=500&context=true`, { method: "GET", headers })
      ]);

      const data = await usageResp.json().catch(() => ({}));
      const resData = resResp.ok ? await resResp.json().catch(() => ({})) : {};
      const liveResources = Array.isArray(resData.resources) ? resData.resources : [];

      let liveStoredBytes = 0;
      let niribiliBytes = 0;
      let sampleBytes = 0;
      let chatImagesCount = 0;
      let avatarImagesCount = 0;
      let sampleCount = 0;
      const perUserActive = {}; // uid -> { bytes, count }

      for (const r of liveResources) {
        const bytes = Number(r.bytes || 0);
        liveStoredBytes += bytes;
        const folder = String(r.asset_folder || r.folder || r.public_id || "");
        const pubId = String(r.public_id || "");

        if (folder.includes("niribili_avatars") || pubId.includes("niribili_avatars")) {
          avatarImagesCount++;
          niribiliBytes += bytes;
        } else if (folder.includes("niribili_chat") || pubId.includes("niribili_chat")) {
          chatImagesCount++;
          niribiliBytes += bytes;
        } else if (folder.startsWith("samples") || pubId.startsWith("samples/") || pubId.startsWith("cld-sample")) {
          sampleCount++;
          sampleBytes += bytes;
        } else {
          niribiliBytes += bytes;
        }

        const ownerUid = r.context && r.context.custom && r.context.custom.uid
          ? String(r.context.custom.uid)
          : "";
        if (ownerUid) {
          if (!perUserActive[ownerUid]) perUserActive[ownerUid] = { bytes: 0, count: 0 };
          perUserActive[ownerUid].bytes += bytes;
          perUserActive[ownerUid].count += 1;
        }
      }

      if (!usageResp.ok) {
        cloudinary = { ok: false, error: data.error?.message || `HTTP ${usageResp.status}` };
      } else {
        const creditsUsage = Number(data.credits?.usage ?? 0);
        const creditsLimit = Number(data.credits?.limit ?? 25);
        const creditsRemaining = Math.max(0, creditsLimit - creditsUsage);
        const usedPercent = creditsLimit > 0 ? Math.min(100, (creditsUsage / creditsLimit) * 100) : 0;

        cloudinary = {
          ok: true,
          cloudName,
          plan: data.plan || "Free",
          lastUpdated: data.last_updated || "",
          credits: {
            usage: creditsUsage,
            limit: creditsLimit,
            remaining: creditsRemaining,
            usedPercent: Number(usedPercent.toFixed(2))
          },
          storage: {
            usageBytes: Math.max(Number(data.storage?.usage ?? 0), liveStoredBytes),
            liveBytes: liveStoredBytes,
            niribiliBytes,
            sampleBytes,
            creditsUsage: Number(data.storage?.credits_usage ?? 0)
          },
          bandwidth: {
            usageBytes: Number(data.bandwidth?.usage ?? 0),
            creditsUsage: Number(data.bandwidth?.credits_usage ?? 0)
          },
          transformations: {
            usage: Number(data.transformations?.usage ?? 0),
            creditsUsage: Number(data.transformations?.credits_usage ?? 0)
          },
          resources: Math.max(Number(data.resources ?? 0), liveResources.length),
          liveCount: liveResources.length,
          chatImagesCount,
          avatarImagesCount,
          sampleCount,
          perUserActive,
          derivedResources: Number(data.derived_resources ?? 0),
          objects: Number(data.objects?.usage ?? 0)
        };
      }
    } catch (err) {
      cloudinary = { ok: false, error: err.message || "Failed to fetch Cloudinary usage" };
    }
  }

  return res.status(200).json({
    ok: true,
    checkedAt: new Date().toISOString(),
    cloudinary
  });
};
