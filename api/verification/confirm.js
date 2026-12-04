const { createHash } = require("node:crypto");
const { adminServices } = require("../lib/admin");

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).send("Method not allowed.");
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
  const fail = (message) => res.redirect(302, appUrl + "/verify.html?status=error&message=" + encodeURIComponent(message));
  if (!/^[a-f0-9]{64}$/.test(token)) return fail("This verification link is invalid.");
  try {
    const { auth, db } = adminServices();
    const tokenRef = db.collection("emailVerificationTokens").doc(hash(token));
    const snap = await tokenRef.get();
    if (!snap.exists) return fail("This link has already been used or is invalid.");
    const data = snap.data();
    if (!data.expiresAt || Number(data.expiresAt) < Date.now()) {
      await tokenRef.delete();
      return fail("This verification link has expired. Request a new one from the account page.");
    }
    const user = await auth.getUser(data.uid);
    if (user.email !== data.email) {
      await tokenRef.delete();
      return fail("The account email has changed. Request a new verification email.");
    }
    await auth.updateUser(data.uid, { emailVerified: true });
    await tokenRef.delete();
    return res.redirect(302, appUrl + "/verify.html?status=success");
  } catch (error) {
    console.error("Verification confirmation error:", error);
    return fail("The server could not verify this link. Please try again.");
  }
};
