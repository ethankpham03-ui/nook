'use client';

import { useEffect, useId, useRef } from 'react';
import { useNookI18n } from '../lib/i18n';
import { LAST_WAKE_KEY, wakeTracker } from '../lib/nep-encounters';
import { drawGreeting, GREETING_SECONDS } from '../lib/nep-greeting';
import { drawNep, NEP_REACTION_SECONDS } from '../lib/nep-motion';
import { wakeAt, WAKE_SECONDS } from '../lib/nep-wake';
import { toDayKey } from '../lib/nook-state';
import {
  blendTouch, isDoubleTap, NEP_FRAMES, REST, touchAt, touchMotion, TOUCH_TIMING,
  type NepTouch, type Tap, type TouchMotion,
} from '../lib/nep-touch';

const FPS = 30;
const REACTION_FRAMES = NEP_REACTION_SECONDS * FPS;
const GREETING_FRAME = { width: 1200, height: 1020, offsetX: 0, offsetY: 0 };
const SHORTCUTS: Record<string, NepTouch> = {
  ArrowUp: { kind: 'leaf' },
  ArrowLeft: { kind: 'paw', side: -1 },
  ArrowRight: { kind: 'paw', side: 1 },
  ArrowDown: { kind: 'peek' },
};

type NepProps =
  | { pose: 'greeting'; settled: boolean; wakeDay?: never; asleep?: never }
  | { pose: 'sleep' | 'celebrate'; asleep?: boolean; wakeDay?: never; settled?: never }
  | { pose: 'float' | 'edge' | 'headphones'; wakeDay: string | undefined; asleep?: never; settled?: never };

