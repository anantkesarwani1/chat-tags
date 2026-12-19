// Entry point: picks the adapter for this site and wires everything together.
// Must be listed last in manifest.json.
(() => {
  const { log, warn } = ChatTags;

  const adapter = Object.values(ChatTags.adapters).find((a) => a.matches(new URL(location.href)));
  if (!adapter) return;

  log(`loaded (site: ${adapter.id})`);
  ChatTags.ui.initRoot(adapter); // first: the others add their UI inside it
  ChatTags.ui.addTag.init(adapter);
  ChatTags.ui.tagMenu.init(adapter);
  ChatTags.ui.readerPanel.init(adapter);

  let currentChatId; // starts undefined so the first page is always reported
  let waitTimer = null;
  let previousTitle = null; // tab title at the moment of a chat switch

  ChatTags.navigation.watch((url) => {
    const chatId = adapter.getChatId(url);
    if (chatId === currentChatId) return; // same chat, e.g. only ?query changed

    previousTitle = currentChatId ? adapter.getChatTitle() : null;
    currentChatId = chatId;
    ChatTags.state.chatId = chatId;
    clearTimeout(waitTimer);
    ChatTags.ui.addTag.reset();
    ChatTags.ui.tagMenu.setChat(chatId);
    ChatTags.ui.readerPanel.close();

    if (!chatId) {
      log(`not a chat page (${url.pathname})`);
      return;
    }
    log(`chat: ${chatId}`);
    waitForMessages(chatId);
  });

  // The site fills in messages a moment after the URL changes, so check a few
  // times before deciding the page can't be read.
  function waitForMessages(chatId, attempt = 1) {
    if (chatId !== currentChatId) return; // user already switched again

    const health = adapter.healthCheck();
    if (health.ok) {
      if (attempt > 20) ChatTags.ui.tagMenu.setUnreadable(false); // it showed up late after all
      log(`message list found (${health.messageCount} messages on the page)`);
      showRequestedTag(chatId);
      setTimeout(() => rememberDetails(chatId), 2000);
      return;
    }
    if (attempt === 20) {
      warn(`couldn't find ${adapter.name}'s messages on this page, the adapter may need an update`);
      ChatTags.ui.tagMenu.setUnreadable(true);
      showRequestedTag(chatId); // saved copies open even when the page can't be read
    }
    // Quick checks for the first 10 seconds, then a slow check every 5 seconds
    // in case the page is just very slow, so the notice can go away by itself.
    waitTimer = setTimeout(() => waitForMessages(chatId, attempt + 1), attempt < 20 ? 500 : 5000);
  }

  // A tag clicked in the toolbar window opens here, in its own chat.
  async function showRequestedTag(chatId) {
    const tagId = await ChatTags.storage.takeOpenRequest(chatId);
    if (!tagId) return;
    const chat = await ChatTags.storage.getChat(chatId, adapter.id);
    const tag = chat.tags.find((t) => t.id === tagId);
    if (tag && chatId === currentChatId) ChatTags.ui.readerPanel.open(tag, chat);
  }

  // The toolbar window asks which chat is open here, so it can reuse this tab.
  ChatTags.api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'which-chat') sendResponse({ site: adapter.id, chatId: currentChatId, account: getAccount() });
    if (message.type === 'show-requested-tag') {
      showRequestedTag(currentChatId);
      sendResponse(true);
    }
  });

  // Which of the user's accounts this page belongs to, on sites where the
  // address says so (only Gemini).
  function getAccount() {
    return adapter.getAccount && adapter.getAccount(new URL(location.href));
  }

  // Saves the chat's name and account for the toolbar window. After a chat
  // switch the tab can briefly keep the old chat's title, so an unchanged title
  // isn't trusted.
  function rememberDetails(chatId) {
    if (chatId !== currentChatId) return;
    const title = adapter.getChatTitle();
    ChatTags.storage.setDetails(chatId, adapter.id, {
      title: title === previousTitle ? null : title,
      account: getAccount(),
    });
  }

  // Debug helpers for the console (select the extension's context first).
  ChatTags.debug = () => log('page structure:\n' + JSON.stringify(adapter.describeStructure(), null, 2));
  ChatTags.debugTags = async () => {
    if (!ChatTags.state.chatId) return log('not on a chat page');
    log(JSON.stringify(await ChatTags.storage.getChat(ChatTags.state.chatId, adapter.id), null, 2));
  };
})();
