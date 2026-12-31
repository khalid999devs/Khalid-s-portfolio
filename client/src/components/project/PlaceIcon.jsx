import PropTypes from 'prop-types';
import {
  FaAppStoreIos, FaArrowUpRightFromSquare, FaChrome, FaCode, FaFacebook, FaFigma, FaGithub, FaGlobe, FaGooglePlay,
  FaInstagram, FaLinkedin, FaNpm, FaPenRuler, FaXTwitter, FaYoutube,
} from 'react-icons/fa6';

const ICONS = {
  site: FaArrowUpRightFromSquare, code: FaCode, design: FaPenRuler, web: FaGlobe,
  appstore: FaAppStoreIos, play: FaGooglePlay, chrome: FaChrome, npm: FaNpm, github: FaGithub, youtube: FaYoutube,
  figma: FaFigma, facebook: FaFacebook, linkedin: FaLinkedin, instagram: FaInstagram, x: FaXTwitter,
};

/** The sign of a place, by the `kind` that utils/projectLinks.js gives. */
const PlaceIcon = ({ kind, className = '' }) => {
  const Icon = ICONS[kind] || FaGlobe;
  return <Icon aria-hidden='true' className={`size-[1.15em] shrink-0 ${className}`} />;
};

PlaceIcon.propTypes = { kind: PropTypes.string, className: PropTypes.string };

export default PlaceIcon;
