import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MdDeleteOutline, MdDragIndicator, MdOpenInNew, MdOutlineVisibility, MdOutlineVisibilityOff } from 'react-icons/md';
import { labDoor } from '../../../Constants/lab';
import { pictureOf } from './picture';

/** One thing in the list. The whole row opens it, the buttons stand above that. */
const ThingRow = ({ thing, busy, onHide, onDelete }) => {
  const { id, name, line, builtin, hidden } = thing;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const picture = pictureOf(thing);

  return (
    <li
      ref={setNodeRef}
      className='post-line lab-line'
      data-moves={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type='button'
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className='tool lab-handle'
        aria-label={`Move “${name}”`}
        title='Drag to move. With keys: Space, then the arrows, then Space'
      >
        <MdDragIndicator aria-hidden />
      </button>
      <div className='post-line-cover'>
        {picture ? <img src={picture} alt='' loading='lazy' className={hidden ? 'opacity-40' : ''} /> : <span aria-hidden>{[...name][0]}</span>}
      </div>
      <div className='post-line-words'>
        <h2><Link to={`/admin/coding-lab/${id}`}>{name}</Link></h2>
        {line && <p className='lab-said'>{line}</p>}
        <p className='post-line-facts'>
          <span className='post-state' data-state={hidden ? 'draft' : 'published'}>{hidden ? 'Hidden' : 'On the site'}</span>
          <span>{builtin ? 'Part of the home page' : 'Your own'}</span>
        </p>
      </div>
      <div className='post-line-actions'>
        {!hidden && (
          <a className='tool' href={labDoor(thing)} target='_blank' rel='noopener' aria-label={`Open “${name}” on the site`} title='Open on the site'>
            <MdOpenInNew aria-hidden />
          </a>
        )}
        <button type='button' className='tool' disabled={busy} onClick={onHide} aria-label={`${hidden ? 'Show' : 'Hide'} “${name}”`} title={hidden ? 'Show' : 'Hide'}>
          {hidden ? <MdOutlineVisibility aria-hidden /> : <MdOutlineVisibilityOff aria-hidden />}
        </button>
        {!builtin && (
          <button type='button' className='tool' onClick={onDelete} aria-label={`Delete “${name}”`} title='Delete'>
            <MdDeleteOutline aria-hidden />
          </button>
        )}
      </div>
    </li>
  );
};

ThingRow.propTypes = {
  thing: PropTypes.object.isRequired,
  busy: PropTypes.bool.isRequired,
  onHide: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default ThingRow;
