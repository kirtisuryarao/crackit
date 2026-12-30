import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {lessons} from './quest-data.mjs';
import {sqlSchema,sqlDatasets} from './quest-bank.mjs';
import {prepareQuest} from './quest-store.mjs';
import {handleDesign,listDesigns} from './lld-server.mjs';
import {designStarters} from './quest-design.mjs';
import {languages,shape,starters,describe,toInput,toOutput,tidy} from './quest-languages.mjs';
import {enabled,tools,runCode} from './quest-code-runner.mjs';
import {fail,text} from './validation.mjs';
const runner=fileURLToPath(new URL('./quest-sql-runner.mjs',import.meta.url)),running=new Set(),prepared=new WeakSet();
const now=()=>new Date().toISOString(),day=ms=>new Date(ms+330*60000).toISOString().slice(0,10);
export function runSql(query,sets){
  const clean=query.replace(/^(\s|--[^\n]*(\n|$)|\/\*[\s\S]*?\*\/)+/,'');
  if(!/^(select|with)\b/i.test(clean))return Promise.resolve(sets.map(()=>({error:'Write a single SELECT statement. It may start with WITH.'})));
  return new Promise((resolve,reject)=>{
    const child=execFile(process.execPath,['--no-warnings',runner],{timeout:4000,killSignal:'SIGKILL',maxBuffer:4*1024*1024,windowsHide:true,env:{SystemRoot:process.env.SystemRoot||''}},(error,stdout)=>{
      if(error?.killed)return resolve(sets.map(()=>({error:'The query took too long and was stopped.'})));
      if(error)return reject(error);
      try{resolve(JSON.parse(stdout));}catch(e){reject(e);}
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(JSON.stringify({schema:sqlSchema,datasets:sets.map(s=>sqlDatasets[s]),query:clean}));
  });
}
async function judgeSql(problem,query,tests){
  const sets=tests.map(t=>t.args[0]),[mine,wanted]=await Promise.all([runSql(query,sets),runSql(problem.solution,sets)]);
  return tests.map((t,i)=>({passed:!mine[i].error&&JSON.stringify(mine[i].rows)===JSON.stringify(wanted[i].rows),hidden:t.hidden,error:mine[i].error||'',table:t.hidden?undefined:mine[i],expectedTable:t.hidden?undefined:wanted[i]}));
}
// Runs code in a language installed on this computer. Hidden cases never include their output.
async function judgeCode(problem,tests,language,code,own){
  const s=shape(problem.starter,tests);if(!s)throw fail(400,'This problem can only be solved in JavaScript.');
  const inputs=own?[toInput(s,own)]:tests.map(t=>toInput(s,t.args)),out=await runCode(language,code,inputs);
  if(!out)throw fail(422,'This language is not installed on this computer.');
  if(own)return [{passed:true,error:out[0].error||'',actual:out[0].output===undefined?undefined:tidy(out[0].output).slice(0,2000)}];
  return tests.map((t,i)=>{const got=out[i].output===undefined?null:tidy(out[i].output);return {passed:got!==null&&got===tidy(toOutput(s.returns,t.expected)),hidden:t.hidden,error:out[i].error||'',actual:got===null||t.hidden?undefined:got.slice(0,2000)};});
}
export function streak(sql,student){
  const days=new Set([...sql.prepare('SELECT created_at AS at FROM quest_submissions WHERE student_id=?').all(student),...sql.prepare('SELECT done_at AS at FROM quest_lessons_done WHERE student_id=?').all(student),...sql.prepare('SELECT created_at AS at FROM lab_runs WHERE student_id=?').all(student),...sql.prepare('SELECT finished_at AS at FROM design_work WHERE student_id=? AND finished_at IS NOT NULL').all(student)].map(r=>day(Date.parse(r.at))));
  const today=Date.now(),length=start=>{let n=0;while(days.has(day(start-n*86400000)))n++;return n;};
  return {days:length(today)||length(today-86400000),today:days.has(day(today)),week:Array.from({length:7},(_,i)=>{const date=day(today-(6-i)*86400000);return {date,active:days.has(date)};})};
}
function mocks(sql,student){
  return sql.prepare('SELECT * FROM quest_mocks WHERE student_id=? ORDER BY id DESC LIMIT 30').all(student).map(m=>{
    const problems=JSON.parse(m.problems),end=m.finished_at&&m.finished_at<m.deadline?m.finished_at:m.deadline;
    const solved=problems.filter(p=>sql.prepare('SELECT 1 FROM quest_submissions WHERE student_id=? AND problem_id=? AND passed=1 AND created_at>=? AND created_at<=?').get(student,p,m.started_at,end));
    return {id:m.id,problems,solved,startedAt:m.started_at,deadline:m.deadline,finished:Boolean(m.finished_at)||now()>m.deadline};
  });
}
// A problem in parts counts as solved when its last part is. Students see one problem, so ids of later parts map to the first.
const isLast="NOT EXISTS (SELECT 1 FROM quest_problems n WHERE n.part_of=p.id AND n.active=1)";
function getState(sql,student){
  const mine="SELECT DISTINCT CASE WHEN p.part_of='' THEN p.id ELSE p.part_of END AS id FROM quest_problems p WHERE p.id IN ";
  const plan=sql.prepare('SELECT days,created_at AS createdAt,tasks FROM quest_plans WHERE student_id=?').get(student);
  return {
    drafts:sql.prepare(mine+'(SELECT problem_id FROM quest_drafts WHERE student_id=? UNION SELECT problem_id FROM quest_code_drafts WHERE student_id=?)').all(student,student).map(r=>r.id),
    solved:sql.prepare(`${mine}(SELECT problem_id FROM quest_submissions WHERE student_id=? AND passed=1) AND ${isLast}`).all(student).map(r=>r.id),
    begun:sql.prepare(`SELECT DISTINCT p.id FROM quest_problems p JOIN quest_submissions s ON s.problem_id=p.id AND s.passed=1 WHERE s.student_id=? AND NOT ${isLast}`).all(student).map(r=>r.id).filter(id=>!sql.prepare('SELECT 1 FROM quest_submissions s JOIN quest_problems p ON p.id=s.problem_id WHERE s.student_id=? AND s.passed=1 AND p.part_of=?').get(student,id)),
    attempts:sql.prepare('SELECT id,problem_id AS problem,language,passed,passed_count AS passedCount,total_count AS total,created_at AS at FROM quest_submissions WHERE student_id=? ORDER BY id DESC LIMIT 100').all(student).map(a=>({...a,passed:Boolean(a.passed)})),
    submissions:sql.prepare('SELECT count(*) AS n FROM quest_submissions WHERE student_id=?').get(student).n,
    lessons:sql.prepare('SELECT lesson_id AS id FROM quest_lessons_done WHERE student_id=?').all(student).map(r=>r.id),
    saved:sql.prepare('SELECT problem_id AS id FROM quest_saved WHERE student_id=?').all(student).map(r=>r.id),
    plan:plan?{...plan,tasks:JSON.parse(plan.tasks)}:null,streak:streak(sql,student),mocks:mocks(sql,student),today:day(Date.now()),serverNow:now()
  };
}
function leaderboard(store,student){
  const rows=store.sql.prepare(`SELECT s.student_id AS id,sum(p.points) AS points,sum(${isLast}) AS solved FROM (SELECT DISTINCT student_id,problem_id FROM quest_submissions WHERE passed=1) s JOIN quest_problems p ON p.id=s.problem_id GROUP BY s.student_id ORDER BY points DESC,solved DESC,s.student_id`).all();
  let rank=0,last=null;
  // Classmates appear as first name and initial only.
  return rows.map((r,i)=>{if(r.points!==last){rank=i+1;last=r.points;}const parts=(store.one('students',r.id)?.name||'Student').split(' ');return {rank,name:parts[0]+(parts.length>1?' '+parts.at(-1)[0]+'.':''),points:r.points,solved:r.solved,you:r.id===student};}).filter((r,i)=>i<50||r.you);
}
const catalog=sql=>{
  // The programs of low-level design problems are listed in the System design tab instead.
  const rows=sql.prepare("SELECT id,category,language,title,topic,level,points,minutes,part_of FROM quest_problems WHERE active=1 AND category<>'Low-level design' ORDER BY position,id").all();
  return rows.filter(p=>!p.part_of).map(({part_of,...p})=>{const all=[p,...rows.filter(x=>x.part_of===p.id)];return all.length===1?p:{...p,points:all.reduce((n,x)=>n+x.points,0),minutes:all.reduce((n,x)=>n+x.minutes,0),parts:all.map(x=>({id:x.id,points:x.points}))};});
};
export async function handleQuest(req,res,url,store,student,body,json){
  const {sql}=store;if(!prepared.has(store)){prepareQuest(store);prepared.add(store);}store.syncBank?.();const localOn=enabled&&store.features?.localCode!==false;
  const path=url.pathname.replace('/api/student/quest','');
  const passed=id=>Boolean(sql.prepare('SELECT 1 FROM quest_submissions WHERE student_id=? AND problem_id=? AND passed=1').get(student,id));
  const find=id=>{const p=typeof id==='string'&&sql.prepare('SELECT * FROM quest_problems WHERE id=? AND active=1').get(id);if(!p)throw fail(404,'Problem not found.');if(p.part_of&&!passed(p.part_of))throw fail(403,'Pass part 1 first. Then this part opens.');return p;};
  const testsOf=id=>sql.prepare('SELECT args,expected,hidden FROM quest_tests WHERE problem_id=? ORDER BY position').all(id).map(t=>({args:JSON.parse(t.args),expected:t.expected===null?undefined:JSON.parse(t.expected),hidden:Boolean(t.hidden)}));
  if(req.method==='GET'){
    if(path===''){const have=localOn?await tools():{};return json(res,200,{languages:languages.map(l=>({...l,available:l.id==='javascript'||Boolean(have[l.id])})),localCode:localOn,problems:catalog(sql),lessons,designs:listDesigns(sql,student),state:getState(sql,student)});}
    if(path==='/designs'||path.startsWith('/designs/'))return handleDesign(req,res,path,sql,student,body,json);
    if(path==='/leaderboard')return json(res,200,{rows:leaderboard(store,student)});
    let m=path.match(/^\/problems\/([a-z0-9-]+)(\/judge)?$/);
    if(m){const p=find(m[1]),tests=testsOf(p.id);
      // JavaScript runs in the student's browser, so Submit has to fetch the remaining cases.
      if(m[2]){if(p.language!=='javascript')throw fail(404,'Problem not found.');return json(res,200,{tests});}
      const solved=passed(p.id),root=p.part_of||p.id;
      const {solution,source,active,position,design,part_of,...safe}=p,s=p.language==='javascript'?shape(p.starter,tests):null;
      // The next part starts from the student's own program for the part before.
      const own=part_of?Object.fromEntries(sql.prepare('SELECT language,code FROM quest_submissions WHERE student_id=? AND problem_id=? AND passed=1 ORDER BY id').all(student,part_of).map(x=>[x.language,x.code])):{};
      return json(res,200,{...safe,solved,root,parts:design?sql.prepare('SELECT id FROM quest_problems WHERE active=1 AND (id=? OR part_of=?) ORDER BY position').all(root,root).map(x=>({id:x.id,solved:passed(x.id)})):[],solution:solved?solution:null,hiddenCount:tests.filter(t=>t.hidden).length,tests:p.language==='javascript'?tests.filter(t=>!t.hidden):[],options:p.language==='quiz'?tests[0].args:undefined,dataset:p.language==='sql'?{schema:sqlSchema,data:sqlDatasets.a}:null,
        starters:{[p.language]:p.starter,...design?designStarters(design):starters(s),...own},goesOn:Object.keys(own),inputFormat:s?describe(s):[],drafts:{...Object.fromEntries(sql.prepare('SELECT language,code FROM quest_code_drafts WHERE student_id=? AND problem_id=?').all(student,p.id).map(d=>[d.language,d.code])),...Object.fromEntries(sql.prepare('SELECT code FROM quest_drafts WHERE student_id=? AND problem_id=?').all(student,p.id).map(d=>[p.language,d.code]))},note:sql.prepare('SELECT body FROM quest_notes WHERE student_id=? AND problem_id=?').get(student,p.id)?.body||'',
        submissions:sql.prepare('SELECT id,language,passed,passed_count AS passedCount,total_count AS total,created_at AS at FROM quest_submissions WHERE student_id=? AND problem_id=? ORDER BY id DESC LIMIT 20').all(student,p.id)});}
    m=path.match(/^\/submissions\/(\d+)$/);
    if(m){const a=sql.prepare('SELECT id,problem_id AS problem,language,code,results,created_at AS at FROM quest_submissions WHERE id=? AND student_id=?').get(Number(m[1]),student);if(!a)throw fail(404,'Submission not found.');return json(res,200,{...a,results:JSON.parse(a.results)});}
    throw fail(404,'Endpoint not found.');
  }
  if(req.method==='POST'&&path.startsWith('/designs/'))return handleDesign(req,res,path,sql,student,body,json);
  if(req.method!=='POST'||path!=='')throw fail(405,'Method not allowed.');
  const action=await body(req),needsProblem=['draft','attempt','bookmark','note','run-sql','run-code'].includes(action.type),problem=needsProblem?find(action.problem):null;
  const code=()=>{if(typeof action.code!=='string'||action.code.length>40000)throw fail(400,'Code must be under 40,000 characters.');return action.code;};
  const language=problem&&problem.language!=='javascript'?problem.language:action.language||'javascript';if(problem?.language==='javascript'&&!languages.some(l=>l.id===language))throw fail(400,'Unknown language.');
  const local=!['sql','quiz','javascript'].includes(language);
  if(local&&!localOn&&action.type!=='draft')throw fail(403,'Running this language is turned off for your college.');
  const draft=value=>local?sql.prepare('INSERT INTO quest_code_drafts VALUES(?,?,?,?,?) ON CONFLICT(student_id,problem_id,language) DO UPDATE SET code=excluded.code,updated_at=excluded.updated_at').run(student,problem.id,language,value,now()):sql.prepare('INSERT INTO quest_drafts VALUES(?,?,?,?) ON CONFLICT(student_id,problem_id) DO UPDATE SET code=excluded.code,updated_at=excluded.updated_at').run(student,problem.id,value,now());
  const queue=async work=>{if(running.has(student))throw fail(429,'Your previous run has not finished yet.');running.add(student);try{return await work();}finally{running.delete(student);}};
  let extra={};
  if(problem?.language==='quiz'&&['draft','run-sql','run-code'].includes(action.type))throw fail(400,'This question has answers to choose from.');
  if(action.type==='draft')draft(code());
  else if(action.type==='run-sql'){if(problem.language!=='sql')throw fail(400,'This is not an SQL problem.');const value=code();draft(value);return json(res,200,{results:await queue(()=>judgeSql(problem,value,testsOf(problem.id).filter(t=>!t.hidden)))});}
  else if(action.type==='run-code'){if(!local)throw fail(400,'This language runs in the browser.');const value=code();draft(value);return json(res,200,{results:await queue(()=>judgeCode(problem,testsOf(problem.id).filter(t=>action.args||!t.hidden),language,value,action.args))});}
  else if(action.type==='attempt'){
    const tests=testsOf(problem.id),quiz=problem.language==='quiz';let results;
    if(quiz&&!(Number.isInteger(action.answer)&&action.answer>=0&&action.answer<tests[0].args.length))throw fail(400,'Choose one of the answers.');
    const value=quiz?tests[0].args[action.answer]:code();
    if(quiz)results=[{passed:action.answer===tests[0].expected}];
    else if(problem.language==='sql')results=await queue(()=>judgeSql(problem,value,tests));
    else if(local)results=await queue(()=>judgeCode(problem,tests,language,value));
    else{if(!Array.isArray(action.results)||action.results.length!==tests.length||!action.results.every(r=>r&&typeof r.passed==='boolean'))throw fail(400,'Invalid practice test results.');results=action.results.map((r,i)=>({passed:r.passed,hidden:tests[i].hidden,error:String(r.error||'').slice(0,500),actual:r.actual===undefined?undefined:String(r.actual).slice(0,2000)}));}
    const passed=results.filter(r=>r.passed).length;
    store.transaction(()=>{if(!quiz)draft(value);const r=sql.prepare('INSERT INTO quest_submissions(student_id,problem_id,language,code,passed,passed_count,total_count,results,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(student,problem.id,language,value,passed===results.length?1:0,passed,results.length,JSON.stringify(results),now());extra={results,submission:Number(r.lastInsertRowid)};});
  }
  else if(action.type==='bookmark'){const id=problem.part_of||problem.id;if(!sql.prepare('DELETE FROM quest_saved WHERE student_id=? AND problem_id=?').run(student,id).changes)sql.prepare('INSERT INTO quest_saved VALUES(?,?)').run(student,id);}
  else if(action.type==='note'){const value=text(action.body,'Note',5000,true);if(value)sql.prepare('INSERT INTO quest_notes VALUES(?,?,?,?) ON CONFLICT(student_id,problem_id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at').run(student,problem.id,value,now());else sql.prepare('DELETE FROM quest_notes WHERE student_id=? AND problem_id=?').run(student,problem.id);}
  else if(action.type==='lesson'){if(!lessons.some(l=>l.id===action.lesson))throw fail(400,'Lesson not found.');sql.prepare('INSERT OR IGNORE INTO quest_lessons_done VALUES(?,?,?)').run(student,action.lesson,now());}
  else if(action.type==='plan'){
    const days=Number(action.days);if(![7,14,21].includes(days))throw fail(400,'Choose 7, 14 or 21 days.');const focus=typeof action.focus==='string'?action.focus:'All';
    const order={Easy:0,Medium:1,Hard:2},done=new Set(getState(sql,student).solved),pool=sql.prepare("SELECT id,category,level,position FROM quest_problems WHERE active=1 AND part_of='' AND category<>'Low-level design'").all().filter(p=>!done.has(p.id)&&(focus==='All'||p.category===focus)).sort((a,b)=>order[a.level]-order[b.level]||a.position-b.position).slice(0,days*3);
    if(!pool.length)throw fail(422,'You have solved every problem in this area.');
    const tasks=pool.map((p,i)=>({problem:p.id,date:day(Date.now()+Math.floor(i*days/pool.length)*86400000)}));
    sql.prepare('INSERT INTO quest_plans VALUES(?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET days=excluded.days,created_at=excluded.created_at,tasks=excluded.tasks').run(student,days,now(),JSON.stringify(tasks));
  }
  else if(action.type==='mock-start'){
    if(mocks(sql,student).some(m=>!m.finished))throw fail(409,'Finish your current mock interview first.');
    const done=new Set(getState(sql,student).solved),pick=(level,n)=>{const all=sql.prepare("SELECT id FROM quest_problems WHERE active=1 AND category='DSA' AND level=? ORDER BY random()").all(level).map(r=>r.id);return [...all.filter(id=>!done.has(id)),...all.filter(id=>done.has(id))].slice(0,n);};
    const set=[...pick('Easy',1),...pick('Medium',2)],start=Date.now();sql.prepare('INSERT INTO quest_mocks(student_id,problems,started_at,deadline) VALUES(?,?,?,?)').run(student,JSON.stringify(set),new Date(start).toISOString(),new Date(start+60*60000).toISOString());
  }
  else if(action.type==='mock-finish')sql.prepare('UPDATE quest_mocks SET finished_at=? WHERE student_id=? AND finished_at IS NULL AND id=?').run(now(),student,Number(action.id)||0);
  else throw fail(400,'Unknown action.');
  return json(res,200,{...extra,state:getState(sql,student)});
}
