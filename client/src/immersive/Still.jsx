import PropTypes from 'prop-types';
import { CALM } from '../animations/level';
import { useLevel } from '../hooks/useLevel';

// Their sizes, so the page doesn't move when one arrives.
const SIZES = { jump: [1100, 1189], agents: [1600, 400], pairs: [1200, 1239], robot: [900, 494] };

/**
 * A picture of a scene, for devices that do without the engine. Made by
 * verification/still-pictures.mjs. Nobody else loads it.
 */
const Still = ({ name, className = '' }) =>
  useLevel() === CALM && (
    <img
      src={`/stills/${name}.webp`}
      width={SIZES[name][0]}
      height={SIZES[name][1]}
      alt=''
      loading='lazy'
      decoding='async'
      className={`w-full object-contain ${className}`}
    />
  );

Still.propTypes = { name: PropTypes.oneOf(Object.keys(SIZES)).isRequired, className: PropTypes.string };

export default Still;
