import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { KIND } from './engine/shaders';
import { useScene } from './stageContext';
import { OPEN_SOURCE, WORK } from './facts';
import Title from './Title';

const fit = (rect, view) => [
  view.width * 0.82,
  view.height * 0.62,
  Math.max(view.width, view.height * 0.8) * 0.6,
  view.width > 900 ? 0.25 : 0.17,
];

const Others = () => {
  const section = useRef(null);
  useScene(section, section, { order: 10, kind: KIND.sky, fit });

  return (
    <section ref={section} className='relative w-full story-frame story-air pointer-all'>
      <Title loud='I work on'>Open source</Title>
      <ul className='story-calm mt-12 grid gap-x-[clamp(1rem,2.2vw,2rem)] gap-y-12 md:mt-16 md:grid-cols-3'>
        {OPEN_SOURCE.map((item) => (
          <li key={item.name}>
            <h3 className='type-item'>
              <a
                href={item.href}
                target='_blank'
                rel='noopener noreferrer'
                className='story-link'
              >
                {item.name}
              </a>
            </h3>
            <p className='type-body mt-4 max-w-sm text-onPrimary-dark'>{item.text}</p>
          </li>
        ))}
      </ul>

      <h2 className='relative z-1 mt-32 type-part'>Where I&apos;ve worked and studied</h2>
      <ul className='story-calm mt-8'>
        {WORK.map((item) => (
          <li
            key={item.name}
            className='story-row border-t border-white/20 py-5 last:border-b md:py-6'
          >
            <span className='type-item'>{item.name}</span>
            <span className='type-body text-onPrimary-dark'>{item.role}</span>
            <span className='type-note text-secondary-light tabular-nums'>{item.time}</span>
          </li>
        ))}
      </ul>
      <Link
        to='/about-me'
        className='type-lead mt-8 inline-block story-link'
      >
        More about me
      </Link>
    </section>
  );
};

export default Others;
