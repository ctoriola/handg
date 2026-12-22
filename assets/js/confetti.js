/* Hare & Grouse: Christmas confetti (order.html, once, when a free ticket has just been booked).
   HG.christmasConfetti() rains paper in Christmas colours, stars and snowflakes for a few seconds, then
   removes itself. It never blocks clicks, and doesn't run for people who ask for reduced motion. */
(function () {
  const HG = (window.HG = window.HG || {});
  HG.christmasConfetti = function (ms = 6000) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "hg-confetti";
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999";
    document.body.appendChild(canvas);
    let w, h;
    const size = () => {
      const r = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * r; canvas.height = h * r;
      ctx.setTransform(r, 0, 0, r, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const rnd = (a, b) => a + Math.random() * (b - a);
    const colours = ["#c8102e", "#e63946", "#0b6b34", "#2e9e5b", "#c9a45c", "#f2d28b"];
    const piece = () => {
      const kind = Math.random();
      return {
        kind: kind < 0.62 ? "paper" : kind < 0.8 ? "star" : "snow",
        x: rnd(0, w), y: rnd(-h * 0.7, 0), s: rnd(7, 13), vy: rnd(150, 320), sway: rnd(15, 45), phase: rnd(0, 6.3),
        turn: rnd(-3, 3), flip: rnd(3, 8), colour: colours[Math.floor(rnd(0, colours.length))]
      };
    };
    const pieces = Array.from({ length: Math.min(200, Math.round(w / 6) + 60) }, piece);

    const draw = (p, t) => {
      ctx.save();
      ctx.translate(p.x + Math.sin(t * 1.6 + p.phase) * p.sway, p.y);
      ctx.rotate(p.phase + t * p.turn);
      if (p.kind === "paper") {
        ctx.scale(1, Math.cos(t * p.flip + p.phase)); // tumbling
        ctx.fillStyle = p.colour;
        ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
      } else if (p.kind === "star") {
        ctx.fillStyle = "#d9ab45";
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? p.s * 0.35 : p.s * 0.8, a = (i * Math.PI) / 5;
          ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
        }
        ctx.fill();
      } else {
        // White with a green edge, so snowflakes show on the cream page.
        for (const [colour, width] of [["#7fa58c", 3], ["#ffffff", 1.4]]) {
          ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3, x = Math.cos(a), y = Math.sin(a), s = p.s * 0.85;
            ctx.moveTo(0, 0); ctx.lineTo(x * s, y * s);
            for (const b of [a - 0.6, a + 0.6]) { ctx.moveTo(x * s * 0.55, y * s * 0.55); ctx.lineTo(x * s * 0.55 + Math.cos(b) * s * 0.35, y * s * 0.55 + Math.sin(b) * s * 0.35); }
          }
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const began = performance.now();
    let last = began;
    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 1), t = (now - began) / 1000, over = now - began > ms;
      last = now;
      ctx.clearRect(0, 0, w, h);
      let left = 0;
      for (const p of pieces) {
        p.y += p.vy * dt;
        if (p.y > h + 20) { if (over) continue; p.y = -20; p.x = rnd(0, w); }
        if (over && p.y < 0) continue; // nothing new falls in after the time is up
        left++;
        draw(p, t);
      }
      if ((left || !over) && now - began < ms + 8000) requestAnimationFrame(frame);
      else { window.removeEventListener("resize", size); canvas.remove(); }
    };
    requestAnimationFrame(frame);
  };
})();
