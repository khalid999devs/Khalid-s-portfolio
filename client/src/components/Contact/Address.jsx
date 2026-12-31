import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { EMAIL, mail } from './contact';

/** The address and a way to take it along without a mail program. */
const Address = ({ className = '', small = false }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className={`flex flex-wrap items-baseline gap-x-6 gap-y-2 ${className}`}>
      <a href={mail('Hello Khalid')} className={`break-all story-link ${small ? 'type-note' : 'type-lead md:text-[clamp(1.5rem,1.2rem+1.2vw,2.375rem)] md:leading-tight md:tracking-[-0.02em]'}`}>
        {EMAIL}
      </a>
      <button
        type='button'
        className='type-note story-link text-onPrimary-main'
        onClick={() => navigator.clipboard?.writeText(EMAIL).then(() => setCopied(true), () => {})}
      >
        <span className='grid *:[grid-area:1/1]'>
          <span aria-hidden='true' className='invisible'>Copy the address</span>
          <span aria-live='polite'>{copied ? 'Copied' : 'Copy the address'}</span>
        </span>
      </button>
    </div>
  );
};

Address.propTypes = { className: PropTypes.string, small: PropTypes.bool };

export default Address;
