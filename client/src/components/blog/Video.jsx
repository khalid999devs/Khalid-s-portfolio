import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useCame } from '../../hooks/useCame';
import Forming from '../Squares/Forming';

const Player = ({ id, title }) => {
  const frame = useRef(null);
  const came = useCame(frame);
  return (
    <div className='post-player'>
      <Forming on={!came} />
      <iframe
        ref={frame}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
        title={title}
        allow='autoplay; encrypted-media; fullscreen; picture-in-picture'
        referrerPolicy='strict-origin-when-cross-origin'
      />
    </div>
  );
};
Player.propTypes = { id: PropTypes.string.isRequired, title: PropTypes.string.isRequired };

/** A YouTube video. Nothing is asked from YouTube before somebody plays it. */
const Video = ({ id, caption }) => {
  const [plays, setPlays] = useState(false);
  return (
    <figure className='post-video'>
      {plays ? (
        <Player id={id} title={caption || 'Video'} />
      ) : (
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          target='_blank'
          rel='noopener noreferrer'
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            setPlays(true);
          }}
        >
          <span>Play the video</span>
          <small>It comes from YouTube</small>
        </a>
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
};

Video.propTypes = { id: PropTypes.string.isRequired, caption: PropTypes.string };

export default Video;
