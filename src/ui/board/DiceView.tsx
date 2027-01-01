import type { Dice } from '../../domain/dice';

/** Shows a roll, with the dice already used dimmed. */
export function DiceView({ dice, remaining = dice.pips }: { dice: Dice; remaining?: readonly number[] }) {
  const unused = [...remaining];
  const shown = dice.pips.map((die) => {
    const index = unused.indexOf(die);
    if (index >= 0) unused.splice(index, 1);
    return { die, isUsed: index < 0 };
  });
  return (
    <span className="dice" role="img" aria-label={`Dice: ${dice.toString()}`}>
      {shown.map(({ die, isUsed }, index) => (
        <span key={index} className={isUsed ? 'die is-used' : 'die'}>
          {die}
        </span>
      ))}
    </span>
  );
}
