// Matching calendar events to clients. Plain functions, no database, so they're easy to check.
export const norm = (s) => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

// Words people drop when they write a client into a calendar: "Zuru shoot" means Zuru Ramen,
// "Toni's shoot" means Toni's Sushi, "Circle House shoot" means Circle House Coffee.
const TRAILING = new Set(["sushi", "ramen", "coffee", "cafe", "bar", "restaurant", "kitchen", "grill", "company", "co", "bakery", "pizzeria", "and", "arthouse"]);
function names(name) {
  const full = norm(name).replace(/^the /, "");
  const words = full.split(" ");
  while (words.length > 1 && TRAILING.has(words.at(-1))) words.pop();
  const core = words.join(" ");
  // The short form only counts when it's still distinctive (4+ letters, not a generic word on its own).
  return core !== full && core.replace(/ /g, "").length >= 4 && !TRAILING.has(core) ? [full, core] : [full];
}

// "Brewing Buddha shoot" -> the Brewing Buddha client (the longest name found in the title wins), and the
// location if the client has just one, or if the event's location matches one of its addresses or labels.
export function matchClient(title, where, clients) {
  const t = " " + norm(title) + " ", tight = norm(title).replace(/ /g, "");
  let best = null;
  for (const c of clients) {
    for (const n of names(c.name)) {
      if (n.length < 2) continue;
      if (t.includes(" " + n + " ") || (n.length >= 5 && tight.includes(n.replace(/ /g, "")))) {
        if (!best || n.length > best.n.length) best = { c, n };
        break;
      }
    }
  }
  if (!best) return { clientId: null, locationId: null };
  const locs = best.c.locations || [];
  let locationId = locs.length === 1 ? locs[0].id : null;
  const w = norm(where);
  if (w && locs.length > 1) {
    const hit = locs.find((l) => {
      const head = norm(l.address).split(" ").slice(0, 3).join(" ");
      return (head && w.includes(head)) || (l.label && w.includes(norm(l.label)));
    });
    if (hit) locationId = hit.id;
  }
  return { clientId: best.c.id, locationId };
}
