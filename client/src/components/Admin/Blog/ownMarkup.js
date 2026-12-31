/**
 * For node views: only changes in the editable part are typing. Without this,
 * an iPhone takes what React draws for typing, reads the block again, draws it
 * again, and never stops.
 */
export const ownMarkup = {
  ignoreMutation: ({ mutation }) => {
    if (mutation.type === 'selection') return false;
    const { target } = mutation;
    const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
    const words = element?.closest('[data-node-view-content-react]');
    return !words || (mutation.type === 'attributes' && words === element);
  },
};
