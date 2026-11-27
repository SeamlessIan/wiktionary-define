// Service worker: fetches Wiktionary pages (host permission bypasses CORS)
// and owns the right-click "Define" menu item.

const API = 'https://en.wiktionary.org/w/api.php';
const cache = new Map();
const CACHE_MAX = 200;

async function fetchPage(title) {
  if (cache.has(title)) return cache.get(title);

  const params = new URLSearchParams({
    action: 'parse',
    page: title,
    prop: 'text|sections',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    disableeditsection: '1',
    disabletoc: '1'
  });

  const res = await fetch(`${API}?${params}`, {
    headers: { 'Api-User-Agent': 'WiktionaryDefineExtension/1.0 (personal browser extension)' }
  });
  if (!res.ok) throw new Error(`Wiktionary returned HTTP ${res.status}`);

  const data = await res.json();
  let out;
  if (data.error) {
    out = { missing: data.error.code === 'missingtitle', error: data.error.info || data.error.code };
  } else {
    out = { title: data.parse.title, html: data.parse.text, sections: data.parse.sections || [] };
  }

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(title, out);
  return out;
}

// kaikki.org: static per-word files of Wiktionary already extracted to JSON
// by Wiktextract, e.g. /dictionary/English/meaning/s/st/stand.jsonl
// Paths are case-sensitive: "Paris" is under P/Pa/.
const KAIKKI = 'https://kaikki.org/dictionary/English/meaning/';

function kaikkiUrl(word) {
  const chars = Array.from(word);
  const p1 = chars[0];
  const p2 = chars.slice(0, 2).join('');
  return KAIKKI + [p1, p2, word + '.jsonl'].map(encodeURIComponent).join('/');
}

async function fetchKaikki(word) {
  const key = 'k:' + word;
  if (cache.has(key)) return cache.get(key);

  const res = await fetch(kaikkiUrl(word));
  let out;
  if (res.status === 404 || res.status === 403) {
    out = { missing: true };
  } else if (!res.ok) {
    throw new Error(`kaikki.org returned HTTP ${res.status}`);
  } else {
    const entries = [];
    for (const line of (await res.text()).split('\n')) {
      if (!line.trim()) continue;
      let e;
      try { e = JSON.parse(line); } catch (_) { continue; }
      // Keep only what the popup uses; the rest (translations, forms,
      // quotations) is dropped before crossing to the page.
      entries.push({
        lang_code: e.lang_code,
        pos: e.pos,
        etymology_number: e.etymology_number,
        etymology_text: e.etymology_text,
        head: e.head_templates && e.head_templates[0] ? e.head_templates[0].expansion : '',
        senses: (e.senses || []).map((s) => ({
          glosses: s.glosses,
          raw_glosses: s.raw_glosses,
          tags: s.tags
        }))
      });
    }
    out = entries.length ? { word, entries } : { missing: true };
  }

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, out);
  return out;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === 'wiktdefine-kaikki') {
    fetchKaikki(msg.title).then(
      (data) => sendResponse({ ok: true, data }),
      (err) => sendResponse({ ok: false, error: String((err && err.message) || err) })
    );
    return true;
  }
  if (msg && msg.type === 'wiktdefine-fetch') {
    fetchPage(msg.title).then(
      (data) => sendResponse({ ok: true, data }),
      (err) => sendResponse({ ok: false, error: String((err && err.message) || err) })
    );
    return true; // async response
  }
  return false;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'wiktdefine',
      title: 'Define "%s"',
      contexts: ['selection']
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'wiktdefine' || !tab || tab.id === undefined) return;
  chrome.tabs
    .sendMessage(
      tab.id,
      { type: 'wiktdefine-define', word: info.selectionText || '' },
      { frameId: info.frameId || 0 }
    )
    .catch(() => {
      // Page has no content script (edge:// pages, store pages, PDF viewer, or
      // a tab opened before the extension was installed). Nothing to do.
    });
});
