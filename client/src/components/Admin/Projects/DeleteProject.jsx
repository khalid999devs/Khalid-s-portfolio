import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { deleteProject, readProject } from '../../../axios/projects';
import TypedDelete from '../TypedDelete';

const count = (number, one) => `${number} ${one}${number === 1 ? '' : 's'}`;

const lossOf = ({ bannerImg, thumbnailContents, sliderContents, videos }) => {
  const pictures = (bannerImg ? 1 : 0) + thumbnailContents.length + sliderContents.length;
  return `its texts, its links, ${count(pictures, 'picture')} and ${count(videos.length, 'video')}`;
};

/** Says what is lost and asks for the title. */
const DeleteProject = ({ id, title, onDone, onClose }) => {
  const [loss, setLoss] = useState('its texts, links, pictures and videos');

  useEffect(() => {
    readProject(id).then((project) => setLoss(lossOf(project)), () => {});
  }, [id]);

  return (
    <TypedDelete title='Delete this project?' name={title} what='title' onDelete={(typed) => deleteProject(id, typed)} onDone={onDone} onClose={onClose}>
      <p>You lose {loss}. Its page stops working. There is no way back. To keep it, hide it instead.</p>
    </TypedDelete>
  );
};

DeleteProject.propTypes = {
  id: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  onDone: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default DeleteProject;
