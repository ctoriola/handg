/* Hare & Grouse: front-end connection point for the backend team.
 *
 * Every form on the site sends its data through HG.api.submit(type, data).
 * Types and their data are listed below. To connect a real backend, replace the body of
 * `send` (or set HG.api.endpoint) so it posts to your API and returns
 *   { ok: true, ref: "HG-...", paymentUrl?: "https://..." }
 * When `paymentUrl` is returned (ticket orders), the page sends the buyer there to pay.
 *
 *   artist_application  { name, artistName, email, phone, city, instagram, website, medium,
 *                         years, bio, statement, priceRange, interests[], images: File[], consent }
 *   curation_enquiry    { name, email, phone, company, spaceType, location, rooms, budget,
 *                         timeline, styles[], message, images: File[], consent }
 *   ticket_order        { event, items: [{ ticket, name, day, qty, unitPrice, total }],
 *                         total, currency: "NGN", buyer: { name, email, phone }, consent }
 *   event_feedback      { event, eventTitle, nights[], ticket, overall (1-5),
 *                         ratings: { music, art, food, atmosphere, entry, team, value } (1-5, only those rated),
 *                         recommend (0-10 or null), best, improve, dressed, artwork, artEnquiry,
 *                         heardFrom, again, instagram, photoConsent, name, email, updates, images: File[] }
 *                         Only "overall" is required; name and email are optional (anonymous feedback).
 *                         artEnquiry: true means a specialist should email them about "artwork".
 *
 * Until a backend is connected, submissions are kept only in this browser (localStorage
 * key "hg_submissions") so the forms can be tested end to end. Nothing is sent anywhere.
 */
(function () {
  const HG = (window.HG = window.HG || {});
  const PREFIX = { artist_application: "ART", curation_enquiry: "CUR", ticket_order: "TIX", event_feedback: "FBK" };
  const makeRef = (type) => "HG-" + (PREFIX[type] || "REQ") + "-" + Date.now().toString(36).toUpperCase().slice(-6);

  // Files can't be stored locally; keep their names and sizes for testing.
  const plain = (data) => JSON.parse(JSON.stringify(data, (k, v) =>
    v instanceof File ? { file: v.name, size: v.size, type: v.type } : v));

  HG.api = {
    // The backend's forms endpoint (backend.js). Data is sent as multipart/form-data.
    get endpoint() { return HG.backend && HG.backend.url ? "/api/v2/hg/forms" : null; },

    async send(type, data) {
      if (this.endpoint) {
        const body = new FormData();
        body.append("type", type);
        const json = {};
        Object.entries(data).forEach(([k, v]) => {
          if (Array.isArray(v) && v[0] instanceof File) v.forEach((f) => body.append(k + "[]", f));
          else if (!(Array.isArray(v) && !v.length && k === "images")) json[k] = v;
        });
        body.append("data", JSON.stringify(json));
        return HG.http(this.endpoint, { method: "POST", body, auth: false });
      }
      // No backend yet: keep a local copy so the flow can be tested.
      const ref = makeRef(type);
      try {
        const all = JSON.parse(localStorage.getItem("hg_submissions") || "[]");
        all.push({ ref, type, at: new Date().toISOString(), data: plain(data) });
        localStorage.setItem("hg_submissions", JSON.stringify(all.slice(-50)));
      } catch (e) {}
      console.warn("[HG.api] No backend connected; '" + type + "' kept in this browser only.", ref);
      await new Promise((r) => setTimeout(r, 500));
      return { ok: true, ref, local: true };
    },

    submit(type, data) { return this.send(type, data); }
  };

  /* ---------- shared form helpers ---------- */

  // Image picker with previews. Returns () => File[]
  HG.imagePicker = (input, thumbs, { max = 5, maxMB = 10 } = {}) => {
    let files = [];
    const draw = () => {
      thumbs.innerHTML = files.map((f, i) => `<figure><img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-i="${i}" aria-label="Remove ${f.name}">×</button></figure>`).join("");
    };
    input.addEventListener("change", () => {
      const add = [...input.files].filter((f) => f.type.startsWith("image/"));
      const big = add.filter((f) => f.size > maxMB * 1024 * 1024);
      files = files.concat(add.filter((f) => f.size <= maxMB * 1024 * 1024)).slice(0, max);
      if (big.length && HG.toast) HG.toast(`${big.length} image${big.length > 1 ? "s were" : " was"} over ${maxMB} MB and left out.`);
      input.value = "";
      draw();
    });
    thumbs.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-i]");
      if (b) { files.splice(+b.dataset.i, 1); draw(); }
    });
    return () => files.slice();
  };

  // Checks required fields, marks the invalid ones, returns true if the form is complete.
  HG.validate = (form) => {
    let ok = true, first = null;
    form.querySelectorAll(".field").forEach((f) => f.classList.remove("invalid"));
    form.querySelectorAll("[required]").forEach((el) => {
      const bad = el.type === "checkbox" ? !el.checked : !el.checkValidity() || !String(el.value).trim();
      if (bad) { ok = false; const f = el.closest(".field"); if (f) f.classList.add("invalid"); first = first || el; }
    });
    if (first) first.focus();
    return ok;
  };

  HG.formData = (form) => {
    const out = {};
    new FormData(form).forEach((v, k) => {
      if (v instanceof File) return;
      if (k.endsWith("[]")) (out[k.slice(0, -2)] = out[k.slice(0, -2)] || []).push(v);
      else out[k] = v;
    });
    return out;
  };

  // Replaces a form with a thank-you panel.
  HG.formDone = (form, { title, text, ref, local }) => {
    form.innerHTML = `<div class="form-done"><div class="seal">✓</div><h3>${title}</h3><p>${text}</p>
      <p>Your reference: <span class="ref">${ref}</span></p>
      ${local ? '<p class="small muted">Test mode: this site is not yet connected to the gallery\'s system, so this was saved in your browser only.</p>' : ""}</div>`;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  };
})();
