import { useId, useState } from 'react';
import { useNookI18n } from '../lib/i18n';
import type { FocusSession } from '../lib/nook-state';

type CaptureAction = 'move' | 'discard';

type FocusCapturesProps = {
  sessions: readonly FocusSession[];
  onReview: (id: string, index: number, text: string, action: CaptureAction) => boolean;
};

export function FocusCaptures({ sessions, onReview }: FocusCapturesProps) {
  const { copy, formatDayKey, formatNumber } = useNookI18n();
  const label = copy.focus.captures;
  const titleId = useId();
  const [status, setStatus] = useState('');
  const pending = sessions.filter((session) => session.pendingCaptures?.length).reverse();
  const count = pending.reduce((sum, session) => sum + (session.pendingCaptures?.length ?? 0), 0);
  if (!count && !status) return null;

  return (
    <section className="v3-captures" aria-labelledby={count ? titleId : undefined}>
      {count > 0 && (
        <>
          <h3 id={titleId}>{label.title} · {formatNumber(count)}</h3>
          <p>{label.hint}</p>
          <ul>
            {pending.map((session) => session.pendingCaptures?.map((text, index) => {
              const date = formatDayKey(session.dayKey, 'archive');
              const id = `${titleId}-${session.id}-${index}`;
              function review(action: CaptureAction) {
                const changed = onReview(session.id, index, text, action);
                setStatus(!changed ? label.full : action === 'move' ? label.moved(date) : label.discarded);
              }
              return (
                <li key={id}>
                  <time dateTime={session.dayKey}>{date}</time>
                  <p id={id}>{text}</p>
                  <div>
                    <button type="button" aria-describedby={id} onClick={() => review('move')}>{label.move}</button>
                    <button type="button" aria-describedby={id} onClick={() => review('discard')}>{label.discard}</button>
                  </div>
                </li>
              );
            }))}
          </ul>
        </>
      )}
      <p role="status">{status}</p>
    </section>
  );
}
