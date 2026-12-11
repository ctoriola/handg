/* Hare & Grouse events. Prices are in naira (NGN).
   PLACEHOLDER PRICES AND PERKS: confirm with the gallery before launch. */
window.HG = window.HG || {};

HG.events = [
  {
    id: "night-in-1960",
    title: "A Night in 1960",
    presenter: "Hare and Grouse presents",
    poster: "event-night-in-1960.jpg",
    // Each night starts at 5 pm West Africa Time (UTC+1)
    days: ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"],
    startTime: "17:00",
    venue: "Hare & Grouse",
    address: "14B Accra Street, Wuse Zone 5, Abuja",
    summary: "Four nights in the year Nigeria became independent. Highlife and juju under the lights, art in gilded frames, agbada, iro and gele, good food and better conversation in the gallery courtyard.",
    tickets: [
      { id: "regular-day", name: "Regular Day Pass", tier: "Regular", days: 1, price: 15000,
        desc: "Entry for one night of your choice.",
        perks: ["Entry from 5 pm", "The exhibition", "Live music and performances"] },
      { id: "vip-day", name: "VIP Day Pass", tier: "VIP", days: 1, price: 50000,
        desc: "One night of your choice, the VIP way.",
        perks: ["Priority entry", "Reserved seating", "Welcome drink", "Meet the artists"] },
      { id: "regular-4day", name: "Regular 4-Day Pass", tier: "Regular", days: 4, price: 50000,
        desc: "Entry for all four nights, 19 to 22 December.",
        perks: ["All four nights", "The exhibition", "Live music and performances"] },
      { id: "vip-4day", name: "VIP 4-Day Pass", tier: "VIP", days: 4, price: 160000,
        desc: "All four nights, the VIP way.",
        perks: ["All four nights", "Priority entry", "Reserved seating", "Welcome drink each night", "Meet the artists"] }
    ]
  }
];

HG.event = (id) => HG.events.find((e) => e.id === id);
// Date of a night at its start time, in Abuja time (UTC+1)
HG.eventStart = (day, time = "17:00") => new Date(`${day}T${time}:00+01:00`);
HG.dayLabel = (day, opts = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00+01:00`).toLocaleDateString("en-GB", { ...opts, timeZone: "Africa/Lagos" });
// Naira amounts: exact naira, plus the visitor's chosen currency when it isn't NGN
HG.naira = (n) => "₦" + Math.round(n).toLocaleString("en-US");
HG.nairaAlt = (n) => (HG.currency && HG.currency !== "NGN" && HG.money ? "≈ " + HG.money(n / HG.rate("NGN")) : "");
