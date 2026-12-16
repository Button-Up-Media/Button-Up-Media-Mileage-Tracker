// Checks the client form an admin sends: a name, a colour, and at least one location picked from the address search.
import { UserError } from "./trips.js";
import { checkPlace } from "./geo.js";
import { safeColor } from "./format.js";

const text = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

export function cleanClient(body) {
  const name = text(body.name, 80);
  if (!name) throw new UserError("Give the client a name.");
  const locations = (Array.isArray(body.locations) ? body.locations : []).slice(0, 40).map((l) => {
    if (l.id && !l.place) return { id: String(l.id), label: text(l.label, 60) };
    if (!checkPlace(l.place || {})) throw new UserError("Pick each address from the search list.");
    return { id: l.id ? String(l.id) : null, label: text(l.label, 60), place: l.place };
  });
  if (!locations.length) throw new UserError("Add at least one location for this client.");
  return { name, color: safeColor(body.color), notes: text(body.notes, 500), locations };
}
