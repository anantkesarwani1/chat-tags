// The tiny import window, opened by "Import tags" in the toolbar window.
// It's separate because Firefox closes the toolbar window, and stops its code,
// as soon as a "choose a file" dialog opens.
(() => {
  const $ = (id) => document.getElementById(id);
  const button = $('choose');
  const fileInput = $('file');
  const message = $('message');

  fitWindow();
  button.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = ''; // so the same file can be chosen again
    if (!file) return;
    button.disabled = true;
    try {
      const { added, skipped } = await ChatTags.backup.importAll(await file.text());
      button.hidden = true;
      show((added ? `Imported ${plural(added, 'tag')}` : 'Nothing new to import') + (skipped ? `, ${skipped} damaged skipped` : ''));
      setTimeout(() => window.close(), 2000);
    } catch (error) {
      ChatTags.warn('import failed', error);
      show(error instanceof ChatTags.backup.BackupError ? error.message : "Couldn't import. Nothing was changed.");
      button.disabled = false;
    }
  });

  function show(text) {
    message.textContent = text;
    message.hidden = false;
    fitWindow();
  }

  // Makes the window just tall enough for its content. How much the title bar
  // adds differs per system, so it's measured here.
  async function fitWindow() {
    const { windows } = ChatTags.api;
    const frame = Math.max(0, window.outerHeight - window.innerHeight);
    const content = Math.ceil(document.querySelector('main').getBoundingClientRect().height);
    const { id } = await windows.getCurrent();
    await windows.update(id, { height: frame + content });
  }

  function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
  }
})();
