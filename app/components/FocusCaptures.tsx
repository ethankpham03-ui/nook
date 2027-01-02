import { useId, useRef, useState } from 'react';
import { useNookI18n } from '../lib/i18n';
import { NOOK_INPUT_LIMITS, type FocusSession } from '../lib/nook-state';

type CaptureAction = 'move' | 'discard';
export type CaptureDraft = { sessionId: string | null; text: string };

type FocusCapturesProps = {
  sessions: readonly FocusSession[];
  drafts: readonly CaptureDraft[];
  onResolveDraft: (draft: CaptureDraft, keep: boolean) => void;
  onReview: (id: string, index: number, text: string, action: CaptureAction) => boolean;
  onRestore: (session: FocusSession, index: number) => boolean;
};

export function FocusCaptures({ sessions, drafts, onResolveDraft, onReview, onRestore }: FocusCapturesProps) {
  const { copy, formatDayKey, formatNumber } = useNookI18n();
  const label = copy.focus.captures;
  const titleId = useId();
  const [status, setStatus] = useState('');
  const [undo, setUndo] = useState<{ session: FocusSession; index: number } | null>(null);
  const undoMessage = useRef<HTMLParagraphElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const unsaved = drafts.filter((draft) => draft.sessionId && sessions.some((session) => session.id === draft.sessionId));
  const pending = sessions.filter((session) => session.pendingCaptures?.length || session.id === undo?.session.id).reverse();
  const count = pending.reduce((sum, session) => sum + (session.pendingCaptures?.length ?? 0), 0);
  if (!pending.length && !status && !unsaved.length) return null;

  return (
    <section className="v3-captures" aria-labelledby={unsaved.length ? titleId + '-draft' : pending.length ? titleId : undefined}>
      {unsaved.length > 0 && (
        <>
          <h3 id={titleId + '-draft'}>{label.draft}</h3>
          <p>{label.draftHint}</p>
          <ul>
            {unsaved.map((draft, index) => {
              const session = sessions.find((item) => item.id === draft.sessionId)!;
              const full = (session.pendingCaptures?.length ?? 0) >= NOOK_INPUT_LIMITS.distractions;
              const id = titleId + '-draft-' + index;
              function resolve(keep: boolean) {
                setUndo(null);
                onResolveDraft(draft, keep);
                setStatus(keep ? copy.focus.added : label.discarded);
              }
              return (
                <li key={draft.sessionId}>
                  <time dateTime={session.dayKey}>{formatDayKey(session.dayKey, 'archive')}</time>
                  <p id={id}>{draft.text}</p>
                  <div>
                    <button type="button" disabled={full} aria-describedby={id} onClick={() => resolve(true)}>{label.keepDraft}</button>
                    <button type="button" aria-describedby={id} onClick={() => resolve(false)}>{label.dropDraft}</button>
                  </div>
                  {full && <p>{label.limit}</p>}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {pending.length > 0 && (
        <>
          <h3 id={titleId}>{label.title} · {formatNumber(count)}</h3>
          <p>{label.hint}</p>
          <ul>
            {pending.map((session) => {
              const rows = (session.pendingCaptures ?? []).map((text, index) => {
                const date = formatDayKey(session.dayKey, 'archive');
                const id = `${titleId}-${session.id}-${index}`;
                function review(action: CaptureAction) {
                  const changed = onReview(session.id, index, text, action);
                  if (changed && action === 'discard') {
                    setStatus('');
                    setUndo({ session, index });
                    requestAnimationFrame(() => undoMessage.current?.focus({ preventScroll: true }));
                  } else {
                    setUndo(null);
                    setStatus(changed ? label.moved(date) : label.full);
                  }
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
              });
              if (undo && undo.session.id === session.id) {
                rows.splice(undo.index, 0, (
                  <li className="nook-removed-thought" key={session.id + '-undo'}>
                    <p ref={undoMessage} tabIndex={-1} role="status">{label.discarded}</p>
                    <div>
                      <button type="button" onClick={() => {
                        const restored = onRestore(undo.session, undo.index);
                        setUndo(null);
                        setStatus(restored ? label.restored : label.stale);
                        requestAnimationFrame(() => feedback.current?.focus({ preventScroll: true }));
                      }}>{copy.common.actions.undo}</button>
                    </div>
                  </li>
                ));
              }
              return rows;
            })}
          </ul>
        </>
      )}
      <p ref={feedback} tabIndex={-1} role="status">{status}</p>
    </section>
  );
}
