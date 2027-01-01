import type { CSSProperties } from 'react';
import { type CheckerMove, countHits } from '../../application/game-session';
import { ENGINE_SIDE, MY_SIDE } from '../../application/players';
import { config } from '../../config';
import { BAR, type Board, OFF, opposite } from '../../domain/board';
import { barSpot, CHECKER_RADIUS, checkerY, HEIGHT, spotOf, WIDTH } from './geometry';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** The computer's checker on its way, and any checker of mine that it sends to the bar. */
export function SlidingCheckers({ move: { steps, before, after } }: { move: CheckerMove }) {
  const from = steps[0]?.from ?? OFF;
  const to = steps.at(-1)?.to ?? OFF;
  const hitPoints = steps.map((step) => opposite(step.to)).filter((point) => before.count(MY_SIDE, point) === 1);
  const waiting = before.count(MY_SIDE, BAR);
  return (
    <g aria-hidden="true">
      {hitPoints.slice(0, countHits(before, after)).map((point, index) => (
        <Slide
          key={point}
          className="checker white is-hit"
          from={topOfMine(before, point)}
          to={{ x: barSpot(true).x, y: checkerY(false, waiting + index) }}
          delay={config.play.slideMs}
        />
      ))}
      <Slide
        className={to === OFF ? 'checker black is-leaving' : 'checker black is-ringed'}
        from={topOfTheirs(before, from)}
        to={to === OFF ? { x: WIDTH - 14, y: HEIGHT / 2 - 24 } : topOfTheirs(after, to)}
        delay={0}
      />
    </g>
  );
}

interface SlideProps {
  readonly className: string;
  readonly from: Place;
  readonly to: Place;
  readonly delay: number;
}

function Slide({ className, from, to, delay }: SlideProps) {
  const motion: CSSProperties & Record<`--${string}`, string> = {
    '--from-x': `${from.x - to.x}px`,
    '--from-y': `${from.y - to.y}px`,
    animationDuration: `${config.play.slideMs}ms`,
    animationDelay: `${delay}ms`,
  };
  return <circle className={`${className} is-sliding`} cx={to.x} cy={to.y} r={CHECKER_RADIUS - 1.5} style={motion} />;
}

function topOfMine(board: Board, point: number): Place {
  const { x, isTop } = spotOf(point);
  return { x, y: checkerY(isTop, board.count(MY_SIDE, point) - 1) };
}

/** The point is in the computer's numbering. */
function topOfTheirs(board: Board, point: number): Place {
  const { x, isTop } = point === BAR ? barSpot(false) : spotOf(opposite(point));
  return { x, y: checkerY(isTop, Math.max(0, board.count(ENGINE_SIDE, point) - 1)) };
}
