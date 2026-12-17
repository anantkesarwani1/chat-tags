# Chat Tags for Claude

A small browser extension for long chats on [claude.ai](https://claude.ai), for
**Firefox** and **Chrome**.

Select any text in a message, give it a short name like "Roadmap", press Enter. Later,
click the tag and the whole message opens instantly beside the chat, scrolled to your
text, with no scrolling back up through hundreds of messages.

## How it works

1. **Tag:** select text in any message → click **+ Add tag** → type a name → **Enter**.
   The text flashes in the tag's colour. Colours are picked for you.
2. **Find:** click the bookmark button at the top-right of the chat. It lists this chat's
   tags in chat order.
3. **Read:** click a tag. A saved copy of the message opens beside the chat, scrolled to
   the tagged text, which glows for two seconds. Close with **Esc**, ✕ or a click outside.
4. **Tidy up:** hover a tag in the list to rename (✎) or delete (🗑) it.

It follows Claude's light/dark theme and fonts, and never changes Claude's page.

## Privacy

Everything stays in your browser on your computer. No accounts, no servers, no network
requests, no analytics. See [PRIVACY.md](PRIVACY.md).

Uninstalling the extension deletes your tags. Export/import is planned.

## Install

First, download `chat-tags-for-claude-<version>.zip` from the
[latest release](../../releases/latest) and unzip it to a folder you'll keep (the browser
loads the extension from that folder, so don't delete it).

### Chrome, Edge, Brave and other Chromium browsers (stays installed)
1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top-right; Edge: left side).
3. Click **Load unpacked** and select the unzipped folder (the one with `manifest.json`).
4. Open or refresh a chat on claude.ai.

### Firefox
A Firefox Add-ons listing is planned. Until then, Firefox only allows extensions that
Mozilla hasn't signed as *temporary* add-ons:
1. Open `about:debugging` → **This Firefox** → **Load Temporary Add-on…**
2. Pick `manifest.json` in the unzipped folder, then refresh claude.ai.

Firefox removes temporary add-ons when it closes, so repeat this after each restart.
Because of this, Firefox is best for trying it out until the signed version arrives.
Firefox 128 or newer is needed.

### Updating
Download the new zip, replace the old folder's contents, then click the reload icon on
the extension (Chrome) or **Reload** in `about:debugging` (Firefox). Your tags are kept.

## Tips
- Tags belong to the chat they were made in; the list shows only the current chat's tags.
- Selecting across two messages tags the message where the selection starts.
- Tag names can be up to 40 characters. Duplicate names are fine.
- If the bookmark button shows a small amber dot, Claude has changed its page and the
  extension needs an update. Your saved tags still open.

## Problems or ideas?
Open an [issue](../../issues). If something breaks, mention your browser and what you
did. Please don't paste private chat content.

## For developers

Plain JavaScript, no build step, no dependencies. Only `src/adapters/claude.js` knows how
claude.ai's page is built: if Claude changes its page, that is the file to fix.

Not affiliated with or endorsed by Anthropic.

## License

[MIT](LICENSE)
