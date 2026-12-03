/* Play the shared rule once, without animating or moving the published record. */
(() => {
  "use strict";
  const record = document.querySelector("[data-record-entrance]");
  if (!record || !("IntersectionObserver" in window)) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches) return;
  const rule = record.querySelector(".record-rule");
  const title = record.querySelector("#record-title");
  if (!rule || !title) return;
  let cleanup;
  function finish() {
    record.classList.remove("is-registering");
    clearTimeout(cleanup);
    rule.removeEventListener("animationend", onEnd);
  }
  function onEnd(event) {
    if (event.animationName === "record-rule-travel") finish();
  }
  const watcher = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || entry.intersectionRatio < .65 || motion.matches) return;
    record.classList.add("is-registering");
    rule.addEventListener("animationend",onEnd);
    cleanup = setTimeout(finish, 2050);
    watcher.disconnect();
  }, {rootMargin:"-8% 0px -12% 0px",threshold:.65});
  motion.addEventListener("change", () => {
    if (motion.matches) finish();
  });
  watcher.observe(title);
})();
