// Turns a text selection into a "quote": the selected words plus a few words
// before and after. The surrounding words make the quote unique even when the
// same phrase appears several times in a message, so we can find the exact
// spot again later (in the saved copy of the message).
(() => {
  const CONTEXT_CHARS = 32;
  const MAX_EXACT_CHARS = 500;

  function normalize(text) {
    return text.replace(/\s+/g, ' ').trim();
  }

  // `range` is the user's selection; `container` is the message element.
  // If the selection runs past the end of the message, it is cut off there.
  function fromRange(range, container) {
    const selected = range.cloneRange();
    if (!container.contains(selected.endContainer)) {
      selected.setEnd(container, container.childNodes.length);
    }

    const before = document.createRange();
    before.setStart(container, 0);
    before.setEnd(selected.startContainer, selected.startOffset);

    const after = document.createRange();
    after.setStart(selected.endContainer, selected.endOffset);
    after.setEnd(container, container.childNodes.length);

    let exact = normalize(selected.toString());
    const truncated = exact.length > MAX_EXACT_CHARS;
    if (truncated) exact = exact.slice(0, MAX_EXACT_CHARS);

    return {
      exact,
      prefix: normalize(before.toString()).slice(-CONTEXT_CHARS),
      suffix: normalize(after.toString()).slice(0, CONTEXT_CHARS),
      truncated,
    };
  }

  // ---------- finding a quote again (in the saved copy) ----------
  // Matching ignores all whitespace, because the saved copy and the live page
  // can space text differently (line breaks between list items, table cells…).

  const squash = (text) => (text || '').replace(/\s+/g, '');

  function commonSuffixLength(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
    return n;
  }

  function commonPrefixLength(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n++;
    return n;
  }

  // Returns a Range covering `quote` inside `root`, or null if it isn't there.
  function locate(root, quote) {
    // Flatten the text, remembering where each non-space character came from.
    const chars = [];
    const origin = [];
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const data = node.data;
      for (let i = 0; i < data.length; i++) {
        if (/\s/.test(data[i])) continue;
        chars.push(data[i]);
        origin.push([node, i]);
      }
    }
    const text = chars.join('');

    const exact = squash(quote.exact);
    const prefix = squash(quote.prefix);
    const suffix = squash(quote.suffix);

    // Try the whole quote; if it's missing (e.g. it included rendered maths
    // that the copy stores differently), fall back to its beginning.
    for (const needle of [exact, exact.slice(0, 30)]) {
      if (!needle) continue;
      let best = -1;
      let bestScore = -1;
      // Several matches? The words around the quote pick the right one.
      for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + 1)) {
        const score =
          commonSuffixLength(text.slice(Math.max(0, i - prefix.length), i), prefix) +
          commonPrefixLength(text.slice(i + needle.length, i + needle.length + suffix.length), suffix);
        if (score > bestScore) {
          best = i;
          bestScore = score;
        }
      }
      if (best === -1) continue;

      const [startNode, startOffset] = origin[best];
      const [endNode, endOffset] = origin[best + needle.length - 1];
      const range = root.ownerDocument.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset + 1);
      return range;
    }
    return null;
  }

  ChatTags.quote = { fromRange, normalize, locate };
})();
