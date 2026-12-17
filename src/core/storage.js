// Saving and loading tags. One storage entry per chat, key "chat:<chatId>".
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
  async function addTag(chatId, site, { name, quote, messageKey, messageId, author, snapshot }) {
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
    // Several tags in one message share one copy of it.
    if (!chat.messages[messageKey]) chat.messages[messageKey] = snapshot;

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

  ChatTags.storage = { getChat, saveChat, addTag, renameTag, deleteTag };
})();
