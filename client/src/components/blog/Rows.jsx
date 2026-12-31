import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { prefetchPost } from '../../api/posts';
import { postPath } from '../../Constants/routes';
import { useFloating } from '../../hooks/useFloating';
import Picture from '../Squares/Picture';
import { byYear, fullDate, minutesToRead, shortDate } from './list';
import { coverOf } from './pictures';

const Row = ({ post, hidden, dateOf, ...on }) => {
  const thumb = coverOf(post, '96px');
  return (
    <li hidden={hidden} className='post-row'>
      <Link to={postPath(post)} {...on}>
        <h3 className='post-row-title'>{post.title}</h3>
        <p className='post-row-when'>
          <time dateTime={post.publishedAt}>{dateOf(post.publishedAt)}</time>{' '}
          <span>{minutesToRead(post.minutes)}</span>
        </p>
        {post.summary && <p className='post-row-summary'>{post.summary}</p>}
        {thumb.src && (
          <img {...thumb} width={undefined} alt='' loading='lazy' decoding='async' className='post-row-thumb' />
        )}
      </Link>
    </li>
  );
};
Row.propTypes = {
  post: PropTypes.object.isRequired,
  hidden: PropTypes.bool.isRequired,
  dateOf: PropTypes.func.isRequired,
};

/**
 * Posts as calm lines, a part for every year. Rows after `shown` are in the page
 * but hidden, so every post has a link here. The cover of the row under the
 * pointer floats beside the mouse.
 */
const Rows = ({ posts, shown = Infinity, years = true }) => {
  const { box, picture, at, rowProps, listProps } = useFloating();
  const pointed = posts.find(({ slug }) => slug === at);
  const parts = years ? byYear(posts) : [{ year: '', posts }];
  const firsts = parts.map((_, i) => parts.slice(0, i).reduce((sum, part) => sum + part.posts.length, 0));

  return (
    <div ref={box} className='floats post-list pointer-all' {...listProps}>
      {parts.map((part, i) => (
        <section key={part.year} hidden={firsts[i] >= shown} className='page-grid' aria-label={part.year || undefined}>
          {part.year && <h2 className='post-year page-label'>{part.year}</h2>}
          <ul className='page-text'>
            {part.posts.map((item, j) => (
              <Row
                key={item.slug}
                post={item}
                hidden={firsts[i] + j >= shown}
                dateOf={years ? shortDate : fullDate}
                {...rowProps(item.slug, () => prefetchPost(item.slug))}
              />
            ))}
          </ul>
        </section>
      ))}
      <div ref={picture} aria-hidden='true' hidden={!pointed?.cover} className='post-cover floats-picture'>
        {pointed?.cover && <Picture {...coverOf(pointed, '288px')} alt='' eager className='aspect-4/5 w-full' />}
      </div>
    </div>
  );
};

Rows.propTypes = {
  posts: PropTypes.array.isRequired,
  shown: PropTypes.number,
  years: PropTypes.bool,
};

export default Rows;
