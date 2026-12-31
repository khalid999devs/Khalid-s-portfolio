import { useCallback, useEffect, useState } from 'react';
import { fetchProjects } from '../api/public';
import { useAppContext } from './useAppContext';

/**
 * The project list and how it is doing: 'ready', 'loading' or 'down'. The app
 * asks for it once at the start. A page that finds it missing asks again.
 */
export const useProjects = () => {
  const { appData } = useAppContext();
  const given = appData?.projects;
  const [own, setOwn] = useState(null);
  const [down, setDown] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const has = Boolean(given?.length || own);

  useEffect(() => {
    if (has) return undefined;
    let gone = false;
    fetchProjects()
      .then((answer) => {
        if (gone) return;
        if (!answer?.succeed) throw new Error('The project list did not arrive');
        setOwn(answer.result || []);
      })
      .catch(() => !gone && setDown(true));
    return () => {
      gone = true;
    };
  }, [has, attempt]);

  const retry = useCallback(() => {
    setDown(false);
    setAttempt((count) => count + 1);
  }, []);

  const projects = given?.length ? given : own || [];
  return { projects, state: has ? 'ready' : down ? 'down' : 'loading', retry };
};
