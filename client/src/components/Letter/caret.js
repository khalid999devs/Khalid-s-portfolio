/** Where somebody is writing, on the screen. The ghost under a field holds the same text. */
export const caretOf = (field) => {
  const words = field.parentElement?.querySelector('[data-ghost]')?.firstChild;
  if (words?.nodeType === Node.TEXT_NODE && field.value) {
    const range = document.createRange();
    const at = Math.min(field.selectionEnd ?? field.value.length, words.length);
    range.setStart(words, at);
    range.setEnd(words, at);
    const box = range.getBoundingClientRect();
    if (box.height) return { x: box.left, top: box.top, bottom: box.bottom };
  }
  const box = field.getBoundingClientRect();
  return { x: box.left + 20, top: box.top, bottom: Math.min(box.bottom, box.top + 60) };
};
