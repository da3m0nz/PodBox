import { listen, emitTo } from '@tauri-apps/api/event';
import type { FocusHudState } from './lib/desktop';
document.querySelectorAll('button').forEach((btn) => {
  btn.onclick = () => void emitTo('main', 'focus-action', btn.id);
});
listen<FocusHudState>('focus-state', ({ payload: s }) => {
  const t = s.remainingSeconds;
  document.querySelector('strong')!.textContent = [Math.floor(t / 60), t % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  document.querySelector('span')!.textContent = s.taskTitle;
  document.getElementById('toggle')!.textContent = s.timerState === 'paused' ? 'ادامه' : 'مکث';
  document.getElementById('sound')!.textContent = s.isSoundPlaying ? 'بی‌صدا' : 'پخش';
});
