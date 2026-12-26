const webpush = require("web-push");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    return res.status(500).json({ error: "Missing VAPID keys in Vercel environment variables" });
  }

  try {
    webpush.setVapidDetails("mailto:niribilichat@vercel.app", pub, priv);
  } catch (err) {
    return res.status(500).json({ error: "Invalid VAPID keys: " + err.message });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const subscriptions = Array.isArray(body.subscriptions) ? body.subscriptions : [];
  if (subscriptions.length === 0) {
    return res.status(200).json({ ok: true, sent: 0, expiredIds: [] });
  }

  const payload = JSON.stringify({
    title: String(body.title || "Niribili Chat").slice(0, 80),
    body: String(body.body || "New message").slice(0, 180),
    chatUid: String(body.chatUid || ""),
    tag: String(body.tag || "niribili-msg"),
    url: body.chatUid ? `/?chat=${encodeURIComponent(body.chatUid)}` : "/"
  });

  const expiredIds = [];
  let sent = 0;

  await Promise.allSettled(
    subscriptions.map(async (item) => {
      if (!item || !item.subscription || !item.subscription.endpoint) return;
      try {
        await webpush.sendNotification(item.subscription, payload, {
          TTL: 86400,
          urgency: "high"
        });
        sent += 1;
      } catch (err) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          if (item.id) expiredIds.push(item.id);
        }
      }
    })
  );

  return res.status(200).json({ ok: true, sent, expiredIds });
};
