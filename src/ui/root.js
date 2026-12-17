// Creates the one element we add to Claude's page: an invisible host whose
// "shadow root" holds all our UI. Claude's CSS can't reach inside it, and our
// CSS can't leak out, so neither side can break the other.
(() => {
  let host = null;
  let layer = null;

  function getLayer() {
    if (host && host.isConnected) return layer;

    host = document.createElement('chat-tags-root');
    host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = ChatTags.ui.styles;
    shadow.appendChild(style);

    layer = document.createElement('div');
    layer.className = 'layer';
    shadow.appendChild(layer);

    // Keep our keystrokes to ourselves, so typing a tag name doesn't trigger
    // Claude's keyboard shortcuts or jump into Claude's reply box.
    for (const type of ['keydown', 'keyup', 'keypress', 'input', 'beforeinput', 'paste', 'copy', 'cut']) {
      layer.addEventListener(type, (event) => event.stopPropagation());
    }

    // Outside <body>, so Claude's page code (which manages <body>) leaves it alone.
    document.documentElement.appendChild(host);
    return layer;
  }

  // True if an event happened inside our UI.
  function isOwnEvent(event) {
    return !!host && event.composedPath().includes(host);
  }

  ChatTags.ui.getLayer = getLayer;
  ChatTags.ui.isOwnEvent = isOwnEvent;
})();
