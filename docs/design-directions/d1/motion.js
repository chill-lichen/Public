/* d1 motion. Progressive enhancement:
   - Without JS, or with prefers-reduced-motion, everything is visible and still (the canvas draws one frame).
   - html.motion is set by an inline script in <head> and removed after 2.5s if this file never runs. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  viz(reduce);
  if (reduce) return;
  marquee();

  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove("motion"); return; }
  window.__dMotion = true;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);

  // Smooth scroll (Lenis) driven by GSAP's ticker so ScrollTrigger stays in sync.
  if (window.Lenis) {
    var lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on("scroll", ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function () { var el = document.querySelector(a.getAttribute("href")); if (el) lenis.scrollTo(el, { immediate: true }); });
    });
  }

  // Headlines: split into words (keeping <em> and non-breaking spaces), then rise line by line.
  function split(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/([ \n\t]+)/).forEach(function (tok) {
        if (!tok) return;
        if (/^[ \n\t]+$/.test(tok)) { frag.appendChild(document.createTextNode(" ")); return; }
        var w = document.createElement("span"), wi = document.createElement("span");
        w.className = "w"; wi.className = "wi"; wi.textContent = tok; w.appendChild(wi); frag.appendChild(w);
      });
      node.parentNode.replaceChild(frag, node);
    });
    var words = el.querySelectorAll(".wi"), top = null, line = -1;
    words.forEach(function (wi) {
      var y = Math.round(wi.parentNode.offsetTop);
      if (top === null || Math.abs(y - top) > 4) { line++; top = y; }
      wi.dataset.line = line;
    });
    el.style.visibility = "visible";
    return words;
  }
  function rise(words, delay) {
    return gsap.from(words, {
      yPercent: 110, duration: 1.05, ease: "expo.out",
      delay: function (i, t) { return (delay || 0) + Number(t.dataset.line) * 0.09 + (i % 12) * 0.012; }
    });
  }
  document.querySelectorAll("[data-split]").forEach(function (el, i) {
    var words = split(el);
    if (i === 0 && el.closest(".hero")) { rise(words, 0.15); return; }
    gsap.set(words, { yPercent: 110 });
    ST.create({ trigger: el, start: "top 86%", once: true, onEnter: function () { gsap.set(words, { yPercent: 0 }); rise(words); } });
  });

  // Tiles and blocks: batched fade-and-rise as they enter.
  // Photo frames wipe up into place instead of fading.
  document.querySelectorAll(".photo.reveal").forEach(function (el) {
    ST.create({ trigger: el, start: "top 88%", once: true, onEnter: function () {
      gsap.to(el, { clipPath: "inset(0% 0 0 0)", duration: 1.25, ease: "expo.inOut" });
    } });
  });
  gsap.set(".reveal:not(.photo)", { y: 28 });
  ST.batch(".reveal:not(.photo)", {
    start: "top 90%", once: true,
    onEnter: function (batch) { gsap.to(batch, { opacity: 1, y: 0, duration: 0.95, ease: "power3.out", stagger: 0.09, delay: batch[0].closest(".hero") ? 0.45 : 0 }); }
  });

  // Quiet depth: the hero headline drifts up as you leave it; the footer wordmark slides into place.
  gsap.to(".hero .display", { yPercent: -10, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  gsap.from(".wordmark", { yPercent: 45, opacity: 0.4, ease: "none", scrollTrigger: { trigger: ".wordmark", start: "top bottom", end: "max", scrub: true } });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });

  // ---------------------------------------------------------------- marquee
  function marquee() {
    var box = document.querySelector(".marquee"), ul = box && box.querySelector(".ticker");
    if (!ul) return;
    var items = Array.prototype.slice.call(ul.children);
    function clone(li) { var c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); return c; }
    box.classList.add("is-on");
    // Fill one half wider than the viewport, then repeat it once so translateX(-50%) loops seamlessly.
    var guard = 0;
    while (ul.scrollWidth < window.innerWidth * 1.1 && guard++ < 12) items.forEach(function (li) { ul.appendChild(clone(li)); });
    Array.prototype.slice.call(ul.children).forEach(function (li) { ul.appendChild(clone(li)); });
  }

  // ---------------------------------------------------------------- hero data grid (canvas)
  function viz(still) {
    var canvas = document.querySelector("[data-viz]");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d"), cs = getComputedStyle(root);
    var A = cs.getPropertyValue("--viz-a").trim() || "#161513", B = cs.getPropertyValue("--viz-b").trim() || "#ff5a1f";
    var W = 0, H = 0, dpr = 1, cell = 16, gap = 4, cols = 0, rows = 0, raf = 0, visible = true, last = 0;
    function size() {
      var r = canvas.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.floor((W - 24) / (cell + gap)); rows = Math.floor((H - 72) / (cell + gap));
    }
    function field(x, y, t) {
      return (Math.sin(x * 0.42 + t * 0.9) + Math.sin(y * 0.33 - t * 0.55) + Math.sin((x + y) * 0.21 + t * 0.35)) / 3;
    }
    function draw(t) {
      ctx.clearRect(0, 0, W, H);
      var ox = (W - (cols * (cell + gap) - gap)) / 2, oy = 24, avg = [];
      for (var x = 0; x < cols; x++) {
        var sum = 0;
        for (var y = 0; y < rows; y++) {
          var v = field(x, y, t), px = ox + x * (cell + gap), py = oy + y * (cell + gap);
          sum += v;
          // Every cell is drawn: a quiet heatmap whose hottest cells turn orange.
          var u = (v + 1) / 2, k = cell * (0.28 + u * 0.72);
          ctx.globalAlpha = v > 0.74 ? 1 : 0.06 + u * u * 0.78; ctx.fillStyle = v > 0.74 ? B : A;
          ctx.fillRect(px + (cell - k) / 2, py + (cell - k) / 2, k, k);
        }
        avg.push(sum / rows);
      }
      // A thin trend line along the base, read from the column averages.
      var base = H - 22, amp = 22;
      ctx.globalAlpha = 1; ctx.strokeStyle = B; ctx.lineWidth = 1.5; ctx.beginPath();
      avg.forEach(function (a, i) { var px = ox + i * (cell + gap) + cell / 2, py = base - a * amp; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.strokeStyle = A; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ox, base + amp * 0.9); ctx.lineTo(W - ox, base + amp * 0.9); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function loop(ts) {
      raf = 0;
      if (!visible) return;
      if (ts - last > 33) { draw(ts / 1000 * 0.6); last = ts; }
      raf = requestAnimationFrame(loop);
    }
    size(); draw(1.2);
    window.addEventListener("resize", function () { size(); draw(last / 1000 * 0.6 || 1.2); });
    if (still) return;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(canvas);
    }
    raf = requestAnimationFrame(loop);
  }
})();
