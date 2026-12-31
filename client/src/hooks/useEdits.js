import { useCallback, useState } from 'react';
import { edited, hasEdits, settled } from '../utils/edits';

/**
 * A form over `saved`, the server's last word. `value` is that with the typed
 * fields on top, so newer data never takes typed text away. `settle(sent)` after
 * a save, `settle()` to drop everything typed.
 */
const useEdits = (saved) => {
  const [edits, setEdits] = useState({});

  const edit = useCallback((next) => setEdits((was) => edited(was, saved, next)), [saved]);
  const settle = useCallback((sent) => setEdits((was) => (sent ? settled(was, sent) : {})), []);

  return { value: { ...saved, ...edits }, unsaved: hasEdits(edits, saved), edit, settle };
};

export default useEdits;
