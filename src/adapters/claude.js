// Adapter for claude.ai.
// This is the ONLY file that knows how claude.ai's page is built. If Claude
// changes its page and the extension stops finding messages, fix it here.
//
// What we rely on:
//   - chat URLs look like https://claude.ai/chat/<uuid>
//   - the message list has role="feed"
//   - each message is an <article> inside that feed, with
//       data-of="<uuid>"                 a stable message id (time-ordered)
//       data-perf-row="human|assistant"  who wrote it
//       data-perf-row-streaming="true"   while Claude is still writing it
// We prefer roles and data attributes over CSS class names, which change often.
(() => {
  const CHAT_PATH = /^\/chat\/([0-9a-f-]{36})(?:[/?#]|$)/i;
  const FEED_SELECTOR = '[role="feed"]';
  const MESSAGE_SELECTOR = 'article, [role="article"]';

  // Parts of a message that are not its content: Claude's hidden
  // "You said / Claude responded" headings (marked data-find-omitted), the
  // copy/edit/retry toolbar, live status text (e.g. the "thinking" summary),
  // decorative hidden markup (incl. KaTeX's visual math; the MathML part stays)
  // and timestamps.
  const NON_CONTENT_SELECTOR = [
    '[data-find-omitted]',
    '[aria-label="Message actions"]',
    '[aria-live]',
    '[role="status"]',
    '[aria-hidden="true"]',
    'time',
  ].join(', ');

  function getFeed() {
    return document.querySelector(FEED_SELECTOR);
  }

  // All message elements currently on the page. Remember: Claude only keeps
  // ~20 messages near the viewport on the page, so this is never the whole chat.
  const lastFont = {}; // see getMessageFont

  function getMessageElements() {
    const feed = getFeed();
    if (!feed) return [];
    // Skip anything nested inside another message.
    return [...feed.querySelectorAll(MESSAGE_SELECTOR)].filter(
      (el) => !el.parentElement.closest(MESSAGE_SELECTOR)
    );
  }

  // The message element containing `node`, or null if `node` is not inside
  // a message (sidebar, reply box, header…).
  function findMessageElement(node) {
    const feed = getFeed();
    if (!feed || !node) return null;
    let el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    let message = el && el.closest(MESSAGE_SELECTOR);
    if (!message || !feed.contains(message)) return null;
    // Use the outermost message element.
    let outer;
    while ((outer = message.parentElement && message.parentElement.closest(MESSAGE_SELECTOR)) && feed.contains(outer)) {
      message = outer;
    }
    return message;
  }

  // --- Debug helpers: describe the page structure (attribute names and short
  // values only, never message text).

  function shorten(value, max = 60) {
    return value.length > max ? value.slice(0, max) + '…' : value;
  }

  function attributesOf(el) {
    if (!el) return null;
    const out = {};
    for (const attr of el.attributes) out[attr.name] = shorten(attr.value);
    return out;
  }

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
    name: 'Claude',

    matches(url) {
      return url.hostname === 'claude.ai';
    },

    // The chat's id, or null on pages that aren't a saved chat
    // (e.g. /new before the first message is sent, /recents, settings).
    getChatId(url) {
      const match = url.pathname.match(CHAT_PATH);
      return match ? match[1].toLowerCase() : null;
    },

    getChatUrl(chatId) {
      return `https://claude.ai/chat/${chatId}`;
    },

    // The chat's name, from the browser tab title ("My chat - Claude").
    // null while the chat has no name yet.
    getChatTitle() {
      const title = document.title.replace(/\s+[-–|\\]\s+Claude$/, '').trim();
      return title && title !== 'Claude' ? title.slice(0, 200) : null;
    },

    getMessageElements,
    findMessageElement,

    // False while Claude is still writing this reply.
    isMessageComplete(message) {
      return (
        message.getAttribute('data-perf-row-streaming') !== 'true' &&
        !message.querySelector('[data-is-streaming="true"]')
      );
    },

    // Claude's own id for the message (stable; sorts in chat order), or null.
    getMessageId(message) {
      return message.getAttribute('data-of') || null;
    },

    // "user", "assistant" or null.
    getAuthor(message) {
      const row = message.getAttribute('data-perf-row');
      if (row === 'human') return 'user';
      if (row === 'assistant') return 'assistant';
      return null;
    },

    // The font Claude currently uses for message text from this author (Claude
    // shows your messages and its replies in different fonts, and the user can
    // change them in Claude's settings). Read from a message on the page right
    // now, so it follows the user's choice. If no such message is loaded, the
    // last font seen for that author is reused; null if there is none yet.
    getMessageFont(author) {
      const message = getMessageElements().find((m) => this.getAuthor(m) === author);
      const text = message && message.querySelector('p, li');
      if (text) lastFont[author] = getComputedStyle(text).fontFamily;
      return lastFont[author] || null;
    },

    nonContentSelector: NON_CONTENT_SELECTOR,

    // Where to put our tag button: just below the right end of the chat's
    // header bar (title, Share, panel buttons), so it never covers them.
    // Returns viewport coordinates { top, right }.
    getMenuAnchor() {
      const header = document.querySelector('main header, main [role="banner"]');
      const h = header && header.getBoundingClientRect();
      if (h && h.width > 0 && h.height > 0) return { top: h.bottom + 8, right: h.right - 12 };
      const main = document.querySelector('main');
      const m = main && main.getBoundingClientRect();
      if (m && m.width > 0) return { top: m.top + 64, right: m.right - 16 };
      return { top: 64, right: window.innerWidth - 16 };
    },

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
