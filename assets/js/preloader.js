/* Hare & Grouse: the logo preloader, on the first page of a visit only.
 *
 * Each page's <head> adds class "hg-pre" to <html> when this tab hasn't shown it yet
 * (sessionStorage "hg_pre"), and styles.css then covers the page in the video's cream.
 * This file (first thing in <body>, so the animation starts at once) puts the logo animation on top and removes it once the
 * animation has played (2.1 s) and the page's data is ready (app.js's hg:ready),
 * waiting at most 0.7 s longer for the data; after that the page shows its loading placeholders. A tap or key press skips it. Visitors who ask
 * for less motion, or for data saving, see the finished logo instead of the video.
 *
 * Plain older JavaScript on purpose, so it runs on every phone. If this file never runs,
 * styles.css fades the cover out on its own after 4.5 s.
 */
(function () {
  var html = document.documentElement;
  if (!/(^|\s)hg-pre(\s|$)/.test(html.className)) return;
  try { sessionStorage.setItem("hg_pre", "1"); } catch (e) {}
  // On a very slow connection this file can arrive after the cream cover has started to
  // fade (4.5 s): then skip the animation rather than show it over a page already seen.
  if (window.performance && performance.now && performance.now() > 4000) {
    html.className = html.className.replace(/\s*\bhg-pre\b/g, "");
    return;
  }

  var MAX_WAIT = 700;    // after the animation, wait this long at most for the data (then the page's loading placeholders take over)
  var STILL_MIN = 700;   // with the still logo, show it at least this long
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var still = reduce || saveData;

  var el = document.createElement("div");
  el.className = "hg-preloader";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = (still
    ? '<img src="assets/video/preloader-end.webp" alt="">'
    : '<video muted playsinline autoplay preload="auto">' +
        '<source src="assets/video/preloader.webm" type="video/webm">' +
        '<source src="assets/video/preloader.mp4" type="video/mp4"></video>') +
    '<span class="hg-pre-bar"><i></i></span>';
  document.body.appendChild(el);
  html.className += " hg-pre-ready"; // the cover in styles.css can go: this element takes over
  // next frame: start the progress line
  setTimeout(function () { el.className += " go"; }, 30);

  var video = el.querySelector("video");
  var ready = !!(window.HG && window.HG.ready);
  var played = false, gone = false, maxTimer = null;

  function finish() {
    if (gone) return;
    gone = true;
    el.className += " done";
    setTimeout(function () {
      el.className += " out";
      html.className = html.className.replace(/\s*\bhg-pre(-ready)?\b/g, "");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 800);
    }, 220);
  }
  function check() {
    if (played && ready) finish();
    else if (played && !maxTimer) maxTimer = setTimeout(finish, MAX_WAIT);
  }
  function showStill() {
    if (video && video.parentNode) {
      var img = document.createElement("img");
      img.src = "assets/video/preloader-end.webp";
      img.alt = "";
      video.parentNode.replaceChild(img, video);
      video = null;
    }
    setTimeout(function () { played = true; check(); }, STILL_MIN);
  }

  document.addEventListener("hg:ready", function () { ready = true; check(); });
  el.addEventListener("click", finish);
  document.addEventListener("keydown", function () { finish(); });

  if (!video) { showStill(); return; }
  video.addEventListener("ended", function () { played = true; check(); });
  video.addEventListener("error", showStill);
  var sources = video.getElementsByTagName("source"); // only the last one failing means no video at all
  sources[sources.length - 1].addEventListener("error", showStill);
  // If the animation hasn't started within 1.2 s (slow connection, autoplay blocked, e.g.
  // iPhone Low Power Mode), show the finished logo instead.
  setTimeout(function () { if (video && (video.paused || video.currentTime === 0) && !played) showStill(); }, 1200);
  var p = video.play && video.play();
  if (p && p["catch"]) p["catch"](function () { showStill(); });
})();
