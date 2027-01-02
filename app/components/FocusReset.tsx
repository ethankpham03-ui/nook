import { ArrowCounterClockwise } from '@phosphor-icons/react/ArrowCounterClockwise';
import { useId, useRef, useState } from 'react';
import { useNookI18n } from '../lib/i18n';
import type { FocusTimer } from '../lib/nook-state';
import { actionIcon } from '../lib/ui-icons';

type Props = {
  timer: FocusTimer;
  room?: boolean;
  hasDraft: boolean;
  onReset: () => void;
};

export function FocusReset({ timer, room, hasDraft, onReset }: Props) {
  const { copy, locale } = useNookI18n();
  const [confirming, setConfirming] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const id = useId();
  const elapsed = Math.max(0, timer.presetMinutes * 60 - timer.remainingSeconds);
  const unit = (amount: number, unit: 'minute' | 'second') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(amount);
  const elapsedTime = [
    elapsed >= 60 && unit(Math.floor(elapsed / 60), 'minute'),
    (elapsed < 60 || elapsed % 60 > 0) && unit(elapsed % 60, 'second'),
  ].filter(Boolean).join(' ');

  function dismiss() {
    setConfirming(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  if (confirming && timer.startedAt) {
    return (
      <div className="nook-reset-check" role="group" aria-labelledby={id}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            dismiss();
          }
        }}>
        <p id={id}>{copy.focus.resetQuestion(elapsedTime)}</p>
        <p>{copy.focus.resetKeep} {hasDraft && copy.focus.resetDraft}</p>
        <button ref={cancel} type="button" onClick={dismiss}>{copy.common.actions.cancel}</button>
        <button type="button" onClick={() => { setConfirming(false); onReset(); }}>{copy.focus.resetConfirm}</button>
      </div>
    );
  }

  return (
    <button ref={trigger} type="button"
      className={room ? 'v2-button v3-focus-room__reset' : 'v2-icon-button v2-icon-button--on-dark'}
      aria-label={room ? undefined : copy.focus.timer.reset}
      onClick={() => {
        if (!timer.startedAt) return onReset();
        setConfirming(true);
        requestAnimationFrame(() => cancel.current?.focus());
      }}>
      <ArrowCounterClockwise {...actionIcon} />
      {room && copy.focus.room.reset}
    </button>
  );
}
