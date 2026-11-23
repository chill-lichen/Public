/* d1 v2 motion: subtle only.
   - Gentle smooth scroll (Lenis, lerp 0.1).
   - Each block fades in with an 8px rise, 550ms ease-out, once; siblings stagger by at most 60ms.
   - No parallax, no wipes, no split text. Hover states are colour-only (CSS).
   Without JS, or with prefers-reduced-motion, everything is visible and still. html.motion is set in <head>
   and removed after 2.5s if this file never runs. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove("motion"); return; }
  window.__dMotion = true;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);

  if (window.Lenis) {
    var lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  gsap.set(".reveal", { y: 8 });
  ST.batch(".reveal", {
    start: "top 92%", once: true,
    onEnter: function (batch) { gsap.to(batch, { opacity: 1, y: 0, duration: 0.55, ease: "power2.out", stagger: 0.06, overwrite: true }); }
  });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
})();
