import {randomBytes} from 'node:crypto';
const TEST_PASSWORD=randomBytes(24).toString('base64url');
process.env.DEMO_PASSWORD=TEST_PASSWORD;
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadLabs,parseLabs,paths,stacks,validPath} from '../lab-bank.mjs';
import {runLab,testLab,status} from '../lab-runner.mjs';
const labs=loadLabs(),have=await status(),solved=l=>l.files.map(f=>l.solution.find(s=>s.path===f.path)||f);
test('labs are complete, paths and stacks point at real things',()=>{
  const ids=new Set(labs.map(l=>l.id));assert.equal(ids.size,labs.length);for(const id of paths.flatMap(p=>p.modules.flatMap(m=>m.labs)))assert.ok(ids.has(id),id);
  for(const l of labs){assert.ok(l.solution.length,l.id);for(const s of l.solution)assert.ok(l.files.some(f=>f.path===s.path&&!f.readonly),`${l.id} ${s.path}`);}
  for(const [id,s] of Object.entries(stacks)){assert.ok(s.files[s.entry],id);assert.ok(Object.keys(s.files).every(validPath),id);}
  for(const bad of ['../x','a/../b','/etc/x','a\\b','CON','con.txt','a.','_driveready_check.py','','a b'])assert.equal(validPath(bad),false,bad);
  assert.throws(()=>parseLabs('@@lab x1x\ntitle: A'),/has no summary/);
});
for(const l of labs.filter(l=>l.runtime!=='web'))test(`lab ${l.id}: the starter fails, our solution passes`,{skip:!have[l.runtime]&&`${l.runtime} is not installed`,concurrency:true},async()=>{
  const [a,b]=await Promise.all([testLab(l,l.files),testLab(l,solved(l))]);assert.ok(a.results.some(r=>!r.passed),'the starter already passes');assert.deepEqual(b.results.filter(r=>!r.passed),[]);
});
for(const [id,s] of Object.entries(stacks).filter(([,s])=>s.runtime!=='web'))test(`playground ${id} runs`,{skip:!have[s.runtime]&&`${s.runtime} is not installed`},async()=>{
  const r=await runLab({runtime:s.runtime,files:Object.entries(s.files).map(([path,content])=>({path,content})),args:[s.entry.replace(/\.java$/,'')]});assert.equal(r.code,0,r.err);assert.ok(r.out.trim());
});
test('runs report errors with file names, made files, and stop endless loops',async()=>{
  const go=(content,extra={})=>runLab({runtime:'node',files:[{path:'main.mjs',content}],args:['main.mjs'],...extra});
  const bad=await go('\nthrow new Error("boom")');assert.notEqual(bad.code,0);assert.match(bad.err,/main\.mjs:2/);assert.ok(!bad.err.includes(os.tmpdir()),bad.err);
  const made=await go("import fs from 'node:fs';fs.mkdirSync('out');fs.writeFileSync('out/a.txt','hi');fs.writeFileSync('b.bin',Buffer.from([0,1]))");assert.deepEqual(made.made,[{path:'out/a.txt',content:'hi'}]);
  const loop=await go('while(true);');assert.match(loop.err,/more than 15 seconds/);
  const quit=await testLab(labs.find(l=>l.id==='donor-list-import'),[{path:'csv.mjs',content:'process.exit(0)'},{path:'donors.csv',content:''}]);assert.ok(quit.results.every(r=>!r.passed&&r.message));
});
test('workspace, playground, contest and leaderboard over HTTP',async t=>{
  const port=5192,base=`http://127.0.0.1:${port}`,server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),DB_PATH:path.join(mkdtempSync(path.join(os.tmpdir(),'lab-')),'t.sqlite')},stdio:['ignore','pipe','inherit']});t.after(()=>server.kill());
  await new Promise(done=>server.stdout.on('data',d=>String(d).includes(base)&&done()));
  const call=async(cookie,url,data,method)=>{const r=await fetch(base+url,{method:method||(data?'POST':'GET'),headers:{...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  const login=async(role,email)=>(await call('','/api/login',{role,email,password:TEST_PASSWORD})).cookie,L='/api/student/lab';
  const a=await login('student','rohan@student.driveready.local'),b=await login('student','ananya@student.driveready.local'),office=await login('officer','placement@driveready.local');
  assert.equal((await call('',L)).status,401);assert.equal((await call(a,'/api/officer/contests')).status,401);
  const list=(await call(a,L)).data;assert.equal(list.labs.length,labs.length);assert.ok(!JSON.stringify(list).includes('solution'));
  const lab='donor-list-import',full=labs.find(l=>l.id===lab),before=(await call(a,`${L}/labs/${lab}`)).data;assert.equal(before.started,false);assert.equal(before.solution,null);assert.equal(before.tests,null);
  assert.equal((await call(a,L,{type:'save',lab,path:'csv.mjs',content:'x'})).status,404);
  assert.equal((await call(a,L,{type:'start',lab})).data.started,true);assert.equal((await call(a,L,{type:'save',lab,path:'donors.csv',content:'x'})).status,403);
  assert.equal((await call(a,L,{type:'delete-file',lab,path:'csv.mjs'})).status,409);assert.equal((await call(a,L,{type:'new-file',lab,path:'../x.txt'})).status,400);assert.equal((await call(a,L,{type:'new-file',lab,path:'CSV.mjs'})).status,409);
  assert.equal((await call(a,L,{type:'new-file',lab,path:'lib/notes.txt'})).status,201);assert.equal((await call(a,L,{type:'new-file',lab,path:'lib'})).status,409);assert.equal((await call(a,L,{type:'rename-file',lab,path:'lib/notes.txt',to:'notes.txt'})).status,200);
  const failed=(await call(a,L,{type:'test',lab})).data;assert.equal(failed.passed,false);assert.equal(failed.solution,null);
  // A contest that is open now.
  const contest={title:'Friday sprint',about:'',startsAt:new Date(Date.now()-60000).toISOString(),endsAt:new Date(Date.now()+3600000).toISOString(),labs:[lab]};
  assert.equal((await call(office,'/api/officer/contests',{...contest,labs:['nope']})).status,400);assert.equal((await call(office,'/api/officer/contests',{...contest,endsAt:contest.startsAt})).status,400);
  const id=(await call(office,'/api/officer/contests',contest)).data.id;assert.equal((await call(a,L,{type:'join',contest:id})).status,200);
  const later=(await call(office,'/api/officer/contests',{...contest,title:'Later',startsAt:new Date(Date.now()+60000).toISOString()})).data.id;assert.deepEqual((await call(a,L)).data.contests.find(c=>c.id===later).labs,[]);
  assert.equal((await call(a,L,{type:'save',lab,path:'csv.mjs',content:full.solution[0].content})).status,200);
  const ran=(await call(a,L,{type:'run',lab,command:'run'})).data;assert.match(ran.out,/Total: 695/);assert.equal((await call(a,L,{type:'run',lab,command:'rm -rf /'})).status,400);
  const pass=(await call(a,L,{type:'test',lab})).data;assert.equal(pass.passed,true);assert.equal(pass.first,true);assert.ok(pass.solution);assert.equal((await call(a,L,{type:'test',lab})).data.first,false);
  const now=(await call(a,L)).data;assert.equal(now.progress.xp,30);assert.equal(now.progress.level,'Maker');assert.equal(now.streak.days,1);assert.deepEqual(now.contests.find(c=>c.id===id).rows.map(r=>[r.rank,r.solved,r.you]),[[1,1,true]]);
  assert.equal((await call(a,'/api/student/quest')).data.state.streak.days,1);
  for(const p of ['all','month','week','today'])assert.deepEqual((await call(b,`${L}/leaderboard?period=${p}`)).data.rows.map(r=>[r.xp,r.labs,r.contest,r.you]),[[30,1,1,false]]);
  assert.equal((await call(b,`${L}/labs/${lab}`)).data.started,false);
  // Web labs are checked in the browser: only results of the right shape are accepted.
  const web='plan-price-switch',checks=labs.find(l=>l.id===web).checks;await call(b,L,{type:'start',lab:web});assert.equal((await call(b,L,{type:'test',lab:web,results:[{name:'x',passed:true}]})).status,400);assert.equal((await call(b,L,{type:'test',lab:web,results:checks.map((name,i)=>({name,passed:i>0}))})).data.passed,false);
  // Playgrounds.
  const made=[];for(let i=0;i<10;i++)made.push((await call(a,L,{type:'playground-create',stack:'node'})).data.id);assert.equal((await call(a,L,{type:'playground-create',stack:'node'})).status,409);assert.equal((await call(a,L,{type:'playground-create',stack:'constructor'})).status,400);
  assert.equal((await call(b,`${L}/playgrounds/${made[0]}`)).status,404);assert.equal((await call(b,L,{type:'save',playground:made[0],path:'main.mjs',content:''})).status,404);
  assert.equal((await call(a,L,{type:'save',playground:made[0],path:'main.mjs',content:"import fs from 'node:fs';if(fs.existsSync('n.txt'))console.log('again');fs.writeFileSync('n.txt','1')"})).status,200);
  assert.deepEqual((await call(a,L,{type:'run',playground:made[0]})).data.changed,['n.txt']);assert.match((await call(a,L,{type:'run',playground:made[0]})).data.out,/again/);
  assert.equal((await call(a,L,{type:'reset',playground:made[0]})).data.files.length,2);assert.equal((await call(a,L,{type:'playground-delete',playground:made[0]})).status,200);assert.equal((await call(a,`${L}/playgrounds/${made[0]}`)).status,404);
  assert.equal((await call(office,`/api/officer/contests/${id}`,undefined,'DELETE')).status,200);assert.equal((await call(a,L)).data.progress.xp,10);
  assert.match((await fetch(base+'/lab-frame')).headers.get('content-security-policy'),/^sandbox (?!.*same-origin)/);
  for(const f of ['lab.js','lab.css','lab-officer.js'])assert.equal((await fetch(`${base}/${f}`)).status,200);for(const f of ['labs/web.lab','lab-bank.mjs'])assert.equal((await fetch(`${base}/${f}`)).status,404);
});
