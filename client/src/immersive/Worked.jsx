import { Link } from 'react-router-dom';
import { WORK } from './facts';

const Worked = () => (
  <section className='relative story-frame pt-8 pb-32 pointer-all'>
    <h2 className='type-part'>Where I&rsquo;ve worked and studied</h2>
    <ul className='story-calm mt-8'>
      {WORK.map((item) => (
        <li
          key={item.name}
          className='story-row border-t border-white/20 py-5 last:border-b md:py-6'
        >
          <span className='type-item'>{item.name}</span>
          <span className='type-body text-onPrimary-main'>{item.role}</span>
          <span className='type-note text-secondary-light'>{item.time}</span>
        </li>
      ))}
    </ul>
    <Link
      to='/about-me'
      className='type-lead mt-8 inline-block story-link'
    >
      More about me
    </Link>
  </section>
);

export default Worked;
