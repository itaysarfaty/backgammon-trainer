interface GamesPictureProps {
  /** How many of 100 games are filled in, and what they are. */
  readonly count: number;
  readonly name: string;
  /** How many more come after them in red: the ones that my move cost. */
  readonly lost?: number;
  readonly lostName?: string;
  /** Whether the filled ones are good for me. */
  readonly isGood: boolean;
}

/** A hundred games as small squares, so that a share can be seen and not only read. */
export function GamesPicture({ count, name, lost = 0, lostName = '', isGood }: GamesPictureProps) {
  const look = (index: number) => (index < count ? (isGood ? 'good' : 'plain') : index < count + lost ? 'lost' : undefined);
  return (
    <div className="games">
      <div className="squares" aria-hidden="true">
        {Array.from({ length: 100 }, (_, index) => (
          <i key={index} className={look(index)} />
        ))}
      </div>
      <p>
        <span>
          <i className={isGood ? 'good' : 'plain'} aria-hidden="true" />
          {name}
        </span>
        {lost > 0 && (
          <span>
            <i className="lost" aria-hidden="true" />
            {lostName}
          </span>
        )}
      </p>
    </div>
  );
}
