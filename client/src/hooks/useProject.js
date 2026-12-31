import { useCallback, useEffect, useState } from 'react';
import { details } from 'virtual:projects';
import { takeProject } from '../api/public';
import { newer } from '../api/shape';

// The API answers 400 or 404 for a project it does not have.
const isMissing = ({ status }) => status >= 400 && status < 500 && status !== 429;

/**
 * One project in full and how it is doing: 'ready', 'loading', 'missing' or
 * 'down'. A project the build knew is ready at once. The API then corrects it,
 * and its silence is no reason to take the page away. No id means no project.
 */
export const useProject = (id) => {
  const known = details[id];
  const [answer, setAnswer] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!id) return undefined;
    let gone = false;
    takeProject(id)
      .then((res) => {
        if (gone) return;
        setAnswer(
          res?.succeed && res.result
            ? { id, project: newer(details[id], res.result) }
            : { id, state: 'missing' }
        );
      })
      .catch((error) => {
        if (!gone) setAnswer({ id, state: isMissing(error) ? 'missing' : 'down' });
      });
    return () => {
      gone = true;
    };
  }, [id, attempt]);

  const retry = useCallback(() => {
    setAnswer({});
    setAttempt((count) => count + 1);
  }, []);

  if (!id) return { state: 'missing', project: undefined, retry };
  // An answer for the page before this one does not count.
  const own = answer.id === id ? answer : {};
  if (own.state === 'missing') return { state: 'missing', project: undefined, retry };
  const project = own.project || known;
  return { state: project ? 'ready' : own.state || 'loading', project, retry };
};
