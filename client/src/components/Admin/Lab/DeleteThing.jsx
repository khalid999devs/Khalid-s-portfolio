import PropTypes from 'prop-types';
import { deleteThing } from '../../../axios/lab';
import TypedDelete from '../TypedDelete';

const DeleteThing = ({ thing, onDone, onClose }) => (
  <TypedDelete title='Delete this from the lab?' name={thing.name} onDelete={(typed) => deleteThing(thing.id, typed)} onDone={onDone} onClose={onClose}>
    <p>You lose its texts, its links and its picture. Its page stops working. There is no way back. To keep it, hide it instead.</p>
  </TypedDelete>
);

DeleteThing.propTypes = {
  thing: PropTypes.shape({ id: PropTypes.number, name: PropTypes.string }).isRequired,
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default DeleteThing;
