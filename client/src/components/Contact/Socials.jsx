import PropTypes from 'prop-types';
import { socialLinks, upworkedSocialLinks } from '../../Constants';
import { isUpwork } from '../../config';

const links = isUpwork ? upworkedSocialLinks : socialLinks;

const Socials = ({ className = '' }) => (
  <ul className={`flex flex-wrap items-baseline gap-x-[clamp(1.25rem,6vw,1.75rem)] gap-y-3 ${className}`}>
    {links.map(({ title, path }) => (
      <li key={path}>
        <a href={path} target='_blank' rel='noopener noreferrer' className='story-link'>
          {title === 'Github' ? 'GitHub' : title}
        </a>
      </li>
    ))}
  </ul>
);

Socials.propTypes = { className: PropTypes.string };

export default Socials;
