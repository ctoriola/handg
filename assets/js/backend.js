/* Hare & Grouse: loads the live catalogue (works and artists) from the Laravel backend.
 *
 * Loaded after data.js and before app.js. It replaces the sample HG.products and HG.artists
 * with what is published in the admin, in the same shape, so every page keeps working as it
 * is. Categories, styles and mediums stay in data.js (they match the admin's categories).
 *
 * Where the backend lives:
 *   - on this computer (localhost): the Laragon site http://api-handg.test
 *   - elsewhere: PRODUCTION_API below. While it is empty, the site keeps the sample data.
 *   - window.HG_API_URL, if a page sets it before this file, overrides both.
 *
 * If the backend can't be reached, the last catalogue this browser loaded is used, and failing
 * that, the samples. While nothing has been published yet, the samples are kept too.
 */
(function () {
  const HG = (window.HG = window.HG || {});

  const PRODUCTION_API = ""; // e.g. "https://api.hareandgrouse.com"
  const LOCAL_API = "http://api-handg.test";
  const isLocal = ["localhost", "127.0.0.1", ""].includes(location.hostname);
  // On this computer, localStorage "hg_api_url" can point the site at another backend for testing.
  let localOverride = null;
  try { localOverride = isLocal ? localStorage.getItem("hg_api_url") : null; } catch (e) {}
  const API = (window.HG_API_URL ?? localOverride ?? (isLocal ? LOCAL_API : PRODUCTION_API)).replace(/\/+$/, "");

  const CACHE_KEY = "hg_catalogue_v1";
  const TIMEOUT_MS = 8000;

  HG.backend = { url: API, source: "sample" };

  // Text from the admin goes into the page as HTML: neutralise tags and quotes.
  const esc = (v) => (typeof v === "string" ? v.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;") : v);
  const initials = (name) => (name.match(/[A-Za-z]+/g) || ["?"]).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  function toSite(data) {
    // Pages work in US dollars; the admin's prices are in its default currency.
    const perUsd = (data.currency && data.currency.rate_per_usd) || 1;
    const usd = (v) => (v == null ? null : Math.round((v / perUsd) * 100) / 100);

    const products = (data.products || []).map((p) => ({
      id: p.id,
      ref: p.ref,
      name: esc(p.name),
      cat: p.cat,
      sub: p.sub || "",
      medium: p.medium || "",
      style: esc(p.style || ""),
      period: esc(p.period || ""),
      material: esc(p.material || ""),
      dims: esc(p.dims || ""),
      condition: esc(p.condition || ""),
      price: usd(p.price),
      was: usd(p.was),
      sale: !!p.sale,
      isNew: !!p.isNew,
      available: p.available !== false,
      img: p.img,
      gallery: p.gallery && p.gallery.length ? p.gallery : p.img ? [p.img] : [],
      artist: esc(p.artist || ""),
      artistId: p.artistId || "",
      desc: esc(p.desc || "")
    }));

    const artists = (data.artists || []).map((a) => ({
      id: a.id,
      name: esc(a.name),
      role: esc(a.role || ""),
      img: a.img || "",
      initials: initials(a.name),
      works: a.works || 0,
      // Artists with works on sale link to them; others to their Instagram.
      href: a.works ? "shop.html?artist=" + encodeURIComponent(a.name) : a.instagram || "for-artists.html"
    }));

    return { products, artists };
  }

  function use(data, source) {
    const site = toSite(data);
    if (!site.products.length) return false; // nothing published yet: keep the samples
    HG.products = site.products;
    if (site.artists.length) HG.artists = site.artists;
    HG.backend.source = source;
    return true;
  }

  HG.loadCatalogue = async function () {
    if (!API) return HG.backend;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(API + "/api/v2/hg/catalogue", { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
      use(data, "live");
    } catch (err) {
      console.warn("[HG.backend] Couldn't load the catalogue from " + API + ":", err.message || err);
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (cached) use(cached.data, "cached");
      } catch (e) {}
    } finally {
      clearTimeout(timer);
    }
    return HG.backend;
  };

  // Start now, while the rest of the page loads; app.js waits for it before pages render.
  HG.catalogueReady = HG.loadCatalogue();
})();
