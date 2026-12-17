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

  function copyChildren(source, target, doc, removeSelector) {
    for (const node of source.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.appendChild(doc.createTextNode(node.data));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      const name = node.localName.toLowerCase();
      if (DROP.has(name)) continue;
      if (name.includes('-')) continue; // custom elements, e.g. other extensions' buttons
      if (removeSelector && node.matches(removeSelector)) continue;

      const isMath = node.namespaceURI === MATHML_NS && MATHML.has(name);
      if (isMath || (node.namespaceURI !== MATHML_NS && KEEP.has(name))) {
        const copy = isMath ? doc.createElementNS(MATHML_NS, name) : doc.createElement(name);
        copyAttributes(node, copy, name);
        target.appendChild(copy);
        copyChildren(node, copy, doc, removeSelector);
      } else {
        copyChildren(node, target, doc, removeSelector); // unwrap
      }
    }
  }

  // Returns a clean element (in a detached document, so nothing in it can load
  // or run) containing a safe copy of `source`'s content.
  function sanitize(source, removeSelector) {
    const doc = document.implementation.createHTMLDocument('');
    const root = doc.createElement('div');
    copyChildren(source, root, doc, removeSelector);
    return root;
  }

  // Snapshot of a live message element, ready to store.
  function take(message, removeSelector) {
    const clean = sanitize(message, removeSelector);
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

  ChatTags.snapshot = { take, sanitize, hash };
})();
