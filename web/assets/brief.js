/* Repeating, presentation-only schematics. No project data is read here. */
(() => {
  "use strict";
  const plate = document.querySelector("[data-brief]");
  if (!plate || !("IntersectionObserver" in window)) return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const split = matchMedia("(max-width:640px)");
  const stages = [...plate.querySelectorAll(".brief-stage")];
  const visible = new Set();
  let observer;

  function reflect() {
    plate.toggleAttribute("data-brief-motion", !motion.matches);
    for (const stage of stages) {
      const running = visible.has(stage) && !motion.matches && !document.hidden;
      stage.classList.toggle("is-visible", running);
      if (running) stage.classList.add("has-entered");
    }
  }

  function watch() {
    observer?.disconnect();
    visible.clear();
    for (const stage of stages) stage.classList.remove("has-entered");
    reflect();
    if (motion.matches) return;
    observer = new IntersectionObserver(entries => {
      for (const {isIntersecting, intersectionRatio, target} of entries) {
        for (const stage of target === plate ? stages : [target]) {
          if (isIntersecting && intersectionRatio >= .18) visible.add(stage);
          else visible.delete(stage);
        }
      }
      reflect();
    }, {threshold:[0,.18]});
    (split.matches ? stages : [plate]).forEach(node => observer.observe(node));
  }

  motion.addEventListener("change", watch);
  split.addEventListener("change", watch);
  document.addEventListener("visibilitychange", reflect);
  watch();
})();
