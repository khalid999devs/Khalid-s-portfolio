import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { compare, unknownIn } from '../../immersive/proof/check';

const number = new Intl.NumberFormat('en');
const SENTENCES = [
  { million: 8.42, decimals: 2, text: '8.42' },
  { million: 8.2, decimals: 1, text: '8.2' },
];
const SOURCES = [8240, 8420];

const answers = ({ gap }) => [
  'March was weak, so revenue fell.',
  `The gap is ${Math.abs(gap) + 60} thousand dollars.`,
  'The sentence has 8.42 and the source has 8.24. Two digits may be swapped.',
];

const explain = (result, source) => {
  if (result.reason === 'unit')
    return 'The source has no unit. The code won’t guess, so a person has to look.';
  if (result.reason === 'same') return 'Both say the same.';
  if (result.reason === 'rounded')
    return `${number.format(source)} thousand is ${(source / 1000).toFixed(2)} million. Rounded that is ${(source / 1000).toFixed(1)}.`;
  return `The sentence is ${Math.abs(result.gap)} thousand too ${result.gap > 0 ? 'high' : 'low'}.`;
};

const Swap = ({ children, label, onClick }) => (
  <button
    type='button'
    onClick={onClick}
    aria-label={label}
    className='relative cursor-pointer after:absolute after:-inset-x-1 after:-inset-y-3 rounded-md border border-dashed border-white/50 px-2 text-white transition-colors hover:border-solid hover:border-white'
  >
    {children}
  </button>
);
Swap.propTypes = { children: PropTypes.node, label: PropTypes.string, onClick: PropTypes.func };

/** TieProof's rule at the size of one sentence, and the visitor can break it. */
const Check = () => {
  const [sentence, setSentence] = useState(0);
  const [source, setSource] = useState(0);
  const [unit, setUnit] = useState(true);
  const [asked, setAsked] = useState(null);

  const said = SENTENCES[sentence];
  const real = SOURCES[source];
  const result = useMemo(
    () => compare({ million: said.million, decimals: said.decimals, source: real, unit }),
    [said, real, unit]
  );
  const change = (set) => () => {
    setAsked(null);
    set((value) => (typeof value === 'boolean' ? !value : 1 - value));
  };
  const known = ['2024', '2025', '7310', '7.31', said.text, String(real), (real / 1000).toFixed(2), String(Math.abs(result.gap ?? 0))];
  const list = result.word === 'Conflict' && result.gap === 180 ? answers(result) : [];
  const unknown = asked === null ? null : unknownIn(list[asked] ?? '', known);
  const warm = result.word !== 'Verified';

  return (
    <section className='page-grid gap-y-6 story-frame pointer-all'>
      <div className='page-label'>
        <h2 className='type-item'>Try to fool it</h2>
        <p className='type-lead mt-3 text-onPrimary-main'>Tap a dashed box.</p>
      </div>
      <div className='page-text grid gap-x-12 gap-y-12 lg:grid-cols-2'>
        <div className='min-w-0'>
          <p className='type-lead leading-[1.8]'>
            Revenue in 2025 was $
            <Swap onClick={change(setSentence)} label={`${said.text}, says the sentence. Change it`}>
              {said.text}
            </Swap>{' '}
            million.
          </p>
          <div className='-mx-1.5 mt-6.5 -mb-1.5 overflow-x-auto p-1.5'>
            <table className='w-full max-w-md border-collapse text-left'>
              <caption className='pb-3 text-left text-onPrimary-main'>
                Paper Boat Ltd,{' '}
                <Swap onClick={change(setUnit)} label={unit ? 'in thousand dollars. Remove the unit from the source' : 'no unit given. Put the unit back'}>
                  {unit ? 'in thousand dollars' : 'no unit given'}
                </Swap>
              </caption>
              <thead className='text-onPrimary-main'>
                <tr className='border-t border-white/20'>
                  <th scope='col' className='py-2.5 font-normal'><span className='sr-only'>Line</span></th>
                  <th scope='col' className='py-2.5 text-right font-normal'>2024</th>
                  <th scope='col' className='py-2.5 text-right font-normal'>2025</th>
                </tr>
              </thead>
              <tbody>
                <tr className='border-y border-white/20'>
                  <th scope='row' className='py-2.5 font-normal'>Revenue</th>
                  <td className='py-2.5 text-right'>7,310</td>
                  <td className='py-2.5 text-right'>
                    <Swap onClick={change(setSource)} label={`${number.format(real)}, says the source. Change it`}>
                      {number.format(real)}
                    </Swap>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className='min-w-0'>
          <div aria-live='polite'>
            <p className={`text-rox-italic -mt-1 text-[min(20vw,clamp(4rem,3rem+4vw,6.5rem))] lg:text-[min(48px+4.8vw,clamp(4rem,3rem+4vw,6.5rem))] leading-[0.9] tracking-[-0.03em] ${warm ? 'text-[#f5c542]' : ''}`}>
              {result.word}
            </p>
            <p className='type-lead mt-5 min-h-14 max-w-md'>{explain(result, real)}</p>
          </div>
          {list.length > 0 && (
            <div className='mt-8'>
              <p className='text-onPrimary-main'>Now an AI has to say why. Tap an answer.</p>
              <ul className='mt-3'>
                {list.map((answer, i) => (
                  <li key={answer} className='border-t border-white/20 last:border-b'>
                    <button
                      type='button'
                      aria-pressed={asked === i}
                      onClick={() => setAsked(i)}
                      className='w-full cursor-pointer py-3 text-left transition-colors hover:text-white aria-pressed:text-white'
                    >
                      <span className={asked === i && unknown ? 'line-through decoration-[#f5c542]' : ''}>{answer}</span>
                      {asked === i && (
                        <span className='block pt-1 text-[#f5c542]'>
                          {unknown
                            ? `Refused. ${unknown} is not in the source.`
                            : 'Allowed as a suggestion.'}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className='type-note mt-8 max-w-md text-secondary-light'>
            The company is invented and the answers are prepared. The check itself is
            real code running in your browser.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Check;
