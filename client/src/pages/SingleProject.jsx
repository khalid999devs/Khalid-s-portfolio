import { lazy, Suspense, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { Link, Navigate, useParams } from 'react-router-dom';
import { prefetchProject, prefetchProjectOnHover } from '../api/public';
import { outside } from '../components/Contact/contact';
import { inOrder, slideOf } from '../components/project/picks';
import Gallery from '../components/project/Gallery';
import ProjectBar from '../components/project/ProjectBar';
import ProjectLinks from '../components/project/ProjectLinks';
import Story from '../components/project/Story';
import Trouble from '../components/project/Trouble';
import Picture from '../components/Squares/Picture';
import Loud from '../components/Text/Loud';
import Part from '../components/Text/Part';
import Loader from '../components/utils/Loader';
import MetaCard from '../components/utils/MetaCard';
import { projectAt, projectPath, projectTitle } from '../Constants/routes';
import { usePageScroll } from '../hooks/usePageScroll';
import { useProject } from '../hooks/useProject';
import { useProjects } from '../hooks/useProjects';
import { projectDescription } from '../utils/describe';
import { HARD_PART, partsOf, place, placed, toolName } from '../utils/present';
import { pictureProps } from '../utils/pictures';
import { projectLinks } from '../utils/projectLinks';
import { projectCover } from '../utils/projectMedia';
import ProjectVideos from './Project/ProjectVideos';

const Check = lazy(() => import('../components/project/Check'));
const TIEPROOF = 19;

const Fact = ({ label, children }) => (
  <div className='min-w-0'>
    <dt className='type-note text-secondary-light'>{label}</dt>
    <dd className='type-body mt-1 wrap-anywhere'>{children}</dd>
  </div>
);
Fact.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

const Next = ({ project }) => (
  <Link
    to={projectPath(project)}
    className='group block pointer-all'
    onPointerEnter={prefetchProjectOnHover(project.id)}
    onClick={() => prefetchProject(project.id)}
  >
    <div className='page-grid items-end gap-y-8 border-t border-white/20 pt-8'>
      <div className='fit-room min-w-0 md:col-span-8'>
        <p className='type-lead text-onPrimary-main'>Next project</p>
        <Loud as='h2' most='11rem' className='mt-3 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-4'>
          {project.title}
        </Loud>
      </div>
      <Picture {...projectCover(project, '(min-width: 768px) 32vw, 100vw')} alt='' className='aspect-4/3 w-full md:col-span-4' />
    </div>
  </Link>
);
Next.propTypes = { project: PropTypes.object.isRequired };

const Project = ({ project, full, next }) => {
  const wide = pictureProps(project.bannerImg, '100vw');
  const cover = projectCover(project, '100vw');
  const links = projectLinks(project, outside);
  const [linksAt, endAt] = [useRef(null), useRef(null)];
  const videos = project.videos?.filter((video) => video?.url) || [];
  const all = inOrder(project.sliderContents?.filter((slide) => slide?.url) || []);
  const parts = useMemo(() => partsOf(project.overview), [project.overview]);
  const told = parts.some(({ title }) => title === HARD_PART) ? slideOf(project.id, all) : null;
  const slides = all.filter((slide) => slide !== told);
  const roles = project.role?.filter(Boolean) || [];
  const tools = [...new Set((project.techStack || []).map(toolName).filter(Boolean))];

  // Before the long read, so nobody has to look for the product itself.
  const visuals = (
    <>
      {videos.length > 0 && <ProjectVideos videos={videos} title={project.title} />}
      {slides.length > 0 && <Gallery slides={slides} title={project.title} />}
    </>
  );

  return (
    <div className='grid gap-16 *:min-w-0 md:gap-[clamp(5rem,13svh,8rem)]'>
      <header className='story-frame'>
        <h1 className='fit-room pointer-all'>
          <Loud most='15rem'>{project.title}</Loud>
        </h1>
        <div className='page-grid mt-8 gap-y-8 md:mt-14'>
          <p className='type-item page-label wrap-anywhere pointer-all'>{project.subtitle}</p>
          <div className='page-text grid grid-cols-1 gap-8'>
            <dl className='grid grid-cols-1 gap-x-8 gap-y-5 pointer-all sm:grid-cols-2'>
              {roles.length > 0 && <Fact label='My role'>{roles.join(', ')}</Fact>}
              {(project.locationYear || project.date) && (
                <Fact label={placed(project) ? 'Where and when' : 'When'}>{place(project.locationYear || project.date)}</Fact>
              )}
            </dl>
            {links.length > 0 && <ProjectLinks ref={linksAt} links={links} />}
          </div>
        </div>
        {cover.src && (
          <Picture
            {...cover}
            wide={wide}
            alt={projectTitle(project)}
            eager
            className={`mt-12 w-full md:mt-16 ${wide.src ? 'aspect-4/3 md:aspect-15/4' : 'aspect-4/3 max-h-[80svh]'}`}
          />
        )}
      </header>

      {!full && <Loader classes='min-h-[40svh]' />}

      {parts.length > 0 ? (
        <Story
          id={project.id}
          parts={parts}
          picture={
            told && (
              <Picture
                {...pictureProps(told.url, '(min-width: 768px) 62vw, 100vw', told.width)}
                alt={`${project.title}, a closer look`}
                className='w-full'
                style={{ aspectRatio: `${told.width || 4} / ${told.height || 3}` }}
              />
            )
          }
        >
          {visuals}
          {project.id === TIEPROOF && (
            <Suspense fallback={<div className='min-h-160' />}>
              <Check />
            </Suspense>
          )}
        </Story>
      ) : (
        visuals
      )}

      {tools.length > 0 && (
        <Part title='Built with'>
          <ul className='type-lead square-list'>
            {tools.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </Part>
      )}

      {links.length > 0 && <ProjectBar links={links} title={project.title} from={linksAt} until={endAt} />}

      <div ref={endAt} className='story-frame'>
        {next && <Next project={next} />}
        <Link to='/projects' className='type-lead mt-10 inline-block story-link pointer-all'>
          See all projects
        </Link>
      </div>
    </div>
  );
};
Project.propTypes = {
  project: PropTypes.object.isRequired,
  full: PropTypes.bool.isRequired,
  next: PropTypes.object,
};

const Missing = () => (
  <div className='story-frame pointer-all'>
    <MetaCard title="This project isn’t here" />
    <meta name='robots' content='noindex' />
    <h1 className='fit-room'>
      <span className='type-title block'>This project</span> <Loud>isn&rsquo;t here</Loud>
    </h1>
    <div className='page-grid mt-8 md:mt-14'>
      <div className='page-text'>
        <p className='type-lead max-w-lg text-onPrimary-main'>
          I may have renamed it or taken it down. The rest of my work is still in one place.
        </p>
        <Link to='/projects' className='type-body mt-8 story-button'>See all projects</Link>
      </div>
    </div>
  </div>
);

const SingleProject = () => {
  const { value } = useParams();
  const { projects, state: list } = useProjects();
  const { id, moved } = projectAt(value, projects);
  const { state: own, project: known, retry } = useProject(id);
  // Without a number only the list can say that there is no such project.
  const state = !id && list === 'loading' ? 'loading' : own;
  const at = projects.findIndex((item) => String(item.id) === id);
  // The list already knows the name and the pictures, so the page opens with them.
  const project = known || projects[at];
  usePageScroll(state !== 'loading');

  const next = useMemo(
    () => (at >= 0 && projects.length > 1 ? projects[(at + 1) % projects.length] : undefined),
    [projects, at]
  );

  if (moved) return <Navigate to={projectPath(moved)} replace />;

  return (
    <main className='min-h-svh page'>
      {project && state !== 'missing' && (
        <MetaCard
          title={projectTitle(project)}
          path={projectPath(project)}
          description={projectDescription(project)}
          image={projectCover(project).src}
        />
      )}
      {state === 'missing' && <Missing />}
      {state === 'down' && (
        <div className='story-frame'>
          <Trouble as='h1' onRetry={retry}>
            I can&rsquo;t load this project right now. Please try again in a minute.
          </Trouble>
        </div>
      )}
      {(state === 'ready' || state === 'loading') &&
        (project ? (
          <Project project={project} full={state === 'ready'} next={next} />
        ) : (
          <Loader classes='min-h-[70svh]' />
        ))}
    </main>
  );
};

export default SingleProject;
