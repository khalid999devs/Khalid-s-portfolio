import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { languageName, tokensOf } from './highlight';

const NONE = [];

/** Code with its language or file name, light colours and a button that takes it along. */
const Code = ({ text, language, file, marks = NONE }) => {
  const [said, setSaid] = useState('');
  const tokens = useMemo(() => tokensOf(text, language), [text, language]);
  const name = languageName(language);

  useEffect(() => {
    if (!said) return undefined;
    const timer = setTimeout(() => setSaid(''), 2500);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = () =>
    Promise.resolve(navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
      () => setSaid('Copied'),
      () => setSaid("It didn't work")
    );

  return (
    <figure className='post-code'>
      <figcaption>
        <span>{file || name || 'Text'}</span>
        <button type='button' onClick={copy}>
          <span aria-live='polite'>{said || 'Copy'}</span>
        </button>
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
