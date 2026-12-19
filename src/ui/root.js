// Creates the one element we add to Claude's page: an invisible host whose
// "shadow root" holds all our UI. Claude's CSS can't reach inside it, and our
// CSS can't leak out, so neither side can break the other.
(() => {
  let host = null;
  let layer = null;
  let hostAttributes = {};
  let getInterfaceFont = () => getComputedStyle(document.body).fontFamily;

  // Some sites need a marker on our element to leave our typing alone.
  function init(adapter) {
    hostAttributes = adapter.hostAttributes || {};
    if (adapter.getInterfaceFont) getInterfaceFont = adapter.getInterfaceFont;
  }

  function getLayer() {
    if (host && host.isConnected) return layer;

    host = document.createElement('chat-tags-root');
    host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;';
    for (const [name, value] of Object.entries(hostAttributes)) host.setAttribute(name, value);
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = ChatTags.ui.styles;
    shadow.appendChild(style);

    layer = document.createElement('div');
    layer.className = 'layer';
    shadow.appendChild(layer);

    // Keep our keystrokes to ourselves, so typing a tag name doesn't trigger
    // the site's shortcuts or jump into its reply box. Listeners the site put on
    // the whole window still run before this, see hostAttributes.
    for (const type of ['keydown', 'keyup', 'keypress', 'input', 'beforeinput', 'paste', 'copy', 'cut']) {
      layer.addEventListener(type, (event) => event.stopPropagation());
    }

    // Outside <body>, so Claude's page code (which manages <body>) leaves it alone.
    document.documentElement.appendChild(host);

    // Match the page's theme. Claude has its own light/dark setting that can
    // differ from the computer's, so we look at the colour the page actually
    // shows instead of asking the system. Re-checked every second because the
    // user can switch Claude's theme at any time.
    updateTheme();
    if (!themeTimer) themeTimer = setInterval(updateTheme, 1000);
    return layer;
  }

  let themeTimer = null;

  function updateTheme() {
    if (!layer) return;
    layer.classList.toggle('dark', pageLooksDark());
    // Use the page's own interface font for our buttons, so they blend in.
    if (document.body) layer.style.setProperty('--ct-ui-font', getInterfaceFont());
  }

  function pageLooksDark() {
    for (const element of [document.body, document.documentElement]) {
      if (!element) continue;
      const rgba = getComputedStyle(element).backgroundColor.match(/[\d.]+/g);
      if (!rgba || (rgba.length === 4 && Number(rgba[3]) === 0)) continue; // transparent
      const [r, g, b] = rgba.map(Number);
      return 0.299 * r + 0.587 * g + 0.114 * b < 128; // perceived brightness
    }
    // No background colour set anywhere: the browser shows white.
    return false;
  }

  // True if an event happened inside our UI.
  function isOwnEvent(event) {
    return !!host && event.composedPath().includes(host);
  }

  ChatTags.ui.initRoot = init;
  ChatTags.ui.getLayer = getLayer;
  ChatTags.ui.isOwnEvent = isOwnEvent;
})();
