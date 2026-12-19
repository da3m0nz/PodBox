import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPodController, podMoods } from '../src/components/assistant/usePodMascot.ts';

test('Pod has a WebP in both palettes and resolutions for every animated state', () => {
  const css = readFileSync(new URL('../src/components/assistant/PodMascot.css', import.meta.url), 'utf8');
  for (const mood of podMoods) {
    assert.ok(css.includes('@keyframes pod-' + mood));
    for (const palette of ['dark', 'light']) {
      for (const tier of ['mobile', 'desktop']) {
        const path = new URL(`../public/pod/${palette}/${tier}/pod-${mood}.webp`, import.meta.url);
        assert.equal(readFileSync(path).toString('ascii', 8, 12), 'WEBP');
      }
    }
  }
});

test('Pod prioritizes real work, clears stale cues and sleeps until activity', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  const host = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  globalThis.window = host;
  t.after(() => { delete globalThis.window; });
  let mood = 'idle';
  const controller = createPodController(next => { mood = next; });
  const stop = controller.start();
  const pod = controller.actions;
  const tick = ms => t.mock.timers.tick(ms);
  pod.hover();
  assert.equal(mood, 'curious');
  pod.tap();
  assert.equal(mood, 'wink');
  pod.typing();
  assert.equal(mood, 'typing');
  pod.setProcessing(true);
  pod.hover();
  tick(5000);
  assert.equal(mood, 'thinking');
  pod.error();
  pod.setProcessing(false);
  assert.equal(mood, 'oops');
  tick(1400);
  assert.equal(mood, 'idle');
  pod.success();
  assert.equal(mood, 'happy');
  pod.success();
  assert.equal(mood, 'grin');
  pod.confirm();
  assert.equal(mood, 'nod');
  tick(1100);
  assert.equal(mood, 'idle');
  tick(299000);
  assert.equal(mood, 'sleepy');
  host.dispatchEvent(new Event('keydown'));
  assert.equal(mood, 'curious');
  tick(1300);
  assert.equal(mood, 'idle');
  stop();
  tick(310000);
  assert.equal(mood, 'idle');
});
