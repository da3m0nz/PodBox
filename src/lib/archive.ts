import type Dexie from 'dexie';

// Keep account settings and credentials outside portable content archives.
const fields = {
  entries: ['source'],
  tasks: ['title', 'status'],
  events: ['title', 'start_at'],
  notes: ['title', 'body'],
  boxes: ['title'],
  tags: ['name'],
  habits: ['title'],
  relations: ['relation_type'],
  focus_sessions: ['date_key'],
  document_versions: ['entity_id', 'body'],
};
const names = Object.keys(fields) as (keyof typeof fields)[];
type Row = Record<string, unknown> & { id: string };

export async function capture(db: Dexie) {
  if ('nativeCapture' in db && typeof db.nativeCapture === 'function') {
    return JSON.stringify({
      version: '2.0',
      exportedAt: new Date().toISOString(),
      ...(await db.nativeCapture()),
    });
  }
  const tables = names.map((name) => db.table(name));
  const data = await db.transaction('r', tables, () =>
    Promise.all(tables.map(async (t) => [t.name, await t.toArray()] as const)),
  );
  return JSON.stringify({
    version: '2.0',
    exportedAt: new Date().toISOString(),
    ...Object.fromEntries(data),
  });
}

export async function mergeArchive(db: Dexie, json: string) {
  const data = JSON.parse(json);
  if (!['1.0', '2.0'].includes(data?.version)) throw Error('Unsupported archive');
  const groups = names.map((name, index) => {
    const rows: Row[] = data.version === '1.0' && index >= 6 ? [] : data[name];
    if (!Array.isArray(rows)) throw Error(name);
    const seen = new Set<string>();
    for (const row of rows) {
      if (
        typeof row?.id !== 'string' ||
        !row.id.trim() ||
        seen.has(row.id) ||
        fields[name].some((k) => typeof row[k] !== 'string') ||
        (['tasks', 'notes', 'events'].includes(name) &&
          (!Array.isArray(row.tag_ids) || row.tag_ids.some((id) => typeof id !== 'string')))
      ) {
        throw Error('Invalid record in ' + name);
      }
      seen.add(row.id);
    }
    return { name, rows };
  });
  if ('nativeMerge' in db && typeof db.nativeMerge === 'function') {
    return db.nativeMerge(
      Object.fromEntries(groups.map((g) => [g.name, g.rows])),
    ) as Promise<number>;
  }
  return db.transaction(
    'rw',
    groups.map((g) => db.table(g.name)),
    async () => {
      let added = 0;
      for (const { name, rows } of groups) {
        const table = db.table<Row, string>(name);
        for (let i = 0; i < rows.length; i += 500) {
          const batch = rows.slice(i, i + 500);
          const existing = await table.bulkGet(batch.map((row) => row.id));
          const fresh = batch.filter((_, j) => !existing[j]);
          if (fresh.length) await table.bulkAdd(fresh);
          added += fresh.length;
        }
      }
      return added;
    },
  );
}
