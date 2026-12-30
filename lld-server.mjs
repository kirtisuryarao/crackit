// Low-level design: the list of problems and each student's own work (notes, class drawing, hints, self-check).
import {lldBank,NOTES} from './quest-bank-lld.mjs';
import {fail} from './validation.mjs';
const now=()=>new Date().toISOString(),bank=new Map(lldBank.map(p=>[p.id,p]));
const LINKS=['has','uses','implements','extends'],KINDS=['class','abstract','interface','enum','text'];
export const FIRST=[['connect-four','Two classes and clear rules. Start here to learn the steps.'],['vending-machine','Think about what may happen at each moment.'],['parking-lot','The question that interviewers ask most. Several classes work together.'],['lru-cache','Few classes, but the inside has to be right.'],['seat-booking','Several people want the same thing at once.']];
export function prepareDesigns(sql){
  const save=sql.prepare('INSERT INTO design_problems(id,position,title,level,kind,active) VALUES(?,?,?,?,?,1) ON CONFLICT(id) DO UPDATE SET position=excluded.position,title=excluded.title,level=excluded.level,kind=excluded.kind,active=1');
  sql.exec('UPDATE design_problems SET active=0');lldBank.forEach((p,i)=>save.run(p.id,i+1,p.title,p.level,p.kind));
}
const passed=(sql,student)=>new Set(sql.prepare("SELECT DISTINCT problem_id AS id FROM quest_submissions WHERE student_id=? AND passed=1 AND problem_id LIKE 'lld-%'").all(student).map(r=>r.id));
const status=(p,work,done)=>done.has(p.codeIds.build)||done.has(p.codeIds.hard)?'Solved':work?.finished_at?'Done':work?.started||done.touched?.has(p.id)?'Started':'New';
export function listDesigns(sql,student){
  const done=passed(sql,student),work=new Map(sql.prepare("SELECT design_id,finished_at,saved,(asked OR hints>0 OR questions<>'' OR notes<>'{}' OR drawing<>'{\"nodes\":[],\"edges\":[]}') AS started FROM design_work WHERE student_id=?").all(student).map(w=>[w.design_id,w]));
  done.touched=new Set(sql.prepare("SELECT problem_id AS id FROM quest_drafts WHERE student_id=? UNION SELECT problem_id FROM quest_code_drafts WHERE student_id=?").all(student,student).map(r=>r.id.replace(/^lld-|-hard$/g,'')));
  return {first:FIRST,designs:lldBank.map(p=>{const points=Object.fromEntries(Object.values(p.codeIds).map(id=>[id,sql.prepare('SELECT points FROM quest_problems WHERE id=?').get(id).points]));return {id:p.id,title:p.title,level:p.level,kind:p.kind,idea:p.idea,also:p.also||'',minutes:p.minutes,status:status(p,work.get(p.id),done),saved:Boolean(work.get(p.id)?.saved),code:p.codeIds,points}; })};
}
function details(sql,student,p){
  const w=sql.prepare('SELECT * FROM design_work WHERE student_id=? AND design_id=?').get(student,p.id),done=passed(sql,student),ids=Object.entries(p.codeIds);
  const codes=Object.fromEntries(ids.map(([k,id])=>[k,{...sql.prepare('SELECT id,points,minutes FROM quest_problems WHERE id=?').get(id),solved:done.has(id)}]));
  const attempts=sql.prepare('SELECT id,problem_id AS problem,language,passed,passed_count AS passedCount,total_count AS total,created_at AS at FROM quest_submissions WHERE student_id=? AND problem_id IN (?,?) ORDER BY id DESC LIMIT 20').all(student,...ids.map(x=>x[1]));
  // The model answer stays on the server until the student has finished a design of their own.
  const open=Boolean(w?.finished_at);
  return {id:p.id,title:p.title,level:p.level,kind:p.kind,idea:p.idea,minutes:p.minutes,brief:p.brief,questions:p.asks.length,answers:w?.asked?p.asks:null,hintCount:p.hints.length,hints:p.hints.slice(0,w?.hints||0),checks:p.checks,related:p.related.map(id=>({id,title:bank.get(id).title})),codes,attempts,
    solution:open?{answer:p.answer,diagram:p.diagram,program:p.program,methods:p.hardMethods}:null,
    work:{notes:JSON.parse(w?.notes||'{}'),drawing:JSON.parse(w?.drawing||'{"nodes":[],"edges":[]}'),questions:w?.questions||'',round:w?.round||'design',seconds:w?.seconds||0,saved:Boolean(w?.saved),ticks:JSON.parse(w?.ticks||'[]'),finishedAt:w?.finished_at||null}};
}
const short=(v,max,name)=>{if(typeof v!=='string'||v.length>max)throw fail(400,`${name} must be under ${max.toLocaleString('en-IN')} characters.`);return v;};
function drawing(d){
  const bad=()=>fail(400,'The drawing could not be read.');
  if(!Array.isArray(d?.nodes)||!Array.isArray(d.edges))throw bad();
  if(d.nodes.length>60||d.edges.length>120)throw fail(400,'A drawing can have up to 60 parts and 120 connections.');
  const nodes=d.nodes.map(n=>{if(!n||typeof n.id!=='string'||!/^n\d{1,6}$/.test(n.id)||!KINDS.includes(n.kind)||!Number.isFinite(n.x)||!Number.isFinite(n.y))throw bad();return {id:n.id,kind:n.kind,name:short(n.name,60,'A name'),body:short(n.body,1000,'The text of a part'),x:Math.round(Math.min(5000,Math.max(0,n.x))),y:Math.round(Math.min(5000,Math.max(0,n.y)))};});
  const ids=new Set(nodes.map(n=>n.id));if(ids.size!==nodes.length)throw bad();
  return {nodes,edges:d.edges.map(e=>{if(!ids.has(e?.from)||!ids.has(e.to)||!LINKS.includes(e.kind))throw bad();return {from:e.from,to:e.to,kind:e.kind};})};
}
export async function handleDesign(req,res,path,sql,student,body,json){
  const p=bank.get(path.replace(/^\/designs\/?/,''));
  if(req.method==='GET'&&path==='/designs')return json(res,200,listDesigns(sql,student));
  if(!p)throw fail(404,'Problem not found.');
  if(req.method==='GET')return json(res,200,details(sql,student,p));
  if(req.method!=='POST')throw fail(405,'Method not allowed.');
  const a=await body(req);
  sql.prepare('INSERT OR IGNORE INTO design_work(student_id,design_id,updated_at) VALUES(?,?,?)').run(student,p.id,now());
  const set=(column,value)=>sql.prepare(`UPDATE design_work SET ${column}=?,updated_at=? WHERE student_id=? AND design_id=?`).run(value,now(),student,p.id);
  const row=()=>sql.prepare('SELECT * FROM design_work WHERE student_id=? AND design_id=?').get(student,p.id);
  if(a.type==='save'){
    // Check everything first, so that a wrong part never leaves half a save behind.
    const next=[];
    if(a.notes!==undefined){if(!a.notes||typeof a.notes!=='object'||Array.isArray(a.notes))throw fail(400,'The notes could not be read.');next.push(['notes',JSON.stringify(Object.fromEntries(NOTES.filter(n=>a.notes[n]).map(n=>[n,short(a.notes[n],5000,'Each note')])))]);}
    if(a.drawing!==undefined)next.push(['drawing',JSON.stringify(drawing(a.drawing))]);
    if(a.questions!==undefined)next.push(['questions',short(a.questions,3000,'Your questions')]);
    if(a.round!==undefined){if(!['design','build','hard'].includes(a.round))throw fail(400,'Unknown round.');next.push(['round',a.round]);}
    if(a.ticks!==undefined){if(!Array.isArray(a.ticks)||a.ticks.length>60||!a.ticks.every(t=>/^[A-Z][a-z]+-\d$/.test(t)))throw fail(400,'The self-check could not be read.');next.push(['ticks',JSON.stringify([...new Set(a.ticks)])]);}
    if(a.seconds!==undefined){if(!Number.isInteger(a.seconds)||a.seconds<0)throw fail(400,'Unknown time.');next.push(['seconds',Math.max(row().seconds,Math.min(a.seconds,360000))]);}
    for(const [column,value] of next)set(column,value);
    return json(res,200,{ok:true});
  }
  if(a.type==='ask')set('asked',1);
  else if(a.type==='hint')set('hints',Math.min(p.hints.length,row().hints+1));
  else if(a.type==='bookmark')set('saved',row().saved?0:1);
  else if(a.type==='finish'){
    const w=row(),notes=JSON.parse(w.notes);
    if(!notes.Rules?.trim()||!notes.Objects?.trim()&&JSON.parse(w.drawing).nodes.length<2)throw fail(422,'First write your rules, and your objects as notes or as a drawing. Then you have a design to compare.');
    if(!w.finished_at)set('finished_at',now());
  }else throw fail(400,'Unknown action.');
  return json(res,200,details(sql,student,p));
}
