import PropTypes from 'prop-types';
import { MdAdd, MdArrowDownward, MdArrowUpward, MdDelete } from 'react-icons/md';
import PlaceIcon from '../../../project/PlaceIcon';
import { placeOf } from '../../../../utils/projectLinks';
import { MOST_LINKS, secureLink } from '../../../../utils/typed';

const field =
  'w-full min-w-0 bg-transparent border border-secondary-main/50 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-onPrimary-main transition-colors';
const button =
  'grid size-10 cursor-pointer place-items-center rounded-md text-secondary-light transition-colors hover:text-primary-main disabled:cursor-default disabled:opacity-30';

/** A list of links. The site takes the icon and the name from the address. */
const MoreLinks = ({ title = 'More links, such as a video, a store or a page', rows, onChange, wrong }) => {
  const change = (at, part) => onChange(rows.map((row, i) => (i === at ? { ...row, ...part } : row)));
  const move = (at, to) => {
    const next = [...rows];
    [next[at], next[to]] = [next[to], next[at]];
    onChange(next);
  };

  return (
    <fieldset className='grid gap-3'>
      <legend className='mb-2 text-sm font-medium text-secondary-light opacity-90'>
        {title}
      </legend>
      {rows.map((row, i) => {
        const link = secureLink(row.url);
        const place = link && placeOf(link);
        const refused = wrong.includes(i);
        return (
          <div key={i} className='grid gap-1.5'>
            <div className='flex flex-wrap items-center gap-2'>
              <PlaceIcon kind={place?.kind} className='size-5 text-secondary-light' />
              <input
                aria-label={`Address of link ${i + 1}`}
                placeholder='https://'
                value={row.url || ''}
                aria-invalid={refused}
                onChange={(e) => change(i, { url: e.target.value })}
                className={`${field} flex-3 basis-52`}
              />
              <input
                aria-label={`Own name for link ${i + 1}, optional`}
                placeholder={place ? place.name : 'Own name'}
                maxLength={40}
                value={row.label || ''}
                onChange={(e) => change(i, { label: e.target.value })}
                className={`${field} flex-2 basis-36`}
              />
              <span className='flex'>
                <button type='button' aria-label={`Move link ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)} className={button}>
                  <MdArrowUpward />
                </button>
                <button type='button' aria-label={`Move link ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, i + 1)} className={button}>
                  <MdArrowDownward />
                </button>
                <button type='button' aria-label={`Remove link ${i + 1}`} onClick={() => onChange(rows.filter((_, at) => at !== i))} className={`${button} hover:text-red-400`}>
                  <MdDelete />
                </button>
              </span>
            </div>
            {(refused || (row.url && !link)) && (
              <p className={`ml-7 text-xs ${refused ? 'text-red-400' : 'text-orange-300'}`}>
                {link ? 'This link is there twice.' : 'Not a link. It has to start with https://'}
              </p>
            )}
          </div>
        );
      })}
      {rows.length < MOST_LINKS && (
        <button
          type='button'
          onClick={() => onChange([...rows, { url: '', label: '' }])}
          className='flex w-max cursor-pointer items-center gap-1.5 rounded-md border border-secondary-main/50 px-3 py-2 text-sm transition-colors hover:border-onPrimary-main'
        >
          <MdAdd /> Add a link
        </button>
      )}
    </fieldset>
  );
};

MoreLinks.propTypes = {
  title: PropTypes.string,
  rows: PropTypes.arrayOf(PropTypes.shape({ url: PropTypes.string, label: PropTypes.string })).isRequired,
  onChange: PropTypes.func.isRequired,
  wrong: PropTypes.arrayOf(PropTypes.number).isRequired,
};

export default MoreLinks;
