export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: "Server missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch (_) { body = {}; }
  }
  const refreshToken = body && body.refreshToken;
  if (!refreshToken || typeof refreshToken !== "string") {
    return res.status(400).json({ error: "Missing refreshToken" });
  }

  try {
    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token"
      }).toString()
    });

    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      return res.status(401).json({
        error: (tokenData && (tokenData.error_description || tokenData.error)) || "Refresh token expired or revoked."
      });
    }

    return res.status(200).json({
      accessToken: tokenData.access_token,
      expiresIn: Number(tokenData.expires_in) || 3500
    });
  } catch (err) {
    return res.status(500).json({ error: err && err.message ? err.message : "Token refresh failed." });
  }
}
