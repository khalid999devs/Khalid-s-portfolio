import {
  MdCheckBox,
  MdCode,
  MdFormatListBulleted,
  MdFormatListNumbered,
  MdFormatQuote,
  MdHorizontalRule,
  MdInfoOutline,
  MdLightbulbOutline,
  MdNotes,
  MdOutlineCollections,
  MdOutlineImage,
  MdOutlinePlayCircle,
  MdOutlineSmartButton,
  MdTableChart,
  MdTitle,
  MdUnfoldMore,
  MdWarningAmber,
} from 'react-icons/md';

const line = { type: 'paragraph' };
const list = (type, item) => ({ type, content: [{ type: item, content: [line] }] });
const row = (type) => ({ type: 'tableRow', content: Array.from({ length: 3 }, () => ({ type, content: [line] })) });

/**
 * Every block a post can have. `words` are other names somebody may type, `turn`
 * says what an existing block becomes. Pictures ask for files first.
 */
export const BLOCKS = [
  { id: 'text', name: 'Text', words: 'paragraph plain', Icon: MdNotes, content: line, turn: { type: 'paragraph' } },
  { id: 'h2', name: 'Heading', words: 'title h2 big', Icon: MdTitle, content: { type: 'heading', attrs: { level: 2 } }, turn: { type: 'heading', attrs: { level: 2 } } },
  { id: 'h3', name: 'Small heading', words: 'subtitle h3', Icon: MdTitle, content: { type: 'heading', attrs: { level: 3 } }, turn: { type: 'heading', attrs: { level: 3 } } },
  { id: 'bullets', name: 'List', words: 'bullet points ul', Icon: MdFormatListBulleted, content: list('bulletList', 'listItem'), turn: { type: 'bulletList' } },
  { id: 'numbers', name: 'Numbered list', words: 'ol order steps', Icon: MdFormatListNumbered, content: list('orderedList', 'listItem'), turn: { type: 'orderedList' } },
  { id: 'todo', name: 'To-do list', words: 'todo check checkbox task', Icon: MdCheckBox, content: list('taskList', 'taskItem'), turn: { type: 'taskList' } },
  { id: 'picture', name: 'Picture', words: 'image photo img', Icon: MdOutlineImage, asks: 'pictures' },
  { id: 'gallery', name: 'Pictures side by side', words: 'gallery images row grid', Icon: MdOutlineCollections, asks: 'gallery', turn: { type: 'gallery' } },
  { id: 'video', name: 'Video', words: 'youtube film movie', Icon: MdOutlinePlayCircle, content: { type: 'video' } },
  { id: 'code', name: 'Code', words: 'snippet program pre', Icon: MdCode, content: { type: 'codeBlock' }, turn: { type: 'codeBlock' } },
  { id: 'quote', name: 'Quote', words: 'blockquote citation', Icon: MdFormatQuote, content: { type: 'blockquote', content: [line] }, turn: { type: 'blockquote' } },
  { id: 'note', name: 'Note', words: 'callout box info', Icon: MdInfoOutline, content: { type: 'callout', attrs: { kind: 'note' }, content: [line] }, turn: { type: 'callout', attrs: { kind: 'note' } } },
  { id: 'tip', name: 'Tip', words: 'callout box hint', Icon: MdLightbulbOutline, content: { type: 'callout', attrs: { kind: 'tip' }, content: [line] }, turn: { type: 'callout', attrs: { kind: 'tip' } } },
  { id: 'warning', name: 'Warning', words: 'callout box careful danger', Icon: MdWarningAmber, content: { type: 'callout', attrs: { kind: 'warning' }, content: [line] }, turn: { type: 'callout', attrs: { kind: 'warning' } } },
  { id: 'table', name: 'Table', words: 'rows columns grid', Icon: MdTableChart, content: { type: 'table', content: [row('tableHeader'), row('tableCell'), row('tableCell')] } },
  { id: 'fold', name: 'Fold-out part', words: 'toggle details accordion collapse', Icon: MdUnfoldMore, content: { type: 'fold', content: [{ type: 'foldTitle' }, line] }, turn: { type: 'fold' } },
  { id: 'button', name: 'Button', words: 'link card call to action', Icon: MdOutlineSmartButton, content: { type: 'button' } },
  { id: 'rule', name: 'Divider', words: 'line separator hr', Icon: MdHorizontalRule, content: { type: 'horizontalRule' } },
];

/** The blocks somebody can mean by `typed`, those that start with it first. */
export const findBlocks = (typed) => {
  const wanted = typed.trim().toLowerCase();
  if (!wanted) return BLOCKS;
  const rank = ({ name, words }) => {
    if (name.toLowerCase().startsWith(wanted)) return 0;
    return `${name} ${words}`.toLowerCase().split(' ').some((word) => word.startsWith(wanted)) ? 1 : 2;
  };
  return BLOCKS.filter((block) => rank(block) < 2).sort((a, b) => rank(a) - rank(b));
};
