import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { isUpwork } from '../../config';
import { resumeUrl } from '../../assets';
import { useAppContext } from '../../hooks/useAppContext';
import Address from '../Contact/Address';
import Clock from '../Contact/Clock';
import Socials from '../Contact/Socials';
import Logo from '../Logo/Logo';
import Loud from '../Text/Loud';

const Invitation = () => {
  const { settings } = useAppContext();
  const resume = resumeUrl(settings);

  return (
    <div className='story-frame pt-[clamp(6rem,16svh,11rem)] pb-20 md:pb-28'>
      <h2 className='fit-room'>
        <span className='type-title block'>Tell me what</span>{' '}
        <Loud>you&rsquo;re building</Loud>
      </h2>
      <div className='page-grid mt-10 gap-y-8 md:mt-14'>
        <div className='page-text'>
          {isUpwork ? (
            <p className='type-lead max-w-lg text-onPrimary-main'>
              Send me a message on Upwork. My day overlaps with US Eastern and UK hours.
            </p>
          ) : (
            <>
              <p className='type-lead max-w-lg text-onPrimary-main'>
                I&rsquo;m open to remote roles and to projects. My day overlaps with US Eastern and UK hours,
                so we can talk live too.
              </p>
              <Address className='mt-8' />
              <div className='mt-8 story-pair'>
                <Link to='/contact?for=project' className='story-button'>Start a project</Link>
                <Link to='/contact?for=role' className='story-button' data-line>
                  <i aria-hidden='true' className='size-[0.5em] bg-[#f5c542]' />
                  Hire me
                </Link>
                {resume && (
                  <a href={resume} target='_blank' rel='noopener noreferrer' className='story-button' data-line>My CV</a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const ALONE = /^\/(contact\/?)?$/;

/** On the home page the story ends with the same invitation, so only the last line stays, as on the contact page. */
const Footer = ({ pathname }) => {
  return (
    <footer className='foot relative flex w-full grow flex-col pointer-all'>
      {!ALONE.test(pathname) && <Invitation />}
      {/* A short page on a tall screen keeps its last line at the bottom. */}
      <div className='mt-auto story-frame'>
        <div className='page-grid items-center gap-y-6 border-t border-white/20 py-8 type-note text-onPrimary-main'>
          <div className='page-label flex items-center gap-4'>
            <Link to='/' aria-label='Home' className='-m-3 p-3'><Logo /></Link>
            <p className='md:max-lg:whitespace-nowrap'>© {new Date().getFullYear()} Khalid Ahammed</p>
          </div>
          <div className='flex flex-col gap-x-10 gap-y-6 page-text lg:flex-row lg:items-center lg:justify-between'>
            <Clock />
            <Socials />
          </div>
        </div>
      </div>
    </footer>
  );
};

Footer.propTypes = { pathname: PropTypes.string.isRequired };

export default Footer;
