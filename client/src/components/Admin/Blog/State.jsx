import PropTypes from 'prop-types';
import { STATE_NAMES } from './when';

/** The state of a post as a word with a square in its colour. */
const State = ({ state }) => (
  <span className='post-state' data-state={state}>
    {STATE_NAMES[state]}
  </span>
);

State.propTypes = { state: PropTypes.string.isRequired };

export default State;
