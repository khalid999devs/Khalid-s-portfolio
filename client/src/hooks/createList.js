import { useCallback, useEffect, useState } from 'react';
import { newer } from '../api/shape';

/**
 * A hook for a list the API has and the build may know. `known` is null when it
 * does not. The list is kept for the visit, so the way back opens at once. The
 * hook gives the list, how it is doing ('ready', 'loading' or 'down') and how the
 * API is doing: `answer` is 'pending', 'came' or 'failed'.
 */
export const createList = (load, known) => {
  let latest = known;

  const ask = async () => {
    const answer = await load().catch((error) => {
      // A server from before this list. What is known stays.
      if (error?.status === 404) return { succeed: true, result: latest || [] };
      throw error;
    });
    if (!answer?.succeed || !Array.isArray(answer.result)) throw new Error('The list did not arrive');
    latest = latest ? newer(latest, answer.result) : answer.result;
  };

  return () => {
    const [list, setList] = useState(latest);
    const [answer, setAnswer] = useState('pending');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
      let gone = false;
      ask().then(
        () => {
          if (gone) return;
          setList(latest);
          setAnswer('came');
        },
        () => !gone && setAnswer('failed')
      );
      return () => {
        gone = true;
      };
    }, [attempt]);

    const retry = useCallback(() => {
      setAnswer('pending');
      setAttempt((count) => count + 1);
    }, []);

    return { list, state: list ? 'ready' : answer === 'failed' ? 'down' : 'loading', answer, retry };
  };
};
