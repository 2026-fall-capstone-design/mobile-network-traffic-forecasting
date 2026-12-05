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

/* Loose chapter landings for deliberate desktop wheel gestures. Native input
   retains priority: a new gesture immediately cancels the landing. */
(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 880px)");
  const nav = document.querySelector(".topbar");
  const chapters = [
    "#method","#about","#filters","#forecast-section","#research-grid","#metrics-section","#record-section","#faq"
  ].map(selector => document.querySelector(selector)).filter(Boolean);
  for (const chapter of chapters) {
    const seam=document.createElement("span");
    seam.className="chapter-seam";
    seam.setAttribute("aria-hidden","true");
    chapter.classList.add("journey-chapter");
    chapter.prepend(seam);
  }
  const protectedArea = [
    "input","select","textarea","button","summary","canvas","[contenteditable]",
    "[role=slider]","[role=listbox]",".table-scroll",".analysis-settings",".picker-panel",
    ".player",".forecast-replay",".data-details"
  ].join(",");
  const passive = {passive:true};
  const idleTime = 95;
  const staleTime = 800;
  let gesture = null;
  let assist = null;
  let timer = 0;
  let reportedY = scrollY;
  let precedingY = reportedY;
  let reportedAt = -Infinity;

  function clearGesture() {
    gesture = null;
    clearTimeout(timer);
    timer = 0;
  }

  function clearAssist() {
    if (!assist) return;
    cancelAnimationFrame(assist.frame);
    assist = null;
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
        document.querySelector(".picker-panel[data-open]")) return;

    const edge = (nav?.getBoundingClientRect().bottom || 0) + 4;
    const limit = Math.min(208, Math.max(105, Math.round(innerHeight * .235)));
    const maxTop = document.scrollingElement.scrollHeight-innerHeight;
    let target = null, best = Infinity;
    const fast = intent.lastDelta > 175;
    if (fast) return;
    for (const chapter of chapters) {
      if (!chapter.getClientRects().length) continue;
      const difference = chapter.getBoundingClientRect().top-edge;
      const forward = difference*intent.direction;
      // Generous approach, but almost no pullback after crossing a heading.
      if (forward < -24 || forward > limit || Math.abs(difference) < 4) continue;
      const score=Math.abs(difference)+(forward<0 ? 18 : 0);
      if (score>=best) continue;
      const ideal = scrollY+difference;
      if (ideal < 0 || ideal > maxTop) continue;
      target = ideal;
      best = score;
    }
    if (target === null) return;
    const start=scrollY;
    const duration=Math.min(525,300+Math.abs(target-start)*1.05);
    const landing={frame:0};
    assist=landing;
    function advance(t) {
      if (assist!==landing) return;
      if (document.querySelector(".picker-panel[data-open]")) {clearAssist();return;}
      const progress=Math.min(1,(t-now)/duration);
      // Quick initial handoff to a long, soft brake at the chapter edge.
      const ease=1-(1-progress)**3.5;
      scrollTo({top:start+(target-start)*ease,behavior:"instant"});
      if (progress<1) landing.frame=requestAnimationFrame(advance);
      else assist=null;
    }
    landing.frame=requestAnimationFrame(advance);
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
    const magnitude=Math.abs(event.deltaY)*(event.deltaMode===1 ? 16 : event.deltaMode===2 ? innerHeight : 1);
    const now = performance.now();
    if (!gesture || direction !== gesture.direction || now-gesture.lastWheel > staleTime) {
      // A passive wheel callback can arrive after the compositor has already
      // moved the viewport. Compare with the last reported document position.
      const start=scrollY!==reportedY ? reportedY : now-reportedAt<32 ? precedingY : reportedY;
      gesture = {direction,start,lastScroll:now,lastWheel:now,lastDelta:magnitude};
    } else {
      gesture.lastWheel = now;
      gesture.lastDelta = magnitude;
    }
    arm();
  },passive);

  // Covers momentum and browsers without scrollend. Each real scroll frame
  // extends the idle wait so trackpad inertia cannot compete with the assist.
  document.addEventListener("scroll",event => {
    if (event.target !== document) return;
    precedingY=reportedY;
    reportedY=scrollY;
    reportedAt=performance.now();
    if (gesture) {
      gesture.lastScroll=reportedAt;
      arm();
    }
  },passive);

  document.addEventListener("pointerdown",reset,{capture:true,passive:true});
  document.addEventListener("touchstart",reset,{capture:true,passive:true});
  document.addEventListener("keydown",reset,{capture:true,passive:true});
  document.addEventListener("visibilitychange",reset);
  addEventListener("hashchange",reset);
  reduced.addEventListener?.("change",reset);
  wide.addEventListener?.("change",reset);
})();
