import PropTypes from 'prop-types';
import PlaceIcon from './PlaceIcon';

/** Where a project can be seen, under its title. The first one is the loudest. */
const ProjectLinks = ({ links, ref }) => (
  <ul ref={ref} className='type-body flex flex-wrap gap-3 pointer-all'>
    {links.map(({ url, kind, name, short }, i) => (
      <li key={url} className='max-w-full'>
        <a
          href={url}
          target='_blank'
          rel='noopener noreferrer'
          data-line={i > 0 ? '' : undefined}
          className='max-w-full story-button'
        >
          <PlaceIcon kind={kind} />
          {/* Many full names would push the project down a whole phone screen. */}
          {i > 0 && links.length > 3 ? (
            <>
              <span className='min-w-0 line-clamp-2 sm:hidden'>{short}</span>
              <span className='min-w-0 line-clamp-2 max-sm:hidden'>{name}</span>
            </>
          ) : (
            <span className='min-w-0 line-clamp-2'>{name}</span>
          )}
        </a>
      </li>
    ))}
  </ul>
);

ProjectLinks.propTypes = {
  links: PropTypes.arrayOf(PropTypes.shape({ url: PropTypes.string, kind: PropTypes.string, name: PropTypes.string, short: PropTypes.string })).isRequired,
  ref: PropTypes.object,
};

export default ProjectLinks;
