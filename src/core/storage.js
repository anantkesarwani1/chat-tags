// Saving and loading tags. One storage entry per chat, key "chat:<chatId>".
//
// {
//   version: 1, site: 'claude', chatId, nextColor,
//   title,    the chat's name, may be missing
//   account,  Gemini only: which Google account, '0' is the first
//   tags: [{ id, name, color, createdAt, messageKey, messageId, author,
//            quote: { exact, prefix, suffix, truncated } }],
//   messages: { [messageKey]: { html, text, savedAt } }   the saved copies
// }
(() => {
  const keyFor = (chatId) => `chat:${chatId}`;

  function emptyChat(chatId, site) {
    return { version: 1, site, chatId, nextColor: 0, tags: [], messages: {} };
  }

  function randomId() {
    return Math.random().toString(36).slice(2, 10);
  }

  async function getChat(chatId, site) {
    const key = keyFor(chatId);
    const result = await ChatTags.api.storage.local.get(key);
    return result[key] || emptyChat(chatId, site);
  }

  async function saveChat(chat) {
    await ChatTags.api.storage.local.set({ [keyFor(chat.chatId)]: chat });
  }

  // Adds a tag and (if not stored yet) the snapshot of its message.
  // Returns { tag, chat }.
  async function addTag(chatId, site, { name, quote, messageKey, messageId, author, snapshot, title, account }) {
    const chat = await getChat(chatId, site);
    const paletteSize = ChatTags.colors.palette.length;

    const tag = {
      id: 't_' + randomId(),
      name,
      color: chat.nextColor % paletteSize,
      createdAt: Date.now(),
      messageKey,
      messageId,
      author,
      quote,
    };
    chat.nextColor = (chat.nextColor + 1) % paletteSize;
    chat.tags.push(tag);
    // Several tags in one message share one copy of it: the newest.
    chat.messages[messageKey] = snapshot;
    if (title) chat.title = title;
    if (account) chat.account = account;

    await saveChat(chat);
    return { tag, chat };
  }

  async function renameTag(chatId, site, tagId, name) {
    const chat = await getChat(chatId, site);
    const tag = chat.tags.find((t) => t.id === tagId);
    if (!tag) return null;
    tag.name = name;
    await saveChat(chat);
    return tag;
  }

  // Removes a tag, and its saved message copy if no other tag uses it.
  // A chat left with no tags is removed from storage entirely.
  async function deleteTag(chatId, site, tagId) {
    const chat = await getChat(chatId, site);
    const tag = chat.tags.find((t) => t.id === tagId);
    if (!tag) return;
    chat.tags = chat.tags.filter((t) => t.id !== tagId);
    if (!chat.tags.some((t) => t.messageKey === tag.messageKey)) delete chat.messages[tag.messageKey];

    if (chat.tags.length === 0) {
      await ChatTags.api.storage.local.remove(keyFor(chatId));
    } else {
      await saveChat(chat);
    }
  }

  // Every chat that has tags, from all sites.
  async function listChats() {
    const all = await ChatTags.api.storage.local.get(null);
    return Object.entries(all)
      .filter(([key, chat]) => key.startsWith('chat:') && chat && Array.isArray(chat.tags) && chat.tags.length)
      .map(([, chat]) => chat);
  }

  // Deletes every tag of one site; the other sites' tags stay.
  async function deleteAll(site) {
    const chats = (await listChats()).filter((chat) => chat.site === site);
    await ChatTags.api.storage.local.remove(chats.map((chat) => keyFor(chat.chatId)));
  }

  // Keeps a tagged chat's title and account up to date (chats can be renamed,
  // accounts can get another number). Chats without tags are never stored.
  async function setDetails(chatId, site, { title, account }) {
    const chat = await getChat(chatId, site);
    if (!chat.tags.length) return;
    const newTitle = title || chat.title;
    const newAccount = account || chat.account;
    if (chat.title === newTitle && chat.account === newAccount) return;
    if (newTitle) chat.title = newTitle;
    if (newAccount) chat.account = newAccount;
    await saveChat(chat);
  }

  // Chat order: message ids sort by creation time. Within one message, tags
  // follow the position of their text in the message.
  function sortedTags(chat) {
    const positionInMessage = (tag) => {
      const message = chat.messages[tag.messageKey];
      const index = message ? message.text.indexOf(tag.quote.exact) : -1;
      return index < 0 ? 0 : index;
    };
    // Claude's message ids (UUIDv7) start with the time, so they sort in chat
    // order. ChatGPT's and Gemini's are random: there, messages go in the order they were
    // first tagged.
    const idsHaveTime = chat.tags.every((tag) => /^[0-9a-f]{8}-[0-9a-f]{4}-7/i.test(tag.messageId || ''));
    const firstTagged = {};
    for (const { messageKey, createdAt } of chat.tags) {
      firstTagged[messageKey] = Math.min(firstTagged[messageKey] || Infinity, createdAt);
    }
    return [...chat.tags].sort((a, b) => {
      if (a.messageKey !== b.messageKey) {
        if (idsHaveTime) return a.messageId < b.messageId ? -1 : 1;
        return firstTagged[a.messageKey] - firstTagged[b.messageKey];
      }
      return positionInMessage(a) - positionInMessage(b) || a.createdAt - b.createdAt;
    });
  }

  // The toolbar window leaves a note saying which tag to show, then opens its
  // chat in a tab. The chat page picks the note up once it has loaded. Notes
  // older than a minute are ignored, e.g. if the chat no longer exists.
  async function requestOpen(chatId, tagId) {
    await ChatTags.api.storage.local.set({ openRequest: { chatId, tagId, at: Date.now() } });
  }

  async function takeOpenRequest(chatId) {
    const { openRequest } = await ChatTags.api.storage.local.get('openRequest');
    if (!openRequest || openRequest.chatId !== chatId) return null;
    await ChatTags.api.storage.local.remove('openRequest');
    return Date.now() - openRequest.at < 60000 ? openRequest.tagId : null;
  }

  ChatTags.storage = {
    getChat, saveChat, addTag, renameTag, deleteTag,
    listChats, deleteAll, setDetails, sortedTags, requestOpen, takeOpenRequest,
  };
})();
