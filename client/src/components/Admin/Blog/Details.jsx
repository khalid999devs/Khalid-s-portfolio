import { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';
import { MdClose, MdContentCopy, MdHistory } from 'react-icons/md';
import Address from './Address';
import Cover from './Cover';
import Preview from './Preview';
import Tags from './Tags';
import { reqFileWrapper } from '../../../axios/requests';
import { postDescription } from '../../../utils/describe';
import { fromField, isAhead, momentOf, toField, zoneName } from './when';

const SUMMARY = 320;
// Google cuts at about these lengths.
const SHOWN = 155;
const TITLE_SHOWN = 60;

const whenLine = ({ state, publishedAt }) => {
  if (state === 'published') return `On the site since ${momentOf(publishedAt)}.`;
  if (state === 'scheduled') return `Goes live by itself on ${momentOf(publishedAt)}.`;
  if (state === 'trash') return 'In the trash. Nobody can see it.';
  return 'A draft. Only you can see it.';
};

/** Everything about the post that is not its text. */
const Details = ({ session, now, facts, knownTags, cover, overlay, onClose, onAsk }) => {
  const { post, fields, state, live } = now;
  const closeRef = useRef(null);
  const summaryId = useId();
  const dateId = useId();
  const seoTitleId = useId();
  const seoWordsId = useId();
  // Seen by somebody already, so its address may be in use.
  const wasOut = state === 'published' || (Boolean(post.publishedAt) && !isAhead(post.publishedAt));

  // Over the text it takes the focus, beside the text it does not.
  useEffect(() => {
    if (overlay) closeRef.current?.focus();
  }, [overlay]);

  return (
    <aside
      className='details'
      aria-label='Details of the post'
      data-overlay={overlay || undefined}
      onKeyDown={(event) => {
        if (overlay && event.key === 'Escape') onClose();
      }}
    >
      {overlay && (
        <div className='details-head'>
          <h2>Details</h2>
          <button ref={closeRef} type='button' className='tool' aria-label='Close the details' onClick={onClose}>
            <MdClose aria-hidden />
          </button>
        </div>
      )}

      <section>
        <p className='field-name'>Cover</p>
        <Cover upload={cover} cover={fields.cover} alt={fields.coverAlt} onChange={session.change} />
      </section>

      <section>
        <p className='field-help'>{whenLine({ state, publishedAt: post.publishedAt })}</p>
        <div className='field'>
          <label htmlFor={dateId}>
            <span>Publish date</span>
            {fields.publishedAt && !live && (
              <button type='button' className='link' onClick={() => session.change({ publishedAt: null })}>Clear</button>
            )}
          </label>
          <input
            id={dateId}
            type='datetime-local'
            value={toField(fields.publishedAt)}
            required={live}
            onChange={(event) => {
              const next = fromField(event.target.value);
              if (next || !live) session.change({ publishedAt: next });
            }}
          />
          <p className='field-help'>
            {fields.publishedAt ? `Your time, ${zoneName()}.` : 'Empty is the moment you publish. A later date schedules it.'}
          </p>
        </div>
        <Address
          slug={fields.slug}
          saved={post.slug}
          title={fields.title}
          live={live}
          wasOut={wasOut}
          onChange={session.setAddress}
        />
      </section>

      <section>
        <div className='field'>
          <label htmlFor={summaryId}>
            <span>Summary</span>
            <small data-long={fields.summary.length > SHOWN || undefined}>{fields.summary.length} of {SUMMARY}</small>
          </label>
          <textarea
            id={summaryId}
            rows={4}
            value={fields.summary}
            maxLength={SUMMARY}
            placeholder={facts.first || 'What the post is about, in one or two sentences'}
            onChange={(event) => session.change({ summary: event.target.value.replace(/\n/g, ' ') })}
          />
          <p className='field-help'>
            {fields.summary.length > SHOWN
              ? `Search results show about the first ${SHOWN} characters.`
              : fields.summary
                ? 'Shown in the list, in search results and in shared links.'
                : 'Left empty, it becomes the first words of the text.'}
          </p>
        </div>
        <Tags tags={fields.tags} known={knownTags} onChange={(tags) => session.change({ tags })} />
      </section>

      <section>
        <p className='field-name'>Search and sharing</p>
        <div className='field'>
          <label htmlFor={seoTitleId}>
            <span>Title in Google</span>
            <small data-long={fields.seoTitle.length > TITLE_SHOWN || undefined}>{fields.seoTitle.length} of {TITLE_SHOWN}</small>
          </label>
          <input
            id={seoTitleId}
            type='text'
            value={fields.seoTitle}
            maxLength={200}
            placeholder={fields.title || 'The title of the post'}
            onChange={(event) => session.change({ seoTitle: event.target.value })}
          />
        </div>
        <div className='field'>
          <label htmlFor={seoWordsId}>
            <span>Words below it</span>
            <small data-long={fields.seoDescription.length > SHOWN || undefined}>{fields.seoDescription.length} of {SHOWN}</small>
          </label>
          <textarea
            id={seoWordsId}
            rows={3}
            value={fields.seoDescription}
            maxLength={SUMMARY}
            placeholder={fields.summary || facts.first || 'The summary'}
            onChange={(event) => session.change({ seoDescription: event.target.value.replace(/\n/g, ' ') })}
          />
          <p className='field-help'>Left empty, Google gets the title and the summary.</p>
        </div>
        <Preview
          title={fields.seoTitle || fields.title}
          summary={postDescription({ ...fields, body: facts.first })}
          slug={fields.slug}
          card={{
            kind: 'post', title: fields.title, line: fields.cover ? '' : fields.summary, cover: fields.cover ? reqFileWrapper(fields.cover) : '',
          }}
          publishedAt={fields.publishedAt}
        />
      </section>

      <section className='details-end'>
        <button type='button' className='btn' onClick={() => onAsk('versions')}>
          <MdHistory aria-hidden /> Older versions
        </button>
        <button type='button' className='btn' onClick={() => onAsk('copy')}>
          <MdContentCopy aria-hidden /> Duplicate
        </button>
        {live && <button type='button' className='btn' onClick={() => onAsk('draft')}>Back to draft</button>}
        {state !== 'trash' && (
          <button type='button' className='btn is-danger' onClick={() => onAsk('trash')}>Move to the trash</button>
        )}
      </section>
    </aside>
  );
};

Details.propTypes = {
  session: PropTypes.object.isRequired,
  now: PropTypes.object.isRequired,
  facts: PropTypes.object.isRequired,
  knownTags: PropTypes.arrayOf(PropTypes.string).isRequired,
  cover: PropTypes.object.isRequired,
  overlay: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onAsk: PropTypes.func.isRequired,
};

export default Details;
