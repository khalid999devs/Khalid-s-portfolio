import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { asThings } from '../../../api/shape';
import { listThings } from '../../../axios/lab';
import '../../../axios/global.js';
import OnlyYou from '../../../components/Admin/OnlyYou';
import Thing from '../../../components/lab/Thing';
import Loader from '../../../components/utils/Loader';
import { usePageScroll } from '../../../hooks/usePageScroll';

const load = async (id) => {
  const [thing] = asThings((await listThings()).filter((one) => String(one.id) === id));
  if (!thing) throw new Error('This is not in the lab any more.');
  return thing;
};

/** A thing in the lab exactly like a visitor will see it. Only for the owner. */
const PreviewThing = () => {
  const { id } = useParams();
  const { pathname } = useLocation();
  const [thing, setThing] = useState(null);
  const [wrong, setWrong] = useState(null);
  usePageScroll(Boolean(thing));

  useEffect(() => {
    load(id).then(setThing, setWrong);
  }, [id]);

  return (
    <main className='page min-h-svh'>
      <title>Preview</title>
      <meta name='robots' content='noindex' />
      {!thing && !wrong && <Loader classes='min-h-[70svh]' />}
      {wrong && (
        <div className='pointer-all story-frame'>
          <p role='alert' className='type-lead'>{wrong.message}</p>
          {[401, 403].includes(wrong.status) && (
            <Link to='/admin-login' state={{ from: pathname }} className='type-body story-button mt-8'>Sign in</Link>
          )}
        </div>
      )}
      {thing && <Thing thing={thing} />}
      <OnlyYou />
    </main>
  );
};

export default PreviewThing;
