import { useMemo } from 'react';
import PropTypes from 'prop-types';
import CopyButton from '../Copy/CopyButton';
import { languageName, tokensOf } from './highlight';

const NONE = [];

/** Code with its language or file name, light colours and a button that takes it along. */
const Code = ({ text, language, file, marks = NONE }) => {
  const tokens = useMemo(() => tokensOf(text, language), [text, language]);
  const name = languageName(language);

  return (
    <figure className='post-code'>
      <figcaption>
        <span>{file || name || 'Text'}</span>
        <CopyButton text={text} label='Copy the code' className='is-left' />
      </figcaption>
      {/* Reachable with the keys, because a long line moves sideways. */}
      <pre tabIndex={0} role='group' aria-label={file || (name ? `Code in ${name}` : 'Text')}>
        <code>
          {marks.map(([from, to]) => (
            <i key={from} aria-hidden='true' style={{ '--from': from - 1, '--rows': to - from + 1 }} />
          ))}
          {tokens.map((token, i) =>
            token.kind ? <span key={i} className={`is-${token.kind}`}>{token.text}</span> : token.text
          )}
        </code>
      </pre>
    </figure>
  );
};

Code.propTypes = {
  text: PropTypes.string.isRequired,
  language: PropTypes.string,
  file: PropTypes.string,
  marks: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)),
};

export default Code;
