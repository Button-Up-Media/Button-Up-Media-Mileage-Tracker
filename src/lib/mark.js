// The Mileage mark: a car in side profile in front of two crossed cleavers, the Button Up Media knives.
// One drawing for the app icons (scripts/make-icons.mjs) and the in-app logo (components/Mark.js).
// ink = the drawing, gap = the thin cut lines that separate the car from the knives (the background colour).

// One cleaver, standing up, crossing point at 0,0. The wide blade has a hang hole; the handle ends in a round butt.
const CLEAVER =
  "M14 -60 L14 -262 L-58 -304 Q-50 -200 -52 -104 Q-53 -70 -24 -62 L-12 -60 L-12 -40 " +
  "L-14 66 Q-14 84 0 84 Q14 84 14 66 L12 -40 Z";

// zoom > 1 crops in on the drawing (small icons), zoom < 1 leaves more room around it (maskable icons).
export function markSvg({ ink = "#0c0c0d", gap = "#ffe14d", size = 512, bg = null, zoom = 1 } = {}) {
  const half = 256 / zoom;
  const [x0, y0, w] = [256 - half, 270 - half, 2 * half];
  const box = `${x0} ${y0} ${w} ${w}`;
  const knife = (flip) =>
    `<g transform="translate(256 356)${flip ? " scale(-1 1)" : ""} rotate(-28)">` +
    `<path d="${CLEAVER}" fill="${ink}" stroke="${gap}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/>` +
    `<circle cx="-24" cy="-236" r="10" fill="${gap}"/>` +
    `<circle cx="0" cy="22" r="4.5" fill="${gap}"/><circle cx="0" cy="52" r="4.5" fill="${gap}"/></g>`;
  const body =
    "M104 322 L102 292 Q102 270 122 266 L164 260 C184 232 204 214 236 210 L292 210 " +
    "C318 212 336 230 360 254 L398 262 Q412 266 412 284 L410 322 Z";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${size}" height="${size}" overflow="hidden">` +
    (bg ? `<rect x="${x0}" y="${y0}" width="${w}" height="${w}" fill="${bg}"/>` : "") +
    knife(false) +
    knife(true) +
    // the car, with a cut line all around it so it sits in front of the knives
    `<path d="${body}" fill="${ink}" stroke="${gap}" stroke-width="16" stroke-linejoin="round" paint-order="stroke"/>` +
    // windows and the door line
    `<path d="M180 258 C196 236 212 226 238 224 L252 224 L252 258 Z" fill="${gap}"/>` +
    `<path d="M266 224 L290 224 C308 226 322 238 338 258 L266 258 Z" fill="${gap}"/>` +
    `<path d="M398 280 L410 280" stroke="${gap}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M106 284 L114 284" stroke="${gap}" stroke-width="7" stroke-linecap="round"/>` +
    // wheels
    [168, 348]
      .map(
        (x) =>
          `<circle cx="${x}" cy="322" r="36" fill="${gap}"/><circle cx="${x}" cy="322" r="28" fill="${ink}"/>` +
          `<circle cx="${x}" cy="322" r="10" fill="${gap}"/>`,
      )
      .join("") +
    `</svg>`
  );
}
