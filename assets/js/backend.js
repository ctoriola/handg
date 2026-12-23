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
  const API = (window.HG_API_URL != null ? window.HG_API_URL : localOverride != null ? localOverride : (isLocal ? LOCAL_API : PRODUCTION_API)).replace(/\/+$/, "");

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

  // Speed: a catalogue this browser loaded in the last FRESH_MS is shown straight away, and a
  // fresh copy is fetched in the background for the next page. The backend checks prices and
  // stock again at checkout, and events.html loads ticket availability live, so a few minutes'
  // lag is safe. Older or missing copies wait for the backend (and are the fallback if it fails).
  const FRESH_MS = 10 * 60 * 1000;
  const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { return null; } };

  const fetchLive = async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      // Both requests at once (the events request used to wait for the catalogue).
      // Upcoming events are for the homepage band; events.html reads ticket details from the same response.
      const [res, events] = await Promise.all([
        fetch(API + "/api/v2/hg/catalogue", { signal: ctrl.signal, headers: { Accept: "application/json" } }),
        Promise.race([shared("/api/v2/hg/events", false), new Promise((r) => setTimeout(r, TIMEOUT_MS, null))])
          .then((r) => (r && r.res.ok && r.data.events) || []).catch(() => [])
      ]);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      data.events = events;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch (e) {}
      return data;
    } finally {
      clearTimeout(timer);
    }
  };

  HG.loadCatalogue = async function () {
    if (!API) return HG.backend;
    const cached = readCache();
    if (cached && cached.data && Date.now() - cached.at < FRESH_MS) {
      try {
        use(cached.data, "cached");
        fetchLive().catch(() => {}); // refresh the saved copy for the next page
        return HG.backend;
      } catch (e) { /* a bad saved copy: load live below */ }
    }
    try {
      use(await fetchLive(), "live");
    } catch (err) {
      console.warn("[HG.backend] Couldn't load the catalogue from " + API + ":", err.message || err);
      try { if (cached && cached.data) use(cached.data, "cached"); } catch (e) {}
    }
    return HG.backend;
  };

  /* ---------- API calls ---------- */

  const SESSION_KEY = "hg_session";
  const readSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (e) { return null; } };

  const urlFor = (path) => (/^https?:/.test(path) ? path : API + path);
  const headersFor = (auth) => {
    const headers = { Accept: "application/json" };
    const session = readSession();
    if (auth && session && session.token) headers.Authorization = "Bearer " + session.token;
    return headers;
  };
  const send = (url, opts) => fetch(url, opts).then(async (res) => {
    let data = {};
    try { data = await res.json(); } catch (e) {}
    return { res, data };
  });

  // Speed: GET requests a page is known to make (see EARLY below) start while the page is still
  // loading, alongside the catalogue, instead of one after another once it has rendered. The
  // page's own HG.http call then picks up the request already on its way (each one only once,
  // and only within a minute, so later calls, e.g. after a bid, always ask the backend again).
  const early = new Map(); // url|auth -> { at, p }
  const earlyKey = (url, headers) => url + "|" + (headers.Authorization || "");
  const shared = (path, auth) => {
    const url = urlFor(path), headers = headersFor(auth), key = earlyKey(url, headers);
    const hit = early.get(key);
    if (hit && Date.now() - hit.at < 60000) return hit.p;
    const p = send(url, { headers });
    early.set(key, { at: Date.now(), p });
    p.catch(() => early.delete(key));
    return p;
  };
  const takeEarly = (key) => {
    const hit = early.get(key);
    early.delete(key);
    return hit && Date.now() - hit.at < 60000 ? hit.p : null;
  };

  // Sends a request to the backend. body: object (JSON) or FormData. Throws Error(message).
  HG.http = async function (path, { method = "GET", body, auth = true } = {}) {
    if (!API) throw new Error("The shop isn't connected yet. Please try again later.");
    const url = urlFor(path);
    const headers = headersFor(auth);
    const session = readSession();
    if (body && !(body instanceof FormData)) { headers["Content-Type"] = "application/json"; body = JSON.stringify(body); }
    const pre = method === "GET" && !body ? takeEarly(earlyKey(url, headers)) : null;
    let res, data;
    try { ({ res, data } = await (pre ? pre.catch(() => send(url, { method, headers })) : send(url, { method, headers, body }))); }
    catch (e) { throw new Error("We couldn't reach the gallery's system. Check your connection and try again."); }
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

  // Requests each page makes once it renders, started now (see "early" above).
  // [path, auth]: auth must match the page's own HG.http call, or it isn't picked up.
  if (API) {
    const page = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "");
    const auctionPage = ["index", "auctions", "sale", "lot"].includes(page); // these load auction.js
    const EARLY = [
      // sales: auction.js on auction pages (signed in, for "my bids"), app.js's menu everywhere else
      ["/api/v2/hg/auctions", auctionPage],
      ...(page === "events" ? [["/api/v2/hg/events", false], ["/api/v2/hg/checkout/options", false]] : []),
      ...(page === "checkout" ? [["/api/v2/hg/checkout/options", false]] : [])
    ];
    EARLY.forEach(([path, auth]) => shared(path, auth).catch(() => {}));
  }

  // Start now, while the rest of the page loads; app.js waits for it before pages render.
  HG.catalogueReady = HG.loadCatalogue();
})();
