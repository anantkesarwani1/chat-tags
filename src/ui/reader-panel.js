// The reading panel: shows the saved copy of a tagged message beside the chat,
// scrolled to the tagged text, which glows in the tag's colour and fades.
// The chat behind is never touched, so closing the panel leaves you exactly
// where you were.
(() => {
  const { log } = ChatTags;

  let adapter = null;
  let currentTagId = null; // the tag whose message is showing
  let panel = null;
  let dot = null;
  let title = null;
  let subtitle = null;
  let body = null;
  let content = null;

  function init(siteAdapter) {
    adapter = siteAdapter;
    window.addEventListener('resize', position);
    // Click outside the panel closes it. (Clicks in our own UI, like picking
    // another tag in the dropdown, don't.)
    document.addEventListener('mousedown', (event) => {
      if (!ChatTags.ui.isOwnEvent(event)) close();
    });
    // Esc closes it even if focus is somewhere on Claude's page.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
  }

  function ensureElements() {
    if (panel && panel.isConnected) return;
    const layer = ChatTags.ui.getLayer();

    panel = document.createElement('div');
    panel.className = 'panel';
    panel.hidden = true;
    panel.tabIndex = -1; // focusable, so Esc works and keys stay out of Claude's page
    panel.setAttribute('role', 'dialog');
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });

    const header = document.createElement('div');
    header.className = 'panel-header';
    dot = document.createElement('span');
    dot.className = 'dot';
    const titles = document.createElement('div');
    titles.className = 'panel-titles';
    title = document.createElement('div');
    title.className = 'panel-title';
    subtitle = document.createElement('div');
    subtitle.className = 'panel-subtitle';
    titles.append(title, subtitle);
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'panel-close';
    closeButton.setAttribute('aria-label', 'Close');
    closeButton.textContent = '✕';
    closeButton.addEventListener('click', close);
    header.append(dot, titles, closeButton);

    body = document.createElement('div');
    body.className = 'panel-body';
    content = document.createElement('div');
    content.className = 'panel-content';
    body.appendChild(content);

    panel.append(header, body);
    layer.appendChild(panel);
  }

  // Shows the saved message for `tag` (from the stored `chat` data).
  function open(tag, chat) {
    ensureElements();
    ChatTags.ui.addTag.reset(); // a leftover "Add tag" button shouldn't float over the panel
    // Read in the same font the site uses for this kind of message.
    const font = adapter && adapter.getMessageFont && adapter.getMessageFont(tag.author);
    if (font) content.style.setProperty('--ct-message-font', font);
    else content.style.removeProperty('--ct-message-font');
    currentTagId = tag.id;
    const message = chat && chat.messages[tag.messageKey];

    dot.style.background = `rgb(${ChatTags.colors.palette[tag.color].rgb})`;
    title.textContent = tag.name;
    title.title = tag.name;
    const who = tag.author === 'user' ? 'Your message' : tag.author === 'assistant' ? `${adapter.name}'s reply` : 'Message';
    subtitle.textContent = `${who} · saved copy`;

    content.replaceChildren(...(message ? renderSnapshot(message.html) : [missingNotice()]));
    panel.hidden = false;
    position();
    body.scrollTop = 0;
    panel.focus({ preventScroll: true });

    if (!message) return;
    // Wait one frame so the browser has laid out the content before measuring.
    requestAnimationFrame(() => {
      const range = ChatTags.quote.locate(content, tag.quote);
      if (!range) {
        log(`couldn't find the tagged text for "${tag.name}" in its saved copy, showing the top`);
        return;
      }
      glow(range, tag.color);
    });
  }

  // The stored HTML is cleaned again before showing it (defence in depth),
  // then copied into the page. Links open in a new tab.
  function renderSnapshot(html) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const clean = ChatTags.snapshot.sanitize(parsed.body);
    for (const link of clean.querySelectorAll('a[href]')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    for (const pre of clean.querySelectorAll('pre')) {
      const code = pre.querySelector('code') || pre;
      ChatTags.highlight.apply(code, ChatTags.snapshot.codeText(code));
    }
    return [...clean.childNodes].map((node) => document.importNode(node, true));
  }

  function missingNotice() {
    const note = document.createElement('p');
    note.className = 'panel-missing';
    note.textContent = 'The saved copy of this message is missing.';
    return note;
  }

  // Scrolls the tagged text into view (about a third from the top) and draws
  // translucent boxes over it that fade out after 2 seconds.
  function glow(range, colorIndex) {
    const origin = content.getBoundingClientRect();
    // Coloured or bold words are reported twice (the element and its text), which
    // would make their glow darker, so skip a box that sits on an earlier one.
    const covers = (a, b) =>
      a.left <= b.left + 1 && a.right >= b.right - 1 && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 3;
    const rects = [...range.getClientRects()]
      .filter((r) => r.width > 0 && r.height > 0)
      .filter((r, i, all) => !all.slice(0, i).some((earlier) => covers(earlier, r)));
    if (!rects.length) return;

    const marks = rects.map((rect) => {
      const mark = document.createElement('div');
      mark.className = 'mark in-panel flash';
      mark.style.left = `${rect.left - origin.left}px`;
      mark.style.top = `${rect.top - origin.top}px`;
      mark.style.width = `${rect.width}px`;
      mark.style.height = `${rect.height}px`;
      mark.style.background = ChatTags.colors.translucent(colorIndex, 0.45);
      content.appendChild(mark);
      return mark;
    });

    const firstTop = rects[0].top - origin.top;
    body.scrollTop = Math.max(0, firstTop - body.clientHeight * 0.3);
    setTimeout(() => marks.forEach((mark) => mark.remove()), 2100);
  }

  // The panel starts just below our bookmark button, so the button stays
  // visible and another tag can be opened while the panel is showing.
  function position() {
    if (!panel || panel.hidden) return;
    const anchor = adapter.getMenuAnchor();
    panel.style.top = `${Math.max(12, anchor.top + 40)}px`;
    panel.style.right = `${Math.max(12, window.innerWidth - anchor.right)}px`; // right edges line up
  }

  function close() {
    if (panel && !panel.hidden) panel.hidden = true;
  }

  function isOpen() {
    return !!panel && !panel.hidden;
  }

  // Keeps the panel in step when tags are renamed or deleted, here or elsewhere.
  function sync(chat) {
    if (!isOpen()) return;
    const tag = chat && chat.tags.find((t) => t.id === currentTagId);
    if (!tag) return close();
    title.textContent = tag.name;
    title.title = tag.name;
  }

  ChatTags.ui.readerPanel = { init, open, close, isOpen, sync };
})();
