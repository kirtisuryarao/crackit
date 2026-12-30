// The admin panel: colleges, people, shared content and records for the whole platform.
const pages={overview:'Overview',colleges:'Colleges',students:'Students',drives:'Shared drives',announcements:'Announcements',content:'Question bank',reports:'Reports',audit:'Activity log',admins:'Admins'};
const icons={overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',colleges:'M3 21h18 M5 21V9l7-5 7 5v12 M10 21v-6h4v6',students:'M20 21v-2a7 7 0 0 0-14 0v2 M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',drives:'M4 7h16v13H4z M8 7V3h8v4 M4 12h16',announcements:'M3 10v5h4l11 5V5L7 10z M21 9v7',content:'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',reports:'M4 3v18h18 M8 17v-5 M13 17V7 M18 17V4',audit:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l3 2',admins:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'};
const $=s=>document.querySelector(s),main=$('#main'),dialog=$('#dialog');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
const when=t=>t?new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Never';
const day=t=>t?new Date(t+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'';
const plural=(n,one,many=one+'s')=>`${n} ${n===1?one:many}`;
const pill=(label,color='gray')=>`<span class="pill ${color}">${esc(label)}</span>`;
let info,page='overview',collegeId=null,data=null,loadId=0,submitForm=null,confirmAction=null;
let studentQuery={q:'',college:''},questionQuery={q:'',category:'',state:''},contentTab='questions',auditCollege='';

function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('show'),4500);}
async function api(url,method='GET',body){
  const response=await fetch('/api/admin'+url,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined}),result=await response.json().catch(()=>({}));
  if(response.status===401){const e=new Error('Please sign in.');e.signIn=true;throw e;}
  if(!response.ok)throw new Error(result.error||'Something went wrong. Try again.');return result;
}
const isOwner=()=>info.me.role==='owner',canHelp=()=>info.me.role!=='viewer';
const heading=(title,subtitle,actions='')=>`<div class="page-heading"><div><h1>${esc(title)}</h1><p class="subtitle">${esc(subtitle)}</p></div><div class="heading-actions">${actions}</div></div>`;
const button=(label,action,extra='',primary=false)=>`<button type="button" class="${primary?'primary':''}" data-action="${action}" ${extra}>${label}</button>`;
const link=(label,action,extra='',danger=false)=>`<button type="button" class="text-btn ${danger?'danger':''}" data-action="${action}" ${extra}>${label}</button>`;
const table=(heads,rows,empty)=>rows.length?`<div class="table-wrap"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:`<div class="empty">${empty}</div>`;
const stats=items=>`<div class="stats">${items.map(([label,value,note])=>`<div class="stat"><div class="stat-top">${label}</div><div class="stat-value">${value}</div><div class="stat-bottom">${note}</div></div>`).join('')}</div>`;
const field=(label,name,value='',{type='text',full=false,hint='',attrs=''}={})=>`<label class="${full?'full':''}">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>${hint?`<small>${hint}</small>`:''}</label>`;
const area=(label,name,value='',{rows=4,code=false,hint='',attrs=''}={})=>`<label class="full">${label}<textarea name="${name}" rows="${rows}" class="${code?'code':''}" ${code?'spellcheck="false"':''} ${attrs}>${esc(value)}</textarea>${hint?`<small>${hint}</small>`:''}</label>`;
const select=(label,name,options,value='',full=false)=>`<label class="${full?'full':''}">${label}<select name="${name}">${options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`;}).join('')}</select></label>`;
const need='required';
const statusPill=c=>c.status==='suspended'?pill('Suspended','red'):pill('Active','green');
const paymentColor={Paid:'green',Due:'orange',Overdue:'red'};

function renderShell(){
  $('#sidebar').innerHTML=`<div class="brand"><span class="brandmark">↗</span><span>drive<span>ready</span></span></div><div class="navlabel" style="margin-top:34px">Platform admin</div><nav class="nav" aria-label="Admin navigation">${Object.entries(pages).filter(([k])=>k!=='admins'||isOwner()).map(([k,label])=>`<button data-page="${k}" class="${page===k?'active':''}" ${page===k?'aria-current="page"':''}>${icon(k)}${label}${k==='colleges'?`<span class="count">${info.colleges.length}</span>`:''}</button>`).join('')}</nav>`;
  $('#crumb').textContent=pages[page];document.title=`${pages[page]} · DriveReady admin`;$('#me-name').textContent=info.me.name;$('#me-role').textContent={owner:'Owner',support:'Support',viewer:'View only'}[info.me.role];$('#me-avatar').textContent=info.me.name.split(' ').filter(Boolean).map(n=>n[0]).slice(0,2).join('');
}
const loaders={
  overview:()=>null,colleges:()=>collegeId?api('/colleges/'+collegeId):null,students:()=>api('/students?'+new URLSearchParams(studentQuery)),drives:()=>api('/drives'),announcements:()=>api('/announcements'),
  content:()=>contentTab==='labs'?api('/labs'):api('/questions?'+new URLSearchParams(questionQuery)),reports:()=>null,audit:()=>api('/audit?college='+auditCollege),admins:()=>api('/admins')
};
const views={overview,colleges:()=>collegeId?collegeView():collegesView(),students:studentsView,drives:drivesView,announcements:announcementsView,content:contentView,reports:reportsView,audit:auditView,admins:adminsView};
// Reloads the numbers and the open page. Only the newest request may draw.
async function refresh(){
  const id=++loadId;
  try{const [overviewData,pageData]=await Promise.all([api('/overview'),loaders[page]()]);if(id!==loadId)return;info=overviewData;data=pageData;$('#sidebar').hidden=$('#workspace').hidden=false;draw();}
  catch(error){if(id!==loadId)return;if(error.signIn)return signIn();$('#workspace').hidden=false;main.innerHTML=`<div class="empty"><h3>This page could not load</h3><p>${esc(error.message)}</p>${button('Try again','retry','',true)}</div>`;}
}
function draw(){
  const active=document.activeElement,keep=active?.id&&main.contains(active)?{id:active.id,at:active.selectionStart}:null;
  renderShell();main.innerHTML=views[page]();
  if(keep){const el=document.getElementById(keep.id);el?.focus();if(keep.at!=null)try{el.setSelectionRange(keep.at,keep.at);}catch{}}
}
function go(target,id=null){page=pages[target]&&(target!=='admins'||!info||isOwner())?target:'overview';collegeId=id;history.replaceState(null,'','#'+page+(id?'/'+id:''));$('#sidebar').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');main.innerHTML='<div class="empty">Loading…</div>';window.scrollTo(0,0);return refresh();}
async function signIn(){const {needed}=await fetch('/api/admin/setup').then(r=>r.json());if(!needed){location.href='/login?role=admin';return;}
  $('#setup').hidden=false;$('#setup').innerHTML=`<form class="setup-card" id="setup-form"><div class="brand"><span class="brandmark">↗</span><span>drive<span>ready</span></span></div><h1>Create the first admin</h1><p class="subtitle">You will manage every college from here. Find the setup code in the window where DriveReady is running.</p><label>Setup code<input name="code" inputmode="numeric" autocomplete="off" required></label><label>Your name<input name="name" autocomplete="name" required></label><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Password<input name="password" type="password" autocomplete="new-password" minlength="10" required></label><p class="hint">Use at least 10 characters.</p><p class="form-error" role="alert"></p><button class="primary">Create admin</button></form>`;}

/* ---------- Pages ---------- */
function logItems(rows){return rows.length?`<ul class="log">${rows.map(r=>`<li><b>${esc(r.action)}</b>${r.college_name?` · ${esc(r.college_name)}`:''}${r.detail?`<br>${esc(r.detail)}`:''}<small>${esc(r.admin_name)} · ${when(r.at)}</small></li>`).join('')}</ul>`:'<div class="empty">Nothing recorded yet.</div>';}
function overview(){
  const c=info.colleges,sum=k=>c.reduce((n,x)=>n+x[k],0),students=sum('students'),placed=sum('placed'),attention=c.flatMap(x=>x.attention.map(text=>({x,text})));
  return heading('Platform overview','Every college on DriveReady, in one place.',isOwner()?button('＋ Add college','college-new','',true):'')+stats([['Colleges',c.length,`${c.filter(x=>x.status==='active').length} active`],['Students',students,`${sum('pending')} waiting for verification`],['Active drives',sum('activeDrives'),'open for applications'],['Students placed',placed,students?`${Math.round(placed/students*100)}% of all students`:'no students yet']])+
  `<div class="two"><section class="panel"><div class="panel-head"><h2>Needs attention</h2>${pill(attention.length,attention.length?'orange':'green')}</div>${attention.length?`<ul class="attention">${attention.map(({x,text})=>`<li><span><b>${esc(x.name)}</b><small>${esc(text)}</small></span>${link('Open','college-open',`data-id="${x.id}"`)}</li>`).join('')}</ul>`:'<div class="empty">Every college is in good order.</div>'}</section><section class="panel"><div class="panel-head"><h2>Latest admin activity</h2>${link('View all','page','data-target="audit"')}</div>${logItems(info.audit)}</section></div>`;
}
function collegesView(){
  return heading('Colleges','Add colleges and control who can use DriveReady.',isOwner()?button('＋ Add college','college-new','',true):'')+`<section class="panel">${table(['College','Status','Students','Placed','Officers','Plan',''],info.colleges.map(c=>`<tr><td><b>${esc(c.name)}</b><small>${esc(c.campus)}${c.demo?' · Demo accounts':''}</small></td><td>${statusPill(c)}</td><td>${c.students}${c.studentLimit!==null?` of ${c.studentLimit}`:''}</td><td>${c.placed}<small>${c.rate}%</small></td><td>${c.officers}</td><td>${esc(c.plan||'Not set')}${c.payment!=='Not set'?`<small>${esc(c.payment)}</small>`:''}</td><td><div class="actions">${link('Manage','college-open',`data-id="${c.id}" aria-label="Manage ${esc(c.name)}"`)}</div></td></tr>`),'No colleges yet.')}</section>`;
}
function collegeView(){
  const c=data.college,s=data.summary,id=`data-id="${c.id}"`,on=info.featureList.filter(f=>c.features[f.id]),off=info.featureList.filter(f=>!c.features[f.id]);
  return `<button class="back" data-action="page" data-target="colleges">← All colleges</button>`+heading(c.name,`${c.campus} · Batch of ${c.batch}`,(canHelp()?button('Open officer portal','view-as',id):'')+(isOwner()?(c.status==='active'?button('Suspend access','suspend',id):button('Restore access','restore',id,true)):''))+
  (c.status==='suspended'?'<div class="notice">Access is suspended. Officers and students of this college cannot sign in. Their data is kept.</div>':'')+(s.error?`<div class="notice">${esc(s.error)}</div>`:'')+
  stats([['Students',s.students,c.studentLimit!==null?`limit ${c.studentLimit}`:'no limit'],['Waiting for verification',s.pending,`${s.verified} verified`],['Placed',s.placed,`${s.rate}% of students`],['Active drives',s.activeDrives,`${s.offers} offers recorded`]])+
  `<div class="two"><div><section class="panel"><div class="panel-head"><h2>Placement officers</h2>${canHelp()?link('＋ Add officer','officer-new',id):''}</div>${table(['Officer','Last sign-in',''],data.officers.map(o=>`<tr><td><b>${esc(o.name)}</b><small>${esc(o.email)}</small>${o.disabled?pill('Turned off','red'):o.mustChange?pill('Has a temporary password','orange'):''}</td><td>${when(o.lastLogin)}</td><td>${accountActions(o)}</td></tr>`),'No placement officer yet. Add one so this college can start.')}</section>
  <section class="panel"><div class="panel-head"><h2>Students</h2>${canHelp()?link('Import from CSV','import',id):''}</div><div class="panel-body"><p class="subtitle">${plural(s.students,'student')} in this college. Officers can also add students in their own portal.</p>${link('View students','college-students',id)}</div></section>
  <section class="panel"><div class="panel-head"><h2>Recent activity</h2></div>${logItems(data.audit)}</section></div>
  <div><section class="panel"><div class="panel-head"><h2>Details</h2>${isOwner()?link('Edit','college-details',id):''}</div><div class="panel-body"><p class="subtitle"><b>${esc(c.contactName||'No contact person')}</b><br>${esc(c.contactEmail||'No contact email')}<br>${esc(c.contactPhone||'No contact phone')}<br>Added ${when(c.createdAt)}</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Features and limits</h2>${isOwner()?link('Edit','college-access',id):''}</div><div class="panel-body"><p class="subtitle"><b>On:</b> ${esc(on.map(f=>f.name).join(', ')||'None')}<br><b>Off:</b> ${esc(off.map(f=>f.name).join(', ')||'None')}<br><b>Student limit:</b> ${c.studentLimit??'No limit'}<br><b>Departments:</b> ${esc(c.departments.join(', '))}</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Plan and payment</h2>${isOwner()?link('Edit','college-plan',id):''}</div><div class="panel-body"><p class="subtitle"><b>${esc(c.plan||'No plan recorded')}</b> ${c.payment!=='Not set'?pill(c.payment,paymentColor[c.payment]):''}<br>${c.renewsOn?`Renews on ${day(c.renewsOn)}`:'No renewal date'}${c.planNote?`<br>${esc(c.planNote)}`:''}</p><p class="hint">This is a record only. DriveReady does not take payments.</p></div></section>
  <section class="panel"><div class="panel-head"><h2>Backups</h2>${isOwner()?link('Back up now','backup',id):''}</div>${table(['Backup',''],data.backups.map(b=>`<tr><td>${when(b.at)}<small>${(b.size/1048576).toFixed(1)} MB${b.file.startsWith('before-')?' · made before the admin panel was added':''}</small></td><td><div class="actions">${isOwner()?`<a href="/api/admin/backups/${encodeURIComponent(b.file)}">Download</a>${link('Delete','backup-delete',`data-file="${esc(b.file)}"`,true)}`:''}</div></td></tr>`),'No backups yet.')}</section></div></div>`;
}
const accountActions=a=>canHelp()&&(a.id||a.account)?`<div class="actions">${link('Reset password','account-reset',`data-id="${a.id||a.account}" data-name="${esc(a.name)}"`)}${a.disabled?link('Turn on','account-on',`data-id="${a.id||a.account}"`):link('Turn off','account-off',`data-id="${a.id||a.account}" data-name="${esc(a.name)}"`,true)}</div>`:'';
const collegeOptions=value=>[['','All colleges'],...info.colleges.map(c=>[c.id,c.name+' · '+c.campus])].map(([v,t])=>`<option value="${v}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`).join('');
function studentsView(){
  return heading('Students','Find a student in any college and help them get back in.')+`<section class="panel"><div class="toolbar"><input class="search" id="student-search" value="${esc(studentQuery.q)}" placeholder="Name, roll number or email" aria-label="Search students"><select id="student-college" aria-label="College">${collegeOptions(studentQuery.college)}</select><small>${data.total>data.students.length?`Showing the first ${data.students.length} of ${data.total}`:plural(data.total,'student')}</small></div>${table(['Student','College','Department','Profile','Last sign-in',''],data.students.map(s=>`<tr><td><b>${esc(s.name)}</b><small>${esc(s.roll)} · ${esc(s.email)}</small></td><td>${esc(s.college)}</td><td>${esc(s.branch)}<small>CGPA ${esc(s.cgpa)}</small></td><td>${s.disabled?pill('Turned off','red'):pill(s.status,s.status==='Verified'?'green':'orange')} ${s.placement==='Placed'?pill('Placed','blue'):''}</td><td>${when(s.lastLogin)}</td><td>${accountActions(s)}</td></tr>`),'No students match.')}</section>`;
}
function drivesView(){
  return heading('Shared drives','Publish one company drive to several colleges.',isOwner()?button('＋ Share a drive','drive-new','',true):'')+`<section class="panel">${table(['Company and role','Package','Deadline','Colleges','Applicants',''],data.drives.map(d=>`<tr><td><b>${esc(d.company)}</b><small>${esc(d.role)}</small></td><td>₹${esc(d.ctc)} LPA<small>${esc(d.type)}</small></td><td>${day(d.deadline)}</td><td>${d.closed?pill('Closed'):''}<small>${d.colleges.map(c=>`${esc(c.name)}: ${esc(c.status)}`).join('<br>')}</small></td><td>${d.colleges.reduce((n,c)=>n+c.applicants,0)}</td><td><div class="actions">${isOwner()&&!d.closed?link('Edit','drive-edit',`data-id="${d.id}"`)+link('Close','drive-close',`data-id="${d.id}" data-name="${esc(d.company)}"`,true):''}</div></td></tr>`),'No shared drives yet. Officers still create their own drives in their portal.')}</section>`;
}
function announcementsView(){
  return heading('Announcements','Send one message to all colleges or to the ones you choose.',canHelp()?button('＋ New announcement','announce-new','',true):'')+`<div class="notice">Announcements appear in the portals. DriveReady does not send email or SMS.</div><section class="panel">${table(['Message','Audience','Colleges','Sent'],data.announcements.map(a=>`<tr><td style="white-space:normal"><b>${esc(a.title)}</b><small>${esc(a.body)}</small></td><td>${esc(a.audience==='Coordinators'?'Placement officers':a.audience)}</td><td>${a.colleges.length}<small>${esc(a.colleges.slice(0,3).join(', '))}${a.colleges.length>3?'…':''}</small></td><td>${when(a.created_at)}</td></tr>`),'Nothing sent yet.')}</section>`;
}
const flags=x=>(x.hidden?pill('Hidden','red'):pill('Visible','green'))+(x.custom?' '+pill('Added by you','blue'):x.edited?' '+pill('Edited','orange'):'');
function contentView(){
  const labs=contentTab==='labs';
  return heading('Question bank','Changes reach every college that has the feature turned on.',isOwner()?labs?button('＋ Add lab','lab-new','',true):button('＋ Add question','question-new','',true):'')+`<div class="tabs"><button class="${labs?'':'active'}" data-action="content-tab" data-tab="questions">Code Quest questions</button><button class="${labs?'active':''}" data-action="content-tab" data-tab="labs">Code Lab projects</button></div><section class="panel">`+(labs?
    table(['Lab','Language','Level','Status',''],data.labs.map(l=>`<tr><td><b>${esc(l.title)}</b><small>${esc(l.track)}</small></td><td>${esc(l.language)}</td><td>${esc(l.difficulty)}</td><td>${flags(l)}</td><td>${isOwner()?`<div class="actions">${link('Edit','lab-edit',`data-id="${l.id}"`)}${link(l.hidden?'Show':'Hide','lab-toggle',`data-id="${l.id}" data-hidden="${!l.hidden}"`)}</div>`:''}</td></tr>`),'No labs.'):
    `<div class="toolbar"><input class="search" id="question-search" value="${esc(questionQuery.q)}" placeholder="Title or topic" aria-label="Search questions"><select id="question-category" aria-label="Section"><option value="">All sections</option>${data.categories.map(c=>`<option ${c===questionQuery.category?'selected':''}>${esc(c)}</option>`).join('')}</select><select id="question-state" aria-label="Status">${[['','Any status'],['hidden','Hidden'],['custom','Added by you'],['edited','Edited']].map(([v,t])=>`<option value="${v}" ${v===questionQuery.state?'selected':''}>${t}</option>`).join('')}</select><small>${data.total>data.questions.length?`Showing the first ${data.questions.length} of ${data.total}`:plural(data.total,'question')}</small></div>`+
    table(['Question','Section','Level','Status',''],data.questions.map(p=>`<tr><td style="white-space:normal"><b>${esc(p.title)}</b><small>${esc(p.topic)}</small></td><td>${esc(p.category)}</td><td>${esc(p.level)}</td><td>${flags(p)}</td><td>${isOwner()?`<div class="actions">${link('Edit','question-edit',`data-id="${p.id}"`)}${link(p.hidden?'Show':'Hide','question-toggle',`data-id="${p.id}" data-hidden="${!p.hidden}"`)}</div>`:''}</td></tr>`),'No questions match.'))+'</section>';
}
function reportsView(){
  const rows=[...info.colleges].sort((a,b)=>b.rate-a.rate);
  return heading('Reports','Compare placement results between colleges.',button('↓ Export CSV','report-export','',true))+`<section class="panel"><div class="panel-head"><h2>Placement rate</h2><small>Placed students out of all students</small></div><div class="bars">${rows.map(c=>`<div class="row"><span>${esc(c.name)}<small>${esc(c.campus)}</small></span><div class="progress" role="img" aria-label="${c.rate}%"><i style="width:${c.rate}%"></i></div><b>${c.rate}%</b></div>`).join('')}</div></section><section class="panel">${table(['College','Students','Verified','Placed','Active drives','Offers','Average package','Highest package'],rows.map(c=>`<tr><td><b>${esc(c.name)}</b><small>${esc(c.campus)}</small></td><td>${c.students}</td><td>${c.verified}</td><td>${c.placed}</td><td>${c.activeDrives}</td><td>${c.offers}</td><td>${c.offers?`₹${c.averagePackage} LPA`:'No offers'}</td><td>${c.offers?`₹${c.highestPackage} LPA`:'No offers'}</td></tr>`),'No colleges yet.')}</section><p class="hint">Each college decides whether a student counts as placed when an offer is made or accepted. Packages cover all recorded offers.</p>`;
}
function auditView(){return heading('Activity log','What each admin changed, and when.')+`<section class="panel"><div class="toolbar"><select id="audit-college" aria-label="College">${collegeOptions(auditCollege)}</select></div>${logItems(data.rows)}${data.more?`<div class="empty">${button('Show older activity','audit-more')}</div>`:''}</section>`;}
function adminsView(){
  return heading('Admins','Give team members the access they need.',button('＋ Add admin','admin-new','',true))+`<div class="notice"><b>Owner:</b> everything. <b>Support:</b> officers, students, announcements and opening an officer portal. <b>View only:</b> can look but not change anything.</div><section class="panel">${table(['Admin','Role','Last sign-in',''],data.admins.map(a=>`<tr><td><b>${esc(a.name)}</b><small>${esc(a.email)}</small>${a.disabled?pill('Turned off','red'):a.mustChange?pill('Has a temporary password','orange'):''}</td><td>${{owner:'Owner',support:'Support',viewer:'View only'}[a.role]}</td><td>${when(a.lastLogin)}</td><td>${a.id===info.me.id?'<small>This is you</small>':`<div class="actions">${link('Change role','admin-role',`data-id="${a.id}" data-role="${a.role}" data-name="${esc(a.name)}"`)}${link('Reset password','admin-reset',`data-id="${a.id}" data-name="${esc(a.name)}"`)}${a.disabled?link('Turn on','admin-on',`data-id="${a.id}"`):link('Turn off','admin-off',`data-id="${a.id}" data-name="${esc(a.name)}"`,true)}</div>`}</td></tr>`),'')}</section>`;
}

/* ---------- Dialogs ---------- */
function openForm(title,body,submit,onSubmit){submitForm=onSubmit;dialog.innerHTML=`<form id="dialog-form"><div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon" data-action="close" aria-label="Close">×</button></div><div class="modal-body">${body}<p class="form-error" role="alert"></p></div><div class="modal-foot"><button type="button" data-action="close">Cancel</button><button class="primary">${esc(submit)}</button></div></form>`;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;}
function confirmDialog(title,message,label,action){confirmAction=action;dialog.innerHTML=`<div class="modal-head"><h2>${esc(title)}</h2></div><div class="modal-body"><p class="subtitle">${esc(message)}</p><p class="form-error" role="alert"></p></div><div class="modal-foot"><button data-action="close">Cancel</button><button class="primary" data-action="confirm">${esc(label)}</button></div>`;dialog.showModal();}
let credentials=[];
function showAccounts(accounts){credentials=accounts;dialog.innerHTML=`<div class="modal-head"><h2>Share the sign-in details</h2></div><div class="modal-body"><p class="subtitle">Copy these now. The temporary passwords are shown only once, and each person chooses a new password when they first sign in.</p><div class="creds">${table(['Name','Email','Temporary password'],accounts.map(a=>`<tr><td>${esc(a.name||'Student')}</td><td>${esc(a.email)}</td><td><code>${esc(a.password)}</code></td></tr>`),'')}</div></div><div class="modal-foot">${button('↓ Download CSV','creds-download')}${button('I have saved them','close','',true)}</div>`;if(!dialog.open)dialog.showModal();}
async function finish(result,message){if(result?.accounts?.length)showAccounts(result.accounts);else dialog.close();await refresh();if(message)toast(message);}
function csv(name,rows){const keys=Object.keys(rows[0]||{}),clean=v=>{let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';},a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+[keys,...rows.map(r=>keys.map(k=>r[k]))].map(r=>r.map(clean).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const values=form=>Object.fromEntries(new FormData(form));
const checked=(form,name)=>[...form.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
const featureFields=features=>`<fieldset><legend>Features</legend>${info.featureList.map(f=>`<label class="switch"><input type="checkbox" name="feature" value="${f.id}" ${features[f.id]?'checked':''}><span><b>${esc(f.name)}</b>${esc(f.about)}</span></label>`).join('')}</fieldset>`;
const accessValues=form=>{const on=checked(form,'feature');return {features:Object.fromEntries(info.featureList.map(f=>[f.id,on.includes(f.id)])),departments:form.elements.departments.value.split('\n').map(d=>d.trim()).filter(Boolean),studentLimit:form.elements.studentLimit.value};};
const collegeChecks=(locked=[])=>`<fieldset><legend>Colleges</legend><label class="switch"><input type="checkbox" id="all-colleges"><span><b>All active colleges</b></span></label><div class="checks">${info.colleges.map(c=>`<label><input type="checkbox" name="college" value="${c.id}" ${locked.includes(c.id)?'checked disabled':''}><span>${esc(c.name)}<small>${esc(c.campus)}${c.status==='suspended'?' · suspended':''}</small></span></label>`).join('')}</div></fieldset>`;
const chosenColleges=form=>form.querySelector('#all-colleges').checked?'all':checked(form,'college').map(Number);
const detailFields=(c={})=>field('College name','name',c.name,{attrs:need})+field('Campus','campus',c.campus,{attrs:need})+field('Graduating batch','batch',c.batch||new Date().getFullYear()+1,{type:'number',attrs:need+' min="2020" max="2100"'})+field('Contact person','contactName',c.contactName)+field('Contact email','contactEmail',c.contactEmail,{type:'email'})+field('Contact phone','contactPhone',c.contactPhone);
const accessFields=c=>field('Student limit','studentLimit',c.studentLimit??'',{type:'number',attrs:'min="1"',hint:'Leave empty for no limit.'})+area('Departments, one per line','departments',c.departments.join('\n'),{rows:6,attrs:need});
const driveFields=(d={})=>`<div class="form-grid">${field('Company','company',d.company,{attrs:need})}${field('Role','role',d.role,{attrs:need})}${select('Job type','type',['Full-time','Internship','Internship+PPO'],d.type)}${field('Package (LPA)','ctc',d.ctc,{type:'number',attrs:need+' min="0" step="0.1"'})}${field('Location','location',d.location,{attrs:need})}${field('Application deadline','deadline',d.deadline,{type:'date',attrs:need})}${field('Minimum CGPA','cgpa',d.cgpa??'',{type:'number',attrs:need+' min="0" max="10" step="0.1"'})}${field('Eligible departments','branches',d.branches||'All engineering branches',{attrs:need,hint:'Separate names with commas.'})}${area('Role description','description',d.description,{attrs:need})}</div>`;

const caseRow=(t={args:[],expected:''},blank=false)=>`<div class="case"><label>Inputs, as a list<input name="args" value="${blank?'':esc(JSON.stringify(t.args))}" placeholder="[[1, 2], 5]" required></label><label>Expected answer<input name="expected" value="${blank?'':esc(JSON.stringify(t.expected))}" placeholder="7" required></label><label>Hidden<input type="checkbox" name="hidden" ${t.hidden?'checked':''}></label>${link('Remove','case-remove','',true)}</div>`;
function questionFields(kind,p={}){
  const level=select('Level','level',['Easy','Medium','Hard'],p.level),topic=field('Topic','topic',p.topic,{attrs:need});
  if(kind==='quiz'){const t=p.tests?.[0]||{args:['','','',''],expected:0};return `<div class="form-grid">${p.id?'':select('Section','category',['Computer science','Linux shell'])}${topic}${level}${area('Question','description',p.description,{rows:3,attrs:need})}</div><fieldset><legend>Answers. Select the right one. Empty rows are left out.</legend>${Array.from({length:6},(_,i)=>`<label class="switch"><input type="radio" name="answer" value="${i}" aria-label="Answer ${i+1} is right" ${i===t.expected?'checked':''}><input name="option" value="${esc(t.args[i]??'')}" aria-label="Answer ${i+1}" style="width:100%!important;margin:0!important;flex:1"></label>`).join('')}</fieldset><div class="form-grid" style="margin-top:18px">${area('Explanation, shown after solving','solution',p.solution,{rows:3})}</div>`;}
  const title=field('Title','title',p.title,{attrs:need}),about=area('Description','description',p.description,{rows:6,attrs:need}),hint=area('Hint','hint',p.hint,{rows:2});
  if(kind==='text')return `<div class="form-grid">${title}${topic}${level}${about}${hint}</div><p class="hint">Test cases and solutions of built-in questions stay as they are.</p>`;
  if(kind==='sql')return `<div class="form-grid">${title}${topic}${level}${about}${hint}${area('Solution query','solution',p.solution,{rows:5,code:true,attrs:need,hint:'Answers are compared with this query on two sample data sets. It uses the same tables as the other SQL questions.'})}</div>`;
  return `<div class="form-grid">${title}${topic}${level}${field('Function line','signature',p.signature||'function solve(numbers)',{attrs:need,hint:'Keep the name solve.'})}${about}${hint}${area('Solution in JavaScript','solution',p.solution||'function solve(numbers) {\n  \n}',{rows:8,code:true,attrs:need,hint:'It is checked against your test cases before saving.'})}</div><fieldset><legend>Test cases, written as JSON</legend><div id="cases">${p.tests?.length?p.tests.map(t=>caseRow(t)).join(''):caseRow({},true)}</div>${link('＋ Add test case','case-add')}</fieldset>`;
}
// Runs the solution in a separate worker so an endless loop cannot freeze the page.
function checkSolution(code,tests){return new Promise((resolve,reject)=>{
  const source=`onmessage=e=>{try{const solve=new Function(e.data.code+'\\nreturn solve;')();postMessage({out:e.data.tests.map(t=>{const r=solve(...t.args);return r===undefined?null:JSON.stringify(r);})});}catch(x){postMessage({error:String(x&&x.message||x)});}}`,url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),worker=new Worker(url);
  const end=fn=>{clearTimeout(timer);worker.terminate();URL.revokeObjectURL(url);fn();},timer=setTimeout(()=>end(()=>reject(new Error('The solution took longer than 3 seconds.'))),3000);
  worker.onmessage=({data:r})=>end(()=>{if(r.error)return reject(new Error('The solution stopped with an error: '+r.error));const bad=r.out.findIndex((o,i)=>o!==JSON.stringify(tests[i].expected));bad<0?resolve():reject(new Error(`Test case ${bad+1} fails. The solution returned ${r.out[bad]??'nothing'}, and you expect ${JSON.stringify(tests[bad].expected)}.`));});
  worker.onerror=()=>end(()=>reject(new Error('The solution could not run.')));worker.postMessage({code,tests});
});}
async function questionValues(form,kind){
  const d=values(form);
  if(kind==='quiz'){const all=[...form.querySelectorAll('[name=option]')].map(x=>x.value.trim()),right=all[Number(d.answer)];if(!right)throw new Error('Select the right answer, and make sure it is not empty.');const options=all.filter(Boolean);return {...d,options,answer:options.indexOf(right)};}
  if(kind!=='javascript')return d;
  const tests=[...form.querySelectorAll('.case')].map((row,i)=>{const read=(name,what)=>{try{return JSON.parse(row.querySelector(`[name=${name}]`).value);}catch{throw new Error(`Test case ${i+1}: the ${what} is not valid JSON. Put text in double quotes.`);}};const args=read('args','input');if(!Array.isArray(args))throw new Error(`Test case ${i+1}: write the inputs as a list, for example [[1, 2], 5].`);return {args,expected:read('expected','expected answer'),hidden:row.querySelector('[name=hidden]').checked};});
  await checkSolution(d.solution,tests);return {...d,tests};
}
const labTemplate=`@@lab my-first-lab
title: My first lab
summary: One sentence about the project
track: Python
language: Python
runtime: python
difficulty: Beginner
type: Build
industry: Education
minutes: 20
skills: functions, strings
team: Solo
entry: main.py
@@brief
Say what the student should build.
@@file main.py
def greet(name):
    pass
@@tests
@check("greets by name")
def _():
    from main import greet
    assert greet("Asha") == "Hello, Asha!"
@@solution main.py
def greet(name):
    return f"Hello, {name}!"
`;
function importForm(id){
  let text='';
  openForm('Import students',`<p class="subtitle">Choose a CSV file. Its first line needs these columns: <b>name, roll, email, department, cgpa</b>. You can also add phone, backlogs and graduation. New students start as waiting for verification.</p><p>${link('↓ Download an example','import-example')}</p><label>CSV file<input type="file" id="import-file" accept=".csv,text/csv" required style="display:block;width:100%;margin-top:7px"></label><div id="import-result" aria-live="polite"></div>`,'Check file',async form=>{
    if(!text)throw new Error('Choose a CSV file.');const commit=form.dataset.ready==='yes';if(commit)form.querySelector('.modal-foot .primary').textContent='Importing…';
    const r=await api(`/colleges/${id}/import`,'POST',{csv:text,commit});if(r.accounts)return finish(r,plural(r.accounts.length,'student')+' imported.');
    form.dataset.ready=r.errorCount?'':'yes';form.querySelector('.modal-foot .primary').textContent=r.errorCount?'Check file':`Import ${plural(r.ready,'student')}`;
    $('#import-result').innerHTML=r.errorCount?`<div class="notice" style="margin-top:16px"><b>${plural(r.errorCount,'line')} to fix. Nothing was imported.</b><br>${r.errors.map(e=>`Line ${e.line}: ${esc(e.message)}`).join('<br>')}</div>`:`<div class="notice" style="margin-top:16px">The file is ready. It adds ${plural(r.ready,'student')}, starting with ${esc(r.sample[0].name)}.</div>`;
  });
  $('#import-file').addEventListener('change',async e=>{text=e.target.files[0]?await e.target.files[0].text():'';const form=$('#dialog-form');form.dataset.ready='';form.querySelector('.modal-foot .primary').textContent='Check file';$('#import-result').innerHTML='';});
}

/* ---------- Actions ---------- */
const actions={
  retry:()=>refresh(),page:el=>go(el.dataset.target),close:()=>dialog.close(),
  confirm:async el=>{el.disabled=true;try{await confirmAction();}catch(error){el.disabled=false;const box=dialog.querySelector('.form-error');if(box)box.textContent=error.message;else toast(error.message);}},
  logout:async()=>{await fetch('/api/logout?role=admin',{method:'POST'});location.href='/login?role=admin';},
  password:()=>openForm('Change your password',`<div class="form-grid">${field('Current password','password','',{type:'password',full:true,attrs:need+' autocomplete="current-password"'})}${field('New password','newPassword','',{type:'password',full:true,attrs:need+' minlength="10" autocomplete="new-password"',hint:'Use at least 10 characters.'})}</div>`,'Save password',async f=>finish(await api('/password','POST',values(f)),'Your password is changed.')),
  'college-open':el=>go('colleges',Number(el.dataset.id)),
  'college-students':el=>{studentQuery={q:'',college:el.dataset.id};go('students');},
  'college-new':()=>openForm('Add a college',`<div class="form-grid">${detailFields()}${field('First officer’s name','officerName','')}${field('First officer’s email','officerEmail','',{type:'email',hint:'You can also add officers later.'})}${accessFields({departments:info.defaultDepartments})}</div>${featureFields({prep:true,subjects:true,codequest:true})}`,'Add college',async f=>{const r=await api('/colleges','POST',{...values(f),...accessValues(f)});page='colleges';collegeId=r.id;history.replaceState(null,'','#colleges/'+r.id);await finish(r,'College added.');}),
  'college-details':()=>openForm('Edit details',`<div class="form-grid">${detailFields(data.college)}</div>`,'Save',async f=>finish(await api('/colleges/'+collegeId,'PATCH',{section:'details',...values(f)}),'Details saved.')),
  'college-access':()=>openForm('Features and limits',`<div class="form-grid">${accessFields(data.college)}</div>${featureFields(data.college.features)}`,'Save',async f=>finish(await api('/colleges/'+collegeId,'PATCH',{section:'access',...accessValues(f)}),'Features and limits saved.')),
  'college-plan':()=>{const c=data.college;openForm('Plan and payment',`<div class="form-grid">${field('Plan name','plan',c.plan,{hint:'For example Trial, Basic or Annual.'})}${field('Renewal date','renewsOn',c.renewsOn,{type:'date'})}${select('Payment status','payment',['Not set','Paid','Due','Overdue'],c.payment)}${area('Note','planNote',c.planNote,{rows:3})}</div>`,'Save',async f=>finish(await api('/colleges/'+collegeId,'PATCH',{section:'plan',...values(f)}),'Plan saved.'));},
  suspend:()=>confirmDialog('Suspend this college?',`Officers and students of ${data.college.name} are signed out and cannot sign in. Their data is kept, and you can restore access at any time.`,'Suspend access',async()=>finish(await api('/colleges/'+collegeId,'PATCH',{section:'status',status:'suspended'}),'Access suspended.')),
  restore:async()=>finish(await api('/colleges/'+collegeId,'PATCH',{section:'status',status:'active'}),'Access restored.'),
  'view-as':()=>confirmDialog('Open the officer portal?',`You will see ${data.college.name} as its placement officer for up to one hour. Any change you make is real and is recorded in the activity log. If you are signed in as an officer in this browser, that session ends.`,'Open portal',async()=>{const r=await api(`/colleges/${collegeId}/open`,'POST',{});location.href=r.redirect;}),
  'officer-new':()=>openForm('Add a placement officer',`<div class="form-grid">${field('Full name','name','',{attrs:need})}${field('Email','email','',{type:'email',attrs:need})}</div>`,'Add officer',async f=>finish(await api(`/colleges/${collegeId}/officers`,'POST',values(f)),'Officer added.')),
  'account-reset':el=>confirmDialog('Reset this password?',`${el.dataset.name} is signed out and gets a temporary password that you pass on.`,'Reset password',async()=>finish(await api(`/accounts/${el.dataset.id}/reset`,'POST',{}))),
  'account-off':el=>confirmDialog('Turn off this account?',`${el.dataset.name} is signed out and cannot sign in until you turn the account on again. Their data is kept.`,'Turn off',async()=>finish(await api('/accounts/'+el.dataset.id,'PATCH',{disabled:true}),'Account turned off.')),
  'account-on':async el=>finish(await api('/accounts/'+el.dataset.id,'PATCH',{disabled:false}),'Account turned on.'),
  import:()=>importForm(collegeId),
  'import-example':()=>csv('students-example',[{name:'Asha Verma',roll:'BT2024001',email:'asha@college.edu',department:data.college.departments[0],cgpa:'8.4',phone:'',backlogs:'0',graduation:data.college.batch}]),
  'creds-download':()=>csv('driveready-sign-in-details',credentials.map(a=>({name:a.name,email:a.email,'temporary password':a.password}))),
  backup:async el=>{el.disabled=true;await api(`/colleges/${collegeId}/backups`,'POST',{});await refresh();toast('Backup made.');},
  'backup-delete':el=>confirmDialog('Delete this backup?','The backup file is removed for good. The college itself is not affected.','Delete backup',async()=>finish(await api('/backups/'+encodeURIComponent(el.dataset.file),'DELETE'),'Backup deleted.')),
  'drive-new':()=>openForm('Share a drive',driveFields()+`<div class="form-grid" style="margin-top:18px">${select('When shared','status',[['Active','Open to students now'],['Draft','Let each officer review it first']],'Active',true)}</div>`+collegeChecks(),'Share drive',async f=>finish(await api('/drives','POST',{...values(f),colleges:chosenColleges(f)}),'Drive shared.')),
  'drive-edit':el=>{const d=data.drives.find(d=>d.id===Number(el.dataset.id));openForm('Edit shared drive',`<p class="subtitle">Saving replaces these details in every college, including edits by officers.</p>`+driveFields(d)+collegeChecks(d.colleges.map(c=>c.id)),'Save drive',async f=>finish(await api('/drives/'+d.id,'PATCH',{...values(f),colleges:chosenColleges(f)}),'Drive saved.'));},
  'drive-close':el=>confirmDialog('Close this drive?',`${el.dataset.name} stops taking applications in every college. Existing applications are kept.`,'Close drive',async()=>finish(await api('/drives/'+el.dataset.id,'PATCH',{close:true}),'Drive closed.')),
  'announce-new':()=>openForm('New announcement',`<div class="form-grid">${field('Title','title','',{full:true,attrs:need+' maxlength="200"'})}${area('Message','body','',{rows:5,attrs:need})}${select('Audience','audience',['All students','Final-year students',['Coordinators','Placement officers only']],'All students',true)}</div>${collegeChecks()}`,'Send announcement',async f=>{const r=await api('/announcements','POST',{...values(f),colleges:chosenColleges(f)});await finish(null,`Sent to ${plural(r.sent,'college')}.`);}),
  'content-tab':el=>{contentTab=el.dataset.tab;return refresh();},
  'question-new':()=>openForm('Add a question',`<div class="form-grid">${select('Question type','kind',[['quiz','Multiple choice'],['javascript','Coding'],['sql','SQL']],'quiz',true)}</div><div id="question-fields" style="margin-top:18px">${questionFields('quiz')}</div>`,'Add question',async f=>{const kind=f.elements.kind.value;finish(await api('/questions','POST',{...await questionValues(f,kind),kind}),'Question added.');}),
  'question-edit':async el=>{const {question:p}=await api('/questions/'+el.dataset.id),kind=p.language==='quiz'?'quiz':p.custom?p.language:'text';openForm('Edit question',questionFields(kind,p)+(p.edited?`<p style="margin-top:16px">${link('Put back the original question','question-reset',`data-id="${p.id}"`)}</p>`:''),'Save question',async f=>finish(await api('/questions/'+p.id,'PATCH',await questionValues(f,kind)),'Question saved.'));},
  'question-reset':async el=>finish(await api('/questions/'+el.dataset.id,'PATCH',{reset:true}),'The original question is back.'),
  'question-toggle':async el=>{const hidden=el.dataset.hidden==='true';await api('/questions/'+el.dataset.id,'PATCH',{hidden});await refresh();toast(hidden?'Question hidden from students.':'Question visible again.');},
  'case-add':()=>$('#cases').insertAdjacentHTML('beforeend',caseRow({},true)),'case-remove':el=>{if(document.querySelectorAll('.case').length>1)el.closest('.case').remove();},
  'lab-new':()=>labForm('Add a lab',labTemplate,source=>api('/labs','POST',{source}),'Lab added.'),
  'lab-edit':async el=>{const l=await api('/labs/'+el.dataset.id);labForm('Edit lab',l.source,source=>api('/labs/'+l.id,'PATCH',{source}),'Lab saved.',l.edited?`<p style="margin-top:16px">${link('Put back the original lab','lab-reset',`data-id="${l.id}"`)}</p>`:'');},
  'lab-reset':async el=>finish(await api('/labs/'+el.dataset.id,'PATCH',{reset:true}),'The original lab is back.'),
  'lab-toggle':async el=>{const hidden=el.dataset.hidden==='true';await api('/labs/'+el.dataset.id,'PATCH',{hidden});await refresh();toast(hidden?'Lab hidden from students.':'Lab visible again.');},
  'report-export':()=>csv('college-report',info.colleges.map(c=>({college:c.name,campus:c.campus,status:c.status,students:c.students,verified:c.verified,placed:c.placed,'placement rate %':c.rate,'active drives':c.activeDrives,offers:c.offers,'average package LPA':c.averagePackage,'highest package LPA':c.highestPackage}))),
  'audit-more':async()=>{const r=await api(`/audit?college=${auditCollege}&before=${data.rows.at(-1).id}`);data={rows:[...data.rows,...r.rows],more:r.more};draw();},
  'admin-new':()=>openForm('Add an admin',`<div class="form-grid">${field('Full name','name','',{attrs:need})}${field('Email','email','',{type:'email',attrs:need})}${select('Role','role',[['support','Support'],['viewer','View only'],['owner','Owner']],'support',true)}</div>`,'Add admin',async f=>finish(await api('/admins','POST',values(f)),'Admin added.')),
  'admin-role':el=>openForm(`Change role of ${el.dataset.name}`,`<div class="form-grid">${select('Role','role',[['support','Support'],['viewer','View only'],['owner','Owner']],el.dataset.role,true)}</div>`,'Save role',async f=>finish(await api('/admins/'+el.dataset.id,'PATCH',values(f)),'Role changed.')),
  'admin-reset':el=>confirmDialog('Reset this password?',`${el.dataset.name} is signed out and gets a temporary password that you pass on.`,'Reset password',async()=>finish(await api(`/admins/${el.dataset.id}/reset`,'POST',{}))),
  'admin-off':el=>confirmDialog('Turn off this admin?',`${el.dataset.name} is signed out and loses access to the admin panel.`,'Turn off',async()=>finish(await api('/admins/'+el.dataset.id,'PATCH',{disabled:true}),'Admin turned off.')),
  'admin-on':async el=>finish(await api('/admins/'+el.dataset.id,'PATCH',{disabled:false}),'Admin turned on.')
};
function labForm(title,source,save,message,extra=''){openForm(title,`<div class="form-grid">${area('Lab text','source',source,{rows:20,code:true,attrs:need,hint:'This is the .lab format from the README. Run the lab once in a student account before students use it: the panel checks its structure, not whether the solution passes.'})}</div>${extra}`,'Save lab',async f=>finish(await save(f.elements.source.value),message));}

document.addEventListener('click',async event=>{
  const nav=event.target.closest('[data-page]');if(nav){go(nav.dataset.page);return;}
  const el=event.target.closest('[data-action]');if(!el)return;event.preventDefault();
  try{await actions[el.dataset.action]?.(el);}catch(error){if(error.signIn)return signIn();el.disabled=false;const box=dialog.open&&dialog.querySelector('.form-error');if(box)box.textContent=error.message;else toast(error.message);}
});
document.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,box=form.querySelector('.form-error'),send=form.querySelector('.modal-foot .primary,.setup-card .primary');if(send.disabled)return;box.textContent='';send.disabled=true;
  try{
    if(form.id==='setup-form'){const r=await fetch('/api/admin/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values(form))}),j=await r.json();if(!r.ok)throw new Error(j.error);$('#setup').hidden=true;await refresh();}
    else await submitForm(form);
  }catch(error){if(error.signIn)return signIn();box.textContent=error.message;box.scrollIntoView({block:'nearest'});if(form.dataset.ready)form.dataset.ready='';}
  finally{send.disabled=false;}
});
let typing;
document.addEventListener('input',event=>{const id=event.target.id;if(!['student-search','question-search'].includes(id))return;clearTimeout(typing);typing=setTimeout(()=>{(id==='student-search'?studentQuery:questionQuery).q=event.target.value;refresh();},250);});
document.addEventListener('change',event=>{
  const el=event.target,set={'student-college':()=>studentQuery.college=el.value,'question-category':()=>questionQuery.category=el.value,'question-state':()=>questionQuery.state=el.value,'audit-college':()=>auditCollege=el.value}[el.id];if(set){set();refresh();}
  if(el.name==='kind')$('#question-fields').innerHTML=questionFields(el.value);
  if(el.id==='all-colleges')el.closest('fieldset').querySelectorAll('.checks input').forEach(x=>{if(!x.dataset.locked)x.dataset.locked=x.disabled?'yes':'no';x.disabled=el.checked||x.dataset.locked==='yes';});
});
$('#menu').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('open');$('#menu').setAttribute('aria-expanded',open);});
window.addEventListener('hashchange',()=>{const [p,id]=location.hash.slice(1).split('/');if(p!==page||(Number(id)||null)!==collegeId)go(p,Number(id)||null);});
const [firstPage,firstId]=location.hash.slice(1).split('/');if(pages[firstPage]){page=firstPage;collegeId=firstPage==='colleges'?Number(firstId)||null:null;}
refresh();
