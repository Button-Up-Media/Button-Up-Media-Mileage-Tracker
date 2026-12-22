// Turns whatever picture an admin picks into one small square tile, in the browser, before it's sent:
// a see-through logo gets a white (or, if the logo itself is light, black) background; a wide or tall one is
// centred on its own background colour; an already-square one fills the tile.
const SIZE = 320;

function load(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That picture couldn't be opened. Try a PNG or JPG.")); };
    img.src = url;
  });
}

export async function squareLogo(file) {
  if (!file || !/^image\//.test(file.type || "")) throw new Error("Pick a picture file, like a PNG or JPG.");
  if (file.size > 12e6) throw new Error("That picture is too big. Try one under 12 MB.");
  const img = await load(file);
  const w = img.naturalWidth || 512, h = img.naturalHeight || 512;

  // A small copy to look at: is it see-through, is it light, what colour are its corners?
  const probe = document.createElement("canvas");
  probe.width = probe.height = 48;
  const pc = probe.getContext("2d", { willReadFrequently: true });
  pc.drawImage(img, 0, 0, 48, 48);
  const px = pc.getImageData(0, 0, 48, 48).data;
  let clear = 0, lum = 0, solid = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) clear++;
    if (px[i + 3] > 60) { lum += (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255; solid++; }
  }
  const seeThrough = clear > 48 * 48 * 0.04;
  const corner = `rgb(${px[0]},${px[1]},${px[2]})`;
  const squarish = Math.abs(w / h - 1) < 0.12;

  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.fillStyle = seeThrough ? (solid && lum / solid > 0.72 ? "#111111" : "#ffffff") : corner;
  g.fillRect(0, 0, SIZE, SIZE);
  const room = seeThrough ? 0.8 : squarish ? 1 : 0.86;
  const k = squarish && !seeThrough ? Math.max(SIZE / w, SIZE / h) : Math.min((SIZE * room) / w, (SIZE * room) / h);
  g.drawImage(img, (SIZE - w * k) / 2, (SIZE - h * k) / 2, w * k, h * k);

  let out = c.toDataURL("image/webp", 0.9);
  if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/png"); // iPhones can't write WebP
  if (out.length > 330000) out = c.toDataURL("image/jpeg", 0.88);
  return out;
}
