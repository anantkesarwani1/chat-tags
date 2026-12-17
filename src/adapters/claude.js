// Adapter for claude.ai.
// This is the ONLY file that knows how claude.ai's page is built. If Claude
// changes its page and the extension stops finding messages, fix it here.
//
// What we rely on:
//   - chat URLs look like https://claude.ai/chat/<uuid>
//   - the message list has role="feed"
//   - each message is an <article> (or role="article") inside that feed
// We prefer these accessibility roles over CSS class names because class
// names change often; roles exist for screen readers and change rarely.
(() => {
  const CHAT_PATH = /^\/chat\/([0-9a-f-]{36})(?:[/?#]|$)/i;
  const FEED_SELECTOR = '[role="feed"]';
  const MESSAGE_SELECTOR = 'article, [role="article"]';

  function getFeed() {
    return document.querySelector(FEED_SELECTOR);
  }

  // All message elements currently on the page. Remember: Claude only keeps
  // ~20 messages near the viewport on the page, so this is never the whole chat.
  function getMessageElements() {
    const feed = getFeed();
    if (!feed) return [];
    // Skip anything nested inside another message (e.g. an <article> that
    // happens to appear inside message content).
    return [...feed.querySelectorAll(MESSAGE_SELECTOR)].filter(
      (el) => !el.parentElement.closest(MESSAGE_SELECTOR)
    );
  }

  // --- Debug helpers: describe the page structure so we can
  // choose stable hooks for tagging. Logs attribute names and short
  // values only, never message text.

  function shorten(value, max = 60) {
    return value.length > max ? value.slice(0, max) + '…' : value;
  }

  function attributesOf(el) {
    if (!el) return null;
    const out = {};
    for (const attr of el.attributes) out[attr.name] = shorten(attr.value);
    return out;
  }

  // Which data-*, id and aria-* attributes appear inside a message, how often,
  // and one sample value of each. Helps find a stable per-message id.
  function attributesInside(el) {
    const found = {};
    for (const node of el.querySelectorAll('*')) {
      for (const attr of node.attributes) {
        const name = attr.name;
        if (!(name.startsWith('data-') || name === 'id' || name.startsWith('aria-'))) continue;
        if (!found[name]) found[name] = { count: 0, sample: shorten(attr.value, 40), on: node.tagName.toLowerCase() };
        found[name].count++;
      }
    }
    return found;
  }

  function describeMessage(el) {
    if (!el) return null;
    return {
      element: el.tagName.toLowerCase(),
      attributes: attributesOf(el),
      parentAttributes: attributesOf(el.parentElement),
      grandparentAttributes: attributesOf(el.parentElement && el.parentElement.parentElement),
      attributesInside: attributesInside(el),
    };
  }

  ChatTags.adapters.claude = {
    id: 'claude',

    matches(url) {
      return url.hostname === 'claude.ai';
    },

    // Returns the chat's id, or null on pages that aren't a saved chat
    // (e.g. /new before the first message is sent, /recents, settings).
    getChatId(url) {
      const match = url.pathname.match(CHAT_PATH);
      return match ? match[1].toLowerCase() : null;
    },

    getMessageElements,

    // Can we see the message list? Used to show a calm "update needed" notice
    // later if Claude changes its page.
    healthCheck() {
      const messages = getMessageElements();
      return { ok: !!getFeed() && messages.length > 0, messageCount: messages.length };
    },

    describeStructure() {
      const feed = getFeed();
      const messages = getMessageElements();
      return {
        feedFound: !!feed,
        feedAttributes: attributesOf(feed),
        messagesOnPage: messages.length,
        firstMessageOnPage: describeMessage(messages[0]),
        lastMessageOnPage: describeMessage(messages[messages.length - 1]),
      };
    },
  };
})();
