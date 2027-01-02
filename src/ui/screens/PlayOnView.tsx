import { useEffect } from 'react';
import type { ReplayedMistake } from '../../application/play-on';
import { GameView } from '../GameView';
import { useStore } from '../hooks/use-store';
import { ScreenTitle } from '../ScreenTitle';
import { useServices } from '../services';

/** Playing on from a mistake. Its title says throughout that this isn't my real game. */
export function PlayOnView({ mistake: { session } }: { mistake: ReplayedMistake }) {
  const { playOn } = useServices();
  const isOver = useStore(session.state).phase === 'finished';
  useEffect(
    () => () => {
      playOn.leave();
    },
    [playOn],
  );
  const stop = () => {
    playOn.stop();
  };
  return (
    <>
      <ScreenTitle title="Replay" onStop={isOver ? undefined : stop}>
        <span className="remark">doesn’t count</span>
      </ScreenTitle>
      <GameView session={session} whenOver={{ main: { name: 'Back to the mistake', onPress: stop } }} />
    </>
  );
}
