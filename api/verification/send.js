const { randomBytes, createHash } = require("node:crypto");
const { Resend } = require("resend");
const { adminServices } = require("../lib/admin");

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  try {
    const bearer = req.headers.authorization || "";
    const idToken = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
    if (!idToken) return res.status(401).json({ error: "Please log in again." });

    const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
    const from = process.env.RESEND_FROM;
    const apiKey = process.env.RESEND_API_KEY;
    if (!appUrl || !from || !apiKey) {
      return res.status(503).json({ error: "The external email service is not configured yet." });
    }

    const { auth, db, FieldValue } = adminServices();
    const decoded = await auth.verifyIdToken(idToken);
    const user = await auth.getUser(decoded.uid);
    if (!user.email || user.emailVerified) {
      return res.status(400).json({ error: user.emailVerified ? "This email is already verified." : "This account has no email address." });
    }

    const rateRef = db.collection("emailVerificationRateLimits").doc(user.uid);
    const rateSnap = await rateRef.get();
    const now = Date.now();
    const rate = rateSnap.exists ? rateSnap.data() : {};
    const windowStart = Number(rate.windowStart || 0);
    const count = windowStart && now - windowStart < 60 * 60 * 1000 ? Number(rate.count || 0) : 0;
    if (Number(rate.lastSentAt || 0) > now - 60 * 1000) {
      return res.status(429).json({ error: "Please wait one minute before requesting another email." });
    }
    if (count >= 5) return res.status(429).json({ error: "You've requested several emails. Try again in an hour." });

    const token = randomBytes(32).toString("hex");
    const tokenHash = hash(token);
    const expiresAt = now + 60 * 60 * 1000;
    await db.collection("emailVerificationTokens").doc(tokenHash).set({
      uid: user.uid,
      email: user.email,
      expiresAt,
      createdAt: FieldValue.serverTimestamp()
    });
    await rateRef.set({
      windowStart: count ? windowStart : now,
      count: count + 1,
      lastSentAt: now
    });

    const link = appUrl + "/api/verification/confirm?token=" + encodeURIComponent(token);
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: [user.email],
      subject: "Verify your BFFFMAP email",
      text: "Welcome to BFFFMAP! Verify your email by opening this link (it expires in one hour):\n\n" + link + "\n\nIf you did not create this account, you can ignore this email.",
      html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#222"><h1>Welcome to BFFFMAP!</h1><p>Click below to verify your email address. This link expires in one hour.</p><p><a href="' + link + '" style="display:inline-block;padding:12px 20px;background:#7357ff;color:white;text-decoration:none;border-radius:8px">Verify email</a></p><p>If you did not create this account, you can ignore this message.</p></div>'
    });
    if (error) {
      await db.collection("emailVerificationTokens").doc(tokenHash).delete();
      return res.status(502).json({ error: "Resend could not send the email: " + error.message });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Verification email error:", error);
    return res.status(500).json({ error: error.message || "Could not send verification email." });
  }
};
