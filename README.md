# Chat Tags

A small browser extension for long chats on [claude.ai](https://claude.ai),
[chatgpt.com](https://chatgpt.com) and [gemini.google.com](https://gemini.google.com), for
**Firefox** and **Chrome**.

Select any text in a message, give it a short name like "Roadmap", press Enter. Later,
click the tag and the whole message opens instantly beside the chat, scrolled to your
text, with no scrolling back up through hundreds of messages.

## How it works

1. **Tag:** select text in any message → click **+ Add tag** → type a name → **Enter**.
   The text flashes in the tag's colour. Colours are picked for you.
2. **Find:** click the bookmark button at the top-right of the chat. It lists this chat's
   tags in chat order on Claude, and in the order you tagged them on ChatGPT and Gemini.
3. **Read:** click a tag. A saved copy of the message opens beside the chat, scrolled to
   the tagged text, which glows for two seconds. Close with **Esc**, ✕ or a click outside.
4. **Tidy up:** hover a tag in the list to rename (✎) or delete (🗑) it.

It follows the site's light/dark theme and fonts, and never changes the page itself.

## Privacy

Everything stays in your browser on your computer. No accounts, no servers, no network
requests, no analytics. See [PRIVACY.md](PRIVACY.md).

## All your tags in one place

Click the Chat Tags icon in the browser toolbar (it may be under the puzzle-piece button)
to see your tags on the site you're on, grouped by chat. On any other page it shows the tags
from all three sites. Click a tag to open its chat with the saved message,
or point at it to rename or delete it.
- **Export tags** saves the tags from all your chats, on every site, to a file.
- **Import tags** adds the tags from that file. Tags you already have are left as they are.
- **Delete all … tags** removes the tags of the site you're on, after asking once. The other
  sites' tags stay.

Uninstalling the extension deletes your tags, so export them first. The file contains
copies of your tagged messages, so keep it private.

## Install

First, download the `chat-tags` zip file from the
[latest release](../../releases/latest) and unzip it to a folder you'll keep (the browser
loads the extension from that folder, so don't delete it).

### Chrome, Edge, Brave and other Chromium browsers (stays installed)
1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top-right; Edge: left side).
3. Click **Load unpacked** and select the unzipped folder (the one with `manifest.json`).
4. Open or refresh a chat on claude.ai, chatgpt.com or gemini.google.com.

### Firefox
Firefox loads it as a *temporary* add-on (Firefox 128 or newer):
1. Open `about:debugging` → **This Firefox** → **Load Temporary Add-on…**
2. Pick `manifest.json` in the unzipped folder, then refresh the chat.

Firefox removes temporary add-ons when it closes, so repeat these steps after each restart.

### Updating
Download the new zip, replace the old folder's contents, then click the reload icon on
the extension (Chrome) or **Reload** in `about:debugging` (Firefox). Your tags are kept. If Firefox doesn't show the
tag button on a newly supported site, click the Chat Tags icon and then **Allow**.

## Tips
- Tags belong to the chat they were made in; the list on the chat page shows only
  the current chat's tags.
- Selecting across two messages tags the message where the selection starts.
- Tag names can be up to 40 characters. Duplicate names are fine.
- If the bookmark button shows a small amber dot, the site has changed its page and the
  extension needs an update. Your saved tags still open.

## Problems or ideas?
Open an [issue](../../issues). If something breaks, mention your browser and what you
did. Please don't paste private chat content.

## For developers

Plain JavaScript, no build step, no dependencies. Only the files in `src/adapters/` know how
each site's page is built: if a site changes its page, its adapter is the file to fix.

Not affiliated with or endorsed by Anthropic, OpenAI or Google.

## License

[MIT](LICENSE)
