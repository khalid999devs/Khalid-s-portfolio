import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useGoToPart } from './useGoToPart';

/** What is in a long post. The part that is being read is marked. */
const Contents = ({ headings, className = '' }) => {
  const [now, setNow] = useState('');
  const go = useGoToPart();

  useEffect(() => {
    const marks = headings.map(({ id }) => document.getElementById(id)).filter(Boolean);
    const seen = new Map();
    // A heading counts once it has passed the upper third. The area reaches far
    // above the screen, so one that left at the top still counts.
    const watch = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ target, isIntersecting }) => seen.set(target.id, isIntersecting));
        setNow(headings.findLast(({ id }) => seen.get(id))?.id || '');
      },
      { rootMargin: '99999px 0px -62% 0px' }
    );
    marks.forEach((mark) => watch.observe(mark));
    return () => watch.disconnect();
  }, [headings]);

  return (
    <nav aria-label='In this post' className={`post-contents ${className}`}>
      <p>In this post</p>
      <ol>
        {headings.map(({ id, text }) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={now === id ? 'location' : undefined} onClick={(event) => go(event, id)}>
              {text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
};

Contents.propTypes = { headings: PropTypes.array.isRequired, className: PropTypes.string };

export default Contents;
