import { useLayoutEffect } from 'react';
import { useServices } from '../services';
import { useStore } from './use-store';

/** Makes the page light or dark as I chose. The colors themselves are in the style sheets. */
export function useAppearance(): void {
  const { preferences } = useServices();
  const { appearance } = useStore(preferences.current);
  useLayoutEffect(() => {
    document.documentElement.dataset.appearance = appearance;
    // The first matching tag colors the browser's own bars.
    for (const tag of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      const scheme = tag.content === DARK_PAPER ? 'dark' : 'light';
      tag.media = appearance === 'system' ? `(prefers-color-scheme: ${scheme})` : appearance === scheme ? 'all' : 'not all';
    }
  }, [appearance]);
}

/** As in index.html. */
const DARK_PAPER = '#161513';
