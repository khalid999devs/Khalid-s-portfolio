import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useSearchParams } from 'react-router-dom';
import MetaCard from '../components/utils/MetaCard';
import Loader from '../components/utils/Loader';
import Trouble from '../components/project/Trouble';
import Picture from '../components/Squares/Picture';
import Loud from '../components/Text/Loud';
import { prefetchProject, prefetchProjectOnHover } from '../api/public';
import { projectPath } from '../Constants/routes';
import { usePageScroll } from '../hooks/usePageScroll';
import { useProjects } from '../hooks/useProjects';
import { projectCover } from '../utils/projectMedia';
import { askedKind, curved, KIND_NAMES, kindOf, yearOf } from '../utils/present';
import { clamp } from '../utils/numbers';

// How wide the picture beside the names is.
const SHOWN = '(min-width: 768px) 48vw, 100vw';

const filterLook =
  '-mx-1 -my-1.5 cursor-pointer px-1 py-2.5 underline-offset-[0.4em] transition-colors hover:text-white aria-pressed:text-white aria-pressed:underline';

const Filters = ({ projects, kind, onChange }) => {
  const kinds = useMemo(() => {
    const counts = Object.keys(KIND_NAMES).map((name) => [
      name,
      projects.filter(({ category }) => kindOf(category) === name).length,
    ]);
    return [['', projects.length], ...counts.filter(([, count]) => count)];
  }, [projects]);

  if (kinds.length < 3) return null;
  return (
    <div role='group' aria-label='Show' className='type-lead flex flex-wrap gap-x-7 gap-y-2 text-secondary-light'>
      {kinds.map(([name, count]) => (
        <button key={name} type='button' aria-pressed={kind === name} className={filterLook} onClick={() => onChange(name)}>
          {KIND_NAMES[name] || 'All'}{' '}
          <span className='type-code'>{count}</span>
        </button>
      ))}
    </div>
  );
};

