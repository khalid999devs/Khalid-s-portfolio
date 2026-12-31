import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { glide } from '../../utils/motion';
import { caretOf } from './caret';

const KEYBOARD = 140; // px, more than any bar of a browser
const BAR = 76;
const HEADER = 132; // and the label of the field

/**
 * On a phone the keyboard covers half of the letter. This keeps the line being
 * written in the free half and the next step right above the keys.
 */
const Onward = ({ field, words, last, onNext }) => {
  const [gap, setGap] = useState(0);

  useEffect(() => {
    const view = window.visualViewport;
    if (!field || !view || !matchMedia('(pointer: coarse)').matches) return undefined;
    const measure = () => {
      const covered = window.innerHeight - view.height;
      setGap(covered > KEYBOARD && view.scale < 1.05 ? covered - view.offsetTop : 0);
    };
    measure();
    view.addEventListener('resize', measure);
    view.addEventListener('scroll', measure);
    return () => {
      view.removeEventListener('resize', measure);
      view.removeEventListener('scroll', measure);
      setGap(0);
    };
  }, [field]);

  useEffect(() => {
    if (!gap || !field) return;
    const { offsetTop, height } = window.visualViewport;
    const { top, bottom } = caretOf(field);
    const low = bottom - (offsetTop + height - BAR);
    const high = offsetTop + HEADER - top;
    if (low > 0) window.scrollBy({ top: low + 12, behavior: glide() });
    else if (high > 0) window.scrollBy({ top: -high - 12, behavior: glide() });
  }, [gap, field, words]);

  if (!gap) return null;
  return (
    <div className='onward' style={{ transform: `translateY(${-gap}px)` }}>
      {/* Without this the tap would close the keyboard before the next field opens it. */}
      <button type='button' className='type-body story-button' onPointerDown={(event) => event.preventDefault()} onClick={onNext}>
        {last ? 'Send message' : 'Next'}
      </button>
    </div>
  );
};

Onward.propTypes = {
  field: PropTypes.object,
  /** What stands in the field, so a new line is kept in view. */
  words: PropTypes.string,
  last: PropTypes.bool,
  onNext: PropTypes.func.isRequired,
};

export default Onward;
