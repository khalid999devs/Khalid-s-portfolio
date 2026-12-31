import PropTypes from 'prop-types';
import Dialog from './Dialog';
import Question from './Question';
import { slugify } from './slug';
import { isAhead, momentOf } from './when';

/** What is worth a look before others see it. None of it stops anybody. */
const hintsFor = (fields, facts, lost) =>
  [
    lost > 0 && (lost === 1 ? 'One picture did not arrive. The post goes out without it.' : `${lost} pictures did not arrive. The post goes out without them.`),
    facts.unfinished > 0 &&
      (facts.unfinished === 1 ? 'A video or a button without a link is left out.' : `${facts.unfinished} videos or buttons without a link are left out.`),
    !fields.summary && 'There is no summary. The first words of the text take its place.',
    !fields.cover && 'There is no cover. Lists and shared links show the text only.',
    fields.cover && !fields.coverAlt.trim() && 'The cover has no alt text.',
    facts.withoutAlt > 0 &&
      (facts.withoutAlt === 1 ? 'One picture has no alt text.' : `${facts.withoutAlt} pictures have no alt text.`),
    fields.tags.length === 0 && 'There are no tags.',
  ].filter(Boolean);

export const PublishQuestion = ({ fields, facts, lost, onYes, onClose }) => {
  const later = isAhead(fields.publishedAt);
  const missing = [!fields.title.trim() && 'a title', !facts.words && !facts.pictures && 'some text'].filter(Boolean);
  if (missing.length > 0) {
    return (
      <Dialog
        title='Not ready yet'
        onClose={onClose}
        actions={<button type='button' className='btn is-main' onClick={onClose}>Go on writing</button>}
      >
        <p>The post still needs {missing.join(' and ')}.</p>
      </Dialog>
    );
  }
  // Right after the first title the address is still the one of an empty draft.
  const slug = (fields.slug.startsWith('draft-') && slugify(fields.title)) || fields.slug;
  const hints = hintsFor(fields, facts, lost);
  return (
    <Question
      title={later ? 'Schedule this post?' : 'Publish this post?'}
      yes={later ? 'Schedule' : 'Publish'}
      onYes={onYes}
      onClose={onClose}
    >
      <p>
        {later ? `It goes live by itself on ${momentOf(fields.publishedAt)} at ` : 'Everybody can read it at once at '}
        <b>khalidahammed.com/blog/{slug}</b>
      </p>
      {hints.length > 0 && (
        <ul className='hints'>
          {hints.map((hint) => <li key={hint}>{hint}</li>)}
        </ul>
      )}
    </Question>
  );
};

PublishQuestion.propTypes = {
  fields: PropTypes.object.isRequired,
  facts: PropTypes.object.isRequired,
  lost: PropTypes.number.isRequired,
  onYes: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
