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

  ChatTags.quote = { fromRange, normalize };
})();
