/* The four schematic loops touch no project data, chart, filter, or artwork outside Overview. */
(() => {
  const figure = document.querySelector("[data-workflow]");
  if (!figure || !("IntersectionObserver" in window)) return;
  const steps = [...figure.querySelectorAll(".wf-step")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new Set();

  function paint() {
    figure.toggleAttribute("data-wf-motion", !motion.matches);
    for (const step of steps) {
      if (!motion.matches && visible.has(step) && !document.hidden) {
        step.classList.add("has-entered", "is-visible");
      } else {
        step.classList.remove("is-visible");
      }
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const step = target.closest(".wf-step");
      if (isIntersecting) visible.add(step);
      else visible.delete(step);
    }
    paint();
  }, {threshold:.22});
  for (const step of steps) observer.observe(step.querySelector(".wf-stage"));
  motion.addEventListener?.("change", paint);
  document.addEventListener("visibilitychange", paint);
  paint();
})();
