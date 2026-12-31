import { Link } from 'react-router-dom';
import Picture from '../components/Squares/Picture';
import Loud from '../components/Text/Loud';
import MetaCard from '../components/utils/MetaCard';
import { useFloating } from '../hooks/useFloating';
import { usePageScroll } from '../hooks/usePageScroll';

const DOORS = [
  { id: 'jump', name: 'Jump', line: 'Make the camera worse and see which way still gets the height right.' },
  { id: 'agents', name: 'Ten agents', line: 'Choose how often each one is right and see how many runs survive all ten.' },
  { id: 'computer', name: '22 bit adder', line: 'Flip the boxes and watch it add your two numbers, block by block.' },
  { id: 'memory', name: 'Drawing board', line: 'My computer has 704 bits of memory and a face fits in there. Draw yours.' },
];
const pictureOf = (id) => `/lab/${id}.webp`;
const loadAll = () => DOORS.forEach(({ id }) => Object.assign(new Image(), { src: pictureOf(id) }));

const CodingLab = () => {
  const { box, picture, at, rowProps, listProps } = useFloating();
  usePageScroll();

  return (
    <main className='page'>
      <MetaCard title='Coding Lab' />
      <div className='story-frame'>
        <h1 className='fit-room'><Loud>Coding Lab</Loud></h1>
        <div className='page-grid mt-10 md:mt-14'>
          <p className='page-text type-lead text-onPrimary-main'>
            <span className='block max-w-xl'>These are the small things I made for this site. Take one apart.</span>
          </p>
        </div>
        <div ref={box} className='floats mt-16 pointer-all [--third:0rem] md:mt-24' {...listProps}>
          <ul>
            {DOORS.map(({ id, name, line }) => (
              <li key={id}>
                <Link to={`/#${id}`} className={`floats-row md:py-9 ${id === at ? 'is-shown' : ''}`} {...rowProps(id, loadAll)}>
                  <h2 className='type-part floats-name'>{name}</h2>
                  <p className='type-lead text-onPrimary-main'>{line}</p>
                  <img src={pictureOf(id)} alt='' width={960} height={720} loading='lazy' decoding='async' className='floats-thumb' />
                </Link>
              </li>
            ))}
          </ul>
          <div ref={picture} aria-hidden='true' className='floats-picture'>
            <Picture src={pictureOf(at ?? DOORS[0].id)} alt='' className='aspect-4/3 w-full' />
          </div>
        </div>
      </div>
    </main>
  );
};

export default CodingLab;
