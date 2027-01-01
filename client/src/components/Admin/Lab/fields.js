// What the form of a thing in the lab sends. The tests load this file in plain Node.
import { typedLinks } from '../../../utils/typed.js';

/** The API takes no more, see server/utils/labFields.js. */
export const MOST = { name: 60, line: 160, description: 320 };
/** A result in Google shows about this much. */
export const SHOWN = 155;

const WORDS = ['name', 'line', 'description'];
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** `fields`: what changed since `saved`. `wrong`: what to say instead of sending it, `links` the rows it is about. */
export const readyThing = (values, saved) => {
  const fields = Object.fromEntries(WORDS.map((name) => [name, (values[name] ?? '').trim()]));
  const links = typedLinks(values.links);
  if (!saved.builtin) Object.assign(fields, { body: values.body ?? '', links: links.links });
  Object.keys(fields).forEach((name) => same(fields[name], saved[name]) && delete fields[name]);

  if (!(values.name ?? '').trim()) return { wrong: 'It needs a name.', links: [] };
  if (!saved.hidden && !(values.line ?? '').trim()) return { wrong: 'While it is on the site it needs the one line too.', links: [] };
  if (links.wrong.length) return { wrong: 'One of the links is not right.', links: links.wrong };
  return { fields, wrong: '', links: [] };
};
