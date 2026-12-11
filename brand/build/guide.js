// Build the Hare & Grouse brand guide PDF. Usage: node guide.js <svg dir> <out pdf>
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const [SVG, OUT] = process.argv.slice(2);
const meta = JSON.parse(fs.readFileSync(path.join(SVG, "meta.json"), "utf8"));
const raw = (l, c) => fs.readFileSync(path.join(SVG, `HG-${l}-${c}.svg`), "utf8").replace(/^<\?xml[^>]*>\s*/, "")
  .replace(/ width="[\d.]+" height="[\d.]+"/, ' width="100%" height="100%" preserveAspectRatio="xMidYMid meet"');
const logo = (l, c, h, style = "") => `<div class="lg" style="height:${h}mm;width:${(h * meta[l].ratio).toFixed(2)}mm;${style}">${raw(l, c)}</div>`;
const logoW = (l, c, w, style = "") => logo(l, c, w / meta[l].ratio, style);

const page = (inner, cls = "") => `<section class="pg ${cls}">${inner}<footer><span>Hare &amp; Grouse · Logo &amp; Brand Guide</span><span class="n"></span></footer></section>`;
const head = (k, t, p = "") => `<span class="k">${k}</span><h2>${t}</h2>${p ? `<p class="lead">${p}</p>` : ""}`;

