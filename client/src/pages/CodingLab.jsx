import { Link } from 'react-router-dom';
import Picture from '../components/Squares/Picture';
import Loud from '../components/Text/Loud';
import MetaCard from '../components/utils/MetaCard';
import { CALM } from '../animations/level';
import { labDoor } from '../Constants/lab';
import { useFloating } from '../hooks/useFloating';
import { useLab } from '../hooks/useLab';
import { useLevel } from '../hooks/useLevel';
import { usePageScroll } from '../hooks/usePageScroll';
import { labPicture } from '../utils/labPicture';

const FLOATING = '(min-width: 1600px) 24rem, 24vw';
const BESIDE = '8rem';

const load = (thing) => {
  const { src, srcSet: srcset, sizes } = labPicture(thing, FLOATING);
  Object.assign(new Image(), srcset ? { sizes, srcset, src } : { src });
};

const CodingLab = () => {
  const { box, picture, at, rowProps, listProps } = useFloating();
  const { things } = useLab();
  const calm = useLevel() === CALM;
  const doors = calm ? things.filter(({ engine }) => !engine) : things;
  const loadAll = () => doors.forEach(load);
  const shown = doors.find(({ slug }) => slug === at) || doors[0];
  usePageScroll();

  return (
    <main className='page'>
      <MetaCard title='Coding Lab' />
      <div className='story-frame'>
        <h1 className='fit-room'><Loud>Coding Lab</Loud></h1>
        <div className='page-grid mt-10 md:mt-14'>
          <p className='page-text type-lead text-onPrimary-main'>
            <span className='block max-w-xl'>
              {shown ? 'These are small things I made. Take one apart.' : 'Nothing is in here right now. Look again in a few days.'}
            </span>
          </p>
        </div>
        {shown && (
          <div ref={box} className='floats mt-16 pointer-all [--third:0rem] md:mt-24' {...listProps}>
            <ul>
              {doors.map((thing) => (
                <li key={thing.slug}>
                  <Link to={labDoor(thing)} className={`floats-row md:py-9 ${thing.slug === at ? 'is-shown' : ''}`} {...rowProps(thing.slug, loadAll)}>
                    <h2 className='type-part floats-name wrap-anywhere'>{thing.name}</h2>
                    <p className='type-lead wrap-anywhere text-onPrimary-main'>{thing.line}</p>
                    <img {...labPicture(thing, BESIDE)} alt='' width={960} height={720} loading='lazy' decoding='async' className='floats-thumb' />
                  </Link>
                </li>
              ))}
            </ul>
            <div ref={picture} aria-hidden='true' className='floats-picture'>
              <Picture {...labPicture(shown, FLOATING)} alt='' className='aspect-4/3 w-full' />
            </div>
          </div>
        )}
      </div>
    </main>
  );
};

export default CodingLab;
