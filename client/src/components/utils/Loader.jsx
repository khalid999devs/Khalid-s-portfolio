import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { waitFor } from '../../utils/connection';

const WAITS = [0, 120, 240, 120, 240, 360, 240, 360, 480];

const Loader = ({ classes = '' }) => {
  useEffect(waitFor, []);
  return (
    <div role='status' className={`flex w-full grow items-center justify-center ${classes}`}>
      <span className='sr-only'>Loading</span>
      <span className='waiting' aria-hidden='true'>
        {WAITS.map((wait, i) => (
          <i key={i} style={{ '--wait': `${wait}ms` }} />
        ))}
      </span>
    </div>
  );
};

Loader.propTypes = {
  classes: PropTypes.string,
};

export default Loader;
