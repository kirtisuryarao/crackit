import {randomBytes} from 'node:crypto';
const TEST_PASSWORD=randomBytes(24).toString('base64url');
process.env.DEMO_PASSWORD=TEST_PASSWORD;
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {questBank,sqlSchema,sqlDatasets} from '../quest-bank.mjs';
import {designBank} from '../quest-bank-design.mjs';
import {lldBank,lldCode,NOTES} from '../quest-bank-lld.mjs';
import {designStarters,designShape} from '../quest-design.mjs';
import {tools,runCode} from '../quest-code-runner.mjs';
import {toInput,tidy} from '../quest-languages.mjs';
import {openDatabase} from '../database.mjs';
import {prepareQuest} from '../quest-store.mjs';
test('question bank is complete and its solutions work as stand-alone code',()=>{
  assert.equal(new Set(questBank.map(p=>p.id)).size,questBank.length);
  for(const p of questBank){assert.ok(p.title&&p.topic&&p.description&&(p.hint||p.language==='quiz')&&p.solution&&p.points,p.id);
    if(p.language==='javascript'){const solve=new Function(p.solution+'\nreturn solve;')();for(const t of p.tests)assert.deepEqual(solve(...structuredClone(t.args)),t.expected,p.id);assert.doesNotThrow(()=>new Function(p.starter),p.id);}}
});
test('progress from the first Code Quest version moves once and the old table stays',()=>{
  const store=openDatabase(':memory:');store.sql.exec('CREATE TABLE quest_progress (student_id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
  const old={drafts:{'word-counts':{code:'draft',updatedAt:'2026-12-29T00:00:00Z'}},attempts:[{id:1,problem:'positive-total',code:'x',results:[{passed:true}],passed:true,at:'2026-12-29T00:00:00Z'}],lessons:['arrays'],saved:['word-counts'],plan:{createdAt:'2026-12-29T00:00:00Z',days:7,tasks:[{problem:'word-counts',date:'2026-12-30'}]}};
  store.sql.prepare('INSERT INTO quest_progress VALUES(3,?)').run(JSON.stringify(old));prepareQuest(store);prepareQuest(store);
  const n=table=>store.sql.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
  for(const table of ['quest_drafts','quest_submissions','quest_lessons_done','quest_saved','quest_plans','quest_progress'])assert.equal(n(table),1,table);store.sql.close();
});
test('importer accepts valid questions and rejects a bad file as a whole',()=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'quest-')),DB_PATH=path.join(dir,'t.sqlite'),good={id:'my-double',title:'Double',topic:'Maths',level:'Easy',description:'Return n times two.',signature:'function solve(n)',tests:[{args:[2],expected:4}]};
  const run=list=>{writeFileSync(path.join(dir,'q.json'),JSON.stringify(list));return spawnSync(process.execPath,['quest-import.mjs',path.join(dir,'q.json')],{env:{...process.env,DB_PATH},encoding:'utf8'});};
  assert.equal(run([good,{...good,id:'BAD ID'}]).status,1);assert.equal(run([{...good,id:'positive-total'}]).status,1);const ok=run([good]);assert.equal(ok.status,0,ok.stderr);
  const store=openDatabase(DB_PATH);assert.equal(store.sql.prepare("SELECT count(*) AS n FROM quest_problems WHERE source='import'").get().n,1);store.sql.close();
});
test('every SQL solution runs and gives different, non-empty results on the two data sets',()=>{
  const dbs=Object.values(sqlDatasets).map(d=>{const db=new DatabaseSync(':memory:');db.exec(sqlSchema);db.exec(d);return db;});
  for(const p of questBank.filter(p=>p.language==='sql')){const [a,b]=dbs.map(db=>JSON.stringify(db.prepare(p.solution).all()));assert.notEqual(a,'[]',p.id+' set a');assert.notEqual(b,'[]',p.id+' set b');assert.notEqual(a,b,p.id);}
});
test('quiz answers point at the right option and positions vary',()=>{
  const quiz=questBank.filter(p=>p.language==='quiz'),spots=[0,0,0,0];for(const p of quiz){assert.equal(new Set(p.tests[0].args).size,4,p.id);spots[p.tests[0].expected]++;}assert.ok(spots.every(n=>n>=quiz.length/10),spots.join());
});
test('a database from the previous version accepts the new question types and keeps its rows',()=>{
  const store=openDatabase(':memory:'),{sql}=store;sql.exec("PRAGMA foreign_keys=OFF;DROP TABLE quest_problems;CREATE TABLE quest_problems (id TEXT PRIMARY KEY, position INTEGER NOT NULL, category TEXT NOT NULL CHECK(category IN ('DSA','SQL')), language TEXT NOT NULL CHECK(language IN ('javascript','sql')), title TEXT NOT NULL, topic TEXT NOT NULL, level TEXT NOT NULL, points INTEGER NOT NULL, minutes INTEGER NOT NULL, description TEXT NOT NULL, hint TEXT NOT NULL DEFAULT '', starter TEXT NOT NULL, solution TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'driveready', active INTEGER NOT NULL DEFAULT 1);INSERT INTO quest_problems VALUES('my-own',1,'DSA','javascript','Mine','X','Easy',10,20,'d','','s','','import',1);INSERT INTO quest_saved VALUES(3,'my-own');PRAGMA foreign_keys=ON");
  prepareQuest(store);const n=q=>sql.prepare(q).get().n;assert.equal(n("SELECT count(*) AS n FROM quest_problems WHERE id='my-own' AND active=1"),1);assert.equal(n('SELECT count(*) AS n FROM quest_saved'),1);assert.equal(n('SELECT count(*) AS n FROM quest_problems WHERE active=1'),questBank.length+1);assert.equal(n('SELECT foreign_keys AS n FROM pragma_foreign_keys'),1);assert.throws(()=>sql.prepare("INSERT INTO quest_saved VALUES(3,'nope')").run());sql.close();
});
test('machine coding problems have two parts that fit together',()=>{
  assert.equal(designBank.length%2,0);for(let i=0;i<designBank.length;i+=2){const [a,b]=[designBank[i],designBank[i+1]];assert.equal(a.partOf,'');assert.equal(b.partOf,a.id);
    const words=p=>JSON.parse(p.design).methods.map(m=>m[0]);assert.ok(words(a).every(w=>words(b).includes(w)),b.id);
    for(const p of [a,b]){const setup=JSON.parse(p.design).setup.length?1:0;assert.ok(p.tests.filter(t=>!t.hidden).length>=2&&p.tests.some(t=>t.hidden),p.id);for(const t of p.tests){assert.equal(t.expected.length,t.args[0].length-setup,p.id);assert.ok(t.args[0].slice(setup).every(c=>words(p).includes(c.split(' ')[0])),p.id);assert.ok(t.expected.every(e=>typeof e==='string'&&e&&e===e.trim()),p.id);}}
    // The program from part 1 must not pass part 2 as it is.
    const old=new Function(a.solution+'\nreturn solve;')();assert.ok(b.tests.filter(t=>!t.hidden).some(t=>JSON.stringify(old(t.args[0]))!==JSON.stringify(t.expected)),b.id);}
});
test('class starters answer every command in each installed language',async()=>{
  const have=await tools(),jobs=[];for(const p of [...designBank,...lldCode.filter(p=>!p.id.endsWith('-hard'))])for(const l of ['python','typescript','java','cpp','go'])if(have[l])jobs.push([p,l]);
  // Python and TypeScript start fast, so they try every problem. The compiled languages share the problems between them.
  const picked=jobs.filter(([p,l],i)=>l==='python'||l==='typescript'||i%3===0||p.id==='mc-grain-market-2');
  const work=async()=>{for(let j;(j=picked.shift());){const [p,l]=j,t=p.tests[0],code=designStarters(p.design)[l].replaceAll(/return (""|'');/g,'return "x";').replaceAll('return ""\n','return "x"\n');const [r]=await runCode(l,code,[toInput(designShape,t.args)]);assert.equal(r.error,undefined,`${p.id} ${l} ${r.error}`);assert.equal(tidy(r.output),t.expected.map(()=>'x').join('\n'),`${p.id} ${l}`);}};
  await Promise.all([work(),work(),work(),work()]);
});
test('low-level design problems are complete, and their hard part is really missing',()=>{
  const ids=new Set(lldBank.map(p=>p.id));assert.equal(ids.size,lldBank.length);
  for(const p of lldBank){
    for(const n of NOTES)assert.ok(p.answer[n]&&p.checks[n].some(c=>c[0]!=='+'),`${p.id} ${n}`);
    const [nodes,edges]=p.diagram,names=new Set(nodes.map(n=>n[0])),places=new Set(nodes.map(n=>n[3]+','+n[4]));assert.equal(names.size,nodes.length);assert.equal(places.size,nodes.length,p.id);
    for(const [a,b,kind] of edges)assert.ok(names.has(a)&&names.has(b)&&['has','uses','implements','extends'].includes(kind),`${p.id} ${a} ${b}`);
    for(const r of p.related)assert.ok(ids.has(r)&&r!==p.id);assert.equal(p.hints.length,4);assert.equal(p.asks.length,4);
    const hard=lldCode.find(c=>c.id===p.codeIds.hard),solve=new Function(hard.starter+'\nreturn solve;')();
    for(const t of hard.tests){let got;try{got=solve([...t.args[0]]);}catch{}assert.notDeepEqual(got,t.expected,p.id);}
    assert.equal(p.hardMethods.every(m=>hard.starter.includes(`'${m} is not written yet'`)),true);assert.deepEqual(designStarters(hard.design),{});
  }
});
