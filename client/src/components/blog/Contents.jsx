import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useLenis } from 'lenis/react';

const ROOM_ABOVE = 104;

/** What is in a long post. The part that is being read is marked. */
const Contents = ({ headings, className = '' }) => {
  const [now, setNow] = useState('');
  const lenis = useLenis();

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

  const go = (event, id) => {
    const target = document.getElementById(id);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    // The entry of the router stays as it is, only the address says more.
    window.history.replaceState(window.history.state, '', `#${id}`);
    // A fold-out may have changed the height of the page.
    lenis?.resize();
    // As a number: given the element, Lenis counts from a place it may have left.
    if (lenis) lenis.scrollTo(target.getBoundingClientRect().top + window.scrollY - ROOM_ABOVE);
    else target.scrollIntoView();
    target.focus({ preventScroll: true });
  };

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
