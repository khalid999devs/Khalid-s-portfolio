import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { reqFileWrapper } from '../../axios/requests';
import { uprightOf } from '../../components/project/picks';
import Forming from '../../components/Squares/Forming';
import { createRetry } from '../../utils/again';

// The fragment makes iOS draw the first frame of a video that has not played yet.
const FIRST_FRAME = '#t=0.001';
// Any of these means that there is something to see. iOS says only the last ones.
const CAME = ['loadeddata', 'canplay', 'playing', 'suspend'];

const Video = ({ video, title }) => {
  const element = useRef(null);
  const [byHand, setByHand] = useState(false);
  const [near, setNear] = useState(false);
  const [came, setCame] = useState(false);

  useEffect(() => {
    const player = element.current;
    const retry = createRetry(() => player.load());
    player.addEventListener('error', retry.failed);
    if (player.error) retry.failed();
    const onCame = () => player.readyState && setCame(true);
    CAME.forEach((type) => player.addEventListener(type, onCame));
    onCame();
    // Buffering starts two screens ahead, so a video is ready when it comes into view.
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        player.preload = 'auto';
        setByHand(matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches);
        approach.disconnect();
      },
      { rootMargin: '200% 0px' }
    );
    approach.observe(player);

    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const visibility = new IntersectionObserver(
      ([entry]) => {
        // A refused or interrupted play is not an error.
        if (!entry.isIntersecting) player.pause();
        else if (!calm) player.play()?.catch(() => {});
      },
      { threshold: 0.2 }
    );
    visibility.observe(player);

    return () => {
      approach.disconnect();
      visibility.disconnect();
      retry.stop();
      player.removeEventListener('error', retry.failed);
      CAME.forEach((type) => player.removeEventListener(type, onCame));
    };
  }, []);

  const upright = uprightOf(video.url) || (video.height > video.width && video.width / video.height);
  const ratio = upright || (video.width && video.height && video.width / video.height);

  return (
    <div className={`relative max-w-full ${upright ? 'mx-auto w-fit' : 'w-full'}`}>
      <Forming on={!came} />
      <video
        ref={element}
        src={`${reqFileWrapper(video.url)}${FIRST_FRAME}`}
        width={video.width}
        height={video.height}
        aria-label={`${title}, a short film, the sound is off`}
        tabIndex={0}
        className={`relative max-w-full ${upright ? 'h-[86svh] w-auto object-cover' : 'h-auto max-h-[88svh] w-full object-contain'}`}
        style={ratio ? { aspectRatio: ratio } : undefined}
        loop
        muted
        playsInline
        preload='metadata'
        controls={byHand || near}
        controlsList='nodownload'
        onPointerEnter={() => setNear(true)}
        onPointerLeave={() => setNear(false)}
        onFocus={() => setNear(true)}
        onBlur={() => setNear(false)}
      />
    </div>
  );
};

const ProjectVideos = ({ videos, title }) => (
  <div className='grid gap-10 story-frame pointer-all md:gap-16'>
    {videos.map((video, i) => (
      <Video key={video.id ?? i} video={video} title={title} />
    ))}
  </div>
);

const video = PropTypes.shape({
  id: PropTypes.string,
  url: PropTypes.string,
  width: PropTypes.number,
  height: PropTypes.number,
});

Video.propTypes = { video: video.isRequired, title: PropTypes.string };
ProjectVideos.propTypes = {
  videos: PropTypes.arrayOf(video).isRequired,
  title: PropTypes.string,
};

export default ProjectVideos;
