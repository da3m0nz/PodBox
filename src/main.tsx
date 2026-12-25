import { initializeStorage } from './lib/db/dexie';
import { isTauri } from '@tauri-apps/api/core';
import { IS_CLOUD_BUILD } from './lib/localData';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { FocusTimerProvider } from './components/focus/FocusTimerContext';
import { AppErrorBoundary } from './components/shell/AppErrorBoundary';
import { AuthProvider } from './lib/auth';
import { afterFirstPaint, runWhenIdle } from './lib/idle';
import { applyAppearance, getStoredAppearance } from './lib/appearance';
import { initAiSecrets } from './lib/ai/config';

applyAppearance(getStoredAppearance());
void initAiSecrets();

initializeStorage()
  .then(start)
  .catch((error) => {
    console.error(error);
    document.getElementById('root')!.textContent =
      'باز کردن پایگاه داده انجام نشد. داده‌های قبلی شما حفظ شده‌اند. برنامه را دوباره باز کنید.';
  });
function start() {
  const root = ReactDOM.createRoot(document.getElementById('root')!);

  root.render(
    <React.StrictMode>
      <AppErrorBoundary>
        <AuthProvider>
          <FocusTimerProvider>
            <App />
          </FocusTimerProvider>
        </AuthProvider>
      </AppErrorBoundary>
    </React.StrictMode>,
  );

  /**
   * Everything below is deliberately kept out of the critical path.
   *
   * The first screen renders from local storage, so native chrome and the
   * cloud sync engine only start once the first frame is on screen. Sync is a
   * background reconciliation: if there is no network the app simply keeps
   * working with local data.
   */
  afterFirstPaint(() => {
    if (!isTauri())
      import('./lib/capacitor').then((mod) => mod.initNativePlugins()).catch(() => {});

    if (IS_CLOUD_BUILD)
      runWhenIdle(() => {
        import('./lib/sync').then((mod) => mod.syncManager.init()).catch(() => {});
      });

    runWhenIdle(() => {
      Promise.all([import('./lib/updates'), import('./lib/toast'), import('./lib/jalali')])
        .then(([updates, { toast }, { toPersianDigits }]) =>
          updates.startUpdateChecks((version) =>
            toast.show(`نسخهٔ ${toPersianDigits(version)} پادباکس آمده است. تنظیمات ← دربارهٔ پادباکس`),
          ),
        )
        .catch(() => {});
    });
  });

  if (isTauri()) {
    document.addEventListener(
      'click',
      (event) => {
        const anchor = event.target instanceof Element && event.target.closest('a[href]');
        if (!(anchor instanceof HTMLAnchorElement)) return;
        const url = new URL(anchor.href, location.href);
        if (url.origin === location.origin || url.protocol === 'blob:') return;
        event.preventDefault();
        if (['https:', 'http:', 'mailto:'].includes(url.protocol)) {
          void import('@tauri-apps/plugin-opener').then((api) => api.openUrl(url.href));
        }
      },
      true,
    );
  }
}
