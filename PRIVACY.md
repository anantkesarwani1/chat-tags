# Privacy: Chat Tags

Chat Tags is built so that your chats never leave your computer.

- **What it stores:** the tags you create (name, colour, the text you selected), the
  titles of the chats they belong to (on Gemini also the account's number from the page
  address, like 0 or 2, so a tag opens in the right account), and a
  copy of each tagged message, so it can show that message instantly.
- **Where:** only in your browser's local extension storage on your computer
  (`storage.local` in Firefox and Chrome). Nothing is synced or uploaded.
- **Network:** the extension makes **no network requests**. No servers, no accounts,
  no analytics, no tracking.
- **Where it runs:** only on `https://claude.ai/*`, `https://chatgpt.com/*` and `https://gemini.google.com/*`. It cannot see any other website.
- **Permissions:** `storage` and `unlimitedStorage` (so saving never stops because of
  the browser's default storage limit). Neither gives access to anything outside the extension.
- **Export:** only when you click Export tags, your tags and saved messages are written to a
  file on your computer. The extension doesn't send it anywhere.
- **Deleting your data:** delete tags from the tag menu, click Delete all … tags in the
  toolbar window on each site, or uninstall the extension,
  which removes everything it stored.

The full source code is in this repository, so anyone can check these claims.
