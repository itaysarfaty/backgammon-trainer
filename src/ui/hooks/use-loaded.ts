import { useEffect, useState } from 'react';

export type Loaded<T> =
  | { readonly status: 'loading' | 'failed' }
  | { readonly status: 'loaded'; readonly value: T };

/** Loads a value once, when the component appears. */
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: 'loading' });
  const [loadOnce] = useState(() => load);
  useEffect(() => {
    let isCurrent = true;
    loadOnce().then(
      (value) => {
        if (isCurrent) setLoaded({ status: 'loaded', value });
      },
      () => {
        if (isCurrent) setLoaded({ status: 'failed' });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [loadOnce]);
  return loaded;
}
