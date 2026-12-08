/* BFFFMAP accounts + votes
   - Production: Firebase Auth + Firestore (when config.firebase is set)
   - Demo: localStorage (only when firebase is null) — not shared across browsers
*/

const CHARACTERS = [
  { slug: "2369", name: "2369" },
  { slug: "amethyst", name: "Amethyst" },
  { slug: "animated", name: "Animated" },
  { slug: "axe", name: "Axe" },
  { slug: "bacon", name: "Bacon" },
  { slug: "burger", name: "Burger" },
  { slug: "calm-and-peaceful-leafy", name: "Calm and Peaceful Leafy" },
  { slug: "cupcake", name: "Cupcake" },
  { slug: "davidora", name: "Davidora" },
  { slug: "evil-balloony", name: "Evil Balloony" },
  { slug: "firey-sr", name: "Firey Sr." },
  { slug: "glasses", name: "Glasses" },
  { slug: "ice-cream", name: "Ice Cream" },
  { slug: "im-with-stupid", name: "I'm With Stupid" },
  { slug: "macaroni-and-cheese-cup", name: "Macaroni and Cheese Cup" },
  { slug: "mask", name: "Mask" },
  { slug: "mr-game-and-watch", name: "Mr. Game and Watch" },
  { slug: "pointy", name: "Pointy" },
  { slug: "roboty-2", name: "Roboty 2.0" },
  { slug: "rupee", name: "₹" },
  { slug: "seventeen-ball", name: "17-Ball" },
  { slug: "shades", name: "Shades" },
  { slug: "skull", name: "Skull" },
  { slug: "soccer-ball", name: "Soccer Ball" },
  { slug: "sparkle", name: "Sparkle" },
  { slug: "stupid", name: "Stupid" },
  { slug: "tic", name: "Tic" },
  { slug: "tac", name: "Tac" },
  { slug: "toe", name: "Toe" },
  { slug: "verity", name: "Verity" },
];

const ELIMINATE_SLUGS = [
  "amethyst", "animated", "axe", "calm-and-peaceful-leafy",
  "macaroni-and-cheese-cup", "mask", "seventeen-ball"
];

function cfg() {
  return window.BFFFMAP_CONFIG || { firebase: null, adminUid: "", requireEmailVerification: false };
}
function requireEmailVerification() {
  // default OFF so GitHub Pages site works if Firebase email is broken
  return cfg().requireEmailVerification === true;
}

