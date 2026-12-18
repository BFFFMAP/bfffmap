
window.initAccountPage = async function initAccountPage() {
  const authPanels = document.getElementById("authPanels");
  const profilePanel = document.getElementById("profilePanel");
  if (!authPanels && !profilePanel) return;

  async function refresh() {
    const user = await BFFFMAP.currentUser();
    if (!user) {
      if (authPanels) authPanels.style.display = "";
      if (profilePanel) profilePanel.style.display = "none";
      return;
    }
    if (authPanels) authPanels.style.display = "none";
    if (profilePanel) profilePanel.style.display = "";
    const meta = document.getElementById("profMeta");
    let m = "@" + (user.username || "?");
    if (BFFFMAP.isAdminUser(user)) m += " · Admin";
    else if (user.verified) m += " · Moderator";
    if (user.customRole) m += " · " + user.customRole;
    if (meta) meta.textContent = m;
    const img = document.getElementById("profImg");
    if (img) img.src = "assets/characters/" + (user.pfp || "2369") + ".png";
    const disp = document.getElementById("profDisplay");
    if (disp) disp.value = user.displayName || "";
    const pu = document.getElementById("profUser");
    if (pu) {
      pu.value = user.username && user.username !== "?" ? user.username : "";
      pu.disabled = !!(user.username && user.username !== "?");
    }
    const siteBox = document.getElementById("siteEditBox");
    if (siteBox) siteBox.style.display = BFFFMAP.isAdminUser(user) ? "" : "none";
    if (window.BFFFMAPProfiles?.setupAccount) await BFFFMAPProfiles.setupAccount();
  }

  // bind once
  if (!window.__accountBound) {
    window.__accountBound = true;
    let selectedProfPfp = "2369";

    const pfpBox = document.getElementById("profPfp");
    if (pfpBox && !pfpBox.dataset.ready) {
      pfpBox.dataset.ready = "1";
      (BFFFMAP.CHARACTERS || []).forEach(c => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pfp-option";
        b.innerHTML = '<img src="assets/characters/' + c.slug + '.png" alt="' + c.name + '">';
        b.onclick = () => {
          selectedProfPfp = c.slug;
          pfpBox.querySelectorAll("button").forEach(x => x.classList.remove("selected"));
          b.classList.add("selected");
        };
        pfpBox.appendChild(b);
      });
    }

    const reg = document.getElementById("regBtn");
    if (reg) reg.onclick = async () => {
      const err = document.getElementById("regErr");
      const r = await BFFFMAP.register(
        document.getElementById("regEmail").value,
        document.getElementById("regUser").value,
        document.getElementById("regDisplay").value,
        document.getElementById("regPass").value,
        "2369"
      );
      err.textContent = r.ok ? "" : (r.error || "Unknown error");
      if (r.ok) await refresh();
    };

    const log = document.getElementById("logBtn");
    if (log) log.onclick = async () => {
      const r = await BFFFMAP.login(
        document.getElementById("logEmail").value,
        document.getElementById("logPass").value
      );
      document.getElementById("logErr").textContent = r.ok ? "" : (r.error || "Login failed");
      if (r.ok) await refresh();
    };
    const google = document.getElementById("googleBtn");
    if (google) google.onclick = async () => {
      const r = await BFFFMAP.googleLogin();
      document.getElementById("logErr").textContent = r.ok ? "" : (r.error || "Google sign-in failed");
      if (r.ok) await refresh();
    };

    const save = document.getElementById("saveProf");
    if (save) save.onclick = async () => {
      const bioEl = document.getElementById("profBio");
      const favEl = document.getElementById("profFavorite");
      const bio = bioEl ? bioEl.value.trim() : "";
      if (bio.length > 240) {
        document.getElementById("profErr").textContent = "Bio must be 240 characters or fewer.";
        return;
      }
      const patch = {
        displayName: document.getElementById("profDisplay").value,
        pfp: selectedProfPfp,
        bio,
        favoriteCharacter: favEl ? favEl.value : ""
      };
      const pu = document.getElementById("profUser");
      if (pu && !pu.disabled && pu.value.trim()) patch.username = pu.value.trim().toLowerCase();
      const r = await BFFFMAP.updateProfile(patch);
      document.getElementById("profErr").textContent = r.ok ? "" : (r.error || "");
      document.getElementById("profOk").textContent = r.ok ? "Saved." : "";
      if (r.ok) await refresh();
    };

    const logout = document.getElementById("logoutBtn");
    if (logout) logout.onclick = async () => {
      await BFFFMAP.logout();
      await refresh();
    };

    const saveSite = document.getElementById("saveSite");
    if (saveSite) saveSite.onclick = async () => {
      const r = await BFFFMAP.updateSiteSettings({
        status: document.getElementById("siteStatus").value,
        hero: document.getElementById("siteHero").value
      });
      document.getElementById("siteErr").textContent = r.ok ? "" : (r.error || "");
      document.getElementById("siteOk").textContent = r.ok ? "Saved." : "";
    };
  }

  await refresh();
};
