import { useSyncExternalStore } from 'react';
import { FULL, levelNow, onLevel } from '../animations/level';

/** How much this device gets to animate, see animations/level.js. */
export const useLevel = () => useSyncExternalStore(onLevel, levelNow, () => FULL);
