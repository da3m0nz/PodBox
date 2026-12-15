import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';
import { db } from '@/lib/db/dexie';
import { capture } from '@/lib/archive';
import { restore } from '@/lib/backup';
import { IS_CLOUD_BUILD } from '@/lib/localData';
import { isDemoMode } from '@/lib/demoMode';
import { Button } from '@/components/ui/button';

type Snapshot = { id: number; created: number; bytes: number };
const enabled = isTauri() && !IS_CLOUD_BUILD && !isDemoMode();
export function Snapshots() {
  const [items, setItems] = useState<Snapshot[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function run(action?: () => Promise<void>) {
    setBusy(true);
    setError(false);
    try {
      await action?.();
      setItems(await invoke<Snapshot[]>('list_snapshots'));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { if (enabled) void run(); }, []);
  if (!enabled) return null;
  return <section className="rounded-xl border border-border p-4 text-xs">
    <div className="flex items-center justify-between gap-4">
      <div>
        <h3 className="font-bold">نسخه‌های محلی پادباکس</h3>
        <p className="mt-1 leading-6 text-muted-foreground">۱۰ نسخهٔ آخر روی همین دستگاه، فشرده و بدون رمزگذاری نگهداری می‌شوند. بازیابی فقط موارد حذف‌شده را برمی‌گرداند.</p>
      </div>
      <Button disabled={busy} variant="primary" onClick={() => run(async () => {
        await invoke('save_snapshot', { json: await capture(db) });
      })}>ثبت نسخه</Button>
    </div>
    {error && <p role="alert" className="mt-2 text-red-500">عملیات انجام نشد. فضای دیسک و اندازهٔ نسخه (حداکثر ۱۲۸ مگابایت) را بررسی کنید.</p>}
    {items.map(item => <div key={item.id} className="mt-3 flex items-center justify-between border-t border-border pt-3">
      <span>{new Date(item.created * 1000).toLocaleString('fa-IR')} · {Math.ceil(item.bytes / 1024).toLocaleString('fa-IR')} کیلوبایت</span>
      <button className="font-semibold text-primary" disabled={busy} onClick={() => run(async () => {
        await restore(await invoke<string>('load_snapshot', {id: item.id}));
      })}>بازیابی</button>
    </div>)}
  </section>;
}
