(() => {
  const PROBLEM_URL =
    /^\/(?:problemset\/problem\/(\d+)|(?:group\/\w+\/)?(?:contest|gym)\/(\d+)\/problem)\/(\w+)\/?$/;

  function parseProblem(pathname) {
    const m = PROBLEM_URL.exec(pathname);
    return m && { contestId: Number(m[1] || m[2]), index: m[3].toUpperCase() };
  }

  const cleanName = (s) =>
    s.replace(/\s+/g, " ").trim().replace(/^\d*[A-Z]\d?\s*[.\-–]\s+/, "").toLowerCase();

  // Handle currently logged in on the site, if any.
  function currentHandle() {
    const a = document.querySelector('.lang-chooser a[href^="/profile/"]');
    return a ? a.textContent.trim().toLowerCase() : null;
  }

  function buildLookups(accounts) {
    return accounts
      .filter((a) => a.data)
      .map(({ handle, data }) => {
        const byName = new Map();
        for (const [key, v] of Object.entries(data.solved)) {
          const name = v.n.replace(/\s+/g, " ").trim().toLowerCase();
          if (!byName.has(name)) byName.set(name, []);
          byName.get(name).push({ key, contestId: parseInt(key, 10), sub: v.s });
        }
        return { handle, solved: data.solved, byName };
      });
  }

  // Returns [{ handle, key, contestId, sub }], one entry per handle that solved it.
  function findSolvers(lookups, { contestId, index }, name) {
    const hits = [];
    for (const l of lookups) {
      const exact = l.solved[contestId + index];
      if (exact) {
        hits.push({ handle: l.handle, key: contestId + index, contestId, sub: exact.s });
        continue;
      }
      // Div. 1 and Div. 2 rounds share problems under neighbouring contest ids.
      const twin = (l.byName.get(name) || []).find(
        (t) => Math.abs(t.contestId - contestId) === 1
      );
      if (twin) hits.push({ handle: l.handle, ...twin });
    }
    return hits;
  }

  function submissionUrl({ contestId, sub }) {
    const kind = contestId >= 100000 ? "gym" : "contest";
    return `/${kind}/${contestId}/submission/${sub}`;
  }

  function clear() {
    document.querySelectorAll(".cfst-badge, .cfst-banner").forEach((e) => e.remove());
    document.querySelectorAll(".cfst-row").forEach((e) => e.classList.remove("cfst-row"));
  }

  function showBanner(lookups, me) {
    const problem = parseProblem(location.pathname);
    const statement = document.querySelector(".problem-statement");
    if (!problem || !statement) return;

    const title = statement.querySelector(".title")?.textContent || "";
    const hits = findSolvers(lookups, problem, cleanName(title));
    if (!hits.length) return;

    const banner = document.createElement("div");
    banner.className = "cfst-banner";
    if (hits.some((h) => h.handle.toLowerCase() === me)) banner.classList.add("cfst-mine");
    banner.append("✔ Already solved from ");
    hits.forEach((h, i) => {
      if (i) banner.append(", ");
      const b = document.createElement("b");
      b.textContent = h.handle;
      const a = document.createElement("a");
      a.href = submissionUrl(h);
      a.textContent =
        h.key === problem.contestId + problem.index ? "submission" : `submission, as ${h.key}`;
      banner.append(b, " (", a, ")");
    });
    statement.before(banner);
  }

  function markLinks(lookups, me) {
    // Submission lists already show verdicts.
    if (/\/(status|submissions|my)(\/|$)/.test(location.pathname)) return;

    for (const link of document.querySelectorAll('a[href*="/problem/"]')) {
      if (link.origin !== location.origin) continue;
      const problem = parseProblem(link.pathname);
      const text = link.textContent.trim();
      // Skip bare index links ("1234A", "A"): the name link next to them gets the badge.
      if (!problem || !text || /^\d*[A-Z]\d?$/i.test(text)) continue;
      if (link.closest(".second-level-menu, .cfst-banner")) continue;

      const hits = findSolvers(lookups, problem, cleanName(text));
      if (!hits.length) continue;

      const badge = document.createElement("span");
      badge.className = "cfst-badge";
      if (hits.some((h) => h.handle.toLowerCase() === me)) badge.classList.add("cfst-mine");
      badge.textContent = "✔ " + hits.map((h) => h.handle).join(", ");
      badge.title = "Already solved from " + hits.map((h) => h.handle).join(", ");
      link.after(badge);
      link.closest("table.problems tr")?.classList.add("cfst-row");
    }
  }

  async function render() {
    const { accounts, hideSolved } = await CFSync.load();
    const lookups = buildLookups(accounts);
    const me = currentHandle();
    clear();
    showBanner(lookups, me);
    markLinks(lookups, me);
    const isProblemset = /^\/problemset(\/page\/\d+)?\/?$/.test(location.pathname);
    document.documentElement.classList.toggle("cfst-hide", hideSolved && isProblemset);
  }

  let timer;
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area !== "local") return;
    clearTimeout(timer);
    timer = setTimeout(render, 100);
  });

  const sync = () => CFSync.syncAll(location.origin).catch(console.error);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync();
  });

  render(); // cached data first, then refresh
  if (!document.hidden) sync();
})();
