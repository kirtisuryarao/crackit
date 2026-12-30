const TEST_REPLACEMENT_1=randomBytes(24).toString('base64url'),TEST_REPLACEMENT_2=randomBytes(24).toString('base64url'),TEST_OWNER_PASSWORD=randomBytes(24).toString('base64url');
import {randomBytes} from 'node:crypto';
const TEST_PASSWORD=randomBytes(24).toString('base64url');
process.env.DEMO_PASSWORD=TEST_PASSWORD;
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {readdirSync} from 'node:fs';
import path from 'node:path';

test('admins manage separate colleges, people and shared content',async t=>{
  await mkdir('test-output',{recursive:true});
  const database=path.resolve('test-output',`admin-${Date.now()}.sqlite`),port=Number(process.env.TEST_ADMIN_PORT||5195),base=`http://127.0.0.1:${port}`,demo=TEST_PASSWORD,features={prep:true,subjects:true,codequest:true,codelab:false,contests:false,localCode:false};
  let server,output='';
  async function start(){output='';server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),DB_PATH:database},stdio:['ignore','pipe','pipe'],windowsHide:true});await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Server did not start: '+output)),20000),read=c=>{output+=c;if(output.includes(base+' ')){clearTimeout(timer);setTimeout(resolve,50);}};server.stdout.on('data',read);server.stderr.on('data',c=>output+=c);server.once('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code+': '+output));});});}
  async function stop(){if(!server||server.exitCode!==null)return;const done=new Promise(r=>server.once('exit',r));server.kill();await done;}
  t.after(stop);await start();
  async function call(url,{method='GET',cookie,data,raw=false}={}){const r=await fetch(base+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined}),out=raw?Buffer.from(await r.arrayBuffer()):await r.json();if(r.status===500)t.diagnostic(output);return {status:r.status,data:out,cookie:r.headers.get('set-cookie')?.split(';')[0]};}
  const login=(role,email,password,newPassword)=>call('/api/login',{method:'POST',data:{role,email,password,...(newPassword?{newPassword}:{})}});
  // Signs in with a temporary password and replaces it.
  async function firstLogin(role,account,password=TEST_REPLACEMENT_1){const first=await login(role,account.email,account.password);assert.equal(first.data.changePassword,true);assert.equal(first.cookie,undefined);const r=await login(role,account.email,account.password,password);assert.equal(r.status,200,JSON.stringify(r.data));return r.cookie;}
  let owner,officer1,second,officer2,officer2Account,asha;
  const admin=(url,method='GET',data)=>call('/api/admin'+url,{method,data,cookie:owner});

  await t.test('the first admin needs the setup code',async()=>{
    assert.equal((await call('/api/admin/overview')).status,401);
    assert.deepEqual((await call('/api/admin/setup')).data,{needed:true});
    const code=output.match(/setup code: (\d{8})/)[1],data={name:'Olive Owner',email:'owner@example.com',password:TEST_OWNER_PASSWORD};
    assert.equal((await call('/api/admin/setup',{method:'POST',data:{...data,code:code==='11111111'?'22222222':'11111111'}})).status,403);
    const r=await call('/api/admin/setup',{method:'POST',data:{...data,code}});assert.equal(r.status,201);owner=r.cookie;
    assert.equal((await call('/api/admin/setup',{method:'POST',data:{...data,code}})).status,409);
    const o=(await admin('/overview')).data;assert.equal(o.me.role,'owner');assert.equal(o.colleges.length,1);assert.equal(o.colleges[0].students>0,true);
  });
  await t.test('existing officer and student logins still work, and cannot use the admin API',async()=>{
    officer1=(await login('officer','placement@driveready.local',demo)).cookie;const student=(await login('student','rohan@student.driveready.local',demo)).cookie;assert.ok(officer1&&student);
    for(const cookie of [officer1,student])assert.equal((await call('/api/admin/overview',{cookie})).status,401);
    assert.equal((await call('/api/admin/overview',{cookie:'dr_admin='+officer1.split('=')[1]})).status,401);
  });
  await t.test('a new college starts empty and keeps its data apart',async()=>{
    const data={name:'North College',campus:'Pune',batch:2028,studentLimit:3,departments:['Physics','Computer Engineering'],features,officerName:'Nora Officer',officerEmail:'nora@north.edu'};
    const r=await admin('/colleges','POST',data);assert.equal(r.status,201,JSON.stringify(r.data));second=r.data.id;officer2Account=r.data.accounts[0];
    assert.equal((await admin('/colleges','POST',{...data,officerEmail:'other@north.edu'})).status,409);
    officer2=await firstLogin('officer',officer2Account);
    const s=(await call('/api/officer/state',{cookie:officer2})).data;assert.equal(s.state.students.length,0);assert.equal(s.state.settings.college,'North College');assert.equal(s.config.demo,false);assert.deepEqual(s.config.departments,data.departments);
    assert.ok((await call('/api/officer/state',{cookie:officer1})).data.state.students.length>0);
  });
  await t.test('CSV import checks every line before it adds anyone',async()=>{
    const url=`/colleges/${second}/import`,head='name,roll,email,department,cgpa\n';
    const bad=(await admin(url,'POST',{csv:head+'Asha Verma,P1,asha@north.edu,Physics,8.4\nBad Row,P1,rohan@student.driveready.local,History,11',commit:true})).data;assert.equal(bad.errorCount,1);assert.equal(bad.errors[0].line,3);
    assert.equal((await admin(`/students?college=${second}`)).data.total,0);
    const csv=head+'"Verma, Asha",P1,asha@north.edu,physics,8.4\nBen Rao,P2,ben@north.edu,Computer Engineering,7.1';
    assert.equal((await admin(url,'POST',{csv})).data.ready,2);const r=await admin(url,'POST',{csv,commit:true});assert.equal(r.status,201);assert.equal(r.data.accounts.length,2);assert.equal(r.data.accounts[0].name,'Verma, Asha');
    asha=await firstLogin('student',r.data.accounts[0]);const s=(await call('/api/student/state',{cookie:asha})).data;assert.equal(s.student.branch,'Physics');assert.equal(s.drives.length,0);
    assert.equal((await admin(url,'POST',{csv:head+'C,P3,c@north.edu,Physics,7\nD,P4,d@north.edu,Physics,7',commit:true})).status,422);
    assert.equal((await admin('/students?q=asha')).data.students.some(x=>x.collegeId===second),true);
  });
  await t.test('officers stay inside the limit and departments, and get temporary passwords',async()=>{
    const get=async()=>(await call('/api/officer/state',{cookie:officer2})).data,put=data=>call('/api/officer/state',{method:'PUT',cookie:officer2,data});
    const blank={status:'Pending',placement:'Unplaced',backlogs:0,cgpa:7,phone:'',graduation:'2028',bio:'',skills:[],links:{}};let s=await get();
    const add=(...rows)=>({state:{...s.state,students:[...s.state.students,...rows.map((r,i)=>({...blank,id:900+i,...r}))]},revision:s.revision});
    assert.equal((await put(add({name:'X',roll:'X1',email:'x@north.edu',branch:'History'}))).status,400);
    assert.equal((await put(add({name:'X',roll:'X1',email:'rohan@student.driveready.local',branch:'Physics'}))).status,409);
    assert.equal((await put(add({name:'X',roll:'X1',email:'x@north.edu',branch:'Physics'},{name:'Y',roll:'Y1',email:'y@north.edu',branch:'Physics'}))).status,422);
    const ok=await put(add({name:'X',roll:'X1',email:'x@north.edu',branch:'Physics'}));assert.equal(ok.status,200,JSON.stringify(ok.data));assert.equal(ok.data.accounts.length,1);await firstLogin('student',ok.data.accounts[0]);
  });
  await t.test('features that are off are refused by the server',async()=>{
    assert.equal((await call('/api/student/lab',{cookie:asha})).status,403);assert.equal((await call('/api/student/quest',{cookie:asha})).status,200);
    const college=(await admin('/colleges/'+second)).data.college,patch=f=>admin('/colleges/'+second,'PATCH',{section:'access',features:f,departments:college.departments,studentLimit:''});
    assert.equal((await patch({...features,codelab:true,codequest:false})).status,200);assert.equal((await call('/api/student/lab',{cookie:asha})).status,200);assert.equal((await call('/api/student/quest',{cookie:asha})).status,403);
    assert.equal((await admin('/colleges/'+second,'PATCH',{section:'access',features,departments:['Chemistry'],studentLimit:''})).status,409);await patch({...features,codelab:true});
    assert.equal((await call('/api/student/quest',{cookie:(await login('student','rohan@student.driveready.local',demo)).cookie})).status,200);
  });
  await t.test('announcements and shared drives reach only the chosen colleges',async()=>{
    assert.equal((await admin('/announcements','POST',{title:'North only',body:'Hello',audience:'All students',colleges:[second]})).data.sent,1);
    assert.ok((await call('/api/student/state',{cookie:asha})).data.announcements.some(a=>a.title==='North only'&&a.from==='DriveReady'));
    assert.equal((await call('/api/officer/state',{cookie:officer1})).data.state.announcements.some(a=>a.title==='North only'),false);
    const drive={company:'Sharewell',role:'Engineer',type:'Full-time',ctc:9,location:'Pune',deadline:'2099-01-01',cgpa:6,branches:'All engineering branches',description:'Build things.',status:'Active'};
    const {id}=(await admin('/drives','POST',{...drive,colleges:'all'})).data,find=async cookie=>(await call('/api/officer/state',{cookie})).data.state.drives.find(d=>d.company.startsWith('Sharewell'));
    assert.ok(await find(officer1)&&await find(officer2));
    // An officer's save must not lose the link to the shared drive.
    const s=(await call('/api/officer/state',{cookie:officer2})).data;assert.equal((await call('/api/officer/state',{method:'PUT',cookie:officer2,data:{state:s.state,revision:s.revision}})).status,200);
    assert.equal((await admin('/drives/'+id,'PATCH',{...drive,company:'Sharewell Labs',colleges:[]})).status,200);assert.equal((await find(officer2)).company,'Sharewell Labs');
    assert.equal((await admin('/drives/'+id,'PATCH',{close:true})).status,200);assert.equal((await find(officer1)).status,'Completed');assert.equal((await admin('/drives/'+id,'PATCH',{close:true})).status,409);
  });
  await t.test('question bank changes reach students in every college',async()=>{
    const quest=async cookie=>(await call('/api/student/quest',{cookie})).data.problems,rohan=(await login('student','rohan@student.driveready.local',demo)).cookie;
    const first=(await quest(asha))[0].id;assert.equal((await admin('/questions/'+first,'PATCH',{hidden:true})).status,200);for(const c of [asha,rohan])assert.equal((await quest(c)).some(p=>p.id===first),false);
    await admin('/questions/'+first,'PATCH',{hidden:false});assert.ok((await quest(asha)).some(p=>p.id===first));
    const r=await admin('/questions','POST',{kind:'quiz',category:'Computer science',topic:'Networks',level:'Easy',description:'Which port does HTTPS use?',options:['80','443'],answer:1,solution:'443 is the default.'});assert.equal(r.status,201,JSON.stringify(r.data));
    for(const c of [asha,rohan])assert.ok((await quest(c)).some(p=>p.title==='Which port does HTTPS use?'));
    const code=await admin('/questions','POST',{kind:'javascript',topic:'Arrays',level:'Easy',title:'Add two',description:'Add.',signature:'function solve(a, b)',solution:'function solve(a, b) { return a + b; }',tests:[{args:[1,2],expected:3}]});assert.equal(code.status,201,JSON.stringify(code.data));
    assert.equal((await admin('/questions','POST',{kind:'sql',topic:'Select',level:'Easy',title:'Bad',description:'x',solution:'SELECT nope FROM nowhere'})).status,400);
    const text=await admin('/questions/'+first,'PATCH',{title:'Renamed question',topic:'T',level:'Easy',description:'New words'});assert.equal(text.status,200,JSON.stringify(text.data));assert.ok((await quest(rohan)).some(p=>p.id===first&&p.title==='Renamed question'));
    await admin('/questions/'+first,'PATCH',{reset:true});assert.equal((await quest(rohan)).some(p=>p.title==='Renamed question'),false);
  });
  await t.test('labs can be hidden and edited, and a broken lab is refused',async()=>{
    const labs=(await admin('/labs')).data.labs,id=labs[0].id,seen=async()=>JSON.stringify((await call('/api/student/lab',{cookie:asha})).data);
    await admin('/labs/'+id,'PATCH',{hidden:true});assert.equal((await seen()).includes(`"${id}"`),false);await admin('/labs/'+id,'PATCH',{hidden:false});assert.ok((await seen()).includes(`"${id}"`));
    const {source}=(await admin('/labs/'+id)).data,edited=source.replace(/^title: .*$/m,'title: Edited lab title');const r=await admin('/labs/'+id,'PATCH',{source:edited});assert.equal(r.status,200,JSON.stringify(r.data));assert.ok((await seen()).includes('Edited lab title'));
    assert.equal((await admin('/labs','POST',{source:'nothing here'})).status,400);
  });
  await t.test('support and view-only admins have limited access',async()=>{
    const make=async role=>firstLogin('admin',(await admin('/admins','POST',{name:role,email:role+'@example.com',role})).data.accounts[0]),support=await make('support'),viewer=await make('viewer'),as=(cookie,url,method='GET',data)=>call('/api/admin'+url,{cookie,method,data});
    for(const c of [support,viewer]){assert.equal((await as(c,'/overview')).status,200);assert.equal((await as(c,'/admins')).status,403);assert.equal((await as(c,`/colleges/${second}`,'PATCH',{section:'status',status:'suspended'})).status,403);assert.equal((await as(c,`/colleges/${second}/backups`,'POST',{})).status,403);assert.equal((await as(c,'/drives','POST',{})).status,403);assert.equal((await as(c,'/questions','POST',{})).status,403);}
    assert.equal((await as(support,`/colleges/${second}/officers`,'POST',{name:'Omar',email:'omar@north.edu'})).status,201);assert.equal((await as(viewer,`/colleges/${second}/officers`,'POST',{name:'P',email:'p@north.edu'})).status,403);assert.equal((await as(viewer,`/colleges/${second}/open`,'POST',{})).status,403);
    // Opening a portal ends with the admin's own access.
    const view=(await as(support,`/colleges/${second}/open`,'POST',{})).cookie;assert.equal((await call('/api/officer/state',{cookie:view})).data.config.user.viewing,true);
    const {admins,...rest}=(await admin('/admins')).data,s=admins.find(a=>a.role==='support');assert.equal((await admin('/admins/'+s.id,'PATCH',{disabled:true})).status,200);assert.equal((await as(support,'/overview')).status,401);assert.equal((await call('/api/officer/state',{cookie:view})).status,401);
    const me=admins.find(a=>a.role==='owner');assert.notEqual((await admin('/admins/'+me.id,'PATCH',{disabled:true})).status,200);
  });
  await t.test('changes made while viewing as an officer are logged',async()=>{
    const view=(await admin(`/colleges/${second}/open`,'POST',{})).cookie,s=(await call('/api/officer/state',{cookie:view})).data;assert.equal(s.state.settings.college,'North College');
    assert.equal((await call('/api/officer/state',{method:'PUT',cookie:view,data:{state:s.state,revision:s.revision}})).status,200);
    assert.ok((await admin('/audit?college='+second)).data.rows.some(r=>/as officer/i.test(r.action)));
  });
  await t.test('resets, disabled accounts and suspension end sessions at once',async()=>{
    const detail=(await admin('/colleges/'+second)).data,id=detail.officers.find(o=>o.email===officer2Account.email).id;
    const reset=(await admin(`/accounts/${id}/reset`,'POST',{})).data.accounts[0];assert.equal((await call('/api/officer/state',{cookie:officer2})).status,401);assert.equal((await login('officer',officer2Account.email,TEST_REPLACEMENT_1)).status,401);officer2=await firstLogin('officer',reset,TEST_REPLACEMENT_2);
    await admin('/accounts/'+id,'PATCH',{disabled:true});assert.equal((await call('/api/officer/state',{cookie:officer2})).status,401);assert.equal((await login('officer',officer2Account.email,TEST_REPLACEMENT_2)).status,403);await admin('/accounts/'+id,'PATCH',{disabled:false});officer2=(await login('officer',officer2Account.email,TEST_REPLACEMENT_2)).cookie;
    await admin('/colleges/'+second,'PATCH',{section:'status',status:'suspended'});for(const [url,cookie] of [['/api/officer/state',officer2],['/api/student/state',asha]])assert.equal((await call(url,{cookie})).status,401);
    assert.equal((await login('officer',officer2Account.email,TEST_REPLACEMENT_2)).status,403);assert.equal((await call('/api/officer/state',{cookie:officer1})).status,200);
    await admin('/colleges/'+second,'PATCH',{section:'status',status:'active'});assert.equal((await login('officer',officer2Account.email,TEST_REPLACEMENT_2)).status,200);
  });
  await t.test('backups open as complete databases',async()=>{
    const [b]=(await admin(`/colleges/${second}/backups`,'POST',{})).data.backups,file=(await call('/api/admin/backups/'+b.file,{cookie:owner,raw:true})).data;assert.equal(file.subarray(0,15).toString(),'SQLite format 3');
    const copy=new DatabaseSync(path.join(database.replace(/\.sqlite$/,'-backups'),b.file),{readOnly:true});assert.equal(copy.prepare('SELECT count(*) AS n FROM students').get().n,3);copy.close();
    assert.equal((await admin('/backups/..%2fadmin.sqlite')).status,404);assert.equal((await admin('/backups/'+b.file,'DELETE')).data.backups.length,0);
  });
  await t.test('everything is still there after a restart',async()=>{
    await stop();await start();assert.doesNotMatch(output,/setup code/);owner=(await login('admin','owner@example.com',TEST_OWNER_PASSWORD)).cookie;const o=(await admin('/overview')).data;assert.equal(o.colleges.length,2);assert.equal(o.colleges.find(c=>c.id===second).students,3);
    assert.ok((await call('/admin',{raw:true})).data.toString().includes('Admin panel'));
  });
});

test('a database from before the admin panel keeps its records and logins',{skip:!process.env.OLD_DB&&'Set OLD_DB to a copy of an older database to run this.'},async()=>{
  const {openCentral}=await import('../central.mjs'),{copyFile}=await import('node:fs/promises'),file=path.resolve('test-output',`old-${Date.now()}.sqlite`);await copyFile(process.env.OLD_DB,file);
  const count=()=>{const d=new DatabaseSync(file),out=Object.fromEntries(d.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(({name})=>[name,d.prepare(`SELECT count(*) AS n FROM "${name}"`).get().n]));d.close();return out;},before=count(),central=openCentral(file);
  central.storeOf(1);assert.equal(central.sql.prepare('SELECT count(*) AS n FROM accounts').get().n,before.accounts);central.close();const after=count();for(const [name,n] of Object.entries(before))if(!['quest_problems','sessions'].includes(name))assert.equal(after[name],n,name);
  assert.equal(readdirSync(file.replace(/\.sqlite$/,'-backups')).length,1);
});
