import { Link } from 'react-router-dom';
import { prefetchProject } from '../api/public';
import Picture from '../components/Squares/Picture';
import { useAppContext } from '../hooks/useAppContext';
import { useFloating } from '../hooks/useFloating';
import { projectCover } from '../utils/projectMedia';
import { MORE } from './facts';
import useProjectLink from './useProjectLink';

const FLOATING = '(min-width: 100rem) 384px, 24vw';

/**
 * The other projects as lines. The picture of the one that is pointed at floats
 * above them and follows the mouse. Without a mouse every line has its own.
 */
const More = () => {
  const link = useProjectLink();
  const { appData } = useAppContext();
  const { box, picture, at, on, rowProps, listProps } = useFloating();
  const coverOf = (id, sizes) => projectCover(appData.projects.find((item) => item.id === id), sizes);
  const shown = coverOf(at ?? MORE[0].id, FLOATING);

  const onPoint = (id) => {
    prefetchProject(id);
    if (at) return;
    // From now on any of them may be next.
    MORE.forEach((item) => {
      const { src, srcSet, sizes } = coverOf(item.id, FLOATING);
      if (src) Object.assign(new Image(), { sizes: sizes || '', srcset: srcSet || '', src });
    });
  };

  return (
    <div ref={box} className='floats story-calm' {...listProps}>
      <ul>
        {MORE.map(({ id, name, line, year }) => {
          const thumb = coverOf(id, '(min-width: 48rem) 128px, 96px');
          return (
            <li key={id}>
              <Link to={link(id)} className={`floats-row ${id === at ? 'is-shown' : ''}`} {...rowProps(id, () => onPoint(id))}>
                <span className='type-item floats-name'>{name}</span>
                <span className={`type-body transition-colors ${on && id === at ? 'text-white' : 'text-onPrimary-dark'}`}>{line}</span>
                <span className='type-note text-secondary-light whitespace-nowrap tabular-nums md:text-right'>{year}</span>
                {thumb.src && (
                  <img {...thumb} width={undefined} height={undefined} alt='' loading='lazy' decoding='async' className='floats-thumb' />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {shown.src && (
        <div ref={picture} aria-hidden='true' className='floats-picture'>
          <Picture {...shown} alt='' className='aspect-4/3 w-full' />
        </div>
      )}
    </div>
  );
};

export default More;
