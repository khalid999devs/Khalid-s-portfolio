import { useRef } from 'react';
import PropTypes from 'prop-types';
import { KIND } from './engine/shaders';
import { brighter } from './bright';
import { useScene } from './stageContext';

// The galaxy comes closer while the page passes.
const fit = (rect, view) => {
  const passed = (view.height - (rect.top - view.top)) / (view.height + rect.height);
  const wide = view.width > 900;
  return [
    // Its core stands above the words, which would dim it.
    view.width * 0.6,
    view.height * (wide ? 0.24 : 0.2),
    Math.max(view.width, view.height * 0.8) * (0.38 + 0.5 * Math.max(0, passed)),
    (wide ? 0.72 : 0.62) * brighter(view),
  ];
};

const Unseen = ({ onCode }) => {
  const section = useRef(null);
  useScene(section, section, { order: 1, kind: KIND.sky, fit });

  return (
    <section
      ref={section}
      className='relative flex min-h-[125svh] w-full items-center story-frame'
    >
      <div className='story-calm w-full pointer-all'>
        <h2>
          <span className='type-title block'>I love the part</span>{' '}
          <span className='type-huge -ml-[0.045em] block md:mix-blend-difference side:text-[26svh]'>nobody sees</span>
        </h2>
        <div className='story-aside mt-8 duo:ml-auto side:mt-5'>
          <p className='type-lead text-onPrimary-main'>
            It&rsquo;s the system design and the code under the screen. When it&rsquo;s
            right you never notice it, the app just feels fast.{' '}
            <span className='needs-dots'>You can open mine here and change the numbers.</span>
          </p>
          <button type='button' onClick={onCode} className='needs-dots story-button mt-6' data-line>
            <span aria-hidden='true' className='text-montreal-mono text-[#f5c542]'>{'{\u00a0}'}</span>
            Open the code
          </button>
        </div>
      </div>
    </section>
  );
};

Unseen.propTypes = { onCode: PropTypes.func.isRequired };

export default Unseen;