Filters.propTypes = {
  projects: PropTypes.array.isRequired,
  kind: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

/**
 * The names scroll and one picture stays. It is the picture of whichever
 * project is being read, pointed at or focused.
 */
const Index = ({ projects }) => {
  const list = useRef(null);
  const [at, setAt] = useState(0);
  const focusedAt = useRef(-Infinity);
  const active = projects[Math.min(at, projects.length - 1)];

  useEffect(() => {
    const canPoint = matchMedia('(hover: hover)').matches;
    let request = 0;
    const read = () => {
      request = 0;
      const element = list.current;
      // The page scrolls to a name that gets the focus. That is no reading.
      if (!element || performance.now() - focusedAt.current < 800) return;
      const box = element.getBoundingClientRect();
      // On a phone the names pass below the picture, so reading starts there.
      const beside = innerWidth >= 768;
      const roof = beside ? innerHeight * 0.2 : Math.max(0, element.previousElementSibling.getBoundingClientRect().bottom);
      const floor = innerHeight * 0.92;
      // The line moves down while the list passes, so the first and last get a turn.
      const passed = clamp((floor - box.top) / (box.height + floor - roof));
      const line = roof + (floor - roof) * passed;
      const rows = [...element.children];
      // Who points at a name while the page moves means that one.
      const pointed = canPoint ? rows.findIndex((row) => row.matches(':hover')) : -1;
      const index = pointed < 0 ? rows.findIndex((row) => row.getBoundingClientRect().bottom > line) : pointed;
      setAt(index < 0 ? rows.length - 1 : index);
    };
    const onScroll = () => {
      if (!request) request = requestAnimationFrame(read);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(request);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, [projects]);

  // The neighbours are fetched early, so a picture is there when its turn comes.
  useEffect(() => {
    [at + 1, at + 2, at + 3, at - 1].forEach((i) => {
      if (!projects[i]) return;
      const { src, srcSet, sizes } = projectCover(projects[i], SHOWN);
      if (src) Object.assign(new Image(), { sizes: sizes || '', srcset: srcSet || '', src });
    });
  }, [at, projects]);

  return (
    <div className='page-grid mt-10 md:mt-20'>
      <div className='sticky top-0 z-10 -mx-2 bg-body-main px-2 pt-4 pb-3 md:top-[max(5rem,calc(50svh-19vw))] md:order-2 md:col-span-6 md:col-start-7 md:mx-0 md:self-start md:bg-transparent md:p-0 xl:top-[max(5rem,calc(50svh-15rem))]'>
        <Link
          to={projectPath(active)}
          tabIndex={-1}
          aria-hidden='true'
          className='mx-auto block pointer-all max-md:max-w-[calc(44svh*4/3)] md:max-w-[calc((100svh-7rem)*4/3)]'
          onPointerEnter={prefetchProjectOnHover(active.id)}
        >
          <Picture {...projectCover(active, SHOWN)} alt='' eager className='aspect-4/3 w-full' />
        </Link>
        {/* On a phone the names fade out before they pass below the picture. */}
        <div className='absolute inset-x-0 top-full h-16 bg-linear-to-b from-body-main to-transparent md:hidden' />
      </div>
      <ul ref={list} className='pointer-all md:order-1 md:col-span-6 md:pr-8'>
        {projects.map((project, i) => (
          <li
            key={project.id}
            className={`@container relative border-t border-white/20 row-in transition-colors duration-300 last:border-b ${
              project === active ? 'text-white' : 'text-secondary-light'
            }`}
            style={{ '--wait': `${Math.min(i, 8) * 45}ms` }}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'mouse') return;
              setAt(i);
              prefetchProject(project.id);
            }}
          >
            <Link
              to={projectPath(project)}
              className='group flex flex-wrap items-baseline gap-x-6 gap-y-1 py-5 md:py-6'
              onFocus={() => {
                focusedAt.current = performance.now();
                setAt(i);
              }}
            >
              <h2 className='type-part min-w-0 flex-[1_1_8rem] text-[min(11vw,clamp(2.125rem,1.6rem+2vw,3.625rem),10.4cqi)] wrap-anywhere transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-3'>
                {curved(project.title)}
              </h2>
              <span className='type-note ml-auto'>
                {project.siteLink && <span className='list-live'>Live</span>}
                {yearOf(project.date)}
              </span>
              {project.subtitle && (
                <span className='basis-full type-note wrap-anywhere text-onPrimary-main'>{project.subtitle}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

Index.propTypes = { projects: PropTypes.array.isRequired };

const Projects = () => {
  const { projects, state, retry } = useProjects();
  // In the address, so the back button returns to the same list.
  const [query, setQuery] = useSearchParams();
  const kind = askedKind(query.get('kind') || '');
  usePageScroll(state === 'ready');

  const shown = useMemo(
    () => (kind ? projects.filter(({ category }) => kindOf(category) === kind) : projects),
    [projects, kind]
  );
  const choose = useCallback(
    (next) => setQuery(next ? { kind: next } : {}, { replace: true, preventScrollReset: true }),
    [setQuery]
  );

  return (
    <main className='min-h-[min(100svh,60rem)] page'>
      <MetaCard title='Projects' />
      <div className='story-frame'>
        <h1 className='fit-room pointer-all'>
          <span className='type-title block'>Here&rsquo;s what</span> <Loud>I&rsquo;ve built</Loud>
        </h1>
        <div className='page-grid mt-10 md:mt-14'>
          <div className='page-text pointer-all'>
            <p className='type-lead max-w-lg text-onPrimary-main'>
              Some of these are live and you can use them today. Open any of them and I&rsquo;ll show you what it
              does and which part of it was mine.
            </p>
            <div className='mt-8'>
              <Filters projects={projects} kind={kind} onChange={choose} />
            </div>
          </div>
        </div>

        {shown.length > 0 && <Index key={kind} projects={shown} />}
        {state === 'loading' && <Loader classes='min-h-[60svh]' />}
        {state !== 'loading' && !shown.length && (
          <div className='mt-20'>
            <Trouble onRetry={retry}>
              {state === 'down'
                ? 'I can’t reach my project list right now. Please try again in a minute.'
                : 'There is nothing in this list yet.'}
            </Trouble>
          </div>
        )}
      </div>
    </main>
  );
};

export default Projects;
