import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { isUpwork } from '../config';
import { useAppContext } from '../hooks/useAppContext';
import { resumeUrl } from '../assets';
import Address from '../components/Contact/Address';
import Still from './Still';
import { KIND } from './engine/shaders';
import { useNear, useScene, useStage } from './stageContext';

const fit = (rect, view) => {
  // On a phone or an upright tablet the words are close below it, so it is smaller there and stands higher.
  const upright = view.width < 1024 && view.height > view.width;
  return [
    rect.left + rect.width / 2,
    rect.top - view.top + rect.height * (upright ? 0.45 : 0.5),
    upright ? Math.min(rect.width * 0.78, rect.height * 1.12) : Math.min(rect.width * 1.05, rect.height * 1.36),
    1,
  ];
};

/** Fills the screen together with the footer below it, so the page ends on the whole robot. */
const Ending = () => {
  const stage = useStage();
  const { settings } = useAppContext();
  const section = useRef(null);
  const anchor = useRef(null);
  const resume = resumeUrl(settings);
  useScene(section, anchor, { order: 11, kind: KIND.robot, fit });
  useNear(section, () => stage?.robot().catch((error) => console.error(error)), '150%');

  return (
    <section
      ref={section}
      className='relative flex min-h-[calc(100svh-15.5rem)] w-full flex-col story-frame pt-20 lg:min-h-[calc(100svh-10.25rem)] lg:pt-[clamp(1rem,7svh-2rem,5rem)] side:pt-16'
    >
      <Still name='robot' className='mx-auto h-[38svh]' />
      <button
        ref={anchor}
        type='button'
        aria-label='Touch the robot'
        onClick={() => stage?.poke()}
        className='needs-dots mx-auto block min-h-56 w-full max-w-2xl grow lg:min-h-[min(14rem,20svh)] cursor-pointer pointer-all'
      />
      <h2 className='relative z-1 mt-5 pb-[0.12em] lg:mt-2 text-center text-rox-italic text-[clamp(3.6rem,min(17vw,18svh),14rem)] lg:text-[clamp(3.6rem,min(17vw,18svh,26svh-5rem),14rem)] leading-[0.9] tracking-[-0.03em] text-balance'>
        {isUpwork ? 'Tell me about your project' : 'Come say hi'}
      </h2>
      <div className='story-calm mx-auto mt-3 flex w-full max-w-3xl low:max-w-5xl flex-col items-center text-center pointer-all'>
        <p className='type-lead max-w-[34rem] text-onPrimary-main lg:max-w-[46rem] low:max-w-[62rem]'>
          I can build the app, the website and the AI inside. I design the interface too, so you can
          come to me with just an idea. {isUpwork ? 'Send me a message on Upwork.' : 'I’m also open to remote roles.'}{' '}
          My day overlaps with US Eastern and UK hours.
        </p>
        {!isUpwork && (
          <>
            <Address className='mt-6 low:mt-4 w-full justify-center' />
            <div className='mt-7 low:mt-5 story-pair justify-center'>
              <Link className='story-button' to='/contact?for=project'>Start a project</Link>
              <Link className='story-button' data-line to='/contact?for=role'>
                <i aria-hidden='true' className='size-[0.5em] bg-[#f5c542]' />
                Hire me
              </Link>
              {resume && (
                <a className='story-button' data-line href={resume} target='_blank' rel='noopener noreferrer'>My CV</a>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default Ending;
