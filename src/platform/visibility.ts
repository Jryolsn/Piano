/** Calls `callback` each time the app is hidden: another app, a locked screen, another tab. Returns a stop function. */
export function onHidden(callback: () => void, doc: Document = document): () => void {
  const onChange = () => {
    if (doc.visibilityState === 'hidden') callback();
  };
  doc.addEventListener('visibilitychange', onChange);
  return () => doc.removeEventListener('visibilitychange', onChange);
}
