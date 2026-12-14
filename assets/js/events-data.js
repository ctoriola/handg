/* Hare & Grouse events: helpers. The events themselves come from Admin > Events.
   Prices are in naira (NGN). */
window.HG = window.HG || {};

// Filled from Admin > Events by backend.js (GET /api/v2/hg/events).
HG.events = [];

HG.event = (id) => HG.events.find((e) => e.id === id);
// Date of a night at its start time, in Abuja time (UTC+1)
HG.eventStart = (day, time = "17:00") => new Date(`${day}T${time}:00+01:00`);
HG.dayLabel = (day, opts = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(`${day}T12:00:00+01:00`).toLocaleDateString("en-GB", { ...opts, timeZone: "Africa/Lagos" });
// Naira amounts: exact naira, plus the visitor's chosen currency when it isn't NGN
HG.naira = (n) => "₦" + Math.round(n).toLocaleString("en-US");
HG.nairaAlt = (n) => (HG.currency && HG.currency !== "NGN" && HG.money ? "≈ " + HG.money(n / HG.rate("NGN")) : "");
