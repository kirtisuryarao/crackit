import {fail,text,enumValue} from './validation.mjs';
import {loadLabs,paths as allPaths,stacks,validPath} from './lab-bank.mjs';
import {runLab,testLab,status} from './lab-runner.mjs';
import {streak} from './quest-server.mjs';
const builtIn=loadLabs(),busy=new Set();let labs=builtIn,byId=new Map(labs.map(l=>[l.id,l])),paths=allPaths,prepared=new WeakSet();
// The admin panel can hide labs, replace them or add new ones. `edits` holds {id,hidden,lab}; lab is null when only hidden.
export function setLabs(edits){
  const changed=new Map(edits.map(e=>[e.id,e])),known=new Set(builtIn.map(l=>l.id));
  labs=[...builtIn.map(l=>changed.get(l.id)?.lab||l),...edits.filter(e=>e.lab&&!known.has(e.id)).map(e=>e.lab)].filter(l=>!changed.get(l.id)?.hidden);
  byId=new Map(labs.map(l=>[l.id,l]));prepared=new WeakSet();
  paths=allPaths.map(p=>({...p,modules:p.modules.map(m=>({...m,labs:m.labs.filter(id=>byId.has(id))})).filter(m=>m.labs.length)})).filter(p=>p.modules.length);
}
const now=()=>new Date().toISOString(),limits={playgrounds:10,files:40,size:200000,total:1500000};
export const levels=[[0,'Starter'],[10,'Maker'],[50,'Builder'],[120,'Crafter'],[250,'Engineer'],[500,'Architect']];
function prepare(store){
  if(prepared.has(store))return;
  store.transaction(()=>{store.sql.prepare('UPDATE lab_labs SET active=0').run();const add=store.sql.prepare('INSERT INTO lab_labs VALUES(?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET title=excluded.title,track=excluded.track,language=excluded.language,difficulty=excluded.difficulty,active=1');for(const l of labs)add.run(l.id,l.title,l.track,l.language,l.difficulty);});
  prepared.add(store);
}
const nameOf=(store,id)=>{const parts=(store.one('students',id)?.name||'Student').split(' ');return parts[0]+(parts.length>1?' '+parts.at(-1)[0]+'.':'');};
// Every contest lab a student solved while the contest was open and after joining it, with the time of the first solve.
const contestSolves=`SELECT e.contest_id,e.student_id,r.lab_id,min(r.created_at) AS at FROM lab_contest_entries e JOIN lab_contests c ON c.id=e.contest_id JOIN lab_contest_labs cl ON cl.contest_id=c.id JOIN lab_runs r ON r.student_id=e.student_id AND r.lab_id=cl.lab_id AND r.passed=1 AND r.created_at>=c.starts_at AND r.created_at<=c.ends_at AND r.created_at>=e.joined_at GROUP BY e.contest_id,e.student_id,r.lab_id`;
const xpEvents=`SELECT student_id,min(created_at) AS at,10 AS xp,1 AS lab FROM lab_runs WHERE passed=1 GROUP BY student_id,lab_id UNION ALL SELECT student_id,at,20,0 FROM (${contestSolves})`;
function ranked(rows,same){let rank=0,last=null;return rows.map((r,i)=>{if(!last||!same(r,last))rank=i+1;last=r;return {...r,rank};});}
function since(period){
  if(period==='all')return '';const ist=new Date(Date.now()+19800000),start=Date.UTC(ist.getUTCFullYear(),ist.getUTCMonth(),period==='month'?1:period==='week'?ist.getUTCDate()-(ist.getUTCDay()+6)%7:ist.getUTCDate());
  return new Date(start-19800000).toISOString();
}
function board(store,student,period){
  const rows=store.sql.prepare(`SELECT student_id AS id,sum(xp) AS xp,sum(lab) AS labs,sum(1-lab) AS contest FROM (${xpEvents}) WHERE at>=? GROUP BY student_id ORDER BY xp DESC,labs DESC,student_id`).all(since(period));
  return ranked(rows,(a,b)=>a.xp===b.xp).map(({id,...r})=>({...r,name:nameOf(store,id),you:id===student})).filter((r,i)=>i<50||r.you);
}
function progress(sql,student){
  const p=sql.prepare(`SELECT coalesce(sum(xp),0) AS xp,coalesce(sum(lab),0) AS labs FROM (${xpEvents}) WHERE student_id=?`).get(student),i=levels.findLastIndex(([x])=>p.xp>=x),next=levels[i+1];
  return {...p,level:levels[i][1],from:levels[i][0],next:next?{name:next[1],at:next[0]}:null};
}
const phase=c=>{const t=now();return t<c.starts_at?'upcoming':t<=c.ends_at?'live':'ended';};
function contests(store,student){
  const {sql}=store,solves=sql.prepare(contestSolves).all();
  return sql.prepare('SELECT * FROM lab_contests ORDER BY starts_at DESC,id DESC LIMIT 100').all().map(c=>{
    const state=phase(c),ids=sql.prepare('SELECT lab_id FROM lab_contest_labs WHERE contest_id=? ORDER BY position').all(c.id).map(r=>r.lab_id),entries=sql.prepare('SELECT student_id FROM lab_contest_entries WHERE contest_id=?').all(c.id).map(r=>r.student_id),mine=solves.filter(s=>s.contest_id===c.id);
    const rows=entries.map(id=>{const own=mine.filter(s=>s.student_id===id);return {id,solved:own.length,last:own.map(s=>s.at).sort().at(-1)||''};}).sort((a,b)=>b.solved-a.solved||a.last.localeCompare(b.last)||a.id-b.id);
    const joined=entries.includes(student);
    return {id:c.id,title:c.title,about:c.about,startsAt:c.starts_at,endsAt:c.ends_at,state,joined,players:entries.length,labCount:ids.length,
      // Students see the labs once the contest has started.
      labs:student!==null&&state==='upcoming'?[]:ids.map(id=>({id,title:byId.get(id)?.title||id,difficulty:byId.get(id)?.difficulty||'',solved:mine.some(s=>s.student_id===student&&s.lab_id===id)})),
      rows:ranked(rows,(a,b)=>a.solved===b.solved&&a.last===b.last).map(({id,...r})=>({...r,name:nameOf(store,id),you:id===student})).filter((r,i)=>i<50||r.you)};
  });
}
function overview(store,student){
  const {sql}=store,opened=new Map(sql.prepare('SELECT lab_id,opened_at FROM lab_workspaces WHERE student_id=? AND lab_id IS NOT NULL').all(student).map(r=>[r.lab_id,r.opened_at])),best=new Map(sql.prepare('SELECT lab_id,max(passed) AS passed,max(passed_count) AS best,count(*) AS runs FROM lab_runs WHERE student_id=? GROUP BY lab_id').all(student).map(r=>[r.lab_id,r]));
  return {labs:labs.map(l=>({id:l.id,title:l.title,summary:l.summary,track:l.track,language:l.language,runtime:l.runtime,difficulty:l.difficulty,type:l.type,industry:l.industry,minutes:l.minutes,skills:l.skills,checks:l.checks.length,best:best.get(l.id)?.best||0,openedAt:opened.get(l.id)||null,status:best.get(l.id)?.passed?'Passed':opened.has(l.id)?'In progress':'Not started'})),
    paths,stacks:Object.entries(stacks).map(([id,s])=>({id,title:s.title,about:s.about,runtime:s.runtime})),limits,playgrounds:sql.prepare('SELECT id,name,stack,created_at AS createdAt,opened_at AS openedAt FROM lab_workspaces WHERE student_id=? AND stack IS NOT NULL ORDER BY opened_at DESC').all(student),contests:store.features?.contests===false?[]:contests(store,student),streak:streak(sql,student),progress:progress(sql,student)};
}
const getLab=id=>{const l=byId.get(id);if(!l)throw fail(404,'Lab not found.');return l;};
function workspace(sql,student,data){
  const w=data.playground?sql.prepare('SELECT * FROM lab_workspaces WHERE id=? AND student_id=? AND stack IS NOT NULL').get(Number(data.playground)||0,student):sql.prepare('SELECT * FROM lab_workspaces WHERE lab_id=? AND student_id=?').get(getLab(data.lab).id,student);
  if(!w)throw fail(404,data.playground?'Playground not found.':'Start the lab first.');
  const lab=w.lab_id?getLab(w.lab_id):null,base=lab||stacks[w.stack];if(!base)throw fail(404,'This playground type is no longer available.');
  return {w,lab,base,saved:sql.prepare('SELECT path,content,made FROM lab_files WHERE workspace_id=? ORDER BY path').all(w.id)};
}
const starterFiles=base=>Array.isArray(base.files)?base.files:Object.entries(base.files).map(([path,content])=>({path,content,readonly:false}));
// Given files that cannot be edited always come from the lab itself. They are first, then the student's files.
const filesOf=({lab,saved})=>{const locked=lab?lab.files.filter(f=>f.readonly):[],names=new Set(locked.map(f=>f.path));return [...saved.filter(f=>!names.has(f.path)).map(f=>({path:f.path,content:f.content,made:Boolean(f.made),readonly:Boolean(f.made)})),...locked.map(f=>({...f,made:false}))];};
function fill(sql,id,base){const add=sql.prepare('INSERT INTO lab_files VALUES(?,?,?,0,?)');for(const f of starterFiles(base))if(!f.readonly)add.run(id,f.path,f.content,now());}
function view(sql,student,space){
  const {w,lab,base}=space,last=lab&&sql.prepare('SELECT results,created_at AS at,passed FROM lab_runs WHERE student_id=? AND lab_id=? ORDER BY id DESC LIMIT 1').get(student,lab.id);
  return {started:Boolean(w),playground:lab?null:w.id,lab:lab?.id||null,name:lab?lab.title:w.name,stack:w?.stack||null,runtime:base.runtime,entry:base.entry,args:base.args||'',stdin:base.stdin||'',files:w?filesOf(space):starterFiles(base).map(f=>({...f,made:false})),
    given:starterFiles(base).map(f=>f.path),...(lab?{checks:lab.checks,brief:lab.brief,team:lab.team,minutes:lab.minutes,difficulty:lab.difficulty,type:lab.type,track:lab.track,language:lab.language,skills:lab.skills,tests:lab.runtime==='web'?lab.tests:null,last:last?{at:last.at,passed:Boolean(last.passed),results:JSON.parse(last.results)}:null,solution:solved(sql,student,lab)?lab.solution:null,passed:solved(sql,student,lab)}:{})};
}
const solved=(sql,student,lab)=>Boolean(sql.prepare('SELECT 1 FROM lab_runs WHERE student_id=? AND lab_id=? AND passed=1').get(student,lab.id));
function command(raw,runtime,base){
  const parts=[...String(raw??'').matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map(m=>m[1]??m[2]??m[3]);if(parts.length>40||String(raw).length>2000)throw fail(400,'That command is too long.');
  const entry=base.entry.replace(/\.java$/,'');if(!parts.length||parts[0]==='run')return parts.length>1?[entry,...parts.slice(1)]:[entry,...(base.args?base.args.split(' '):[])];
  const names={python:['python','python3','py'],'python-ds':['python','python3','py'],node:['node'],java:['java'],sql:['sql'],cpp:['./main','main'],go:['./main','main']}[runtime]||[];
  if(!names.includes(parts[0]))throw fail(400,`"${parts[0]}" is not available here. Use ${names[0]||'Run'}, or type help.`);
  if(['cpp','go'].includes(runtime))return [entry,...parts.slice(1)];
  if(parts.length<2)throw fail(400,`Add the name to start, for example: ${names[0]} ${entry}`);return parts.slice(1);
}
async function alone(student,work){if(busy.has(student))throw fail(429,'Another run is still going. Wait for it to finish.');busy.add(student);try{return await work();}finally{busy.delete(student);}}
function record(sql,student,lab,results){
  const count=results.filter(r=>r.passed).length,first=!solved(sql,student,lab)&&count===results.length,at=now();
  sql.prepare('INSERT INTO lab_runs(student_id,lab_id,passed,passed_count,total_count,results,created_at) VALUES(?,?,?,?,?,?,?)').run(student,lab.id,count===results.length?1:0,count,results.length,JSON.stringify(results),at);
  // Keep every pass, and only the newest 30 other runs of a lab.
  sql.prepare('DELETE FROM lab_runs WHERE student_id=? AND lab_id=? AND passed=0 AND id NOT IN (SELECT id FROM lab_runs WHERE student_id=? AND lab_id=? AND passed=0 ORDER BY id DESC LIMIT 30)').run(student,lab.id,student,lab.id);
  return {results,passed:count===results.length,first,at};
}
const localOff=store=>store.features?.localCode===false;
export async function handleLab(req,res,url,store,student,body,json){
  const {sql}=store;prepare(store);const path=url.pathname.replace('/api/student/lab','');let m;
  if(req.method==='GET'){
    if(path==='')return json(res,200,overview(store,student));
    if(path==='/tools'){const s=await status();return json(res,200,localOff(store)?{...Object.fromEntries(Object.keys(s).map(k=>[k,false])),web:true}:s);}
    if(path==='/leaderboard')return json(res,200,{rows:board(store,student,enumValue(url.searchParams.get('period')||'all',['all','month','week','today'],'period'))});
    if(m=path.match(/^\/labs\/([a-z0-9-]+)$/)){const lab=getLab(m[1]),w=sql.prepare('SELECT * FROM lab_workspaces WHERE lab_id=? AND student_id=?').get(lab.id,student);if(w)sql.prepare('UPDATE lab_workspaces SET opened_at=? WHERE id=?').run(now(),w.id);return json(res,200,view(sql,student,w?workspace(sql,student,{lab:lab.id}):{w:null,lab,base:lab,saved:[]}));}
    if(m=path.match(/^\/playgrounds\/(\d+)$/)){const space=workspace(sql,student,{playground:m[1]});sql.prepare('UPDATE lab_workspaces SET opened_at=? WHERE id=?').run(now(),space.w.id);return json(res,200,view(sql,student,space));}
    throw fail(404,'Page not found.');
  }
  if(req.method!=='POST'||path!=='')throw fail(405,'Method not allowed.');
  const data=await body(req);
  if(data.type==='start'){
    const lab=getLab(data.lab);store.transaction(()=>{const r=sql.prepare('INSERT OR IGNORE INTO lab_workspaces(student_id,lab_id,name,stack,created_at,opened_at) VALUES(?,?,?,NULL,?,?)').run(student,lab.id,lab.title,now(),now());if(r.changes)fill(sql,Number(r.lastInsertRowid),lab);});
    return json(res,200,view(sql,student,workspace(sql,student,data)));
  }
  if(data.type==='playground-create'){
    const base=stacks[data.stack];if(!base||!Object.hasOwn(stacks,data.stack))throw fail(400,'Choose a playground type.');const name=text(data.name||base.title+' playground','Name',60);let id;
    store.transaction(()=>{if(sql.prepare('SELECT count(*) AS n FROM lab_workspaces WHERE student_id=? AND stack IS NOT NULL').get(student).n>=limits.playgrounds)throw fail(409,`You have ${limits.playgrounds} playgrounds. Delete one to make another.`);id=Number(sql.prepare('INSERT INTO lab_workspaces(student_id,lab_id,name,stack,created_at,opened_at) VALUES(?,NULL,?,?,?,?)').run(student,name,data.stack,now(),now()).lastInsertRowid);fill(sql,id,base);});
    return json(res,201,{id});
  }
  if(data.type==='join'){
    if(store.features?.contests===false)throw fail(403,'Contests are turned off for your college.');
    const c=sql.prepare('SELECT * FROM lab_contests WHERE id=?').get(Number(data.contest)||0);if(!c)throw fail(404,'Contest not found.');if(phase(c)==='ended')throw fail(409,'This contest has ended.');
    sql.prepare('INSERT OR IGNORE INTO lab_contest_entries VALUES(?,?,?)').run(c.id,student,now());return json(res,200,{ok:true});
  }
  const space=workspace(sql,student,data),{w,lab,base,saved}=space,locked=new Set(lab?lab.files.filter(f=>f.readonly).map(f=>f.path):[]);
  const goodPath=p=>{if(!validPath(p))throw fail(400,'Use letters, digits, dots, dashes and folders in the file name, such as notes.txt or lib/tools.py.');return p;};
  const free=(p,own)=>{const low=p.toLowerCase();if([...locked,...saved.map(f=>f.path)].some(o=>o!==own&&(o.toLowerCase()===low||o.toLowerCase().startsWith(low+'/')||low.startsWith(o.toLowerCase()+'/'))))throw fail(409,'That name is already used.');return p;};
  const mine=p=>{const f=saved.find(f=>f.path===p&&!f.made);if(!f)throw fail(locked.has(p)?403:404,locked.has(p)?'This file is part of the lab and cannot be changed.':'File not found.');return f;};
  if(data.type==='save'){
    const f=mine(data.path);if(typeof data.content!=='string'||data.content.length>limits.size)throw fail(413,'A file can hold up to 200,000 characters.');if(saved.reduce((n,x)=>n+x.content.length,0)-f.content.length+data.content.length>limits.total)throw fail(413,'This workspace is full.');
    sql.prepare('UPDATE lab_files SET content=?,updated_at=? WHERE workspace_id=? AND path=?').run(data.content,now(),w.id,f.path);return json(res,200,{ok:true});
  }
  if(data.type==='new-file'){if(saved.length>=limits.files)throw fail(409,`A workspace can hold ${limits.files} files.`);sql.prepare("INSERT INTO lab_files VALUES(?,?,'',0,?)").run(w.id,free(goodPath(data.path)),now());return json(res,201,{ok:true});}
  if(data.type==='rename-file'||data.type==='delete-file'){
    const f=mine(data.path);if(starterFiles(base).some(s=>s.path===f.path)&&(lab||f.path===base.entry))throw fail(409,lab?'The lab needs this file, so its name has to stay.':'The playground starts with this file, so its name has to stay.');
    if(data.type==='delete-file')sql.prepare('DELETE FROM lab_files WHERE workspace_id=? AND path=?').run(w.id,f.path);else sql.prepare('UPDATE lab_files SET path=?,updated_at=? WHERE workspace_id=? AND path=?').run(free(goodPath(data.to),f.path),now(),w.id,f.path);
    return json(res,200,{ok:true});
  }
  if(data.type==='clear-made'){sql.prepare('DELETE FROM lab_files WHERE workspace_id=? AND made=1').run(w.id);return json(res,200,{ok:true});}
  if(data.type==='reset'){store.transaction(()=>{sql.prepare('DELETE FROM lab_files WHERE workspace_id=?').run(w.id);fill(sql,w.id,base);});return json(res,200,view(sql,student,workspace(sql,student,data)));}
  if(data.type==='playground-rename'||data.type==='playground-delete'){
    if(lab)throw fail(400,'This is not a playground.');if(data.type==='playground-delete')sql.prepare('DELETE FROM lab_workspaces WHERE id=?').run(w.id);else sql.prepare('UPDATE lab_workspaces SET name=? WHERE id=?').run(text(data.name,'Name',60),w.id);return json(res,200,{ok:true});
  }
  if(['run','test'].includes(data.type)&&base.runtime!=='web'&&localOff(store))throw fail(403,'Running code is turned off for your college. Web page labs still work.');
  if(data.type==='run'){
    if(base.runtime==='web')throw fail(400,'Pages run in your browser.');const input=typeof data.input==='string'?data.input.slice(0,100000):'',args=command(data.command,base.runtime,base);
    const r=await alone(student,()=>runLab({runtime:base.runtime,files:filesOf(space),args,input}));
    store.transaction(()=>{const put=sql.prepare('INSERT INTO lab_files VALUES(?,?,?,1,?) ON CONFLICT(workspace_id,path) DO UPDATE SET content=excluded.content,updated_at=excluded.updated_at WHERE made=1');
      // The workspace may have been deleted or changed while the program ran.
      if(sql.prepare('SELECT 1 FROM lab_workspaces WHERE id=?').get(w.id))for(const f of r.made)if(validPath(f.path))put.run(w.id,f.path,f.content,now());});
    const files=filesOf(workspace(sql,student,data)).filter(f=>f.made);return json(res,200,{code:r.code,out:r.out,err:r.err,ms:r.ms,made:files,changed:r.made.map(f=>f.path)});
  }
  if(data.type==='test'){
    if(!lab)throw fail(400,'Playgrounds have no checks.');
    if(lab.runtime==='web'){
      // Pages are checked in the student's browser, so only the shape of the result can be verified here.
      if(!Array.isArray(data.results)||data.results.length!==lab.checks.length)throw fail(400,'Invalid results.');
      return json(res,200,{...record(sql,student,lab,lab.checks.map((name,i)=>{const r=data.results[i];if(!r||r.name!==name)throw fail(400,'Invalid results.');return {name,passed:r.passed===true,...(r.passed===true?{}:{message:String(r.message||'This check failed.').slice(0,2000)})};})),solution:solved(sql,student,lab)?lab.solution:null});
    }
    const r=await alone(student,()=>testLab(lab,filesOf(space).filter(f=>!f.made)));
    // A missing compiler or package is not the student's mistake, so it is not saved as an attempt.
    if(r.blocked)return json(res,200,{blocked:true,results:r.results,passed:false});
    return json(res,200,{...record(sql,student,lab,r.results),output:r.output||'',solution:solved(sql,student,lab)?lab.solution:null});
  }
  throw fail(400,'Unknown action.');
}
export async function handleContests(req,res,url,store,body,json){
  const {sql}=store;prepare(store);const id=url.pathname.match(/^\/api\/officer\/contests\/(\d+)$/)?.[1];
  if(req.method==='GET'&&!id)return json(res,200,{contests:contests(store,null),labs:labs.map(l=>({id:l.id,title:l.title,track:l.track,language:l.language,difficulty:l.difficulty,minutes:l.minutes}))});
  if(req.method==='POST'&&!id){
    const data=await body(req),title=text(data.title,'Title',100),about=text(data.about,'Description',600,true),starts=Date.parse(data.startsAt),ends=Date.parse(data.endsAt);
    if(!Number.isFinite(starts)||!Number.isFinite(ends))throw fail(400,'Enter a start and an end.');if(ends<=starts)throw fail(400,'The end must be after the start.');if(ends<=Date.now())throw fail(400,'The end must be in the future.');if(ends-starts>31*86400000)throw fail(400,'A contest can last up to 31 days.');
    if(!Array.isArray(data.labs)||!data.labs.length||data.labs.length>10||new Set(data.labs).size!==data.labs.length||!data.labs.every(l=>byId.has(l)))throw fail(400,'Choose 1 to 10 labs.');let made;
    store.transaction(()=>{made=Number(sql.prepare('INSERT INTO lab_contests(title,about,starts_at,ends_at,created_at) VALUES(?,?,?,?,?)').run(title,about,new Date(starts).toISOString(),new Date(ends).toISOString(),now()).lastInsertRowid);data.labs.forEach((l,i)=>sql.prepare('INSERT INTO lab_contest_labs VALUES(?,?,?)').run(made,l,i));});
    return json(res,201,{id:made});
  }
  if(req.method==='DELETE'&&id){if(!sql.prepare('DELETE FROM lab_contests WHERE id=?').run(Number(id)).changes)throw fail(404,'Contest not found.');return json(res,200,{ok:true});}
  throw fail(405,'Method not allowed.');
}
