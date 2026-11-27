const assert = require('assert');
const { parseKaikki } = require('../extension/parser.js');

// Records shaped like kaikki.org English/meaning/*.jsonl lines (already trimmed by background.js)
const stand = [
  { lang_code: 'en', pos: 'verb', etymology_number: 1,
    etymology_text: 'From Middle English stonden, standen (verb) and stand, stond (noun, from the verb), from Old English standan (“to stand, occupy a place”), from Proto-West Germanic *standan, from Proto-Germanic *standaną (“to stand”), from Pre-Germanic *sth₂-n-t-´, an innovative extended n-infixed form of Proto-Indo-European *steh₂-.',
    head: 'stand (third-person singular simple present stands, present participle standing, simple past stood, past participle stood)',
    senses: [
      { glosses: ['To support oneself on the feet in an erect position.'], raw_glosses: ['(intransitive) To support oneself on the feet in an erect position.'], tags: ['intransitive'] },
      { glosses: ['To be in a given position.'] },
      { glosses: ['To be in a given position.', 'To occupy a place.'] },
      { glosses: ['To be in a given position.', 'To be placed.'] },
      { tags: ['no-gloss'] }
    ] },
  { lang_code: 'en', pos: 'noun', etymology_number: 1, head: 'stand (plural stands)',
    senses: [{ glosses: ['The act of standing.'] }] },
  { lang_code: 'en', pos: 'noun', etymology_number: 2, etymology_text: 'Clipping of standard.',
    senses: [{ glosses: ['A fan.'], raw_glosses: ['(slang) A fan.'] }] },
  { lang_code: 'en', pos: 'adj', senses: [{ glosses: ['Orphan sub', 'child only'] }] }
];

const g = parseKaikki(stand);
console.log(JSON.stringify(g, null, 2));
assert.strictEqual(g.length, 3);
assert.ok(g[0].etymology.startsWith('From Middle English stonden'));
assert.deepStrictEqual(g[0].entries.map((e) => e.pos), ['Verb', 'Noun']);
assert.strictEqual(g[0].entries[0].defs.length, 2);
assert.strictEqual(g[0].entries[0].defs[0].text, '(intransitive) To support oneself on the feet in an erect position.');
assert.deepStrictEqual(g[0].entries[0].defs[1].subs, ['To occupy a place.', 'To be placed.']);
assert.strictEqual(g[1].entries[0].defs[0].text, '(slang) A fan.');
assert.strictEqual(g[2].entries[0].pos, 'Adjective');
assert.deepStrictEqual(g[2].entries[0].defs[0], { text: 'Orphan sub', subs: ['child only'] });
assert.deepStrictEqual(parseKaikki([]), []);

// URL builder from background.js
const src = require('fs').readFileSync(require('path').join(__dirname, '../extension/background.js'), 'utf8');
const fnSrc = src.match(/const KAIKKI[\s\S]*?\n}\n/)[0];
const kaikkiUrl = new Function(fnSrc + 'return kaikkiUrl;')();
assert.strictEqual(kaikkiUrl('stand'), 'https://kaikki.org/dictionary/English/meaning/s/st/stand.jsonl');
assert.strictEqual(kaikkiUrl('Paris'), 'https://kaikki.org/dictionary/English/meaning/P/Pa/Paris.jsonl');
assert.strictEqual(kaikkiUrl('a'), 'https://kaikki.org/dictionary/English/meaning/a/a/a.jsonl');
assert.strictEqual(kaikkiUrl('kick the bucket'), 'https://kaikki.org/dictionary/English/meaning/k/ki/kick%20the%20bucket.jsonl');
console.log(kaikkiUrl('café'));
console.log('kaikki tests passed');
