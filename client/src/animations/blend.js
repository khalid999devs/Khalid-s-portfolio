// Two frames later React has drawn the change.
const drawn = () => new Promise((done) => setTimeout(done, 32));

/** Changes the page while the old picture of it fades into the new one, where the browser can. */
export const blend = (change) => {
  if (!document.startViewTransition || document.hidden) {
    change();
    return;
  }
  const { ready, finished } = document.startViewTransition(() => {
    change();
    return drawn();
  });
  // Left out because the page was hidden or another one began. The change is made anyway.
  Promise.all([ready, finished]).catch(() => {});
};
