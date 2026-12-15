import { invoke, isTauri } from '@tauri-apps/api/core';
import { db } from './db/dexie';
import { capture, mergeArchive } from './archive';

export async function exportData() {
  const json = await capture(db);
  if (isTauri()) return invoke<boolean>('export_json', { json });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = `PodBox-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return true;
}

export async function restore(json: string) {
  const message = 'فقط موارد جدید اضافه می‌شوند. موارد موجود تغییر نمی‌کنند. ادامه می‌دهید؟';
  const ok = isTauri()
    ? await (await import('@tauri-apps/plugin-dialog')).ask(message, {title: 'PodBox', okLabel: 'بازیابی', cancelLabel: 'لغو'})
    : window.confirm(message);
  if (!ok) return;
  const count = await mergeArchive(db, json);
  const result = count.toLocaleString('fa-IR') + ' مورد جدید اضافه شد.';
  if (isTauri()) await (await import('@tauri-apps/plugin-dialog')).message(result, 'PodBox');
  else window.alert(result);
  if (count) window.location.reload();
}
