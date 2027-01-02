import { Buttons } from './Buttons';
import { Headline } from './Headline';

/** Says what went wrong and offers a way on. */
export function Failure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="scene" role="alert">
      <Headline title="Something went wrong" note={`${message}. Your game and data are saved.`} />
      <div className="actions">
        <Buttons main={{ name: 'Try again', onPress: onRetry }} />
      </div>
    </div>
  );
}
