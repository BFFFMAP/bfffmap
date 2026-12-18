
(() => {
  const TEAMS = {
    "games-and-watches": {
      name: "The Games and Watches",
      leader: "Soccer Ball",
      members: ["soccer-ball","glasses","burger","pointy","ice-cream","mr-game-and-watch","bacon"]
    },
    "beep-2": {
      name: "B.E.E.P. 2.0",
      leader: "Roboty 2.0",
      members: ["roboty-2","evil-balloony","cupcake","skull","sparkle","davidora","firey-sr"]
    },
    "triple-a": {
      name: "Triple-A",
      leader: "Macaroni and Cheese Cup",
      members: ["macaroni-and-cheese-cup","mask","seventeen-ball","amethyst","animated","axe","calm-and-peaceful-leafy"]
    },
    "lords-of-variety": {
      name: "The Lords of Variety",
      leader: "Verity",
      members: ["verity","tic","tac","toe","stupid","im-with-stupid","rupee"]
    }
  };

  const MEMBER_TEAM = {};
  Object.entries(TEAMS).forEach(([id, t]) => t.members.forEach(s => MEMBER_TEAM[s] = t.name));

  function route() {
    let hash = (location.hash || "#home").replace(/^#/, "");
    if (!hash) hash = "home";
    const [base, param] = hash.split("/");

    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    document.querySelectorAll("#mainNav a[data-route]").forEach(a => {
      a.classList.toggle("active", a.getAttribute("data-route") === base);
    });

    if (base === "character" && param) {
      showCharacter(param);
      return;
    }
    if (base === "team" && param) {
      showTeam(param);
      return;
    }
    if (base === "profile") {
      const page = document.getElementById("page-profile");
      page.classList.add("active");
      if (window.BFFFMAPProfiles?.setupViewer) window.BFFFMAPProfiles.setupViewer();
      return;
    }

    const page = document.getElementById("page-" + base) || document.getElementById("page-home");
    page.classList.add("active");

    if (base === "account" && typeof window.initAccountPage === "function") {
      window.initAccountPage();
    }
    if (base === "vote" && typeof window.initVotePage === "function") {
      window.initVotePage();
    }
    if (base === "home") {
      loadHomeSite();
    }
  }

  async function loadHomeSite() {
    try {
      if (window.BFFFMAP?.getSiteSettings) {
        const site = await BFFFMAP.getSiteSettings();
        if (site?.hero) {
          const el = document.getElementById("heroText");
          if (el) el.textContent = site.hero;
        }
        if (site?.status) {
          const el = document.getElementById("statusText");
          if (el) el.textContent = site.status;
        }
      }
    } catch (_) {}
  }

  async function showCharacter(slug) {
    const page = document.getElementById("page-character");
    page.classList.add("active");
    const chars = window.BFFFMAP?.CHARACTERS || [];
    const c = chars.find(x => x.slug === slug) || { name: slug, slug };
    document.getElementById("charName").textContent = c.name;
    document.getElementById("charIcon").src = "assets/characters/" + slug + ".png";
    document.getElementById("charIcon").alt = c.name;
    document.getElementById("charTeam").textContent = MEMBER_TEAM[slug] || (c.role || "");
    document.getElementById("charBio").textContent = "Loading…";
    document.getElementById("charRel").textContent = "—";
    try {
      if (window.BFFFMAP?.getCharacterContent) {
        const data = await BFFFMAP.getCharacterContent(slug);
        if (data?.bio) document.getElementById("charBio").textContent = data.bio;
        if (data?.relationships) document.getElementById("charRel").textContent = data.relationships;
      } else {
        document.getElementById("charBio").textContent = c.blurb || "No bio yet.";
      }
    } catch {
      document.getElementById("charBio").textContent = c.blurb || "No bio yet.";
    }
  }

  function showTeam(id) {
    const page = document.getElementById("page-team");
    page.classList.add("active");
    const t = TEAMS[id];
    if (!t) {
      document.getElementById("teamName").textContent = "Team not found";
      document.getElementById("teamGrid").innerHTML = "";
      return;
    }
    document.getElementById("teamName").textContent = t.name;
    document.getElementById("teamLeader").textContent = "Leader: " + t.leader;
    const chars = window.BFFFMAP?.CHARACTERS || [];
    document.getElementById("teamGrid").innerHTML = t.members.map(slug => {
      const c = chars.find(x => x.slug === slug);
      const name = c ? c.name : slug;
      return '<a class="icon-card" href="#character/' + slug + '" title="' + name + '"><img src="assets/characters/' + slug + '.png" alt="' + name + '"></a>';
    }).join("");
  }

  window.addEventListener("hashchange", route);
  document.addEventListener("DOMContentLoaded", async () => {
    try { await window.BFFFMAP?.renderNav?.(""); } catch (e) { console.warn("nav", e); }
    try { route(); } catch (e) { console.error("route", e); }
  });
  // also run once in case DOMContentLoaded already fired
  try { route(); } catch (_) {}
})();
