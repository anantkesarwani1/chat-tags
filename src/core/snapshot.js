// Makes a clean, safe copy of a message: its content and basic formatting
// (headings, paragraphs, lists, tables, code, links, math), nothing else.
//
// Why so strict: the copy is shown again later inside our own panel, so it
// must never contain scripts, images that load from the internet, buttons,
// or things other extensions injected. We build the copy from an allow-list:
// anything not explicitly allowed is either dropped or "unwrapped" (its text
// kept, the element itself removed).
(() => {
  const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

  // Elements kept as they are (without their attributes, except a few below).
  const KEEP = new Set([
    'p', 'br', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'dl', 'dt', 'dd',
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
    'pre', 'code', 'kbd', 'samp', 'blockquote', 'hr',
    'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'sup', 'sub', 'small',
    'a',
  ]);

  // MathML elements (Firefox and Chrome draw these natively).
  const MATHML = new Set([
    'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext', 'mspace',
    'msup', 'msub', 'msubsup', 'mfrac', 'msqrt', 'mroot', 'mstyle', 'mpadded',
    'mphantom', 'menclose', 'mover', 'munder', 'munderover', 'mtable', 'mtr', 'mtd',
    'mmultiscripts', 'mprescripts', 'none',
  ]);

  // Elements dropped together with everything inside them.
  const DROP = new Set([
    'script', 'style', 'link', 'meta', 'template', 'noscript',
    'button', 'input', 'textarea', 'select', 'option', 'form', 'label',
    'img', 'picture', 'svg', 'canvas', 'video', 'audio', 'iframe', 'object', 'embed',
    'annotation', 'annotation-xml',
  ]);

  // Attributes kept, per element.
  const ALLOWED_ATTRIBUTES = {
    a: ['href'],
    th: ['colspan', 'rowspan'],
    td: ['colspan', 'rowspan'],
    ol: ['start'],
    math: ['display'],
    mo: ['stretchy', 'fence', 'separator', 'lspace', 'rspace'],
    mi: ['mathvariant'],
    mover: ['accent'],
    munder: ['accentunder'],
    mtd: ['columnspan', 'rowspan'],
  };

  function copyAttributes(from, to, name) {
    for (const attrName of ALLOWED_ATTRIBUTES[name] || []) {
      const value = from.getAttribute(attrName);
      if (value === null) continue;
      if (attrName === 'href' && !/^https?:\/\//i.test(value)) continue; // no javascript: links
      to.setAttribute(attrName, value);
    }
  }

  // ---------- code blocks ----------
  // Some sites (ChatGPT) build code blocks from plain <div>s, so the copy would
  // look like ordinary text. What gives them away is how they're shown: a block
  // in a code font. Only works on the live page, where styles are known.

  const CODE_FONT = /mono|consolas|menlo|courier|source code/i;
  const isInline = (style) => /^(inline|contents|none)/.test(style.display);

  function isUnmarkedCodeBlock(node) {
    if (node.querySelector('pre, table') || !node.textContent.trim()) return false;
    const style = getComputedStyle(node);
    return !isInline(style) && CODE_FONT.test(style.fontFamily);
  }

  const BLOCK_TAGS = new Set(['div', 'p', 'li', 'tr']);

  // The text of a code block with its line breaks, whether lines are separated
  // by "\n", <br> or one element per line.
  function codeText(root, { skip = () => false, isBlock = (el) => BLOCK_TAGS.has(el.localName) } = {}) {
    let text = '';
    const newLine = () => {
      if (text && !text.endsWith('\n')) text += '\n';
    };
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) text += child.data;
        if (child.nodeType !== Node.ELEMENT_NODE || skip(child)) continue;
        if (child.localName === 'br') {
          text += '\n';
          continue;
        }
        const block = isBlock(child);
        if (block) newLine();
        walk(child);
        if (block) newLine();
      }
    };
    walk(root);
    return text.replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, '').replace(/^\s*\n|\s+$/g, '');
  }

  function copyCodeBlock(node, doc, removeSelector) {
    const code = doc.createElement('code');
    code.textContent = codeText(node, {
      skip: (el) => DROP.has(el.localName) || (removeSelector && el.matches(removeSelector)),
      isBlock: (el) => !isInline(getComputedStyle(el)),
    });
    const pre = doc.createElement('pre');
    pre.appendChild(code);
    return pre;
  }

  function copyChildren(source, target, doc, removeSelector, live) {
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.appendChild(doc.createTextNode(node.data));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      const name = node.localName.toLowerCase();
      if (removeSelector && node.matches(removeSelector)) continue;
      // Custom elements ("x-y") are usually other extensions' buttons, but some
      // sites put content in them. The adapter knows.
      if ((DROP.has(name) || name.includes('-')) && !(live && live.isContentElement(node))) continue;

      if (live && name !== 'pre' && node.namespaceURI !== MATHML_NS && !node.closest('pre') && isUnmarkedCodeBlock(node)) {
        target.appendChild(copyCodeBlock(node, doc, removeSelector));
        continue;
      }

      const isMath = node.namespaceURI === MATHML_NS && MATHML.has(name);
      if (isMath || (node.namespaceURI !== MATHML_NS && KEEP.has(name))) {
        const copy = isMath ? doc.createElementNS(MATHML_NS, name) : doc.createElement(name);
        copyAttributes(node, copy, name);
        target.appendChild(copy);
        copyChildren(node, copy, doc, removeSelector, live);
      } else {
        copyChildren(node, target, doc, removeSelector, live); // unwrap
      }
    }
  }

  // Returns a clean element (in a detached document, so nothing in it can load
  // or run) containing a safe copy of `source`'s content.
  // `live` is given when source is on the page right now, so its styles can be
  // read: { isContentElement(el) }, see the adapters.
  function sanitize(source, removeSelector, live = null) {
    const doc = document.implementation.createHTMLDocument('');
    const root = doc.createElement('div');
    copyChildren(source, root, doc, removeSelector, live);
    return root;
  }

  // Snapshot of a live message element, ready to store.
  function take(message, adapter) {
    const isContentElement = adapter.isContentElement || (() => false);
    const clean = sanitize(message, adapter.nonContentSelector, { isContentElement });
    return {
      html: clean.innerHTML,
      text: ChatTags.quote.normalize(clean.textContent),
      savedAt: Date.now(),
    };
  }

  // Short stable hash of a string (FNV-1a), used as an id when Claude's own
  // message id is missing.
  function hash(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  }

  ChatTags.snapshot = { take, sanitize, hash, codeText };
})();
