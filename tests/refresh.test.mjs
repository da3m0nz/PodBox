import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notifyToolWrite, notifyDataChanged, DATA_CHANGED_EVENT } from '../src/lib/ai/refresh.ts';

test('tool bursts share a refresh while direct UI actions remain immediate', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.window = new EventTarget();
  t.after(() => { delete globalThis.window; });
  let count = 0;
  window.addEventListener(DATA_CHANGED_EVENT, () => count++);
  for (let i = 0; i < 105; i++) notifyToolWrite();
  notifyDataChanged();
  assert.equal(count, 1);
  t.mock.timers.tick(120);
  assert.equal(count, 2);
  notifyToolWrite();
  t.mock.timers.tick(120);
  assert.equal(count, 3);
});
