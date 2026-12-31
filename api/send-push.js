const webpush = require("web-push");

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const pub = (process.env.VAPID_PUBLIC_KEY || "").trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || "").trim();
  if (!pub || !priv) {
    return res.status(500).json({ error: "Missing VAPID keys in Vercel env (redeploy after adding)" });
  }

  try {
    webpush.setVapidDetails("mailto:niribilichat@vercel.app", pub, priv);
  } catch (err) {
    return res.status(500).json({ error: "Invalid VAPID keys: " + err.message });
  }

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  } catch {
    return res.status(400).json({ error: "Invalid JSON body" });
  }

  const subscriptions = Array.isArray(body.subscriptions) ? body.subscriptions : [];
  if (subscriptions.length === 0) {
    return res.status(200).json({ ok: true, sent: 0, expiredIds: [], errors: ["No subscriptions provided"] });
  }

  const chatUid = String(body.chatUid || "").trim();
  const isGroup = Boolean(body.isGroup || chatUid.startsWith("grp_") || String(body.tag || "").startsWith("grp-"));
  const payload = JSON.stringify({
    title: String(body.title || "Niribili Chat").slice(0, 80),
    body: String(body.body || "New message").slice(0, 220),
    icon: "/icon-192.png?v=2",
    badge: "/badge-96.png?v=3",
    chatUid,
    isGroup,
    senderName: String(body.senderName || "").slice(0, 60),
    timestamp: Number(body.timestamp) || Date.now(),
    tag: String(body.tag || (chatUid ? (isGroup ? `grp-${chatUid}` : `chat-${chatUid}`) : "niribili-msg")),
    forceShow: Boolean(body.forceShow),
    url: chatUid ? `/?chat=${encodeURIComponent(chatUid)}` : "/"
  });

  const expiredIds = [];
  const errors = [];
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
        const code = err && err.statusCode ? err.statusCode : 0;
        if (code === 404 || code === 410) {
          if (item.id) expiredIds.push(item.id);
        }
        errors.push(`${code || "ERR"}: ${(err && err.message) || "Push failed"}`);
      }
    })
  );

  return res.status(200).json({ ok: sent > 0, sent, expiredIds, errors });
};
