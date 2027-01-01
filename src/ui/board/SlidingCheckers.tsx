import type { CSSProperties } from 'react';
import type { CheckerMove } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { config } from '../../config';
import { BAR, type Board, OFF, opposite } from '../../domain/board';
import { opponentOf, type Side } from '../../domain/side';
import { barSpot, type BoardLayout, CHECKER_RADIUS, spotOf, WIDTH } from './geometry';
import { useBoardLayout } from './layout-context';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** A checker on its way, and any checker that it sends to the bar. */
export function SlidingCheckers({ move: { side, steps, before, after } }: { move: CheckerMove }) {
  const layout = useBoardLayout();
  const other = opponentOf(side);
  const from = steps[0]?.from ?? OFF;
  const to = steps.at(-1)?.to ?? OFF;
  const hitPoints = steps.map((step) => opposite(step.to)).filter((point) => before.count(other, point) === 1);
  const isMine = side === MY_SIDE;
  const duration = isMine ? config.play.mySlideMs : config.play.slideMs;
  // Each move needs new circles, or the browser plays only the first slide. In a double two moves can have the same ends.
  const key = `${from} ${to} ${before.count(side, from)}`;
  return (
    <g key={key} className="sliding" aria-hidden="true">
      {hitPoints.slice(0, after.count(other, BAR) - before.count(other, BAR)).map((point, index) => (
        <Slide
          key={point}
          className={`checker ${other} is-hit`}
          from={topOf(layout, before, other, point)}
          to={topOf(layout, before, other, BAR, index + 1)}
          delay={duration}
          duration={duration}
        />
      ))}
      <Slide
        className={`checker ${side} ${to === OFF ? 'is-leaving' : isMine ? '' : 'is-ringed'}`}
        from={topOf(layout, before, side, from)}
        to={to === OFF ? { x: WIDTH - 14, y: layout.middle + (isMine ? 24 : -24) } : topOf(layout, after, side, to)}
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
function topOf(layout: BoardLayout, board: Board, side: Side, point: number, above = 0): Place {
  const isMine = side === MY_SIDE;
  const spot = point === BAR ? barSpot(isMine) : spotOf(isMine ? point : opposite(point));
  return { x: spot.x, y: layout.checkerY(spot, Math.max(0, board.count(side, point) - 1 + above)) };
}
