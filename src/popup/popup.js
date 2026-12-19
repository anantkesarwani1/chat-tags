// The small window behind the toolbar icon: every tag, by site and chat, plus
// import, export and delete all.
(() => {
  const $ = (id) => document.getElementById(id);
  const importButton = $('import');
  const exportButton = $('export');
  const deleteButton = $('delete');
  const status = $('status');

  const VISIBLE_CHATS = 3;
  const GAP = 6; // space between chats, same as in popup.css

  let tagCount = 0;
  let openSite = null; // the site in the current tab, null if it's none of ours
  let openChatId = null; // the unfolded chat (one at a time), kept while the list refreshes
  let editingId = null; // tag currently being renamed

  ChatTags.api.storage.onChanged.addListener(render);
  $('chats').addEventListener('scroll', updateFade);
  start();

  // On Claude, ChatGPT or Gemini the window is only about that site. Anywhere
  // else it lists the tags of all three.
  async function start() {
    const [current] = await ChatTags.api.tabs.query({ active: true, currentWindow: true });
    openSite = current ? await siteOf(current) : null;
    render();
  }

  async function siteOf(tab) {
    // Browsers only tell us the address of pages Chat Tags is allowed on.
    if (tab.url) {
      const adapter = Object.values(ChatTags.adapters).find((a) => a.matches(new URL(tab.url)));
      if (adapter) return adapter.id;
    }
    const page = await askPage(tab);
    return page ? page.site : null;
  }

  // ---------- site access ----------
  // Firefox asks about all our sites when Chat Tags is installed, but not when
  // an update adds a new one. Until the user allows it, Chat Tags only starts
  // there after a click on the toolbar icon. So offer to allow it, once.
  // (Chrome handles this itself; getBrowserInfo only exists in Firefox.)

  let missingSites = [];
  checkAccess();

  async function checkAccess() {
    const { runtime, permissions } = ChatTags.api;
    if (!runtime.getBrowserInfo) return;
    const sites = runtime.getManifest().content_scripts.flatMap((script) => script.matches);
    const allowed = await Promise.all(sites.map((site) => permissions.contains({ origins: [site] })));
    missingSites = sites.filter((_, i) => !allowed[i]);
    $('access').hidden = !missingSites.length;
    $('access-text').textContent = `Show the tag button on ${siteNames(missingSites)} automatically?`;
  }

  $('allow').addEventListener('click', async () => {
    const names = siteNames(missingSites);
    try {
      // Must come first: Firefox only accepts this directly after the click.
      const allowed = await ChatTags.api.permissions.request({ origins: missingSites });
      if (allowed) show(`Done. Refresh ${names} once if it's already open.`);
      await checkAccess();
    } catch (error) {
      ChatTags.warn('could not ask for site access', error);
      show(`Right-click the Chat Tags icon and choose "Always Allow on ${names}".`);
    }
  });

  function siteNames(sites) {
    return sites.map((site) => new URL(site.replace('*', '')).hostname).join(' and ');
  }

  // ---------- the list ----------

  async function render() {
    const allChats = await ChatTags.storage.listChats();
    const chats = allChats.filter((chat) => !openSite || chat.site === openSite);
    const newestTag = (chat) => Math.max(...chat.tags.map((tag) => tag.createdAt));
    chats.sort((a, b) => newestTag(b) - newestTag(a)); // most recently tagged chat first

    exportButton.disabled = !allChats.length;
    tagCount = chats.reduce((sum, chat) => sum + chat.tags.length, 0);
    $('summary').textContent = tagCount ? plural(tagCount, 'tag') : 'No tags yet';
    deleteButton.disabled = !tagCount;
    deleteButton.hidden = !openSite; // only ever deletes the tags of one site
    disarmDelete();

    const list = $('chats');
    const scrollTop = list.scrollTop;
    list.replaceChildren(...(!chats.length ? [emptyHint()] : openSite ? chats.map(chatGroup) : groupedBySite(chats)));
    fitList();
    list.scrollTop = scrollTop;
    ChatTags.ui.tagRow.focusInput(list);
  }

  // The chats of each site under its name, sites always in the same order.
  function groupedBySite(chats) {
    const known = Object.keys(ChatTags.adapters);
    const used = [...new Set(chats.map((chat) => chat.site))];
    const sites = [...known.filter((site) => used.includes(site)), ...used.filter((site) => !known.includes(site))];
    return sites.flatMap((site) => [
      element('h2', 'site-heading', siteName(site)),
      ...chats.filter((chat) => chat.site === site).map(chatGroup),
    ]);
  }

  function siteName(site) {
    return ChatTags.adapters[site] ? ChatTags.adapters[site].name : site;
  }

  // Three chats are visible at once and the rest scroll. An unfolded chat makes
  // the list taller, so its tags don't push the other chats out of view.
  function fitList() {
    const list = $('chats');
    const firstRow = list.querySelector('summary');
    if (!firstRow) return list.style.removeProperty('max-height');
    const openTags = list.querySelector('details[open] .tags');
    const tagsHeight = openTags ? Math.min(openTags.offsetHeight, 180) : 0;
    const rows = [...list.children];
    const lastVisible = list.querySelectorAll('details')[VISIBLE_CHATS - 1];
    const headings = rows.slice(0, lastVisible ? rows.indexOf(lastVisible) : rows.length).filter((row) => row.matches('.site-heading'));
    const headingsHeight = headings.reduce((sum, row) => sum + row.offsetHeight + (row === rows[0] ? GAP : 10 + GAP), 0);
    const chatsHeight = VISIBLE_CHATS * firstRow.offsetHeight + (VISIBLE_CHATS - 1) * GAP;
    list.style.maxHeight = `${chatsHeight + headingsHeight + tagsHeight}px`;
    updateFade();
  }

  // Some systems hide scrollbars until you scroll, so a soft fade at the
  // bottom edge also shows that there's more below.
  function updateFade() {
    const list = $('chats');
    list.classList.toggle('more-below', list.scrollHeight - list.scrollTop - list.clientHeight > 4);
  }

  function chatGroup(chat) {
    const group = document.createElement('details');
    group.open = chat.chatId === openChatId;

    const heading = document.createElement('summary');
    const title = element('span', 'chat-title', chat.title || untitled(chat));
    title.title = title.textContent;
    heading.append(title, element('span', 'count', String(chat.tags.length)));

    heading.addEventListener('click', (event) => {
      event.preventDefault(); // fold and unfold ourselves: one open chat at a time
      const wasOpen = group.open;
      for (const other of $('chats').children) other.open = false;
      group.open = !wasOpen;
      openChatId = group.open ? chat.chatId : null;
      fitList();
      group.scrollIntoView({ block: 'nearest' });
    });

    const rows = ChatTags.ui.tagRow;
    const list = element('ul', 'tags');
    list.append(
      ...ChatTags.storage.sortedTags(chat).map((tag) =>
        tag.id === editingId
          ? rows.editRow(tag, { onRename: (_, name) => renameTag(chat, tag, name), onCancel: () => setEditing(null) })
          : rows.tagRow(tag, {
              onOpen: () => openTag(chat, tag),
              onEdit: () => setEditing(tag.id),
              onDelete: () => deleteTag(chat, tag),
            })
      )
    );
    group.append(heading, list);
    return group;
  }

  function setEditing(tagId) {
    editingId = tagId;
    render();
  }

  async function renameTag(chat, tag, name) {
    editingId = null;
    if (name === tag.name) return render();
    try {
      await ChatTags.storage.renameTag(chat.chatId, chat.site, tag.id, name);
    } catch (error) {
      ChatTags.warn('could not rename the tag', error);
      show("Couldn't rename. Please try again.");
      render();
    }
  }

  async function deleteTag(chat, tag) {
    try {
      await ChatTags.storage.deleteTag(chat.chatId, chat.site, tag.id);
    } catch (error) {
      ChatTags.warn('could not delete the tag', error);
      show("Couldn't delete. Please try again.");
      render();
    }
  }

  async function openTag(chat, tag) {
    const adapter = ChatTags.adapters[chat.site];
    if (!adapter) return show("This version of Chat Tags doesn't support that site.");
    await ChatTags.storage.requestOpen(chat.chatId, tag.id);
    await goToChat(chat, adapter);
    window.close();
  }

  // Uses a tab that's already open on the site, and a new tab only if there's
  // none. Best is a tab showing this very chat, then the tab being looked at,
  // then the one used last.
  async function goToChat(chat, adapter) {
    const { tabs, windows } = ChatTags.api;
    const [current] = await tabs.query({ active: true, currentWindow: true });
    const rank = (page) =>
      (page.chatId === chat.chatId ? 2 : 0) + (current && page.tab.id === current.id ? 1 : 0);
    const pages = (await findOpenPages())
      .filter((page) => page.site === chat.site)
      .sort((a, b) => rank(b) - rank(a) || (b.tab.lastAccessed || 0) - (a.tab.lastAccessed || 0));

    const best = pages[0];
    // Tags made before accounts were saved: assume the account that's open now.
    const url = adapter.getChatUrl(chat.chatId, chat.account || (best && best.account));
    if (!best) return tabs.create({ url });

    const showsChat = best.chatId === chat.chatId;
    if (showsChat) await tabs.sendMessage(best.tab.id, { type: 'show-requested-tag' });
    // Started together: this window can close as soon as another one gets focus.
    await Promise.all([
      tabs.update(best.tab.id, showsChat ? { active: true } : { active: true, url }),
      current && best.tab.windowId !== current.windowId && windows.update(best.tab.windowId, { focused: true }),
    ]);
  }

  // Asks every tab which chat it shows. Only pages running Chat Tags answer, so
  // this works without the permission to see the addresses of the user's tabs.
  async function findOpenPages() {
    const awake = (await ChatTags.api.tabs.query({})).filter((tab) => !tab.discarded);
    return (await Promise.all(awake.map(askPage))).filter(Boolean);
  }

  async function askPage(tab) {
    const noAnswer = new Promise((resolve) => setTimeout(resolve, 300));
    const question = ChatTags.api.tabs.sendMessage(tab.id, { type: 'which-chat' });
    const answer = await Promise.race([question, noAnswer]).catch(() => null);
    return answer && { tab, site: answer.site, chatId: answer.chatId, account: answer.account };
  }

  // Chats tagged before titles were saved get theirs the next time they're opened.
  function untitled(chat) {
    const day = new Date(chat.tags[0].createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return `Chat from ${day}`;
  }

  function emptyHint() {
    const where = openSite ? siteName(openSite) : 'Claude, ChatGPT or Gemini';
    return element('p', 'empty', `Select text in a ${where} message to add your first tag.`);
  }

  // ---------- import ----------
  // In a small window of its own, see import.js for why.

  importButton.addEventListener('click', async () => {
    const { windows, runtime } = ChatTags.api;
    const width = 220;
    await windows.create({
      url: runtime.getURL('src/popup/import.html'),
      type: 'popup',
      width,
      height: 120, // import.js then fits it to its content
      ...besideToolbarIcon(await windows.getCurrent(), width),
    });
    window.close();
  });

  // Where this window is now, lined up with its right edge.
  function besideToolbarIcon(browserWindow, width) {
    const cardLeft = window.mozInnerScreenX ?? window.screenX; // Firefox only fills in the first
    const cardTop = window.mozInnerScreenY ?? window.screenY;
    const left = Math.round(cardLeft + window.innerWidth - width);
    const top = Math.round(cardTop);
    const browserRight = browserWindow.left + browserWindow.width;
    const known = cardLeft > browserWindow.left && left < browserRight && top > browserWindow.top;
    // Privacy settings can hide the real position: use the browser's top-right corner.
    return known ? { left, top } : { left: browserRight - width - 24, top: browserWindow.top + 80 };
  }

  // ---------- export ----------
  // Always everything, from all sites: it's a backup.

  exportButton.addEventListener('click', async () => {
    try {
      const result = await ChatTags.backup.exportAll();
      download(result.text);
      show(`Exported ${plural(result.tagCount, 'tag')} from ${result.sites.map(siteName).join(', ')}. The file includes your saved messages, so keep it private.`);
    } catch (error) {
      ChatTags.warn('export failed', error);
      show("Couldn't export. Please try again.");
    }
  });

  function download(text) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const link = document.createElement('a');
    // Freed by the browser when this page closes.
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = `chat-tags-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
    link.click();
  }

  // ---------- delete all ----------
  // Only the tags of the open site. Asks once, in place, like deleting a single tag on the chat page.

  let armed = null;

  deleteButton.addEventListener('click', async () => {
    if (!armed) {
      deleteButton.classList.add('confirm');
      deleteButton.textContent = tagCount === 1 ? `Yes, delete 1 ${siteName(openSite)} tag` : `Yes, delete all ${tagCount} ${siteName(openSite)} tags`;
      show("This can't be undone. Export your tags first if you want a copy.");
      armed = setTimeout(() => {
        disarmDelete();
        status.hidden = true;
      }, 5000);
      return;
    }
    disarmDelete();
    try {
      await ChatTags.storage.deleteAll(openSite);
      show(`All ${siteName(openSite)} tags deleted.`);
    } catch (error) {
      ChatTags.warn('delete failed', error);
      show("Couldn't delete. Please try again.");
    }
  });

  function disarmDelete() {
    clearTimeout(armed);
    armed = null;
    deleteButton.classList.remove('confirm');
    deleteButton.textContent = openSite ? `Delete all ${siteName(openSite)} tags` : '';
  }

  // ---------- helpers ----------

  function element(tagName, className, text) {
    const el = document.createElement(tagName);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
  }

  function show(text) {
    status.textContent = text;
    status.hidden = false;
  }
})();
