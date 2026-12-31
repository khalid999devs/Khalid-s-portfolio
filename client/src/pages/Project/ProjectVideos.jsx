import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { reqFileWrapper } from '../../axios/requests';
import { uprightOf } from '../../components/project/picks';

// The fragment makes iOS draw the first frame of a video that has not played yet.
const FIRST_FRAME = '#t=0.001';

const Video = ({ video, title }) => {
  const element = useRef(null);
  const [byHand, setByHand] = useState(false);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const player = element.current;
    // Buffering starts a screen ahead, so a video is ready when it comes into view.
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        player.preload = 'auto';
        setByHand(matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches);
        approach.disconnect();
      },
      { rootMargin: '100% 0px' }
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
    };
  }, []);

  const upright = uprightOf(video.url) || (video.height > video.width && video.width / video.height);
  const ratio = upright || (video.width && video.height && video.width / video.height);

  return (
    <video
      ref={element}
      src={`${reqFileWrapper(video.url)}${FIRST_FRAME}`}
      width={video.width}
      height={video.height}
      aria-label={`${title}, a short film, the sound is off`}
      tabIndex={0}
      className={`max-w-full bg-white/5 ${upright ? 'mx-auto h-[86svh] w-auto object-cover' : 'h-auto max-h-[88svh] w-full object-contain'}`}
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
