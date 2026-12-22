import { useSyncExternalStore } from 'react';

export function useMedia(query: string) {
  return useSyncExternalStore((f) => { const m = matchMedia(query); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(query).matches);
}
/** The one breakpoint. */
export const useNarrow = () => useMedia('(max-width: 760px)');
