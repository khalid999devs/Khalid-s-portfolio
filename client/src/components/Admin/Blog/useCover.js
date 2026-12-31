import { useState } from 'react';
import { uploadCover } from '../../../axios/posts';
import { pictureProblem, shrinkPicture } from './shrink';

/** The upload of a cover. It lives as long as the page, so closing the details does not hide it. */
export const useCover = (postId, onDone) => {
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
      const { cover } = await uploadCover(postId, await shrinkPicture(file), setProgress);
      onDone({ cover });
    } catch (error) {
      setWrong(error.message);
    } finally {
      setProgress(null);
    }
  };

  return { progress, busy, wrong, take, forget: () => setWrong('') };
};
