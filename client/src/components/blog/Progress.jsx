import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { clamp } from '../../utils/numbers';

const SQUARES = 21;

/** How much of `text` has passed, as a row of small squares. Only drawn again when a square changes. */
const Progress = ({ text }) => {
  const row = useRef(null);

  useEffect(() => {
    let request = 0;
    let was = null;
    const read = () => {
      request = 0;
      if (!text.current || !row.current) return;
      const { top, height } = text.current.getBoundingClientRect();
      const line = innerHeight * 0.75;
      const share = clamp((line - top) / height);
      const reading = top < innerHeight * 0.4 && top + height > innerHeight * 0.35;
      const now = `${Math.round(share * (SQUARES - 1))} ${reading}`;
      if (now === was) return;
      was = now;
      row.current.style.setProperty('--at', String(parseInt(now)));
      row.current.toggleAttribute('data-reading', reading);
    };
    const onScroll = () => {
      if (!request) request = requestAnimationFrame(read);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(request);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, [text]);

  return (
    <div ref={row} aria-hidden='true' className='reading' style={{ '--squares': SQUARES }}>
      <i /><b /><u />
    </div>
  );
};

Progress.propTypes = { text: PropTypes.object.isRequired };

export default Progress;
