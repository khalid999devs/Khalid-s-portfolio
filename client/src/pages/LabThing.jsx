import { Navigate, useParams } from 'react-router-dom';
import Door from '../components/lab/Door';
import { LAB } from '../Constants/lab';
import { useLab } from '../hooks/useLab';

/** The address of a thing in the lab, in the copy that has only the parts of the site. */
const LabThing = () => {
  const { id } = useParams();
  const { things } = useLab();
  const thing = [...things, ...LAB].find(({ slug }) => slug === id);
  if (!thing) return <Navigate to='/coding-lab' replace />;
  return <main className='min-h-[min(100svh,60rem)] page'><Door thing={thing} /></main>;
};

export default LabThing;
