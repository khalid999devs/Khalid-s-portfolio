import { isUpwork } from '../../config';
import { REACHES_ME, webLink } from '../../utils/present';

// Empty in the Upwork build, where the address must not be in the bundle.
export const EMAIL = isUpwork ? '' : 'khalidahammeduzzal@gmail.com';

export const mail = (subject) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

/** A link from the admin panel. */
export const outside = (value) => webLink(value, isUpwork ? REACHES_ME : undefined);
