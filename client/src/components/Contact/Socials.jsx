import PropTypes from 'prop-types';
import { socialLinks } from '../../Constants';

const Socials = ({ className = '' }) => socialLinks.length > 0 && (
  <ul className={`flex flex-wrap items-baseline gap-x-[clamp(0.8rem,10vw-1.2rem,1.75rem)] gap-y-3 side:gap-x-[clamp(0.9rem,2.6vw,1.75rem)] ${className}`}>
    {socialLinks.map(({ title, path }) => (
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
