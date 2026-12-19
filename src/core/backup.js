// Export and import of all tags, from every chat. Used by the toolbar popup only.
(() => {
  const FORMAT = 'chat-tags-backup';
  const VERSION = 1;

  // An error whose message is safe and useful to show to the user.
  class BackupError extends Error {}

  // Returns { text, tagCount, sites }: the file's contents and what's in it.
  async function exportAll() {
    const chats = await ChatTags.storage.listChats();
    const tagCount = chats.reduce((sum, chat) => sum + chat.tags.length, 0);
    const text = JSON.stringify(
      { format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), chats },
      null,
      2
    );
    return { text, tagCount, sites: [...new Set(chats.map((chat) => chat.site))] };
  }

  // Adds the file's tags to the stored ones. Tags that already exist (same id)
  // are left exactly as they are, so importing never overwrites or deletes.
  // Returns { added, existing, skipped }.
  async function importAll(text) {
    const chats = parse(text);
    const changes = {};
    const result = { added: 0, existing: 0, skipped: 0 };

    for (const raw of chats) {
      const incoming = cleanChat(raw);
      if (!incoming) {
        result.skipped += 1;
        continue;
      }
      result.skipped += incoming.skipped;

      const key = `chat:${incoming.chatId}`;
      const chat = changes[key] || (await ChatTags.storage.getChat(incoming.chatId, incoming.site));
      const known = new Set(chat.tags.map((tag) => tag.id));
      let added = 0;

      for (const tag of incoming.tags) {
        if (known.has(tag.id)) {
          result.existing += 1;
          continue;
        }
        known.add(tag.id);
        chat.tags.push(tag);
        if (!chat.messages[tag.messageKey]) chat.messages[tag.messageKey] = incoming.messages[tag.messageKey];
        added += 1;
      }
      if (!added) continue;
      if (!chat.title && incoming.title) chat.title = incoming.title;
      if (!chat.account && incoming.account) chat.account = incoming.account;
      // Continue the colour cycle after the newest tags.
      chat.nextColor = chat.tags.length % ChatTags.colors.palette.length;
      changes[key] = chat;
      result.added += added;
    }

    // One single write, so a failure can't leave a half-finished import.
    if (result.added) await ChatTags.api.storage.local.set(changes);
    return result;
  }

  // ---------- checking the file ----------
  // A file can be damaged or edited by hand, so only known fields with the
  // right types are copied. The message HTML is sanitised again when shown.

  function parse(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new BackupError("This file isn't a Chat Tags export.");
    }
    if (!data || data.format !== FORMAT || !Array.isArray(data.chats)) {
      throw new BackupError("This file isn't a Chat Tags export.");
    }
    if (data.version !== VERSION) {
      throw new BackupError('This file is from a newer version of Chat Tags. Update the extension first.');
    }
    return data.chats;
  }

  const isText = (value) => typeof value === 'string';
  const isId = (value) => isText(value) && /^[\w-]{1,200}$/.test(value);
  const isMessageKey = (value) => isId(value) && /^[mh]_/.test(value);

  function cleanChat(raw) {
    if (!raw || !isId(raw.chatId) || !isId(raw.site) || !Array.isArray(raw.tags)) return null;
    const messages = {};
    for (const [key, message] of Object.entries(raw.messages || {})) {
      if (!isMessageKey(key) || !message || !isText(message.html) || !isText(message.text)) continue;
      messages[key] = { html: message.html, text: message.text, savedAt: Number(message.savedAt) || Date.now() };
    }
    const tags = raw.tags.map((tag) => cleanTag(tag, messages)).filter(Boolean);
    const title = isText(raw.title) ? raw.title.slice(0, 200) : null;
    const account = /^\d{1,2}$/.test(raw.account) ? String(raw.account) : null;
    return { chatId: raw.chatId, site: raw.site, title, account, tags, messages, skipped: raw.tags.length - tags.length };
  }

  function cleanTag(tag, messages) {
    if (!tag || !isId(tag.id) || !isText(tag.name) || !tag.name.trim()) return null;
    // A tag without its saved message would have nothing to open.
    if (!isMessageKey(tag.messageKey) || !messages[tag.messageKey]) return null;
    if (!tag.quote || !isText(tag.quote.exact)) return null;
    const { exact, prefix, suffix, truncated } = tag.quote;
    return {
      id: tag.id,
      name: tag.name.trim().slice(0, 40),
      color: Number.isInteger(tag.color) && ChatTags.colors.palette[tag.color] ? tag.color : 0,
      createdAt: Number(tag.createdAt) || Date.now(),
      messageKey: tag.messageKey,
      messageId: isText(tag.messageId) ? tag.messageId : null,
      author: tag.author === 'user' || tag.author === 'assistant' ? tag.author : null,
      quote: {
        exact,
        prefix: isText(prefix) ? prefix : '',
        suffix: isText(suffix) ? suffix : '',
        truncated: truncated === true,
      },
    };
  }

  ChatTags.backup = { exportAll, importAll, BackupError };
})();
