// Agents working one after the other. One wrong step makes the result wrong.

export const STEPS = 10;

/** The share of runs that end right. With a check, a wrong step is done once more. */
export const arrive = (right, check, steps = STEPS) => {
  const wrong = 1 - right;
  return (1 - (check ? wrong * wrong : wrong)) ** steps;
};
