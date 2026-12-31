import PropTypes from 'prop-types';

/** A part of a page. Its title stands on the first line, its text on the second. */
const Part = ({ title, children }) => (
  <section className='page-grid gap-y-6 story-frame pointer-all'>
    <h2 className='type-item page-label text-balance'>{title}</h2>
    <div className='page-text'>{children}</div>
  </section>
);

Part.propTypes = { title: PropTypes.string.isRequired, children: PropTypes.node };

export default Part;
