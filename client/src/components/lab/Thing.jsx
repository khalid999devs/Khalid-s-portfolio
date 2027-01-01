import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Article from '../blog/Article';
import { articleOf } from '../blog/body';
import Headline from '../blog/Headline';
import Video from '../blog/Video';
import { frameOf } from '../blog/pictures';
import { outside } from '../Contact/contact';
import ProjectLinks from '../project/ProjectLinks';
import Picture from '../Squares/Picture';
import { labPicture } from '../../utils/labPicture';
import { projectLinks } from '../../utils/projectLinks';
import { videoFrom } from '../../utils/youtube';
import '../blog/blog.css';

// The text has no pictures, so there is nothing to open.
const nothing = () => {};

/** A thing the owner put into the lab: what it is, where to find it, and how it works. */
const Thing = ({ thing }) => {
  const { blocks } = useMemo(() => articleOf(thing.body), [thing.body]);
  const links = useMemo(() => projectLinks({ links: thing.links }, outside), [thing.links]);
  const video = links.map(({ url }) => videoFrom(url)).find(Boolean);
  const { width, height } = thing.pictureSize || {};

  return (
    <article>
      <header className='story-frame'>
        <div className='fit-room pointer-all'>
          <Headline as='h1' most='10.5rem'>{thing.name}</Headline>
        </div>
        <div className='page-grid mt-8 gap-y-8 md:mt-14'>
          <p className='page-label pointer-all'>
            <Link to='/coding-lab' className='type-lead story-link'>Coding Lab</Link>
          </p>
          <div className='page-text grid grid-cols-1 gap-8'>
            {thing.line && <p className='type-lead max-w-2xl wrap-anywhere text-onPrimary-main'>{thing.line}</p>}
            {links.length > 0 && <ProjectLinks links={links} />}
          </div>
        </div>
      </header>

      {thing.picture && (
        <div className='page-grid story-frame mt-12 md:mt-16'>
          <div className='page-text'>
            <Picture
              {...labPicture(thing, '(min-width: 768px) 62vw, 92vw')}
              alt={thing.name}
              eager
              className='max-h-[85svh] w-full'
              style={frameOf({ width, height })}
            />
          </div>
        </div>
      )}

      {(video || blocks.length > 0) && (
        <div className='page-grid story-frame mt-12 md:mt-16'>
          <div className='page-text pointer-all'>
            {video && <div className='post-body'><Video id={video} /></div>}
            <Article blocks={blocks} onOpen={nothing} />
          </div>
        </div>
      )}
    </article>
  );
};

Thing.propTypes = { thing: PropTypes.object.isRequired };

export default Thing;
