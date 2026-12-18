/* BFFFMAP member directory and administrator profile tools. */
(() => {
  const cfg = window.BFFFMAP_CONFIG || {};
  const chars = () => window.BFFFMAP?.CHARACTERS || [];
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const validColor = c => /^#[0-9a-fA-F]{6}$/.test(c || "");
  let accountBound = false;

  async function getProfile(uid) {
    const appMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
    const authMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
    const dbMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg.firebase);
    const auth = authMod.getAuth(app);
    if (!auth.currentUser) return null;
    const snap = await dbMod.getDoc(dbMod.doc(dbMod.getFirestore(app), "users", uid));
    return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
  }

  async function updateAdmin(uid, patch) {
    const result = await window.BFFFMAP.adminUpdateUser(uid, patch);
    if (!result.ok) throw new Error(result.error || "Could not update account.");
  }

  async function loadDirectory() {
    const root = document.getElementById("memberDirectory");
    if (!root) return;
    try {
      const me = await window.BFFFMAP.currentUser();
      if (!me) { root.textContent = "Sign in with a verified email to view member accounts."; return; }
      const admin = window.BFFFMAP.isAdminUser(me);
      let users = await window.BFFFMAP.listUsers();
      users.sort((a,b) => {
        // Prefer explicit directoryOrder only when both have it set (admin layout)
        const aHas = a.directoryOrder !== undefined && a.directoryOrder !== null && a.directoryOrder !== "";
        const bHas = b.directoryOrder !== undefined && b.directoryOrder !== null && b.directoryOrder !== "";
        if (aHas && bHas && Number(a.directoryOrder) !== Number(b.directoryOrder)) {
          return Number(a.directoryOrder) - Number(b.directoryOrder);
        }
        // Default: oldest first, newest last (new signups append)
        const ac = Number(a.createdAt || 0);
        const bc = Number(b.createdAt || 0);
        if (ac !== bc) return ac - bc;
        return String(a.username || "").localeCompare(String(b.username || ""));
      });
      root.innerHTML = "";
      if (!users.length) { root.textContent = "No accounts yet."; return; }
      const grid = document.createElement("div"); grid.className = "member-grid";
      users.forEach((u,index) => {
        const uid = u.uid || u.id;
        const row = document.createElement("div"); row.className = admin ? "directory-admin-row" : "";
        const card = document.createElement("a");
        card.className = "profile-card"; card.href = "profile.html?uid=" + encodeURIComponent(uid);
        const img = document.createElement("img");
        img.src = "assets/characters/" + (chars().some(c => c.slug === u.pfp) ? u.pfp : "2369") + ".png"; img.alt = "";
        const info = document.createElement("div"); info.className = "profile-card-info";
        const name = document.createElement("strong"); name.textContent = u.displayName || u.username || "User";
        if (u.customRole) { const badge = document.createElement("span"); badge.className = "profile-role"; badge.style.color = validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff"; badge.textContent = u.customRole; name.append(" ",badge); }
        const handle = document.createElement("div"); handle.style.color = "var(--muted)"; handle.textContent = "@" + (u.username || "user") + (u.verified ? " · ✓" : "");
        const bio = document.createElement("div"); bio.className = "profile-bio"; bio.textContent = u.bio || "No bio yet.";
        info.append(name,handle,bio); card.append(img,info); row.appendChild(card);
        if (admin) {
          const controls = document.createElement("div"); controls.className = "directory-order";
          ["↑","↓"].forEach((symbol,delta) => {
            const button = document.createElement("button"); button.type = "button"; button.textContent = symbol;
            button.title = delta === 0 ? "Move account up" : "Move account down";
            button.disabled = delta === 0 ? index === 0 : index === users.length - 1;
            button.addEventListener("click", async () => {
              const target = index + (delta === 0 ? -1 : 1);
              if (target < 0 || target >= users.length) return;
              button.disabled = true;
              const copy = [...users]; [copy[index],copy[target]] = [copy[target],copy[index]];
              try {
                await Promise.all(copy.map((person,order) => updateAdmin(person.uid || person.id,{directoryOrder:order})));
                await loadDirectory();
              } catch(e) { alert(e.message); button.disabled = false; }
            });
            controls.appendChild(button);
          });
          row.appendChild(controls);
        }
        grid.appendChild(row);
      });
      root.appendChild(grid);
    } catch(e) { root.textContent = e.message || "Could not load accounts."; }
  }

  async function setupAccount() {
    const bio = document.getElementById("profBio");
    const favorite = document.getElementById("profFavorite");
    if (!bio || !favorite) return;
    favorite.innerHTML = '<option value="">No favorite selected</option>' + chars().map(c => '<option value="' + esc(c.slug) + '">' + esc(c.name) + '</option>').join("");
    try {
      const me = await window.BFFFMAP.currentUser();
      if (me) { bio.value = me.bio || ""; favorite.value = me.favoriteCharacter || ""; }
      /* bio/favorite saved via main Save profile button */
    } catch(e) { console.warn("Account profile:",e); }
    await loadDirectory();
  }

  async function setupViewer() {
    const root = document.getElementById("publicProfile");
    if (!root) return;
    const uid = new URLSearchParams(location.search).get("uid");
    if (!uid) { root.textContent = "No account selected."; return; }
    try {
      const me = await window.BFFFMAP.currentUser();
      if (!me) { root.textContent = "Sign in with a verified email to view this profile."; return; }
      const u = await getProfile(uid);
      if (!u) { root.textContent = "Profile not found."; return; }
      const admin = window.BFFFMAP.isAdminUser(me);
      const char = chars().find(c => c.slug === u.favoriteCharacter);
      const role = u.customRole ? '<span class="profile-role" style="color:' + (validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff") + '">' + esc(u.customRole) + '</span>' : "";
      root.innerHTML = '<section class="form-box profile-view"><img class="profile-view-avatar" src="assets/characters/' + (chars().some(c => c.slug === u.pfp) ? esc(u.pfp) : "2369") + '.png" alt=""><h1>' + esc(u.displayName || u.username || "User") + '</h1><p class="profile-handle">@' + esc(u.username || "user") + ' ' + role + (u.verified ? ' <span class="verified">✓ Verified</span>' : '') + '</p><h2>About</h2><p class="profile-bio">' + esc(u.bio || "This user has not written a bio yet.") + '</p>' + (char ? '<div class="profile-featured"><img src="assets/characters/' + esc(char.slug) + '.png" alt=""><div><strong>Favorite character</strong><div>' + esc(char.name) + '</div></div></div>' : '<p class="profile-muted">No favorite character selected.</p>') + '</section>';
      if (!admin) return;
      const panel = document.createElement("section"); panel.className = "form-box profile-admin";
      panel.innerHTML = '<h2>Manage account</h2><p class="profile-muted">Admin-only: custom title and moderator status. Display name, bio, and pfp are edited by the user on their own account.</p><div class="profile-admin-grid"><div><label>Custom title</label><input id="admRole" maxlength="24" placeholder="e.g. Moderator"></div><div><label>Title color</label><input id="admColor" type="color"></div><div><label>Moderator</label><select id="admVerified"><option value="false">No</option><option value="true">Yes</option></select></div><div><label>Directory order</label><input id="admOrder" type="number" step="1"></div></div><p style="margin-top:12px"><button class="btn" id="admSave" type="button">Save admin settings</button></p><p id="admStatus" class="profile-muted"></p>';
      root.appendChild(panel);
      const byId = id => panel.querySelector("#"+id);
      byId("admRole").value = u.customRole || "";
      byId("admColor").value = validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff";
      byId("admVerified").value = String(!!u.verified);
      byId("admOrder").value = Number.isFinite(Number(u.directoryOrder)) ? u.directoryOrder : 0;
      byId("admSave").addEventListener("click",async()=>{
        const button=byId("admSave"), status=byId("admStatus"); button.disabled=true; status.textContent="Saving…";
        try {
          await updateAdmin(uid,{
            customRole: byId("admRole").value.trim(),
            customRoleColor: byId("admColor").value,
            verified: byId("admVerified").value==="true",
            directoryOrder: Number(byId("admOrder").value)
          });
          status.textContent="Admin settings saved."; location.reload();
        } catch(e) { status.textContent=e.message || "Could not save changes."; button.disabled=false; }
      });
    } catch(e) { root.textContent = e.message || "Could not load this profile."; }
  }

  document.addEventListener("DOMContentLoaded", setupViewer);
  window.BFFFMAPProfiles = { setupAccount, setupViewer, loadDirectory };
})();