import {demoPassword} from './config.mjs';
import {handleSubjects} from './subjects-server.mjs';
import {handleQuest} from './quest-server.mjs';
import {handleLab,handleContests} from './lab-server.mjs';
import { handlePrep } from './prep-server.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomInt} from 'node:crypto';
import {openCentral,hashPassword,passwordMatches,temporaryPassword} from './central.mjs';
import {handleAdmin,applyLabEdits} from './admin-server.mjs';
import {fail,text,number,integer,enumValue,eligibility,deadlineOpen,validateState} from './validation.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),central=openCentral(),port=Number(process.env.PORT||5173);
const now=()=>new Date().toISOString();
const nextId=(store,table)=>Math.max(Date.now(),...store.rows(table).map(x=>x.id+1));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function body(req){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>8*1024*1024)throw fail(413,'Request too large. PDF files must be 5 MB or smaller.');chunks.push(chunk);}try{const data=JSON.parse(Buffer.concat(chunks).toString()||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw new Error();return data;}catch{throw fail(400,'Invalid JSON body.');}}
function cookieToken(req,role){const name='dr_'+role;return(req.headers.cookie||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(name+'='))?.slice(name.length+1);}
function mustAccount(req,role){const user=central.session(cookieToken(req,role),role);if(!user)throw fail(401,'Please sign in to continue.');return user;}
function setCookie(res,role,token,maxAge=28800){res.setHeader('Set-Cookie',`dr_${role}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`);}
function studentState(store,studentId){
  const {sql}=store,college=central.college(store.collegeId);store.recalculate();const student=store.one('students',studentId),settings=store.getMeta('settings',{});
  const drives=store.rows('drives').filter(d=>d.status!=='Draft').map(d=>({...d,eligibility:eligibility(student,d,settings)})),applications=store.rows('applications').filter(a=>a.student===studentId),offers=store.rows('offers').filter(o=>o.student===studentId);
  const documents=sql.prepare('SELECT id,kind,name,size,created_at AS createdAt,offer_id AS offerId FROM documents WHERE student_id=? ORDER BY id DESC').all(studentId),saved=sql.prepare('SELECT drive_id FROM bookmarks WHERE student_id=?').all(studentId).map(r=>r.drive_id),registrations=sql.prepare('SELECT event_id FROM registrations WHERE student_id=?').all(studentId).map(r=>r.event_id),announcements=store.rows('announcements').filter(a=>a.audience!=='Coordinators'),reads=new Set(sql.prepare('SELECT notification_key FROM notification_reads WHERE student_id=?').all(studentId).map(r=>r.notification_key));
  const notifications=[...announcements.map(a=>({key:`announcement-${a.id}`,title:a.title,body:a.body,date:a.date,page:'announcements'})),...applications.filter(a=>a.stage!=='Withdrawn').map(a=>({key:`application-${a.id}-${a.stage}`,title:`${store.one('drives',a.drive)?.company||'Application'} · ${a.stage}`,body:'Your application status is available in My applications.',date:a.updatedAt||a.appliedAt||now(),page:'applications'})),...offers.map(o=>({key:`offer-${o.id}-${o.status}`,title:`${o.company} · ${o.status}`,body:`${o.role} · ₹${o.ctc} LPA`,date:o.updatedAt||now(),page:'offers'}))].map(n=>({...n,read:reads.has(n.key)}));
  return {student,settings,drives,applications,offers,documents,saved,registrations,events:store.rows('events'),announcements,notifications,features:college.features,departments:college.departments,revision:store.revision(),serverNow:now()};
}
const attempts=new Map(),setupCode=String(randomInt(1e8)).padStart(8,'0');let setupTries=0;
const emailValue=v=>{const email=text(v,'Email',254).toLowerCase();if(!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email))throw fail(400,'Enter a valid email address.');return email;};
const newPassword=(v,old)=>{const value=text(v,'New password',200);if(value.length<10)throw fail(400,'Use at least 10 characters for the new password.');if(value===old)throw fail(400,'Choose a password that is different from the temporary one.');return value;};
const needFeature=(college,id)=>{if(!college.features[id])throw fail(403,'This feature is turned off for your college.');};
// New students must fit the college's limit and departments, and need an email that nobody else uses.
function checkStudents(college,store,incoming){
  const known=new Map(store.rows('students').map(s=>[s.id,s])),added=incoming.students.filter(s=>!known.has(s.id)),emails=new Set();
  if(added.length&&college.student_limit!==null&&known.size+added.length>college.student_limit)throw fail(422,`Your college can have up to ${college.student_limit} students. Contact the DriveReady admin to raise the limit.`);
  for(const s of incoming.students){const old=known.get(s.id);if(old)s.email=old.email;if((!old||old.branch!==s.branch)&&!college.departments.includes(s.branch))throw fail(400,`${s.branch} is not one of your college’s departments.`);}
  for(const s of added)if(s.email){s.email=emailValue(s.email);if(emails.has(s.email)||central.emailTaken(s.email))throw fail(409,`${s.email} already has an account.`);emails.add(s.email);}
}
applyLabEdits(central);
async function route(req,res,url){
  const {pathname}=url;
  if(pathname==='/api/health'&&req.method==='GET')return json(res,200,{ok:true,database:'sqlite',revision:central.storeOf(1).revision()});
  if(pathname==='/api/login'&&req.method==='POST'){
    const data=await body(req),role=enumValue(data.role,['officer','student','admin'],'role'),email=text(data.email,'Email',254).toLowerCase(),password=text(data.password,'Password',200),key=`${req.socket.remoteAddress}/${role}/${email}`,attempt=attempts.get(key);if(attempt&&attempt.count>=10&&attempt.until>Date.now())throw fail(429,'Too many attempts. Try again in 15 minutes.');
    const table=role==='admin'?'admins':'accounts',user=role==='admin'?central.sql.prepare('SELECT * FROM admins WHERE email=?').get(email):central.sql.prepare('SELECT * FROM accounts WHERE email=? AND role=?').get(email,role);
    if(!passwordMatches(password,user)){attempts.set(key,{count:attempt&&attempt.until>Date.now()?attempt.count+1:1,until:Date.now()+900000});throw fail(401,'Email or password is incorrect.');}
    attempts.delete(key);
    if(user.disabled)throw fail(403,role==='admin'?'This admin account is turned off.':'This account is turned off. Contact your college’s placement office.');
    if(role!=='admin'&&central.college(user.college_id).status!=='active')throw fail(403,'Your college’s access to DriveReady is paused. Contact your placement office.');
    if(user.must_change){
      if(data.newPassword===undefined)return json(res,200,{changePassword:true});
      const chosen=newPassword(data.newPassword,password),h=hashPassword(chosen);central.sql.prepare(`UPDATE ${table} SET password_hash=?,salt=?,must_change=0 WHERE id=?`).run(h.hash,h.salt,user.id);
    }
    central.sql.prepare(`UPDATE ${table} SET last_login_at=? WHERE id=?`).run(now(),user.id);
    setCookie(res,role,central.startSession(role==='admin'?{kind:'admin',adminId:user.id}:{kind:role,accountId:user.id}));return json(res,200,{redirect:{student:'/student',officer:'/',admin:'/admin'}[role]});
  }
  if(pathname==='/api/logout'&&req.method==='POST'){const role=enumValue(url.searchParams.get('role')||'officer',['student','officer','admin'],'role'),token=cookieToken(req,role);if(token)central.endSession(token);setCookie(res,role,'',0);return json(res,200,{ok:true});}
  // Until the first admin exists, /admin asks for the code printed in the window that runs DriveReady.
  if(pathname==='/api/admin/setup'){
    const needed=!central.sql.prepare('SELECT 1 FROM admins').get();
    if(req.method==='GET')return json(res,200,{needed});
    if(req.method!=='POST')throw fail(405,'Method not allowed.');if(!needed)throw fail(409,'The first admin already exists. Sign in instead.');
    const data=await body(req);if(setupTries>=10)throw fail(429,'Too many wrong codes. Restart DriveReady to get a new code.');
    if(String(data.code||'').trim()!==setupCode){setupTries++;throw fail(403,'That setup code is not right. Look in the window where DriveReady is running.');}
    const email=emailValue(data.email),name=text(data.name,'Your name',120),h=hashPassword(newPassword(data.password));
    if(central.sql.prepare('SELECT 1 FROM admins').get())throw fail(409,'The first admin already exists. Sign in instead.');
    const id=Number(central.sql.prepare("INSERT INTO admins(email,name,role,password_hash,salt,created_at) VALUES(?,?,'owner',?,?,?)").run(email,name,h.hash,h.salt,now()).lastInsertRowid);
    central.audit({id,name},'Created the first admin');setCookie(res,'admin',central.startSession({kind:'admin',adminId:id}));return json(res,201,{redirect:'/admin'});
  }
  if(pathname.startsWith('/api/admin/')){const admin=mustAccount(req,'admin');return handleAdmin({req,res,url,admin,central,body,json,openOfficer:token=>setCookie(res,'officer',token,3600)});}
  if(pathname.startsWith('/api/officer/')){
    const user=mustAccount(req,'officer'),college=central.college(user.college_id),store=central.storeOf(college.id),{sql}=store;
    if(pathname==='/api/officer/contests'||pathname.startsWith('/api/officer/contests/')){needFeature(college,'codelab');needFeature(college,'contests');await handleContests(req,res,url,store,body,json);if(user.viewing&&req.method!=='GET')central.audit(user,'Changed a contest as officer',college.id);return;}
    const docMatch=pathname.match(/^\/api\/officer\/documents\/(\d+)$/);if(docMatch&&req.method==='GET'){const doc=sql.prepare('SELECT * FROM documents WHERE id=?').get(Number(docMatch[1]));if(!doc)throw fail(404,'Document not found.');res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="document-${doc.id}.pdf"; filename*=UTF-8''${encodeURIComponent(doc.name)}`,'Cache-Control':'no-store'});return res.end(Buffer.from(doc.content));}
    if(pathname==='/api/officer/state'&&req.method==='GET')return json(res,200,{state:store.state(),revision:store.revision(),config:{user:{name:user.name||'Placement officer',viewing:Boolean(user.viewing)},demo:college.demo,features:college.features,departments:college.departments,studentLimit:college.student_limit}});
    if((pathname==='/api/officer/state'&&req.method==='PUT')||(pathname==='/api/officer/import'&&req.method==='POST')){const data=await body(req),incoming=validateState(data.state),accounts=[];store.transaction(()=>{if((pathname.endsWith('/import')&&store.revision()!==1)||(!pathname.endsWith('/import')&&data.revision!==store.revision()))throw fail(409,'The database changed in another portal. Refresh data before editing again.');checkStudents(college,store,incoming);const added=store.writeState(incoming);central.transaction(()=>{for(const s of added){const password=college.demo?demoPassword():temporaryPassword();central.addAccount({email:s.email,role:'student',collegeId:college.id,studentId:s.id,password,mustChange:!college.demo});if(!college.demo)accounts.push({name:s.name,email:s.email,password});}central.sql.prepare('UPDATE colleges SET name=?,campus=? WHERE id=?').run(incoming.settings.college.trim(),incoming.settings.campus.trim(),college.id);if(user.viewing)central.audit(user,'Changed college data as officer',college.id,incoming.activity[0]?.message||'');});store.bump();});return json(res,200,{revision:store.revision(),accounts});}
  }
  if(pathname.startsWith('/api/student/')){
    const user=mustAccount(req,'student'),college=central.college(user.college_id),store=central.storeOf(college.id),{sql}=store,studentId=user.student_id,student=store.one('students',studentId);
    if(pathname.startsWith('/api/student/subjects/')){needFeature(college,'subjects');return handleSubjects(req,res,url,store,studentId,body,json);}
    if(pathname==='/api/student/quest'||pathname.startsWith('/api/student/quest/')){needFeature(college,'codequest');return handleQuest(req,res,url,store,studentId,body,json);}
    if(pathname==='/api/student/lab'||pathname.startsWith('/api/student/lab/')){needFeature(college,'codelab');return handleLab(req,res,url,store,studentId,body,json);}
    if(pathname.startsWith('/api/student/prep')){needFeature(college,'prep');return handlePrep(req,res,url,store,studentId,body,json);}
    if(pathname==='/api/student/state'&&req.method==='GET')return json(res,200,studentState(store,studentId));
    if(pathname==='/api/student/profile'&&req.method==='PATCH'){
      const data=await body(req),updated={...student};updated.name=text(data.name,'Full name',120);updated.phone=text(data.phone,'Phone number',30,true);if(updated.phone&&!/^[+\d\s()-]{7,30}$/.test(updated.phone))throw fail(400,'Enter a valid phone number.');updated.bio=text(data.bio,'About you',1500,true);updated.cgpa=number(data.cgpa,'CGPA',0,10);updated.backlogs=number(data.backlogs,'Active backlogs',0,50);if(!Number.isInteger(updated.backlogs))throw fail(400,'Backlogs must be a whole number.');updated.graduation=String(number(data.graduation,'Graduation year',2020,2100));updated.branch=enumValue(data.branch,[...college.departments,student.branch],'department');
      if(!Array.isArray(data.skills)||data.skills.length>20)throw fail(400,'Use up to 20 skills.');updated.skills=[...new Set(data.skills.map(s=>text(s,'Skill',50)))];updated.links={};for(const key of ['github','linkedin','portfolio']){const value=text(data.links?.[key],key+' link',500,true);if(value){let parsed;try{parsed=new URL(value);}catch{throw fail(400,'Links must start with https:// or http://.');}if(!['http:','https:'].includes(parsed.protocol))throw fail(400,'Links must use http or https.');}updated.links[key]=value;}
      if(['name','cgpa','backlogs','branch','graduation'].some(k=>String(student[k]??'')!==String(updated[k]??'')))updated.status='Pending';store.transaction(()=>{store.put('students',updated);store.activity(`Student updated profile: ${updated.name}`);store.bump();});return json(res,200,{ok:true});
    }
    let match=pathname.match(/^\/api\/student\/drives\/(\d+)\/(apply|withdraw|save)$/);
    if(match&&req.method==='POST'){
      const drive=store.one('drives',Number(match[1]));if(!drive||drive.status==='Draft')throw fail(404,'Drive not found.');const action=match[2],existing=sql.prepare('SELECT data FROM applications WHERE student_id=? AND drive_id=?').get(studentId,drive.id),application=existing?JSON.parse(existing.data):null;
      if(action==='save'){const saved=sql.prepare('SELECT 1 FROM bookmarks WHERE student_id=? AND drive_id=?').get(studentId,drive.id);if(saved)sql.prepare('DELETE FROM bookmarks WHERE student_id=? AND drive_id=?').run(studentId,drive.id);else sql.prepare('INSERT INTO bookmarks(student_id,drive_id) VALUES(?,?)').run(studentId,drive.id);store.bump();return json(res,200,{saved:!saved});}
      if(action==='apply'){if(application&&application.stage!=='Withdrawn')throw fail(409,'You have already applied to this drive.');store.recalculate();const check=eligibility(store.one('students',studentId),drive,store.getMeta('settings',{}));if(!check.eligible)throw fail(422,check.reasons.join(' '));store.transaction(()=>{store.put('applications',{...(application||{}),id:application?.id||nextId(store,'applications'),student:studentId,drive:drive.id,stage:'Applied',appliedAt:now(),updatedAt:now(),history:[...(application?.history||[]),{stage:'Applied',at:now()}]});store.recalculate();store.activity(`${student.name} applied to ${drive.company}`);store.bump();});return json(res,201,{ok:true});}
      if(action==='withdraw'){if(!application||application.stage==='Withdrawn')throw fail(404,'Active application not found.');if(!store.getMeta('settings',{}).withdraw||!deadlineOpen(drive)||drive.status!=='Active')throw fail(422,'Withdrawals are not available for this drive.');if(application.stage==='Offer')throw fail(422,'Contact your placement officer to withdraw after an offer.');store.transaction(()=>{store.put('applications',{...application,stage:'Withdrawn',updatedAt:now(),history:[...(application.history||[]),{stage:'Withdrawn',at:now()}]});store.recalculate();store.activity(`${student.name} withdrew from ${drive.company}`);store.bump();});return json(res,200,{ok:true});}
    }
    match=pathname.match(/^\/api\/student\/offers\/(\d+)\/respond$/);
    if(match&&req.method==='POST'){const offer=store.one('offers',Number(match[1]));if(!offer||offer.student!==studentId)throw fail(404,'Offer not found.');if(offer.status!=='Offered')throw fail(409,'This offer already has a response. Contact your placement officer to change it.');const data=await body(req),status=enumValue(data.status,['Accepted','Declined'],'offer response');store.transaction(()=>{store.put('offers',{...offer,status,updatedAt:now()});store.recalculate();store.activity(`${student.name} ${status.toLowerCase()} the ${offer.company} offer`);store.bump();});return json(res,200,{ok:true});}
    match=pathname.match(/^\/api\/student\/events\/(\d+)\/register$/);
    if(match&&req.method==='POST'){const event=store.one('events',Number(match[1]));if(!event)throw fail(404,'Event not found.');if(new Date(`${event.date}T${event.time}:00+05:30`).getTime()<Date.now())throw fail(422,'Registration for this event has closed.');const registered=sql.prepare('SELECT 1 FROM registrations WHERE student_id=? AND event_id=?').get(studentId,event.id);if(registered)sql.prepare('DELETE FROM registrations WHERE student_id=? AND event_id=?').run(studentId,event.id);else sql.prepare('INSERT INTO registrations(student_id,event_id,created_at) VALUES(?,?,?)').run(studentId,event.id,now());store.bump();return json(res,200,{registered:!registered});}
    if(pathname==='/api/student/documents'&&req.method==='POST'){
      const data=await body(req),kind=enumValue(data.kind,['Resume','Academic record','Certificate','Offer letter'],'document type'),name=text(data.name,'File name',180).replace(/[\r\n/\\"]/g,'_');if(!name.toLowerCase().endsWith('.pdf'))throw fail(400,'Please upload a PDF file.');if(typeof data.content!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(data.content))throw fail(400,'Invalid file data.');const content=Buffer.from(data.content,'base64');if(content.length>5*1024*1024||content.length<5)throw fail(400,'PDF files must be between 5 bytes and 5 MB.');if(content.subarray(0,5).toString()!=='%PDF-')throw fail(400,'This file is not a PDF.');const count=sql.prepare('SELECT count(*) AS n FROM documents WHERE student_id=?').get(studentId).n;if(count>=20)throw fail(422,'You can store up to 20 documents. Remove an older document first.');let offerId=null;if(data.offerId){const o=store.one('offers',integer(data.offerId,'Offer'));if(!o||o.student!==studentId)throw fail(404,'Offer not found.');offerId=o.id;}const result=sql.prepare('INSERT INTO documents(student_id,kind,name,size,content,created_at,offer_id) VALUES(?,?,?,?,?,?,?)').run(studentId,kind,name,content.length,content,now(),offerId);store.bump();return json(res,201,{id:Number(result.lastInsertRowid)});
    }
    match=pathname.match(/^\/api\/student\/documents\/(\d+)$/);
    if(match&&(req.method==='GET'||req.method==='DELETE')){const doc=sql.prepare('SELECT * FROM documents WHERE id=? AND student_id=?').get(Number(match[1]),studentId);if(!doc)throw fail(404,'Document not found.');if(req.method==='DELETE'){sql.prepare('DELETE FROM documents WHERE id=? AND student_id=?').run(doc.id,studentId);store.bump();return json(res,200,{ok:true});}res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="document-${doc.id}.pdf"; filename*=UTF-8''${encodeURIComponent(doc.name)}`,'Content-Length':doc.size,'Cache-Control':'no-store'});return res.end(Buffer.from(doc.content));}
    if(pathname==='/api/student/notifications/read'&&req.method==='POST'){const data=await body(req);if(!Array.isArray(data.keys)||data.keys.length>1000)throw fail(400,'Invalid notifications.');const valid=new Set(studentState(store,studentId).notifications.map(n=>n.key));store.transaction(()=>{for(const key of data.keys)if(valid.has(key))sql.prepare('INSERT OR IGNORE INTO notification_reads(student_id,notification_key) VALUES(?,?)').run(studentId,key);});return json(res,200,{ok:true});}
  }
  if(pathname.startsWith('/api/'))throw fail(404,'Endpoint not found.');
  if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'Method not allowed.');
  // Code Lab pages load here from the other local address, so the browser gives them their own process. The sandbox header keeps them away from DriveReady's cookies and data.
  if(pathname==='/lab-frame'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':'sandbox allow-scripts allow-forms'});return res.end("<!doctype html><script>addEventListener('message',e=>{if(e.source!==parent||typeof e.data?.html!=='string')return;document.open();document.write(e.data.html);document.close();},{once:true});parent.postMessage({frame:true},'*')</script>");}
  const file=({'/':'index.html','/student':'student.html','/login':'login.html','/admin':'admin.html'})[pathname]||pathname.slice(1),allowed=['index.html','style.css','app.js','student.html','student.css','student.js','login.html','login.js','prep.js','prep.css','quest.js','quest.css','design.js','design.css','lab.js','lab.css','lab-officer.js','subjects.js','subjects.css','tour.js','tour.css','admin.html','admin.js','admin.css','theme.css'];if(!allowed.includes(file))throw fail(404,'Page not found.');const content=await readFile(path.join(root,file));res.writeHead(200,{'Content-Type':({'html':'text/html; charset=utf-8','css':'text/css; charset=utf-8','js':'text/javascript; charset=utf-8'})[file.split('.').pop()],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:content);
}
const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');try{const url=new URL(req.url,'http://localhost');if(!['GET','HEAD'].includes(req.method)&&req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)throw fail(403,'Cross-origin writes are not allowed.');await route(req,res,url);}catch(error){if(!res.headersSent){const status=error.status||(error.code==='ENOENT'?404:500);if(status===500)console.error(error);json(res,status,{error:status===500?'The server could not complete the request.':error.message});}else res.end();}});
server.listen(port,'127.0.0.1',()=>{console.log(`DriveReady: http://127.0.0.1:${port} · SQLite: ${central.storeOf(1).filename}`);if(!central.sql.prepare('SELECT 1 FROM admins').get())console.log(`Admin panel: open http://127.0.0.1:${port}/admin and enter this setup code: ${setupCode}`);});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{central.close();process.exit(0);}));
