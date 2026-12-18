
window.initVotePage = async function initVotePage() {
  if (window.__voteInitDone) {
    // still refresh status + charts
  }
  const status = document.getElementById("statusBox");
  if (!status) return;

  let user = null;
  try { user = await BFFFMAP.currentUser(); } catch (_) {}

  if (!user) {
    status.innerHTML = 'Not logged in. <a href="#account">Create an account or log in</a> to vote.';
  } else {
    let extra = "";
    if (BFFFMAP.isAdminUser(user)) extra = " · Admin";
    else if (user.verified) extra = " · Moderator";
    status.innerHTML = "Logged in as <strong>" + (user.displayName || "?") + "</strong> (@" + (user.username || "?") + ")" + extra;
  }

  async function setupGrid(gridId, type, btnId, msgId) {
    const cards = document.querySelectorAll("#" + gridId + " .icon-card");
    const btn = document.getElementById(btnId);
    const msg = document.getElementById(msgId);
    if (!btn || !cards.length) return;
    let selected = null;

    // avoid double-binding
    if (!btn.dataset.bound) {
      btn.dataset.bound = "1";
      cards.forEach(card => {
        card.addEventListener("click", async () => {
          let u = null;
          try { u = await BFFFMAP.currentUser(); } catch (_) {}
          if (!u) {
            if (msg) msg.textContent = "Log in to vote.";
            return;
          }
          cards.forEach(c => c.classList.remove("selected"));
          card.classList.add("selected");
          selected = card.dataset.slug;
          btn.disabled = false;
          btn.textContent = "Vote for " + card.dataset.name;
          card.dataset._selected = "1";
        });
      });
      btn.addEventListener("click", async () => {
        const sel = [...cards].find(c => c.classList.contains("selected"));
        if (!sel) return;
        selected = sel.dataset.slug;
        btn.disabled = true;
        try {
          const r = await BFFFMAP.castVote(type, selected);
          if (!r.ok) {
            if (msg) msg.textContent = r.error || "Vote failed";
            btn.disabled = false;
            return;
          }
          if (msg) msg.textContent = "Vote recorded: " + sel.dataset.name;
          btn.textContent = "Update vote: " + sel.dataset.name;
          btn.disabled = false;
          await renderCharts();
        } catch (e) {
          if (msg) msg.textContent = e.message || "Vote failed";
          btn.disabled = false;
        }
      });
    }

    try {
      const existing = await BFFFMAP.myVote(type);
      if (existing) {
        cards.forEach(c => {
          if (c.dataset.slug === existing) {
            c.classList.add("selected");
            selected = existing;
            btn.disabled = false;
            btn.textContent = "Update vote: " + c.dataset.name;
            if (msg) msg.textContent = "Current vote: " + c.dataset.name;
          }
        });
      }
    } catch (_) {}
  }

  async function renderCharts() {
    let u = null;
    try { u = await BFFFMAP.currentUser(); } catch (_) {}
    const section = document.getElementById("resultsSection");
    if (!section) return;
    if (!u || !(u.verified || BFFFMAP.isAdminUser(u))) {
      section.style.display = "none";
      return;
    }
    section.style.display = "";

    async function fill(type, chartId, allowedSlugs) {
      let counts = {};
      try { counts = await BFFFMAP.tally(type); } catch (_) { counts = {}; }
      const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
      const entries = (allowedSlugs || Object.keys(counts))
        .map(slug => {
          const char = BFFFMAP.CHARACTERS.find(c => c.slug === slug);
          return { slug, name: char ? char.name : slug, n: counts[slug] || 0 };
        })
        .sort((a, b) => b.n - a.n);
      const el = document.getElementById(chartId);
      if (!el) return;
      if (entries.every(e => e.n === 0)) {
        el.innerHTML = '<p style="color:var(--muted);">No votes yet.</p>';
        return;
      }
      el.innerHTML = entries.map(e => {
        const pct = Math.round((e.n / total) * 100);
        return '<div class="bar-row">' +
          '<img src="assets/characters/' + e.slug + '.png" alt="">' +
          '<div class="bar-label">' + e.name + '</div>' +
          '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="bar-count">' + e.n + '</div></div>';
      }).join("");
    }
    await fill("elim", "elimChart", BFFFMAP.ELIMINATE_SLUGS);
    await fill("fav", "favChart", BFFFMAP.CHARACTERS.map(c => c.slug));
  }

  await setupGrid("elimGrid", "elim", "submitElim", "elimMsg");
  await setupGrid("favGrid", "fav", "submitFav", "favMsg");
  await renderCharts();
  window.__voteInitDone = true;
};
