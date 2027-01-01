import { useState } from 'react';
import { pictureProblem, shrinkPicture } from './shrink';

/**
 * The upload of one picture. It lives as long as the page, so closing the details
 * does not hide it. `send` gets the file and a function for the progress, and
 * `onDone` what it answers.
 */
export const useCover = (send, onDone) => {
  const [progress, setProgress] = useState(null);
  const [wrong, setWrong] = useState('');
  const busy = progress !== null;

  const take = async (file) => {
    if (!file || busy) return;
    const problem = pictureProblem(file, { still: true });
    setWrong(problem);
    if (problem) return;
    setProgress(0);
    try {
      onDone(await send(await shrinkPicture(file), setProgress));
    } catch (error) {
      setWrong(error.message);
    } finally {
      setProgress(null);
    }
  };

  return { progress, busy, wrong, take, forget: () => setWrong('') };
};
