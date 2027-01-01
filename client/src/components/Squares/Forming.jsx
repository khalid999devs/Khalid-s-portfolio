import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { waitFor } from '../../utils/connection';
import { swarm } from './swarm';

// Most things are there sooner, and then nothing should blink.
const PATIENCE_MS = 200;
const LEAVES_MS = 350;

/** Fills the frame of a picture while `on`: squares in its shape, so everybody sees that something forms there. */
const Forming = ({ on }) => {
  const canvas = useRef(null);
  const [up, setUp] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setUp(on), on ? PATIENCE_MS : LEAVES_MS);
    return () => clearTimeout(timer);
  }, [on]);

  useEffect(() => {
    if (!up) return undefined;
    let came = null;
    return swarm(canvas.current, (seen) => {
      came?.();
      came = seen ? waitFor() : null;
    });
  }, [up]);

  return up && <canvas ref={canvas} aria-hidden='true' data-leaves={!on || undefined} className='forming' />;
};

Forming.propTypes = { on: PropTypes.bool.isRequired };

export default Forming;
