const { JSDOM } = require('jsdom');
const { parseEnglish } = require('../extension/parser.js');
const { DOMParser } = new JSDOM('').window;
const assert = require('assert');

const H = (lvl, id, text) =>
  `<div class="mw-heading mw-heading${lvl}"><h${lvl} id="${id}">${text}</h${lvl}></div>`;
const Hold = (lvl, id, text) =>
  `<h${lvl}><span class="mw-headline" id="${id}">${text}</span></h${lvl}>`;
const sec = (level, line, anchor) => ({ level: String(level), line, anchor });

// 1. emesis: 2024+ heading markup, single etymology, Latin section after English
const emesisHtml = `<div class="mw-content-ltr mw-parser-output">
${H(2, 'English', 'English')}
${H(3, 'Etymology', 'Etymology')}
<p>From <span class="etyl">Ancient Greek</span> <i>ἔμεσις</i> (émesis), from <i>ἐμέω</i> (eméō, “vomit”).<sup class="reference">[1]</sup></p>
${H(3, 'Pronunciation', 'Pronunciation')}
<ul><li>IPA: /ˈɛməsɪs/</li></ul>
${H(3, 'Noun', 'Noun')}
<p><strong class="headword">emesis</strong> (<i>countable and uncountable</i>, <i>plural</i> emeses)</p>
<ol><li><span class="ib-brac">(</span><span class="ib-content">pathology</span><span class="ib-brac">)</span> The act or process of vomiting.
<ul><li><div class="citation-whole">1990, Someone, <i>A Book</i>: emesis ensued.</div></li></ul></li></ol>
${H(4, 'Related_terms', 'Related terms')}
<ul><li>emetic</li></ul>
${H(2, 'Latin', 'Latin')}
${H(3, 'Noun_2', 'Noun')}
<p>emesis</p><ol><li>vomiting (Latin sense)</li></ol>
</div>`;
const emesisSecs = [
  sec(2, 'English', 'English'), sec(3, 'Etymology', 'Etymology'),
  sec(3, 'Pronunciation', 'Pronunciation'), sec(3, 'Noun', 'Noun'),
  sec(4, 'Related terms', 'Related_terms'), sec(2, 'Latin', 'Latin'), sec(3, 'Noun', 'Noun_2')
];

// 2. stand: legacy heading markup, Etymology 1/2, examples (dl), sub-senses, Dutch section
const standHtml = `<div class="mw-parser-output">
${Hold(2, 'English', 'English')}
${Hold(3, 'Pronunciation', 'Pronunciation')}
<ul><li>IPA: /stænd/</li></ul>
${Hold(3, 'Etymology_1', 'Etymology 1')}
<p>From Middle English <i>stonden</i>, from Old English <i>standan</i> (“to stand”), from Proto-Indo-European <i>*steh₂-</i>.</p>
${Hold(4, 'Verb', 'Verb')}
<p><b>stand</b> (<i>third-person singular simple present</i> stands)</p>
<ol>
<li>(<i>intransitive</i>) To support oneself on the feet in an erect position.<dl><dd><i>She stood there.</i></dd></dl></li>
<li>(<i>intransitive</i>) To rise to one's feet.</li>
<li>To remain motionless.</li>
<li>To be in a given position.<ol><li>To occupy a place.</li><li>To be placed.</li></ol></li>
<li class="mw-empty-elt"></li>
</ol>
${Hold(5, 'Synonyms', 'Synonyms')}
<ul><li>rise</li></ul>
${Hold(4, 'Noun', 'Noun')}
<p><b>stand</b> (<i>plural</i> stands)</p>
<ol><li>The act of standing.</li></ol>
${Hold(3, 'Etymology_2', 'Etymology 2')}
<p>Clipping of <i>standard</i>.</p>
${Hold(4, 'Noun_2', 'Noun')}
<p><b>stand</b></p>
<ol><li>(<i>slang</i>) A fan.</li></ol>
${Hold(3, 'Anagrams', 'Anagrams')}
<ul><li>dants</li></ul>
${Hold(2, 'Dutch', 'Dutch')}
${Hold(3, 'Noun_3', 'Noun')}
<p>stand</p><ol><li>Dutch sense</li></ol>
</div>`;
const standSecs = [
  sec(2, 'English', 'English'), sec(3, 'Pronunciation', 'Pronunciation'),
  sec(3, 'Etymology 1', 'Etymology_1'), sec(4, 'Verb', 'Verb'), sec(5, 'Synonyms', 'Synonyms'),
  sec(4, 'Noun', 'Noun'), sec(3, 'Etymology 2', 'Etymology_2'), sec(4, 'Noun', 'Noun_2'),
  sec(3, 'Anagrams', 'Anagrams'), sec(2, 'Dutch', 'Dutch'), sec(3, 'Noun', 'Noun_3')
];

// 3. Parsoid-style nested <section> markup, English not first
const parsoidHtml = `<body>
<section><h2 id="French">French</h2><section><h3 id="Noun">Noun</h3><ol><li>French sense</li></ol></section></section>
<section><h2 id="English">English</h2>
<section><h3 id="Etymology">Etymology</h3><p>From Latin <i>testum</i>.</p></section>
<section><h3 id="Noun_2">Noun</h3><p>test</p><ol><li>A challenge.</li><li>An exam.</li></ol></section>
<section><h3 id="Verb">Verb</h3><p>test</p><ol><li>To try.</li></ol></section>
</section></body>`;
const parsoidSecs = [
  sec(2, 'French', 'French'), sec(3, 'Noun', 'Noun'),
  sec(2, 'English', 'English'), sec(3, 'Etymology', 'Etymology'),
  sec(3, 'Noun', 'Noun_2'), sec(3, 'Verb', 'Verb')
];

// 4. No English section
const noEn = parseEnglish(`${H(2, 'German', 'German')}<ol><li>x</li></ol>`, [sec(2, 'German', 'German')], DOMParser);

const show = (name, g) => console.log(`\n=== ${name} ===\n` + JSON.stringify(g, null, 2));

const e = parseEnglish(emesisHtml, emesisSecs, DOMParser);
show('emesis', e);
assert.strictEqual(e.length, 1);
assert.strictEqual(e[0].etymology, 'From Ancient Greek ἔμεσις (émesis), from ἐμέω (eméō, “vomit”).');
assert.strictEqual(e[0].entries.length, 1);
assert.strictEqual(e[0].entries[0].defs[0].text, '(pathology) The act or process of vomiting.');

const s = parseEnglish(standHtml, standSecs, DOMParser);
show('stand', s);
assert.strictEqual(s.length, 2);
assert.deepStrictEqual(s[0].entries.map((x) => x.pos), ['Verb', 'Noun']);
assert.strictEqual(s[0].entries[0].defs.length, 4);
assert.strictEqual(s[0].entries[0].defs[0].text, '(intransitive) To support oneself on the feet in an erect position.');
assert.deepStrictEqual(s[0].entries[0].defs[3].subs, ['To occupy a place.', 'To be placed.']);
assert.strictEqual(s[0].entries[0].defs[3].text, 'To be in a given position.');
assert.strictEqual(s[1].etymology, 'Clipping of standard.');
assert.ok(!JSON.stringify(s).includes('Dutch'));

const p = parseEnglish(parsoidHtml, parsoidSecs, DOMParser);
show('parsoid', p);
assert.strictEqual(p.length, 1);
assert.deepStrictEqual(p[0].entries.map((x) => x.pos), ['Noun', 'Verb']);
assert.ok(!JSON.stringify(p).includes('French'));

assert.strictEqual(noEn, null);
console.log('\nAll assertions passed.');
