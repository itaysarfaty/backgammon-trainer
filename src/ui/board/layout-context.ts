import { createContext, use, useCallback, useState } from 'react';
import { BoardLayout } from './geometry';

const INITIAL = BoardLayout.filling(0, 0);

/** The layout of the board that a drawing is part of. */
export const LayoutContext = createContext(INITIAL);

export function useBoardLayout(): BoardLayout {
  return use(LayoutContext);
}

/** Makes the board as tall as the element that gets the ref. */
export function useFillingLayout() {
  const [layout, setLayout] = useState(INITIAL);
  const ref = useCallback((space: HTMLElement | null) => {
    if (!space) return;
    const measure = () => {
      const next = BoardLayout.filling(space.clientWidth, space.clientHeight);
      setLayout((current) => (current.height === next.height ? current : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(space);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { layout, ref };
}
