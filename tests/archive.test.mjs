import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeArchive, capture } from '../src/lib/archive.ts';

function database() {
  const db = new Dexie(crypto.randomUUID());
  db.version(1).stores({
    tasks:'id',notes:'id',boxes:'id',tags:'id,&name',entries:'id',events:'id',
    habits:'id',relations:'id',document_versions:'id',focus_sessions:'id',settings:'key'
  });
  return db;
}
const task = {id:'a', title:'کتاب', status:'todo', tag_ids:[]};
test('round trip keeps relationships, history and local edits, omits settings', async () => {
  const source = database(), target = database();
  await source.tasks.add(task);
  await source.events.add({id:'e',title:'دیدار',start_at:'09:00'});
  await source.events.update('e',{tag_ids:[]});
  await source.document_versions.add({id:'v',entity_id:'a',body:'نسخه'});
  await source.focus_sessions.add({id:'f',date_key:'2026-02-01'});
  await source.relations.add({id:'r',relation_type:'manual_link'});
  await source.settings.add({key:'secret'});
  const json = await capture(source);
  assert(!json.includes('secret'));
  assert.equal(await mergeArchive(target,json),5);
  await target.tasks.update('a',{title:'local'});
  assert.equal(await mergeArchive(target,json),0);
  assert.equal((await target.tasks.get('a')).title,'local');
  assert.equal((await target.document_versions.get('v')).entity_id,'a');
});
test('legacy Box 1.0 import and invalid input', async () => {
  const db = database();
  const v1 = {version:'1.0',tasks:[task],notes:[],entries:[{id:'b',source:'text'}],tags:[],boxes:[],events:[]};
  await assert.rejects(mergeArchive(db,JSON.stringify({...v1,tasks:[task,task]})));
  await assert.rejects(mergeArchive(db,'{}'));
  assert.equal(await mergeArchive(db,JSON.stringify(v1)),2);
});
test('constraint failure rolls back earlier table writes', async () => {
  const db = database();
  const data = JSON.parse(await capture(db));
  data.tasks = [task];
  data.tags = [{id:'1',name:'x'},{id:'2',name:'x'}];
  await assert.rejects(mergeArchive(db,JSON.stringify(data)));
  assert.equal(await db.tasks.count(),0);
  assert.equal(await db.tags.count(),0);
});
if (process.env.BENCH) test('sequential vs batched restore', async () => {
  const tasks = Array.from({length:3000},(_,i)=>({...task,id:String(i)}));
  const runs = [[],[]];
  for (let round=0; round<5; round++) {
    for (const mode of [round%2,1-round%2]) {
      const db = database();
      const json = JSON.stringify({...JSON.parse(await capture(db)),tasks});
      const start = performance.now();
      if (mode) await mergeArchive(db,json);
      else for (const row of JSON.parse(json).tasks) {
        if (!await db.tasks.get(row.id)) await db.tasks.add(row);
      }
      runs[mode].push(Math.round(performance.now()-start));
      assert.equal(await db.tasks.count(),tasks.length);
      await db.delete();
    }
  }
  console.log('Median ms (sequential, batched)',runs.map(t=>t.sort((a,b)=>a-b)[2]));
});
