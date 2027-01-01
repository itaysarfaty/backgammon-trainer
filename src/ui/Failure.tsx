import { Headline } from './Headline';

/** Says what went wrong and offers a way on. */
export function Failure({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="scene" role="alert">
      <Headline title="Something went wrong" note={`${message}. Your game and data are saved.`} tone="bad" />
      <div className="actions">
        <button type="button" className="primary" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}
