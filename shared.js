const STORES = ["Steam", "Epic Games Store", "GOG", "Alienware"];
const EPIC = "Epic Games Store";

const textOf = o => `${o.title} ${o.description} ${o.instructions}`;
const isEpicMobile = o => /android|\bios\b/i.test(`${o.platforms} ${o.title}`) && /epic/i.test(`${o.platforms} ${o.title}`);

function storesOf(o) {
  if (/alienware/i.test(textOf(o))) return ["Alienware"];
  return STORES.filter(s => s !== "Alienware"
    && ((o.platforms || "").includes(s) || (s === EPIC && isEpicMobile(o))));
}

// does this offer match what the person ticked in Settings?
function allowed(o, prefs) {
  if (!prefs?.stores) return true;
  if (isEpicMobile(o) && !prefs.mobile) return false;
  return storesOf(o).some(s => prefs.stores.includes(s));
}
