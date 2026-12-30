import {demoPassword} from './config.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync } from 'node:crypto';
import { seed } from './seed-data.mjs';
// With `settings`, a new file starts as an empty college. Without it, a new file gets the demo college.
export function openDatabase(filename=process.env.DB_PATH||path.resolve('data','driveready.sqlite'),{settings:newCollege}={}) {
  if(filename!==':memory:')mkdirSync(path.dirname(filename),{recursive:true});
  const sql=new DatabaseSync(filename);
  sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  sql.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
  const getMeta=(key,fallback)=>{const r=sql.prepare('SELECT value FROM meta WHERE key=?').get(key);return r?JSON.parse(r.value):fallback;};
  const setMeta=(key,value)=>sql.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  const revision=()=>getMeta('revision',0);
  const bump=()=>{const n=revision()+1;setMeta('revision',n);return n;};
  const rows=table=>sql.prepare(`SELECT data FROM ${table} ORDER BY id DESC`).all().map(r=>JSON.parse(r.data));
  const one=(table,id)=>{const r=sql.prepare(`SELECT data FROM ${table} WHERE id=?`).get(id);return r?JSON.parse(r.data):null;};
  const put=(table,data)=>{
    if(table==='applications')sql.prepare('INSERT INTO applications(id,student_id,drive_id,stage,data) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET student_id=excluded.student_id,drive_id=excluded.drive_id,stage=excluded.stage,data=excluded.data').run(data.id,data.student,data.drive,data.stage,JSON.stringify(data));
    else if(table==='offers')sql.prepare('INSERT INTO offers(id,student_id,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET student_id=excluded.student_id,data=excluded.data').run(data.id,data.student,JSON.stringify(data));
    else sql.prepare(`INSERT INTO ${table}(id,data) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data`).run(data.id,JSON.stringify(data));
  };
  const transaction=fn=>{sql.exec('BEGIN IMMEDIATE');try{const result=fn();sql.exec('COMMIT');return result;}catch(error){sql.exec('ROLLBACK');throw error;}};
  function activity(message){const list=getMeta('activity',[]);list.unshift({message,date:new Date().toLocaleString('en-IN')});setMeta('activity',list.slice(0,100));}
  function recalculate(){const settings=getMeta('settings',seed.settings),offers=rows('offers');for(const student of rows('students')){const placement=offers.some(o=>o.student===student.id&&(settings.placed==='Offered'?['Offered','Accepted'].includes(o.status):o.status==='Accepted'))?'Placed':'Unplaced';if(student.placement!==placement){student.placement=placement;put('students',student);}}for(const drive of rows('drives')){const applicants=Number(sql.prepare("SELECT count(*) AS n FROM applications WHERE drive_id=? AND stage<>'Withdrawn'").get(drive.id).n);if(drive.applicants!==applicants){drive.applicants=applicants;put('drives',drive);}}}
  // Returns the students that were added, so the caller can create their accounts.
  function writeState(state){const added=[];for(const table of ['students','drives','companies','applications','offers','events','announcements'])for(const incoming of state[table]||[]){const existing=one(table,incoming.id)||{};const record={...existing,...incoming};delete record.documents;if(table==='students'&&!existing.id){record.email=(record.email||`${record.roll.toLowerCase()}@${collegeTag()}student.driveready.local`).trim().toLowerCase();record.skills=record.skills||[];record.links=record.links||{};record.phone=record.phone||'';record.bio=record.bio||'';record.backlogs=record.backlogs||0;record.graduation=record.graduation||String(state.settings.batch);}if(table==='applications'&&existing.stage!==record.stage){const at=new Date().toISOString();record.updatedAt=at;record.appliedAt=existing.appliedAt||at;record.history=[...(existing.history||[]),{stage:record.stage,at}];}put(table,record);if(table==='students'&&!existing.id)added.push(record);}setMeta('settings',state.settings);setMeta('activity',state.activity||[]);recalculate();return added;}
  // Roll numbers repeat between colleges, so made-up emails carry the college number.
  const collegeTag=()=>api.collegeId>1?`c${api.collegeId}.`:'';
  function state(){recalculate();return Object.fromEntries([...['students','drives','companies','applications','offers','events','announcements'].map(t=>[t,t==='students'?rows(t).map(s=>({...s,documents:sql.prepare('SELECT id,kind,name,size,created_at AS createdAt FROM documents WHERE student_id=? ORDER BY id DESC').all(s.id)})):rows(t)]),['settings',getMeta('settings',seed.settings)],['activity',getMeta('activity',[])]]);}
  function createAccount(email,role,studentId,password){const salt=randomBytes(16).toString('hex');const hash=scryptSync(password,salt,64).toString('hex');sql.prepare('INSERT OR IGNORE INTO accounts(email,role,student_id,password_hash,salt) VALUES(?,?,?,?,?)').run(email,role,studentId,hash,salt);}
  const api={sql,filename,getMeta,setMeta,revision,bump,rows,one,put,transaction,activity,recalculate,state,writeState};
  // Revision 1 allows a one-time import from the old browser version, which only the first college needs.
  if(!revision()&&newCollege)transaction(()=>{setMeta('settings',newCollege);setMeta('activity',[]);setMeta('revision',2);});
  if(!revision())transaction(()=>{const initial=structuredClone(seed);for(const s of initial.students){s.email=`${s.name.split(' ')[0].toLowerCase()}@student.driveready.local`;s.phone='';s.bio='';s.skills=s.branch==='Mechanical Engineering'?['CAD','Problem solving']:['JavaScript','SQL','Problem solving'];s.links={github:'',linkedin:'',portfolio:''};s.backlogs=0;s.graduation='2027';}writeState(initial);setMeta('revision',1);const password=demoPassword();createAccount('placement@driveready.local','officer',null,password);for(const s of initial.students)createAccount(s.email,'student',s.id,password);});
  return api;
}
