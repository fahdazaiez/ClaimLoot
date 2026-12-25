// Claimed history: offers disappear when they expire, so keep our own copy of their details
const historyBox = document.getElementById("historyBox");
const historyList = document.getElementById("historyList");
const valueOf = worth => parseFloat(String(worth).replace(/[^0-9.]/g, "")) || 0;

async function syncHistory() {
  const { claimed = [], offers = [], claimedLog = {} } = await chrome.storage.local.get(["claimed", "offers", "claimedLog"]);
  const log = {};
  for (const id of claimed) {
    const o = offers.find(item => item.id === id);
    log[id] = claimedLog[id]
      || (o ? { title: o.title, worth: o.worth, url: o.open_giveaway_url, date: Date.now() }
            : { title: "Older offer (details unavailable)" });
  }
  await chrome.storage.local.set({ claimedLog: log });

  const items = Object.values(log).sort((a, b) => (b.date || 0) - (a.date || 0));
  const saved = items.reduce((sum, item) => sum + valueOf(item.worth), 0);
  document.getElementById("totalClaimed").textContent = `Total claimed: ${items.length}`;
  document.getElementById("totalSaved").textContent = `$${saved.toFixed(2)} saved`;

  historyList.replaceChildren(...items.map(item => {
    const row = document.createElement("li");
    const name = document.createElement(item.url ? "a" : "span");
    name.textContent = item.title;
    if (item.url) Object.assign(name, { href: item.url, target: "_blank", rel: "noopener" });
    const details = document.createElement("small");
    details.textContent = [item.date && new Date(item.date).toLocaleDateString("en-GB"), valueOf(item.worth) ? item.worth : "Value unknown"]
      .filter(Boolean).join(", ");
    row.append(name, details);
    return row;
  }));
  if (!items.length) historyList.textContent = "Nothing claimed yet.";
}

document.getElementById("showHistory").addEventListener("click", () => historyBox.showModal());
document.getElementById("historyClose").addEventListener("click", () => historyBox.close());
chrome.storage.onChanged.addListener(changes => { if (changes.claimed || changes.offers) syncHistory(); });
syncHistory();
