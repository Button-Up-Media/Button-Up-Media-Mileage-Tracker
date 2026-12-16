#!/usr/bin/env node
// Draws the home screen icons from the Mileage mark (src/lib/mark.js): near-black car and cleavers on the app's yellow.
// Usage: npm run icons   (writes public/icons/*.png and public/brand/mark-*.png)
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { markSvg } from "../src/lib/mark.js";

const YELLOW = "#ffe14d";
const INK = "#0c0c0d";
const icons = new URL("../public/icons/", import.meta.url);
mkdirSync(icons, { recursive: true });

// zoom: how close the drawing sits to the edges. Maskable icons keep it inside the safe circle.
async function icon(size, name, zoom) {
  await sharp(Buffer.from(markSvg({ ink: INK, gap: YELLOW, bg: YELLOW, size, zoom })))
    .flatten({ background: YELLOW })
    .png()
    .toFile(new URL(name, icons).pathname);
  console.log("wrote", name);
}

await icon(180, "apple-touch-icon.png", 1.02);
await icon(192, "icon-192.png", 1.02);
await icon(512, "icon-512.png", 1.02);
await icon(512, "icon-maskable-512.png", 0.82);
await icon(32, "favicon-32.png", 1.2);

// Android shows a small one-colour badge in the status bar: white drawing on transparent.
await sharp(Buffer.from(markSvg({ ink: "#ffffff", gap: "rgba(0,0,0,0)", size: 96, zoom: 1.1 })))
  .png()
  .toFile(new URL("badge-96.png", icons).pathname);
console.log("wrote badge-96.png");
