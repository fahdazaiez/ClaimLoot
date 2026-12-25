// Paste your repository link between the quotes after uploading to GitHub
const GITHUB_URL = "https://github.com/fahdazaiez/ClaimLoot";
const DONATE_URL = "";
const EPIC_API = "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US";
let prefs = null;
const API = "https://www.gamerpower.com/api/giveaways";
const TYPES = ["Game", "DLC"];
const list = document.getElementById("list");
const status = document.getElementById("status");
const refresh = document.getElementById("refresh");

const storeSelect = document.getElementById("store");
const typeSelect = document.getElementById("type");
const hideBox = document.getElementById("hide");
let allOffers = [];
let claimed = new Set();
let loadError = "";

function parseEnd(value) {
  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? null : date;
}

function isWanted(o) {
  const end = parseEnd(o.end_date);
  return TYPES.includes(o.type) && allowed(o, prefs) && (!end || end > new Date());
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function timeLeft(end) {
  if (!end) return "End date unknown";
  const t = Math.max(0, Math.floor((end - Date.now()) / 1000));
  const parts = [t / 86400, (t / 3600) % 24, (t / 60) % 60, t % 60];
  return parts.map(n => String(Math.floor(n)).padStart(2, "0")).join(":");
}

const countdown = o => timeLeft(parseEnd(o.end_date)) + (parseEnd(o.end_date) && !o.exact ? " (approx.)" : "");

// Epic publishes exact end times, so use them in place of the aggregator's
async function addEpicTimes(offers) {
  try {
    const response = await fetch(EPIC_API, { signal: AbortSignal.timeout(8000) });
    const games = (await response.json()).data.Catalog.searchStore.elements;
    const clean = text => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const game of games) {
      const deal = game.promotions?.promotionalOffers?.[0]?.promotionalOffers
        ?.find(p => p.discountSetting?.discountPercentage === 0);
      if (!deal?.endDate) continue;
      for (const o of offers) {
        if (storesOf(o).includes(EPIC) && !isEpicMobile(o) && clean(o.title.split("(")[0]) === clean(game.title)) {
          o.end_date = deal.endDate;
          o.exact = true;
        }
      }
    }
  } catch (error) {
    console.error(error);
  }
}

function matches(o) {
  return (!storeSelect.value || storesOf(o).includes(storeSelect.value))
    && (!typeSelect.value || o.type === typeSelect.value)
    && !(hideBox.checked && claimed.has(o.id));
}

async function toggleClaimed(id) {
  claimed.has(id) ? claimed.delete(id) : claimed.add(id);
  render();
  await chrome.storage.local.set({ claimed: [...claimed] });
}

function render() {
  const wanted = allOffers.filter(isWanted);
  const shown = wanted.filter(matches);
  status.textContent = loadError
    || (shown.length ? "" : wanted.length ? "No offers match these filters." : "No free offers right now. Check back later.");
  list.replaceChildren(...shown.map(o => {
    const done = claimed.has(o.id);

    const img = el("img", "cover");
    img.loading = "lazy";
    img.alt = "";
    img.src = o.thumbnail;

    const info = el("div");
    info.append(
      el("h3", "", o.title),
      el("p", "meta", `${storesOf(o).filter(s => !prefs?.stores || prefs.stores.includes(s)).join(", ")}: ${o.type}`),
      Object.assign(el("p", "end", countdown(o)), { offer: o }),
      el("p", "desc", o.description)
    );

    const mark = el("button", "mark", done ? "Claimed \u2713" : "Mark as claimed");
    mark.type = "button";
    mark.setAttribute("aria-pressed", done);
    mark.addEventListener("click", () => toggleClaimed(o.id));

    const claim = el("a", "claim", "Claim");
    claim.href = o.open_giveaway_url;
    claim.target = "_blank";
    claim.rel = "noopener";

    const row = el("div", "row");
    // save first: opening the tab closes the popup
    claim.addEventListener("click", async event => {
      event.preventDefault();
      claimed.add(o.id);
      await chrome.storage.local.set({ claimed: [...claimed] });
      render();
      chrome.tabs.create({ url: o.open_giveaway_url });
    });

    row.append(mark, claim);

    const item = el("li", done ? "done" : "");
    item.append(img, info, row);
    return item;
  }));
}

