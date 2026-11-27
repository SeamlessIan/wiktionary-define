// Content script: detects double-clicks, asks the service worker for the
// Wiktionary page, parses the English entry, and shows a popup in a Shadow DOM.
// Only textContent from Wiktionary is inserted; no remote HTML reaches the page.

(() => {
  'use strict';
  if (window.__wiktDefineLoaded) return;
  window.__wiktDefineLoaded = true;

  const MAX_DEFS = 3;  // definitions shown per part of speech before "more"
  const MAX_SUBS = 3;  // sub-senses shown under a definition

  let settings = { trigger: 'dblclick', avoidMiniMenu: true };
  try {
    chrome.storage.sync.get(settings).then((s) => { settings = s; }).catch(() => {});
    chrome.storage.onChanged.addListener((ch) => {
      for (const k of Object.keys(ch)) settings[k] = ch[k].newValue;
    });
  } catch (_) { /* extension context gone */ }

  let host = null;
  let shadow = null;
  let box = null;
  let anchorRect = null;
  let clickPoint = null;

  // Approximate footprint of Edge's mini menu relative to the pointer (CSS px).
  const MINI = { width: 125, height: 290, gapY: 20, padLeft: 16 };
  let reqId = 0;

  // ---------- helpers ----------

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v);
      }
    }
    for (const c of children) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function isEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const t = el.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT';
  }

  function wikiUrl(title) {
    return 'https://en.wiktionary.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_')) + '#English';
  }

  // Single word from a double-click: letters, marks, internal apostrophes/hyphens.
  function cleanWord(raw) {
    const w = String(raw || '')
      .trim()
      .replace(/’/g, "'")
      .replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, '');
    if (!w || w.length > 40) return '';
    return /^[\p{L}\p{M}]+(?:['\-][\p{L}\p{M}]+)*$/u.test(w) ? w : '';
  }

  // Selection from the context menu may be a phrase ("kick the bucket").
  function cleanPhrase(raw) {
    const w = String(raw || '')
      .replace(/’/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');
    return w.length > 0 && w.length <= 80 ? w : '';
  }

  function candidates(word) {
    const list = [word];
    const lower = word.toLowerCase();
    if (lower !== word) list.push(lower);
    const noPoss = word.replace(/'s$/i, '');
    if (noPoss !== word) list.push(noPoss, noPoss.toLowerCase());
    return [...new Set(list)];
  }

  function selectionRect() {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0).getBoundingClientRect();
    return r && (r.width || r.height) ? r : null;
  }

  // ---------- popup lifecycle ----------

  const CSS = `
    :host { all: initial; }
    .box {
      box-sizing: border-box;
      width: max-content; max-width: 400px; min-width: 240px;
      max-height: 380px; overflow-y: auto;
      padding: 12px 14px 10px;
      font: 13.5px/1.45 system-ui, "Segoe UI", sans-serif;
      color: #1f2328; background: #ffffff;
      border: 1px solid #d0d7de; border-radius: 10px;
      box-shadow: 0 8px 24px rgba(0,0,0,.18);
      text-align: left;
    }
    .top { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
    .word { font-weight: 650; font-size: 15px; }
    .close {
      margin-left: auto; border: 0; background: none; cursor: pointer;
      font: 16px/1 system-ui, sans-serif; color: inherit; opacity: .55; padding: 0 2px;
    }
    .close:hover { opacity: 1; }
    .group + .group { border-top: 1px solid #e6e8eb; margin-top: 8px; padding-top: 8px; }
    .pos { font-style: italic; font-size: 12.5px; opacity: .75; margin: 4px 0 1px; }
    .head { font-size: 12px; opacity: .6; margin-bottom: 2px; }
    ol { margin: 2px 0 4px; padding-left: 20px; }
    ol ol { list-style: lower-alpha; margin: 1px 0 2px; }
    li { margin: 1px 0; }
    .more {
      border: 0; background: none; padding: 0; margin: 0 0 4px 20px; cursor: pointer;
      font: inherit; font-size: 12px; color: #0969da;
    }
    .ety { margin-top: 6px; font-size: 12.5px; color: #57606a; }
    .foot { margin-top: 8px; font-size: 12px; }
    a { color: #0969da; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .muted { opacity: .7; }
    .src { opacity: .5; }
    @media (prefers-color-scheme: dark) {
      .box { color: #e6edf3; background: #1f2329; border-color: #3d444d; box-shadow: 0 8px 24px rgba(0,0,0,.5); }
      .group + .group { border-top-color: #3d444d; }
      .ety { color: #9da7b3; }
      a, .more { color: #58a6ff; }
    }
  `;

  function ensureHost() {
    if (host && host.isConnected) return;
    host = document.createElement('wiktdefine-popup');
    host.setAttribute('style', 'all: initial; position: absolute; z-index: 2147483647; top: 0; left: 0;');
    shadow = host.attachShadow({ mode: 'closed' });
    shadow.append(h('style', { text: CSS }));
    box = h('div', { class: 'box', role: 'dialog' });
    shadow.append(box);
    document.documentElement.append(host);
  }

  function close() {
    reqId++;
    if (host) host.remove();
    host = shadow = box = null;
  }

  function position() {
    if (!host || !box) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    const bw = box.offsetWidth;
    const bh = box.offsetHeight;
    const r = anchorRect || { left: vw / 2 - bw / 2, right: vw / 2, top: 40, bottom: 40 };
    const gap = 8;

    let top = r.bottom + gap;
    if (top + bh > vh - gap && r.top - gap - bh >= gap) top = r.top - gap - bh;
    let left = Math.min(Math.max(r.left, gap), Math.max(gap, vw - bw - gap));

    // Keep clear of Edge's native mini menu. It is not in the DOM, so we
    // reserve the strip where it appears: just right of the pointer, above it
    // (or below it when there is no room above).
    if (clickPoint && settings.avoidMiniMenu !== false) {
      const { x, y } = clickPoint;
      const above = y - MINI.height - MINI.gapY >= 0;
      const zone = {
        left: x - MINI.padLeft,
        right: x + MINI.width,
        top: above ? y - MINI.height - MINI.gapY : y - 4,
        bottom: above ? y + 4 : y + MINI.height + MINI.gapY
      };
      const overlaps =
        left < zone.right && left + bw > zone.left && top < zone.bottom && top + bh > zone.top;
      if (overlaps) {
        if (zone.left - gap - bw >= gap) left = zone.left - gap - bw;           // left of pointer
        else if (zone.right + gap + bw <= vw - gap) left = zone.right + gap;    // right of menu
        else if (above && y + gap + bh <= vh - gap) top = y + gap * 2;          // below pointer
      }
    }

    host.style.top = Math.round(top + window.scrollY) + 'px';
    host.style.left = Math.round(left + window.scrollX) + 'px';
  }

  function show(word, ...body) {
    ensureHost();
    box.replaceChildren(
      h('div', { class: 'top' },
        h('span', { class: 'word', text: word }),
        h('button', { class: 'close', title: 'Close (Esc)', 'aria-label': 'Close', onclick: close }, '×')
      ),
      ...body
    );
    box.scrollTop = 0;
    position();
  }

  // ---------- rendering ----------

  function renderDefs(defs) {
    const ol = h('ol');
    const items = defs.map((d) => {
      const li = h('li', null, d.text || '');
      if (d.subs.length) {
        const sub = h('ol');
        d.subs.slice(0, MAX_SUBS).forEach((s) => sub.append(h('li', null, s)));
        li.append(sub);
      }
      return li;
    });
    items.forEach((li, i) => {
      if (i >= MAX_DEFS) li.hidden = true;
      ol.append(li);
    });
    const frag = [ol];
    const extra = items.length - MAX_DEFS;
    if (extra > 0) {
      const btn = h('button', { class: 'more' }, `Show ${extra} more`);
      btn.addEventListener('click', () => {
        items.forEach((li) => { li.hidden = false; });
        btn.remove();
        position();
      });
      frag.push(btn);
    }
    return frag;
  }

  function renderResult(title, groups, source) {
    const body = groups.map((g) => {
      const el = h('div', { class: 'group' });
      for (const e of g.entries) {
        el.append(h('div', { class: 'pos', text: e.pos.toLowerCase() }));
        if (e.head && e.head.toLowerCase() !== title.toLowerCase()) {
          el.append(h('div', { class: 'head', text: e.head }));
        }
        el.append(...renderDefs(e.defs));
      }
      if (g.etymology) el.append(h('div', { class: 'ety', text: g.etymology }));
      return el;
    });
    body.push(
      h('div', { class: 'foot' },
        h('a', { href: wikiUrl(title), target: '_blank', rel: 'noopener noreferrer' },
          'en.wiktionary.org/wiki/' + title.replace(/ /g, '_')),
        source ? h('span', { class: 'src', text: ' · via ' + source }) : null
      )
    );
    show(title, ...body);
  }

  function renderMessage(word, msg, linkTitle) {
    show(
      word,
      h('div', { class: 'muted', text: msg }),
      linkTitle
        ? h('div', { class: 'foot' },
            h('a', {
              href: 'https://en.wiktionary.org/w/index.php?search=' + encodeURIComponent(linkTitle),
              target: '_blank',
              rel: 'noopener noreferrer'
            }, 'Search Wiktionary'))
        : null
    );
  }

  // ---------- lookup ----------

  async function define(word, rect, point) {
    const id = ++reqId;
    anchorRect = rect;
    clickPoint = point || null;
    show(word, h('div', { class: 'muted', text: 'Looking up...' }));

    const P = window.WiktDefineParser;
    const list = candidates(word);

    try {
      // 1. kaikki.org: small static JSON, no rendering cost for Wiktionary.
      //    Any failure here just falls through to Wiktionary.
      for (const title of list) {
        let res;
        try {
          res = await chrome.runtime.sendMessage({ type: 'wiktdefine-kaikki', title });
        } catch (err) {
          if (/context invalidated/i.test(String(err && err.message))) throw err;
          break;
        }
        if (id !== reqId) return;
        if (!res || !res.ok) break;
        if (res.data.missing) continue;
        const groups = P.parseKaikki(res.data.entries);
        if (groups.length) {
          renderResult(title, groups, 'kaikki.org');
          return;
        }
      }

      // 2. Wiktionary API fallback (entries newer than kaikki's last run,
      //    or titles kaikki stores under a different path).
      for (const title of list) {
        const res = await chrome.runtime.sendMessage({ type: 'wiktdefine-fetch', title });
        if (id !== reqId) return;
        if (!res) throw new Error('No response from extension');
        if (!res.ok) throw new Error(res.error);
        const d = res.data;
        if (d.missing || d.error) continue;
        const groups = P.parseEnglish(d.html, d.sections, DOMParser);
        if (groups && groups.length) {
          renderResult(d.title, groups, 'Wiktionary API');
          return;
        }
      }
      renderMessage(word, 'No English entry found on Wiktionary.', word);
    } catch (err) {
      if (id !== reqId) return;
      const msg = String((err && err.message) || err);
      renderMessage(
        word,
        /context invalidated/i.test(msg)
          ? 'The extension was reloaded. Refresh this page to use it again.'
          : 'Lookup failed: ' + msg,
        word
      );
    }
  }

  // ---------- events ----------

  document.addEventListener('dblclick', (e) => {
    if (settings.trigger === 'menu') return;
    if (settings.trigger === 'alt' && !e.altKey) return;
    if (host && e.composedPath().includes(host)) return;
    if (isEditable(e.target)) return;
    const sel = window.getSelection();
    const word = cleanWord(sel ? sel.toString() : '');
    if (!word) return;
    define(word, selectionRect(), { x: e.clientX, y: e.clientY });
  }, true);

  document.addEventListener('mousedown', (e) => {
    if (host && !e.composedPath().includes(host)) close();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && host) close();
  }, true);

  window.addEventListener('resize', () => { if (host) close(); });

  try {
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'wiktdefine-define') {
        const word = cleanPhrase(msg.word);
        if (word) define(word, selectionRect());
      }
    });
  } catch (_) { /* extension context gone */ }
})();
