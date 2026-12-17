// The tag button (top-right of the chat) and its dropdown list of this chat's
// tags, in chat order. Clicking a tag will open its saved message.
(() => {
  const { log } = ChatTags;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MENU_WIDTH = 260;

  let adapter = null;
  let toggle = null;
  let countEl = null;
  let menu = null;
  let list = null;
  let empty = null;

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
    const title = document.createElement('div');
    title.className = 'menu-title';
    countEl = document.createElement('span');
    countEl.className = 'count';
    title.append('Tags in this chat', countEl);
    list = document.createElement('ul');
    list.className = 'menu-list';
    empty = document.createElement('div');
    empty.className = 'menu-empty';
    empty.textContent = 'Select text in a message to tag it.';
    menu.append(title, list, empty);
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

  function render() {
    if (!toggle) return;
    const tags = sortedTags();
    countEl.textContent = tags.length ? String(tags.length) : '';
    toggle.classList.toggle('empty', tags.length === 0);

    list.replaceChildren(
      ...tags.map((tag) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'menu-item';
        button.title = tag.name;
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = `rgb(${ChatTags.colors.palette[tag.color].rgb})`;
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = tag.name;
        button.append(dot, name);
        button.addEventListener('click', () => onTagClick(tag));
        item.appendChild(button);
        return item;
      })
    );
    empty.hidden = tags.length > 0;
  }

  function onTagClick(tag) {
    close();
    log(`"${tag.name}" clicked (opening the saved message comes next)`);
  }

  // ---------- open, close, position ----------

  function open() {
    render();
    menu.hidden = false;
    position();
  }

  function close() {
    if (menu) menu.hidden = true;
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

  ChatTags.ui.tagMenu = { init, setChat };
})();
