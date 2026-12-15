/**
 * One notification for "the database changed outside the UI". Views that keep
 * their own copy of the data (the day screen, the notebook) listen for it, so a
 * write from the assistant or from an MCP client shows up immediately.
 */
export const DATA_CHANGED_EVENT = 'box:data-changed';

export function notifyDataChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT));
}

// Repository writes have already committed. Coalesce only the expensive view
// reloads from tool bursts, with a deadline for clients that keep writing.
let timer: ReturnType<typeof setTimeout> | undefined;
let firstWrite = 0;
export function notifyToolWrite(): void {
  if (typeof window === 'undefined') return;
  const now = performance.now();
  if (timer === undefined) firstWrite = now;
  else clearTimeout(timer);
  const delay = Math.max(0, Math.min(120, firstWrite + 750 - now));
  timer = setTimeout(() => {
    timer = undefined;
    notifyDataChanged();
  }, delay);
}