function useFirebase() {
  return !!(cfg().firebase && cfg().firebase.apiKey && cfg().firebase.apiKey !== "PASTE_API_KEY");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function rootPrefixFromPath() {
  if (location.pathname.includes("/characters/") || location.pathname.includes("/teams/")) return "../";
  return "";
}

/* ---------------- Firebase backend ---------------- */
const FB = {
  ready: null,
  auth: null,
  db: null,
  _userCache: null,

  async init() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
      const { getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
              signInWithEmailAndPassword, signOut,
              GoogleAuthProvider, signInWithPopup, reload, sendEmailVerification } =
        await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
      const { getFirestore, doc, getDoc, setDoc, updateDoc, collection, getDocs,
              query, where, serverTimestamp } =
        await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");

      const app = initializeApp(cfg().firebase);
      this.auth = getAuth(app);
      this.db = getFirestore(app);
      this._api = {
        createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
        GoogleAuthProvider, signInWithPopup, reload, sendEmailVerification,
        doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, serverTimestamp
      };

      await new Promise(resolve => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        onAuthStateChanged(this.auth, async (fbUser) => {
          if (!fbUser) this._userCache = null;
          else {
            try {
              const snap = await getDoc(doc(this.db, "users", fbUser.uid));
              this._userCache = snap.exists()
                ? { uid: fbUser.uid, email: fbUser.email, emailVerified: !!fbUser.emailVerified, ...snap.data() }
                : { uid: fbUser.uid, email: fbUser.email, emailVerified: !!fbUser.emailVerified, username: "?", displayName: "User", pfp: "2369", verified: false };
            } catch {
              this._userCache = { uid: fbUser.uid, email: fbUser.email, username: "?", displayName: "User", pfp: "2369", verified: false };
            }
          }
          finish();
        });
        setTimeout(finish, 4000);
      });
    })();
    return this.ready;
  },

  isAdmin(uid) {
    const hardcoded = "wvCOOAApW6eaMjCJ16d0Ud2RJt33";
    const a = (cfg().adminUid || hardcoded).trim();
    return !!(uid && (uid === a || uid === hardcoded));
  },

  async loadProfile(uid, email) {
    const { doc, getDoc, setDoc } = this._api;
    try {
      const snap = await getDoc(doc(this.db, "users", uid));
      if (snap.exists()) {
        const data = snap.data();
        this._userCache = {
          uid,
          email: email || data.email || "",
          emailVerified: true,
          username: data.username || "?",
          displayName: data.displayName || data.username || "User",
          pfp: data.pfp || "2369",
          verified: !!data.verified,
          bio: data.bio || "",
          favoriteCharacter: data.favoriteCharacter || "",
          customRole: data.customRole || "",
          customRoleColor: data.customRoleColor || "",
          ...data
        };
        return this._userCache;
      }
    } catch (e) {
      console.warn("loadProfile", e);
    }
    // No profile doc yet — minimal cache so admin can still use the site
    this._userCache = {
      uid,
      email: email || "",
      emailVerified: true,
      username: "?",
      displayName: "User",
      pfp: "2369",
      verified: this.isAdmin(uid)
    };
    return this._userCache;
  },

  async currentUser() {
    await this.init();
    const authUser = this.auth?.currentUser;
    if (!authUser) {
      this._userCache = null;
      return null;
    }
    try { await this._api.reload(authUser); } catch (_) {}

    const needsFetch = !this._userCache
      || this._userCache.uid !== authUser.uid
      || !this._userCache.username
      || this._userCache.username === "?";

    if (needsFetch) {
      await this.loadProfile(authUser.uid, authUser.email);
    }

    const u = this._userCache;
    if (!u) return null;
    return {
      ...u,
      id: u.uid,
      verified: !!(u.verified || this.isAdmin(u.uid))
    };
  },

  async register(email, username, displayName, password, pfp) {
    try {
      await this.init();
      const { createUserWithEmailAndPassword, doc, getDoc, setDoc } = this._api;
      email = (email || "").trim().toLowerCase();
      username = (username || "").trim().toLowerCase();
      displayName = (displayName || "").trim();
      pfp = pfp || "2369";

      if (!email.includes("@")) return { ok: false, error: "Enter a valid email." };
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return { ok: false, error: "Username: 3–20 chars, a-z, 0-9, underscore." };
      if (displayName.length < 1 || displayName.length > 30) return { ok: false, error: "Display name must be 1–30 characters." };
      if ((password || "").length < 6) return { ok: false, error: "Password must be at least 6 characters." };
      if (!CHARACTERS.some(c => c.slug === pfp)) pfp = "2369";

      // unique username (rules allow public read on /usernames)
      const unameRef = doc(this.db, "usernames", username);
      try {
        const existing = await getDoc(unameRef);
        if (existing.exists()) return { ok: false, error: "Username already taken." };
      } catch (e) {
        return { ok: false, error: "Cannot reach database (check Firestore is created + rules published). " + (e.code || e.message || "") };
      }

      let cred;
      try {
        cred = await createUserWithEmailAndPassword(this.auth, email, password);
      } catch (e) {
        const map = {
          "auth/email-already-in-use": "Email already in use.",
          "auth/invalid-email": "Invalid email.",
          "auth/weak-password": "Password too weak (min 6 characters).",
          "auth/operation-not-allowed": "Email/Password sign-in is disabled in Firebase Console → Authentication.",
          "auth/network-request-failed": "Network error — check connection / ad blockers."
        };
        return { ok: false, error: map[e.code] || (e.message || "Could not create account.") };
      }

      const uid = cred.user.uid;
      try {
        await setDoc(doc(this.db, "users", uid), {
          username,
          displayName,
          pfp,
          verified: false,
          email,
          createdAt: Date.now()
        });
        await setDoc(unameRef, { uid });
      } catch (e) {
        return { ok: false, error: "Account auth worked but profile write failed. Publish firestore.rules. (" + (e.code || e.message || "unknown") + ")" };
      }

      this._userCache = { uid, email, username, displayName, pfp, verified: false, emailVerified: true };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "Register failed: " + (e.message || String(e)) };
    }
  },

  async login(email, password) {
    await this.init();
    try {
      const cred = await this._api.signInWithEmailAndPassword(this.auth, (email || "").trim(), password || "");
      await this._api.reload(cred.user);
      await this.loadProfile(cred.user.uid, cred.user.email);
      return { ok: true, user: await this.currentUser() };
    } catch (e) {
      return { ok: false, error: "Invalid email or password." };
    }
  },

  async logout() {
    await this.init();
    await this._api.signOut(this.auth);
    this._userCache = null;
  },
  async sendFirebaseVerification(user) {
    if (!user) return { ok: false, error: "No signed-in user to verify." };
    try { await this._api.reload(user); } catch (_) {}
    user = this.auth.currentUser || user;
    if (user.emailVerified) return { ok: true, already: true };

    try {
      await user.getIdToken(true);
    } catch (e) {
      return { ok: false, error: "Session expired. Log in again, then resend. [" + (e.code || "") + "]" };
    }

    // Prefer plain send (no continue URL) — avoids INVALID_CONTINUE_URI 400s
    try {
      await this._api.sendEmailVerification(user);
      return { ok: true };
    } catch (e1) {
      try {
        await this._api.sendEmailVerification(user, {
          url: "https://bfffmap.github.io/bfffmap/account.html",
          handleCodeInApp: false
        });
        return { ok: true };
      } catch (e2) {
        const err = e2 || e1;
        const code = err.code || "";
        const detail = (err.customData && (err.customData.message || err.customData.serverResponse)) || "";
        const map = {
          "auth/too-many-requests": "Too many emails sent. Wait a few minutes.",
          "auth/network-request-failed": "Network error / ad blocker.",
          "auth/unauthorized-continue-uri": "Add bfffmap.github.io in Authentication → Settings → Authorized domains.",
          "auth/invalid-continue-uri": "Continue URL rejected by Firebase.",
          "auth/invalid-id-token": "Session invalid. Log out, log in, resend.",
          "auth/user-token-expired": "Session expired. Log in again, then resend.",
          "auth/missing-email": "This account has no email address."
        };
        return {
          ok: false,
          error: (map[code] || err.message || "Could not send verification email.") +
            (code ? " [" + code + "]" : "") +
            (detail ? " " + String(detail).slice(0, 180) : "") +
            " — Open DevTools → Network → sendOobCode → Response for the exact Firebase message."
        };
      }
    }
  },
  async resendVerification() { return { ok: true, error: "Email verification is disabled." }; },
  async googleLogin() {
    await this.init();
    try {
      const provider = new this._api.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await this._api.signInWithPopup(this.auth, provider);
      const ref = this._api.doc(this.db, "users", cred.user.uid);
      const snap = await this._api.getDoc(ref);
      if (!snap.exists()) return { ok: true, needsUsername: true };
      this._userCache = { uid: cred.user.uid, email: cred.user.email, emailVerified: true, ...snap.data() };
      return { ok: true, user: await this.currentUser() };
    } catch (e) {
      return { ok: false, error: e.code === "auth/operation-not-allowed" ? "Enable Google in Firebase Console → Authentication → Sign-in method." : (e.message || "Google sign-in failed.") };
    }
  },
  async completeGoogleProfile(username, pfp) {
    await this.init();
    const user = this.auth.currentUser;
    if (!user) return { ok: false, error: "Complete Google sign-in first." };
    username = String(username || "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return { ok: false, error: "Username: 3–20 chars, a-z, 0-9, underscore." };
    const unameRef = this._api.doc(this.db, "usernames", username);
    const existing = await this._api.getDoc(unameRef);
    if (existing.exists()) return { ok: false, error: "Username already taken." };
    const displayName = String(user.displayName || username).slice(0, 30);
    pfp = CHARACTERS.some(c => c.slug === pfp) ? pfp : "2369";
    const data = { username, displayName, pfp, verified: false, email: user.email || "", createdAt: Date.now() };
    try {
      await this._api.setDoc(this._api.doc(this.db, "users", user.uid), data);
      await this._api.setDoc(unameRef, { uid: user.uid });
      this._userCache = { uid: user.uid, email: user.email, emailVerified: true, ...data };
      return { ok: true, user: await this.currentUser() };
    } catch (e) { return { ok: false, error: e.message || "Could not create your profile." }; }
  },

  async updateProfile({ displayName, pfp, username, bio, favoriteCharacter }) {
    await this.init();
    const u = await this.currentUser();
    if (!u) return { ok: false, error: "Not logged in." };
    const patch = {};
    if (displayName != null) {
      displayName = String(displayName).trim();
      if (displayName.length < 1 || displayName.length > 30) return { ok: false, error: "Display name must be 1–30 characters." };
      patch.displayName = displayName;
    }
    if (pfp != null) {
      if (!CHARACTERS.some(c => c.slug === pfp)) return { ok: false, error: "Invalid character pfp." };
      patch.pfp = pfp;
    }
    if (bio != null) {
      bio = String(bio).trim();
      if (bio.length > 240) return { ok: false, error: "Bio must be 240 characters or fewer." };
      patch.bio = bio;
    }
    if (favoriteCharacter != null) {
      favoriteCharacter = String(favoriteCharacter || "");
      if (favoriteCharacter && !CHARACTERS.some(c => c.slug === favoriteCharacter)) {
        return { ok: false, error: "Invalid favorite character." };
      }
      patch.favoriteCharacter = favoriteCharacter;
    }
    // Allow claiming a username once if missing
    if (username != null && (!u.username || u.username === "?")) {
      username = String(username).trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (username.length < 3 || username.length > 20) return { ok: false, error: "Username must be 3–20 letters/numbers/_." };
      const unameRef = this._api.doc(this.db, "usernames", username);
      try {
        const existing = await this._api.getDoc(unameRef);
        if (existing.exists() && existing.data().uid !== u.uid) return { ok: false, error: "Username already taken." };
        await this._api.setDoc(unameRef, { uid: u.uid });
        patch.username = username;
      } catch (e) {
        return { ok: false, error: "Could not set username: " + (e.message || e.code || "") };
      }
    }
    try {
      await this._api.setDoc(this._api.doc(this.db, "users", u.uid), {
        email: u.email || "",
        username: patch.username || u.username || "?",
        displayName: patch.displayName || u.displayName || "User",
        pfp: patch.pfp || u.pfp || "2369",
        verified: !!u.verified,
        createdAt: u.createdAt || Date.now(),
        ...patch
      }, { merge: true });
      this._userCache = { ...this._userCache, ...patch };
      return { ok: true, user: await this.currentUser() };
    } catch (e) {
      return { ok: false, error: e.message || "Update failed." };
    }
  },

  async listUsers() {
    await this.init();
    const snap = await this._api.getDocs(this._api.collection(this.db, "users"));
    return snap.docs.map(d => ({ uid: d.id, id: d.id, ...d.data() }));
  },

  async adminUpdateUser(targetUid, patch) {
    await this.init();
    const me = await this.currentUser();
    if (!me || !this.isAdmin(me.uid)) return { ok: false, error: "Admin only." };
    // Admin may only set role/title, moderator flag, and directory order
    const allowed = ["customRole", "customRoleColor", "verified", "directoryOrder"];
    const clean = {};
    for (const key of allowed) if (Object.prototype.hasOwnProperty.call(patch, key)) clean[key] = patch[key];
    if (clean.customRole != null && String(clean.customRole).length > 24) return { ok: false, error: "Role must be 24 characters or fewer." };
    if (clean.customRoleColor != null && clean.customRoleColor !== "" && !/^#[0-9a-fA-F]{6}$/.test(clean.customRoleColor)) return { ok: false, error: "Invalid role color." };
    if (clean.verified != null) clean.verified = !!clean.verified;
    if (clean.directoryOrder != null) {
      clean.directoryOrder = Number(clean.directoryOrder);
      if (!Number.isFinite(clean.directoryOrder)) return { ok: false, error: "Invalid directory order." };
    }
    if (!Object.keys(clean).length) return { ok: false, error: "Nothing to update." };
    try { await this._api.updateDoc(this._api.doc(this.db, "users", targetUid), clean); return { ok: true }; }
    catch (e) { return { ok: false, error: e.message || "Could not update account." }; }
  },
  async setVerified(targetUid, verified) {
    await this.init();
    const me = await this.currentUser();
    if (!me || !this.isAdmin(me.uid)) return { ok: false, error: "Only the admin can verify accounts." };
    if (targetUid === me.uid) return { ok: false, error: "Admin is always verified." };
    try {
      await this._api.updateDoc(this._api.doc(this.db, "users", targetUid), { verified: !!verified });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Failed (check Firestore rules / adminUid)." };
    }
  },

  async castVote(type, slug) {
    await this.init();
    const me = await this.currentUser();
    if (!me) return { ok: false, error: "Log in to vote." };
    const col = type === "elim" ? "votes_elim" : "votes_fav";
    if (type === "elim" && !ELIMINATE_SLUGS.includes(slug)) return { ok: false, error: "Not up for elimination." };
    if (type === "fav" && !CHARACTERS.some(c => c.slug === slug)) return { ok: false, error: "Invalid character." };
    try {
      await this._api.setDoc(this._api.doc(this.db, col, me.uid), {
        slug,
        updatedAt: Date.now()
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Vote failed." };
    }
  },

  async myVote(type) {
    await this.init();
    const me = await this.currentUser();
    if (!me) return null;
    const col = type === "elim" ? "votes_elim" : "votes_fav";
    try {
      const snap = await this._api.getDoc(this._api.doc(this.db, col, me.uid));
      return snap.exists() ? snap.data().slug : null;
    } catch {
      return null;
    }
  },

  async tally(type) {
    await this.init();
    const col = type === "elim" ? "votes_elim" : "votes_fav";
    try {
      const snap = await this._api.getDocs(this._api.collection(this.db, col));
      const counts = {};
      snap.forEach(d => {
        const s = d.data().slug;
        if (s) counts[s] = (counts[s] || 0) + 1;
      });
      return counts;
    } catch {
      return {};
    }
  }
};

/* ---------------- localStorage demo backend ---------------- */
const Local = {
  getUsers() {
    try { return JSON.parse(localStorage.getItem("bfffmap_users") || "[]"); } catch { return []; }
  },
  saveUsers(u) { localStorage.setItem("bfffmap_users", JSON.stringify(u)); },
  getSession() {
    try { return JSON.parse(localStorage.getItem("bfffmap_session") || "null"); } catch { return null; }
  },
  setSession(user) {
    if (!user) localStorage.removeItem("bfffmap_session");
    else localStorage.setItem("bfffmap_session", JSON.stringify({ id: user.id, username: user.username }));
  },
  currentUser() {
    const s = this.getSession();
    if (!s) return null;
    const u = this.getUsers().find(x => x.id === s.id);
    return u ? { ...u, uid: String(u.id) } : null;
  },
  register(email, username, displayName, password, pfp) {
    username = (username || "").trim().toLowerCase();
    displayName = (displayName || "").trim();
    pfp = pfp || "2369";
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return { ok: false, error: "Username: 3–20 chars, a-z, 0-9, underscore." };
    if (displayName.length < 1 || displayName.length > 30) return { ok: false, error: "Display name must be 1–30 characters." };
    if ((password || "").length < 4) return { ok: false, error: "Password must be at least 4 characters." };
    const users = this.getUsers();
    if (users.some(u => u.username === username)) return { ok: false, error: "Username already taken." };
    const id = users.length === 0 ? 1 : Math.max(...users.map(u => u.id)) + 1;
    const user = {
      id, uid: String(id), username, displayName, password, pfp,
      email: (email || "").trim(),
      verified: id === 1,
      createdAt: Date.now()
    };
    users.push(user);
    this.saveUsers(users);
    this.setSession(user);
    return { ok: true, user };
  },
  login(emailOrUser, password) {
    const q = (emailOrUser || "").trim().toLowerCase();
    const user = this.getUsers().find(u =>
      (u.username === q || (u.email && u.email.toLowerCase() === q)) && u.password === password
    );
    if (!user) return { ok: false, error: "Invalid login or password." };
    this.setSession(user);
    return { ok: true, user: { ...user, uid: String(user.id) } };
  },
  logout() { this.setSession(null); },
  updateProfile({ displayName, pfp }) {
    const me = this.currentUser();
    if (!me) return { ok: false, error: "Not logged in." };
    const users = this.getUsers();
    const u = users.find(x => x.id === me.id);
    if (displayName != null) {
      displayName = String(displayName).trim();
      if (displayName.length < 1 || displayName.length > 30) return { ok: false, error: "Display name must be 1–30 characters." };
      u.displayName = displayName;
    }
    if (pfp != null) {
      if (!CHARACTERS.some(c => c.slug === pfp)) return { ok: false, error: "Invalid character pfp." };
      u.pfp = pfp;
    }
    this.saveUsers(users);
    this.setSession(u);
    return { ok: true, user: { ...u, uid: String(u.id) } };
  },
  listUsers() { return this.getUsers().map(u => ({ ...u, uid: String(u.id) })); },
  setVerified(targetId, verified) {
    const me = this.currentUser();
    if (!me || me.id !== 1) return { ok: false, error: "Only user #1 can verify." };
    const users = this.getUsers();
    const u = users.find(x => String(x.id) === String(targetId) || x.uid === targetId);
    if (!u) return { ok: false, error: "User not found." };
    if (u.id === 1) return { ok: false, error: "User #1 is always verified." };
    u.verified = !!verified;
    this.saveUsers(users);
    return { ok: true };
  },
  getVotes() {
    try { return JSON.parse(localStorage.getItem("bfffmap_votes") || '{"elim":{},"fav":{}}'); }
    catch { return { elim: {}, fav: {} }; }
  },
  castVote(type, slug) {
    const me = this.currentUser();
    if (!me) return { ok: false, error: "Log in to vote." };
    if (type === "elim" && !ELIMINATE_SLUGS.includes(slug)) return { ok: false, error: "Not up for elimination." };
    const votes = this.getVotes();
    votes[type][String(me.id)] = slug;
    localStorage.setItem("bfffmap_votes", JSON.stringify(votes));
    return { ok: true };
  },
  myVote(type) {
    const me = this.currentUser();
    if (!me) return null;
    return this.getVotes()[type]?.[String(me.id)] || null;
  },
  tally(type) {
    const votes = this.getVotes()[type] || {};
    const counts = {};
    Object.values(votes).forEach(slug => { counts[slug] = (counts[slug] || 0) + 1; });
    return counts;
  }
};


/* ---------------- site / character content (Firestore) ---------------- */
const Content = {
  async getSite() {
    if (!useFirebase()) {
      try { return JSON.parse(localStorage.getItem("bfffmap_site") || "null"); } catch { return null; }
    }
    await FB.init();
    const snap = await FB._api.getDoc(FB._api.doc(FB.db, "site", "settings"));
    return snap.exists() ? snap.data() : null;
  },
  async setSite(data) {
    if (!useFirebase()) {
      localStorage.setItem("bfffmap_site", JSON.stringify(data));
      return { ok: true };
    }
    await FB.init();
    const me = await FB.currentUser();
    if (!me || !FB.isAdmin(me.uid)) return { ok: false, error: "Admin only." };
    try {
      await FB._api.setDoc(FB._api.doc(FB.db, "site", "settings"), data, { merge: true });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Save failed" };
    }
  },
  async getChar(slug) {
    if (!useFirebase()) {
      try {
        const all = JSON.parse(localStorage.getItem("bfffmap_chars") || "{}");
        return all[slug] || null;
      } catch { return null; }
    }
    await FB.init();
    const snap = await FB._api.getDoc(FB._api.doc(FB.db, "charContent", slug));
    return snap.exists() ? snap.data() : null;
  },
  async setChar(slug, data) {
    if (!useFirebase()) {
      const all = JSON.parse(localStorage.getItem("bfffmap_chars") || "{}");
      all[slug] = data;
      localStorage.setItem("bfffmap_chars", JSON.stringify(all));
      return { ok: true };
    }
    await FB.init();
    const me = await FB.currentUser();
    if (!me || !FB.isAdmin(me.uid)) return { ok: false, error: "Admin only." };
    try {
      await FB._api.setDoc(FB._api.doc(FB.db, "charContent", slug), data, { merge: true });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Save failed" };
    }
  }
};

/* ---------------- public API ---------------- */
const BFFFMAP = {
  CHARACTERS,
  ELIMINATE_SLUGS,
  mode() { return useFirebase() ? "firebase" : "local"; },

  async currentUser() {
    return useFirebase() ? FB.currentUser() : Local.currentUser();
  },
  async register(email, username, displayName, password, pfp) {
    return useFirebase()
      ? FB.register(email, username, displayName, password, pfp)
      : Local.register(email, username, displayName, password, pfp);
  },
  async login(email, password) {
    return useFirebase() ? FB.login(email, password) : Local.login(email, password);
  },
  async logout() {
    return useFirebase() ? FB.logout() : Local.logout();
  },
  async updateProfile(p) {
    return useFirebase() ? FB.updateProfile(p) : Local.updateProfile(p);
  },
  async listUsers() {
    return useFirebase() ? FB.listUsers() : Local.listUsers();
  },
  async setVerified(id, v) {
    return useFirebase() ? FB.setVerified(id, v) : Local.setVerified(id, v);
  },
  async resendVerification() { return useFirebase() ? FB.resendVerification() : { ok: false, error: "Email verification requires Firebase." }; },
  async googleLogin() { return useFirebase() ? FB.googleLogin() : { ok: false, error: "Google sign-in requires Firebase." }; },
  async completeGoogleProfile(username, pfp) { return useFirebase() ? FB.completeGoogleProfile(username, pfp) : { ok: false, error: "Google sign-in requires Firebase." }; },
  async adminUpdateUser(id, patch) { return useFirebase() ? FB.adminUpdateUser(id, patch) : { ok: false, error: "Admin management requires Firebase." }; },
  async castVote(type, slug) {
    return useFirebase() ? FB.castVote(type, slug) : Local.castVote(type, slug);
  },
  async myVote(type) {
    return useFirebase() ? FB.myVote(type) : Local.myVote(type);
  },
  async tally(type) {
    return useFirebase() ? FB.tally(type) : Local.tally(type);
  },
  isAdminUser(user) {
    if (!user) return false;
    if (useFirebase()) return FB.isAdmin(user.uid);
    return user.id === 1;
  },

  async renderNav(rootPrefix) {
    if (rootPrefix == null) rootPrefix = rootPrefixFromPath();
    const el = document.getElementById("navAuth");
    if (!el) return;
    const user = await this.currentUser();
    if (!user) {
      el.innerHTML = `<a href="${rootPrefix}account.html">Account</a>`;
      return;
    }
    const img = `${rootPrefix}assets/characters/${user.pfp || "2369"}.png`;
    const badge = user.verified ? ' <span class="verified" title="Verified">✓</span>' : "";
    const role = user.customRole ? ' <span class="profile-role" style="color:' + (/^#[0-9a-fA-F]{6}$/.test(user.customRoleColor || "") ? user.customRoleColor : "#7c5cff") + '">' + escapeHtml(user.customRole) + '</span>' : "";
    el.innerHTML = `
      <div class="nav-user">
        <img src="${img}" alt="">
        <a href="${rootPrefix}account.html"><span class="name">${escapeHtml(user.displayName)}</span>${badge}${role}</a>
      </div>`;
  }
};

window.BFFFMAP = BFFFMAP;
