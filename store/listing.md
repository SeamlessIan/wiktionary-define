# Store listing (Edge Add-ons / Chrome Web Store)

Copy each field into the store's submission form.

## Name

Wiktionary Define

## Short description (Chrome summary, max 132 characters)

Double-click any word to see its definition and etymology from Wiktionary in a small popup, without leaving the page.

## Category

Productivity (Edge) / Education or Productivity (Chrome)

## Description

Double-click any word on a web page to see its English definitions and etymology from Wiktionary, right where you are reading. No new tab, no app switching.

Features:
- Definitions grouped by part of speech, including sub-senses
- Full etymology where available: Middle English, Old English, Latin, Greek, Proto-Germanic, Proto-Indo-European, and more
- Words with several unrelated origins show each etymology with its own definitions
- Right-click any word or phrase and choose "Define" for a lookup
- Light and dark themes that follow your system
- Press Esc or click anywhere to close
- Options: double-click, Alt + double-click, or right-click only
- Every popup links to the full Wiktionary entry

Privacy: no data collection, no analytics, no accounts. The only thing sent anywhere is the word you look up, to kaikki.org or en.wiktionary.org.

Definitions and etymologies come from Wiktionary (CC BY-SA 4.0) via kaikki.org and Wiktextract. Not affiliated with the Wikimedia Foundation.

Open source: https://github.com/SeamlessIan/wiktionary-define

## Privacy policy URL

https://seamlessian.github.io/wiktionary-define/privacy.html

## Website / support URL

https://github.com/SeamlessIan/wiktionary-define

## Permission justifications

**Host permission: content script on all sites (`<all_urls>`)**
The extension's core function is looking up words on whatever page the user is reading. The content script listens for a double-click, reads only the selected word, and displays a definition popup. It does not read or transmit page content, URLs, or browsing history.

**Host permissions: `https://kaikki.org/*`, `https://en.wiktionary.org/*`**
Used to fetch the definition and etymology of the selected word. kaikki.org serves pre-extracted Wiktionary data; en.wiktionary.org is the fallback when an entry is not yet available there.

**`contextMenus`**
Adds a "Define" item to the right-click menu for selected text.

**`storage`**
Saves the user's settings (lookup trigger and popup placement).

**Remote code:** None. All code is included in the package; responses are treated as data and inserted as plain text only.

**Single purpose (Chrome):** Show the dictionary definition and etymology of a word the user selects on a web page.

## Data usage disclosures (Chrome)

- Does not collect any of the listed user data categories.
- Not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

## Screenshots (1280x800)

- `screenshots/01-stand-dark.png`
- `screenshots/02-emesis-light.png`

## Logo

`logo-300.png` (300x300, for the Edge Add-ons store logo field)

## Promo tile (Chrome)

`promo-440x280.png` (small promotional image, required by the Chrome Web Store)

## Package

Zip the contents of the `extension` folder (manifest.json at the root of the zip) and upload it.
