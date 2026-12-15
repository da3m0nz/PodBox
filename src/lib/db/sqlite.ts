import { invoke } from '@tauri-apps/api/core';
import type { SecondBrainDatabase } from './dexie';
import { isDemoMode } from '../demoMode';

type Request = Record<string, unknown>;
type Listener = (id?: string) => void;
export function storage<T>(request: Request, demo = isDemoMode()) {
  return invoke<T>('storage', { request, demo });
}

export async function migrate(legacy: SecondBrainDatabase) {
  if (await storage<boolean>({ op: 'ready' })) return;
  try {
    await legacy.open();
    const pairs = await legacy.transaction('r', legacy.tables, () =>
      Promise.all(legacy.tables.map(async (t) => [t.name, await t.toArray()] as const)),
    );
    await storage({ op: 'migrate', value: Object.fromEntries(pairs) });
  } finally {
    legacy.close();
  }
}

// The subset of the repository table API used by the workspace. Only plain
// JSON crosses IPC. Native batches and snapshot reads use one Rust transaction.
class SqlTable {
  private listeners = new Map<string, Set<Listener>>();
  constructor(
    readonly name: string,
    private readonly demo: boolean,
  ) {}
  hook(event: string, listener: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
  }
  private send<T>(op: string, options: Request = {}) {
    return storage<T>({ op, table: this.name, ...options }, this.demo);
  }
  private notify(event: string, key?: string) {
    this.listeners.get(event)?.forEach((fn) => fn(key));
  }
  async get(key: string) {
    return (await this.send('get', { key })) ?? undefined;
  }
  bulkGet(value: string[]) {
    return this.send('bulkGet', { value });
  }
  async put(value: Request) {
    return this.write('put', value);
  }
  async add(value: Request) {
    return this.write('add', value);
  }
  private async write(op: string, value: Request) {
    await this.send(op, { value });
    const key = String(this.name === 'settings' ? value.key : value.id);
    this.notify(op === 'add' ? 'creating' : 'updating', key);
    return key;
  }
  async update(key: string, value: Request) {
    const row = await this.send('update', { key, value });
    if (row) this.notify('updating', key);
    return row ? 1 : 0;
  }
  delete(id: string) {
    return this.bulkDelete([id]);
  }
  async bulkDelete(value: string[]) {
    await this.send('delete', { value });
    value.forEach((key) => this.notify('deleting', key));
  }
  async clear() {
    await this.send('clear');
  }
  toArray() {
    return this.send<unknown[]>('list');
  }
  filter(fn: (row: unknown) => boolean) {
    return { toArray: async () => (await this.toArray()).filter(fn) };
  }
  toCollection(options: Request = {}) {
    const list = (extra: Request = {}) => this.send<unknown[]>('list', { ...options, ...extra });
    return {
      toArray: () => list(),
      first: async () => (await list({ limit: 1 }))[0],
      limit: (limit: number) => ({ toArray: () => list({ limit }) }),
    };
  }
  orderBy(index: string) {
    if (index !== 'created_at') throw Error('Unsupported sort');
    return { reverse: () => this.toCollection({ ordered: true }) };
  }
  where(field: string) {
    const equals = (value: unknown) => this.toCollection({ field, value });
    return { equals, equalsIgnoreCase: equals, anyOf: equals };
  }
}

export function sqlWorkspace(legacy: SecondBrainDatabase) {
  const demo = isDemoMode();
  const tables = Object.fromEntries(legacy.tables.map((t) => [t.name, new SqlTable(t.name, demo)]));
  return Object.assign(tables, {
    nativeCapture: () => storage<Request>({ op: 'capture' }, demo),
    nativeMerge: (value: Request) => storage<number>({ op: 'merge', value }, demo),
  }) as unknown as SecondBrainDatabase;
}
