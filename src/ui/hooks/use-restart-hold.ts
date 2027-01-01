import { useEffect } from 'react';
import { useServices } from '../services';

/** While active, a new version doesn't restart the app by itself. */
export function useRestartHold(isActive: boolean): void {
  const { lifecycle } = useServices();
  useEffect(() => (isActive ? lifecycle.holdRestart() : undefined), [lifecycle, isActive]);
}
