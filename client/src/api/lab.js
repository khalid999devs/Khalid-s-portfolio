import { isUpwork } from '../config';
import { request } from './http';
import { asThings, inShape } from './shape';

// Not in api/public.js: only the lab needs this, and that file is in the first bundle.
export const fetchLab = () => request('/api/lab').then(inShape((rows) => asThings(rows, { upwork: isUpwork })));
