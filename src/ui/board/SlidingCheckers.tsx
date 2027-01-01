import type { CSSProperties } from 'react';
import type { CheckerMove } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { config } from '../../config';
import { BAR, type Board, OFF, opposite } from '../../domain/board';
import { opponentOf, type Side } from '../../domain/side';
import { barSpot, CHECKER_RADIUS, checkerY, HEIGHT, spotOf, WIDTH } from './geometry';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** A checker on its way, and any checker that it sends to the bar. */
export function SlidingCheckers({ move: { side, steps, before, after } }: { move: CheckerMove }) {
  const other = opponentOf(side);
  const from = steps[0]?.from ?? OFF;
  const to = steps.at(-1)?.to ?? OFF;
  const hitPoints = steps.map((step) => opposite(step.to)).filter((point) => before.count(other, point) === 1);
  const isMine = side === MY_SIDE;
  const duration = isMine ? config.play.mySlideMs : config.play.slideMs;
  return (
    <g className="sliding" aria-hidden="true">
      {hitPoints.slice(0, after.count(other, BAR) - before.count(other, BAR)).map((point, index) => (
        <Slide
          key={point}
          className={`checker ${other} is-hit`}
          from={topOf(before, other, point)}
          to={topOf(before, other, BAR, index + 1)}
          delay={duration}
          duration={duration}
        />
      ))}
      <Slide
        className={`checker ${side} ${to === OFF ? 'is-leaving' : isMine ? '' : 'is-ringed'}`}
        from={topOf(before, side, from)}
        to={to === OFF ? { x: WIDTH - 14, y: HEIGHT / 2 + (isMine ? 24 : -24) } : topOf(after, side, to)}
        delay={0}
        duration={duration}
      />
    </g>
  );
}

interface SlideProps {
  readonly className: string;
  readonly from: Place;
  readonly to: Place;
  readonly delay: number;
  readonly duration: number;
}

function Slide({ className, from, to, delay, duration }: SlideProps) {
  const motion: CSSProperties & Record<`--${string}`, string> = {
    '--from-x': `${from.x - to.x}px`,
    '--from-y': `${from.y - to.y}px`,
    animationDuration: `${duration}ms`,
    animationDelay: `${delay}ms`,
  };
  return <circle className={`${className} is-sliding`} cx={to.x} cy={to.y} r={CHECKER_RADIUS - 1.5} style={motion} />;
}

/** Where a side's top checker lies, or the one that comes on top of it. The point is in the side's own numbering. */
function topOf(board: Board, side: Side, point: number, above = 0): Place {
  const isMine = side === MY_SIDE;
  const { x, isTop } = point === BAR ? barSpot(isMine) : spotOf(isMine ? point : opposite(point));
  return { x, y: checkerY(isTop, Math.max(0, board.count(side, point) - 1 + above)) };
}
