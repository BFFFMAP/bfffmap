/* BFFFMAP profile features. Firebase credentials here are public client configuration, never server secrets. */
(() => {
  const cfg = window.BFFFMAP_CONFIG;
  let appPromise;
  async function services() {
    if (!cfg || !cfg.firebase) throw new Error("Firebase is not configured.");
    if (!appPromise) appPromise = (async () => {
      const appMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
      const authMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
      const dbMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg.firebase);
      return { auth: authMod.getAuth(app), db: dbMod.getFirestore(app), ...dbMod };
    })();
    return appPromise;
  }
  const chars = () => window.BFFFMAP?.CHARACTERS || [];
  const validColor = c => /^#[0-9a-fA-F]{6}$/.test(c || "");
  async function updateOwnProfile(data) {
    const s = await services(), user = s.auth.currentUser;
    if (!user) throw new Error("Please log in first.");
    const bio = String(data.bio || "").trim();
    const favoriteCharacter = String(data.favoriteCharacter || "");
    if (bio.length > 240) throw new Error("Bio must be 240 characters or fewer.");
    if (favoriteCharacter && !chars().some(c => c.slug === favoriteCharacter)) throw new Error("Choose a valid character.");
    await s.updateDoc(s.doc(s.db, "users", user.uid), { bio, favoriteCharacter });
  }
  async function getProfile(uid) {
    const s = await services();
    const snap = await s.getDoc(s.doc(s.db, "users", uid));
    return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
  }
  async function setRole(uid, role, color) {
    const s = await services(), user = s.auth.currentUser;
    if (!user || user.uid !== cfg.adminUid) throw new Error("Only the site admin can assign custom roles.");
    role = String(role || "").trim();
    if (role.length > 24) throw new Error("Role titles must be 24 characters or fewer.");
    if (role && !validColor(color)) throw new Error("Choose a valid role color.");
    await s.updateDoc(s.doc(s.db, "users", uid), { customRole: role, customRoleColor: validColor(color) ? color : "#7c5cff" });
  }
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }
  async function setupAccount() {
    const bio = document.getElementById("profBio");
    const favorite = document.getElementById("profFavorite");
    if (!bio || !favorite) return;
    favorite.innerHTML = '<option value="">No favorite selected</option>' + chars().map(c => '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>').join("");
    try {
      const me = await window.BFFFMAP.currentUser();
      if (!me) return;
      bio.value = me.bio || "";
      favorite.value = me.favoriteCharacter || "";
      const saveExtras = document.getElementById("saveExtras");
      if (saveExtras && !saveExtras.dataset.bound) {
        saveExtras.dataset.bound = "1";
        saveExtras.addEventListener("click", async () => {
          const msg = document.getElementById("extrasOk");
          msg.textContent = "Saving…";
          try { await updateOwnProfile({ bio: bio.value, favoriteCharacter: favorite.value }); msg.textContent = "Profile details saved."; }
          catch (e) { msg.textContent = e.message || "Could not save profile."; }
        });
      }
      const list = document.getElementById("userList");
      if (list && me.uid === cfg.adminUid) {
        list.querySelectorAll(".admin-role-editor").forEach(el => el.remove());
        const users = await window.BFFFMAP.listUsers();
        users.filter(u => String(u.uid || u.id) !== String(me.uid)).forEach(u => {
          const row = document.createElement("div");
          row.className = "admin-role-editor";
          const role = document.createElement("input"); role.type = "text"; role.maxLength = 24; role.placeholder = "Custom title"; role.value = u.customRole || "";
          const color = document.createElement("input"); color.type = "color"; color.value = validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff";
          const save = document.createElement("button"); save.className = "btn btn-outline"; save.textContent = "Save title";
          const status = document.createElement("small"); status.className = "profile-role-status";
          save.onclick = async () => {
            save.disabled = true; status.textContent = "Saving…";
            try { await setRole(u.uid || u.id, role.value, color.value); status.textContent = "Saved."; }
            catch (e) { status.textContent = e.message || "Failed."; }
            save.disabled = false;
          };
          row.append(document.createTextNode("Custom title for @" + (u.username || "user") + ": "), role, color, save, status);
          list.appendChild(row);
        });
      }
    } catch (e) { console.warn("Profile editor:", e); }
    const directory = document.getElementById("memberDirectory");
    if (directory) {
      try {
        const users = await window.BFFFMAP.listUsers();
        directory.innerHTML = "";
        users.forEach(u => {
          const card = document.createElement("a");
          card.className = "profile-card";
          card.href = "profile.html?uid=" + encodeURIComponent(u.uid || u.id);
          const img = document.createElement("img");
          img.src = "assets/characters/" + (chars().some(c => c.slug === u.pfp) ? u.pfp : "2369") + ".png";
          img.alt = "";
          const info = document.createElement("div");
          const title = document.createElement("strong"); title.textContent = u.displayName || u.username || "User";
          if (u.customRole) { const badge = document.createElement("span"); badge.className = "profile-role"; badge.style.color = validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff"; badge.textContent = u.customRole; title.append(" ", badge); }
          const handle = document.createElement("div"); handle.style.color = "var(--muted)"; handle.textContent = "@" + (u.username || "user");
          const description = document.createElement("div"); description.className = "profile-bio"; description.textContent = u.bio || "No bio yet.";
          info.append(title, handle, description); card.append(img, info); directory.appendChild(card);
        });
      } catch (e) { directory.textContent = e.message || "Log in to browse member profiles."; }
    }
  }
  async function setupViewer() {
    const root = document.getElementById("publicProfile");
    if (!root) return;
    const uid = new URLSearchParams(location.search).get("uid");
    if (!uid) { root.textContent = "No account selected."; return; }
    try {
      await window.BFFFMAP.currentUser();
      const u = await getProfile(uid);
      if (!u) { root.textContent = "Profile not found."; return; }
      const char = chars().find(c => c.slug === u.favoriteCharacter);
      const role = u.customRole ? '<span class="profile-role" style="color:' + (validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff") + '">' + esc(u.customRole) + '</span>' : "";
      root.innerHTML = '<div class="form-box profile-view"><img class="profile-view-avatar" src="assets/characters/' + (chars().some(c => c.slug === u.pfp) ? esc(u.pfp) : "2369") + '.png" alt=""><h1>' + esc(u.displayName || u.username || "User") + '</h1><p class="profile-handle">@' + esc(u.username || "user") + ' ' + role + '</p><h2>About</h2><p class="profile-bio">' + esc(u.bio || "This user has not written a bio yet.") + '</p>' + (char ? '<div class="profile-featured"><img src="assets/characters/' + esc(char.slug) + '.png" alt=""><div><strong>Favorite character</strong><div>' + esc(char.name) + '</div></div></div>' : '<p class="profile-muted">No favorite character selected.</p>') + '</div>';
    } catch (e) { root.textContent = e.message || "Could not load this profile."; }
  }
  document.addEventListener("DOMContentLoaded", setupViewer);
  window.BFFFMAPProfiles = { getProfile, updateOwnProfile, setRole, setupAccount };
})();