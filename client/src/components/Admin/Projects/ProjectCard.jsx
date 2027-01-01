import { MdDragIndicator, MdOutlineDelete } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import RoundedIconBtn from '../../Buttons/RoundedIconBtn';
import PrimaryButton from '../../Buttons/PrimaryButton';
import Visibility from '../Visibility';
import { projectPlaceholder } from '../../../assets';
import { hideProject } from '../../../axios/projects';
import { reqFileWrapper } from '../../../axios/requests';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const ProjectCard = ({ project, fixed = false, onDelete, onHidden, onWrong }) => {
  const navigate = useNavigate();
  const { id, title, subtitle, value, hidden, thumbnailContents } = project;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled: fixed });
  const flip = async (next) => {
    await hideProject(id, next);
    onHidden(id, next);
  };
  const edit = () => navigate(`/admin/edit-project/${encodeURIComponent(value)}?id=${id}`);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition || 'transform 200ms ease',
        opacity: isDragging ? 0.3 : 1,
      }}
      className='flex min-h-75 w-full flex-col rounded-xl bg-primary-dark px-2 pt-3 pb-3.5 box-big-shadow sm:max-w-78'
    >
      <div className='relative h-47.5 w-full shrink-0 overflow-hidden rounded-lg bg-white'>
        <img
          src={reqFileWrapper(thumbnailContents[0]?.url) || projectPlaceholder}
          className={`size-full object-cover ${hidden ? 'opacity-40' : ''}`}
          loading='lazy'
          alt=''
        />
        <div className='absolute top-3 right-3 flex items-center gap-2'>
          <RoundedIconBtn onClick={edit} label={`Edit ${title}`} classes='hover:bg-green-800!' />
          <RoundedIconBtn
            onClick={() => onDelete(project)}
            label={`Delete ${title}`}
            Icon={MdOutlineDelete}
            classes='hover:bg-red-700!'
          />
        </div>
        {!fixed && (
          <button
            type='button'
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Move ${title}`}
            title='Drag to move. With keys: Space, then the arrows, then Space'
            className='absolute top-3 left-3 cursor-grab touch-none rounded-lg bg-black/60 p-2.5 backdrop-blur-sm transition-colors duration-200 hover:bg-black/80 active:cursor-grabbing'
          >
            <MdDragIndicator className='text-xl text-white' />
          </button>
        )}
      </div>
      <div className='flex flex-1 flex-col justify-between gap-5 px-3.5 pt-5'>
        <div className='grid gap-3'>
          <h2 className='line-clamp-2 text-xl leading-tight wrap-anywhere'>{title}</h2>
          <p className='text-montreal-mono line-clamp-1 text-sm wrap-anywhere text-secondary-dark'>{subtitle}</p>
        </div>
        <div className='grid gap-3'>
          <Visibility hidden={hidden} onFlip={flip} onWrong={onWrong} />
          <PrimaryButton classes='text-sm! w-full rounded-full!' text='Details' onClick={edit} />
        </div>
      </div>
    </div>
  );
};

ProjectCard.propTypes = {
  project: PropTypes.shape({
    id: PropTypes.number.isRequired,
    title: PropTypes.string,
    subtitle: PropTypes.string,
    value: PropTypes.string,
    hidden: PropTypes.bool,
    thumbnailContents: PropTypes.array,
  }).isRequired,
  fixed: PropTypes.bool,
  onDelete: PropTypes.func.isRequired,
  onHidden: PropTypes.func.isRequired,
  onWrong: PropTypes.func.isRequired,
};

export default ProjectCard;
