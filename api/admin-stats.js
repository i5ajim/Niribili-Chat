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
      const resp = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`, {
        method: "GET",
        headers: {
          Authorization: `Basic ${basicAuth}`
        }
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        cloudinary = { ok: false, error: data.error?.message || `HTTP ${resp.status}` };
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
            usageBytes: Number(data.storage?.usage ?? 0),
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
          resources: Number(data.resources ?? 0),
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
