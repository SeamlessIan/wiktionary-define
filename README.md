# Wiktionary Define

A small browser extension for Microsoft Edge and Google Chrome: double-click any word on a web page to see its English definitions and etymology from Wiktionary in a popup, without opening a new tab.

![Popup showing definitions and etymology for "stand"](store/screenshots/01-stand-dark.png)

## Features

- **Double-click lookup.** Definitions grouped by part of speech, with sub-senses, plus the full etymology chain where Wiktionary has one (Middle English, Old English, Proto-Germanic, Proto-Indo-European, and so on).
- **Multiple etymologies.** Words like "stand" that have several unrelated origins show each etymology with its own definitions.
- **English only.** Entries for other languages on the same Wiktionary page are ignored.
- **Right-click menu.** Select a word or phrase, right-click, and choose `Define "..."`.
- **Stays out of the way.** Shadow DOM styling that page CSS cannot affect, light and dark themes, Esc or click-away to close, and placement that avoids Edge's text-selection mini menu.
- **Options.** Plain double-click, Alt + double-click, or right-click only.

## Install

**Developer mode (until the store listings are live):**

1. Download [wiktionary-define.zip](https://github.com/SeamlessIan/wiktionary-define/raw/main/dist/wiktionary-define.zip) and unzip it to a folder you will keep. (Or clone this repository and use the `extension` folder.)
2. Open `edge://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder (the one containing `manifest.json`).
4. Reload any tabs that were already open.

Store listings: coming soon.

## How it works

1. A content script detects the double-click and sends the word to the extension's service worker, which is the only part with network access.
2. The service worker requests the word's pre-extracted entry from [kaikki.org](https://kaikki.org/dictionary/English/), a static JSON export of Wiktionary produced by [Wiktextract](https://github.com/tatuylonen/wiktextract). This avoids making Wiktionary render a page for every lookup.
3. If kaikki.org has no entry (for example, a word added to Wiktionary in the last few days), it falls back to the [MediaWiki Action API](https://en.wiktionary.org/w/api.php) (`action=parse`) and extracts the English section from the rendered page.
4. The popup is built from plain text only. No remote HTML or script is ever inserted into the page you are reading.

The extension does not run on browser-internal pages (`edge://`, `chrome://`), extension store pages, or the built-in PDF viewer, because browsers block extensions there.

## Privacy

The extension collects no data. The only information that leaves your browser is the word you look up, sent to kaikki.org or en.wiktionary.org. See the [privacy policy](https://seamlessian.github.io/wiktionary-define/privacy.html).

## Development

```
extension/   the extension itself (Manifest V3, no build step)
dist/        wiktionary-define.zip, the packaged extension for download
test/        parser tests against fixture pages (Node + jsdom)
store/       store listing text and screenshots
docs/        GitHub Pages site (privacy policy)
```

Run the tests:

```
cd test
npm install
npm test
```

## Attribution

Definitions and etymologies come from [Wiktionary](https://en.wiktionary.org/), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via [kaikki.org](https://kaikki.org/) and Tatu Ylonen's [Wiktextract](https://github.com/tatuylonen/wiktextract). Every popup links back to the source Wiktionary page.

This project is not affiliated with or endorsed by the Wikimedia Foundation or kaikki.org.

## License

The extension code is released under the [MIT License](LICENSE). Dictionary content displayed by the extension remains under its original license (CC BY-SA 4.0).
