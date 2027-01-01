import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Door from '../components/lab/Door';
import Thing from '../components/lab/Thing';
import Trouble from '../components/project/Trouble';
import Loud from '../components/Text/Loud';
import Loader from '../components/utils/Loader';
import MetaCard from '../components/utils/MetaCard';
import { reqFileWrapper } from '../axios/requests';
import { LAB, labDescription, labPath, labTitle } from '../Constants/lab';
import { useLab } from '../hooks/useLab';
import { usePageScroll } from '../hooks/usePageScroll';

const Missing = () => (
  <div className='story-frame pointer-all'>
    <MetaCard title='This isn’t in the Coding Lab' />
    <meta name='robots' content='noindex' />
    <h1 className='fit-room'>
      <span className='type-title block'>This thing</span> <Loud>isn&rsquo;t here</Loud>
    </h1>
    <div className='page-grid mt-8 md:mt-14'>
      <div className='page-text'>
        <p className='type-lead max-w-lg text-onPrimary-main'>I may have renamed it or taken it out. The others are still in one place.</p>
        <Link to='/coding-lab' className='type-body mt-8 story-button'>See the Coding Lab</Link>
      </div>
    </div>
  </div>
);

const Own = ({ thing }) => (
  <>
    <MetaCard title={labTitle(thing)} path={labPath(thing)} description={labDescription(thing)} image={thing.picture ? reqFileWrapper(thing.picture) : undefined} />
    <Thing thing={thing} />
    <div className='page-grid story-frame mt-20 md:mt-28'>
      <p className='page-text'>
        <Link to='/coding-lab' className='type-lead inline-block story-link pointer-all'>See the whole Coding Lab</Link>
      </p>
    </div>
  </>
);
Own.propTypes = Thing.propTypes;

/** The page of a thing in the lab. One that is a part of the home page leads there. */
const LabPage = () => {
  const { id } = useParams();
  const { things, answer, retry } = useLab();
  const navigate = useNavigate();
  const slug = id.toLowerCase();
  const thing = [...things, ...LAB].find((one) => one.slug === slug);
  const moved = !thing && things.find(({ previousSlugs }) => previousSlugs?.includes(slug));
  const to = moved && labPath(moved);
  usePageScroll(Boolean(thing) || answer !== 'pending');

  useEffect(() => {
    if (to) navigate(to, { replace: true });
  }, [to, navigate]);

  return (
    <main className='min-h-[min(100svh,60rem)] page'>
      {thing && (thing.builtin ? <Door thing={thing} /> : <Own thing={thing} />)}
      {!thing && (answer === 'pending' || moved) && <Loader classes='min-h-[70svh]' />}
      {!thing && !moved && answer === 'came' && <Missing />}
      {!thing && !moved && answer === 'failed' && (
        <div className='story-frame'>
          <Trouble as='h1' onRetry={retry}>I can&rsquo;t load this right now. Please try again in a minute.</Trouble>
        </div>
      )}
    </main>
  );
};

export default LabPage;
