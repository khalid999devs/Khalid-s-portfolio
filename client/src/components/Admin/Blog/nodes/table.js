import { ReactNodeViewRenderer } from '@tiptap/react';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { ownMarkup } from '../ownMarkup';
import TableView from '../TableView';

// A cell holds lines of text and nothing else. No joined cells, no set widths:
// the public page finds the widths itself.
const PLAIN = {
  colspan: { default: 1, rendered: false, parseHTML: () => 1 },
  rowspan: { default: 1, rendered: false, parseHTML: () => 1 },
  colwidth: { default: null, rendered: false, parseHTML: () => null },
};

const cell = (extension, tag) =>
  extension.extend({
    content: 'paragraph',
    addAttributes: () => PLAIN,
    parseHTML: () => [{ tag }],
    renderHTML: () => [tag, 0],
  });

const Cell = cell(TableCell, 'td').extend({
  addKeyboardShortcuts() {
    return { Enter: () => this.editor.isActive('table') && this.editor.commands.setHardBreak() };
  },
});

const OwnTable = Table.extend({
  renderHTML: () => ['table', 0],
  addNodeView: () => ReactNodeViewRenderer(TableView, { ...ownMarkup, contentDOMElementTag: 'table' }),
});

export const TABLE = [OwnTable, TableRow.extend({ renderHTML: () => ['tr', 0] }), cell(TableHeader, 'th'), Cell];
