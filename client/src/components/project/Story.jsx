import { Fragment, useMemo } from 'react';
import PropTypes from 'prop-types';
import { curved, HARD_PART, MEASURED, partsOf, textOf } from '../../utils/present';
import { outside } from '../Contact/contact';
import Loud from '../Text/Loud';
import Part from '../Text/Part';
import { numberOf } from './picks';

const PLAIN = {
  p: 'p', ul: 'ul', ol: 'ol', li: 'li', strong: 'strong', b: 'strong', em: 'em', i: 'em',
  blockquote: 'blockquote', code: 'code',
};
const LOOKS = {
  ul: 'grid gap-2 pl-5 list-[square]',
  ol: 'grid gap-2 pl-5 list-decimal',
};

// Only known tags are drawn, and nothing from the API is run.
const drawn = (node, key) => {
  if (typeof node === 'string') return curved(node);
  if (node.tag === 'br') return <br key={key} />;
  const children = node.tag === 'code' ? textOf(node) : node.children.map(drawn);
  const href = node.tag === 'a' && outside(node.href);
  if (href) {
    return <a key={key} href={href} target='_blank' rel='noopener noreferrer' className='text-white story-link'>{children}</a>;
  }
  const Tag = PLAIN[node.tag] || 'span';
  return <Tag key={key} className={LOOKS[Tag]}>{children}</Tag>;
};

// A longer opening is said a little more quietly.
const LONG = 130;

/**
 * The overview of a project, plain or rich text. Every heading in it becomes a
 * part of the page. `children` stand after the first part, `picture` ends the
 * hard part.
 */
const Story = ({ id, overview, picture, children }) => {
  const parts = useMemo(
    () =>
      partsOf(overview).map((part) => ({
        ...part,
        number: part.title === MEASURED ? numberOf(id, part.rest.map(textOf).join(' ')) : '',
      })),
    [id, overview]
  );

  return (
    <>
      {parts.map(({ title, opening, rest, number }, i) => (
        <Fragment key={title || i}>
          <Part title={title || 'What it is'}>
            {/* The text below says it again. */}
            {number && (
              <p aria-hidden='true' className='fit-room mb-8 md:-mt-3'><Loud most='13rem'>{number}</Loud></p>
            )}
            {opening && (
              <p className={`wrap-anywhere ${opening.length > LONG ? 'type-item text-pretty' : 'type-part'}`}>{curved(opening)}</p>
            )}
            {rest.length > 0 && (
              <div className={`grid max-w-2xl gap-5 type-lead wrap-anywhere text-onPrimary-main ${opening ? 'mt-8' : ''}`}>
                {rest.map(drawn)}
              </div>
            )}
            {title === HARD_PART && picture && <div className='mt-10 md:mt-14'>{picture}</div>}
          </Part>
          {i === 0 && children}
        </Fragment>
      ))}
    </>
  );
};

Story.propTypes = {
  id: PropTypes.number,
  overview: PropTypes.string.isRequired,
  picture: PropTypes.node,
  children: PropTypes.node,
};

export default Story;
