// Entry point: picks the adapter for this site and wires everything together.
// Must be listed last in manifest.json.
(() => {
  const { log, warn } = ChatTags;

  const adapter = Object.values(ChatTags.adapters).find((a) => a.matches(new URL(location.href)));
  if (!adapter) return;

  log(`loaded (site: ${adapter.id})`);
  ChatTags.ui.addTag.init(adapter);
  ChatTags.ui.tagMenu.init(adapter);
  ChatTags.ui.readerPanel.init(adapter);

  let currentChatId; // starts undefined so the first page is always reported
  let waitTimer = null;

  ChatTags.navigation.watch((url) => {
    const chatId = adapter.getChatId(url);
    if (chatId === currentChatId) return; // same chat, e.g. only ?query changed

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

  // Claude fills in messages a moment after the URL changes, so check a few
  // times before deciding the page can't be read.
  function waitForMessages(chatId, attempt = 1) {
    if (chatId !== currentChatId) return; // user already switched again

    const health = adapter.healthCheck();
    if (health.ok) {
      log(`message list found (${health.messageCount} messages on the page)`);
      return;
    }
    if (attempt >= 20) {
      warn("couldn't find Claude's message list on this page, the adapter may need an update");
      return;
    }
    waitTimer = setTimeout(() => waitForMessages(chatId, attempt + 1), 500);
  }

  // Debug helpers for the console (select the extension's context first).
  ChatTags.debug = () => log('page structure:\n' + JSON.stringify(adapter.describeStructure(), null, 2));
  ChatTags.debugTags = async () => {
    if (!ChatTags.state.chatId) return log('not on a chat page');
    log(JSON.stringify(await ChatTags.storage.getChat(ChatTags.state.chatId, adapter.id), null, 2));
  };
})();
