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

    // Refresh when tags change: after tagging here, or in another tab.
    ChatTags.api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !chatId) return;
      const change = changes[`chat:${chatId}`];
      if (!change) return;
      chat = change.newValue || null;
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
      "Chat Tags can't read this page right now. Claude may have changed its layout, so an update is needed. Your saved tags still open.";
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

  // Chat order: Claude's message ids sort by creation time. Within one
  // message, tags follow the position of their text in the message.
  function sortedTags() {
    if (!chat) return [];
    const positionInMessage = (tag) => {
      const message = chat.messages[tag.messageKey];
      const index = message ? message.text.indexOf(tag.quote.exact) : -1;
      return index < 0 ? 0 : index;
    };
    return [...chat.tags].sort((a, b) => {
      if (a.messageId && b.messageId && a.messageId !== b.messageId) {
        return a.messageId < b.messageId ? -1 : 1;
      }
      return positionInMessage(a) - positionInMessage(b) || a.createdAt - b.createdAt;
    });
  }

  let editingId = null; // tag currently being renamed

  function render() {
    if (!toggle) return;
    const tags = sortedTags();
    countEl.textContent = tags.length ? String(tags.length) : '';
    toggle.classList.toggle('empty', tags.length === 0);
    title.hidden = tags.length === 0; // with no tags, the hint alone says it all
    list.replaceChildren(...tags.map((tag) => (tag.id === editingId ? editRow(tag) : tagRow(tag))));
    empty.hidden = tags.length > 0 || !notice.hidden; // tagging can't work while the notice shows
    const input = list.querySelector('.rename-input');
    if (input) {
      input.focus();
      input.select();
    }
  }

  function colorDot(tag) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = `rgb(${ChatTags.colors.palette[tag.color].rgb})`;
    return dot;
  }

  function icon(pathData) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  // A normal row: [dot name] opens the tag; ✎ renames; 🗑 deletes.
  // The two small buttons show when the row is hovered or focused.
  function tagRow(tag) {
    const row = document.createElement('li');
    row.className = 'menu-row';

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'menu-item';
    open.title = tag.name;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = tag.name;
    open.append(colorDot(tag), name);
    open.addEventListener('click', () => onTagClick(tag));

    const rename = document.createElement('button');
    rename.type = 'button';
    rename.className = 'row-action';
    rename.title = 'Rename';
    rename.setAttribute('aria-label', `Rename ${tag.name}`);
    rename.appendChild(icon('M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4'));
    rename.addEventListener('click', () => {
      editingId = tag.id;
      render();
    });

    // Delete asks once, in place: the bin turns into a red "Delete" button
    // for 3 seconds. No pop-up dialog.
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'row-action danger';
    remove.title = 'Delete';
    remove.setAttribute('aria-label', `Delete ${tag.name}`);
    remove.appendChild(icon('M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13'));
    let armed = null;
    remove.addEventListener('click', () => {
      if (!armed) {
        remove.classList.add('confirm');
        remove.replaceChildren('Delete');
        armed = setTimeout(() => {
          armed = null;
          remove.classList.remove('confirm');
          remove.replaceChildren(icon('M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13'));
        }, 3000);
        return;
      }
      clearTimeout(armed);
      deleteTag(tag);
    });

    row.append(open, rename, remove);
    return row;
  }

  // A row being renamed: [dot input]. Enter saves, Esc cancels.
  function editRow(tag) {
    const row = document.createElement('li');
    row.className = 'menu-row editing';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'rename-input';
    input.maxLength = 40;
    input.value = tag.name;
    input.setAttribute('aria-label', 'New tag name');
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation(); // cancel the rename only, keep the menu open
        editingId = null;
        render();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        editingId = null;
        renameTag(tag, name);
      }
    });
    input.addEventListener('blur', () => {
      if (editingId === tag.id) {
        editingId = null;
        render();
      }
    });
    row.append(colorDot(tag), input);
    return row;
  }

  async function renameTag(tag, name) {
    if (name === tag.name) return render();
    try {
      const updated = await ChatTags.storage.renameTag(chatId, adapter.id, tag.id, name);
      if (updated) ChatTags.ui.readerPanel.tagChanged(updated);
    } catch (error) {
      ChatTags.warn('could not rename the tag', error);
      render(); // show the old name again
    }
  }

  async function deleteTag(tag) {
    try {
      ChatTags.ui.readerPanel.tagDeleted(tag.id);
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
