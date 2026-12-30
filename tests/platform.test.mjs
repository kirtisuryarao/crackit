import {randomBytes} from 'node:crypto';
const TEST_PASSWORD=randomBytes(24).toString('base64url');
process.env.DEMO_PASSWORD=TEST_PASSWORD;
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';

test('student and officer portals share durable, scoped database records',async t=>{
  await mkdir('test-output',{recursive:true});
  const database=path.resolve('test-output',`platform-${Date.now()}.sqlite`),port=Number(process.env.TEST_PORT||5191),base=`http://127.0.0.1:${port}`;
  let server,output='';
  async function start(){server=spawn(process.execPath,['server.mjs'],{cwd:process.cwd(),env:{...process.env,PORT:String(port),DB_PATH:database},stdio:['ignore','pipe','pipe'],windowsHide:true});await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Server did not start: '+output)),15000);const read=chunk=>{output+=chunk;if(output.includes(`http://127.0.0.1:${port}`)){clearTimeout(timeout);resolve();}};server.stdout.on('data',read);server.stderr.on('data',chunk=>output+=chunk);server.once('exit',code=>{clearTimeout(timeout);reject(new Error('Server exited '+code+': '+output));});});}
  async function stop(){if(!server||server.exitCode!==null)return;const done=new Promise(resolve=>server.once('exit',resolve));server.kill();await done;}
  t.after(stop);
  await start();
  async function request(url,{method='GET',cookie,data,raw=false}={}){const response=await fetch(base+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined});const result=raw?await response.text():await response.json();if(response.status===500)t.diagnostic(output);return {status:response.status,data:result,headers:response.headers};}
  async function login(role,email){const r=await request('/api/login',{method:'POST',data:{role,email,password:TEST_PASSWORD}});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/);return r.headers.get('set-cookie').split(';')[0];}
  let student,officer,other,initialRevision;
  await t.test('sign-in, role isolation, and student-scoped reads',async()=>{
    assert.equal((await request('/api/student/state')).status,401);
    assert.equal((await request('/api/officer/state')).status,401);
    assert.equal((await request('/api/login',{method:'POST',data:{role:'student',email:'rohan@student.driveready.local',password:randomBytes(24).toString('base64url')}})).status,401);
    student=await login('student','rohan@student.driveready.local');officer=await login('officer','placement@driveready.local');other=await login('student','ananya@student.driveready.local');
    assert.equal((await request('/api/officer/state',{cookie:student})).status,401);
    const s=(await request('/api/student/state',{cookie:student})).data;
    assert.equal(s.student.id,3);assert.ok(s.applications.every(a=>a.student===3));assert.ok(!s.drives.some(d=>d.status==='Draft'));assert.equal(s.offers.length,0);
    assert.equal((await request('/data/driveready.sqlite')).status,404);
    const office=(await request('/api/officer/state',{cookie:officer})).data;
    const future=new Date(Date.now()+30*86400000).toISOString().slice(0,10);office.state.drives.forEach(d=>{if(d.status==='Active')d.deadline=future;});office.state.events.forEach(e=>e.date=future);
    const updated=await request('/api/officer/state',{method:'PUT',cookie:officer,data:office});assert.equal(updated.status,200);initialRevision=updated.data.revision;
  });
  await t.test('saved jobs, application ownership, duplicates, and optimistic conflict handling',async()=>{
    assert.equal((await request('/api/student/drives/2/save',{method:'POST',cookie:student})).data.saved,true);
    assert.ok((await request('/api/student/state',{cookie:student})).data.saved.includes(2));
    assert.equal((await request('/api/student/drives/2/apply',{method:'POST',cookie:student,data:{student:1}})).status,201);
    assert.equal((await request('/api/student/drives/2/apply',{method:'POST',cookie:student})).status,409);
    const office=(await request('/api/officer/state',{cookie:officer})).data,application=office.state.applications.find(a=>a.student===3&&a.drive===2);assert.equal(application.stage,'Applied');
    assert.equal(office.state.drives.find(d=>d.id===2).applicants,office.state.applications.filter(a=>a.drive===2&&a.stage!=='Withdrawn').length);
    assert.equal((await request('/api/officer/state',{method:'PUT',cookie:officer,data:{state:office.state,revision:initialRevision}})).status,409);
    assert.equal((await request('/api/student/drives/2/withdraw',{method:'POST',cookie:student})).status,200);
    assert.equal((await request('/api/student/drives/2/apply',{method:'POST',cookie:student})).status,201);
    assert.equal((await request('/api/student/state',{cookie:student})).data.applications.filter(a=>a.drive===2).length,1);
  });
  await t.test('eligibility and validation are enforced on the server',async()=>{
    const pending=await request('/api/student/drives/2/apply',{method:'POST',cookie:other});assert.equal(pending.status,422);assert.match(pending.data.error,/verification/);
    assert.equal((await request('/api/student/drives/4/apply',{method:'POST',cookie:student})).status,404);
    assert.equal((await request('/api/student/drives/6/apply',{method:'POST',cookie:student})).status,422);
    const office=(await request('/api/officer/state',{cookie:officer})).data;
    office.state.drives.push({...office.state.drives.find(d=>d.id===2),id:999,deadline:'2020-01-01'});
    assert.equal((await request('/api/officer/state',{method:'PUT',cookie:officer,data:office})).status,200);
    assert.equal((await request('/api/student/drives/999/apply',{method:'POST',cookie:student})).status,422);
    const bad=(await request('/api/officer/state',{cookie:officer})).data;bad.state.drives[0].cgpa=11;assert.equal((await request('/api/officer/state',{method:'PUT',cookie:officer,data:bad})).status,400);
  });
  await t.test('profile edits require academic reverification and cannot change ownership',async()=>{
    const s=(await request('/api/student/state',{cookie:student})).data.student;
    const data={...s,cgpa:8.8,status:'Verified',student:1};assert.equal((await request('/api/student/profile',{method:'PATCH',cookie:student,data})).status,200);
    const changed=(await request('/api/student/state',{cookie:student})).data.student;assert.equal(changed.id,3);assert.equal(changed.status,'Pending');assert.equal(changed.cgpa,8.8);
    const office=(await request('/api/officer/state',{cookie:officer})).data;office.state.students.find(s=>s.id===3).status='Verified';office.state.applications.find(a=>a.student===3&&a.drive===2).stage='Interview';
    assert.equal((await request('/api/officer/state',{method:'PUT',cookie:officer,data:office})).status,200);
    const verified=(await request('/api/student/state',{cookie:student})).data;assert.equal(verified.student.status,'Verified');assert.equal(verified.applications.find(a=>a.drive===2).stage,'Interview');
  });
  let documentId;
  const pdf='%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF';
  await t.test('PDF documents persist with ownership checks and file validation',async()=>{
    const doc=await request('/api/student/documents',{method:'POST',cookie:student,data:{name:'resume.pdf',kind:'Resume',content:Buffer.from(pdf).toString('base64')}});assert.equal(doc.status,201);documentId=doc.data.id;
    assert.equal((await request('/api/student/documents',{method:'POST',cookie:student,data:{name:'bad.pdf',kind:'Resume',content:Buffer.from('not a pdf').toString('base64')}})).status,400);
    assert.equal((await request(`/api/student/documents/${documentId}`,{cookie:other,raw:true})).status,404);
    assert.equal((await request(`/api/student/documents/${documentId}`,{method:'DELETE',cookie:other})).status,404);
    const download=await request(`/api/student/documents/${documentId}`,{cookie:student,raw:true});assert.equal(download.status,200);assert.equal(download.data,pdf);assert.match(download.headers.get('content-disposition'),/attachment/);
  });
  await t.test('events, offer responses, placement policy, and notification reads',async()=>{
    assert.equal((await request('/api/student/events/1/register',{method:'POST',cookie:student})).data.registered,true);
    assert.ok((await request('/api/student/state',{cookie:student})).data.registrations.includes(1));
    assert.equal((await request('/api/student/offers/3/respond',{method:'POST',cookie:student,data:{status:'Accepted'}})).status,404);
    const office=(await request('/api/officer/state',{cookie:officer})).data;office.state.offers.push({id:900,student:3,company:'Accenture',role:'Engineer',ctc:8,status:'Offered'});assert.equal((await request('/api/officer/state',{method:'PUT',cookie:officer,data:office})).status,200);
    assert.equal((await request('/api/student/offers/900/respond',{method:'POST',cookie:student,data:{status:'Accepted'}})).status,200);
    assert.equal((await request('/api/student/offers/900/respond',{method:'POST',cookie:student,data:{status:'Declined'}})).status,409);
    const s=(await request('/api/student/state',{cookie:student})).data;assert.equal(s.student.placement,'Placed');assert.ok(s.drives.filter(d=>d.status==='Active').every(d=>!d.eligibility.eligible));
    const keys=s.notifications.map(n=>n.key);assert.equal((await request('/api/student/notifications/read',{method:'POST',cookie:student,data:{keys}})).status,200);assert.ok((await request('/api/student/state',{cookie:student})).data.notifications.every(n=>n.read));
  });
  await t.test('preparation sessions save answers, grade quizzes, and isolate progress',async()=>{
    const start=await request('/api/student/prep/start',{method:'POST',cookie:student,data:{kind:'aptitude'}});assert.equal(start.status,201);const id=start.data.id;assert.equal(start.data.questions[0].answer,undefined);
    assert.equal((await request(`/api/student/prep/${id}/answer`,{method:'POST',cookie:student,data:{questionId:'a1',answer:1}})).status,200);
    assert.equal((await request(`/api/student/prep/${id}`,{cookie:student})).data.answers.a1,1);
    assert.equal((await request(`/api/student/prep/${id}`,{cookie:other})).status,404);
    const result=await request(`/api/student/prep/${id}/finish`,{method:'POST',cookie:student,data:{}});assert.equal(result.data.score,1);assert.ok(result.data.review[0].explanation);
    assert.equal((await request(`/api/student/prep/${id}/answer`,{method:'POST',cookie:student,data:{questionId:'a1',answer:0}})).status,409);
    for(const kind of ['technical','hr','mock']){const session=(await request('/api/student/prep/start',{method:'POST',cookie:student,data:{kind}})).data;const question=session.questions[0];const answer=question.options?1:'During a team project I built a prototype. The result improved after I learned from feedback.';await request(`/api/student/prep/${session.id}/answer`,{method:'POST',cookie:student,data:{questionId:question.id,answer}});const review=(await request(`/api/student/prep/${session.id}/finish`,{method:'POST',cookie:student,data:{}})).data;assert.equal(review.status,'Completed');if(kind!=='technical'){assert.equal(review.score,null);assert.ok(review.review[0].feedback.note.includes('not AI'));}}
  });
  await t.test('coding drafts, submissions, lessons, and plans persist per student',async()=>{
    const quest='/api/student/quest',post=data=>request(quest,{method:'POST',cookie:student,data});
    const catalog=(await request(quest,{cookie:student})).data;assert.ok(catalog.problems.length>=276);assert.ok(catalog.problems.every(p=>p.tests===undefined&&p.solution===undefined));
    const code='function solve(numbers) { return numbers.filter(n=>n>0).reduce((a,b)=>a+b,0); }';
    const before=(await request(quest+'/problems/positive-total',{cookie:student})).data;assert.equal(before.solution,null);assert.ok(before.tests.every(x=>!x.hidden));
    const {tests}=(await request(quest+'/problems/positive-total/judge',{cookie:student})).data;assert.ok(tests.length>before.tests.length);
    assert.equal((await post({type:'attempt',problem:'positive-total',code,results:[{passed:true}]})).status,400);
    for(const data of [{type:'draft',problem:'positive-total',code},{type:'note',problem:'positive-total',body:'Keep a running total.'},{type:'bookmark',problem:'positive-total'},{type:'lesson',lesson:'arrays'},{type:'plan',days:14},{type:'attempt',problem:'positive-total',code,results:tests.map(()=>({passed:true}))}])assert.equal((await post(data)).status,200);
    const saved=(await request(quest,{cookie:student})).data.state;assert.ok(saved.solved.includes('positive-total'));assert.ok(saved.saved.includes('positive-total'));assert.ok(saved.lessons.includes('arrays'));assert.equal(saved.plan.days,14);assert.equal(saved.attempts[0].passed,true);assert.equal(saved.streak.days,1);
    const after=(await request(quest+'/problems/positive-total',{cookie:student})).data;assert.equal(after.drafts.javascript,code);assert.equal(after.note,'Keep a running total.');assert.match(after.solution,/function solve/);
    assert.equal((await request(quest+'/submissions/'+saved.attempts[0].id,{cookie:other})).status,404);assert.equal((await request(quest+'/problems/positive-total',{cookie:other})).data.note,'');
    const top=(await request(quest+'/leaderboard',{cookie:other})).data.rows;assert.equal(top[0].points,10);assert.equal(top[0].you,false);
  });
  await t.test('SQL practice is judged on the server and runaway queries are stopped',async()=>{
    const quest='/api/student/quest',submit=code=>request(quest,{method:'POST',cookie:student,data:{type:'attempt',problem:'sql-accepted-list',code}});
    const good="SELECT s.name, c.name, o.ctc FROM offers o JOIN students s ON s.id=o.student_id JOIN companies c ON c.id=o.company_id WHERE o.status='Accepted' ORDER BY s.name";
    const pass=(await submit(good)).data;assert.deepEqual(pass.results.map(r=>r.passed),[true,true]);
    assert.ok((await submit("SELECT 'Asha','Northwind',12.0 UNION ALL SELECT 'Bilal','Quanta',7.5 UNION ALL SELECT 'Chitra','Bluepeak',18.0")).data.results.map(r=>r.passed).join()==='true,false');
    for(const code of ["ATTACH 'x.db' AS x","DROP TABLE students","SELECT nope FROM students"])assert.ok((await submit(code)).data.results.every(r=>!r.passed&&r.error));
    const slow=await submit('WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT count(*) FROM n');assert.match(slow.data.results[0].error,/too long/);
  });
  await t.test('installed languages are judged on the server with separate drafts',async()=>{
    const quest='/api/student/quest',post=data=>request(quest,{method:'POST',cookie:student,data:{problem:'pair-budget',...data}});
    const have=(await request(quest,{cookie:student})).data.languages.filter(l=>l.available).map(l=>l.id);
    const {starters}=(await request(quest+'/problems/pair-budget',{cookie:student})).data;
    const bodies={python:['    return []\n','    seen = {}\n    for j, p in enumerate(prices):\n        if budget - p in seen:\n            return [seen[budget - p], j]\n        seen.setdefault(p, j)\n    return []\n'],java:['return new int[0];','Map<Integer,Integer> seen = new HashMap<>(); for (int j = 0; j < prices.length; j++) { Integer i = seen.get(budget - prices[j]); if (i != null) return new int[]{i, j}; seen.putIfAbsent(prices[j], j); } return new int[0];'],cpp:['return {};','unordered_map<int,int> seen; for (int j = 0; j < (int)prices.size(); j++) { auto f = seen.find(budget - prices[j]); if (f != seen.end()) return {f->second, j}; seen.emplace(prices[j], j); } return {};']};
    for(const [language,[from,to]] of Object.entries(bodies)){if(!have.includes(language)){t.diagnostic(language+' is not installed; skipped');continue;}
      const good=starters[language].replace(from,to);assert.notEqual(good,starters[language]);const r=await post({type:'attempt',language,code:good});assert.equal(r.status,200);assert.ok(r.data.results.every(x=>x.passed),language+JSON.stringify(r.data.results));
      const bad=await post({type:'run-code',language,code:'this is not code('});assert.ok(bad.data.results.every(x=>!x.passed&&x.error));
      if(language==='python'){assert.equal((await post({type:'run-code',language,code:good,args:[[1,2,3],5]})).data.results[0].actual,'1 2');assert.equal((await post({type:'run-code',language,code:good,args:['x',5]})).status,400);const loop=await post({type:'run-code',language,code:'while True: pass'});assert.match(loop.data.results[0].error,/5 seconds/);await post({type:'draft',language,code:good});assert.equal((await request(quest+'/problems/pair-budget',{cookie:student})).data.drafts.python,good);}}
    assert.equal((await post({type:'run-code',language:'cobol',code:'x'})).status,400);
    const tree=await request(quest,{method:'POST',cookie:student,data:{type:'run-code',problem:'tree-depth',language:'python',code:'x'}});assert.equal(tree.status,400);
  });
  await t.test('a low-level design keeps the student\'s work and opens the model answer only at the end',async()=>{
    const quest='/api/student/quest',url=quest+'/designs/parking-lot',get=async()=>(await request(url,{cookie:student})).data,post=data=>request(url,{method:'POST',cookie:student,data}),card=async()=>(await request(quest+'/designs',{cookie:student})).data.designs.find(d=>d.id==='parking-lot');
    const all=(await request(quest,{cookie:student})).data;assert.ok(!all.problems.some(p=>p.id.startsWith('lld-')));assert.equal(all.designs.first.length,5);assert.equal((await card()).status,'New');
    let p=await get();assert.equal(p.solution,null);assert.equal(p.answers,null);assert.deepEqual(p.hints,[]);assert.ok(!JSON.stringify(p).includes('HourlyPrice'));
    assert.equal((await post({type:'finish'})).status,422);assert.equal((await post({type:'hint'})).data.hints.length,1);assert.equal((await post({type:'ask'})).data.answers.length,4);assert.equal((await card()).status,'Started');
    const drawing={nodes:[{id:'n1',kind:'class',name:'Lot',body:'spots',x:10,y:20},{id:'n2',kind:'interface',name:'Price',body:'',x:200,y:20}],edges:[{from:'n1',to:'n2',kind:'uses'}]};
    assert.equal((await post({type:'save',notes:{Rules:'One vehicle on a spot',Other:'x'},drawing,seconds:65})).status,200);
    for(const bad of [{drawing:{nodes:drawing.nodes,edges:[{from:'n1',to:'n9',kind:'uses'}]}},{drawing:{nodes:Array(61).fill(drawing.nodes[0]),edges:[]}},{notes:{Rules:'x'.repeat(5001)}},{notes:{Rules:'lost'},round:'other'},{ticks:['<b>']}])assert.equal((await post({type:'save',...bad})).status,400);
    p=await get();assert.deepEqual(p.work.notes,{Rules:'One vehicle on a spot'});assert.deepEqual(p.work.drawing,drawing);assert.equal(p.work.seconds,65);
    p=(await post({type:'finish'})).data;assert.ok(p.solution.program.includes('HourlyPrice'));assert.equal((await card()).status,'Done');
    const id=p.codes.hard.id,problem=(await request(quest+'/problems/'+id,{cookie:student})).data;assert.deepEqual(Object.keys(problem.starters),['javascript']);assert.equal(problem.solution,null);
    const tests=(await request(`${quest}/problems/${id}/judge`,{cookie:student})).data.tests;assert.equal((await request(quest,{method:'POST',cookie:student,data:{type:'attempt',problem:id,code:p.solution.program,results:tests.map(()=>({passed:true}))}})).status,200);
    assert.equal((await card()).status,'Solved');assert.equal((await get()).attempts.length,1);assert.equal((await request(quest+'/designs/none',{cookie:student})).status,404);assert.equal((await request(url)).status,401);
  });
  await t.test('part 2 of a machine coding problem opens after part 1 and starts from the same program',async()=>{
    const quest='/api/student/quest',one='mc-badminton-score',two=one+'-2',post=data=>request(quest,{method:'POST',cookie:student,data}),state=async()=>(await request(quest,{cookie:student})).data,rank=async()=>(await request(quest+'/leaderboard',{cookie:student})).data.rows.find(r=>r.you);
    const list=(await state()).problems,item=list.find(p=>p.id===one);assert.equal(item.points,10);assert.equal(item.parts.length,2);assert.ok(!list.some(p=>p.id===two));
    assert.equal((await request(quest+'/problems/'+two,{cookie:student})).status,403);assert.equal((await request(quest+'/problems/'+two+'/judge',{cookie:student})).status,403);assert.equal((await post({type:'attempt',problem:two,code:'x',results:[]})).status,403);
    const p=(await request(quest+'/problems/'+one,{cookie:student})).data;assert.match(p.starters.java,/static class Match/);assert.equal(p.design,undefined);assert.equal(p.solution,null);assert.deepEqual(p.parts.map(x=>x.solved),[false,false]);
    const pass=async(id,code)=>{const {tests}=(await request(`${quest}/problems/${id}/judge`,{cookie:student})).data;return post({type:'attempt',problem:id,code,results:tests.map(()=>({passed:true}))});},before=await rank();
    assert.equal((await pass(one,'my program')).status,200);let s=(await state()).state;assert.ok(!s.solved.includes(one));assert.ok(s.begun.includes(one));assert.equal((await rank()).points,before.points+4);assert.equal((await rank()).solved,before.solved);
    const q=(await request(quest+'/problems/'+two,{cookie:student})).data;assert.equal(q.starters.javascript,'my program');assert.deepEqual(q.goesOn,['javascript']);assert.match(q.starters.python,/def score/);assert.equal(q.root,one);
    await post({type:'bookmark',problem:two});await pass(two,'better');s=(await state()).state;assert.ok(s.solved.includes(one)&&!s.solved.includes(two)&&!s.begun.includes(one));assert.ok(s.saved.includes(one));assert.equal((await rank()).points,before.points+10);assert.equal((await rank()).solved,before.solved+1);
  });
  await t.test('quiz questions hide the answer until solved',async()=>{
    const quest='/api/student/quest',post=data=>request(quest,{method:'POST',cookie:student,data}),list=(await request(quest,{cookie:student})).data.problems;
    for(const category of ['Computer science','Linux shell']){const id=list.find(p=>p.category===category).id,get=async()=>(await request(quest+'/problems/'+id,{cookie:student})).data;const q=await get();assert.equal(q.options.length,4);assert.equal(q.solution,null);assert.equal(q.tests.length,0);assert.equal((await request(quest+'/problems/'+id+'/judge',{cookie:student})).status,404);
      assert.equal((await post({type:'attempt',problem:id,answer:9})).status,400);assert.equal((await post({type:'attempt',problem:id,results:[{passed:true}]})).status,400);const got=[];for(let answer=0;answer<4;answer++)got.push((await post({type:'attempt',problem:id,answer})).data.results[0].passed);assert.equal(got.filter(Boolean).length,1);assert.ok((await get()).solution);}
  });
  await t.test('mock interviews are timed and count only solutions from the session',async()=>{
    const quest='/api/student/quest',post=data=>request(quest,{method:'POST',cookie:student,data});const m=(await post({type:'mock-start'})).data.state.mocks[0];assert.equal(m.problems.length,3);assert.equal(m.solved.length,0);assert.equal((await post({type:'mock-start'})).status,409);
    const {tests}=(await request(quest+'/problems/'+m.problems[0]+'/judge',{cookie:student})).data;await post({type:'attempt',problem:m.problems[0],code:'x',results:tests.map(()=>({passed:true}))});
    const done=(await post({type:'mock-finish',id:m.id})).data.state.mocks[0];assert.equal(done.finished,true);assert.deepEqual(done.solved,[m.problems[0]]);
    assert.equal((await request('/api/student/quest',{cookie:other})).data.state.attempts.length,0);
  });
  await t.test('four subject quests provide distinct catalogs and scoped progress',async()=>{
    for(const name of ['aptitude','communication','management','engineering']){
      const base='/api/student/subjects/'+name, catalog=(await request(base,{cookie:student})).data;assert.ok(catalog.items.length>=7);assert.equal(catalog.lessons.length,3);assert.ok(catalog.items.every(q=>q.answer===undefined&&q.guide===undefined));
      const question=catalog.items[0];assert.equal((await request(base+'/progress',{method:'POST',cookie:student,data:{type:'bookmark',item:question.id}})).status,200);assert.equal((await request(base+'/progress',{method:'POST',cookie:student,data:{type:'lesson',lesson:catalog.lessons[0].id}})).status,200);assert.equal((await request(base+'/progress',{method:'POST',cookie:student,data:{type:'plan',days:14}})).status,200);
      const saved=(await request(base,{cookie:student})).data;assert.ok(saved.progress.saved.includes(question.id));assert.equal(saved.progress.plan.days,14);assert.equal((await request(base,{cookie:other})).data.progress.saved.length,0);
    }
  });
  await t.test('aptitude sessions save answers and cursor, grade on the server, and reject tampering',async()=>{
    const base='/api/student/subjects/aptitude';const started=(await request(base+'/start',{method:'POST',cookie:student,data:{mode:'practice',topic:'Percentages'}})).data;assert.equal(started.questions.length,2);assert.equal(started.questions[0].answer,undefined);
    assert.equal((await request(base+'/sessions/'+started.id+'/answer',{method:'POST',cookie:student,data:{item:'a1',answer:1,cursor:1}})).status,200);
    const draft=(await request(base+'/sessions/'+started.id,{cookie:student})).data;assert.equal(draft.cursor,1);assert.equal(draft.answers.a1,1);assert.equal(draft.review,undefined);
    assert.equal((await request(base+'/sessions/'+started.id,{cookie:other})).status,404);
    assert.equal((await request(base+'/sessions/'+started.id+'/answer',{method:'POST',cookie:student,data:{item:'a1',answer:99}})).status,400);
    const done=(await request(base+'/sessions/'+started.id+'/finish',{method:'POST',cookie:student,data:{}})).data;assert.equal(done.score,1);assert.equal(done.total,2);assert.equal(done.review[1].answer,null);assert.ok(done.review[0].item.explanation);
    assert.equal((await request(base+'/sessions/'+started.id+'/answer',{method:'POST',cookie:student,data:{item:'a1',answer:0}})).status,409);
  });
  await t.test('communication recordings and self-review remain private without invented AI grades',async()=>{
    const base='/api/student/subjects/communication';const audio=await request(base+'/recordings',{method:'POST',cookie:student,data:{mime:'audio/webm',content:Buffer.from('demo audio transport fixture').toString('base64')}});assert.equal(audio.status,201);
    assert.equal((await request(base+'/recordings/'+audio.data.id,{cookie:other,raw:true})).status,404);
    const session=(await request(base+'/start',{method:'POST',cookie:student,data:{mode:'practice',item:'c1'}})).data;
    await request(base+'/sessions/'+session.id+'/answer',{method:'POST',cookie:student,data:{item:'c1',answer:{text:'I was adaptable when our team changed its plan. I helped create a smaller prototype and learned to prioritise.',recordingId:audio.data.id}}});
    const result=(await request(base+'/sessions/'+session.id+'/finish',{method:'POST',cookie:student,data:{}})).data;assert.equal(result.score,null);assert.equal(result.total,0);assert.ok(result.review[0].guide);assert.equal(result.review[0].answer.recordingId,audio.data.id);
    const reviewed=await request(base+'/sessions/'+session.id+'/self-review',{method:'POST',cookie:student,data:{item:'c1',note:'Use a clearer example next time.',checks:[true,true,false,true]}});assert.equal(reviewed.status,200);assert.equal(reviewed.data.selfReviews.c1.note,'Use a clearer example next time.');
  });
  await t.test('management arithmetic uses exact case figures and engineering targets use numeric tolerance',async()=>{
    for(const [name,id,answer,expected]of [['management','m-books',{text:'Test a smaller discount and compare contribution margin.',calcs:{revenue:'30000',before:'6800',after:'3800'}},3],['engineering','e-resistor',{text:'Current falls when resistance rises at fixed voltage.',calcs:{current:'2.01',power:'36.05'},params:{voltage:12,resistance:6}},2]]){
      const base='/api/student/subjects/'+name;const session=(await request(base+'/start',{method:'POST',cookie:student,data:{mode:'practice',item:id}})).data;assert.equal(session.questions[0].calculations[0].answer,undefined);
      assert.equal((await request(base+'/sessions/'+session.id+'/answer',{method:'POST',cookie:student,data:{item:id,answer}})).status,200);
      const result=(await request(base+'/sessions/'+session.id+'/finish',{method:'POST',cookie:student,data:{}})).data;assert.equal(result.arithmetic.correct,expected);assert.equal(result.score,null);assert.ok(result.review[0].guide);
    }
  });
  await t.test('timed mock deadlines are enforced even if the browser timer is bypassed',async()=>{
    const base='/api/student/subjects/aptitude';const session=(await request(base+'/start',{method:'POST',cookie:student,data:{mode:'mock'}})).data;assert.ok(session.deadline);
    const fixture=new DatabaseSync(database);fixture.prepare("UPDATE subject_sessions SET data=json_set(data,'$.deadline',?) WHERE id=?").run('2000-01-01T00:00:00.000Z',session.id);fixture.close();
    assert.equal((await request(base+'/sessions/'+session.id+'/answer',{method:'POST',cookie:student,data:{item:session.questions[0].id,answer:0}})).status,422);
    const done=await request(base+'/sessions/'+session.id+'/finish',{method:'POST',cookie:student,data:{}});assert.equal(done.status,200);assert.equal(done.data.score,0);
  });
  await t.test('database and sessions survive a server restart; logout revokes the session',async()=>{
    await stop();output='';await start();const s=await request('/api/student/state',{cookie:student});assert.equal(s.status,200);for(const name of ['aptitude','communication','management','engineering']){const quest=(await request('/api/student/subjects/'+name,{cookie:student})).data;assert.equal(quest.progress.plan.days,14);assert.ok(quest.sessions.some(s=>s.status==='Completed'));}assert.equal((await request('/api/student/quest',{cookie:student})).data.state.plan.days,14);assert.equal((await request('/api/student/prep',{cookie:student})).data.attempts.length,4);assert.equal(s.data.student.cgpa,8.8);assert.ok(s.data.saved.includes(2));assert.ok(s.data.documents.some(d=>d.id===documentId));assert.ok(s.data.registrations.includes(1));assert.equal(s.data.offers.find(o=>o.id===900).status,'Accepted');
    assert.equal((await request(`/api/student/documents/${documentId}`,{method:'DELETE',cookie:student})).status,200);
    assert.equal((await request('/api/logout?role=student',{method:'POST',cookie:student})).status,200);assert.equal((await request('/api/student/state',{cookie:student})).status,401);
  });
});
