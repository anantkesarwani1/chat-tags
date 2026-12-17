// Detects when the page's URL changes.
// claude.ai is a single-page app: switching chats changes the URL without
// reloading the page, so our script keeps running and must notice the change.
(() => {
  ChatTags.navigation = {
    // Calls onChange(url) once now, then every time the URL changes.
    watch(onChange) {
      let lastHref = null;

      const check = () => {
        if (location.href === lastHref) return;
        lastHref = location.href;
        onChange(new URL(location.href));
      };

      check();

      // Instant notification where Chrome supports it...
      if (window.navigation) window.navigation.addEventListener('navigatesuccess', check);
      window.addEventListener('popstate', check);
      // ...plus a cheap safety net in case a change slips past the events.
      setInterval(check, 500);
    },
  };
})();
