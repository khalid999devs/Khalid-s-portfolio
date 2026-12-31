import { useEffect, useMemo, useState } from 'react';
import { knownAbout } from '../api/known';
import { fetchAbout } from '../api/public';
import { newer } from '../api/shape';
import {
  achievements as fallbackAchievements,
  education as fallbackEducation,
  experience as fallbackExperience,
} from '../Constants';
import { aboutLists } from '../utils/aboutEntries';

const WRITTEN = {
  experience: fallbackExperience,
  achievements: fallbackAchievements,
  education: fallbackEducation,
};

/**
 * Employment, education and achievements: what the build read, then the API's
 * answer when it differs. An API that stays silent changes nothing.
 */
export const useAboutEntries = () => {
  const [{ about, answered }, setKnown] = useState({ about: knownAbout, answered: false });

  useEffect(() => {
    let cancelled = false;
    fetchAbout()
      .then((res) => {
        if (cancelled || !res?.succeed || !res.result) return;
        setKnown((was) => ({ about: newer(was.about, res.result), answered: true }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => aboutLists(about, answered, WRITTEN), [about, answered]);
};
