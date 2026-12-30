// The platform database: colleges, sign-in accounts, admins, the activity log and content changes.
// Every college keeps its own students, drives and progress in a separate SQLite file.
import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync} from 'node:fs';
import {randomBytes,randomInt,scrypt,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import path from 'node:path';
import {openDatabase} from './database.mjs';
import {fail} from './validation.mjs';
import {questBank} from './quest-bank.mjs';
import {prepareQuest,saveProblem} from './quest-store.mjs';

const scryptAsync=promisify(scrypt);
const now=()=>new Date().toISOString();
export const featureList=[
  {id:'prep',name:'Interview preparation',about:'Practice quizzes, HR prompts and mock interviews.'},
  {id:'subjects',name:'Subject quests',about:'Aptitude, Communication, Management and Engineering.'},
  {id:'codequest',name:'Code Quest',about:'Coding, SQL and computer science questions.'},
  {id:'codelab',name:'Code Lab',about:'Projects with several files, checks and playgrounds.'},
  {id:'contests',name:'Lab contests',about:'Officers open contests in Code Lab. Needs Code Lab.'},
  {id:'localCode',name:'Run code on the server',about:'Runs Python, Java and other languages on the DriveReady computer, without a sandbox. Only for students you trust.'}
];
export const defaultDepartments=['Computer Engineering','Information Technology','Data Science','Mechanical Engineering','Civil Engineering'];
export const hashToken=value=>createHash('sha256').update(value).digest('hex');
export function hashPassword(password){const salt=randomBytes(16).toString('hex');return {salt,hash:scryptSync(password,salt,64).toString('hex')};}
export async function hashPasswordAsync(password){const salt=randomBytes(16).toString('hex');return {salt,hash:(await scryptAsync(password,salt,64)).toString('hex')};}
export function passwordMatches(password,row){const computed=scryptSync(password,row?.salt||'invalid-account-salt',64);return Boolean(row)&&timingSafeEqual(computed,Buffer.from(row.password_hash,'hex'));}
// Leaves out characters that are easy to mix up, such as 0 and O.
export function temporaryPassword(){const letters='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';return Array.from({length:3},()=>Array.from({length:4},()=>letters[randomInt(letters.length)]).join('')).join('-');}

export function openCentral(firstFile=process.env.DB_PATH||path.resolve('data','driveready.sqlite')){
  const base=path.resolve(firstFile).replace(/\.sqlite$/,''),file=`${base}.central.sqlite`,collegeDir=`${base}-colleges`,backupDir=`${base}-backups`;
  mkdirSync(path.dirname(file),{recursive:true});
  const sql=new DatabaseSync(file);
  sql.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;');
  sql.exec(`
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS colleges (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, campus TEXT NOT NULL, contact_name TEXT NOT NULL DEFAULT '', contact_email TEXT NOT NULL DEFAULT '', contact_phone TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')), file TEXT NOT NULL UNIQUE, demo INTEGER NOT NULL DEFAULT 0, student_limit INTEGER, features TEXT NOT NULL CHECK(json_valid(features)), departments TEXT NOT NULL CHECK(json_valid(departments)), plan TEXT NOT NULL DEFAULT '', renews_on TEXT NOT NULL DEFAULT '', payment TEXT NOT NULL DEFAULT 'Not set' CHECK(payment IN ('Not set','Paid','Due','Overdue')), plan_note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE, role TEXT NOT NULL CHECK(role IN ('officer','student')), name TEXT NOT NULL DEFAULT '', college_id INTEGER NOT NULL REFERENCES colleges(id), student_id INTEGER, password_hash TEXT NOT NULL, salt TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0, must_change INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_login_at TEXT, CHECK((role='student')=(student_id IS NOT NULL)), UNIQUE(college_id,student_id));
CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','support','viewer')), password_hash TEXT NOT NULL, salt TEXT NOT NULL, disabled INTEGER NOT NULL DEFAULT 0, must_change INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_login_at TEXT);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('admin','officer','student','view')), account_id INTEGER REFERENCES accounts(id), admin_id INTEGER REFERENCES admins(id), college_id INTEGER REFERENCES colleges(id), expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, admin_id INTEGER, admin_name TEXT NOT NULL, action TEXT NOT NULL, college_id INTEGER, college_name TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS broadcasts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, audience TEXT NOT NULL, colleges TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shared_drives (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), closed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shared_drive_colleges (shared_id INTEGER NOT NULL REFERENCES shared_drives(id), college_id INTEGER NOT NULL REFERENCES colleges(id), PRIMARY KEY(shared_id,college_id));
CREATE TABLE IF NOT EXISTS quest_edits (id TEXT PRIMARY KEY, position INTEGER NOT NULL, custom INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL CHECK(json_valid(data)), updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lab_edits (id TEXT PRIMARY KEY, hidden INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS account_college ON accounts(college_id,role);
CREATE INDEX IF NOT EXISTS audit_college ON audit(college_id,id);`);
  const transaction=fn=>{sql.exec('BEGIN IMMEDIATE');try{const result=fn();sql.exec('COMMIT');return result;}catch(error){sql.exec('ROLLBACK');throw error;}};
  const getMeta=(key,fallback)=>{const r=sql.prepare('SELECT value FROM meta WHERE key=?').get(key);return r?JSON.parse(r.value):fallback;};
  const setMeta=(key,value)=>sql.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  const stores=new Map(),builtIn=new Map(questBank.map((p,i)=>[p.id,{...p,position:i+1}]));
  const pathOf=row=>path.resolve(path.dirname(file),row.file);
  const parse=row=>row&&{...row,demo:Boolean(row.demo),features:JSON.parse(row.features),departments:JSON.parse(row.departments)};
  const college=id=>parse(sql.prepare('SELECT * FROM colleges WHERE id=?').get(id));
  const colleges=()=>sql.prepare('SELECT * FROM colleges ORDER BY id').all().map(parse);

  // The database used before there were several colleges becomes the first college. Its old accounts table stays there, unused.
  if(!sql.prepare('SELECT 1 FROM colleges').get()){
    const existed=existsSync(firstFile),first=openDatabase(firstFile),settings=first.getMeta('settings',{});
    if(existed){mkdirSync(backupDir,{recursive:true});const copy=path.join(backupDir,`before-admin-panel-${Date.now()}.sqlite`);first.sql.prepare('VACUUM INTO ?').run(copy);}
    transaction(()=>{
      const id=Number(sql.prepare('INSERT INTO colleges(name,campus,file,demo,features,departments,created_at) VALUES(?,?,?,1,?,?,?)').run(settings.college||'My college',settings.campus||'Main campus',path.relative(path.dirname(file),path.resolve(firstFile)),JSON.stringify(Object.fromEntries(featureList.map(f=>[f.id,true]))),JSON.stringify([...new Set([...defaultDepartments,...first.rows('students').map(s=>s.branch)])]),now()).lastInsertRowid);
      const add=sql.prepare('INSERT INTO accounts(email,role,name,college_id,student_id,password_hash,salt,created_at) VALUES(?,?,?,?,?,?,?,?)');
      for(const a of first.sql.prepare('SELECT * FROM accounts ORDER BY id').all())add.run(a.email,a.role,a.role==='officer'?(a.email==='placement@driveready.local'?'Yash Davda':'Placement officer'):'',id,a.student_id,a.password_hash,a.salt,now());
    });
    stores.set(1,first);
  }
  // Applies the admin's question changes to one college. Runs again when an admin or a DriveReady update changes the bank.
  function syncBank(store){
    prepareQuest(store);
    const version=`${getMeta('bankVersion',0)}/${store.getMeta('questBankHash')}`;if(store.getMeta('bankVersion')===version)return;
    store.transaction(()=>{
      for(const row of sql.prepare('SELECT * FROM quest_edits').all()){
        const original=builtIn.get(row.id);
        if(original||row.custom)saveProblem(store.sql,row.custom?JSON.parse(row.data):{...original,...JSON.parse(row.data)},row.custom?row.position:original.position,row.custom?'admin':'driveready');
        store.sql.prepare('UPDATE quest_problems SET active=? WHERE id=?').run(!row.hidden&&(original||row.custom)?1:0,row.id);
      }
      store.setMeta('bankVersion',version);
    });
  }
  function storeOf(id){
    const row=college(id);if(!row)throw fail(404,'College not found.');
    if(!stores.has(id)){
      // Opening a missing file would silently start an empty college.
      if(!existsSync(pathOf(row)))throw fail(503,`The database of ${row.name} is missing. Put its file back or restore a backup.`);
      stores.set(id,openDatabase(pathOf(row)));
    }
    const store=stores.get(id);store.collegeId=id;store.features=row.features;store.syncBank=()=>syncBank(store);return store;
  }
  function createCollege(data){
    mkdirSync(collegeDir,{recursive:true});
    const target=path.join(collegeDir,`college-${Date.now()}-${randomBytes(3).toString('hex')}.sqlite`);
    const store=openDatabase(target,{settings:{college:data.name,campus:data.campus,batch:data.batch,placed:'Accepted',withdraw:true,multipleOffers:false}});
    const id=Number(sql.prepare('INSERT INTO colleges(name,campus,contact_name,contact_email,contact_phone,file,student_limit,features,departments,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(data.name,data.campus,data.contactName,data.contactEmail,data.contactPhone,path.relative(path.dirname(file),target),data.studentLimit,JSON.stringify(data.features),JSON.stringify(data.departments),now()).lastInsertRowid);
    stores.set(id,store);return id;
  }
  const emailTaken=email=>Boolean(sql.prepare('SELECT 1 FROM accounts WHERE email=?').get(email));
  function addAccount({email,role,name='',collegeId,studentId=null,password,mustChange=true,hashed}){
    if(emailTaken(email))throw fail(409,`${email} already has an account.`);
    const h=hashed||hashPassword(password);
    return Number(sql.prepare('INSERT INTO accounts(email,role,name,college_id,student_id,password_hash,salt,must_change,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(email,role,name,collegeId,studentId,h.hash,h.salt,mustChange?1:0,now()).lastInsertRowid);
  }
  function startSession({kind,accountId=null,adminId=null,collegeId=null,hours=8}){
    sql.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());const token=randomBytes(32).toString('hex');
    sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?,?)').run(hashToken(token),kind,accountId,adminId,collegeId,Date.now()+hours*3600000);return token;
  }
  // Returns the signed-in person, or null. Disabling an account or suspending a college ends its sessions at once.
  function session(token,role){
    if(!token)return null;const key=hashToken(token),t=Date.now();
    if(role==='admin')return sql.prepare("SELECT a.id,a.email,a.name,a.role FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.kind='admin' AND s.expires_at>? AND a.disabled=0").get(key,t)||null;
    const own=sql.prepare("SELECT a.id,a.role,a.student_id,a.email,a.name,a.college_id FROM sessions s JOIN accounts a ON a.id=s.account_id JOIN colleges c ON c.id=a.college_id WHERE s.token_hash=? AND s.kind=? AND s.expires_at>? AND a.disabled=0 AND c.status='active'").get(key,role,t);
    if(own||role!=='officer')return own||null;
    const view=sql.prepare("SELECT a.id AS admin_id,a.name,s.college_id FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=? AND s.kind='view' AND s.expires_at>? AND a.disabled=0 AND a.role IN ('owner','support')").get(key,t);
    return view?{...view,role:'officer',viewing:true}:null;
  }
  const endSession=token=>sql.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(token));
  const audit=(admin,action,collegeId=null,detail='')=>sql.prepare('INSERT INTO audit(at,admin_id,admin_name,action,college_id,college_name,detail) VALUES(?,?,?,?,?,?,?)').run(now(),admin?.admin_id??admin?.id??null,admin?.name||'Setup',action,collegeId,collegeId?college(collegeId)?.name||'':'',String(detail).slice(0,1000));
  function close(){for(const s of stores.values())s.sql.close();sql.close();}
  return {sql,file,backupDir,transaction,getMeta,setMeta,college,colleges,storeOf,pathOf,createCollege,emailTaken,addAccount,startSession,session,endSession,audit,close,builtIn};
}
