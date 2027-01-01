import { useSyncExternalStore } from 'react';
import { HOME_ZONE } from '../../Constants/zone';

const time = new Intl.DateTimeFormat('en-US', {
  timeZone: HOME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
});

const everySecond = (tell) => {
  const timer = setInterval(tell, 1000);
  return () => clearInterval(timer);
};
const now = () => time.format(new Date());
// A page rendered at build time has no clock.
const never = () => null;

/** What time it is for Khalid, whoever reads it. */
const Clock = () => {
  const value = useSyncExternalStore(everySecond, now, never);

  return (
    <span>
      I work remotely
      {value && (
        <>
          . It&rsquo;s <time className='whitespace-nowrap text-white'>{value}</time> here now
        </>
      )}
    </span>
  );
};

export default Clock;
