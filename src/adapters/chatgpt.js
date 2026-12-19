// Adapter for chatgpt.com.
// This is the ONLY file that knows how ChatGPT's page is built. If ChatGPT
// changes its page and the extension stops finding messages, fix it here.
//
// What we rely on:
//   - chat URLs end in /c/<uuid>, also inside projects and custom GPTs
//   - a turn (question + answer) is [data-turn-key], and inside it
//       data-talvt-turn-state="complete"   once the answer is finished
//   - each message is [data-chatgpt-search-unit-key="<turn>:<n>:user|assistant"]
//       data-chatgpt-search-message-ids    its id(s)
//       data-response-body="<uuid>"        the answer's id, inside the message
// ChatGPT's CSS class names are generated, so they're never used here.
(() => {
  const CHAT_PATH = /\/c\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|$)/i;
  const MESSAGE_SELECTOR = '[data-chatgpt-search-unit-key]';
  const TURN_SELECTOR = '[data-turn-key]';
  const STATE_SELECTOR = '[data-talvt-turn-state]';

  // Parts of a message that are not its content: the hidden "You said /
  // ChatGPT said" headings, copy buttons and the "can make mistakes" line,
  // source chips ("OpenAI +2"), pictures with their source links, live status
  // text and decorative markup (incl. KaTeX's visual math; the MathML part stays).
  const NON_CONTENT_SELECTOR = [
    '[data-conversation-role]',
    '[data-markdown-copy="exclude"]',
    '[data-d-component="badge"][data-d-hoverable]',
    '[data-d-component="image"]',
    '[aria-live]',
    '[role="status"]',
    '[aria-hidden="true"]',
    '[hidden]',
  ].join(', ');

  const lastFont = {}; // see getMessageFont

  // Like Claude, ChatGPT only keeps the messages near the viewport on the page.
  function getMessageElements() {
    return [...document.querySelectorAll(`main ${MESSAGE_SELECTOR}`)];
  }

  function findMessageElement(node) {
    if (!node) return null;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const message = el && el.closest(MESSAGE_SELECTOR);
    return message && message.closest('main') ? message : null;
  }

  function getAuthor(message) {
    const role = message.getAttribute('data-chatgpt-search-unit-key').split(':').pop();
    return role === 'user' || role === 'assistant' ? role : null;
  }

  ChatTags.adapters.chatgpt = {
    id: 'chatgpt',
    name: 'ChatGPT',

    matches(url) {
      return url.hostname === 'chatgpt.com';
    },

    // null on pages that aren't a saved chat (home page, temporary chats…).
    getChatId(url) {
      const match = url.pathname.match(CHAT_PATH);
      return match ? match[1].toLowerCase() : null;
    },

    getChatUrl(chatId) {
      return `https://chatgpt.com/c/${chatId}`;
    },

    // ChatGPT puts just the chat's name in the browser tab.
    getChatTitle() {
      const title = document.title.trim();
      return title && !/^ChatGPT\b/.test(title) ? title.slice(0, 200) : null;
    },

    getMessageElements,
    findMessageElement,
    getAuthor,

    // False while ChatGPT is still writing this reply. Only the newest turn can
    // be unfinished, so an unexpected state further up never blocks tagging.
    isMessageComplete(message) {
      if (getAuthor(message) === 'user') return true;
      const turns = document.querySelectorAll(`main ${TURN_SELECTOR}`);
      const newest = turns[turns.length - 1];
      if (!newest || !newest.contains(message)) return true;
      const state = message.closest(STATE_SELECTOR);
      return !state || state.getAttribute('data-talvt-turn-state') === 'complete';
    },

    // ChatGPT's own id for the message (stable, but not in chat order), or null.
    getMessageId(message) {
      const body = message.querySelector('[data-response-body]');
      const ids = message.getAttribute('data-chatgpt-search-message-ids') || '';
      const id = (body && body.getAttribute('data-response-body')) || ids.trim().split(/\s+/)[0];
      return /^[\w-]{1,100}$/.test(id) ? id : null;
    },

    // The font ChatGPT uses for message text right now, see claude.js.
    getMessageFont(author) {
      const message = getMessageElements().find((m) => getAuthor(m) === author);
      const text = message && message.querySelector('p, li, [dir="auto"]');
      if (text) lastFont[author] = getComputedStyle(text).fontFamily;
      return lastFont[author] || null;
    },

    nonContentSelector: NON_CONTENT_SELECTOR,

    // ChatGPT sends every key press to its chat box unless you're typing in
    // another text field. It can't see into our sealed UI, so it would take the
    // tag name too. This is its own marker for "typing in here is separate".
    hostAttributes: { 'data-codex-character-input-boundary': '' },

    // Where to put our tag button: just below the right end of the header bar
    // (chat title, Share). Returns viewport coordinates { top, right }.
    getMenuAnchor() {
      const header = document.querySelector('main header');
      const h = header && header.getBoundingClientRect();
      if (h && h.width > 0 && h.height > 0) return { top: h.bottom + 8, right: h.right - 20 };
      return { top: 64, right: window.innerWidth - 20 };
    },

    healthCheck() {
      const messageCount = getMessageElements().length;
      return { ok: messageCount > 0, messageCount };
    },

    // For ChatTags.debug(): attribute names and counts only, never message text.
    describeStructure() {
      const messages = getMessageElements();
      const last = messages[messages.length - 1];
      const inside = {};
      for (const el of last ? last.querySelectorAll('*') : []) {
        for (const { name } of el.attributes) {
          const key = `${el.localName}[${name}]`;
          if (name !== 'class' && name !== 'style') inside[key] = (inside[key] || 0) + 1;
        }
      }
      return {
        messagesOnPage: messages.length,
        turnStates: [...document.querySelectorAll(STATE_SELECTOR)].map((el) => el.getAttribute('data-talvt-turn-state')),
        insideLastMessage: inside,
      };
    },
  };
})();
