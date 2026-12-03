/* A small typographic entrance for the two explanatory chapter headings.
   This typographic reveal has no scroll-position or analysis hooks. */
(() => {
  "use strict";
  if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const places = [
    { selector: "#method .method-intro", title: "h2", order: ".method-summary" },
    { selector: "#about .overview-intro", title: "h2", order: ".about-text" },
  ];
  const watched = new Map();
  const running = new Set();
  let observer = null;
  let initial = true;
  const initialHash = location.hash;
  const restored = Boolean(initialHash) || scrollY > 20;
  for (const place of places) {
    const chapter = document.querySelector(place.selector);
    if (chapter) watched.set(chapter, place);
  }

  const remember = (element, frames, ms, delay = 0) => {
    if (!element) return;
    const ease = "cubic-bezier(.21,.82,.23,1)";
    const effect = element.animate(frames, {duration:ms, delay, easing:ease, fill:"backwards"});
    running.add(effect);
    effect.onfinish = effect.oncancel = () => running.delete(effect);
  };

  function enter(chapter, place) {
    remember(chapter.querySelector(".eyebrow"), [
      {clipPath:"inset(0 72% 0 0)", opacity:.55}, {clipPath:"inset(0)", opacity:1}
    ], 480);
    remember(chapter.querySelector(place.title), [
      {clipPath:"inset(0 0 24% 0)", transform:"translateY(.22em)", opacity:.66},
      {clipPath:"inset(0)", transform:"none", opacity:1}
    ], 690, 35);
    remember(chapter.querySelector(place.order), [
      {opacity:.65, transform:"translateY(10px)"}, {opacity:1, transform:"none"}
    ], 520, 155);
  }

  function connect() {
    observer?.disconnect();
    observer = null;
    if (preference.matches) {
      for (const effect of running) effect.cancel();
      return;
    }
    observer = new IntersectionObserver((entries) => {
      for (const {target, isIntersecting, boundingClientRect} of entries) {
        if (!isIntersecting) continue;
        const place = watched.get(target);
        observer.unobserve(target);
        watched.delete(target);
        // Direct links and scroll restoration must not replay an above-fold entrance.
        const id = target.closest("section")?.id;
        if (!place || initialHash === `#${id}` ||
            (initial && (restored || boundingClientRect.top < innerHeight * .72))) continue;
        enter(target, place);
      }
      initial = false;
      if (!watched.size) observer?.disconnect();
    }, {rootMargin:"0px 0px -13% 0px", threshold:.07});
    for (const chapter of watched.keys()) observer.observe(chapter);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) for (const effect of running) effect.finish();
  });
  preference.addEventListener?.("change", connect);
  connect();
})();

/* Chapter-edge settling is a bounded desktop assist after native wheel idle.
   No scroll input is captured or reinterpreted. Touch and keyboard stay native. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 880px)");
  const nav = document.querySelector(".topbar");
  const chapters = [
    "#method","#about","#filters","#forecast-section","#research-grid","#metrics-section","#record-section","#faq"
  ].map(selector => document.querySelector(selector)).filter(Boolean);
  const protectedArea = [
    "input","select","textarea","button","summary","canvas","[contenteditable]",
    "[role=slider]","[role=listbox]",".table-scroll",".analysis-settings",".picker-panel",
    ".player",".forecast-replay",".data-details"
  ].join(",");
  const passive = {passive:true};
  const idleTime = 125;
  const staleTime = 800;
  let gesture = null;
  let assist = null;
  let timer = 0;

  function clearGesture() {
    gesture = null;
    clearTimeout(timer);
    timer = 0;
  }

  function clearAssist() {
    if (!assist) return;
    const isInFlight = Math.abs(scrollY-assist.target) > 1 && performance.now() < assist.expires;
    assist = null;
    // Stop only the assist we started; do not cancel native user scrolling.
    if (isInFlight) scrollTo({top:scrollY,behavior:"instant"});
  }

  function reset() {
    clearGesture();
    clearAssist();
  }

  function arm(delay = idleTime) {
    clearTimeout(timer);
    timer = setTimeout(settle,delay);
  }

  function settle() {
    const intent = gesture;
    if (!intent) return;
    const now = performance.now();
    const quiet = now - Math.max(intent.lastWheel,intent.lastScroll);
    if (quiet < idleTime) { arm(idleTime-quiet); return; }
    clearGesture();
    if (!wide.matches || reduced.matches || document.hidden ||
        now-intent.lastWheel > staleTime ||
        intent.direction*(scrollY-intent.start) < 7 ||
        document.activeElement?.closest(protectedArea) ||
        document.querySelector(".picker-panel[data-open]")) return;

    const edge = (nav?.getBoundingClientRect().bottom || 0) + 9;
    const limit = Math.min(85,Math.max(64,Math.round(innerHeight*.1)));
    const maxTop = document.scrollingElement.scrollHeight-innerHeight;
    let target = null, distance = limit+1;
    for (const chapter of chapters) {
      if (!chapter.getClientRects().length) continue;
      const difference = chapter.getBoundingClientRect().top-edge;
      const forward = difference*intent.direction;
      // Never pull back to an edge that the current gesture has already passed.
      if (forward < 8 || forward > limit || forward >= distance) continue;
      const ideal = scrollY+difference;
      if (ideal < 0 || ideal > maxTop) continue;
      target = ideal;
      distance = forward;
    }
    if (target === null) return;
    assist = {target,expires:now+550};
    scrollTo({top:target,behavior:"smooth"});
  }

  document.addEventListener("wheel",event => {
    if (!event.isTrusted) return;
    clearAssist();
    if (!wide.matches || reduced.matches || document.hidden || event.ctrlKey || event.shiftKey ||
        !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        event.target.closest?.(protectedArea) ||
        document.querySelector(".picker-panel[data-open]")) {
      clearGesture();
      return;
    }
    const direction = Math.sign(event.deltaY);
    const now = performance.now();
    if (!gesture || direction !== gesture.direction || now-gesture.lastWheel > staleTime) {
      gesture = {direction,start:scrollY,lastScroll:now,lastWheel:now};
    } else {
      gesture.lastWheel = now;
    }
    arm();
  },passive);

  // Covers momentum and browsers without scrollend. Each real scroll frame
  // extends the idle wait so trackpad inertia cannot compete with the assist.
  document.addEventListener("scroll",event => {
    if (event.target !== document || !gesture) return;
    gesture.lastScroll = performance.now();
    arm();
  },passive);

  document.addEventListener("scrollend",event => {
    if (event.target !== document) return;
    if (assist && Math.abs(scrollY-assist.target) <= 1) assist = null;
  },passive);

  document.addEventListener("pointerdown",reset,{capture:true,passive:true});
  document.addEventListener("touchstart",reset,{capture:true,passive:true});
  document.addEventListener("keydown",reset,{capture:true,passive:true});
  document.addEventListener("visibilitychange",reset);
  addEventListener("hashchange",reset);
  reduced.addEventListener?.("change",reset);
  wide.addEventListener?.("change",reset);
})();
