import { useSyncExternalStore } from 'react';

const time = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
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

/** Where Khalid is and what time it is there, whoever reads it. */
const Clock = () => {
  const value = useSyncExternalStore(everySecond, now, never);

  return (
    <span>
      I&rsquo;m in Bangladesh
      {value && (
        <>
          , where it&rsquo;s <time className='whitespace-nowrap text-white'>{value}</time> now
        </>
      )}
    </span>
  );
};

export default Clock;
