/* Hare & Grouse: site structure that matches the admin (categories, styles) and the journal.
   Works and artists are not kept here: backend.js loads them from the admin
   (GET /api/v2/hg/catalogue) into HG.products and HG.artists. */
window.HG = window.HG || {};

HG.categories = [
  { slug: "art", name: "Art", img: "art-saffron.jpg", feature: "gallery-salon.jpg",
    blurb: "Traditional, modern and contemporary African art alongside fine art, antiquities and collectible design, from the masters to the most exciting emerging voices.",
    subs: ["Traditional African Art", "Modern African Art", "Contemporary African Art", "Modern and Contemporary Art", "Fine Art",
      "Decorative Arts", "Antiquities", "Tribal Art", "Emerging Artists", "Collectible Design"],
    mediums: ["Paintings", "Works on Paper", "Prints & Multiples", "Photography", "Sculpture"] },
  { slug: "vintage", name: "Vintage", img: "vin-pendants.jpg", feature: "room1.jpg",
    blurb: "Vintage design, furniture, lighting, jewelry and objects, chosen to live alongside great art.",
    subs: ["Furniture", "Lighting", "Décor & Objects", "Jewelry", "Fashion & Handbags", "Rugs"] },
  { slug: "watches", name: "Watches", img: "watch-bronze.jpg", feature: "watch-trio.jpg",
    blurb: "Pre-owned and vintage timepieces, authenticated and serviced by our horology specialists.",
    subs: ["Wrist Watches", "Pocket Watches", "Clocks"] }
];

HG.styles = ["Old Masters", "19th Century", "Modern", "Contemporary", "Abstract", "Mid-Century Modern", "Art Deco", "Scandinavian"];

// Filled from the admin by backend.js.
HG.artists = [];
HG.products = [];

HG.articles = [
  { title: "The Broken Rose: Chidi Okoro on Childhood, Hawking and the Street", tag: "Artist Focus", img: "hg-broken-rose.jpg", read: "6 min read" },
  { title: "Artists Without Boundaries: Our Lead Curator at the ArtStier Roundtable in the FCT", tag: "Gallery News", img: "gallery-white.jpg", read: "4 min read" },
  { title: "Inside the Saleroom: How Our Online Auctions Work", tag: "Auctions", img: "gallery-auction.jpg", read: "5 min read" },
];

// Image address for a file in assets/photos or a full URL. w: the width it is shown at (256, 640,
// 1080 or 1600, the sizes allowed in vercel.json "images").
// Speed: on the live site and Vercel previews, photos uploaded in the admin (often several MB) go
// through Vercel's image service, which resizes them to w and serves WebP. If that service fails,
// the original upload loads instead (the error handler below).
const HG_IMG_SERVICE = /(^|\.)hareandgrouse\.com$|\.vercel\.app$/.test(location.hostname);
HG.img = (f, w = 1080) => {
  if (!f) return "assets/img/favicon.png";
  if (!/^(https?:)?\/\//.test(f)) return "assets/photos/" + f;
  if (HG_IMG_SERVICE && /^https:\/\/backend\.hareandgrouse\.com\/public\/uploads\//.test(f)) return `/_vercel/image?url=${encodeURIComponent(f)}&w=${w}&q=75`;
  return f;
};
document.addEventListener("error", (e) => {
  const el = e.target;
  if (!el || el.tagName !== "IMG" || !el.src.includes("/_vercel/image")) return;
  const original = new URL(el.src).searchParams.get("url");
  if (original) { e.stopPropagation(); el.src = original; } // before any onerror placeholder runs
}, true);
HG.byId = (id) => HG.products.find((p) => p.id === id);
HG.catName = (slug) => (HG.categories.find((c) => c.slug === slug) || {}).name || "All";
HG.byline = (p) => p.artist || [p.sub, (p.period || "").replace("-", "–")].filter(Boolean).join(" · ");
