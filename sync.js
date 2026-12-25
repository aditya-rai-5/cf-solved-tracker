// Shared by the content script and the popup.
// Storage layout (chrome.storage.local):
//   handles:    ["id1", "id2"]
//   hideSolved: boolean
//   "h:<lowercase handle>": { solved: { "1234A": { n: name, s: submissionId } },
//                             maxId, checkedAt, error }
const CFSync = (() => {
  const RECENT_COUNT = 200;
  const MAX_AGE_MS = 2 * 60 * 1000;

  const dataKey = (handle) => "h:" + handle.toLowerCase();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function fetchSubmissions(origin, handle, count) {
    let url = `${origin}/api/user.status?handle=${encodeURIComponent(handle)}`;
    if (count) url += `&from=1&count=${count}`;

    for (let attempt = 0; ; attempt++) {
      const res = await fetch(url, { cache: "no-store" });
      let body;
      try {
        body = await res.json(); // API errors are JSON too, with a 4xx status
      } catch {
        throw new Error(`Codeforces API not responding (HTTP ${res.status})`);
      }
      if (body.status === "OK") return body.result;

      const comment = body.comment || "Codeforces API error";
      // The API allows about one call every two seconds.
      if (/limit exceeded/i.test(comment) && attempt < 2) {
        await sleep(2500);
        continue;
      }
      throw new Error(comment.replace(/^handles?: /, ""));
    }
  }

  function merge(solved, submissions) {
    for (const sub of submissions) {
      const p = sub.problem;
      if (sub.verdict !== "OK" || !p.contestId) continue;
      const key = p.contestId + p.index.toUpperCase();
      if (!solved[key]) solved[key] = { n: p.name, s: sub.id };
    }
  }

  async function syncHandle(origin, handle, force) {
    const key = dataKey(handle);
    const old = (await chrome.storage.local.get(key))[key];
    if (!force && old && Date.now() - old.checkedAt < MAX_AGE_MS) return;

    const next = {
      solved: old?.solved || {},
      maxId: old?.maxId || 0,
      checkedAt: Date.now(),
      error: null,
    };
    try {
      let subs;
      if (!force && next.maxId) {
        subs = await fetchSubmissions(origin, handle, RECENT_COUNT);
        const reachesOld =
          subs.length < RECENT_COUNT ||
          subs[subs.length - 1].id <= next.maxId;
        if (!reachesOld) subs = await fetchSubmissions(origin, handle);
      } else {
        subs = await fetchSubmissions(origin, handle);
        next.solved = {};
      }
      merge(next.solved, subs);
      for (const s of subs) next.maxId = Math.max(next.maxId, s.id);
    } catch (e) {
      next.error = e.message; // keep the old solved list
    }

    // The handle may have been removed in the popup while we were fetching.
    const { handles = [] } = await chrome.storage.local.get("handles");
    if (handles.some((h) => dataKey(h) === key)) {
      await chrome.storage.local.set({ [key]: next });
    }
  }

  // One tab syncs at a time, so many open tabs don't hit the API limit.
  function syncAll(origin, force = false) {
    return navigator.locks.request("cf-solved-tracker", async () => {
      const { handles = [] } = await chrome.storage.local.get("handles");
      for (const h of handles) await syncHandle(origin, h, force);
    });
  }

  async function load() {
    const { handles = [], hideSolved = false } =
      await chrome.storage.local.get(["handles", "hideSolved"]);
    const stored = await chrome.storage.local.get(handles.map(dataKey));
    const accounts = handles.map((h) => ({ handle: h, data: stored[dataKey(h)] }));
    return { accounts, hideSolved };
  }

  return { dataKey, syncAll, load };
})();
