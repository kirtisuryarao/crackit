// The admin panel's API. server.mjs has already checked that an admin is signed in.
import {createReadStream,existsSync,mkdirSync,readFileSync,readdirSync,statSync,unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import path from 'node:path';
import {featureList,defaultDepartments,hashPassword,hashPasswordAsync,passwordMatches,temporaryPassword} from './central.mjs';
import {fail,text,number,integer,enumValue,validDate,deadlineOpen} from './validation.mjs';
import {parseLabs} from './lab-bank.mjs';
import {setLabs} from './lab-server.mjs';
import {runSql} from './quest-server.mjs';

const now=()=>new Date().toISOString(),today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const levels={Easy:[10,20],Medium:[25,35],Hard:[50,50]},importLimit=1000;
const email=v=>{const e=text(v,'Email',254).toLowerCase();if(!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(e))throw fail(400,`${e.slice(0,80)} is not a valid email address.`);return e;};
const list=(v,name,max)=>{if(!Array.isArray(v)||v.length>max)throw fail(400,`${name} is not valid.`);return v;};
const average=a=>a.length?Math.round(a.reduce((n,x)=>n+x,0)/a.length*10)/10:0;

/* ---------- Labs ---------- */
const labFolder=path.join(path.dirname(fileURLToPath(import.meta.url)),'labs');
let labSources;
function builtInLabs(){
  return labSources??=new Map(readdirSync(labFolder).filter(f=>f.endsWith('.lab')).sort().flatMap(f=>readFileSync(path.join(labFolder,f),'utf8').replaceAll('\r\n','\n').split(/^(?=@@lab )/m).filter(s=>s.startsWith('@@lab ')).map(source=>{const lab=parseLabs(source)[0];return [lab.id,{lab,source:source.trimEnd()+'\n'}];})));
}
function readLab(source){
  let found;try{found=parseLabs(text(source,'Lab text',300000)+'\n','Your lab');}catch(error){throw error.status?error:fail(400,error.message);}
  if(found.length!==1)throw fail(400,'Enter one lab. It starts with a line such as "@@lab my-lab-id".');return found[0];
}
export function applyLabEdits(central){
  setLabs(central.sql.prepare('SELECT * FROM lab_edits').all().flatMap(e=>{
    try{return [{id:e.id,hidden:Boolean(e.hidden),lab:e.source?parseLabs(e.source,'Admin panel')[0]:null}];}
    catch(error){console.error(`Skipped the saved lab ${e.id}: ${error.message}`);return [];}
  }));
}

/* ---------- Student import ---------- */
export function parseCsv(input){
  const rows=[];let row=[],cell='',quoted=false;const s=input.replace(/^\ufeff/,'');
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(quoted){if(c==='"'&&s[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"'&&!cell)quoted=true;
    else if(c===','){row.push(cell);cell='';}
    else if(c==='\n'){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(cell||row.length){row.push(cell.replace(/\r$/,''));rows.push(row);}
  return rows.map(r=>r.map(c=>c.trim())).filter(r=>r.some(Boolean));
}
const columns={name:['name','full name','student name'],roll:['roll','roll number','roll no'],email:['email','college email'],branch:['department','branch'],cgpa:['cgpa'],phone:['phone','phone number'],backlogs:['backlogs','active backlogs'],graduation:['graduation','graduation year','batch']};
function readStudents(central,college,store,csv){
  const [head,...rows]=parseCsv(text(csv,'CSV file',2000000)),errors=[],find=names=>head.findIndex(h=>names.includes(h.toLowerCase()));
  if(!head)throw fail(400,'The file is empty.');
  const at=Object.fromEntries(Object.entries(columns).map(([k,names])=>[k,find(names)])),missing=['name','roll','email','branch','cgpa'].filter(k=>at[k]<0);
  if(missing.length)throw fail(400,`The first line needs these columns: name, roll, email, department, cgpa. Missing: ${missing.map(m=>m==='branch'?'department':m).join(', ')}.`);
  if(!rows.length)throw fail(400,'The file has no students below the first line.');if(rows.length>importLimit)throw fail(400,`Import up to ${importLimit} students at a time.`);
  const existing=store.rows('students'),rolls=new Set(existing.map(s=>s.roll.toLowerCase())),emails=new Set(),batch=String(store.getMeta('settings',{}).batch);
  if(college.student_limit!==null&&existing.length+rows.length>college.student_limit)throw fail(422,`This college can have ${college.student_limit} students and has ${existing.length}. The file adds ${rows.length}.`);
  const students=rows.map((r,i)=>{
    const get=k=>at[k]<0?'':r[at[k]]||'';
    try{
      const s={name:text(get('name'),'Name',120),roll:text(get('roll'),'Roll number',80),email:email(get('email')),branch:college.departments.find(d=>d.toLowerCase()===get('branch').toLowerCase()),cgpa:number(get('cgpa'),'CGPA',0,10),phone:text(get('phone'),'Phone',30,true),backlogs:number(get('backlogs')||0,'Backlogs',0,50),graduation:String(number(get('graduation')||batch,'Graduation year',2020,2100))};
      if(!s.branch)throw fail(400,`"${get('branch')}" is not one of this college's departments`);
      if(rolls.has(s.roll.toLowerCase()))throw fail(400,`roll number ${s.roll} is already used`);rolls.add(s.roll.toLowerCase());
      if(emails.has(s.email)||central.emailTaken(s.email))throw fail(400,`${s.email} already has an account`);emails.add(s.email);
      return s;
    }catch(error){if(!error.status)throw error;errors.push({line:i+2,message:error.message});return null;}
  });
  return {students,errors};
}

/* ---------- Numbers ---------- */
function summary(central,college){
  const officers=central.sql.prepare("SELECT count(*) AS n FROM accounts WHERE college_id=? AND role='officer' AND disabled=0").get(college.id).n;
  const row={id:college.id,name:college.name,campus:college.campus,status:college.status,demo:college.demo,plan:college.plan,renewsOn:college.renews_on,payment:college.payment,studentLimit:college.student_limit,officers,students:0,verified:0,pending:0,placed:0,rate:0,activeDrives:0,offers:0,averagePackage:0,highestPackage:0,error:''};
  try{
    const store=central.storeOf(college.id);store.recalculate();const students=store.rows('students'),packages=store.rows('offers').map(o=>Number(o.ctc));
    Object.assign(row,{batch:store.getMeta('settings',{}).batch,students:students.length,verified:students.filter(s=>s.status==='Verified').length,placed:students.filter(s=>s.placement==='Placed').length,activeDrives:store.rows('drives').filter(d=>d.status==='Active'&&deadlineOpen(d)).length,offers:packages.length,averagePackage:average(packages),highestPackage:Math.max(0,...packages)});
    row.pending=row.students-row.verified;row.rate=row.students?Math.round(row.placed/row.students*100):0;
  }catch(error){row.error=error.status?error.message:'This college’s database could not be read.';if(!error.status)console.error(error);}
  const soon=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
  row.attention=[row.error,college.status==='suspended'&&'Access is suspended',!officers&&'No active placement officer',college.payment==='Overdue'&&'Payment is overdue',college.renews_on&&college.renews_on<today()&&'Plan has expired',college.renews_on&&college.renews_on>=today()&&college.renews_on<=soon&&`Plan renews on ${college.renews_on}`,college.student_limit!==null&&row.students>=college.student_limit&&'Student limit reached'].filter(Boolean);
  return row;
}

/* ---------- Input ---------- */
const limitValue=v=>v===''||v===null||v===undefined?null:(n=>{if(!Number.isInteger(n))throw fail(400,'Student limit must be a whole number.');return n;})(number(v,'Student limit',1,100000));
const departmentsValue=v=>{const out=[...new Set(list(v,'Departments',60).map(d=>text(d,'Department',80)))];if(!out.length)throw fail(400,'Add at least one department.');if(new Set(out.map(d=>d.toLowerCase())).size!==out.length)throw fail(400,'Two departments have the same name.');if(out.some(d=>d.includes(',')))throw fail(400,'Department names cannot contain a comma.');return out;};
const featuresValue=v=>{if(!v||typeof v!=='object')throw fail(400,'Features are not valid.');return Object.fromEntries(featureList.map(f=>[f.id,v[f.id]===true]));};
const contactValue=d=>({contactName:text(d.contactName,'Contact name',120,true),contactEmail:d.contactEmail?email(d.contactEmail):'',contactPhone:text(d.contactPhone,'Contact phone',30,true)});
function driveValue(d){
  return {company:text(d.company,'Company',120),role:text(d.role,'Role',160),type:enumValue(d.type,['Full-time','Internship','Internship+PPO'],'job type'),ctc:number(d.ctc,'Package',0,10000),location:text(d.location,'Location',160),deadline:validDate(d.deadline),cgpa:number(d.cgpa,'Minimum CGPA',0,10),branches:text(d.branches,'Eligible departments',2000),description:text(d.description,'Description',10000)};
}
function problemValue(kind,d){
  const level=enumValue(d.level,Object.keys(levels),'level'),base={topic:text(d.topic,'Topic',80),level,hint:text(d.hint,'Hint',2000,true),similar:''};
  if(kind==='quiz'){
    const question=text(d.description,'Question',4000),options=list(d.options,'Answers',6).map(o=>text(o,'Answer',400));if(options.length<2||new Set(options).size!==options.length)throw fail(400,'Add 2 to 6 different answers.');
    const answer=Number(d.answer);if(!Number.isInteger(answer)||answer<0||answer>=options.length)throw fail(400,'Choose the right answer.');
    return {...base,language:'quiz',title:text(d.title||question.slice(0,140),'Title',160),description:question,starter:'',solution:text(d.solution,'Explanation',4000,true),tests:[{args:options,expected:answer}],points:5,minutes:2};
  }
  const [points,minutes]=levels[level],common={...base,title:text(d.title,'Title',160),description:text(d.description,'Description',10000),points,minutes,solution:text(d.solution,'Solution',40000)};
  if(kind==='sql')return {...common,category:'SQL',language:'sql',starter:'-- Write one SELECT statement.\nSELECT ',tests:[{args:['a'],hidden:false},{args:['b'],hidden:true}]};
  const signature=text(d.signature,'Function line',300);if(!/^function solve\([\w\s,]*\)$/.test(signature))throw fail(400,'The function line must look like: function solve(a, b)');
  const tests=list(d.tests,'Test cases',50).map((t,i)=>{if(!t||!Array.isArray(t.args)||t.expected===undefined)throw fail(400,`Test case ${i+1} needs a list of inputs and an expected answer.`);return {args:t.args,expected:t.expected,hidden:t.hidden===true};});
  if(!tests.length||tests.every(t=>t.hidden))throw fail(400,'Add at least one test case that students can see.');
  return {...common,category:'DSA',language:'javascript',starter:`${signature} {\n  // Write your solution here.\n  \n}\n`,tests};
}

export async function handleAdmin({req,res,url,admin,central,body,json,openOfficer}){
  const {sql}=central,route=url.pathname.replace('/api/admin',''),method=req.method,q=url.searchParams;
  const only=(...roles)=>{if(!roles.includes(admin.role))throw fail(403,'Your admin role does not allow this.');};
  const owner=()=>only('owner'),helper=()=>only('owner','support');
  const collegeOf=id=>{const c=central.college(Number(id));if(!c)throw fail(404,'College not found.');return c;};
  const chosen=ids=>{const all=central.colleges(),out=ids==='all'?all.filter(c=>c.status==='active'):[...new Set(list(ids,'Colleges',10000).map(Number))].map(collegeOf);if(!out.length)throw fail(400,'Choose at least one college.');return out;};
  const freeId=(store,table)=>{let id=Date.now();while(store.one(table,id))id++;return id;};
  let m;

  if(route==='/overview'&&method==='GET')return json(res,200,{me:{id:admin.id,name:admin.name,email:admin.email,role:admin.role},featureList,defaultDepartments,colleges:central.colleges().map(c=>summary(central,c)),audit:sql.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 6').all()});

  /* Colleges */
  if(route==='/colleges'&&method==='POST'){
    owner();const d=await body(req),officer=d.officerEmail?{email:email(d.officerEmail),name:text(d.officerName,'Officer name',120)}:null;
    if(officer&&central.emailTaken(officer.email))throw fail(409,`${officer.email} already has an account.`);
    const data={name:text(d.name,'College name',160),campus:text(d.campus,'Campus',160),batch:String(number(d.batch,'Graduating batch',2020,2100)),studentLimit:limitValue(d.studentLimit),departments:departmentsValue(d.departments),features:featuresValue(d.features),...contactValue(d)};
    if(central.colleges().some(c=>c.name.toLowerCase()===data.name.toLowerCase()&&c.campus.toLowerCase()===data.campus.toLowerCase()))throw fail(409,'This college and campus already exist.');
    const id=central.createCollege(data),password=temporaryPassword();central.audit(admin,'Added college',id);
    if(officer){central.addAccount({...officer,role:'officer',collegeId:id,password});central.audit(admin,'Added placement officer',id,officer.email);}
    return json(res,201,{id,accounts:officer?[{...officer,password}]:[]});
  }
  if(m=route.match(/^\/colleges\/(\d+)(\/[a-z]+)?$/)){
    const c=collegeOf(m[1]),part=m[2]||'';
    if(!part&&method==='GET'){
      const store=(()=>{try{return central.storeOf(c.id);}catch{return null;}})();
      return json(res,200,{college:{id:c.id,name:c.name,campus:c.campus,contactName:c.contact_name,contactEmail:c.contact_email,contactPhone:c.contact_phone,status:c.status,demo:c.demo,studentLimit:c.student_limit,features:c.features,departments:c.departments,plan:c.plan,renewsOn:c.renews_on,payment:c.payment,planNote:c.plan_note,createdAt:c.created_at,batch:store?.getMeta('settings',{}).batch||''},summary:summary(central,c),
        officers:sql.prepare("SELECT id,name,email,disabled,must_change AS mustChange,last_login_at AS lastLogin FROM accounts WHERE college_id=? AND role='officer' ORDER BY id").all(c.id),backups:backups(central,c.id),audit:sql.prepare('SELECT * FROM audit WHERE college_id=? ORDER BY id DESC LIMIT 10').all(c.id)});
    }
    if(!part&&method==='PATCH'){
      owner();const d=await body(req),changes={};let action='Changed college details',detail='';
      if(d.section==='details'){
        const name=text(d.name,'College name',160),campus=text(d.campus,'Campus',160),batch=String(number(d.batch,'Graduating batch',2020,2100)),contact=contactValue(d),store=central.storeOf(c.id);
        store.transaction(()=>{store.setMeta('settings',{...store.getMeta('settings',{}),college:name,campus,batch});store.bump();});
        Object.assign(changes,{name,campus,contact_name:contact.contactName,contact_email:contact.contactEmail,contact_phone:contact.contactPhone});
      }else if(d.section==='access'){
        const departments=departmentsValue(d.departments),used=[...new Set(central.storeOf(c.id).rows('students').map(s=>s.branch))].filter(b=>!departments.includes(b));
        if(used.length)throw fail(409,`Students still belong to ${used.join(', ')}. Keep ${used.length===1?'this department':'these departments'}.`);
        const features=featuresValue(d.features);Object.assign(changes,{features:JSON.stringify(features),departments:JSON.stringify(departments),student_limit:limitValue(d.studentLimit)});action='Changed college controls';
        detail=featureList.filter(f=>features[f.id]!==Boolean(c.features[f.id])).map(f=>`${f.name}: ${features[f.id]?'on':'off'}`).join(', ');
      }else if(d.section==='plan'){
        Object.assign(changes,{plan:text(d.plan,'Plan',80,true),renews_on:d.renewsOn?validDate(d.renewsOn):'',payment:enumValue(d.payment,['Not set','Paid','Due','Overdue'],'payment status'),plan_note:text(d.planNote,'Note',1000,true)});action='Changed plan record';detail=`${changes.plan||'No plan'} · ${changes.payment}`;
      }else if(d.section==='status'){changes.status=enumValue(d.status,['active','suspended'],'status');action=changes.status==='active'?'Restored college access':'Suspended college access';}
      else throw fail(400,'Unknown change.');
      sql.prepare(`UPDATE colleges SET ${Object.keys(changes).map(k=>k+'=?').join(',')} WHERE id=?`).run(...Object.values(changes),c.id);central.audit(admin,action,c.id,detail);return json(res,200,{ok:true});
    }
    if(part==='/officers'&&method==='POST'){
      helper();const d=await body(req),account={email:email(d.email),name:text(d.name,'Officer name',120)},password=temporaryPassword();
      central.addAccount({...account,role:'officer',collegeId:c.id,password});central.audit(admin,'Added placement officer',c.id,account.email);return json(res,201,{accounts:[{...account,password}]});
    }
    if(part==='/open'&&method==='POST'){
      helper();central.storeOf(c.id);const token=central.startSession({kind:'view',adminId:admin.id,collegeId:c.id,hours:1});central.audit(admin,'Opened officer portal',c.id);openOfficer(token);return json(res,200,{redirect:'/'});
    }
    if(part==='/import'&&method==='POST'){
      helper();const d=await body(req),store=central.storeOf(c.id),{students,errors}=readStudents(central,c,store,d.csv);
      if(errors.length||d.commit!==true)return json(res,200,{ready:students.filter(Boolean).length,errors:errors.slice(0,50),errorCount:errors.length,sample:students.filter(Boolean).slice(0,5)});
      const made=await Promise.all(students.map(async s=>{const password=temporaryPassword();return {s,password,hashed:await hashPasswordAsync(password)};}));
      // Someone may have added students while the passwords were prepared, so check the file again.
      const again=readStudents(central,collegeOf(c.id),store,d.csv);if(again.errors.length)throw fail(409,'This college changed during the import. Check the file again.');
      store.transaction(()=>{let id=Math.max(Date.now(),...store.rows('students').map(s=>s.id+1));
        for(const x of made){x.id=id++;store.put('students',{id:x.id,...x.s,status:'Pending',placement:'Unplaced',bio:'',skills:[],links:{}});}
        store.activity(`Admin imported ${made.length} students`);store.bump();
        central.transaction(()=>{for(const x of made)central.addAccount({email:x.s.email,role:'student',collegeId:c.id,studentId:x.id,hashed:x.hashed});central.audit(admin,'Imported students',c.id,`${made.length} students`);});});
      return json(res,201,{accounts:made.map(x=>({name:x.s.name,email:x.s.email,password:x.password}))});
    }
    if(part==='/backups'&&method==='POST'){
      owner();mkdirSync(central.backupDir,{recursive:true});const file=`college-${c.id}-${now().replace(/[:.]/g,'-')}.sqlite`;
      central.storeOf(c.id).sql.prepare('VACUUM INTO ?').run(path.join(central.backupDir,file));central.audit(admin,'Made a backup',c.id,file);return json(res,201,{backups:backups(central,c.id)});
    }
  }
  if(m=route.match(/^\/backups\/([a-z0-9-]+T?[A-Z0-9-]*Z?\.sqlite)$/i)){
    owner();const id=/^before-admin-panel-/.test(m[1])?1:Number(m[1].match(/^college-(\d+)-/)?.[1]),file=path.join(central.backupDir,m[1]);if(!id||!existsSync(file))throw fail(404,'Backup not found.');
    if(method==='DELETE'){unlinkSync(file);central.audit(admin,'Deleted a backup',id,m[1]);return json(res,200,{backups:backups(central,id)});}
    if(method==='GET'){central.audit(admin,'Downloaded a backup',id,m[1]);res.writeHead(200,{'Content-Type':'application/vnd.sqlite3','Content-Disposition':`attachment; filename="${m[1]}"`,'Content-Length':statSync(file).size,'Cache-Control':'no-store'});createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;}
  }

  /* People */
  if(route==='/students'&&method==='GET'){
    const words=(q.get('q')||'').trim().toLowerCase().slice(0,100),only=Number(q.get('college'))||0,found=[];let total=0;
    for(const c of central.colleges()){
      if(only&&c.id!==only)continue;let rows;try{rows=central.storeOf(c.id).rows('students');}catch{continue;}
      const accounts=new Map(sql.prepare("SELECT id,student_id,email,disabled,last_login_at FROM accounts WHERE college_id=? AND role='student'").all(c.id).map(a=>[a.student_id,a]));
      for(const s of rows){const a=accounts.get(s.id);if(words&&!`${s.name} ${s.roll} ${a?.email||''}`.toLowerCase().includes(words))continue;total++;if(found.length<100)found.push({name:s.name,roll:s.roll,branch:s.branch,cgpa:s.cgpa,status:s.status,placement:s.placement,college:c.name,collegeId:c.id,email:a?.email||s.email,account:a?.id||null,disabled:Boolean(a?.disabled),lastLogin:a?.last_login_at||null});}
    }
    return json(res,200,{total,students:found});
  }
  if(m=route.match(/^\/accounts\/(\d+)(\/reset)?$/)){
    helper();const a=sql.prepare('SELECT * FROM accounts WHERE id=?').get(Number(m[1]));if(!a)throw fail(404,'Account not found.');const kind=a.role==='officer'?'officer':'student';
    if(m[2]&&method==='POST'){
      const password=temporaryPassword(),h=hashPassword(password);sql.prepare('UPDATE accounts SET password_hash=?,salt=?,must_change=1 WHERE id=?').run(h.hash,h.salt,a.id);sql.prepare('DELETE FROM sessions WHERE account_id=?').run(a.id);
      central.audit(admin,`Reset ${kind} password`,a.college_id,a.email);return json(res,200,{accounts:[{name:a.name,email:a.email,password}]});
    }
    if(!m[2]&&method==='PATCH'){
      const d=await body(req),disabled=d.disabled===true?1:0;sql.prepare('UPDATE accounts SET disabled=? WHERE id=?').run(disabled,a.id);if(disabled)sql.prepare('DELETE FROM sessions WHERE account_id=?').run(a.id);
      central.audit(admin,`${disabled?'Turned off':'Turned on'} ${kind} account`,a.college_id,a.email);return json(res,200,{ok:true});
    }
  }

  /* Announcements */
  if(route==='/announcements'&&method==='GET')return json(res,200,{announcements:sql.prepare('SELECT * FROM broadcasts ORDER BY id DESC LIMIT 100').all().map(b=>({...b,colleges:JSON.parse(b.colleges)}))});
  if(route==='/announcements'&&method==='POST'){
    helper();const d=await body(req),title=text(d.title,'Title',200),message=text(d.body,'Message',10000),audience=enumValue(d.audience,['All students','Final-year students','Coordinators'],'audience'),targets=chosen(d.colleges),stores=targets.map(c=>central.storeOf(c.id));
    for(const store of stores)store.transaction(()=>{store.put('announcements',{id:freeId(store,'announcements'),title,body:message,audience,date:today(),from:'DriveReady'});store.bump();});
    sql.prepare('INSERT INTO broadcasts VALUES((SELECT coalesce(max(id),0)+1 FROM broadcasts),?,?,?,?,?)').run(title,message,audience,JSON.stringify(targets.map(c=>c.name)),now());central.audit(admin,'Sent announcement',targets.length===1?targets[0].id:null,`${title} · ${targets.length} ${targets.length===1?'college':'colleges'}`);return json(res,201,{sent:targets.length});
  }

  /* Shared drives */
  if(route==='/drives'&&method==='GET'){
    const names=new Map(central.colleges().map(c=>[c.id,c.name]));
    return json(res,200,{drives:sql.prepare('SELECT * FROM shared_drives ORDER BY id DESC').all().map(r=>({id:r.id,closed:Boolean(r.closed),...JSON.parse(r.data),colleges:sql.prepare('SELECT college_id AS id FROM shared_drive_colleges WHERE shared_id=? ORDER BY college_id').all(r.id).map(({id})=>{
      let copy=null;try{copy=central.storeOf(id).rows('drives').find(d=>d.sharedId===r.id);}catch{}return {id,name:names.get(id),status:copy?.status||'Unavailable',applicants:copy?.applicants||0};})}))});
  }
  if(route==='/drives'&&method==='POST'){
    owner();const d=await body(req),data=driveValue(d),status=enumValue(d.status,['Active','Draft'],'status'),targets=chosen(d.colleges),stores=targets.map(c=>central.storeOf(c.id)),id=Math.max(Date.now(),sql.prepare('SELECT coalesce(max(id),0)+1 AS n FROM shared_drives').get().n);
    if(!deadlineOpen(data))throw fail(400,'The deadline must be today or later.');
    central.transaction(()=>{sql.prepare('INSERT INTO shared_drives VALUES(?,?,0,?,?)').run(id,JSON.stringify(data),now(),now());for(const c of targets)sql.prepare('INSERT INTO shared_drive_colleges VALUES(?,?)').run(id,c.id);});
    stores.forEach(store=>addShared(store,id,data,status));central.audit(admin,'Shared a drive',null,`${data.company} · ${targets.length} ${targets.length===1?'college':'colleges'}`);return json(res,201,{id});
  }
  if((m=route.match(/^\/drives\/(\d+)$/))&&method==='PATCH'){
    owner();const id=Number(m[1]),row=sql.prepare('SELECT * FROM shared_drives WHERE id=?').get(id);if(!row)throw fail(404,'Drive not found.');if(row.closed)throw fail(409,'This drive is closed.');
    const d=await body(req),current=sql.prepare('SELECT college_id AS id FROM shared_drive_colleges WHERE shared_id=?').all(id).map(r=>r.id),stores=current.map(c=>central.storeOf(c));
    const change=(store,values)=>store.transaction(()=>{for(const copy of store.rows('drives').filter(x=>x.sharedId===id))store.put('drives',{...copy,...values});store.bump();});
    if(d.close===true){stores.forEach(s=>change(s,{status:'Completed'}));sql.prepare('UPDATE shared_drives SET closed=1,updated_at=? WHERE id=?').run(now(),id);central.audit(admin,'Closed a shared drive',null,JSON.parse(row.data).company);return json(res,200,{ok:true});}
    const data=driveValue(d),status=enumValue(d.status||'Active',['Active','Draft'],'status'),added=(d.colleges==='all'?chosen('all'):list(d.colleges||[],'Colleges',10000).map(collegeOf)).filter(c=>!current.includes(c.id)),newStores=added.map(c=>central.storeOf(c.id));
    stores.forEach(s=>change(s,data));central.transaction(()=>{sql.prepare('UPDATE shared_drives SET data=?,updated_at=? WHERE id=?').run(JSON.stringify(data),now(),id);for(const c of added)sql.prepare('INSERT INTO shared_drive_colleges VALUES(?,?)').run(id,c.id);});
    newStores.forEach(s=>addShared(s,id,data,status));central.audit(admin,'Changed a shared drive',null,`${data.company}${added.length?` · added to ${added.length} more`:''}`);return json(res,200,{ok:true});
  }

  /* Questions */
  const edits=()=>new Map(sql.prepare('SELECT * FROM quest_edits').all().map(e=>[e.id,{...e,data:JSON.parse(e.data)}]));
  const saveEdit=(id,{custom=false,hidden=false,data={},position=0})=>{sql.prepare('INSERT INTO quest_edits VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET hidden=excluded.hidden,data=excluded.data,updated_at=excluded.updated_at').run(id,position,custom?1:0,hidden?1:0,JSON.stringify(data),now());central.setMeta('bankVersion',central.getMeta('bankVersion',0)+1);};
  // Low-level designs keep their text outside the question tables, so they cannot be edited here.
  const fixed=p=>p.category==='Low-level design';
  const problem=id=>{const original=central.builtIn.get(id),edit=edits().get(id);if(!original&&!edit?.custom||original&&fixed(original))throw fail(404,'Question not found.');return {original,edit,current:{...original,...edit?.data,id}};};
  if(route==='/questions'&&method==='GET'){
    const changed=edits(),words=(q.get('q')||'').trim().toLowerCase(),category=q.get('category')||'',state=q.get('state')||'';
    const all=[...[...changed.values()].filter(e=>e.custom).map(e=>({...e.data,id:e.id,custom:true,hidden:Boolean(e.hidden),edited:false})),...[...central.builtIn.values()].filter(p=>!p.partOf&&!fixed(p)).map(p=>{const e=changed.get(p.id);return {...p,...e?.data,custom:false,hidden:Boolean(e?.hidden),edited:Boolean(e&&Object.keys(e.data).length)};})];
    const found=all.filter(p=>(!category||p.category===category)&&(!state||(state==='hidden'?p.hidden:state==='custom'?p.custom:p.edited))&&(!words||`${p.title} ${p.topic}`.toLowerCase().includes(words)));
    return json(res,200,{total:found.length,categories:[...new Set(all.map(p=>p.category))],questions:found.slice(0,100).map(({id,title,category,topic,level,language,custom,hidden,edited})=>({id,title,category,topic,level,language,custom,hidden,edited}))});
  }
  if(route==='/questions'&&method==='POST'){
    owner();const d=await body(req),kind=enumValue(d.kind,['javascript','sql','quiz'],'question type'),data=problemValue(kind,d);
    if(kind==='quiz')data.category=enumValue(d.category,['Computer science','Linux shell'],'section');if(kind==='sql')await checkSql(data.solution);
    const slug=data.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'question',id=`custom-${slug}-${randomBytes(3).toString('hex')}`;
    saveEdit(id,{custom:true,data:{...data,id},position:100000+sql.prepare('SELECT count(*) AS n FROM quest_edits').get().n});central.audit(admin,'Added a question',null,data.title);return json(res,201,{id});
  }
  if(m=route.match(/^\/questions\/([a-z0-9-]+)$/)){
    const {original,edit,current}=problem(m[1]);
    if(method==='GET'){const {starter='',tests=[],...rest}=current;return json(res,200,{question:{...rest,signature:starter.match(/^function solve\([^)]*\)/)?.[0]||'',tests:edit?.custom||rest.language==='quiz'?tests:[],custom:Boolean(edit?.custom),hidden:Boolean(edit?.hidden),edited:Boolean(original&&edit&&Object.keys(edit.data).length)}});}
    if(method==='PATCH'){
      owner();const d=await body(req);let {hidden=0,data={}}=edit||{},action='Changed a question';
      if(typeof d.hidden==='boolean'){hidden=d.hidden;action=d.hidden?'Hid a question':'Showed a question';}
      else if(d.reset===true){if(!original)throw fail(400,'Only built-in questions can be reset.');data={};action='Reset a question';}
      else if(edit?.custom||current.language==='quiz'){const value=problemValue(current.language,d);if(value.language==='sql')await checkSql(value.solution);data={...value,category:current.category,...(edit?.custom?{id:m[1]}:{points:current.points,minutes:current.minutes})};}
      else data={title:text(d.title,'Title',160),topic:text(d.topic,'Topic',80),level:enumValue(d.level,Object.keys(levels),'level'),description:text(d.description,'Description',20000),hint:text(d.hint,'Hint',2000,true)};
      saveEdit(m[1],{custom:Boolean(edit?.custom),hidden:Boolean(hidden),data,position:edit?.position||0});central.audit(admin,action,null,data.title||current.title);return json(res,200,{ok:true});
    }
  }

  /* Labs */
  const labEdits=()=>new Map(sql.prepare('SELECT * FROM lab_edits').all().map(e=>[e.id,e]));
  if(route==='/labs'&&method==='GET'){
    const changed=labEdits(),built=builtInLabs(),rows=[...[...changed.values()].filter(e=>e.source&&!built.has(e.id)),...[...built.keys()].map(id=>changed.get(id)||{id,hidden:0,source:''})];
    return json(res,200,{labs:rows.map(e=>{let lab;try{lab=e.source?parseLabs(e.source)[0]:built.get(e.id).lab;}catch{lab=built.get(e.id)?.lab||{title:e.id,track:'',language:'',difficulty:''};}return {id:e.id,title:lab.title,track:lab.track,language:lab.language,difficulty:lab.difficulty,custom:!built.has(e.id),edited:built.has(e.id)&&Boolean(e.source),hidden:Boolean(e.hidden)};})});
  }
  const saveLab=(id,hidden,source)=>{sql.prepare('INSERT INTO lab_edits VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET hidden=excluded.hidden,source=excluded.source,updated_at=excluded.updated_at').run(id,hidden?1:0,source,now());applyLabEdits(central);};
  if(route==='/labs'&&method==='POST'){
    owner();const d=await body(req),lab=readLab(d.source);if(builtInLabs().has(lab.id)||labEdits().has(lab.id))throw fail(409,`A lab with the id ${lab.id} already exists.`);
    saveLab(lab.id,false,d.source);central.audit(admin,'Added a lab',null,lab.title);return json(res,201,{id:lab.id});
  }
  if(m=route.match(/^\/labs\/([a-z0-9-]+)$/)){
    const built=builtInLabs().get(m[1]),edit=labEdits().get(m[1]);if(!built&&!edit)throw fail(404,'Lab not found.');
    if(method==='GET')return json(res,200,{id:m[1],source:edit?.source||built.source,hidden:Boolean(edit?.hidden),custom:!built,edited:Boolean(built&&edit?.source)});
    if(method==='PATCH'){
      owner();const d=await body(req);let hidden=Boolean(edit?.hidden),source=edit?.source||'',action='Changed a lab';
      if(typeof d.hidden==='boolean'){hidden=d.hidden;action=d.hidden?'Hid a lab':'Showed a lab';}
      else if(d.reset===true){if(!built)throw fail(400,'Only built-in labs can be reset.');source='';action='Reset a lab';}
      else{const lab=readLab(d.source);if(lab.id!==m[1])throw fail(400,`Keep the lab id ${m[1]} on the first line.`);source=d.source;}
      saveLab(m[1],hidden,source);central.audit(admin,action,null,m[1]);return json(res,200,{ok:true});
    }
  }

  /* Admins and the log */
  if(route==='/admins'&&method==='GET'){owner();return json(res,200,{admins:sql.prepare('SELECT id,name,email,role,disabled,must_change AS mustChange,last_login_at AS lastLogin FROM admins ORDER BY id').all()});}
  if(route==='/admins'&&method==='POST'){
    owner();const d=await body(req),a={email:email(d.email),name:text(d.name,'Name',120)},role=enumValue(d.role,['owner','support','viewer'],'role'),password=temporaryPassword(),h=hashPassword(password);
    if(sql.prepare('SELECT 1 FROM admins WHERE email=?').get(a.email))throw fail(409,`${a.email} is already an admin.`);
    sql.prepare('INSERT INTO admins(email,name,role,password_hash,salt,must_change,created_at) VALUES(?,?,?,?,?,1,?)').run(a.email,a.name,role,h.hash,h.salt,now());central.audit(admin,'Added an admin',null,`${a.email} · ${role}`);return json(res,201,{accounts:[{...a,password}]});
  }
  if((m=route.match(/^\/admins\/(\d+)(\/reset)?$/))&&['PATCH','POST'].includes(method)){
    owner();const a=sql.prepare('SELECT * FROM admins WHERE id=?').get(Number(m[1]));if(!a)throw fail(404,'Admin not found.');if(a.id===admin.id)throw fail(409,'You cannot change your own access. Ask another owner.');
    if(m[2]&&method==='POST'){const password=temporaryPassword(),h=hashPassword(password);sql.prepare('UPDATE admins SET password_hash=?,salt=?,must_change=1 WHERE id=?').run(h.hash,h.salt,a.id);sql.prepare('DELETE FROM sessions WHERE admin_id=?').run(a.id);central.audit(admin,'Reset an admin password',null,a.email);return json(res,200,{accounts:[{name:a.name,email:a.email,password}]});}
    if(!m[2]&&method==='PATCH'){const d=await body(req),role=enumValue(d.role??a.role,['owner','support','viewer'],'role'),disabled=typeof d.disabled==='boolean'?Number(d.disabled):a.disabled;sql.prepare('UPDATE admins SET role=?,disabled=? WHERE id=?').run(role,disabled,a.id);if(disabled)sql.prepare('DELETE FROM sessions WHERE admin_id=?').run(a.id);central.audit(admin,'Changed an admin',null,`${a.email} · ${role}${disabled?' · turned off':''}`);return json(res,200,{ok:true});}
  }
  if(route==='/audit'&&method==='GET'){
    const before=Number(q.get('before'))||Number.MAX_SAFE_INTEGER,college=Number(q.get('college'))||0,rows=sql.prepare(`SELECT * FROM audit WHERE id<? ${college?'AND college_id=?':''} ORDER BY id DESC LIMIT 51`).all(...college?[before,college]:[before]);return json(res,200,{rows:rows.slice(0,50),more:rows.length>50});
  }
  if(route==='/password'&&method==='POST'){
    const d=await body(req),row=sql.prepare('SELECT * FROM admins WHERE id=?').get(admin.id),next=text(d.newPassword,'New password',200);if(!passwordMatches(text(d.password,'Current password',200),row))throw fail(403,'Your current password is not right.');if(next.length<10)throw fail(400,'Use at least 10 characters for the new password.');
    const h=hashPassword(next);sql.prepare('UPDATE admins SET password_hash=?,salt=? WHERE id=?').run(h.hash,h.salt,admin.id);central.audit(admin,'Changed own password');return json(res,200,{ok:true});
  }
  throw fail(404,'Endpoint not found.');
}
function addShared(store,sharedId,data,status){store.transaction(()=>{let id=Date.now();while(store.one('drives',id))id++;store.put('drives',{id,...data,status,applicants:0,color:'blue',sharedId});store.bump();});}
function backups(central,id){
  if(!existsSync(central.backupDir))return [];
  return readdirSync(central.backupDir).filter(f=>f.startsWith(`college-${id}-`)||id===1&&f.startsWith('before-admin-panel-')).map(file=>{const s=statSync(path.join(central.backupDir,file));return {file,size:s.size,at:s.mtime.toISOString()};}).sort((a,b)=>b.at.localeCompare(a.at));
}
async function checkSql(query){const results=await runSql(query,['a','b']),bad=results.find(r=>r.error);if(bad)throw fail(400,`The solution does not run: ${bad.error}`);}
