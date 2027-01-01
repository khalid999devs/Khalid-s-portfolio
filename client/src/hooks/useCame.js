import { useEffect, useState } from 'react';
import { createRetry } from '../utils/again';

/** Whether the plain <img> or <iframe> in `element` has come. An image that failed is asked for again. */
export const useCame = (element) => {
  const [came, setCame] = useState(false);
  useEffect(() => {
    const { current } = element;
    const retry = createRetry(() => {
      current.src = current.getAttribute('src');
    });
    const onLoad = () => {
      retry.stop();
      setCame(true);
    };
    if (current.complete && current.naturalWidth) onLoad();
    else if (current.complete && current.currentSrc) retry.failed();
    current.addEventListener('load', onLoad);
    current.addEventListener('error', retry.failed);
    return () => {
      retry.stop();
      current.removeEventListener('load', onLoad);
      current.removeEventListener('error', retry.failed);
    };
  }, [element]);
  return came;
};
