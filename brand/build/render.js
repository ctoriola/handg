// Render the Hare & Grouse logo kit from the master SVGs.
// Usage: node render.js <svg dir> <kit out dir>
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const [SVG, OUT] = process.argv.slice(2);
const meta = JSON.parse(fs.readFileSync(path.join(SVG, "meta.json"), "utf8"));
const LOCKUPS = ["Primary", "Horizontal", "Monogram", "Wordmark"];
const COLOURS = ["Gold", "Green", "White", "Black"];
const HEX = { Gold: "#CD9A49", Green: "#031706", White: "#FFFFFF", Black: "#000000", Cream: "#F8F5EF" };
const svg = (l, c) => fs.readFileSync(path.join(SVG, `HG-${l}-${c}.svg`), "utf8").replace(/^<\?xml[^>]*>\s*/, "");
const fit = (s) => s.replace(/ width="[\d.]+" height="[\d.]+"/, ' width="100%" height="100%" preserveAspectRatio="xMidYMid meet"');
const dir = (d) => { const p = path.join(OUT, d); fs.mkdirSync(p, { recursive: true }); return p; };

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage();
  const shot = async (w, h, html, file, opts = {}) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><head><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${opts.bg || "transparent"}}
      .box{position:absolute;display:flex;align-items:center;justify-content:center}</style></head><body>${html}</body></html>`);
    await page.screenshot({ path: file, omitBackground: !opts.bg, type: file.endsWith(".jpg") ? "jpeg" : "png", quality: file.endsWith(".jpg") ? 95 : undefined });
  };
  // logo box centred in a canvas, sized to a share of the canvas
  const centred = (w, h, l, c, share) => {
    const r = meta[l].ratio; let bw = w * share, bh = bw / r;
    if (bh > h * share) { bh = h * share; bw = bh * r; }
    return `<div class="box" style="left:${(w - bw) / 2}px;top:${(h - bh) / 2}px;width:${bw}px;height:${bh}px">${fit(svg(l, c))}</div>`;
  };

  // 1. Vector: SVG + PDF
  const vec = dir("1 Vector (SVG and PDF) - for print and design");
  for (const l of LOCKUPS) for (const c of COLOURS) {
    fs.copyFileSync(path.join(SVG, `HG-${l}-${c}.svg`), path.join(vec, `HG-${l}-${c}.svg`));
    const r = meta[l].ratio, wIn = l === "Monogram" ? 4 * r : l === "Wordmark" ? 8 : 6, hIn = wIn / r;
    await page.setViewportSize({ width: 1200, height: 1200 });
    await page.setContent(`<html><head><style>@page{size:${wIn}in ${hIn}in;margin:0}html,body{margin:0;background:transparent}</style></head>
      <body><div style="width:${wIn}in;height:${hIn}in">${fit(svg(l, c))}</div></body></html>`);
    await page.pdf({ path: path.join(vec, `HG-${l}-${c}.pdf`), width: `${wIn}in`, height: `${hIn}in`, printBackground: false, pageRanges: "1" });
  }

  // 2. Transparent PNGs, small and large (long side)
  for (const [folder, long] of [["2 PNG transparent - Large 4000px (print, Canva)", 4000], ["3 PNG transparent - Small 1000px (web, email, documents)", 1000]]) {
    const d = dir(folder);
    for (const l of LOCKUPS) for (const c of COLOURS) {
      const r = meta[l].ratio, w = Math.round(r >= 1 ? long : long * r), h = Math.round(r >= 1 ? long / r : long);
      await shot(w, h, `<div class="box" style="left:0;top:0;width:${w}px;height:${h}px">${fit(svg(l, c))}</div>`, path.join(d, `HG-${l}-${c}-${long}px.png`));
    }
  }

  // 3. On brand backgrounds (JPG)
  const bgd = dir("4 On brand backgrounds (JPG)");
  const PAIRS = [["Gold-on-Green", "Gold", HEX.Green], ["Gold-on-Cream", "Gold", HEX.Cream], ["Green-on-White", "Green", HEX.White], ["Green-on-Gold", "Green", HEX.Gold], ["White-on-Green", "White", HEX.Green]];
  for (const l of ["Primary", "Horizontal", "Monogram"]) for (const [name, c, bg] of PAIRS) {
    const [w, h] = l === "Horizontal" ? [3000, 1200] : [3000, 3000];
    await shot(w, h, centred(w, h, l, c, l === "Monogram" ? 0.42 : 0.62), path.join(bgd, `HG-${l}-${name}.jpg`), { bg });
  }

  // 4. Social and web
  const soc = dir("5 Social media and website");
  await shot(1080, 1080, centred(1080, 1080, "Monogram", "Gold", 0.5), path.join(soc, "Profile-Picture-Gold-on-Green-1080.png"), { bg: HEX.Green });
  await shot(1080, 1080, centred(1080, 1080, "Monogram", "Gold", 0.5), path.join(soc, "Profile-Picture-Gold-on-Cream-1080.png"), { bg: HEX.Cream });
  await shot(1080, 1080, centred(1080, 1080, "Primary", "Gold", 0.66), path.join(soc, "Instagram-Post-Logo-Gold-on-Green-1080.png"), { bg: HEX.Green });
  await shot(1080, 1920, centred(1080, 1920, "Primary", "Gold", 0.62), path.join(soc, "Story-Background-Gold-on-Green-1080x1920.png"), { bg: HEX.Green });
  await shot(1200, 630, centred(1200, 630, "Primary", "Gold", 0.5), path.join(soc, "Link-Preview-Open-Graph-1200x630.png"), { bg: HEX.Green });
  await shot(1500, 500, centred(1500, 500, "Horizontal", "Gold", 0.5), path.join(soc, "Banner-X-Twitter-1500x500.png"), { bg: HEX.Green });
  await shot(1584, 396, centred(1584, 396, "Horizontal", "Gold", 0.5), path.join(soc, "Banner-LinkedIn-1584x396.png"), { bg: HEX.Green });
  await shot(1640, 624, centred(1640, 624, "Horizontal", "Gold", 0.5), path.join(soc, "Cover-Facebook-1640x624.png"), { bg: HEX.Green });
  { const r = meta.Horizontal.ratio, w = 600, h = Math.round(600 / r);
    for (const c of ["Gold", "Green"]) await shot(w, h, `<div class="box" style="left:0;top:0;width:${w}px;height:${h}px">${fit(svg("Horizontal", c))}</div>`, path.join(soc, `Email-Signature-${c}-600px.png`)); }
  const fav = dir("5 Social media and website/Favicons and app icons");
  for (const s of [16, 32, 48, 180, 192, 512]) {
    const name = s === 180 ? "apple-touch-icon-180.png" : `favicon-${s}.png`;
    await shot(s, s, centred(s, s, "Monogram", "Gold", s <= 48 ? 0.82 : 0.62), path.join(fav, name), { bg: HEX.Green });
  }
  await b.close();
  console.log("done");
})();
