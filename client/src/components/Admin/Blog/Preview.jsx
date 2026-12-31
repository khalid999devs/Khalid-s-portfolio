import { useState } from 'react';
import PropTypes from 'prop-types';
import { reqFileWrapper } from '../../../axios/requests';
import { summarise, withSiteName } from '../../../Constants/routes';
import { dayOrToday } from './when';

const VIEWS = [
  ['search', 'In Google'],
  ['share', 'When shared'],
];

const cut = (text, limit) => (text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text);

/** What others see of the post before they open it. */
const Preview = ({ title, summary, slug, cover, publishedAt }) => {
  const [view, setView] = useState('search');
  const name = title.trim() || 'Untitled';
  const words = summary.trim();

  return (
    <div className='field'>
      <div className='tabs' role='tablist' aria-label='Preview'>
        {VIEWS.map(([key, label]) => (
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
                <span>khalidahammed.com › blog › {slug}</span>
              </p>
            </div>
            <p className='google-title'>{cut(withSiteName(name), 60)}</p>
            <p className='google-words'>
              <span>{dayOrToday(publishedAt)} — </span>
              {summarise(words)}
            </p>
          </div>
        ) : (
          <div className='share'>
            <img src={cover ? reqFileWrapper(cover) : '/og-banner.jpg'} alt='' />
            <div>
              <span>khalidahammed.com</span>
              <b>{cut(name, 90)}</b>
              <p>{summarise(words)}</p>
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
  cover: PropTypes.string,
  publishedAt: PropTypes.string,
};

export default Preview;
