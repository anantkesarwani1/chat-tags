// Adapter for gemini.google.com.
// This is the ONLY file that knows how Gemini's page is built. If Gemini
// changes its page and the extension stops finding messages, fix it here.
//
// What we rely on:
//   - chat URLs end in /app/<16 letters and digits>, or /gem/<gem>/<id>
//   - a turn (question + answer) is .conversation-container, its id attribute
//     is the turn's id
//   - the question's text is `user-query .query-text`
//   - the answer's text is `model-response message-content`
// Gemini is built from its own elements (<user-query>, <code-block>…). Their
// names say what they are, so they're used here rather than its class names
// where possible.
(() => {
  const CHAT_PATH = /\/(?:app|gem\/[\w-]+)\/([0-9a-f]{12,32})(?:\/|$)/i;
  const USER_SELECTOR = 'user-query .query-text';
  const ANSWER_SELECTOR = 'model-response message-content';
  const MESSAGE_SELECTOR = `${USER_SELECTOR}, ${ANSWER_SELECTOR}`;
  const TURN_SELECTOR = '.conversation-container';

  // Parts of a message that are not its content: hidden "You said" headings,
  // source chips and footnotes, pictures, embedded mini apps, feedback forms,
  // toolbars of tables and code, icons (which are letters in an icon font) and
  // KaTeX's visual math (the MathML part stays). Long questions are marked
  // aria-hidden, so that can't be used as a sign here.
  const NON_CONTENT_SELECTOR = [
    '.cdk-visually-hidden',
    'sources-carousel-inline',
    'source-footnote',
    'single-image',
    'mini-app',
    'web-preview',
    'base-feedback-form',
    'model-thoughts',
    '.table-footer',
    '.code-block-decoration',
    '.ec-cue',
    'mat-icon',
    'mat-menu',
    'gem-icon',
    'gem-popover',
    '.katex-html',
    '[hidden]',
  ].join(', ');

  const lastFont = {}; // see getMessageFont

  // While Gemini shows its thinking, that text is a message-content as well.
  const isMessage = (el) => !el.closest('model-thoughts');

  function getMessageElements() {
    return [...document.querySelectorAll(MESSAGE_SELECTOR)].filter(isMessage);
  }

  function findMessageElement(node) {
    if (!node) return null;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    const message = el && el.closest(MESSAGE_SELECTOR);
    return message && isMessage(message) ? message : null;
  }

  function getAuthor(message) {
    if (message.closest('user-query')) return 'user';
    return message.closest('model-response') ? 'assistant' : null;
  }

  ChatTags.adapters.gemini = {
    id: 'gemini',
    name: 'Gemini',

    matches(url) {
      return url.hostname === 'gemini.google.com';
    },

    // null on pages that aren't a saved chat (home page, settings…).
    getChatId(url) {
      const match = url.pathname.match(CHAT_PATH);
      return match ? match[1].toLowerCase() : null;
    },

    // With several Google accounts, Gemini puts the account's number in the
    // address (/u/2/app/… is the third one). Nothing there means the first.
    getAccount(url) {
      const match = url.pathname.match(/^\/u\/(\d{1,2})\//);
      return match ? match[1] : '0';
    },

    getChatUrl(chatId, account) {
      const prefix = account && account !== '0' ? `/u/${account}` : '';
      return `https://gemini.google.com${prefix}/app/${chatId}`;
    },

    // The browser tab says "<chat name> - Google Gemini".
    getChatTitle() {
      const title = document.title.replace(/[\u200e\u200f]/g, '').trim();
      const name = title.replace(/\s+[-–—]\s+(?:Google )?Gemini$/, '');
      return name && name !== title ? name.slice(0, 200) : null;
    },

    getMessageElements,
    findMessageElement,
    getAuthor,

    // False while Gemini is still writing this reply. Only the newest turn can
    // be unfinished, so an unexpected state further up never blocks tagging.
    isMessageComplete(message) {
      if (getAuthor(message) === 'user') return true;
      const turns = document.querySelectorAll(TURN_SELECTOR);
      const newest = turns[turns.length - 1];
      if (!newest || !newest.contains(message)) return true;
      if (message.querySelector('[aria-busy="true"]')) return false;
      const footer = newest.querySelector('model-response .response-footer');
      return !footer || footer.classList.contains('complete');
    },

    // Gemini's own id for the turn (stable, but not in chat order), or null.
    // The question and the answer share it, so the author is added.
    getMessageId(message) {
      const turn = message.closest(TURN_SELECTOR);
      const author = getAuthor(message);
      return turn && author && /^[\w-]{1,80}$/.test(turn.id) ? `${turn.id}-${author}` : null;
    },

    // The font Gemini uses for message text right now, see claude.js.
    getMessageFont(author) {
      const message = getMessageElements().find((m) => getAuthor(m) === author);
      const text = message && message.querySelector('p, li');
      if (text) lastFont[author] = getComputedStyle(text).fontFamily;
      return lastFont[author] || null;
    },

    // Gemini sets no font for the page as a whole, so take its chat box's.
    getInterfaceFont() {
      const box = document.querySelector('rich-textarea');
      return box ? getComputedStyle(box).fontFamily : 'system-ui';
    },

    nonContentSelector: NON_CONTENT_SELECTOR,

    // Tables, code and other parts of an answer sit inside Gemini's own
    // elements, and words that can be expanded are buttons in the middle of a
    // sentence. Normally a copy leaves both out; here their text is content.
    isContentElement(el) {
      return el.localName.includes('-') || el.matches('expansion-link button');
    },

    // Where to put our tag button: top-right of the chat, below Gemini's own
    // buttons. Returns viewport coordinates { top, right }.
    getMenuAnchor() {
      const chat = document.querySelector('chat-window');
      const bar = document.querySelector('top-bar-actions');
      const c = chat && chat.getBoundingClientRect();
      const b = bar && bar.getBoundingClientRect();
      const top = Math.max(64, b && b.height > 0 ? b.bottom + 8 : 0);
      return { top, right: (c && c.width > 0 ? c.right : window.innerWidth) - 20 };
    },

    healthCheck() {
      const messageCount = getMessageElements().length;
      return { ok: messageCount > 0, messageCount };
    },

    // For ChatTags.debug(): element names and counts only, never message text.
    describeStructure() {
      const messages = getMessageElements();
      const last = messages[messages.length - 1];
      const inside = {};
      for (const el of last ? last.querySelectorAll('*') : []) {
        inside[el.localName] = (inside[el.localName] || 0) + 1;
      }
      return {
        messagesOnPage: messages.length,
        turnsOnPage: document.querySelectorAll(TURN_SELECTOR).length,
        insideLastMessage: inside,
      };
    },
  };
})();
