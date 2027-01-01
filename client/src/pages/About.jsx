import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { myPic, resumeUrl } from '../assets';
import { outside } from '../components/Contact/contact';
import Picture from '../components/Squares/Picture';
import Loud from '../components/Text/Loud';
import Part from '../components/Text/Part';
import MetaCard from '../components/utils/MetaCard';
import { isUpwork } from '../config';
import { useAboutEntries } from '../hooks/useAboutEntries';
import { useAppContext } from '../hooks/useAppContext';
import { usePageScroll } from '../hooks/usePageScroll';
import { period, toolGroups } from '../utils/present';
import { HELP, INTRO } from './aboutText';

const Row = ({ name, detail, time, link }) => {
  const href = outside(link);
  // Its year stands below it already.
  const told = /^\d{4}$/.test(time) ? detail?.replace(new RegExp(`\\s+${time}$`), '') : detail;
  return (
    <li className='grid grid-cols-1 items-baseline gap-x-8 gap-y-1 border-t border-white/20 py-5 last:border-b lg:grid-cols-[minmax(0,1fr)_fit-content(40%)]'>
      <h3 className='type-item wrap-anywhere'>
        {href ? (
          <a href={href} target='_blank' rel='noopener noreferrer' className='story-link'>{name}</a>
        ) : (
          name
        )}
      </h3>
      <p className='type-note wrap-anywhere text-secondary-light max-lg:order-3 lg:text-right'>{period(time)}</p>
      {told && <p className='type-body wrap-anywhere text-onPrimary-main lg:col-span-2'>{told}</p>}
    </li>
  );
};
Row.propTypes = {
  name: PropTypes.string,
  detail: PropTypes.string,
  time: PropTypes.string,
  link: PropTypes.string,
};

const About = () => {
  const { experience, achievements, education } = useAboutEntries();
  const { settings } = useAppContext();
  const resume = resumeUrl(settings);
  usePageScroll();

  const tools = useMemo(() => toolGroups(settings?.technologies), [settings]);

  return (
    <main className='page'>
      <MetaCard title='About me' />
      <div className='grid gap-16 md:gap-[clamp(5rem,13svh,8rem)]'>
        <header className='page-grid items-end gap-y-12 story-frame'>
          <h1 className='fit-room pointer-all md:col-span-8'>
            <span className='type-title block'>Hi, I&rsquo;m</span> <Loud most='19rem'>Khalid</Loud>
          </h1>
          <Picture
            src={myPic}
            alt='Portrait of Khalid Ahammed'
            eager
            className='aspect-800/784 w-[min(80vw,20rem)] grayscale transition-[filter] duration-700 pointer-all hover:grayscale-0 *:[span]:hidden md:col-span-4 md:w-full md:max-w-sm md:justify-self-end'
          />
          <div className='page-text pointer-all md:mt-6'>
            <p className='type-part'>{INTRO[0]}</p>
            <div className='type-lead mt-8 grid max-w-2xl gap-5 text-onPrimary-main'>
              {INTRO.slice(1).map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            {/* The CV holds an e-mail address and a phone number. */}
            {!isUpwork && resume && (
              <a href={resume} target='_blank' rel='noopener noreferrer' className='type-body mt-10 story-button'>
                My CV
              </a>
            )}
          </div>
        </header>

        <Part title='What I can do for you'>
          <p className='type-item text-pretty'>{HELP}</p>
          {tools.length > 0 && (
            <dl className='mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2'>
              {tools.map(([group, names]) => (
                <div key={group} className='border-t border-white/20 pt-5'>
                  <dt className='type-note wrap-anywhere text-secondary-light'>{group}</dt>
                  <dd className='type-lead mt-2'>
                    <ul className='square-list'>
                      {names.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Part>

        {experience.length > 0 && (
          <Part title='Where I worked'>
            <ul>
              {experience.map((item) => (
                <Row key={`${item.company}${item.date}`} name={item.company} detail={item.designation} time={item.date} link={item.link} />
              ))}
            </ul>
          </Part>
        )}

        {achievements.length > 0 && (
          <Part title='What I won'>
            <ul>
              {achievements.map((item) => (
                <Row key={`${item.title}${item.from}`} name={item.title} detail={item.from} time={item.date} link={item.link} />
              ))}
            </ul>
          </Part>
        )}

        {education.length > 0 && (
          <Part title='Where I study'>
            <ul>
              {education.map((item) => (
                <Row key={`${item.degree}${item.institute}`} name={item.degree} detail={item.institute} time={item.date} />
              ))}
            </ul>
          </Part>
        )}
      </div>
    </main>
  );
};

export default About;
