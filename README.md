# Chat Tags (working name)

A browser extension for long chats on [claude.ai](https://claude.ai), for
**Firefox** and **Chrome**.

Select any text in a message, give it a short name like "Roadmap", press Enter.
Later, click the tag and the whole message opens instantly beside the chat, no
scrolling back up through hundreds of messages.

> **Status: in development.** Not usable yet.

## Privacy

Everything stays in your browser on your computer. No accounts, no servers, no network
requests. See [PRIVACY.md](PRIVACY.md).

## Install (developer version)

Download this repository (green **Code** button → **Download ZIP**) and unzip it.

**Firefox**
1. Open `about:debugging`, click **This Firefox**.
2. Click **Load Temporary Add-on…** and pick `manifest.json` in the unzipped folder.
3. If asked, allow the extension on claude.ai.

Temporary add-ons are removed when Firefox closes; a signed version will come with v1.

**Chrome**
1. Open `chrome://extensions` and turn on **Developer mode** (top-right).
2. Click **Load unpacked** and select the unzipped folder (the one with `manifest.json`).

## License

[MIT](LICENSE)
