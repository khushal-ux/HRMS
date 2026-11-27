import { useSyncExternalStore } from 'react';

/**
 * Minimal client-side router: sidebar links change the URL with the History API
 * instead of reloading the whole page (which previously threw away React state
 * and the React Query cache on every click).
 */
const NAV_EVENT = 'hrms:navigate';

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener);
  window.addEventListener(NAV_EVENT, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(NAV_EVENT, listener);
  };
}

const getSnapshot = () => window.location.pathname;

export function usePathname(): string {
  return useSyncExternalStore(subscribe, getSnapshot, () => '/');
}

export function navigate(path: string, options: { replace?: boolean } = {}): void {
  if (window.location.pathname === path) return;
  if (options.replace) window.history.replaceState({}, '', path);
  else window.history.pushState({}, '', path);
  window.dispatchEvent(new Event(NAV_EVENT));
}
