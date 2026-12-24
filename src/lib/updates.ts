// Checks GitHub for a newer PodBox release, at most once a day, in installed builds
// (desktop and Android). There is no automatic install: the app shows the version
// and a link to the release page, and Settings → About shows the same.
import { isTauri } from '@tauri-apps/api/core';
import { isDemoMode } from './demoMode';
import { isNewer } from './version';

export { isNewer };

export const APP_VERSION = __APP_VERSION__;
export const RELEASES_URL = 'https://github.com/da3m0nz/PodBox/releases/latest';
const LATEST_API = 'https://api.github.com/repos/da3m0nz/PodBox/releases/latest';
const STATE_KEY = 'podbox.update';
const DAY = 24 * 60 * 60 * 1000;

export interface UpdateInfo {
  /** Newest published version, without the leading "v". */
  latest: string;
  checkedAt: number;
  /** The version the user was last told about, so each version is announced once. */
  notified?: string;
}

export const readUpdateInfo = (): UpdateInfo | null => {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as UpdateInfo) : null;
  } catch {
    return null;
  }
};

const writeUpdateInfo = (info: UpdateInfo) => {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(info));
  } catch {
    /* Storage disabled. */
  }
};

/** The newer version waiting, if any, from the last check. */
export const availableUpdate = (): string | null => {
  const info = readUpdateInfo();
  return info && isNewer(info.latest, APP_VERSION) ? info.latest : null;
};

export const checkForUpdate = async (force = false): Promise<string | null> => {
  const info = readUpdateInfo();
  if (!force && info && Date.now() - info.checkedAt < DAY) return availableUpdate();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(LATEST_API, {
      headers: { Accept: 'application/vnd.github+json' },
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) return availableUpdate();
    const body = (await response.json()) as { tag_name?: string };
    const latest = (body.tag_name ?? '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(latest)) return availableUpdate();
    writeUpdateInfo({ ...info, latest, checkedAt: Date.now() });
    return isNewer(latest, APP_VERSION) ? latest : null;
  } catch {
    return availableUpdate();
  } finally {
    window.clearTimeout(timer);
  }
};

/** Runs the daily check and calls notify once per new version. */
export const startUpdateChecks = (notify: (version: string) => void): void => {
  if (!isTauri() || isDemoMode()) return;
  void checkForUpdate().then((latest) => {
    const info = readUpdateInfo();
    if (latest && info && info.notified !== latest) {
      writeUpdateInfo({ ...info, notified: latest });
      notify(latest);
    }
  });
};
