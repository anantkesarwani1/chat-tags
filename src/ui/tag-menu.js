// The tag button (top-right of the chat) and its dropdown list of this chat's
// tags, in chat order. Clicking a tag opens its saved message in the reading panel.
(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MENU_WIDTH = 260;

  let adapter = null;
  let toggle = null;
  let countEl = null;
  let menu = null;
  let list = null;
  let empty = null;
  let title = null; // "Tags in this chat · N", only shown once there are tags
  let notice = null; // "update needed" message
  let warnDot = null; // small amber dot on the button while the notice applies

  let chatId = null;
  let chat = null; // this chat's stored data
  let loadToken = 0; // ignores slow loads that finish after a chat switch

  function init(siteAdapter) {
    adapter = siteAdapter;

    // Refresh when tags change: after tagging here, in another tab,
    // or in the toolbar window.
    ChatTags.api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !chatId) return;
      const change = changes[`chat:${chatId}`];
      if (!change) return;
      chat = change.newValue || null;
      ChatTags.ui.readerPanel.sync(chat);
      render();
    });

    // Keep the button in place when the window or Claude's layout changes
    // (e.g. a side panel opens).
    window.addEventListener('resize', position);
    setInterval(position, 1000);

    document.addEventListener('mousedown', (event) => {
      if (!ChatTags.ui.isOwnEvent(event)) close(); // click outside closes the menu
    });
  }

  // Called whenever the user opens a different chat (or a non-chat page).
  async function setChat(id) {
    ensureElements();
    close();
    setUnreadable(false);
    chatId = id;
    chat = null;
    render();
    toggle.hidden = !id;
    if (!id) return;

    const token = ++loadToken;
    const data = await ChatTags.storage.getChat(id, adapter.id);
    if (token !== loadToken) return;
    chat = data;
    render();
    position();
  }

  // ---------- building the elements ----------

  // A bookmark ribbon: "saved places in this chat".
  function bookmarkIcon() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M6.5 3.5h11v17l-5.5-4-5.5 4z');
    svg.appendChild(path);
    return svg;
  }

  function ensureElements() {
    if (toggle && toggle.isConnected) return;
    const layer = ChatTags.ui.getLayer();

    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'menu-toggle';
    toggle.setAttribute('aria-label', 'Tags in this chat');
    toggle.title = 'Tags in this chat';
    toggle.appendChild(bookmarkIcon());
    toggle.hidden = true;
    toggle.addEventListener('click', () => (menu.hidden ? open() : close()));
    layer.appendChild(toggle);

    menu = document.createElement('div');
    menu.className = 'menu';
    menu.hidden = true;
    title = document.createElement('div');
    title.className = 'menu-title';
    countEl = document.createElement('span');
    countEl.className = 'count';
    title.append('Tags in this chat', countEl);
    list = document.createElement('ul');
    list.className = 'menu-list';
    empty = document.createElement('div');
    empty.className = 'menu-empty';
    empty.textContent = 'Select text in a message to tag it.';
    notice = document.createElement('div');
    notice.className = 'menu-notice';
    notice.textContent =
      `Chat Tags can't read this page right now. ${adapter.name} may have changed its layout, so an update is needed. Your saved tags still open.`;
    notice.hidden = true;
    warnDot = document.createElement('span');
    warnDot.className = 'warn-dot';
    warnDot.hidden = true;
    toggle.appendChild(warnDot);
    menu.append(title, notice, list, empty);
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !menu.hidden) {
        close();
        toggle.focus();
      }
    };
    menu.addEventListener('keydown', closeOnEscape);
    toggle.addEventListener('keydown', closeOnEscape);
    layer.appendChild(menu);
  }

  // ---------- showing the tags ----------

  let editingId = null; // tag currently being renamed

  function render() {
    if (!toggle) return;
    const tags = chat ? ChatTags.storage.sortedTags(chat) : [];
    countEl.textContent = tags.length ? String(tags.length) : '';
    toggle.classList.toggle('empty', tags.length === 0);
    title.hidden = tags.length === 0; // with no tags, the hint alone says it all
    const rows = ChatTags.ui.tagRow;
    list.replaceChildren(
      ...tags.map((tag) =>
        tag.id === editingId
          ? rows.editRow(tag, { onRename: renameTag, onCancel: () => setEditing(null) })
          : rows.tagRow(tag, { onOpen: onTagClick, onEdit: () => setEditing(tag.id), onDelete: deleteTag })
      )
    );
    empty.hidden = tags.length > 0 || !notice.hidden; // tagging can't work while the notice shows
    rows.focusInput(list);
  }

  function setEditing(tagId) {
    editingId = tagId;
    render();
  }

  async function renameTag(tag, name) {
    editingId = null;
    if (name === tag.name) return render();
    try {
      await ChatTags.storage.renameTag(chatId, adapter.id, tag.id, name);
    } catch (error) {
      ChatTags.warn('could not rename the tag', error);
      render(); // show the old name again
    }
  }

  async function deleteTag(tag) {
    try {
      await ChatTags.storage.deleteTag(chatId, adapter.id, tag.id);
    } catch (error) {
      ChatTags.warn('could not delete the tag', error);
      render();
    }
  }

  function onTagClick(tag) {
    close();
    ChatTags.ui.readerPanel.open(tag, chat);
  }

  // ---------- open, close, position ----------

  function open() {
    render();
    menu.hidden = false;
    position();
  }

  // Shown when the page's messages can't be found (see main.js).
  function setUnreadable(unreadable) {
    ensureElements();
    notice.hidden = !unreadable;
    warnDot.hidden = !unreadable;
    render();
  }

  function close() {
    if (menu) menu.hidden = true;
    editingId = null;
  }

  function position() {
    if (!toggle || toggle.hidden) return;
    const anchor = adapter.getMenuAnchor();
    const left = Math.max(8, anchor.right - toggle.offsetWidth);
    toggle.style.top = `${anchor.top}px`;
    toggle.style.left = `${left}px`;
    if (!menu.hidden) {
      menu.style.top = `${anchor.top + toggle.offsetHeight + 6}px`;
      menu.style.left = `${Math.max(8, anchor.right - MENU_WIDTH)}px`;
    }
  }

  ChatTags.ui.tagMenu = { init, setChat, setUnreadable };
})();
