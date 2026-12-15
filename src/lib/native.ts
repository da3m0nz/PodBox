import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { McpBridge, McpStatus, FocusCommand, FocusHudState } from './desktop';
import { isDemoMode } from './demoMode';

function subscribe<T>(event: string, fn: (data: T) => void) {
  let active = true;
  const stop = listen<T>(event, (e) => {
    if (active) fn(e.payload);
  });
  return () => {
    active = false;
    void stop.then((unlisten) => unlisten());
  };
}
const desktop = isTauri() && !/Android|iPhone|iPad/i.test(navigator.userAgent);
const request = (action: string, value: unknown = null) =>
  invoke<McpStatus>('mcp', { action, value });
const cloud = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
if (desktop && (cloud || isDemoMode())) void request('enabled', false).catch(console.warn);
export const mcp: McpBridge | undefined =
  desktop && !isDemoMode()
    ? {
        getStatus: () => request('status'),
        rotateToken: () => request('rotate'),
        setEnabled: async (enabled) => {
          const status = await request('enabled', enabled);
          localStorage.setItem('podbox.mcp', String(status.running));
          return status;
        },
        setTools: (tools) => {
          void request('tools', tools)
            .then(() => {
              if (!cloud && localStorage.getItem('podbox.mcp') === 'true') return request('enabled', true);
            })
            .catch(console.error);
        },
        onToolCall: (callback) => {
          const stop = subscribe('podbox-mcp', callback);
          return () => {
            stop();
            if (cloud) void request('enabled', false).catch(console.warn);
          };
        },
        result: (id, data) => {
          void request('result', { id, data });
        },
      }
    : undefined;

export const windowsFocus =
  desktop && navigator.userAgent.includes('Windows')
    ? {
        setFocusBadge(url: string | null) {
          const icon = url
            ? Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
            : undefined;
          void getCurrentWindow().setOverlayIcon(icon);
        },
        setFocusHud(state: FocusHudState) {
          void invoke('focus_hud', { state }).catch(console.error);
        },
        onFocusCommand(callback: (command: FocusCommand) => void) {
          const send = async (command: FocusCommand) => {
            if (command === 'open' || command === 'sound-picker') {
              const win = getCurrentWindow();
              await win.unminimize();
              await win.setFocus();
            }
            callback(command);
          };
          const stops = [
            subscribe<FocusCommand>('focus-action', send),
            subscribe('focus-sound', () => send('sound')),
            subscribe('focus-toggle', () => send('toggle')),
            subscribe('focus-picker', () => send('sound-picker')),
          ];
          return () => stops.forEach((stop) => stop());
        },
      }
    : undefined;
