import { useEffect, useRef, useState } from 'react';

const MINIMUM_SKELETON_MS = 350;

/** Keep fast local/mock requests from making the loading skeleton imperceptible. */
export function useAssetLoadingSkeleton(isFetching: boolean) {
  const [showSkeleton, setShowSkeleton] = useState(isFetching);
  const fetchingStartedAt = useRef<number | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }

    if (isFetching) {
      fetchingStartedAt.current ??= Date.now();
      setShowSkeleton(true);
    } else {
      const elapsed = fetchingStartedAt.current === null ? MINIMUM_SKELETON_MS : Date.now() - fetchingStartedAt.current;
      const remaining = Math.max(0, MINIMUM_SKELETON_MS - elapsed);
      if (remaining === 0) {
        fetchingStartedAt.current = null;
        setShowSkeleton(false);
      } else {
        timer.current = window.setTimeout(() => {
          fetchingStartedAt.current = null;
          timer.current = null;
          setShowSkeleton(false);
        }, remaining);
      }
    }

    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [isFetching]);

  return showSkeleton;
}
