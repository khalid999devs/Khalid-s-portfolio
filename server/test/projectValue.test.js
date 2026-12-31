'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const projectValue = require('../utils/projectValue');

const before = (title) => title.split(' ').map((word) => word.toLowerCase()).join('-');

test('a title that made a working address makes the same one', () => {
  for (const title of ['BUET OCA', 'Chess  Live', 'Node.js Tools', "Khalid's Site", 'বাংলা প্রজেক্ট', 'C++ & Rust', 'A - B', 'Café, 2.0!']) {
    assert.equal(projectValue(title), before(title), title);
  }
});

test('any other title makes an address a page can stand at', () => {
  for (const [title, value] of [
    ['Shop: the app', 'shop-the-app'],
    ['50% off', '50-off'],
    ['🚀 Launch', 'launch'],
    ['Client/Server', 'client-server'],
    ['Why? #1', 'why-1'],
    ['  Padded  ', 'padded'],
    ['Tab\there', 'tab-here'],
    ['বাংলা: প্রজেক্ট', 'বাংলা-প্রজেক্ট'],
    ['../../etc', 'etc'],
    ['🚀🚀', 'project'],
    ['???', 'project'],
  ]) {
    assert.equal(projectValue(title), value, title);
  }
});

test('a long title is cut between letters and fits the column', () => {
  for (const title of ['word '.repeat(51), 'x'.repeat(255), `${'x'.repeat(199)}𝒳𝒳`]) {
    const value = projectValue(title);
    assert.ok(value.length > 190 && value.length <= 200);
    assert.ok(value.isWellFormed());
    assert.doesNotMatch(value, /-$/);
  }
});
