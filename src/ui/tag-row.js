// One tag in a list: [dot name] opens it, ✎ renames, 🗑 deletes. Used by the
// dropdown on the chat page and by the toolbar window; each has its own CSS.
(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PENCIL = 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4';
  const BIN = 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13';

  function icon(pathData) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  function colorDot(tag) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = `rgb(${ChatTags.colors.palette[tag.color].rgb})`;
    return dot;
  }

  function actionButton(label, tag, pathData) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'row-action';
    button.title = label;
    button.setAttribute('aria-label', `${label} ${tag.name}`);
    button.appendChild(icon(pathData));
    return button;
  }

  // A normal row. The two small buttons show when it's hovered or focused.
  function tagRow(tag, { onOpen, onEdit, onDelete }) {
    const row = document.createElement('li');
    row.className = 'menu-row';

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'menu-item';
    open.title = tag.name;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = tag.name;
    open.append(colorDot(tag), name);
    open.addEventListener('click', () => onOpen(tag));

    const rename = actionButton('Rename', tag, PENCIL);
    rename.addEventListener('click', () => onEdit(tag));

    // Delete asks once, in place: the bin turns into a red "Delete" button
    // for 3 seconds. No pop-up dialog.
    const remove = actionButton('Delete', tag, BIN);
    remove.classList.add('danger');
    let armed = null;
    remove.addEventListener('click', () => {
      if (!armed) {
        remove.classList.add('confirm');
        remove.replaceChildren('Delete');
        armed = setTimeout(() => {
          armed = null;
          remove.classList.remove('confirm');
          remove.replaceChildren(icon(BIN));
        }, 3000);
        return;
      }
      clearTimeout(armed);
      onDelete(tag);
    });

    row.append(open, rename, remove);
    return row;
  }

  // A row being renamed: [dot input]. Enter calls onRename(tag, name); Esc or
  // clicking away calls onCancel(). Call focusInput() once it's on the page.
  function editRow(tag, { onRename, onCancel }) {
    const row = document.createElement('li');
    row.className = 'menu-row editing';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'rename-input';
    input.maxLength = 40;
    input.value = tag.name;
    input.setAttribute('aria-label', 'New tag name');

    let done = false; // removing the input also fires "blur"
    const finish = (action) => {
      if (done) return;
      done = true;
      action();
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation(); // cancel the rename only, keep the list open
        finish(onCancel);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const name = input.value.trim();
        if (name) finish(() => onRename(tag, name));
      }
    });
    input.addEventListener('blur', () => finish(onCancel));
    row.append(colorDot(tag), input);
    return row;
  }

  function focusInput(list) {
    const input = list.querySelector('.rename-input');
    if (!input) return;
    input.focus();
    input.select();
  }

  ChatTags.ui.tagRow = { tagRow, editRow, focusInput };
})();
