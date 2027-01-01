import { useState } from 'react';
import PropTypes from 'prop-types';
import { headTitle } from '../../../Constants/routes';
import ShareCard from '../ShareCard';
import { dayOrToday } from './when';

const VIEWS = [
  ['search', 'In Google'],
  ['share', 'When shared'],
];

const cut = (text, limit) => (text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text);

/**
 * What others see of a page before they open it. `card`: what stands in its
 * picture, or the address of one. Without `found` no search result leads to it.
 */
const Preview = ({ title, summary, folder = 'blog', slug, card, publishedAt, found = true }) => {
  const [asked, setView] = useState('search');
  const view = found ? asked : 'share';
  const name = title.trim() || 'Untitled';

  return (
    <div className='field'>
      <div className='tabs' role='tablist' aria-label='Preview'>
        {VIEWS.filter(([key]) => found || key !== 'search').map(([key, label]) => (
          <button
            key={key}
            type='button'
            role='tab'
            id={`preview-${key}`}
            aria-selected={view === key}
            aria-controls='preview-view'
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div id='preview-view' role='tabpanel' aria-labelledby={`preview-${view}`}>
        {view === 'search' ? (
          <div className='google'>
            <div className='google-site'>
              <img src='/favicon-32x32.png' alt='' width='18' height='18' />
              <p>
                <b>Khalid Ahammed</b>
                <span>khalidahammed.com › {folder} › {slug}</span>
              </p>
            </div>
            <p className='google-title'>{cut(headTitle(name), 60)}</p>
            <p className='google-words'>
              {publishedAt !== undefined && <span>{dayOrToday(publishedAt)} — </span>}
              {summary}
            </p>
          </div>
        ) : (
          <div className='share'>
            {typeof card === 'string' ? <img src={card} alt='' /> : <ShareCard {...card} />}
            <div>
              <span>khalidahammed.com</span>
              <b>{cut(name, 90)}</b>
              <p>{summary}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

Preview.propTypes = {
  title: PropTypes.string.isRequired,
  summary: PropTypes.string.isRequired,
  slug: PropTypes.string.isRequired,
  folder: PropTypes.string,
  card: PropTypes.oneOfType([PropTypes.string, PropTypes.object]).isRequired,
  publishedAt: PropTypes.string,
  found: PropTypes.bool,
};

export default Preview;
