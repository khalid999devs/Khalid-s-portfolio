import PropTypes from 'prop-types';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';
import { CALLOUTS } from './nodes/callout';

const CalloutView = ({ node, editor, updateAttributes }) => (
  <NodeViewWrapper className='callout' data-kind={node.attrs.kind}>
    <div className='block-head' contentEditable={false}>
      <select
        aria-label='Kind of box'
        value={node.attrs.kind}
        disabled={!editor.isEditable}
        onChange={(event) => {
          updateAttributes({ kind: event.target.value });
          editor.view.focus();
        }}
      >
        {CALLOUTS.map(([kind, name]) => (
          <option key={kind} value={kind}>{name}</option>
        ))}
      </select>
    </div>
    <NodeViewContent className='callout-text' />
  </NodeViewWrapper>
);

CalloutView.propTypes = {
  node: PropTypes.object.isRequired,
  editor: PropTypes.object.isRequired,
  updateAttributes: PropTypes.func.isRequired,
};

export default CalloutView;
