/** Load/save character bios for admin */
(async function () {
  const path = location.pathname;
  const m = path.match(/\/characters\/([^/]+)\.html/);
  if (!m) return;
  const slug = m[1];

  const personalityEl = document.querySelector(".section h2") &&
    [...document.querySelectorAll(".section")].find(s => s.querySelector("h2")?.textContent.trim() === "Personality");
  const relationshipsEl = [...document.querySelectorAll(".section")].find(s => s.querySelector("h2")?.textContent.trim() === "Relationships");
  if (!personalityEl || !relationshipsEl) return;

  const pText = personalityEl.querySelector("p");
  const rList = relationshipsEl.querySelector("ul");

  // defaults from page
  const defaults = {
    personality: pText ? pText.innerHTML.trim() : "",
    relationships: rList ? rList.innerHTML.trim() : ""
  };

  try {
    const data = await BFFFMAP.getCharContent(slug);
    if (data) {
      if (data.personality && pText) pText.innerHTML = data.personality;
      if (data.relationships && rList) rList.innerHTML = data.relationships;
    }
  } catch (_) {}

  const user = await BFFFMAP.currentUser();
  if (!user || !BFFFMAP.isAdminUser(user)) return;

  // Admin editor
  const box = document.createElement("div");
  box.className = "section";
  box.style.borderColor = "var(--accent)";
  box.innerHTML = `
    <h2>Edit character (admin)</h2>
    <label style="display:block;color:var(--muted);font-size:0.85rem;margin:8px 0 4px;">Personality (HTML allowed: &lt;p&gt;, &lt;strong&gt;)</label>
    <textarea id="editPersonality" style="width:100%;min-height:120px;padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--text);font:inherit;"></textarea>
    <label style="display:block;color:var(--muted);font-size:0.85rem;margin:12px 0 4px;">Relationships (HTML list items)</label>
    <textarea id="editRelationships" style="width:100%;min-height:120px;padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg);color:var(--text);font:inherit;"></textarea>
    <p style="margin-top:12px;"><button class="btn" id="saveCharBtn">Save character</button>
    <button class="btn btn-outline" id="resetCharBtn" style="margin-left:8px;">Reset to page default</button></p>
    <p id="charEditMsg" style="margin-top:8px;color:var(--muted);"></p>
  `;
  relationshipsEl.parentNode.insertBefore(box, relationshipsEl.nextSibling);

  document.getElementById("editPersonality").value = pText ? pText.innerHTML.trim() : defaults.personality;
  document.getElementById("editRelationships").value = rList ? rList.innerHTML.trim() : defaults.relationships;

  document.getElementById("saveCharBtn").onclick = async () => {
    const personality = document.getElementById("editPersonality").value.trim();
    const relationships = document.getElementById("editRelationships").value.trim();
    const r = await BFFFMAP.setCharContent(slug, { personality, relationships });
    const msg = document.getElementById("charEditMsg");
    if (!r.ok) { msg.style.color = "#f87171"; msg.textContent = r.error || "Failed"; return; }
    if (pText) pText.innerHTML = personality;
    if (rList) rList.innerHTML = relationships;
    msg.style.color = "var(--success)";
    msg.textContent = "Saved.";
  };
  document.getElementById("resetCharBtn").onclick = async () => {
    document.getElementById("editPersonality").value = defaults.personality;
    document.getElementById("editRelationships").value = defaults.relationships;
    const r = await BFFFMAP.setCharContent(slug, { personality: defaults.personality, relationships: defaults.relationships });
    if (pText) pText.innerHTML = defaults.personality;
    if (rList) rList.innerHTML = defaults.relationships;
    document.getElementById("charEditMsg").textContent = r.ok ? "Reset." : (r.error || "Failed");
  };
})();
