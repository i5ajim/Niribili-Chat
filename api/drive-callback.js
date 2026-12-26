export default async function handler(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const code = req.query && req.query.code;
  const oauthError = req.query && req.query.error;

  const proto = req.headers["x-forwarded-proto"] || "https";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = `${proto}://${host}`;
  const redirectUri = `${origin}/api/drive-callback`;

  const renderResult = (payload) => {
    const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
    const hashPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    res.status(200).setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Niribili Drive Connect</title></head>
<body style="font-family:system-ui,sans-serif;background:#0a0a0a;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:20px;">
<div>
  <p id="msg">Connecting Google Drive...</p>
</div>
<script>
  const payload = ${safeJson};
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: "niribili-drive-oauth", payload }, ${JSON.stringify(origin)});
      document.getElementById("msg").textContent = payload.ok ? "Connected! Closing window..." : (payload.error || "Connection failed.");
      setTimeout(() => window.close(), 350);
    } else {
      window.location.replace(${JSON.stringify(origin + "/#niribili_drive_cb=" + hashPayload)});
    }
  } catch (e) {
    window.location.replace(${JSON.stringify(origin + "/#niribili_drive_cb=" + hashPayload)});
  }
</script>
</body></html>`);
  };

  if (oauthError) {
    return renderResult({ ok: false, error: `Google sign-in cancelled (${oauthError}).` });
  }
  if (!code || !clientId || !clientSecret) {
    return renderResult({ ok: false, error: "Server missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET or auth code." });
  }

  try {
    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }).toString()
    });

    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      return renderResult({
        ok: false,
        error: (tokenData && (tokenData.error_description || tokenData.error)) || "Failed to exchange Google auth code."
      });
    }

    let email = "";
    try {
      const userResp = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenData.access_token}` }
      });
      if (userResp.ok) {
        const u = await userResp.json();
        email = (u && u.email) || "";
      }
    } catch (_) {}

    return renderResult({
      ok: true,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || "",
      expiresIn: Number(tokenData.expires_in) || 3500,
      email
    });
  } catch (err) {
    return renderResult({ ok: false, error: err && err.message ? err.message : "OAuth callback failed." });
  }
}
