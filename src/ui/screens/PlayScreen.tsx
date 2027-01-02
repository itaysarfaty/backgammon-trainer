import { GameView } from '../GameView';
import { useServices } from '../services';

export function PlayScreen({ onReview }: { onReview: () => void }) {
  const { game } = useServices();
  return (
    <section aria-label="Play">
      <GameView
        session={game}
        whenOver={{
          back: { name: 'New game', onPress: () => void game.startGame() },
          main: { name: 'Review mistakes', onPress: onReview },
        }}
      />
    </section>
  );
}
