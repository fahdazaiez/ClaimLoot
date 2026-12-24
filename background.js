importScripts("shared.js");
const API = "https://www.gamerpower.com/api/giveaways";
const TYPES = ["Game", "DLC"];

function isWanted(o) {
  const end = new Date(String(o.end_date).replace(" ", "T"));
  const active = Number.isNaN(end.getTime()) || end > new Date();
  return active && TYPES.includes(o.type) && storesOf(o).length > 0;
}

function notify(id, title, message) {
  return chrome.notifications.create(id, { type: "basic", iconUrl: "icon128.png", title, message });
}

function setDot(on) {
  return chrome.action.setIcon({ path: on ? "icon-new.png" : "icon128.png" });
}

async function restoreDot() {
  const { hasNew } = await chrome.storage.local.get("hasNew");
  await setDot(Boolean(hasNew));
}

async function check() {
  try {
    const response = await fetch(API, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) return;

    const { seen } = await chrome.storage.local.get("seen");
    const { defaults } = await chrome.storage.local.get("defaults");
    const known = new Set(seen || []);
    const wanted = data.filter(isWanted);
    const fresh = wanted.filter(o => !known.has(o.id) && allowed(o, defaults));
    wanted.forEach(o => known.add(o.id));
    await chrome.storage.local.set({ offers: data, seen: [...known].slice(-500) });

    if (!seen) return; // first run: do not announce existing offers
    if (fresh.length) {
      await chrome.storage.local.set({ hasNew: true });
      await setDot(true);
    }
    if (fresh.length > 3) {
      await notify("many", "New free offers", `${fresh.length} new games and DLC to claim.`);
    } else {
      for (const o of fresh) await notify(String(o.id), "Free to claim", o.title);
    }
  } catch (error) {
    console.error(error);
  }
}

async function schedule() {
  if (!(await chrome.alarms.get("check"))) {
    await chrome.alarms.create("check", { periodInMinutes: 180 });
  }
}

chrome.runtime.onInstalled.addListener(() => { schedule(); check(); });
chrome.runtime.onStartup.addListener(() => { schedule(); restoreDot(); check(); });
chrome.alarms.onAlarm.addListener(check);

chrome.notifications.onClicked.addListener(async id => {
  const { offers = [] } = await chrome.storage.local.get("offers");
  const offer = offers.find(o => String(o.id) === id);
  const url = offer ? offer.open_giveaway_url : chrome.runtime.getURL("popup.html");
  await chrome.tabs.create({ url });
  chrome.notifications.clear(id);
});
