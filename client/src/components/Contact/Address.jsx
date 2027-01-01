import PropTypes from 'prop-types';
import CopyButton from '../Copy/CopyButton';
import { EMAIL, mail } from './contact';

const [NAME, HOST] = EMAIL.split('@');

/** The address and a way to take it along without a mail program. */
const Address = ({ className = '', small = false }) => (
  <div className={`flex items-center md:gap-x-4 ${small ? '' : '@container'} ${className}`}>
    <a href={mail('Hello Khalid')} className={`min-w-0 wrap-anywhere story-link ${small ? 'type-note' : 'type-lead max-md:text-[min(1.13rem,4.72vw)] md:text-[clamp(1.125rem,min(1.2rem+1.2vw,6cqi),2.375rem)] md:leading-tight md:tracking-[-0.02em]'}`}>
      {NAME}@<wbr />{HOST}
    </a>
    <CopyButton text={EMAIL} label='Copy the address' className={small ? '' : 'md:[--size:1.5rem]'} />
  </div>
);

Address.propTypes = { className: PropTypes.string, small: PropTypes.bool };

export default Address;
