/* Hare & Grouse: loads the live catalogue (works and artists) from the Laravel backend.
 *
 * Loaded after data.js and before app.js. It fills HG.products, HG.artists and HG.events with
 * what is published in the admin, in the shape the pages use. The website keeps no works,
 * artists or events of its own. Categories, styles and mediums stay in data.js (they match the
 * admin's categories).
 *
 * Where the backend lives:
 *   - on this computer (localhost): the Laragon site http://api-handg.test
 *   - elsewhere (hareandgrouse.com, Vercel previews): PRODUCTION_API below, https://backend.hareandgrouse.com
 *   - window.HG_API_URL, if a page sets it before this file, overrides both.
 *
 * If the backend can't be reached, the last catalogue this browser loaded is used, and failing
 * that, nothing (empty sections).
 */
(function () {
  const HG = (window.HG = window.HG || {});

  const PRODUCTION_API = "https://backend.hareandgrouse.com"; // the live Laravel backend
  const LOCAL_API = "http://api-handg.test";
  const isLocal = ["localhost", "127.0.0.1", ""].includes(location.hostname) || location.hostname.endsWith(".test"); // .test: Laragon
  // On this computer, localStorage "hg_api_url" can point the site at another backend for testing.
  let localOverride = null;
  try { localOverride = isLocal ? localStorage.getItem("hg_api_url") : null; } catch (e) {}
  const API = (window.HG_API_URL ?? localOverride ?? (isLocal ? LOCAL_API : PRODUCTION_API)).replace(/\/+$/, "");

  const CACHE_KEY = "hg_catalogue_v1";
  const TIMEOUT_MS = 8000;

  HG.backend = { url: API, source: "none" }; // live | cached | none

  // Text from the admin goes into the page as HTML: neutralise tags and quotes.
  const esc = (v) => (typeof v === "string" ? v.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;") : v);
  const initials = (name) => (name.match(/[A-Za-z]+/g) || ["?"]).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  function toSite(data) {
    // Pages work in US dollars; the admin's prices are in its default currency.
    const perUsd = (data.currency && data.currency.rate_per_usd) || 1;
    const usd = (v) => (v == null ? null : v / perUsd); // unrounded, so naira shown = naira charged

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
      isNew: !!p.isNew, // the backend decides: latest few works still for sale
      added: p.added || "",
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
      featured: !!a.featured, // the gallery family (Admin > Artists > Featured)
      // Artists with works on sale link to them; others to their Instagram.
      href: a.works ? "shop.html?artist=" + encodeURIComponent(a.name) : a.instagram || "for-artists.html"
    }));

    return { products, artists };
  }

  // Artists shown as the gallery's own: the featured ones, or everyone if none is featured.
  HG.galleryArtists = () => { const f = HG.artists.filter((a) => a.featured); return f.length ? f : HG.artists; };

  function use(data, source) {
    // Admin > Currency rates: shown prices then match what Paystack and Flutterwave charge.
    if (data.rates && data.rates.NGN) HG.backend.rates = data.rates;
    const site = toSite(data);
    HG.products = site.products;
    HG.artists = site.artists;
    if (Array.isArray(data.events)) HG.events = data.events;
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
      // Upcoming events (homepage band); events.html loads its own, with ticket details.
      data.events = await fetch(API + "/api/v2/hg/events", { signal: ctrl.signal, headers: { Accept: "application/json" } })
        .then((r) => (r.ok ? r.json() : null)).then((r) => (r && r.events) || []).catch(() => []);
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

  /* ---------- API calls ---------- */

  const SESSION_KEY = "hg_session";
  const readSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; } };

  // Sends a request to the backend. body: object (JSON) or FormData. Throws Error(message).
  HG.http = async function (path, { method = "GET", body, auth = true } = {}) {
    if (!API) throw new Error("The shop isn't connected yet. Please try again later.");
    const headers = { Accept: "application/json" };
    const session = readSession();
    if (auth && session && session.token) headers.Authorization = "Bearer " + session.token;
    if (body && !(body instanceof FormData)) { headers["Content-Type"] = "application/json"; body = JSON.stringify(body); }
    let res;
    try { res = await fetch(/^https?:/.test(path) ? path : API + path, { method, headers, body }); }
    catch (e) { throw new Error("We couldn't reach the gallery's system. Check your connection and try again."); }
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && auth && session) { HG.auth.clear(); }
    const failed = !res.ok || data.result === false || data.ok === false;
    if (failed) {
      let msg = data.message || (data.errors && Object.values(data.errors).flat()[0]) || "Something went wrong (" + res.status + "). Please try again.";
      if (Array.isArray(msg)) msg = msg.join(" ");
      if (res.status === 429) msg = "Too many attempts. Please wait a minute and try again.";
      const err = new Error(msg); err.status = res.status; err.data = data; throw err;
    }
    return data;
  };

  /* ---------- accounts ---------- */

  HG.auth = {
    get session() { return readSession(); },
    get user() { const s = readSession(); return s && s.user; },
    set(token, user) {
      try { localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user: { id: user.id, name: user.name, email: user.email, phone: user.phone || "" } })); } catch (e) {}
    },
    clear() { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} },
    async login(email, password) {
      const r = await HG.http("/api/v2/auth/login", { method: "POST", auth: false, body: { email, password, login_by: "email" } })
        .catch((e) => { if (/unauthori[sz]ed|not found|user/i.test(e.message)) e.message = "That email and password don't match an account."; throw e; });
      if (!r.access_token) throw new Error(r.message || "Those details didn't match an account.");
      this.set(r.access_token, r.user);
      await HG.syncFavourites();
      return r.user;
    },
    async register(name, email, password) {
      const r = await HG.http("/api/v2/auth/signup", { method: "POST", auth: false,
        body: { name, email_or_phone: email, password, password_confirmation: password, register_by: "email" } });
      if (!r.access_token) throw new Error(r.message || "We couldn't create your account.");
      this.set(r.access_token, r.user);
      await HG.syncFavourites();
      return r.user;
    },
    async logout() {
      try { await HG.http("/api/v2/auth/logout"); } catch (e) {}
      this.clear();
    }
  };

  // Favourites: merge this browser's list with the account's wishlist.
  HG.syncFavourites = async function () {
    if (!HG.auth.user || HG.backend.source === "none") return;
    try {
      const local = new Set(JSON.parse(localStorage.getItem("hg_favs") || "[]"));
      const r = await HG.http("/api/v2/wishlists");
      const remote = new Set((r.data || []).map((w) => w.product && w.product.slug).filter(Boolean));
      const known = new Set((HG.products || []).map((p) => p.id));
      await Promise.all([...local].filter((id) => !remote.has(id) && known.has(id))
        .map((id) => HG.http("/api/v2/wishlists-add-product/" + encodeURIComponent(id)).catch(() => {})));
      const merged = [...new Set([...local, ...remote])];
      localStorage.setItem("hg_favs", JSON.stringify(merged));
      if (HG.favs) { HG.favs.clear(); merged.forEach((id) => HG.favs.add(id)); }
    } catch (e) { /* favourites stay local */ }
  };
  HG.saveFavourite = function (id, on) {
    if (!HG.auth.user || HG.backend.source === "none") return;
    HG.http("/api/v2/wishlists-" + (on ? "add" : "remove") + "-product/" + encodeURIComponent(id)).catch(() => {});
  };

  /* ---------- orders and payment ---------- */

  // Amounts from orders are in the shop currency (naira).
  HG.ngn = (n) => "₦" + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
  HG.orderPage = (code) => location.origin + location.pathname.replace(/[^/]*$/, "") + "order.html" + (code ? "?code=" + encodeURIComponent(code) : "");

  // Sends the buyer on to Paystack or Flutterwave, as the backend's "next" step says.
  HG.followPayment = async function (next) {
    if (!next) return false;
    if (next.action === "redirect" && next.url) { location.href = next.url; return true; }
    if (next.action === "fetch_redirect" && next.url) {
      const r = await HG.http(next.url, { auth: false });
      if (!r.url) throw new Error(r.message || "We couldn't open the payment page. Please try again.");
      location.href = r.url; return true;
    }
    return false;
  };

  // Start now, while the rest of the page loads; app.js waits for it before pages render.
  HG.catalogueReady = HG.loadCatalogue();
})();
