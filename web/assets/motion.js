/* Signal Atlas presentation layer. No fetches, chart mutations or control-state writes. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const curve = "cubic-bezier(.22, 1, .36, 1)";
  const query = (selector) => document.querySelector(selector);
  const stage = query(".signal-stage");
  const art = query(".signal-art");
  const band = query(".story-band");
  const nav = Array.from(document.querySelectorAll(".nav a[href^='#']"), (link) => ({
    link,
    section: link.hash === "#forecast-section" ? query("#filters") : document.getElementById(link.hash.slice(1)),
  })).filter((item) => item.section);
  const masthead = query(".topbar");
  let active;
  let scrollFrame = 0;
  let pointerFrame = 0;
  let pointer;
  const running = new Set();

  function move(node, frames, duration, delay = 0) {
    if (!node || reduce.matches || typeof node.animate !== "function") return;
    const animation = node.animate(frames, {duration, delay, easing: curve, fill: delay ? "backwards" : "none"});
    running.add(animation);
    const cleanup = () => running.delete(animation);
    animation.addEventListener("finish", cleanup, {once:true});
    animation.addEventListener("cancel", cleanup, {once:true});
    return animation;
  }

  function onScroll() {
    scrollFrame = 0;
    const line = Math.max((masthead?.offsetHeight || 0) + 28, innerHeight * .36);
    let nextActive = null;
    for (const item of nav) {
      if (item.section.getClientRects().length && item.section.getBoundingClientRect().top <= line) {
        nextActive = item.link;
      }
    }
    let progress;
    if (band && !reduce.matches) {
      const box = band.getBoundingClientRect();
      progress = Math.max(0, Math.min(1, (innerHeight * .93 - box.top) / (innerHeight * .49)));
    }
    if (nextActive !== active) {
      if (active) active.removeAttribute("aria-current");
      if (nextActive) nextActive.setAttribute("aria-current", "location");
      active = nextActive;
    }
    if (progress !== undefined) {
      const value = progress.toFixed(3);
      if (band.style.getPropertyValue("--story-progress") !== value) band.style.setProperty("--story-progress", value);
    }
  }
  function scheduleScroll() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(onScroll);
  }

  if (!reduce.matches && scrollY < 10 && !location.hash) {
    Array.from(document.querySelectorAll(".title-motion")).forEach((line, i) => {
      move(line, [{transform:"translateY(111%)"}, {transform:"none"}], 660, 40 + i * 125);
    });
    move(query(".hero-figure"), [{opacity:.45, transform:"translateY(14px)"}, {opacity:1, transform:"none"}], 550, 145);
  }

  if ("IntersectionObserver" in window) {
    const inView = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target;
        inView.unobserve(node);
        if (reduce.matches) continue;
        if (node === stage) {
          stage.classList.add("is-sending");
        } else if (node.classList.contains("chart-wrap")) {
          // Reveal the painted canvas, never replace or animate its data points.
          move(node, [{clipPath:"inset(0 73% 0 0)"}, {clipPath:"inset(0 0 0 0)"}], 620);
        } else if (node.classList.contains("overview-visual")) {
          move(node, [
            {clipPath:"inset(6% 6% 12% 6% round 5px)", transform:"translateY(15px)"},
            {clipPath:"inset(0 0 0 0 round 5px)", transform:"none"},
          ], 740);
        } else {
          move(node, [{opacity:.72, transform:"translateY(12px)"}, {opacity:1, transform:"none"}], 540);
        }
      }
    }, {threshold:.17});
    for (const node of document.querySelectorAll(".signal-stage,.overview-visual,.section-head,.chart-wrap,.method-figure")) {
      inView.observe(node);
    }
  }

  function resetPointer() {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    pointer = null;
    for (const key of ["--signal-x","--signal-y","--signal-zoom"]) art?.style.removeProperty(key);
  }
  if (stage && art) {
    stage.addEventListener("pointermove", (event) => {
      if (reduce.matches || !finePointer.matches || event.pointerType === "touch") return;
      pointer = {x: event.clientX, y: event.clientY};
      if (!pointerFrame) pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        const box = stage.getBoundingClientRect();
        const x = ((pointer.x - box.left) / box.width - .5) * 11;
        const y = ((pointer.y - box.top) / box.height - .5) * 8;
        art.style.setProperty("--signal-x", x.toFixed(2) + "px");
        art.style.setProperty("--signal-y", y.toFixed(2) + "px");
        art.style.setProperty("--signal-zoom", "1.027");
      });
    }, {passive:true});
    stage.addEventListener("pointerleave", resetPointer);
    stage.addEventListener("pointercancel", resetPointer);
  }

  const caption = query("#chart-caption");
  const scope = query("#metric-scope");
  const forecastPanel = query(".chart-panel");
  const metricsStrip = query("#kpis");
  function acknowledge(target) {
    move(target, [
      {outline:"2px solid rgba(47, 99, 62, .45)", outlineOffset:"2px"},
      {outline:"2px solid rgba(47, 99, 62, 0)", outlineOffset:"6px"},
    ], 430);
  }
  if ("MutationObserver" in window && caption && scope) {
    const observeText = (node, target) => {
      let previous = node.textContent;
      const onChange = new MutationObserver(() => {
        const current = node.textContent;
        if (previous && current && previous !== current && target?.getBoundingClientRect().top < innerHeight) {
          acknowledge(target);
        }
        previous = current;
      });
      onChange.observe(node, {childList:true, characterData:true, subtree:true});
    };
    observeText(caption, forecastPanel);
    observeText(scope, metricsStrip);
  }

  // Ensure faster-than-animation clicks and keyboard navigation remain usable.
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".chart-panel,.metric-chart,.hero")) return;
    for (const animation of running) {
      const el = animation.effect?.target;
      if (el?.contains(event.target) || event.target.closest(".hero")?.contains(el)) animation.cancel();
    }
  }, {passive:true});
  reduce.addEventListener?.("change", () => {
    if (reduce.matches) {
      for (const animation of running) animation.cancel();
      stage?.classList.remove("is-sending");
      resetPointer();
      band?.style.removeProperty("--story-progress");
    }
    scheduleScroll();
  });
  addEventListener("scroll", scheduleScroll, {passive:true});
  addEventListener("resize", scheduleScroll, {passive:true});
  addEventListener("load", scheduleScroll, {once:true});
  scheduleScroll();
})();
