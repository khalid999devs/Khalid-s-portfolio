import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { roomOf, splitOf } from '../src/components/Text/fit.js';
import { spansOf } from '../src/components/project/mosaic.js';
import { inOrder, numberOf, slideOf } from '../src/components/project/picks.js';
import { askedKind, curved, decoded, kindOf, partsOf, period, place, storyOf, toolName, treeOf, webLink, withoutTags, yearOf } from '../src/utils/present.js';

test('a plain overview opens with its first sentence and loses no words', () => {
  const text = 'I built Node.js tools for 3.5 years. They help.\n\nMore came later!';
  const { opening, rest } = storyOf(text);
  assert.equal(opening, 'I built Node.js tools for 3.5 years.');
  assert.equal([opening, ...rest].join(' '), text.replace(/\s+/g, ' '));
  const long = Array.from({ length: 30 }, (_, i) => `This is sentence number ${i}.`).join(' ');
  const told = storyOf(long);
  assert.ok(told.rest.length > 1);
  assert.equal([told.opening, ...told.rest].join(' '), long);
});

test('every heading of a rich overview starts a part', () => {
  const parts = partsOf('<p>First. Second.</p><h3>What it does</h3><p>It <b>checks</b>.</p><h3>Mine</h3><p>All of it.</p>');
  assert.deepEqual(parts.map(({ title }) => title), ['', 'What it does', 'Mine']);
  assert.equal(parts[0].opening, 'First.');
  assert.equal(parts[1].rest[0].children[1].tag, 'b');
});

test('an empty or broken overview draws nothing dangerous', () => {
  [undefined, null, '', '  '].forEach((value) => assert.deepEqual(partsOf(value), []));
  const said = JSON.stringify(treeOf('<p>Hi<script>alert(1)</script></div><b>there<img src=x onerror=alert(1)>'));
  assert.ok(!/alert|onerror/.test(said));
  assert.match(said, /there/);
});

test('a text without words is no text, and an empty line in one is no line', () => {
  ['<p></p>', '<p><br></p>', '<p>&nbsp;</p><p> </p>', '<p></p><!-- a -->', '<ul><li></li></ul>'].forEach((value) => assert.deepEqual(partsOf(value), [], value));
  const [part, ...others] = partsOf('<p><br></p><p>One. Two.</p><p>&nbsp;</p><p>Three.</p>');
  assert.deepEqual([part.opening, part.rest.length, others.length], ['One.', 2, 0]);
});

test('codes for letters become letters', () => {
  assert.equal(decoded('It&#8217;s &#x27;x&#X27; &amp; &copy; &hellip;'), 'It’s \'x\' & © …');
  assert.equal(decoded('&constructor; &unknown; &#0; &#x110000; AT&T; a & b;'), '&constructor; &unknown; &#0; &#x110000; AT&T; a & b;');
  assert.equal(withoutTags('<h3>Q&amp;A</h3><p>It isn&#8217;t <b>slow</b></p>').replace(/\s+/g, ' ').trim(), 'Q&A It isn’t slow');
  assert.equal(withoutTags('a < b and c > d'), 'a < b and c > d');
  assert.equal(withoutTags(null), '');
});

test('a name from the panel never finds something of JavaScript itself', () => {
  assert.equal(toolName('constructor'), 'constructor');
  assert.equal(kindOf('constructor'), 'other');
});

test('only web addresses become links', () => {
  assert.equal(webLink('https://tieproof.com'), 'https://tieproof.com/');
  ['javascript:alert(1)', 'mailto:a@b.c', '#', '', undefined].forEach((value) => assert.equal(webLink(value), null));
  assert.equal(webLink('https://www.example.com/a', /(^|\.)example\.com$/), null);
});

