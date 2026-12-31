import { useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import MetaCard from '../components/utils/MetaCard';
import { LAB, labPath, labTitle } from '../Constants/lab';

/**
 * The address to share a thing from the lab with. It stands on the home page, so
 * a visitor goes on at once and keeps what the link carries after the #. Without
 * JavaScript this says what it is.
 */
const LabThing = () => {
  const { id } = useParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const thing = LAB.find((one) => one.id === id);
  const to = thing && `/${hash || (thing.shown ? `#${id}` : '')}`;

  useEffect(() => {
    if (to) navigate(to, { replace: true });
  }, [to, navigate]);

  if (!thing) return <Navigate to='/coding-lab' replace />;
  return (
    <main className='min-h-svh page'>
      <MetaCard title={labTitle(thing)} path={labPath(thing)} description={thing.description} />
      <div className='story-frame'>
        <h1 className='type-title'>{thing.name}</h1>
        <p className='type-lead mt-8 text-onPrimary-main'>{thing.description}</p>
        <Link to={to} className='type-lead mt-8 inline-block story-link pointer-all'>Open it</Link>
      </div>
    </main>
  );
};

export default LabThing;
