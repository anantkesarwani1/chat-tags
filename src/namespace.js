// Shared namespace for all Chat Tags content scripts.
// Content scripts can't use `import`, so every file attaches its part to
// window.ChatTags. This file must be listed first in manifest.json.
(() => {
  if (window.ChatTags) return; // already set up on this page

  window.ChatTags = {
    adapters: {}, // one per supported site, e.g. adapters.claude
    ui: {},
    state: { chatId: null },

    // The extension API. Firefox provides `browser` (promise-based); Chrome
    // provides `chrome` (also promise-based in Manifest V3).
    get api() {
      return globalThis.browser || globalThis.chrome;
    },

    log(...args) {
      console.log('%c[ChatTags]', 'color:#c96442;font-weight:bold', ...args);
    },
    warn(...args) {
      console.warn('[ChatTags]', ...args);
    },
  };
})();
