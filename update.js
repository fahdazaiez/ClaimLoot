// Shows "New update" when GitHub has a release newer than the installed version
const LATEST_URL = "https://api.github.com/repos/fahdazaiez/ClaimLoot/releases/latest";

function isNewer(latest, current) {
  const parts = v => String(v).replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
  const a = parts(latest), b = parts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}

async function checkUpdate() {
  try {
    let { release } = await chrome.storage.local.get("release");
    // ask GitHub at most once an hour (it limits anonymous requests)
    if (!release || Date.now() - release.checkedAt > 3600000) {
      const response = await fetch(LATEST_URL, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return; // no release yet, or limit reached
      release = { tag: (await response.json()).tag_name, checkedAt: Date.now() };
      await chrome.storage.local.set({ release });
    }
    document.getElementById("update").hidden = !isNewer(release.tag, chrome.runtime.getManifest().version);
  } catch (error) {
    console.error(error);
  }
}

checkUpdate();
document.getElementById("refresh").addEventListener("click", checkUpdate);
