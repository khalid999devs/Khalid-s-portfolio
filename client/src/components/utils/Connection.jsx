import { useEffect, useState, useSyncExternalStore } from 'react';
import { useNavigation } from 'react-router-dom';
import { connection, onConnection, waitFor } from '../../utils/connection';

// A page that is there sooner needs no words.
const PATIENCE_MS = 250;
const SAYS = {
  offline: 'You’re offline. The rest loads when you’re back.',
  slow: 'Still loading. Your internet looks slow.',
  opening: 'Opening',
};

/** One line at the top, only while somebody has to wait: for a page they pressed, or for their internet. */
const Connection = () => {
  const internet = useSyncExternalStore(onConnection, connection, () => '');
  const leaves = useNavigation().state === 'loading';
  const [opens, setOpens] = useState(false);

  useEffect(() => {
    if (!leaves) return undefined;
    const timer = setTimeout(() => setOpens(true), PATIENCE_MS);
    const came = waitFor();
    return () => {
      clearTimeout(timer);
      came();
      setOpens(false);
    };
  }, [leaves]);

  const now = internet || (opens ? 'opening' : '');
  return (
    <p role='status' className='pointer-none fixed inset-x-0 top-20 z-50 flex justify-center px-5'>
      {now && (
        <span className='type-note row-in flex items-center gap-3 rounded-full border border-white/25 bg-body-main px-5 py-2.5 text-center'>
          {now !== 'offline' && (
            <span className='waiting is-small' aria-hidden='true'>
              {[0, 160, 320].map((wait) => (
                <i key={wait} style={{ '--wait': `${wait}ms` }} />
              ))}
            </span>
          )}
          {SAYS[now]}
        </span>
      )}
    </p>
  );
};

export default Connection;
