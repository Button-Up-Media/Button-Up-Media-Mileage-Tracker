// Matching calendar events to clients. Plain functions, no database, so they're easy to check.
export const norm = (s) => String(s || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

// Words people drop when they write a client into a calendar: "Zuru shoot" means Zuru Ramen,
// "Toni's shoot" means Toni's Sushi, "Circle House shoot" means Circle House Coffee.
const TRAILING = new Set(["sushi", "ramen", "coffee", "cafe", "bar", "restaurant", "kitchen", "grill", "company", "co", "bakery", "pizzeria", "and", "arthouse",
  "pet", "dental", "spa", "interiors", "design", "studio"]);
function names(name) {
  const full = norm(name).replace(/^the /, "");
  const words = full.split(" ");
  while (words.length > 1 && TRAILING.has(words.at(-1))) words.pop();
  const core = words.join(" ");
  // The short form only counts when it's still distinctive (4+ letters, not a generic word on its own).
  return core !== full && core.replace(/ /g, "").length >= 4 && !TRAILING.has(core) ? [full, core] : [full];
}

// A two-word name also goes by its first word ("Maite shoot" means Maite Granda) when that word is 5+ letters and
// no other client's name has it, so "Sushi shoot" never means Sushi Taxi while Toni's Sushi is a client too.
function firstWords(clients) {
  const all = clients.map((c) => norm(c.name).replace(/^the /, "").split(" "));
  return all.map((w, i) => (w.length === 2 && w[0].length >= 5 && !TRAILING.has(w[0]) && all.every((o, j) => j === i || !o.includes(w[0])) ? w[0] : null));
}

// "Brewing Buddha shoot" -> the Brewing Buddha client (the longest name found in the title wins), and the
// location if the client has just one, or if the event's location matches one of its addresses or labels.
export function matchClient(title, where, clients) {
  const t = " " + norm(title) + " ", tight = norm(title).replace(/ /g, "");
  let best = null;
  const first = firstWords(clients);
  for (const [i, c] of clients.entries()) {
    for (const n of [...names(c.name), first[i]].filter(Boolean)) {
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
