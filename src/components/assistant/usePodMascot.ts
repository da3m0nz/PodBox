import { useEffect, useMemo, useState } from 'react';
export const podMoods = [
  'idle',
  'curious',
  'thinking',
  'typing',
  'happy',
  'grin',
  'sleepy',
  'wink',
  'nod',
  'oops',
] as const;

export type PodMood = (typeof podMoods)[number];

type Feedback = 'happy' | 'nod' | 'grin';
const SLEEP = 300_000;

// One deadline timer per controller. Lower-priority feedback expires in real
// time, so an old success won't play long after a request has completed.
export function createPodController(setMood: (mood: PodMood) => void) {
  let active = false;
  let timer: number | undefined;
  let current: PodMood = 'idle';
  let last = 0,
    typingUntil = 0,
    errorUntil = 0,
    feedbackUntil = 0,
    directUntil = 0;
  let lastSuccess = -Infinity;
  let processing = false;
  let feedback: Feedback = 'happy';
  let direct: PodMood = 'curious';

  function update() {
    if (!active) return;
    window.clearTimeout(timer);
    const now = Date.now();
    const [next, end]: [PodMood, number] =
      errorUntil > now
        ? ['oops', errorUntil]
        : processing
          ? ['thinking', 0]
          : feedbackUntil > now
            ? [feedback, feedbackUntil]
            : typingUntil > now
              ? ['typing', typingUntil]
              : directUntil > now
                ? [direct, directUntil]
                : now >= last + SLEEP
                  ? ['sleepy', 0]
                  : ['idle', last + SLEEP];
    if (next !== current) {
      current = next;
      setMood(next);
    }
    if (end) timer = window.setTimeout(update, Math.max(1, end - now));
  }

  function activity() {
    if (!active) return;
    last = Date.now();
    // The existing idle deadline will recheck last, even during a pointer storm.
    if (current === 'sleepy') {
      direct = 'curious';
      directUntil = last + 1200;
      update();
    }
  }
  function interact(m: 'wink' | 'curious') {
    last = Date.now();
    if (m === 'curious' && direct === 'wink' && directUntil > last) return;
    direct = m;
    directUntil = last + (m === 'wink' ? 850 : 1200);
    update();
  }
  function notice(kind: Feedback) {
    last = Date.now();
    feedback = kind;
    feedbackUntil = last + (kind === 'grin' ? 1350 : 1050);
    update();
  }
  const actions = {
    hover: () => interact('curious'),
    tap: () => interact('wink'),
    typing: () => {
      last = Date.now();
      typingUntil = last + 950;
      if (current !== 'typing') update();
    },
    setProcessing: (value: boolean) => {
      if (value) typingUntil = directUntil = feedbackUntil = errorUntil = 0;
      processing = value;
      last = Date.now();
      update();
    },
    success: (count = 1) => {
      const now = Date.now();
      notice(count > 1 || now - lastSuccess < 2300 ? 'grin' : 'happy');
      lastSuccess = now;
    },
    confirm: () => notice('nod'),
    error: () => {
      last = Date.now();
      errorUntil = last + 1300;
      feedbackUntil = typingUntil = directUntil = 0;
      lastSuccess = -Infinity;
      update();
    },
  };
  return {
    actions,
    start() {
      active = true;
      last = Date.now();
      update();
      const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'input', 'focus'];
      events.forEach((e) => window.addEventListener(e, activity, { passive: true }));
      return () => {
        active = false;
        window.clearTimeout(timer);
        events.forEach((e) => window.removeEventListener(e, activity));
      };
    },
  };
}

export function usePodMascot() {
  const [mood, setMood] = useState<PodMood>('idle');
  const engine = useMemo(() => createPodController(setMood), []);
  useEffect(() => engine.start(), [engine]);
  return useMemo(() => ({ mood, ...engine.actions }), [mood, engine]);
}
