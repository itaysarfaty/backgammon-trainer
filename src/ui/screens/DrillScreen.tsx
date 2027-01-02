import { useState } from 'react';
import { type DrillSession, summarizeDrill } from '../../application/drill-session';
import { DrillDone, DrillRun } from '../DrillRun';
import { useServices } from '../services';

export function DrillScreen() {
  const { drill, replayDrill } = useServices();
  /** A replay lasts until I leave this screen, which then shows the real drill again. */
  const [replay, setReplay] = useState<DrillSession | null>(null);
  const startReplay = replayDrill && (() => void replayDrill().then(setReplay));
  return (
    <section aria-label="Drill">
      <DrillRun
        session={replay ?? drill}
        title="Daily drill"
        done={(finished) => (
          <DrillDone
            drill={finished}
            title="Done for today"
            note={
              <>
                You got {summarizeDrill(finished).correct} of {finished.items.length} right.
                <br />
                Come back tomorrow for a new drill.
              </>
            }
            {...(startReplay && { buttons: { main: { name: 'Replay this drill', onPress: startReplay } } })}
          />
        )}
      />
    </section>
  );
}
