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
    if (!auth.currentUser || !auth.currentUser.emailVerified) return null;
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
        const ao = Number.isFinite(Number(a.directoryOrder)) ? Number(a.directoryOrder) : Number.MAX_SAFE_INTEGER;
        const bo = Number.isFinite(Number(b.directoryOrder)) ? Number(b.directoryOrder) : Number.MAX_SAFE_INTEGER;
        return ao - bo || Number(a.createdAt || 0) - Number(b.createdAt || 0) || String(a.username).localeCompare(String(b.username));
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
      if (!accountBound) {
        accountBound = true;
        document.getElementById("saveExtras")?.addEventListener("click", async () => {
          const msg = document.getElementById("extrasOk"); msg.textContent = "Saving…";
          try {
            const appMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
            const authMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
            const dbMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");
            const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg.firebase);
            const user = authMod.getAuth(app).currentUser;
            if (!user || !user.emailVerified) throw new Error("Verify your email and sign in first.");
            if (bio.value.length > 240) throw new Error("Bio must be 240 characters or fewer.");
            await dbMod.updateDoc(dbMod.doc(dbMod.getFirestore(app),"users",user.uid),{bio:bio.value.trim(),favoriteCharacter:favorite.value});
            msg.textContent = "Profile details saved.";
            await loadDirectory();
          } catch(e) { msg.textContent = e.message || "Could not save profile."; }
        });
      }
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
      if (!admin || String(me.uid || me.id) === String(uid)) return;
      const panel = document.createElement("section"); panel.className = "form-box profile-admin";
      panel.innerHTML = '<h2>Manage account</h2><p class="profile-muted">Administrator controls for this member.</p><div class="profile-admin-grid"><div><label>Display name</label><input id="admDisplay" maxlength="30"></div><div><label>Profile picture</label><select id="admPfp"></select></div><div><label>Custom title</label><input id="admRole" maxlength="24"></div><div><label>Title color</label><input id="admColor" type="color"></div><div><label>Favorite character</label><select id="admFavorite"></select></div><div><label>Verified / moderator</label><select id="admVerified"><option value="false">Not verified</option><option value="true">Verified</option></select></div><div><label>Directory order</label><input id="admOrder" type="number" step="1"></div></div><label>Bio</label><textarea id="admBio" rows="4" maxlength="240"></textarea><p style="margin-top:12px"><button class="btn" id="admSave" type="button">Save account changes</button></p><p id="admStatus" class="profile-muted"></p>';
      root.appendChild(panel);
      const byId = id => panel.querySelector("#"+id);
      byId("admDisplay").value = u.displayName || "";
      byId("admPfp").innerHTML = chars().map(c=>'<option value="'+esc(c.slug)+'">'+esc(c.name)+'</option>').join(""); byId("admPfp").value = u.pfp || "2369";
      byId("admRole").value = u.customRole || ""; byId("admColor").value = validColor(u.customRoleColor) ? u.customRoleColor : "#7c5cff";
      byId("admFavorite").innerHTML = '<option value="">None</option>'+chars().map(c=>'<option value="'+esc(c.slug)+'">'+esc(c.name)+'</option>').join(""); byId("admFavorite").value = u.favoriteCharacter || "";
      byId("admVerified").value = String(!!u.verified); byId("admOrder").value = Number.isFinite(Number(u.directoryOrder)) ? u.directoryOrder : 0; byId("admBio").value = u.bio || "";
      byId("admSave").addEventListener("click",async()=>{
        const button=byId("admSave"), status=byId("admStatus"); button.disabled=true; status.textContent="Saving…";
        try {
          await updateAdmin(uid,{displayName:byId("admDisplay").value.trim(),pfp:byId("admPfp").value,customRole:byId("admRole").value.trim(),customRoleColor:byId("admColor").value,favoriteCharacter:byId("admFavorite").value,verified:byId("admVerified").value==="true",directoryOrder:Number(byId("admOrder").value),bio:byId("admBio").value.trim()});
          status.textContent="Account updated."; location.reload();
        } catch(e) { status.textContent=e.message || "Could not save changes."; button.disabled=false; }
      });
    } catch(e) { root.textContent = e.message || "Could not load this profile."; }
  }

  document.addEventListener("DOMContentLoaded", setupViewer);
  window.BFFFMAPProfiles = { setupAccount, setupViewer, loadDirectory };
})();