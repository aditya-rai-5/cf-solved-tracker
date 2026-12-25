const $ = (id) => document.getElementById(id);

function showLines(lines) {
  $("status").replaceChildren(
    ...lines.map(({ text, error }) => {
      const li = document.createElement("li");
      li.textContent = text;
      if (error) li.className = "error";
      return li;
    })
  );
}

async function showStatus() {
  const { accounts } = await CFSync.load();
  showLines(
    accounts.map(({ handle, data }) => {
      if (!data) return { text: `${handle}: not synced yet` };
      if (data.error) return { text: `${handle}: ${data.error}`, error: true };
      return { text: `${handle}: ${Object.keys(data.solved).length} solved` };
    })
  );
}

$("save").addEventListener("click", async () => {
  const seen = new Set();
  const handles = $("handles").value
    .split(/[\s,]+/)
    .filter((h) => h && !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()));

  const bad = handles.find((h) => !/^[\w.-]+$/.test(h));
  if (bad) return showLines([{ text: `"${bad}" is not a valid handle`, error: true }]);

  $("save").disabled = true;
  showLines([{ text: "Syncing…" }]);
  try {
    const { handles: old = [] } = await chrome.storage.local.get("handles");
    const removed = old.filter((h) => !seen.has(h.toLowerCase())).map(CFSync.dataKey);
    await chrome.storage.local.set({ handles });
    if (removed.length) await chrome.storage.local.remove(removed);
    await CFSync.syncAll("https://codeforces.com", true);
    await showStatus();
  } catch (e) {
    showLines([{ text: e.message, error: true }]);
  } finally {
    $("save").disabled = false;
  }
});

$("hide").addEventListener("change", (e) =>
  chrome.storage.local.set({ hideSolved: e.target.checked })
);

(async () => {
  const { accounts, hideSolved } = await CFSync.load();
  $("handles").value = accounts.map((a) => a.handle).join("\n");
  $("hide").checked = hideSolved;
  await showStatus();
})();
