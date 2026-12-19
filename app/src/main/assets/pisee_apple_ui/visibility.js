(() => {
  "use strict";

  // Runs in the music page context, not the isolated extension context.
  // This only reduces page-level background-pause heuristics. Android and Gecko
  // still control process lifetime, audio focus, and the real media lifecycle.
  try {
    Object.defineProperty(Document.prototype, "hidden", {
      configurable: true,
      get: () => false
    });
  } catch (_) {
    // Some engine builds may expose a non-configurable property.
  }

  try {
    Object.defineProperty(Document.prototype, "visibilityState", {
      configurable: true,
      get: () => "visible"
    });
  } catch (_) {
    // Some engine builds may expose a non-configurable property.
  }

  document.addEventListener(
    "visibilitychange",
    (event) => event.stopImmediatePropagation(),
    true
  );
})();
