/**
 * Hare & Grouse: event feedback → Google Sheet
 *
 * Receives each response from hareandgrouse.com/feedback.html and:
 *   1. adds it as a row on the "Responses" tab of the Google Sheet this script belongs to,
 *   2. saves any photos to a private Google Drive folder and links them in the row,
 *   3. emails NOTIFY_EMAIL with a short summary (optional).
 *
 * Setup: see "Hare-and-Grouse-Feedback-Setup-Guide.pdf" in this folder.
 * After changing this file in Apps Script: Deploy > Manage deployments > Edit (pencil) >
 * Version: New version > Deploy. The web app URL stays the same.
 */

const CONFIG = {
  // Where to send a short email for each new response, e.g. "you@gmail.com". Leave "" for no emails.
  NOTIFY_EMAIL: "",
  // Only email when someone asks a specialist to contact them about a work. true or false.
  EMAIL_ONLY_ART_ENQUIRIES: false,
  // Tab in the Google Sheet that holds the responses (created if missing).
  SHEET_NAME: "Responses",
  // Google Drive folder for guests' photos (created in your Drive if missing).
  PHOTO_FOLDER_NAME: "Hare & Grouse event feedback photos",
};

const ASPECTS = [
  ["music", "Music"], ["art", "Art on show"], ["food", "Food & drinks"], ["atmosphere", "Atmosphere"],
  ["entry", "Tickets & entry"], ["team", "Team"], ["value", "Value"],
];

const HEADERS = [
  "Received", "Reference", "Event", "Nights", "Ticket", "Overall (1-5)",
  ...ASPECTS.map(([, label]) => label + " (1-5)"),
  "Recommend (0-10)", "Best part", "Could do better", "Dressed the part", "Artwork that caught their eye",
  "Wants specialist to contact them", "Heard about it from", "Would come again", "Instagram",
  "May share photos", "Photos", "Name", "Email", "Wants event updates", "Sent from",
];

/** The website sends each response here. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.website) return json({ ok: true, ref: "HG-FBK-000000" }); // spam trap filled in: ignore quietly
    const overall = Number(d.overall);
    if (!(overall >= 1 && overall <= 5)) return json({ ok: false, error: "Please choose an overall rating (1 to 5 stars)." });

    const ref = "HG-FBK-" + Date.now().toString(36).toUpperCase().slice(-6);
    const photoLinks = savePhotos(d.photos, ref);
    const r = d.ratings || {};
    const yes = (v) => (v ? "Yes" : "");

    sheet().appendRow([
      new Date(), ref, text(d.eventTitle || d.event), list(d.nights).map(night).join(", "), text(d.ticket), overall,
      ...ASPECTS.map(([key]) => score(r[key], 1, 5)),
      score(d.recommend, 0, 10), text(d.best, 1500), text(d.improve, 1500), text(d.dressed), text(d.artwork, 200),
      yes(d.artEnquiry), text(d.heardFrom), text(d.again), text(d.instagram, 60),
      yes(d.photoConsent), photoLinks.join("\n"), text(d.name, 120), text(d.email, 160), yes(d.updates), text(d.page, 300),
    ]);

    notify(d, ref, photoLinks);
    return json({ ok: true, ref: ref });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: "We couldn't save your feedback. Please try again." });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app URL in a browser shows this, so you can check it is live. */
function doGet() {
  return json({ ok: true, message: "Hare & Grouse feedback is connected. Responses go to: " + SpreadsheetApp.getActiveSpreadsheet().getName() });
}

/** Run once from the editor (Run ▶ setup) to create the Responses tab and approve access. */
function setup() {
  sheet();
  photoFolder();
  console.log("Ready. Responses tab and photo folder are set up.");
}

// ---------- helpers ----------

function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sh) sh = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold").setBackground("#031706").setFontColor("#CD9A49");
    sh.setColumnWidth(1, 150);
  }
  return sh;
}

function photoFolder() {
  const found = DriveApp.getFoldersByName(CONFIG.PHOTO_FOLDER_NAME);
  return found.hasNext() ? found.next() : DriveApp.createFolder(CONFIG.PHOTO_FOLDER_NAME);
}

// Saves up to 5 photos (sent as base64 JPEG) and returns their Drive links. Files stay private.
function savePhotos(photos, ref) {
  const items = list(photos).slice(0, 5).filter((p) => p && typeof p.data === "string" && p.data.length < 8000000);
  if (!items.length) return [];
  const folder = photoFolder();
  return items.map((p, i) => {
    const type = /^image\/(jpeg|png|webp|heic)$/.test(p.type) ? p.type : "image/jpeg";
    const blob = Utilities.newBlob(Utilities.base64Decode(p.data), type, ref + "-" + (i + 1) + ".jpg");
    return folder.createFile(blob).getUrl();
  });
}

function notify(d, ref, photoLinks) {
  if (!CONFIG.NOTIFY_EMAIL) return;
  if (CONFIG.EMAIL_ONLY_ART_ENQUIRIES && !d.artEnquiry) return;
  const stars = "★".repeat(Number(d.overall)) + "☆".repeat(5 - Number(d.overall));
  const t = (v, max) => (v === null || v === undefined ? "" : String(v).trim().slice(0, max || 100)); // as typed, for email
  const subject = (d.artEnquiry ? "Art enquiry + feedback: " : "New feedback: ") + stars + " " + t(d.eventTitle || "event");
  const lines = [
    "Reference: " + ref,
    "Overall: " + stars + " (" + d.overall + "/5)",
    d.recommend !== null && d.recommend !== undefined && d.recommend !== "" ? "Would recommend: " + d.recommend + "/10" : "",
    d.best ? "\nBest part:\n" + t(d.best, 1500) : "",
    d.improve ? "\nCould do better:\n" + t(d.improve, 1500) : "",
    d.artwork ? "\nArtwork that caught their eye: " + t(d.artwork, 200) + (d.artEnquiry ? "  (WANTS A SPECIALIST TO CONTACT THEM)" : "") : "",
    d.instagram ? "Instagram: " + t(d.instagram, 60) : "",
    d.name || d.email ? "\nFrom: " + [t(d.name, 120), t(d.email, 160)].filter(String).join(", ") : "\nFrom: anonymous",
    photoLinks.length ? "\nPhotos:\n" + photoLinks.join("\n") : "",
    "\nAll responses: " + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
  ].filter(String);
  const mail = { to: CONFIG.NOTIFY_EMAIL, subject: subject, body: lines.join("\n") };
  if (isEmail(d.email)) mail.replyTo = d.email; // reply goes straight to the guest
  MailApp.sendEmail(mail);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Plain text, trimmed and length-limited. A leading = + - @ is escaped so a cell can never run as a formula.
function text(v, max) {
  let s = v === null || v === undefined ? "" : String(v).trim().slice(0, max || 100);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function score(v, min, max) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : "";
}

function list(v) { return Array.isArray(v) ? v : []; }

// "2026-12-19" → "Sat 19 Dec"
function night(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day));
  if (!m) return text(day, 20);
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  return Utilities.formatDate(dt, "Africa/Lagos", "EEE d MMM");
}

function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "")); }
