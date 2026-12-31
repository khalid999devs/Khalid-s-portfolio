'use strict';

// The text of a post for feed readers. They know plain HTML and nothing of the
// site, so every block becomes the nearest plain thing.

const API = 'https://api.khalidahammed.com';
const CALLOUTS = { note: 'Note', tip: 'Tip', warning: 'Watch out' };

const feedBody = (html) =>
  html
    .replace(/<figure data-video="([\w-]{11})">(?:<figcaption>(.*?)<\/figcaption>)?<\/figure>/g, (all, id, words) =>
      `<p><a href="https://www.youtube.com/watch?v=${id}">Watch the video</a>${words ? `: ${words}` : ''}</p>`
    )
    .replace(/<li data-done="(true|false)">/g, (all, done) => `<li>${done === 'true' ? '☑' : '☐'} `)
    .replace(/<aside data-kind="(\w+)">/g, (all, kind) => `<blockquote><p><strong>${CALLOUTS[kind]}</strong></p>`)
    .replace(/<\/aside>/g, '</blockquote>')
    .replace(/<summary>(.*?)<\/summary>/g, '<p><strong>$1</strong></p>')
    .replace(/<\/?(?:details|section)\b[^>]*>/g, '')
    .replace(/<pre data-file="([^"]*)"/g, '<p><code>$1</code></p><pre')
    .replace(/ data-[a-z]+="[^"]*"/g, '')
    .replace(/(<img src=")(uploads\/)/g, `$1${API}/$2`);

module.exports = feedBody;
