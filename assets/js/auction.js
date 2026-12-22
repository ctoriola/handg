/* Hare & Grouse: online auctions, from the gallery's backend (Admin > Auctions).

   The backend runs the saleroom rules and is the only source of truth:
     • Bid steps that grow with the price
     • Maximum ("proxy") bidding: you set a ceiling, and it bids for you only as much as needed
     • The earlier bid wins a tie
     • Confidential reserves: the price goes up to the reserve once a maximum covers it
     • Lots close one by one, with a soft close (a late bid keeps the lot open a little longer)
     • Registration (paddle number) before bidding, watchlist, My Bids, results
     • Buyer's premium on top of the hammer price; the winner pays on the order page

   This file loads the sales (GET /api/v2/hg/auctions), places bids, registers bidders, and
   refreshes every few seconds while a page is open. Amounts are in naira, the sale currency,
   and are shown in the visitor's chosen currency.
*/
(function () {
  const A = (HG.auction = {});
  const MIN = 60 * 1000;
  const POLL_MS = 5000;
  let skew = 0;            // server clock minus this browser's clock
  let increments = [];
  HG.sales = [];
  HG.sale = (id) => HG.sales.find((s) => s.id === id);
  A.me = null;             // { name, email, phone, paddle, approved } when signed in
  A.PREMIUM = 0.25;
  A.SOFT_CLOSE_MIN = 2;
  A.PAY_DAYS = 3;
  A.now = () => Date.now() + skew;

  /* ---------------- loading ---------------- */
  function apply(data) {
    skew = (data.now || Date.now()) - Date.now();
    increments = data.increments || increments;
    A.SOFT_CLOSE_MIN = data.soft_close_minutes != null ? data.soft_close_minutes : A.SOFT_CLOSE_MIN;
    A.PAY_DAYS = data.pay_days != null ? data.pay_days : A.PAY_DAYS;
    // Update the sale and lot objects in place, so pages holding them see the new state.
    const known = new Map(HG.sales.map((s) => [s.id, s]));
    HG.sales = (data.sales || []).map((ns) => {
      const os = known.get(ns.id);
      if (os) {
        const lots = new Map(os.lots.map((l) => [l.n, l]));
        ns.lots = ns.lots.map((nl) => (lots.has(nl.n) ? Object.assign(lots.get(nl.n), nl) : nl));
      }
      const s = os ? Object.assign(os, ns) : ns;
      s.past = s.lots.length > 0 && s.lots.every((l) => l.status === "closed") && s.lots.every((l) => l.endsAt < A.now() - 24 * 60 * MIN);
      return s;
    });
    if (HG.sales.length) { const cur = HG.sales.find((s) => !s.past); A.PREMIUM = cur && cur.premium != null ? cur.premium : HG.sales[0].premium; }
    A.me = data.me || null;
  }
  A.load = async () => {
    if (!HG.backend || !HG.backend.url) return;
    try { apply(await HG.http("/api/v2/hg/auctions")); } catch (e) { console.warn("[HG.auction] Couldn't load the auctions:", e.message); }
  };
  /* one lot with its bid history; updates the lot in HG.sales */
  A.loadLot = async (sale, lot) => {
    const r = await HG.http(`/api/v2/hg/auctions/${encodeURIComponent(sale.id)}/lots/${lot.n}`);
    skew = r.now - Date.now();
    Object.assign(lot, r.lot);
    if (r.me) A.me = r.me;
    return lot;
  };
  // pages render once the catalogue and the auctions are in (app.js waits for this)
  HG.catalogueReady = Promise.all([HG.catalogueReady, Promise.resolve(HG.catalogueReady).then(A.load)]);

  /* ---------------- money & time ---------------- */
  // naira -> the visitor's currency (HG.money takes US dollars)
  const toUsd = (ngn) => ngn / HG.rate("NGN");
  A.money = (ngn) => HG.money(toUsd(ngn));
  A.ref = (ngn) => (HG.currency !== "NGN" ? ` <span class="approx">(₦${Math.round(ngn).toLocaleString("en-US")})</span>` : "");
  A.toSale = (local) => (local / HG.rate()) * HG.rate("NGN");   // an amount typed in the visitor's currency, in naira
  A.toUSD = A.toSale;                                            // (older name)
  A.inc = (x) => { for (const [below, step] of increments) if (below === null || x < below) return step; return 5000000; };
  A.premium = (sale) => (sale && sale.premium != null ? sale.premium : A.PREMIUM);
  A.withPremium = (x, sale) => Math.round(x * (1 + A.premium(sale)));
  A.fmt = (ms) => {
    if (ms <= 0) return "Closed";
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600),
      m = Math.floor((s % 3600) / 60), sec = s % 60, p = (v) => String(v).padStart(2, "0");
    if (d) return `${d}d ${h}h ${p(m)}m`;
    if (h) return `${h}h ${p(m)}m ${p(sec)}s`;
    return `${p(m)}m ${p(sec)}s`;
  };
  A.date = (t) => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  /* ---------------- lookups ---------------- */
  A.key = (sale, lot) => sale.id + ":" + lot.n;
  A.lot = (sale, n) => sale && sale.lots.find((l) => l.n === +n);
  A.opensAt = (sale) => sale.opensAt;
  A.endsAt = (sale, lot) => lot.endsAt;
  A.saleEnd = (sale) => Math.max(...sale.lots.map((l) => l.endsAt || 0));
  // when the next lot closes (the first one, once the sale is over)
  A.saleStart = (sale) => {
    const open = sale.lots.filter((l) => A.status(sale, l) !== "closed");
    return Math.min(...(open.length ? open : sale.lots).map((l) => l.endsAt || Infinity));
  };

  A.status = (sale, lot) => {
    if (lot.status === "closed") return "closed";
    const now = A.now();
    if (now < sale.opensAt) return "upcoming";
    return now < lot.endsAt ? "live" : "closed";
  };
  A.saleStatus = (sale) => {
    if (!sale.lots.length) return "upcoming";
    if (sale.lots.every((l) => A.status(sale, l) === "closed")) return "closed";
    return A.now() < sale.opensAt ? "upcoming" : "live";
  };

  A.current = (lot) => lot.current || 0;
  A.nextMin = (sale, lot) => lot.nextMin;
  A.reserveMet = (sale, lot) => !!lot.reserveMet;
  A.youBid = (lot) => !!lot.yours;
  /* your relationship to a lot: leading | outbid | won | lost | null */
  A.yours = (sale, lot) => {
    if (!lot.yours) return null;
    if (A.status(sale, lot) === "closed" && (lot.yours === "leading" || lot.yours === "outbid"))
      return lot.yours === "leading" && lot.reserveMet ? "won" : "lost"; // closed here, before the server settles it
    return lot.yours;
  };
  /* final result for a closed lot (hammer price, without the premium) */
  A.result = (sale, lot) => {
    if (lot.result) return { sold: lot.result.sold, price: lot.result.price, you: lot.yours === "won" };
    const sold = lot.bids > 0 && lot.reserveMet;
    return { sold, price: sold ? lot.current : null, you: sold && lot.yours === "leading" };
  };

  /* ---------------- bidding ---------------- */
  /** Places (or raises) a maximum bid, in naira. Resolves to { ok, outcome, extended, message }. */
  A.placeBid = async (sale, lot, max) => {
    try {
      const r = await HG.http("/api/v2/hg/auctions/bid", { method: "POST", body: { sale: sale.id, lot: lot.n, max: Math.round(max) } });
      await A.loadLot(sale, lot).catch(() => {});
      return { ok: true, outcome: r.outcome, extended: r.extended, message: r.message };
    } catch (e) {
      await A.loadLot(sale, lot).catch(() => {});
      return { ok: false, message: e.message };
    }
  };

  /* ---------------- registration & watchlist ---------------- */
  A.reg = () => (A.me && A.me.paddle ? A.me : null);
  const signIn = () => {
    // The live site serves clean URLs ("/lot?sale=…"), but account.html only accepts "name.html" pages.
    const page = (location.pathname.split("/").pop() || "auctions").replace(/\.html$/, "");
    location.href = "account.html?next=" + encodeURIComponent(page + ".html" + location.search);
  };
  A.watching = (sale, lot) => !!lot.watching;
  A.toggleWatch = async (sale, lot) => {
    if (!HG.auth.user) { signIn(); return lot.watching; }
    const r = await HG.http("/api/v2/hg/auctions/watch", { method: "POST", body: { sale: sale.id, lot: lot.n } });
    lot.watching = r.watching;
    return r.watching;
  };
  A.myLots = () => {
    const out = [];
    HG.sales.forEach((s) => !s.past && s.lots.forEach((l) => (l.yours || l.watching) && out.push([s, l])));
    return out;
  };

  /* ---------------- shared UI ---------------- */
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  A.esc = esc;

  A.pill = (sale, lot) => {
    const y = A.yours(sale, lot), s = A.status(sale, lot);
    if (y === "leading") return '<span class="pill pill-gold">Highest bidder</span>';
    if (y === "outbid") return '<span class="pill pill-alert">Outbid</span>';
    if (y === "won") return '<span class="pill pill-gold">You won</span>';
    if (s === "upcoming") return '<span class="pill">Preview</span>';
    if (s === "closed") return A.result(sale, lot).sold ? '<span class="pill pill-dark">Sold</span>' : '<span class="pill">Unsold</span>';
    return "";
  };

  A.lotCard = (sale, lot) => {
    const s = A.status(sale, lot);
    let priceLine;
    if (s === "closed") {
      const r = A.result(sale, lot);
      priceLine = r.sold ? `<span class="lbl">Sold for</span><strong>${A.money(A.withPremium(r.price, sale))}</strong>` : `<span class="lbl">Result</span><strong>Unsold</strong>`;
    } else if (s === "upcoming") {
      priceLine = `<span class="lbl">Starting bid</span><strong>${A.money(lot.start)}</strong>`;
    } else {
      const c = A.current(lot);
      priceLine = `<span class="lbl">${c ? "Current bid" : "Starting bid"}</span><strong>${A.money(c || lot.start)}</strong><span class="muted small">${lot.bids} bid${lot.bids === 1 ? "" : "s"}</span>`;
    }
    const href = `lot.html?sale=${encodeURIComponent(sale.id)}&lot=${lot.n}`;
    return `<article class="lot-card" data-sale="${esc(sale.id)}" data-lot="${lot.n}">
      <a class="card-img" href="${href}"><img src="${HG.img(lot.img, 640)}" alt="${esc(lot.title)}" loading="lazy">${A.pill(sale, lot)}</a>
      ${s === "closed" ? "" : `<button class="fav ${lot.watching ? "on" : ""}" data-watch="${esc(sale.id)}:${lot.n}" aria-label="Watch lot ${lot.n}">${HG.ico.heart}</button>`}
      <a class="card-body" href="${href}">
        <span class="lot-no">Lot ${lot.n}</span>
        <p class="lot-artist">${esc(lot.artist)}</p>
        <h3>${esc(lot.title)}</h3>
        <p class="est">Estimate ${A.money(lot.estLow)} – ${A.money(lot.estHigh)}</p>
        <div class="bidline">${priceLine}</div>
        ${s === "live" ? `<p class="closes"><span class="dot"></span><span data-countdown="${esc(sale.id)}:${lot.n}">${A.fmt(lot.endsAt - A.now())}</span></p>` :
          s === "upcoming" ? `<p class="closes muted">Opens ${A.date(sale.opensAt)}</p>` : ""}
      </a>
    </article>`;
  };

  /* modals: registration + bid confirmation */
  function modals() {
    if (document.getElementById("regModal")) return;
    document.body.insertAdjacentHTML("beforeend", `
    <div class="modal" id="regModal" role="dialog" aria-modal="true" aria-labelledby="regTitle">
      <form class="modal-box" id="regForm">
        <button type="button" class="icon-btn" data-modal-close aria-label="Close">${HG.ico.close}</button>
        <span class="eyebrow">Hare &amp; Grouse Auctions</span>
        <h3 id="regTitle">Register to Bid</h3>
        <p class="muted small">Registration is free and covers every online sale. You'll get a paddle number to bid with.</p>
        <label for="rName">Full name</label><input id="rName" required autocomplete="name">
        <label for="rPhone">Phone</label><input id="rPhone" type="tel" required autocomplete="tel">
        <label for="rCountry">Country</label>
        <select id="rCountry" class="select"><option>Nigeria</option><option>United Kingdom</option><option>United States</option><option>Ghana</option><option>South Africa</option><option>Other</option></select>
        <label class="check"><input type="checkbox" id="rTerms" required> <span>I agree to the Conditions of Sale, including the <span id="rPremium"></span>% buyer's premium.</span></label>
        <p class="form-error" id="rErr"></p>
        <button class="btn btn-dark block">Create Paddle</button>
      </form>
    </div>
    <div class="modal" id="bidModal" role="dialog" aria-modal="true" aria-labelledby="bidTitle">
      <div class="modal-box">
        <button type="button" class="icon-btn" data-modal-close aria-label="Close">${HG.ico.close}</button>
        <span class="eyebrow" id="bidLot"></span>
        <h3 id="bidTitle">Confirm Your Bid</h3>
        <div class="confirm-rows" id="bidRows"></div>
        <p class="muted small">Your bid is a binding commitment to buy if you win. If this is a maximum bid, we'll bid on your behalf only as much as needed to keep you in the lead.</p>
        <button class="btn btn-dark block" id="bidConfirm">Confirm Bid</button>
      </div>
    </div>`);
    document.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", () => b.closest(".modal").classList.remove("on")));
    document.querySelectorAll(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) m.classList.remove("on"); }));
  }

  /* runs then() once the visitor is signed in and registered (sends them to sign in first) */
  A.requireReg = (then) => {
    if (!HG.auth.user) { signIn(); return; }
    modals();
    if (A.reg()) {
      if (A.me.approved === false) { HG.toast("Your registration is waiting for approval. We'll email you once you can bid."); return; }
      return then();
    }
    const m = document.getElementById("regModal");
    document.getElementById("rName").value = (A.me && A.me.name) || HG.auth.user.name || "";
    document.getElementById("rPhone").value = (A.me && A.me.phone) || HG.auth.user.phone || "";
    document.getElementById("rPremium").textContent = Math.round(A.PREMIUM * 100);
    document.getElementById("rErr").textContent = "";
    m.classList.add("on");
    document.getElementById("rName").focus();
    document.getElementById("regForm").onsubmit = async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim();
      const btn = e.target.querySelector("button.btn");
      btn.disabled = true;
      try {
        const r = await HG.http("/api/v2/hg/auctions/register", { method: "POST",
          body: { full_name: v("rName"), phone: v("rPhone"), country: v("rCountry"), terms: document.getElementById("rTerms").checked } });
        A.me = r.me;
        m.classList.remove("on");
        HG.toast(r.message);
        document.dispatchEvent(new Event("hg:registered"));
        if (A.me.approved) then();
      } catch (x) { document.getElementById("rErr").textContent = x.message; }
      btn.disabled = false;
    };
  };

  A.confirmBid = (sale, lot, amount, done) => {
    A.requireReg(() => {
      const m = document.getElementById("bidModal"), pct = Math.round(A.premium(sale) * 100);
      document.getElementById("bidLot").textContent = `Lot ${lot.n} · ${sale.title}`;
      document.getElementById("bidRows").innerHTML = `
        <div><span>Your maximum bid</span><strong>${A.money(amount)}${A.ref(amount)}</strong></div>
        <div><span>Buyer's premium (${pct}%)</span><span>${A.money(amount * A.premium(sale))}</span></div>
        <div class="total"><span>Total if won at this price</span><strong>${A.money(A.withPremium(amount, sale))}${A.ref(A.withPremium(amount, sale))}</strong></div>
        <p class="muted small">${HG.currency === "NGN" ? "" : `Bids are placed in naira, the sale currency. ${HG.currency} amounts use the gallery's rate today. `}Plus delivery where it applies. Paddle ${esc(A.me.paddle)}.</p>`;
      m.classList.add("on");
      const btn = document.getElementById("bidConfirm");
      btn.disabled = false;
      btn.onclick = async () => {
        btn.disabled = true;
        const res = await A.placeBid(sale, lot, amount);
        m.classList.remove("on");
        done(res);
      };
    });
  };

  /* live updates: countdowns every second; bids and results from the server every few seconds.
     onChange receives { type: "room" | "outbid" | "won" | "closed" | "extended", sale, lot, text? }.
     opts.lot: [sale, lot] to also refresh that lot's bid history. Sale and lot objects are updated in place. */
  A.run = (onChange, opts = {}) => {
    setInterval(() => {
      document.querySelectorAll("[data-countdown]").forEach((el) => {
        const [sid, n] = el.dataset.countdown.split(":");
        const sale = HG.sale(sid), lot = A.lot(sale, n);
        if (!lot) return;
        const ms = lot.endsAt - A.now();
        el.textContent = A.fmt(ms);
        const box = el.closest(".closes, .countdown"); if (box) box.classList.toggle("urgent", ms > 0 && ms < 5 * MIN);
        if (ms <= 0 && !el.dataset.done) { el.dataset.done = 1; onChange && onChange({ type: "closed", sale, lot }); }
      });
    }, 1000);

    let busy = false;
    const poll = async () => {
      if (busy || document.hidden) return;
      busy = true;
      const before = {};
      HG.sales.forEach((s) => s.lots.forEach((l) => (before[A.key(s, l)] = { bids: l.bids, yours: l.yours, endsAt: l.endsAt, status: l.status })));
      try {
        await A.load();
        if (opts.lot) await A.loadLot(...opts.lot);
      } catch (e) { busy = false; return; }
      busy = false;
      const events = [];
      HG.sales.forEach((s) => s.lots.forEach((l) => {
        const b = before[A.key(s, l)];
        if (!b) return;
        if (b.yours === "leading" && l.yours === "outbid") events.push({ type: "outbid", sale: s, lot: l, text: `Outbid on Lot ${l.n}: ${l.title}. Current bid ${A.money(l.current)}.` });
        else if (b.yours !== "won" && l.yours === "won") events.push({ type: "won", sale: s, lot: l, text: `You won Lot ${l.n}: ${l.title}. Your invoice is ready to pay.` });
        else if (l.bids !== b.bids) events.push({ type: "room", sale: s, lot: l });
        else if (l.status !== b.status) events.push({ type: "closed", sale: s, lot: l });
        if (l.endsAt > b.endsAt && l.status !== "closed") events.push({ type: "extended", sale: s, lot: l, text: `Lot ${l.n} extended after a late bid.` });
      }));
      events.forEach((e) => e.text && HG.toast(e.text));
      if (onChange) events.forEach(onChange);
    };
    setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  };

  // terms written into the pages
  document.addEventListener("hg:ready", () => {
    document.querySelectorAll("[data-premium]").forEach((el) => (el.textContent = Math.round(A.PREMIUM * 100)));
    document.querySelectorAll("[data-pay-days]").forEach((el) => (el.textContent = A.PAY_DAYS));
  });

  document.addEventListener("click", async (e) => {
    const w = e.target.closest("[data-watch]");
    if (!w) return;
    e.preventDefault();
    const [sid, n] = w.dataset.watch.split(":");
    const sale = HG.sale(sid), lot = A.lot(sale, n);
    if (!lot) return;
    try {
      const on = await A.toggleWatch(sale, lot);
      document.querySelectorAll(`[data-watch="${w.dataset.watch}"]`).forEach((b) => b.classList.toggle("on", on));
      HG.toast(on ? `Watching Lot ${n}` : `Stopped watching Lot ${n}`);
      document.dispatchEvent(new CustomEvent("hg:watch", { detail: { sale, lot, on } }));
    } catch (x) { HG.toast(x.message); }
  });
})();
