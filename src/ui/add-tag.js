// The tagging flow:
//   select text in a message → "Add tag" button appears → click it →
//   type a name → Enter saves (Esc cancels) → the text flashes once.
(() => {
  const { log, warn } = ChatTags;

  let adapter = null;
  let button = null;
  let box = null;
  let input = null;

  // What the user is about to tag: set when the button appears, then
  // completed (quote + snapshot) when the name box opens, because Claude may
  // remove the message from the page while the user is typing.
  let pending = null;
  let pendingMarks = [];

  function init(siteAdapter) {
    adapter = siteAdapter;
    document.addEventListener('mouseup', onPointerUp);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', onDocumentMouseDown);
    // Scrolling moves the text away from the button: hide the button.
    document.addEventListener('scroll', onScroll, true);
  }

  // ---------- noticing a selection ----------

  function onPointerUp(event) {
    if (ChatTags.ui.isOwnEvent(event)) return;
    setTimeout(checkSelection, 0); // let the browser finish updating the selection
  }

  function onKeyUp(event) {
    if (ChatTags.ui.isOwnEvent(event)) return;
    if (event.shiftKey || event.key === 'Shift') setTimeout(checkSelection, 0); // keyboard selection
  }

  function onDocumentMouseDown(event) {
    if (ChatTags.ui.isOwnEvent(event)) return;
    if (box && !box.hidden) closeNameBox(); // click outside the name box = cancel
  }

  // While scrolling, the button (or name box) moves with the selected text, like
  // Claude's own popup. It's only hidden while that text is off screen.
  function onScroll() {
    if (!pending) return;
    if (box && !box.hidden) {
      removeMarks(pendingMarks); // redraw the grey highlight where the text is now
      pendingMarks = drawMarks(pending.range, 'pending');
    }
    for (const element of [button, box]) {
      if (!element || element.hidden) continue;
      const end = selectionEnd(pending.range);
      const offScreen = !end || end.bottom < 0 || end.top > window.innerHeight;
      element.style.visibility = offScreen ? 'hidden' : '';
      if (offScreen) continue;
      const { left, top } = positionNear(pending.range, element.offsetWidth, element.offsetHeight);
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
    }
  }

  function selectionEnd(range) {
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    return rects[rects.length - 1] || null;
  }

  function checkSelection() {
    if (box && !box.hidden) return; // busy naming a tag

    const selection = document.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return hideButton();
    const range = selection.getRangeAt(0);
    if (!range.toString().trim()) return hideButton();
    if (!ChatTags.state.chatId) return hideButton(); // e.g. /new before the first message

    const message = adapter.findMessageElement(range.startContainer);
    if (!message) return hideButton(); // not inside a message
    if (!adapter.isMessageComplete(message)) return hideButton(); // Claude still writing

    pending = { range: range.cloneRange(), message, chatId: ChatTags.state.chatId };
    showButton(range);
  }

  // ---------- the "Add tag" button ----------

  function ensureElements() {
    if (button && button.isConnected) return;
    const layer = ChatTags.ui.getLayer();

    button = document.createElement('button');
    button.className = 'add-button';
    button.type = 'button';
    button.textContent = '+ Add tag';
    button.hidden = true;
    // Keep the user's selection when the button is pressed.
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', openNameBox);
    layer.appendChild(button);

    box = document.createElement('div');
    box.className = 'name-box';
    box.hidden = true;
    input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 40;
    input.placeholder = 'Tag name, e.g. Roadmap';
    input.setAttribute('aria-label', 'Tag name');
    input.addEventListener('keydown', onInputKeyDown);
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.textContent = 'Enter to save · Esc to cancel';
    box.append(input, hint);
    layer.appendChild(box);
  }

  // Position for our UI: just below the end of the selection, kept on screen.
  function positionNear(range, width, height) {
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const end = rects[rects.length - 1] || range.getBoundingClientRect();
    let left = end.right - width / 2;
    let top = end.bottom + 8;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    if (top + height > window.innerHeight - 8) top = Math.max(8, end.top - height - 8); // no room below: go above
    return { left, top };
  }

  function showButton(range) {
    ensureElements();
    button.hidden = false;
    button.style.visibility = '';
    const { left, top } = positionNear(range, button.offsetWidth || 80, button.offsetHeight || 24);
    button.style.left = `${left}px`;
    button.style.top = `${top}px`;
  }

  function hideButton() {
    if (button) button.hidden = true;
  }

  // ---------- the name box ----------

  function openNameBox() {
    if (!pending) return;
    hideButton();

    // Capture everything now, while the message is surely still on the page.
    try {
      pending.quote = ChatTags.quote.fromRange(pending.range, pending.message);
      pending.snapshot = ChatTags.snapshot.take(pending.message, adapter);
      pending.messageId = adapter.getMessageId(pending.message);
      pending.author = adapter.getAuthor(pending.message);
    } catch (error) {
      warn('could not read the selected message', error);
      pending = null;
      return;
    }

    pendingMarks = drawMarks(pending.range, 'pending');
    box.hidden = false;
    box.style.visibility = '';
    input.value = '';
    const { left, top } = positionNear(pending.range, 220, box.offsetHeight || 64);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    input.focus();
  }

  function closeNameBox() {
    if (box) box.hidden = true;
    removeMarks(pendingMarks);
    pendingMarks = [];
    pending = null;
  }

  function onInputKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeNameBox();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) return shake();
      save(name);
    }
  }

  function shake() {
    box.classList.remove('shake');
    void box.offsetWidth; // restart the animation
    box.classList.add('shake');
  }

  async function save(name) {
    const item = pending;
    if (!item || item.chatId !== ChatTags.state.chatId) return closeNameBox();

    const messageKey = item.messageId
      ? `m_${item.messageId}`
      : `h_${ChatTags.snapshot.hash(item.snapshot.text)}`;

    try {
      const { tag, chat } = await ChatTags.storage.addTag(item.chatId, adapter.id, {
        name,
        quote: item.quote,
        messageKey,
        messageId: item.messageId,
        author: item.author,
        snapshot: item.snapshot,
        title: adapter.getChatTitle(),
        account: adapter.getAccount && adapter.getAccount(new URL(location.href)),
      });
      closeNameBox();
      document.getSelection().removeAllRanges();
      flash(item.range, tag.color);
      const colorName = ChatTags.colors.palette[tag.color].name;
      log(`saved tag "${name}" (${colorName}), ${chat.tags.length} tag(s) in this chat`);
    } catch (error) {
      warn('could not save the tag', error);
      shake();
    }
  }

  // ---------- highlight boxes over the text ----------
  // Drawn in our own layer on top of Claude's page, so Claude's page itself
  // is never changed. Works the same in Firefox and Chrome.

  function drawMarks(range, kind, color) {
    const layer = ChatTags.ui.getLayer();
    const marks = [];
    for (const rect of range.getClientRects()) {
      if (rect.width === 0 || rect.height === 0) continue;
      const mark = document.createElement('div');
      mark.className = `mark ${kind}`;
      mark.style.left = `${rect.left}px`;
      mark.style.top = `${rect.top}px`;
      mark.style.width = `${rect.width}px`;
      mark.style.height = `${rect.height}px`;
      if (color) mark.style.background = color;
      layer.appendChild(mark);
      marks.push(mark);
    }
    return marks;
  }

  function removeMarks(marks) {
    for (const mark of marks) mark.remove();
  }

  // Confirmation: the tagged text glows in the tag's colour, then fades out.
  function flash(range, colorIndex) {
    const marks = drawMarks(range, 'flash', ChatTags.colors.translucent(colorIndex, 0.45));
    setTimeout(() => removeMarks(marks), 2100);
  }

  // Called when the user switches chats.
  function reset() {
    hideButton();
    closeNameBox();
  }

  ChatTags.ui.addTag = { init, reset };
})();
