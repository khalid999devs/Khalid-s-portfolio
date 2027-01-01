const isSafari = 'GestureEvent' in globalThis;
const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * Opens `dialog` over the page and gives back how to close it.
 *
 * A real modal makes the page behind it inert, and for that Safari lays all of
 * it out again, in the middle of the flight. There the dialog only lies on top
 * and keeps the focus by hand. The other browsers don't need that, and on
 * Android the Back button closes a real modal.
 */
export const openModal = (dialog, onEscape) => {
  if (!isSafari || !dialog.showPopover) {
    const onCancel = (event) => {
      event.preventDefault();
      onEscape();
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.close();
    };
  }

  let back = false;
  const stop = (last) => {
    const seen = [...dialog.querySelectorAll(STOPS)].filter((element) => element.getClientRects().length);
    return last ? seen.pop() : seen[0];
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      onEscape();
    }
    if (event.key !== 'Tab') return;
    back = event.shiftKey;
    const now = document.activeElement;
    if (dialog.contains(now) && now !== stop(!back)) return;
    event.preventDefault();
    stop(back)?.focus();
  };
  // A screen reader and the browser's own bar can still bring it outside.
  const onFocus = ({ target }) => {
    if (!dialog.contains(target)) stop(back)?.focus({ preventScroll: true });
  };
  dialog.popover = 'manual';
  dialog.ariaModal = 'true';
  dialog.showPopover();
  dialog.querySelector('a[href], button, [tabindex]')?.focus({ preventScroll: true });
  document.addEventListener('keydown', onKey);
  document.addEventListener('focusin', onFocus);
  return () => {
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('focusin', onFocus);
    dialog.hidePopover();
    setTimeout(() => dialog.dispatchEvent(new Event('close')));
  };
};
