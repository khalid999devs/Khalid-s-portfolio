import { useRef } from 'react';
import { KIND } from './engine/shaders';
import { useScene } from './stageContext';
import { OPEN_SOURCE } from './facts';
import { brighter } from './bright';
import Title from './Title';

const fit = (rect, view) => [
  view.width * 0.82,
  view.height * 0.86,
  Math.max(view.width, view.height * 0.8) * 0.6,
  (view.width > 900 ? 0.25 : 0.17) * brighter(view),
];

const OpenSource = () => {
  const section = useRef(null);
  useScene(section, section, { order: 10, kind: KIND.sky, fit });

  return (
    <section ref={section} className='relative w-full story-frame story-air pointer-all'>
      <Title loud='I work on'>Open source</Title>
      <ul className='story-calm mt-12 grid gap-x-[clamp(1rem,2.2vw,2rem)] gap-y-12 md:mt-16 md:grid-cols-3 md:gap-y-0'>
        {OPEN_SOURCE.map((item) => (
          <li key={item.name} className='md:row-span-2 md:grid md:grid-rows-subgrid'>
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
            <p className='type-body mt-4 max-w-sm text-onPrimary-main'>{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default OpenSource;
