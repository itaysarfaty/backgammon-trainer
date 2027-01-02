import { useEffect } from 'react';
import { summarizeDrill } from '../../application/drill-session';
import type { PracticeRound } from '../../application/practice';
import type { DailyDrill } from '../../application/records';
import { DrillDone, DrillRun } from '../DrillRun';
import { useServices } from '../services';

/** A round of practice. It never says which of its boards are about the topic, because that is what I have to see. */
export function PracticeView({ round: { topic, session } }: { round: PracticeRound }) {
  const { practice } = useServices();
  useEffect(
    () => () => {
      practice.leave();
    },
    [practice],
  );
  const stop = () => {
    practice.stop();
  };
  return (
    <DrillRun
      session={session}
      title="Practice"
      onStop={stop}
      done={(drill) => (
        <DrillDone
          drill={drill}
          title="Round finished"
          note={<Result drill={drill} />}
          buttons={{
            back: { name: 'Back', onPress: stop },
            main: {
              name: 'Another round',
              onPress: () => {
                practice.start(topic);
              },
            },
          }}
        />
      )}
    />
  );
}

function Result({ drill }: { drill: DailyDrill }) {
  const { correct, missed } = summarizeDrill(drill);
  return (
    <>
      You got {correct} of {drill.items.length} right.
      {missed > 0 && (
        <>
          <br />
          {missed === 1 ? 'The one' : 'The ones'} you missed will come back.
        </>
      )}
    </>
  );
}
