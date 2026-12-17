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
      --ct-pending: rgba(120, 120, 120, 0.22);
      --ct-hover: rgba(31, 30, 29, 0.06);
      font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: var(--ct-fg);
    }
    @media (prefers-color-scheme: dark) {
      .layer {
        --ct-bg: #2b2a27;
        --ct-fg: #f5f4ef;
        --ct-muted: #a6a39a;
        --ct-border: rgba(255, 255, 255, 0.14);
        --ct-shadow: 0 6px 24px rgba(0, 0, 0, 0.45), 0 1px 3px rgba(0, 0, 0, 0.3);
        --ct-button-bg: #f5f4ef;
        --ct-button-fg: #1f1e1d;
        --ct-pending: rgba(200, 200, 200, 0.2);
        --ct-hover: rgba(255, 255, 255, 0.08);
      }
    }

    [hidden] { display: none !important; }

    /* "Add tag" button that appears next to a selection */
    .add-button {
      position: fixed;
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px 10px;
      border: 0;
      border-radius: 999px;
      background: var(--ct-button-bg);
      color: var(--ct-button-fg);
      font: 500 12px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      box-shadow: var(--ct-shadow);
      cursor: pointer;
      animation: ct-pop 120ms ease-out;
    }
    .add-button:hover { opacity: 0.9; }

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
    .menu-item {
      display: flex;
      align-items: center;
      gap: 9px;
      width: 100%;
      padding: 7px 8px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--ct-fg);
      font: 13px/1.3 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      text-align: left;
      cursor: pointer;
    }
    .menu-item:hover, .menu-item:focus-visible { background: var(--ct-hover); outline: none; }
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

    /* Translucent boxes drawn over the selected text */
    .mark {
      position: fixed;
      z-index: 1;
      border-radius: 3px;
      pointer-events: none;
    }
    .mark.pending { background: var(--ct-pending); }
    .mark.flash { animation: ct-fade 2s ease-out forwards; }

    @keyframes ct-pop {
      from { opacity: 0; transform: translateY(-3px); }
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
