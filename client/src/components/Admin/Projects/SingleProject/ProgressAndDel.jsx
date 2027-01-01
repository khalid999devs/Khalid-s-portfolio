import NumberedText from './NumberedText';
import Visibility from '../../Visibility';
import { MdOpenInNew, MdOutlineDelete } from 'react-icons/md';
import PropTypes from 'prop-types';
import { hideProject } from '../../../../axios/projects';
import { projectPath } from '../../../../Constants/routes';

const STEPS = [
  ['info', 'Project Titles'],
  ['content', 'Project Details'],
];

const ProgressAndDel = ({ formMode, setFormMode, project, onDelete, onHidden, onWrong }) => (
  <div className='flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-4'>
    <div className='flex flex-wrap items-center gap-x-6 gap-y-2'>
      {STEPS.map(([step, text], i) => (
        <NumberedText
          key={step}
          number={i + 1}
          text={text}
          active={formMode === step}
          onClick={project ? () => setFormMode(step) : undefined}
        />
      ))}
    </div>

    {project && (
      <div className='flex flex-wrap items-center gap-3'>
        <Visibility
          hidden={project.hidden}
          onFlip={async (next) => {
            await hideProject(project.id, next);
            onHidden(next);
          }}
          onWrong={onWrong}
        />
        {!project.hidden && (
          <a href={projectPath(project)} target='_blank' rel='noreferrer' className='btn is-small'>
            <MdOpenInNew aria-hidden='true' /> Open
          </a>
        )}
        <button type='button' className='btn is-small is-danger' onClick={onDelete}>
          <MdOutlineDelete aria-hidden='true' /> Delete
        </button>
      </div>
    )}
  </div>
);

ProgressAndDel.propTypes = {
  formMode: PropTypes.string.isRequired,
  setFormMode: PropTypes.func.isRequired,
  project: PropTypes.shape({ id: PropTypes.number, value: PropTypes.string, hidden: PropTypes.bool }),
  onDelete: PropTypes.func.isRequired,
  onHidden: PropTypes.func.isRequired,
  onWrong: PropTypes.func.isRequired,
};

export default ProgressAndDel;
