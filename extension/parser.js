// Extracts the English entry from a Wiktionary page.
//
// Input: the HTML and the section list from action=parse (prop=text|sections).
// Output: an array of etymology groups:
//   [{ etymology: "From Ancient Greek ...", entries: [
//        { pos: "Noun", head: "emesis (countable and uncountable, plural emeses)",
//          defs: [{ text: "(pathology) The act or process of vomiting.", subs: [] }] } ] }]
//
// Wiktionary layouts handled:
//   Single etymology:   English > Etymology, Pronunciation, Noun, Verb ... (same level)
//   Multiple:           English > Etymology 1 > Verb, Noun; Etymology 2 > Noun ...
//   Heading markup:     <div class="mw-heading"><h3 id=...>  (2024+ parser)
//                       <h3><span class="mw-headline" id=...> (older parser)
//                       <section><h3 id=...> (Parsoid)

(function (root) {
  'use strict';

  const HEADING_SEL = 'h1,h2,h3,h4,h5,h6';

  // Section titles that are never parts of speech.
  const NON_POS = /^(etymology|pronunciation|alternative (forms?|spellings?)|usage notes|synonyms|antonyms|hypernyms|hyponyms|meronyms|holonyms|troponyms|coordinate terms|derived terms|related terms|descendants|translations|see also|references|further reading|anagrams|quotations|conjugation|declension|inflection|mutation|collocations|statistics|trivia|gallery|notes|compounds|abbreviations|paronyms|production)\b/i;

  // Removed from definition lines: quotations, examples, synonym lines, sub-senses
  // (sub-senses are collected separately), footnote markers.
  const STRIP_DEF = 'style, link, script, sup.reference, .reference, .mw-editsection, .HQToggle, .nyms-toggle, ul, dl, ol, .citation-whole, .h-usage-example, .nyms, .previewonly';
  const STRIP_BASIC = 'style, link, script, sup.reference, .reference, .mw-editsection, .previewonly';

  function stripTags(s) {
    return String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  }

  function cleanText(node, selector) {
    const c = node.cloneNode(true);
    c.querySelectorAll(selector).forEach((n) => n.remove());
    return c.textContent
      .replace(/ /g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.;:)\]])/g, '$1')
      .replace(/([(\[])\s+/g, '$1')
      .trim();
  }

  function headingContainer(doc, anchor) {
    const el = doc.getElementById(anchor);
    if (!el) return null;
    const h = el.closest(HEADING_SEL) || el;
    const p = h.parentElement;
    return p && p.classList && p.classList.contains('mw-heading') ? p : h;
  }

  function isBoundary(el) {
    return (
      el.matches(HEADING_SEL) ||
      (el.classList && el.classList.contains('mw-heading')) ||
      el.tagName === 'SECTION'
    );
  }

  // Elements between a section's heading and the next heading of any level.
  function sectionContent(doc, anchor) {
    const out = [];
    const start = headingContainer(doc, anchor);
    if (!start) return out;
    for (let el = start.nextElementSibling; el && !isBoundary(el); el = el.nextElementSibling) {
      out.push(el);
    }
    return out;
  }

  function parseEtymology(nodes) {
    return nodes
      .filter((n) => n.tagName === 'P')
      .map((p) => cleanText(p, STRIP_BASIC))
      .filter(Boolean)
      .join(' ');
  }

  function parseDefinitions(nodes) {
    const olIndex = nodes.findIndex((n) => n.tagName === 'OL');
    if (olIndex < 0) return { head: '', defs: [] };

    let head = '';
    for (let i = olIndex - 1; i >= 0; i--) {
      if (nodes[i].tagName === 'P') {
        head = cleanText(nodes[i], STRIP_BASIC);
        break;
      }
    }

    const defs = [];
    for (const li of nodes[olIndex].children) {
      if (li.tagName !== 'LI' || li.classList.contains('mw-empty-elt')) continue;
      const text = cleanText(li, STRIP_DEF);
      const subOl = Array.from(li.children).find((c) => c.tagName === 'OL');
      const subs = subOl
        ? Array.from(subOl.children)
            .filter((x) => x.tagName === 'LI' && !x.classList.contains('mw-empty-elt'))
            .map((x) => cleanText(x, STRIP_DEF))
            .filter(Boolean)
        : [];
      if (!text && !subs.length) continue;
      defs.push({ text, subs });
    }
    return { head, defs };
  }

  function parseEnglish(html, sections, DOMParserImpl) {
    const doc = new DOMParserImpl().parseFromString(html, 'text/html');

    const start = sections.findIndex(
      (s) => Number(s.level) === 2 && stripTags(s.line) === 'English'
    );
    if (start < 0) return null;

    const sub = [];
    for (let j = start + 1; j < sections.length && Number(sections[j].level) > 2; j++) {
      sub.push(sections[j]);
    }

    const isEty = (s) => /^Etymology\b/i.test(stripTags(s.line));
    const etys = sub.filter(isEty);
    const multi = etys.length > 1;

    const groups = [];
    const loose = {
      etymology: !multi && etys[0] ? parseEtymology(sectionContent(doc, etys[0].anchor)) : '',
      entries: []
    };
    let cur = null;

    for (const s of sub) {
      const name = stripTags(s.line);
      const level = Number(s.level);

      if (isEty(s)) {
        if (multi) {
          cur = { etymology: parseEtymology(sectionContent(doc, s.anchor)), entries: [], level };
          groups.push(cur);
        }
        continue;
      }
      if (cur && level <= cur.level) cur = null;
      if (NON_POS.test(name)) continue;

      const { head, defs } = parseDefinitions(sectionContent(doc, s.anchor));
      if (!defs.length) continue;

      (cur || loose).entries.push({ pos: name.replace(/\s+\d+$/, ''), head, defs });
    }

    if (!multi) groups.push(loose);
    else if (loose.entries.length) groups.push(loose);

    return groups
      .filter((g) => g.entries.length)
      .map((g) => ({ etymology: g.etymology, entries: g.entries }));
  }

  // ---------- kaikki.org (Wiktextract) ----------
  // Input: array of English entry objects (one per part of speech per
  // etymology), already trimmed by the service worker to the fields used here.

  const POS_NAMES = {
    noun: 'Noun', verb: 'Verb', adj: 'Adjective', adv: 'Adverb', name: 'Proper noun',
    intj: 'Interjection', prep: 'Preposition', pron: 'Pronoun', conj: 'Conjunction',
    det: 'Determiner', num: 'Numeral', article: 'Article', particle: 'Particle',
    phrase: 'Phrase', prep_phrase: 'Prepositional phrase', proverb: 'Proverb',
    prefix: 'Prefix', suffix: 'Suffix', infix: 'Infix', interfix: 'Interfix', affix: 'Affix',
    character: 'Letter', symbol: 'Symbol', abbrev: 'Abbreviation', contraction: 'Contraction',
    postp: 'Postposition', classifier: 'Classifier'
  };

  const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function posName(p) {
    return POS_NAMES[p] || (p ? p.charAt(0).toUpperCase() + p.slice(1).replace(/_/g, ' ') : 'Entry');
  }

  function parseKaikki(entries) {
    const groups = [];
    const byEty = new Map();

    for (const e of entries || []) {
      if (e.lang_code && e.lang_code !== 'en') continue;

      const key = e.etymology_number || 0;
      let g = byEty.get(key);
      if (!g) {
        g = { etymology: squash(e.etymology_text), entries: [] };
        byEty.set(key, g);
        groups.push(g);
      } else if (!g.etymology && e.etymology_text) {
        g.etymology = squash(e.etymology_text);
      }

      // glosses: ["parent", "child"] for sub-senses; raw_glosses carries the
      // "(intransitive)"-style qualifiers when present.
      const defs = [];
      for (const s of e.senses || []) {
        const plain = s.glosses || [];
        const raw = s.raw_glosses && s.raw_glosses.length ? s.raw_glosses : plain;
        if (!plain.length || (s.tags || []).includes('no-gloss')) continue;
        const text = squash(raw[raw.length - 1]);
        if (plain.length === 1) {
          defs.push({ key: plain[0], text, subs: [] });
        } else {
          const parentKey = plain[0];
          let parent = null;
          for (let i = defs.length - 1; i >= 0; i--) {
            if (defs[i].key === parentKey) { parent = defs[i]; break; }
          }
          if (!parent) {
            parent = { key: parentKey, text: squash(parentKey), subs: [] };
            defs.push(parent);
          }
          parent.subs.push(text);
        }
      }
      if (!defs.length) continue;

      g.entries.push({
        pos: posName(e.pos),
        head: squash(e.head),
        defs: defs.map(({ text, subs }) => ({ text, subs }))
      });
    }

    return groups.filter((g) => g.entries.length);
  }

  const api = { parseEnglish, parseKaikki };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WiktDefineParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
