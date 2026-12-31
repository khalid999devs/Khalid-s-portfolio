import { useRef } from 'react';
import PropTypes from 'prop-types';
import { DOORS } from './answers';
import { PICTURES } from './pictures';
import { Edge } from './Pixels';

/** Plays the picture once, from square to square. */
const play = (svg) => {
  if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (svg.getAnimations({ subtree: true }).length) return;
  const { groups, ms } = PICTURES[svg.dataset.of];
  groups.forEach(({ steps }, i) => {
    if (!steps) return;
    const frames = steps.map((step) => ({
      transform: step ? `translate(${step[0]}px, ${step[1]}px)` : 'none',
      opacity: step ? 1 : 0,
      easing: 'step-end',
    }));
    svg.children[i].animate(frames, ms);
  });
};

/** Why somebody writes, as three tiles with a picture each. */
const Doors = ({ value, onPick }) => {
  const root = useRef(null);
  const wake = (id) => play(root.current.querySelector(`[data-of=${id}]`));

  return (
    <fieldset ref={root} className='ask'>
      <legend className='ask-label'>What is it about?</legend>
      <div className='picks'>
        {DOORS.map(([id, , words]) => (
          <label key={id} className='pick tile' data-ink={value === id || undefined} data-no-ink={value === id ? undefined : true} onPointerEnter={() => wake(id)}>
            <Edge />
            <input
              type='radio'
              name='kind'
              value={id}
              checked={value === id}
              className='sr-only'
              onFocus={() => wake(id)}
              onChange={() => {
                onPick(id);
                wake(id);
              }}
            />
            <svg data-of={id} viewBox={`0 0 ${PICTURES[id].width} ${PICTURES[id].height}`} style={{ '--cols': PICTURES[id].width }} aria-hidden='true'>
              {PICTURES[id].groups.map((group) => (
                <g key={group.id}>
                  {group.cells.map(({ x, y, tone }) => <rect key={`${x} ${y}`} x={x} y={y} width='0.84' height='0.84' data-tone={tone} />)}
                </g>
              ))}
            </svg>
            <span className='tile-words'>
              <i aria-hidden='true' className='tick' />
              <span>{words}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

Doors.propTypes = { value: PropTypes.string.isRequired, onPick: PropTypes.func.isRequired };

export default Doors;