const X = 627.59 / 3381.59; // wordmark height as a share of the primary logo's height
const pages = [
  // 1 cover
  `<section class="pg cover"><div class="frame"></div>
    ${logoW("Primary", "Gold", 120)}
    <span class="k" style="margin-top:22mm">Logo &amp; Brand Guide</span>
    <p class="tag">Creating pantomaths through arts.</p>
    <p class="date">Art Gallery · Abuja, Nigeria · December 2026</p></section>`,

  // 2 suite
  page(`${head("01 · The logo", "Four versions, one identity", "Use the Primary logo wherever there is room. The other three versions are for spaces where it will not fit well.")}
    <div class="suite">
      <div class="card"><div class="art">${logo("Primary", "Gold", 32)}</div><div><h3>Primary</h3><p>The main logo. Website header, certificates, signage, letterheads, catalogue covers.</p></div></div>
      <div class="card"><div class="art">${logoW("Horizontal", "Gold", 92)}</div><div><h3>Horizontal</h3><p>Wide, short spaces: email signatures, banners, invoices, the edge of a page.</p></div></div>
      <div class="card"><div class="art">${logo("Monogram", "Gold", 32)}</div><div><h3>Monogram</h3><p>Small or square spaces: profile pictures, favicons, stamps, seals, labels, embossing.</p></div></div>
      <div class="card"><div class="art">${logoW("Wordmark", "Gold", 96)}</div><div><h3>Wordmark</h3><p>Where the monogram already appears nearby, or a single line of name is needed.</p></div></div>
    </div>`),

  // 3 colour versions
  page(`${head("02 · Colour versions", "Gold first, green and white to support", "Gold on deep green is the signature look. Use the version with the strongest contrast for the background it sits on.")}
    <div class="vers">
      ${[["Gold", "#031706", "Gold on Green", "Signature. Website, social, signage."], ["Gold", "#F8F5EF", "Gold on Cream", "Print, certificates, invitations."], ["Green", "#FFFFFF", "Green on White", "Documents, forms, light photos."],
         ["White", "#031706", "White on Green", "When gold would be too busy."], ["Green", "#CD9A49", "Green on Gold", "Accents, packaging, tags."], ["Black", "#FFFFFF", "Black", "One-colour print, faxes, stamps, engraving."]]
        .map(([c, bg, t, p]) => `<div class="v"><div class="sw" style="background:${bg}">${logo("Primary", c, 28)}</div><h3>${t}</h3><p>${p}</p></div>`).join("")}
    </div>`),

  // 4 clear space + min size
  page(`${head("03 · Space and size", "Give the logo room to breathe")}
    <div class="two">
      <div>
        <div class="cs" style="padding:${(55 * X).toFixed(2)}mm">${logo("Primary", "Gold", 55, "outline:.3mm dashed #CD9A49")}
          <span class="xl" style="height:${(55 * X).toFixed(2)}mm;left:${(55 * X / 2 - 2.5).toFixed(2)}mm">X</span></div>
        <p class="note"><b>Clear space:</b> keep an empty margin around the logo at least as tall as the wordmark (X). No text, edges or other logos inside it.</p>
      </div>
      <div>
        <table><tr><th>Version</th><th>Smallest in print</th><th>Smallest on screen</th></tr>
          <tr><td>Primary</td><td>30 mm wide</td><td>150 px wide</td></tr>
          <tr><td>Horizontal</td><td>40 mm wide</td><td>180 px wide</td></tr>
          <tr><td>Wordmark</td><td>30 mm wide</td><td>140 px wide</td></tr>
          <tr><td>Monogram</td><td>8 mm tall</td><td>24 px tall</td></tr></table>
        <p class="note">Below these sizes the fine strokes of the monogram and the serifs of the wordmark fill in. For anything smaller, such as a favicon, use the Monogram.</p>
      </div>
    </div>`),

  // 5 colours
  page(`${head("04 · Colour", "The palette", "HEX and RGB are exact. CMYK values are calculated conversions: ask your printer for a proof, and use a matching gold foil where foil is an option.")}
    <div class="pal">
      ${[["Deep Green", "#031706", "3, 23, 6", "87, 0, 74, 91", "#fff", "Primary background, text on light"], ["Gallery Gold", "#CD9A49", "205, 154, 73", "0, 25, 64, 20", "#031706", "The logo, accents, buttons"],
         ["White", "#FFFFFF", "255, 255, 255", "0, 0, 0, 0", "#031706", "Backgrounds, logo on green"], ["Cream", "#F8F5EF", "248, 245, 239", "0, 1, 4, 3", "#031706", "Supporting background"],
         ["Deep Gold", "#94692A", "148, 105, 42", "0, 29, 72, 42", "#fff", "Small gold text on white"]]
        .map(([n, h, rgb, cmyk, fg, use]) => `<div class="sw2"><div class="chip" style="background:${h};color:${fg}">${n}</div>
          <dl><dt>HEX</dt><dd>${h}</dd><dt>RGB</dt><dd>${rgb}</dd><dt>CMYK</dt><dd>${cmyk}</dd></dl><p>${use}</p></div>`).join("")}
    </div>`),

  // 6 typography
  page(`${head("05 · Typography", "Two typefaces", "Both are free Google Fonts, used across the website.")}
    <div class="two">
      <div class="type"><span class="lbl">Headings</span><p class="spec" style="font-family:'Cormorant Garamond';font-size:30pt;line-height:1.05">Cormorant Garamond</p>
        <p style="font-family:'Cormorant Garamond';font-size:17pt;font-style:italic;margin:4mm 0">The Broken Rose, 2023</p>
        <p class="note">Titles, artist names and work titles (in italic). Large all-caps titles: letter spacing about 0.12 to 0.15 em (Canva 120 to 150).</p></div>
      <div class="type"><span class="lbl">Body and labels</span><p class="spec" style="font-family:'Jost';font-size:28pt;font-weight:300;line-height:1.05">Jost</p>
        <p style="font-family:'Jost';font-size:9pt;letter-spacing:.18em;text-transform:uppercase;margin:5mm 0;color:#94692A">Live Online Auction</p>
        <p class="note">Body text, buttons, prices and small labels. Small all-caps labels: letter spacing 0.14 to 0.18 em (Canva 140 to 180).</p></div>
    </div>
    <p class="note" style="margin-top:8mm"><b>In Canva:</b> if Jost is not in the font list, use Glacial Indifference for body text and Poppins for bold labels, or upload Jost to your Brand Kit (Canva Pro).</p>`),

  // 7 don'ts
  page(`${head("06 · Using the logo well", "Please don't")}
    <div class="donts">
      ${[["Stretch or squash it", `transform:scaleX(1.5)`], ["Recolour it outside the palette", `filter:hue-rotate(150deg) saturate(2)`], ["Add shadows, glows or outlines", `filter:drop-shadow(2mm 2mm 1.2mm rgba(0,0,0,.6))`],
         ["Rotate or tilt it", `transform:rotate(-14deg)`], ["Place it on a busy photo without a dark overlay", "", true], ["Rearrange or redraw the parts", "", false, true]]
        .map(([t, st, photo, rearr]) => `<div class="d"><div class="sw" style="background:${photo ? "url(data:image/jpeg;base64," + fs.readFileSync(path.join(__dirname, "busy.jpg")).toString("base64") + ") center/cover" : "#F8F5EF"}">
          ${rearr ? `<div style="display:flex;align-items:center;gap:3mm">${logoW("Wordmark", "Gold", 42)}${logo("Monogram", "Gold", 16)}</div>` : logo("Primary", "Gold", 24, st)}</div>
          <p><b>✕</b> ${t}</p></div>`).join("")}
    </div>
    <p class="note">Always start from the files in this kit. Never trace the logo from a screenshot or redraw it.</p>`),

  // 8 which file
  page(`${head("07 · Which file to use", "The right file for the job")}
    <table class="files">
      <tr><th>For</th><th>Use</th><th>Folder</th></tr>
      <tr><td>Printers, signage, banners, business cards, engraving, embroidery</td><td>PDF or SVG (any size, never blurry)</td><td>1 Vector</td></tr>
      <tr><td>Canva, PowerPoint, Word, large prints from a PNG</td><td>4000 px transparent PNG</td><td>2 PNG Large</td></tr>
      <tr><td>Websites, emails, documents, WhatsApp</td><td>1000 px transparent PNG</td><td>3 PNG Small</td></tr>
      <tr><td>Quick sharing, mock-ups, places that don't accept transparency</td><td>JPG on a brand background</td><td>4 On brand backgrounds</td></tr>
      <tr><td>Instagram, Facebook, LinkedIn, X, WhatsApp profile, link previews</td><td>Ready-sized social images</td><td>5 Social media</td></tr>
      <tr><td>Website tab icon and phone home-screen icon</td><td>favicon.ico, favicon PNGs, apple-touch-icon</td><td>5 Social › Favicons</td></tr>
      <tr><td>Email signature</td><td>Email-Signature PNG, shown at 300 px wide</td><td>5 Social media</td></tr>
    </table>
    <p class="note">File names read <b>HG-[version]-[colour]</b>, for example HG-Primary-Gold.pdf. White files look empty on a white screen; that is expected, they are for dark backgrounds.</p>`),
];

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Jost:wght@300;400;500&display=swap" rel="stylesheet">
<style>
@page { size: 297mm 210mm; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Jost, sans-serif; color: #14201a; counter-reset: pg; }
.pg { width: 297mm; height: 210mm; padding: 18mm 20mm 16mm; position: relative; overflow: hidden; page-break-after: always; counter-increment: pg; }
.pg footer { position: absolute; left: 20mm; right: 20mm; bottom: 9mm; display: flex; justify-content: space-between; font-size: 7.5pt; letter-spacing: .14em; text-transform: uppercase; color: #8a948a; border-top: .3mm solid #CD9A49; padding-top: 2.5mm; }
.pg footer .n::after { content: counter(pg); }
.lg { display: block; } .lg svg { display: block; width: 100%; height: 100%; }
.k { display: block; font-size: 8pt; letter-spacing: .2em; text-transform: uppercase; color: #94692A; font-weight: 500; margin-bottom: 3mm; }
h2 { font-family: "Cormorant Garamond"; font-weight: 500; font-size: 30pt; line-height: 1.05; margin: 0 0 3mm; color: #031706; }
h3 { font-family: "Cormorant Garamond"; font-weight: 600; font-size: 15pt; margin: 3mm 0 1mm; color: #031706; }
.lead { font-size: 10.5pt; font-weight: 300; color: #5d675e; max-width: 190mm; margin: 0 0 8mm; }
p { font-size: 9.5pt; line-height: 1.5; margin: 0; }
.note { font-size: 9.5pt; color: #3b4a40; line-height: 1.55; }
.cover { background: #031706; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.cover .frame { position: absolute; inset: 9mm; border: .35mm solid rgba(205,154,73,.6); }
.cover .k { color: #CD9A49; font-size: 10pt; letter-spacing: .3em; }
.cover .tag { font-family: "Cormorant Garamond"; font-style: italic; font-size: 20pt; color: #e9e3d6; margin-top: 2mm; }
.cover .date { font-size: 8.5pt; letter-spacing: .16em; text-transform: uppercase; color: #8fa08d; margin-top: 12mm; }
.suite { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4mm 8mm; }
.card { display: grid; grid-template-columns: 70mm 1fr; gap: 6mm; align-items: center; }
.card h3 { margin-top: 0; }
.card .art { height: 50mm; background: #F8F5EF; display: flex; align-items: center; justify-content: center; padding: 6mm; }
.card .art .lg { max-width: 100%; }
.vers { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm 6mm; }
.v .sw, .d .sw { height: 40mm; display: flex; align-items: center; justify-content: center; border: .25mm solid #e4dccd; }
.v p, .d p { color: #5d675e; font-size: 9pt; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 14mm; align-items: start; margin-top: 4mm; }
.cs { position: relative; display: inline-block; background: #031706; padding: 0; margin-bottom: 5mm; }
.cs-in { outline: .35mm dashed #CD9A49; outline-offset: -.2mm; display: inline-block; }
.cs .xl { position: absolute; top: 0; width: 5mm; border-top: .3mm solid #CD9A49; border-bottom: .3mm solid #CD9A49; display: flex; align-items: center; justify-content: center; font-family: "Cormorant Garamond"; font-size: 11pt; color: #CD9A49; }
table { border-collapse: collapse; width: 100%; font-size: 9.5pt; margin-bottom: 5mm; }
th { background: #031706; color: #fff; text-align: left; font-weight: 500; font-size: 8pt; letter-spacing: .12em; text-transform: uppercase; padding: 2.5mm 3mm; border-bottom: .5mm solid #CD9A49; }
td { padding: 2.6mm 3mm; border-bottom: .25mm solid #e4dccd; vertical-align: top; }
tr:nth-child(odd) td { background: #F8F5EF; }
.files td:first-child { width: 46%; }
.pal { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5mm; }
.chip { height: 46mm; display: flex; align-items: flex-end; padding: 4mm; font-family: "Cormorant Garamond"; font-size: 15pt; font-weight: 600; border: .25mm solid #e4dccd; }
.sw2 dl { display: grid; grid-template-columns: 13mm 1fr; gap: 1mm 2mm; font-size: 9pt; margin: 3mm 0 2mm; }
.sw2 dt { color: #94692A; font-size: 7.5pt; letter-spacing: .12em; padding-top: .6mm; } .sw2 dd { margin: 0; }
.sw2 p { color: #5d675e; font-size: 8.5pt; }
.type { border-top: .3mm solid #CD9A49; padding-top: 5mm; }
.type .lbl { font-size: 8pt; letter-spacing: .16em; text-transform: uppercase; color: #94692A; }
.donts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5mm 6mm; margin-bottom: 5mm; }
.d .sw { height: 36mm; overflow: hidden; }
.d p { margin-top: 2mm; } .d b { color: #a3342b; }
</style></head><body>${pages.join("")}</body></html>`;

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  console.log("fonts:", await p.evaluate(() => [document.fonts.check("12px 'Cormorant Garamond'"), document.fonts.check("12px Jost")]));
  await p.pdf({ path: OUT, width: "297mm", height: "210mm", printBackground: true });
  await b.close(); console.log("ok");
})();
