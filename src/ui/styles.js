// CSS for everything inside our shadow root. It lives in a JS string because
// stylesheets listed in manifest.json don't reach inside a shadow root.
(() => {
  ChatTags.ui.styles = `
    :host { all: initial; }

    .layer {
      --ct-bg: #ffffff;
      --ct-fg: #1f1e1d;
      --ct-muted: #73726c;
      --ct-border: rgba(31, 30, 29, 0.14);
      --ct-shadow: 0 6px 24px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.08);
      --ct-button-bg: #1f1e1d;
      --ct-button-fg: #ffffff;
      --ct-pending: rgba(120, 120, 120, 0.28);
      --ct-hover: rgba(31, 30, 29, 0.06);
      --ct-link: #2563eb;
      --ct-code-bg: #f4f3ef;
      --ct-code-comment: #6b6860;
      --ct-code-string: #1a7f37;
      --ct-code-keyword: #8250df;
      --ct-code-number: #b35900;
      --ct-code-function: #0550ae;
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: var(--ct-fg);
    }
    /* root.js adds "dark" when the page itself looks dark (Claude's own theme). */
    .layer.dark {
      /* Measured from Claude's own dark popup ("Reply / Read aloud"): #111111
         with a #292929 edge, on a #191919 page. */
      --ct-bg: #111111;
      --ct-fg: #f5f4ef;
      --ct-muted: #a6a39a;
      --ct-border: rgba(255, 255, 255, 0.1);
      --ct-shadow: 0 6px 24px rgba(0, 0, 0, 0.45), 0 1px 3px rgba(0, 0, 0, 0.3);
      --ct-button-bg: #f5f4ef;
      --ct-button-fg: #1f1e1d;
      --ct-pending: rgba(200, 200, 200, 0.2);
      --ct-hover: rgba(255, 255, 255, 0.08);
      --ct-link: #8ab4f8;
      --ct-code-bg: #242424;
      --ct-code-comment: #a3a09a;
      --ct-code-string: #8bd49c;
      --ct-code-keyword: #c79bf2;
      --ct-code-number: #f2b27a;
      --ct-code-function: #8ab4f8;
    }
    .menu-toggle .warn-dot {
      position: absolute;
      top: 0;
      right: 0;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #f59e0b;
      border: 2px solid var(--ct-button-fg);
    }
    .menu-notice {
      margin: 2px 2px 6px;
      padding: 8px 10px;
      border-radius: 6px;
      background: rgba(245, 158, 11, 0.14);
      color: var(--ct-fg);
      font-size: 12px;
      line-height: 1.45;
    }

    [hidden] { display: none !important; }

    /* "Add tag" button that appears next to a selection */
    .add-button {
      position: fixed;
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 8px 13px;
      border: 1px solid var(--ct-border);
      border-radius: 12px;
      /* Same look as Claude's own selection popup ("Reply", "Read aloud"). */
      background: var(--ct-bg);
      color: var(--ct-fg);
      font: 14px/1 var(--ct-ui-font, system-ui), system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: var(--ct-shadow);
      cursor: pointer;
      animation: ct-pop 120ms ease-out;
    }
    .add-button:hover { background: linear-gradient(var(--ct-hover), var(--ct-hover)), var(--ct-bg); }

    /* Small box where the tag name is typed */
    .name-box {
      position: fixed;
      z-index: 3;
      width: 220px;
      padding: 8px;
      border: 1px solid var(--ct-border);
      border-radius: 10px;
      background: var(--ct-bg);
      box-shadow: var(--ct-shadow);
      animation: ct-pop 120ms ease-out;
    }
    .name-box input {
      box-sizing: border-box;
      width: 100%;
      padding: 6px 8px;
      border: 1px solid var(--ct-border);
      border-radius: 6px;
      background: transparent;
      color: var(--ct-fg);
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      outline: none;
    }
    .name-box input:focus { border-color: var(--ct-muted); }
    .name-box .hint {
      margin-top: 5px;
      color: var(--ct-muted);
      font-size: 11px;
    }
    .name-box.shake { animation: ct-shake 260ms ease-in-out; }

    /* Tag button, top-right of the chat */
    .menu-toggle {
      position: fixed;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      padding: 0;
      border: 1px solid var(--ct-border);
      border-radius: 50%;
      background: var(--ct-bg);
      color: var(--ct-fg);
      font: 500 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      cursor: pointer;
      transition: opacity 150ms ease;
    }
    .menu-toggle.empty { opacity: 0.55; }
    .menu-toggle:hover, .menu-toggle:focus-visible { opacity: 1; }
    .menu-toggle svg {
      width: 15px;
      height: 15px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linejoin: round;
    }

    /* Dropdown list of tags */
    .menu {
      position: fixed;
      z-index: 2;
      box-sizing: border-box;
      width: 260px;
      max-height: 60vh;
      overflow-y: auto;
      padding: 6px;
      border: 1px solid var(--ct-border);
      border-radius: 10px;
      background: var(--ct-bg);
      box-shadow: var(--ct-shadow);
      animation: ct-pop 120ms ease-out;
    }
    .menu-title {
      padding: 4px 8px 6px;
      color: var(--ct-muted);
      font-size: 11px;
      font-weight: 500;
    }
    .menu-title .count::before { content: " · "; }
    .menu-title .count:empty { display: none; }
    .menu-list { list-style: none; margin: 0; padding: 0; }
    .menu-row {
      display: flex;
      align-items: center;
      gap: 2px;
      padding-right: 3px;
      border-radius: 6px;
    }
    .menu-row:hover, .menu-row:focus-within { background: var(--ct-hover); }
    .menu-row.editing { gap: 9px; padding: 3px 4px 3px 8px; }
    .menu-row.editing .dot { flex: none; width: 9px; height: 9px; border-radius: 50%; }
    .row-action {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--ct-muted);
      cursor: pointer;
      opacity: 0;
    }
    .menu-row:hover .row-action, .menu-row:focus-within .row-action { opacity: 1; }
    .row-action:hover, .row-action:focus-visible { color: var(--ct-fg); background: var(--ct-hover); outline: none; }
    .row-action svg {
      width: 14px;
      height: 14px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .row-action.danger { color: #ef4444; }
    .row-action.danger:hover, .row-action.danger:focus-visible {
      color: #ef4444;
      background: rgba(239, 68, 68, 0.15);
    }
    .row-action.confirm {
      width: auto;
      padding: 0 8px;
      color: #ffffff;
      background: #dc2626;
      font: 600 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      opacity: 1;
    }
    .row-action.confirm:hover { background: #b91c1c; color: #ffffff; }
    .rename-input {
      flex: 1;
      min-width: 0;
      padding: 4px 6px;
      border: 1px solid var(--ct-muted);
      border-radius: 5px;
      background: var(--ct-bg);
      color: var(--ct-fg);
      font: 13px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      outline: none;
    }
    .menu-item {
      display: flex;
      align-items: center;
      gap: 9px;
      flex: 1;
      min-width: 0;
      padding: 7px 8px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--ct-fg);
      font: 13px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      text-align: left;
      cursor: pointer;
    }
    .menu-item:focus-visible { outline: none; }
    .menu-item .dot {
      flex: none;
      width: 9px;
      height: 9px;
      border-radius: 50%;
    }
    .menu-item .name {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .menu-empty {
      padding: 6px 8px 8px;
      color: var(--ct-muted);
      font-size: 12px;
    }

    /* Reading panel with the saved copy of a message */
    .panel {
      position: fixed;
      z-index: 1; /* below the bookmark button and dropdown, so they stay usable */
      top: 12px;
      right: 12px;
      bottom: 12px;
      box-sizing: border-box;
      width: min(560px, calc(100vw - 24px));
      display: flex;
      flex-direction: column;
      border: 1px solid var(--ct-border);
      border-radius: 12px;
      background: var(--ct-bg);
      box-shadow: var(--ct-shadow);
      outline: none;
      animation: ct-slide-in 160ms ease-out;
    }
    .panel-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 12px 12px 16px;
      border-bottom: 1px solid var(--ct-border);
    }
    .panel-header .dot {
      flex: none;
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }
    .panel-titles { min-width: 0; flex: 1; }
    .panel-title {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font-size: 14px;
      font-weight: 600;
    }
    .panel-subtitle { color: var(--ct-muted); font-size: 11px; }
    .panel-close {
      flex: none;
      width: 28px;
      height: 28px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--ct-muted);
      font-size: 14px;
      cursor: pointer;
    }
    .panel-close:hover, .panel-close:focus-visible { background: var(--ct-hover); color: var(--ct-fg); outline: none; }
    .panel-body {
      flex: 1;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 4px 22px 28px;
    }
    .panel-missing { color: var(--ct-muted); }

    /* The message itself */
    .panel-content {
      position: relative;
      /* --ct-message-font is the font Claude uses for this kind of message
         (set by reader-panel.js), so the copy reads like the chat. */
      font: 15px/1.65 var(--ct-message-font, system-ui), system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      overflow-wrap: break-word;
    }
    .panel-content h1, .panel-content h2, .panel-content h3,
    .panel-content h4, .panel-content h5, .panel-content h6 {
      margin: 1.1em 0 0.4em;
      line-height: 1.3;
    }
    .panel-content h1 { font-size: 1.4em; }
    .panel-content h2 { font-size: 1.25em; }
    .panel-content h3 { font-size: 1.1em; }
    .panel-content h4, .panel-content h5, .panel-content h6 { font-size: 1em; }
    .panel-content p { margin: 0.6em 0; }
    .panel-content ul, .panel-content ol { margin: 0.5em 0; padding-left: 1.5em; }
    .panel-content li { margin: 0.2em 0; }
    .panel-content table {
      display: block;
      overflow-x: auto;
      margin: 0.8em 0;
      border-collapse: collapse;
      font-size: 0.92em;
    }
    .panel-content th, .panel-content td {
      padding: 5px 9px;
      border: 1px solid var(--ct-border);
      text-align: left;
      vertical-align: top;
    }
    .panel-content th { background: var(--ct-hover); font-weight: 600; }
    .panel-content pre {
      overflow-x: auto;
      margin: 0.8em 0;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--ct-code-bg);
      font: 13px/1.6 ui-monospace, "Cascadia Code", Consolas, monospace;
    }
    .panel-content code {
      padding: 1px 4px;
      border-radius: 4px;
      background: var(--ct-hover);
      font: 0.88em ui-monospace, "Cascadia Code", Consolas, monospace;
    }
    .panel-content pre code { padding: 0; background: none; font: inherit; }
    .code-comment { color: var(--ct-code-comment); }
    .code-string { color: var(--ct-code-string); }
    .code-keyword { color: var(--ct-code-keyword); }
    .code-number { color: var(--ct-code-number); }
    .code-function { color: var(--ct-code-function); }
    .panel-content blockquote {
      margin: 0.8em 0;
      padding-left: 12px;
      border-left: 3px solid var(--ct-border);
      color: var(--ct-muted);
    }
    .panel-content a[href] { color: var(--ct-link); }
    .panel-content a:not([href]) { color: inherit; text-decoration: none; }
    .panel-content hr { border: 0; border-top: 1px solid var(--ct-border); margin: 1.2em 0; }
    .panel-content math { font-size: 1.05em; }

    /* Translucent boxes drawn over the selected text */
    .mark {
      position: fixed;
      z-index: 1;
      border-radius: 3px;
      pointer-events: none;
    }
    .mark.in-panel { position: absolute; }
    .mark.pending { background: var(--ct-pending); }
    .mark.flash { animation: ct-fade 2s ease-out forwards; }

    @keyframes ct-pop {
      from { opacity: 0; transform: translateY(-3px); }
      to { opacity: 1; transform: none; }
    }
    @keyframes ct-slide-in {
      from { opacity: 0; transform: translateX(16px); }
      to { opacity: 1; transform: none; }
    }
    @keyframes ct-fade {
      0% { opacity: 1; }
      30% { opacity: 1; }
      100% { opacity: 0; }
    }
    @keyframes ct-shake {
      25% { transform: translateX(-4px); }
      75% { transform: translateX(4px); }
    }
  `;
})();