test('names, dates and places read the same everywhere', () => {
  assert.equal(toolName('REACT JS'), 'React');
  assert.equal(toolName('Something New'), 'Something New');
  assert.equal(toolName('REGISTER-TRANSFER LOGIC'), 'Register-transfer logic');
  assert.equal(toolName('CUSTOM ISA'), 'Custom ISA');
  assert.equal(toolName('QR CODE'), 'QR code');
  assert.equal(toolName('POSE DETECTION'), 'Pose detection');
  assert.equal(toolName('C/C++'), 'C/C++');
  assert.equal(toolName('ZOD'), 'Zod');
  assert.equal(toolName('REST API'), 'REST API');
  ['REST API', 'ESP32', 'OCR', 'T5', 'MQTT'].forEach((short) => assert.equal(toolName(short), short));
  assert.equal(period('Jul 2025 — Jun 2026'), 'July 2025 to June 2026');
  assert.equal(curved("Khalid's Portfolio"), 'Khalid’s Portfolio');
  assert.equal(place('Bangladesh © 2024'), 'Bangladesh, 2024');
  assert.equal(yearOf('Jul 2025 — Jun 2026'), '2026');
  assert.equal(yearOf(undefined), '');
});

test('a long name splits where both lines are shortest', () => {
  assert.deepEqual(splitOf('TieProof'), ['TieProof']);
  const lines = splitOf('Liftoff Contributions');
  assert.equal(lines.join(' '), 'Liftoff Contributions');
  assert.ok(Math.max(...lines.map(roomOf)) < roomOf('Liftoff Contributions'));
});

test('three filters hold every category and old links still work', () => {
  ['Mobile App', 'WebApp', 'Website', 'Game', 'Something new'].forEach((name) =>
    assert.ok(['apps', 'web', 'other'].includes(kindOf(name)))
  );
  assert.equal(askedKind('WebApp'), 'web');
  assert.equal(askedKind('IoT & Robotics'), 'other');
  assert.equal(askedKind('apps'), 'apps');
  ['', 'toString', 'nothing'].forEach((name) => assert.equal(askedKind(name), ''));
});

test('the hard part opens loudly and the long heading is short', () => {
  const parts = partsOf('<p>One. Two.</p><h3>The hard part</h3><p>It is hard. Very.</p><h3>What I decided and what I said no to</h3><p>This. That.</p>');
  assert.deepEqual(parts.map(({ title, opening }) => [title, opening]), [['', 'One.'], ['The hard part', 'It is hard.'], ['What I chose and why', '']]);
});

test('a number is large only while the text says it', () => {
  assert.equal(numberOf(19, 'The engine was sure about 5,251 pairs.'), '5,251');
  assert.equal(numberOf(19, 'The engine was sure about 15,251 pairs.'), '');
  assert.equal(numberOf(21, 'I have 4250 screens.'), '');
  assert.equal(numberOf(17, 'until it took under 50. I timed it'), 'under 50 ms');
  assert.equal(numberOf(99, '425'), '');
});

test('the hard part has a slide even when the chosen one is gone', () => {
  const slides = [{ url: 'a' }, { url: 'b' }, { url: 'x_1c2c6937aa.jpeg' }];
  assert.equal(slideOf(19, slides), slides[2]);
  assert.equal(slideOf(19, slides.slice(0, 2)), slides[1]);
  assert.equal(slideOf(1, []), undefined);
});

test('the gallery leaves no hole, whatever the number of pictures', () => {
  const size = { whole: 12, half: 3, large: 8, 'large-right': 8, small: 2, 'small-below': 2 };
  for (let count = 1; count <= 40; count += 1) {
    const spans = spansOf(count);
    assert.equal(spans.length, count);
    const cells = spans.reduce((sum, span) => sum + size[span], 0);
    // Six columns wide. Halves make rows of one, blocks rows of two.
    assert.equal(cells % 6, 0, `${count} pictures`);
  }
});

test('an old cover comes after the pictures of the product', () => {
  const slides = [{ url: 'x_b851a06393dd7d13504f19508dbbe9b6.png' }, { url: 'a' }, { url: 'b' }];
  assert.deepEqual(inOrder(slides).map(({ url }) => url[0]), ['a', 'b', 'x']);
});

test('the claim that is not measured is the last picture', () => {
  const slides = [{ url: 'a' }, { url: 'x_5211fb4ee4cfe5be97c06350798b571e.png' }, { url: 'b' }];
  assert.deepEqual(inOrder(slides).map(({ url }) => url[0]), ['a', 'b', 'x']);
});

test('the two small pictures on the left stand in one column', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  // Left to itself, `dense` gives the second one a row without a height.
  assert.match(css, /\.gallery > \[data-span='small-below'\] \{\s*grid-column: 1 \/ span 2;/);
  assert.equal(spansOf(9)[4], 'small-below');
});
