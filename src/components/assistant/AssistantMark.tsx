import * as React from 'react';
import type { ThemeMode } from '@/lib/theme';
import type { PodMood } from './usePodMascot';
import './PodMascot.css';

interface Frame {
  mood: PodMood;
  url: string;
}
interface Layers {
  current?: Frame | undefined;
  previous?: Frame | undefined;
}

// Use the webview's CSS pixel density, including when moving between displays.
function useDisplay(root: React.RefObject<HTMLElement | null>) {
  const [view, setView] = React.useState({ visible: false, dpr: 1, reduced: false });
  React.useEffect(() => {
    let inView = !('IntersectionObserver' in window);
    let minimized = false;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let resolution: MediaQueryList;
    function refresh() {
      setView({
        visible: inView && !document.hidden && !minimized,
        dpr: window.devicePixelRatio || 1,
        reduced: reduce.matches,
      });
    }
    function watch() {
      resolution?.removeEventListener('change', watch);
      resolution = window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)');
      resolution.addEventListener('change', watch);
      refresh();
    }
    function nativeVisibility(event: Event) {
      minimized = (event as CustomEvent<boolean>).detail === true;
      refresh();
    }
    const observer = inView
      ? null
      : new IntersectionObserver(
          ([entry]) => {
            inView = !!entry && entry.isIntersecting && entry.intersectionRatio > 0;
            refresh();
          },
          { threshold: [0, 0.001] }
        );
    if (root.current) observer?.observe(root.current);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pod:minimized', nativeVisibility);
    reduce.addEventListener('change', refresh);
    watch();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pod:minimized', nativeVisibility);
      reduce.removeEventListener('change', refresh);
      resolution.removeEventListener('change', watch);
    };
  }, [root]);
  return view;
}

interface AssistantMarkProps {
  palette: ThemeMode;
  mood: PodMood;
  size: number;
}

export const AssistantMark = React.memo(function AssistantMark({
  mood: target,
  size,
  palette,
}: AssistantMarkProps) {
  const root = React.useRef<HTMLElement | null>(null);
  const bind = React.useCallback((el: HTMLElement | null) => {
    root.current = el;
  }, []);
  const { visible, dpr, reduced } = useDisplay(root);

  const ink = palette === 'light' ? '#1F1E1C' : '#E7EBDD';
  const features = palette === 'light' ? '#E7EBDD' : '#1F1E1C';
  const desktop = size * dpr > 128;
  const motion = !reduced;
  const [layers, setLayers] = React.useState<Layers>({});
  const [broken, setBroken] = React.useState(false);
  const cache = React.useRef(new Map<string, Promise<boolean>>());

  React.useEffect(() => {
    if (!visible) return;
    const path = (mood: PodMood, large: boolean) =>
      '/pod/' + palette + '/' + (large ? 'desktop' : 'mobile') + '/pod-' + mood + '.webp';
    let cancelled = false;
    const pending = cache.current;
    function preload(url: string) {
      const cached = pending.get(url);
      if (cached) return cached;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      const ready = img.decode().then(
        () => true,
        () => {
          pending.delete(url);
          return false;
        }
      );
      pending.set(url, ready);
      return ready;
    }
    async function select() {
      const idle = path('idle', desktop);
      const idleReady = await preload(idle);
      if (cancelled) return;
      const urls = [path(target, desktop), path(target, !desktop), idle, path('idle', !desktop)];
      for (const url of new Set(urls)) {
        const ok = url === idle ? idleReady : await preload(url);
        if (cancelled) return;
        if (!ok) continue;
        const shown = url.endsWith('/pod-idle.webp') ? 'idle' : target;
        setBroken(false);
        setLayers((old) =>
          old.current?.url === url
            ? old
            : {
                current: { url, mood: shown },
                previous: motion ? old.current : undefined,
              }
        );
        return;
      }
      setBroken(true);
      setLayers({});
    }
    void select();
    return () => {
      cancelled = true;
    };
  }, [target, desktop, visible, motion, palette]);

  const { current, previous } = layers;
  const shared = {
    className: 'pod-mascot',
    style: { width: size, height: size },
    'data-pod-theme': palette,
    'data-motion': motion ? 'on' : 'off',
    'data-paused': !visible,
  };
  const clearPrevious = () => setLayers((old) => ({ current: old.current }));
  const content = (
    <span className="pod-motion" data-state={current?.mood} aria-hidden="true">
      {current && (
        <img
          className="pod-layer"
          src={current.url}
          alt=""
          draggable={false}
          onError={() => {
            cache.current.delete(current.url);
            setLayers({});
            setBroken(true);
          }}
        />
      )}
      {previous && motion && (
        <img
          key={previous.url}
          className="pod-layer pod-previous"
          alt=""
          src={previous.url}
          draggable={false}
          onAnimationEnd={clearPrevious}
        />
      )}
      {broken && (
        <svg className="pod-layer" viewBox="0 0 128 128">
          <rect x="16" y="16" width="96" height="96" rx="21.75" fill={ink} />
          <g fill={features} transform="translate(65 67) rotate(-6) scale(1.34)">
            <path
              d="M-23 -2A7.6 7.6 0 1 1 -9 -6Q-8 -4 -11 -4Q-16 -4 -21 -1Q-23 0 -23 -2Z"
              transform="translate(-16 -6.5) rotate(0) scale(0.89 1.06) translate(16 7)"
            />
            <path
              d="M-23 -2A7.6 7.6 0 1 1 -9 -6Q-8 -4 -11 -4Q-16 -4 -21 -1Q-23 0 -23 -2Z"
              transform="translate(16 -6.5) rotate(0) scale(-0.89 1.06) translate(16 7)"
            />
            <path
              d="M-4 7Q0 10.7 4 7"
              stroke={features}
              fill="none"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      )}
    </span>
  );
  return (
    <span {...shared} ref={bind} aria-hidden="true">
      {content}
    </span>
  );
});
