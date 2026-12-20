# <img src="icons/icon-128.png" alt="" width="36" align="top"> Chat Tags

In a long chat in [Claude](https://claude.ai), [ChatGPT](https://chatgpt.com) or
[Gemini](https://gemini.google.com), the messages you need to refer to again and again can end up
hundreds of messages back. Going to one again means scrolling and rereading until you spot it.

Chat Tags is a browser extension that lets you tag messages in Claude, ChatGPT and Gemini chats
and open them again without scrolling.

Select some text, name the tag, press Enter. Clicking the tag later shows a saved copy of
that message in a panel beside the chat, scrolled to the text you selected.

It runs in Firefox (128+) and Chromium browsers (109+). Tags are stored locally and the
extension makes no network requests.

- [Installation](#installation)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Changelog](CHANGELOG.md)
- [Privacy](PRIVACY.md)

## Installation

The latest version is [1.1.0](../../releases/tag/v1.1.0).

### Firefox

1. In Firefox, download [chat-tags-1.1.0.xpi](../../releases/download/v1.1.0/chat-tags-1.1.0.xpi).
2. If Firefox asks whether to allow GitHub to install an add-on, click **Continue to Installation**.
3. Click **Add** when Firefox asks to add Chat Tags.
4. Refresh any Claude, ChatGPT or Gemini tabs you already had open.

If the file downloads instead of installing, open `about:addons`, click the gear icon, choose
**Install Add-on From File…** and select `chat-tags-1.1.0.xpi`.

To keep the Chat Tags icon visible, click the puzzle piece icon in the toolbar, then the gear next
to Chat Tags, and choose **Pin to Toolbar**.

If the tag button is missing on one of the sites, click the Chat Tags icon and then **Allow**.

### Chrome, Edge and Brave

1. Download [chat-tags-1.1.0.zip](../../releases/download/v1.1.0/chat-tags-1.1.0.zip).
2. Unzip it. On Windows, right-click the file and choose **Extract All**. On a Mac, double-click it.
3. Move the unzipped `chat-tags-1.1.0` folder somewhere you'll keep it, such as Documents. The browser runs the
   extension from this folder, so don't delete it.
4. Open the extensions page by typing its address in the address bar:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
5. Turn on **Developer mode**.
6. Click **Load unpacked** and select the folder that has `manifest.json` in it.
7. Refresh any Claude, ChatGPT or Gemini tabs you already had open.

To keep the Chat Tags icon visible, click the puzzle piece icon in the toolbar and then the pin
(the eye in Edge) next to Chat Tags.

### Updating

Your tags are kept when you update.

- **Firefox:** install the new `.xpi` file the same way. It replaces the old version.
- **Chrome, Edge and Brave:** download the new `.zip` file, replace everything in your Chat Tags
  folder with the new files, then click the reload icon on the Chat Tags card on the extensions page.

## Usage

| To | Do this |
| --- | --- |
| Tag a message | Select text in it, click **+ Add tag**, type a name, press `Enter` |
| List the tags in a chat | Click the bookmark button at the top right |
| Open a tagged message | Click its tag |
| Close the panel | `Esc`, ✕, or click outside it |
| Rename or delete a tag | Hover over it in the list |

The toolbar icon lists the tags from all your chats on the current site, or from all three
sites if you're on any other page. Clicking one opens its chat.

Export and import are there too. The export is a JSON file with your tags and the full text of
the tagged messages, so be careful where you put it. Importing adds to the tags you already
have and never overwrites them.

Uninstalling the extension deletes your tags.

## How it works

A long chat usually isn't loaded all at once, so an old message often isn't on the page to
scroll to. Chat Tags saves a cleaned copy of the message when you tag it and shows that instead.

It's plain JavaScript with no dependencies and no build step. To work on it, clone the repo and
load the folder with **Load unpacked** in Chrome, or in Firefox from `about:debugging` →
**This Firefox** → **Load Temporary Add-on…** (pick `manifest.json`).

- `src/adapters/` has one file per site, with everything that depends on that site's HTML.
- `src/core/` handles storage, message copies and finding the tagged text again.
- `src/ui/` is the interface on the page, inside a shadow root so it doesn't clash with the
  site's styles.
- `src/popup/` is the toolbar window.

## Contributing

Bug reports and pull requests are welcome. For bugs, [open an issue](../../issues) with the
site, your browser and the steps. Please don't paste private chats.

## License

[MIT](LICENSE). Not affiliated with Anthropic, OpenAI or Google.
