// Entry point: picks the adapter for this site and wires everything together.
// Must be listed last in manifest.json.
(() => {
  const { log, warn } = ChatTags;

  const adapter = Object.values(ChatTags.adapters).find((a) => a.matches(new URL(location.href)));
  if (!adapter) return;

  log(`loaded (site: ${adapter.id})`);

  let currentChatId; // starts undefined so the first page is always reported
  let waitTimer = null;

  ChatTags.navigation.watch((url) => {
    const chatId = adapter.getChatId(url);
    if (chatId === currentChatId) return; // same chat, e.g. only ?query changed

    currentChatId = chatId;
    ChatTags.state.chatId = chatId;
    clearTimeout(waitTimer);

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
      log('page structure:\n' + JSON.stringify(adapter.describeStructure(), null, 2));
      return;
    }
    if (attempt >= 20) {
      warn("couldn't find Claude's message list on this page — the adapter may need an update");
      return;
    }
    waitTimer = setTimeout(() => waitForMessages(chatId, attempt + 1), 500);
  }

  // For debugging from the console (select the "Chat Tags (dev)" context first).
  ChatTags.debug = () => log('page structure:\n' + JSON.stringify(adapter.describeStructure(), null, 2));
})();
