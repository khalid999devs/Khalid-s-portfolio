import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { deleteProject, readProject } from '../../../axios/projects';
import { confirmsDelete } from '../../../utils/typed';
import Dialog from '../Blog/Dialog';

const count = (number, one) => `${number} ${one}${number === 1 ? '' : 's'}`;

const lossOf = ({ bannerImg, thumbnailContents, sliderContents, videos }) => {
  const pictures = (bannerImg ? 1 : 0) + thumbnailContents.length + sliderContents.length;
  return `its texts, its links, ${count(pictures, 'picture')} and ${count(videos.length, 'video')}`;
};

/** Says what is lost and asks for the title. */
const DeleteProject = ({ id, title, onDone, onClose }) => {
  const [loss, setLoss] = useState('its texts, links, pictures and videos');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');

  useEffect(() => {
    readProject(id).then((project) => setLoss(lossOf(project)), () => {});
  }, [id]);

  const remove = async (event) => {
    event.preventDefault();
    setBusy(true);
    setWrong('');
    try {
      await deleteProject(id, typed);
      onDone();
    } catch (error) {
      setWrong(error.message);
      setBusy(false);
    }
  };

  return (
    <Dialog
      title='Delete this project?'
      onClose={onClose}
      actions={
        <>
          <button type='button' className='btn' onClick={onClose}>Cancel</button>
          <button
            type='submit'
            form='delete-project'
            className='btn is-danger'
            disabled={busy || !confirmsDelete(typed, title)}
          >
            {busy ? 'Deleting' : 'Delete for good'}
          </button>
        </>
      }
    >
      <p>You lose {loss}. Its page stops working. There is no way back. To keep it, hide it instead.</p>
      <form id='delete-project' className='ask-form' onSubmit={remove}>
        <label className='field'>
          <span>Type the title to confirm</span>
          <strong className='wrap-anywhere font-normal text-primary-main'>{title}</strong>
          <input type='text' autoComplete='off' value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        {wrong && <p role='alert' className='field-wrong'>{wrong}</p>}
      </form>
    </Dialog>
  );
};

DeleteProject.propTypes = {
  id: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default DeleteProject;