async function load() {
  refresh.disabled = true;
  refresh.classList.add("spin");
  bar.classList.add("on");
  const started = Date.now();
  loadError = "";
  list.classList.remove("still");
  try {
    const saved = await chrome.storage.local.get(["offers", "claimed"]);
    allOffers = saved.offers || [];
    claimed = new Set(saved.claimed || []);
    if (allOffers.length) render();

    const response = await fetch(API, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    allOffers = Array.isArray(data) ? data : [];
    await addEpicTimes(allOffers);
    const { seen } = await chrome.storage.local.get("seen");
    const update = { offers: allOffers };
    if (seen) update.seen = [...new Set([...seen, ...allOffers.filter(isWanted).map(o => o.id)])].slice(-500);
    await chrome.storage.local.set(update);
  } catch (error) {
    console.error(error);
    loadError = allOffers.length
      ? "Could not update. Showing saved offers."
      : "Could not load offers. Check your connection, then press Refresh.";
  } finally {
    await new Promise(done => setTimeout(done, Math.max(0, 700 - (Date.now() - started))));
    render();
    refresh.classList.remove("spin");
    bar.classList.remove("on");
    refresh.disabled = false;
  }
}

for (const control of [storeSelect, typeSelect, hideBox]) control.addEventListener("change", render);
refresh.addEventListener("click", load);
const $ = id => document.getElementById(id);
const bar = $("bar");

// home filters reuse the options written once in the settings screen
typeSelect.innerHTML = $("defType").innerHTML;

function showSettings(on) {
  $("settings").hidden = !on;
  $("home").hidden = on;
  $("gear").classList.toggle("active", on);
}

function applyDefaults(d) {
  prefs = d;
  for (const box of document.querySelectorAll('[name="store"]')) box.checked = d.stores.includes(box.value);
  $("mobile").checked = d.mobile;
  storeSelect.replaceChildren(new Option("All selected", ""), ...d.stores.map(name => new Option(name)));
  typeSelect.value = $("defType").value = d.type;
  hideBox.checked = $("defHide").checked = d.hide;
}

$("gear").addEventListener("click", () => showSettings($("settings").hidden));
$("save").addEventListener("click", async () => {
  const stores = [...document.querySelectorAll('[name="store"]:checked')].map(box => box.value);
  if (!stores.length) return alertNoStore();
  const defaults = { stores, mobile: $("mobile").checked, type: $("defType").value, hide: $("defHide").checked };
  await chrome.storage.local.set({ defaults });
  applyDefaults(defaults);
  showSettings(false);
  render();
});
function alertNoStore() {
  $("save").textContent = "Tick at least one store";
  setTimeout(() => ($("save").textContent = "Save and show games"), 2000);
}
if (DONATE_URL) $("donate").href = DONATE_URL;
else $("donate").title = "Link coming soon";
if (GITHUB_URL) $("github").href = GITHUB_URL;
else $("github").title = "Link coming soon";

setInterval(() => {
  for (const node of list.querySelectorAll(".end")) node.textContent = countdown(node.offer);
  if (allOffers.some(o => { const end = parseEnd(o.end_date); return end && end <= Date.now() && list.textContent.includes(o.title); })) render();
}, 1000);
chrome.storage.local.set({ hasNew: false });
chrome.action.setIcon({ path: "icon128.png" });
chrome.storage.local.get("defaults").then(({ defaults }) => {
  if (defaults?.stores) applyDefaults(defaults);
  showSettings(!defaults?.stores);
  load();
});
