'use strict';

const { renderHtml, renderRaw, renderText } = require('./emailTemplate');
const { cut } = require('./plainText');
const { sanitiseToEmailHtml, htmlToPlainText, plainTextToHtml } = require('./emailHtml');

/**
 * Builds the HTML and plain-text parts for one message.
 *
 * `info.html` is rich text from the editor; `info.body` is a plain textarea.
 *
 * `info.template: 'raw'` sends the message alone, with no greeting, branding or
 * signature. Anything else gets the full layout.
 */
const htmlCreator = (data) => {
  const info = data?.info ?? {};
  const client = data?.client ?? {};

  const name = String(client.fullName ?? '').trim();
  const greeting = name ? `Dear ${name}` : 'Hello';
  const branded = info.template !== 'raw';

  // Sanitising happens either way. The editor is trusted, but its output still
  // has to be reduced to tags an inbox will render.
  const bodyHtml = info.html
    ? sanitiseToEmailHtml(info.html)
    : plainTextToHtml(info.body ?? '');

  const bodyText = htmlToPlainText(bodyHtml);

  // First line of the message, for the inbox preview.
  const preheader = cut(bodyText.replace(/\s+/g, ' ').trim(), 140);

  const parts = { greeting, bodyHtml, cta: info.cta, preheader };

  return {
    subject: info.subject || '',
    body: branded ? renderHtml(parts) : renderRaw(parts),
    text: renderText({ greeting, bodyText, cta: info.cta, branded }),
  };
};

module.exports = { htmlCreator };
