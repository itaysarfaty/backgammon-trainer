import type { ButtonsProps } from '../Buttons';
import { BoardView, type BoardViewProps } from './BoardView';
import { ComputerLine, MyLine } from './Player';
import { StillScene, type Words } from './StillScene';

interface BoardSceneProps extends Omit<BoardViewProps, 'label'>, Words {
  /** The buttons below the board. Without any, those of a turn are there, dimmed. */
  readonly buttons?: ButtonsProps;
}

/** The buttons of a turn keep their place through the whole game. */
const TURN_BUTTONS: ButtonsProps = { back: { name: 'Undo' }, main: { name: 'Confirm' } };

/** One moment of a game: what is going on, the board between its two players, and what I can do. */
export function BoardScene({
  status,
  note,
  spoken,
  isBrief = false,
  buttons = TURN_BUTTONS,
  ...view
}: BoardSceneProps) {
  return (
    <StillScene status={status} isBrief={isBrief} note={note && <p>{note}</p>} spoken={spoken} buttons={buttons}>
      <ComputerLine board={view.board} />
      <BoardView {...view} label="Board" />
      <MyLine board={view.board} />
    </StillScene>
  );
}
