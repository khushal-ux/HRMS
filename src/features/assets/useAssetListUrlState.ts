import { useCallback, useEffect, useState } from 'react';

/** Keep asset-list controls shareable and compatible with browser back/forward. */
export function useAssetListUrlState() {
  const [params, setParams] = useState(() => new URLSearchParams(window.location.search));

  useEffect(() => {
    const syncFromLocation = () => setParams(new URLSearchParams(window.location.search));
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, []);

  const updateParams = useCallback((updates: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(window.location.search);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    });
    const query = next.toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    if (replace) window.history.replaceState({}, '', url);
    else window.history.pushState({}, '', url);
    setParams(next);
  }, []);

  return { params, updateParams };
}