export function NepMascot({ pose, asleep = false, settled = false, wakeDay }: NepProps) {
  const { copy } = useNookI18n();
  const hintId = useId();
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  const frame = pose === 'greeting' ? GREETING_FRAME : NEP_FRAMES[pose];

  useEffect(() => {
    const canvas = ref.current;
    const button = target.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let request = 0;
    let resetTimer = 0;
    let startedAt = 0;
    let previousTap: Tap | null = null;
    let touch: { action: NepTouch; start: number; from: TouchMotion } | null = null;
    let motion = REST;
    let disposed = false;
    let pendingWake = !!wakeDay && wakeTracker.pending(wakeDay);
    let waking = pendingWake;

    // Pause the underlying pose offscreen. Touch never rewinds the completion.
    const end = pose === 'greeting' ? GREETING_SECONDS * FPS : pose === 'celebrate' ? REACTION_FRAMES : Infinity;
    let frameIndex = settled ? end : asleep ? REACTION_FRAMES : 0;
    const paint = () => {
      const seconds = reduced.matches && pose === 'celebrate' ? 1.5 : frameIndex / FPS;
      if (pose === 'greeting') {
        drawGreeting(ctx, seconds);
        return;
      }
      if (seconds >= WAKE_SECONDS) waking = false;
      const wake = waking && !reduced.matches ? wakeAt(seconds, pose) : undefined;
      drawNep(ctx, pose, seconds, motion, wake);
    };

    let lastDraw = -1;
    const tick = (now: number) => {
      request = 0;
      const next = Math.round((now - startedAt) * FPS / 1000);
      if (next > lastDraw) {
        lastDraw = next;
        frameIndex = Math.min(end, next);
        if (touch) {
          const elapsed = Math.max(0, now - touch.start) / 1000;
          motion = blendTouch(touch.from, touchMotion(touch.action, elapsed), elapsed);
          if (elapsed >= TOUCH_TIMING[touch.action.kind].duration) touch = null;
        }
        paint();
      }
      if (frameIndex < end || touch) request = requestAnimationFrame(tick);
    };

    const play = (action: NepTouch) => {
      if (waking && pose !== 'greeting') {
        motion = wakeAt(frameIndex / FPS, pose).motion;
        waking = false;
      }
      if (reduced.matches) {
        window.clearTimeout(resetTimer);
        motion = touchMotion(action, TOUCH_TIMING[action.kind].still);
        paint();
        resetTimer = window.setTimeout(() => { motion = REST; paint(); }, 1100);
        return;
      }
      touch = { action, start: performance.now(), from: motion };
      if (!request && visible && !document.hidden) request = requestAnimationFrame(tick);
    };

    const click = (event: MouseEvent) => {
      if (pose === 'greeting') return;
      const tap = { x: event.clientX, y: event.clientY, time: performance.now() };
      if (isDoubleTap(previousTap, tap)) {
        previousTap = null;
        play({ kind: 'peek' });
        return;
      }
      previousTap = tap;
      if (event.detail === 0) {
        play({ kind: 'cheek' });
        return;
      }
      const box = canvas.getBoundingClientRect();
      const x = (tap.x - box.left) * frame.width / box.width - frame.offsetX;
      const y = (tap.y - box.top) * frame.height / box.height - frame.offsetY;
      play(touchAt(pose, x, y));
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !Object.hasOwn(SHORTCUTS, event.key)) return;
      event.preventDefault();
      previousTap = null;
      if (!event.repeat) play(SHORTCUTS[event.key]);
    };

    const canPlay = () => visible && !document.hidden && !disposed && canvas.isConnected && !canvas.closest('[inert]');
    const beginDay = () => {
      // Recheck after acquiring the lock: another tab may have shown Nép,
      // or the local date may have rolled over while this tab was hidden.
      if (!pendingWake || !wakeDay || !canPlay() || wakeDay !== toDayKey()) return;
      pendingWake = false;
      waking = wakeTracker.claim(wakeDay) && !reduced.matches;
      sync();
    };
    const sync = () => {
      cancelAnimationFrame(request);
      request = 0;
      window.clearTimeout(resetTimer);
      previousTap = touch = null;
      motion = REST;
      if (pendingWake && canPlay()) {
        if (navigator.locks) void navigator.locks.request(LAST_WAKE_KEY, beginDay).catch(beginDay);
        else beginDay();
        return;
      }
      if (reduced.matches) {
        if (!pendingWake) waking = false;
        frameIndex = pose === 'greeting' ? end : pose === 'sleep' || pose === 'celebrate' ? REACTION_FRAMES : 0;
      } else if (canPlay() && frameIndex < end) {
        lastDraw = frameIndex;
        startedAt = performance.now() - frameIndex * 1000 / FPS;
        request = requestAnimationFrame(tick);
      }
      paint();
    };

    sync();
    // Clipping by a fixed dock isn't included in IntersectionObserver's ratio.
    const dock = wakeDay ? document.querySelector('.v2-dock') : null;
    const threshold = wakeDay || pose === 'greeting' ? 0.65 : 0;
    let observer: IntersectionObserver;
    const observe = () => {
      observer?.disconnect();
      const bounds = canvas.getBoundingClientRect();
      const bar = dock?.getBoundingClientRect();
      const overlaps = bar && bounds.right > bar.left && bounds.left < bar.right;
      const inset = overlaps ? Math.max(0, window.innerHeight - bar.top) : 0;
      observer = new IntersectionObserver(([entry]) => {
        if (disposed) return;
        const next = entry.isIntersecting && entry.intersectionRatio >= threshold;
        if (next === visible) return;
        visible = next;
        sync();
      }, { threshold, rootMargin: `0px 0px -${inset}px 0px` });
      observer.observe(canvas);
    };
    const resize = new ResizeObserver(observe);
    resize.observe(canvas);
    if (dock) resize.observe(dock);
    window.addEventListener('resize', observe);
    button?.addEventListener('click', click);
    button?.addEventListener('keydown', keydown);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      disposed = true;
      cancelAnimationFrame(request);
      window.clearTimeout(resetTimer);
      observer?.disconnect();
      resize.disconnect();
      window.removeEventListener('resize', observe);
      button?.removeEventListener('click', click);
      button?.removeEventListener('keydown', keydown);
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [pose, asleep, frame, settled, wakeDay]);

  if (pose === 'greeting') {
    return <canvas ref={ref} width={frame.width / 2} height={frame.height / 2} aria-hidden="true" />;
  }

  return (
    <span className={`nook-nep nook-nep--${pose}`}>
      <canvas ref={ref} width={frame.width / 2} height={frame.height / 2} aria-hidden="true" />
      <button
        ref={target}
        className="nook-nep__touch"
        type="button"
        aria-label={copy.common.nep}
        aria-describedby={hintId}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
      />
      <span id={hintId} hidden>{copy.common.nepKeys}</span>
    </span>
  );
}
