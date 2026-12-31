/** Whether the visitor asked for less movement. */
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The `behavior` of a scroll nobody makes by hand. */
export const glide = () => (isStill() ? 'instant' : 'smooth');
