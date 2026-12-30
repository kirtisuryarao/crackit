(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories=()=>[...new Set(db.problems.map(p=>p.category))];
const TABS=['Problems','System design','Mock interview','Learn','My plan','My progress','Leaderboard'],PAGE=20;
let db=null,tab='Problems',cur=null,board=null,error='',page=1;
let search='',category='All',topic='All topics',level='All levels',filter='All problems';
let lang=localStorage.getItem('questLanguage')||'javascript';
let picked=null;
let results=null,customOut=null,custom='',pane='Description',out='Tests',busy=false,dirty=false,draftTimer=null,noteTimer=null,noteDirty=false,openedAt=0,clockSkew=0;
const active=()=>location.hash==='#codequest';
const langName=id=>id==='sql'?'SQL':id==='quiz'?'Question':db.languages.find(l=>l.id===id)?.name||id;
const language=()=>cur.language!=='javascript'?cur.language:cur.starters[lang]?lang:'javascript';
const code=()=>cur.drafts[language()]??cur.starters[language()];
const has=(list,id)=>db.state[list].includes(id);
const find=id=>db.problems.find(p=>p.id===id||p.parts?.some(x=>x.id===id));
const titleOf=id=>{const p=find(id),n=p?.parts?.findIndex(x=>x.id===id);return p?p.title+(n>=0?`, part ${n+1}`:''):designTitle(id)||'Removed problem';};
const designOf=id=>db.designs.designs.find(d=>d.code.build===id||d.code.hard===id);
const designTitle=id=>{const d=designOf(id);return d?d.title+(d.code.hard===id?': the hard part':': the whole program'):'';};
const pill=l=>`<span class="pill ${l==='Easy'?'green':l==='Medium'?'orange':'q-hard'}">${l}</span>`;
const options=(list,value)=>list.map(t=>`<option ${t===value?'selected':''}>${esc(t)}</option>`).join('');
const draw=()=>{if(active()){$('#main').innerHTML=window.questView();if(db&&tab==='System design'&&!cur)window.designMount();}};
window.questDraw=draw;window.questApi=api;
async function api(path='',data){
  const r=await fetch('/api/student/quest'+path,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined});
  if(r.status===401){dirty=noteDirty=false;location.href='/login?role=student';throw Error('Your session ended. Please sign in.');}
  const result=await r.json();if(!r.ok)throw Error(result.error||'Cannot connect to Code Quest');return result;
}
function setState(state){db.state=state;clockSkew=Date.parse(state.serverNow)-Date.now();}
async function act(data){const r=await api('',data);if(r.state)setState(r.state);return r;}
async function load(){const fresh=await api();db=fresh;setState(fresh.state);draw();}
window.questMount=()=>{if(db&&tab==='System design'&&!cur)window.designMount();if(!db)load().catch(e=>{$('#main').innerHTML=`<p role="alert">${esc(e.message)}</p><button data-q="refresh">Retry</button>`;});};
window.questView=()=>{
  if(!db)return '<div class="loading-state">Loading your coding workspace…</div>';
  if(cur)return editor();
  const views={Problems:library,'System design':()=>window.designView(db),'Mock interview':mock,Learn:learn,'My plan':plan,'My progress':progress,Leaderboard:leaderboard};
  return `<div class="q-heading"><div><span class="eyebrow">Practice workspace</span><h1>Code Quest</h1><p>Practise coding and SQL. Build your foundations. Get ready for interviews.</p></div></div><div class="q-tabs">${TABS.map(t=>`<button class="${tab===t?'active':''}" data-q="tab" data-id="${t}">${t}</button>`).join('')}</div>${error?`<p class="form-error" role="alert">${esc(error)}</p>`:''}${views[tab]()}`;
};
function streak(){
  const s=db.state.streak;
  return `<section class="panel q-streak"><div class="q-streak-count"><b>${s.days}</b><span>day streak</span></div><p>${s.today?'You have practised today. Come back tomorrow to keep going.':s.days?'Submit a solution or finish a lesson today to keep your streak.':'Submit a solution, finish a design or finish a lesson to start a streak.'}</p><div class="q-week">${s.week.map(d=>`<span class="${d.active?'on':''}" title="${d.date}: ${d.active?'practised':'no activity'}">${'SMTWTFS'[new Date(d.date+'T00:00:00Z').getUTCDay()]}</span>`).join('')}</div></section>`;
}
function matches(){
  return db.problems.filter(p=>`${p.title} ${p.topic}`.toLowerCase().includes(search.toLowerCase())&&(category==='All'||p.category===category)&&(topic==='All topics'||p.topic===topic)&&(level==='All levels'||p.level===level)&&(filter==='All problems'||filter==='Solved'&&has('solved',p.id)||filter==='Unsolved'&&!has('solved',p.id)||filter==='In progress'&&!has('solved',p.id)&&has('drafts',p.id)||filter==='Saved'&&has('saved',p.id)));
}
function library(){
  const list=matches(),pages=Math.max(1,Math.ceil(list.length/PAGE));page=Math.min(page,pages);
  const inCategory=db.problems.filter(p=>category==='All'||p.category===category),next=db.problems.find(p=>!has('solved',p.id));
  return streak()+`<div class="q-start"><div><span class="eyebrow">Where will you start?</span><h2>One problem is a good beginning.</h2><p>${next?`Next for you: <button class="text-btn" data-q="open" data-id="${next.id}">${esc(next.title)}</button>`:'You have solved every problem here.'}</p></div><button data-q="tab" data-id="Learn">Learn the foundations</button><button data-q="tab" data-id="My plan">Make a plan</button><button data-q="tab" data-id="Mock interview">Try a mock interview</button></div>
  <div class="q-categories">${['All',...categories()].map(c=>`<button class="${category===c?'active':''}" data-q="category" data-id="${c}">${c} <b>${db.problems.filter(p=>c==='All'||p.category===c).length}</b></button>`).join('')}</div>
  <section class="panel"><div class="q-filters"><input id="q-search" type="search" placeholder="Search by problem or topic…" value="${esc(search)}" aria-label="Search problems"><select id="q-topic" aria-label="Topic">${options(['All topics',...new Set(inCategory.map(p=>p.topic))],topic)}</select><select id="q-level" aria-label="Difficulty">${options(['All levels','Easy','Medium','Hard'],level)}</select><select id="q-state" aria-label="Problem state">${options(['All problems','Solved','In progress','Unsolved','Saved'],filter)}</select><button data-q="random">Pick one for me</button></div><div class="q-count">${list.length} problems · ${db.problems.filter(p=>has('solved',p.id)).length} solved</div>
  <div class="table-wrap"><table><thead><tr><th>State</th><th>Problem</th><th>Level</th><th>Points</th><th></th></tr></thead><tbody>${list.slice((page-1)*PAGE,page*PAGE).map(p=>`<tr><td><span class="${has('solved',p.id)?'q-green':''}">${has('solved',p.id)?'✓ Solved':has('begun',p.id)?'◷ Part 1 passed':has('drafts',p.id)?'◷ In progress':'○ New'}</span></td><td><button class="text-btn q-title" data-q="open" data-id="${p.id}">${esc(p.title)}</button><small class="q-topic">${p.category} · ${esc(p.topic)}${p.parts?` · ${p.parts.length} parts · about ${p.minutes} min`:''}</small></td><td>${pill(p.level)}</td><td>${p.points}</td><td><button data-q="open" data-id="${p.id}">Solve</button><button class="text-btn" data-q="save" data-id="${p.id}" aria-label="${has('saved',p.id)?'Unsave':'Save'} ${esc(p.title)}">${has('saved',p.id)?'★':'☆'}</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">No matching problems. Try another filter.</td></tr>'}</tbody></table></div>
  ${pages>1?`<div class="q-pages"><button data-q="page" data-id="${page-1}" ${page===1?'disabled':''}>Previous</button><span>Page ${page} of ${pages}</span><button data-q="page" data-id="${page+1}" ${page===pages?'disabled':''}>Next</button></div>`:''}</section>`;
}
function learn(){
  return `<div class="section-title"><div><h2>Build the foundations, then put them to work.</h2><p class="subtitle">${db.state.lessons.length} of ${db.lessons.length} lessons completed.</p></div></div>${db.lessons.map((l,i)=>{const done=has('lessons',l.id);return `<article class="panel q-lesson"><div class="section-title"><span class="eyebrow">Lesson ${i+1} · ${l.minutes} min</span><span class="pill ${done?'green':'gray'}">${done?'Completed':'Not completed'}</span></div><h2>${esc(l.title)}</h2><p>${esc(l.body)}</p><div class="q-actions"><button data-q="lesson" data-id="${l.id}" ${done?'disabled':''}>${done?'✓ Completed':'Mark lesson complete'}</button><button class="primary" data-q="open" data-id="${l.exercise}">Practise this concept</button></div></article>`;}).join('')}`;
}
function plan(){
  const p=db.state.plan,tasks=(p?.tasks||[]).filter(t=>find(t.problem)),done=tasks.filter(t=>has('solved',t.problem)).length;
  return `<section class="panel q-lesson"><h2>A little progress, every day.</h2><p>Choose how long you have. The plan picks problems you have not solved yet, easier ones first, up to three a day.</p><div class="q-actions"><label>Duration <select id="q-plan-days"><option value="7">7 days</option><option value="14">14 days</option><option value="21">21 days</option></select></label><label>Focus <select id="q-plan-focus"><option value="All">Everything</option>${options(categories(),'')}</select></label><button class="primary" data-q="plan">${p?'Replace plan from today':'Create study plan'}</button></div></section>${p?`<section class="panel"><div class="panel-head"><h2>Your ${p.days}-day plan</h2><span>${done} of ${tasks.length} done</span></div>${tasks.map(t=>{const q=find(t.problem),ok=has('solved',q.id);return `<div class="q-plan-task"><span class="${ok?'q-green':''}">${ok?'✓':'○'}</span><div><b>${esc(q.title)}</b><small>${t.date===db.state.today?'Today':t.date} · ${esc(q.topic)} · ${q.level}${!ok&&t.date<db.state.today?' · overdue':''}</small></div><button data-q="open" data-id="${q.id}">${ok?'Review':'Practise'}</button></div>`;}).join('')}</section>`:''}`;
}
function progress(){
  const s=db.state,solved=db.problems.filter(p=>has('solved',p.id)),designs=db.designs.designs,programs=designs.flatMap(d=>Object.values(d.code)).filter(id=>has('solved',id)),topics=[...new Set(db.problems.map(p=>p.topic))];
  const bar=(name,list)=>{const n=list.filter(p=>has('solved',p.id)).length;return `<div class="q-bar"><span>${esc(name)}</span><progress max="${list.length}" value="${n}" aria-label="${esc(name)}"></progress><b>${n}/${list.length}</b></div>`;};
  return `<div class="stats">${[['Problems solved',solved.length+programs.length],['Points earned',solved.reduce((n,p)=>n+p.points,0)+programs.reduce((n,id)=>n+designOf(id).points[id],0)+s.begun.reduce((n,id)=>n+(find(id)?.parts?.[0].points||0),0)],['Submissions',s.submissions],['Lessons completed',s.lessons.length]].map(([t,n])=>`<div class="stat"><div class="stat-top">${t}</div><div class="stat-value">${n}</div></div>`).join('')}</div>
  <section class="panel q-bars"><h2>By level</h2>${['Easy','Medium','Hard'].map(l=>bar(l,db.problems.filter(p=>p.level===l))).join('')}<h2>System design</h2><div class="q-bar"><span>Low-level design</span><progress max="${designs.length}" value="${designs.filter(d=>['Done','Solved'].includes(d.status)).length}" aria-label="Low-level design"></progress><b>${designs.filter(d=>['Done','Solved'].includes(d.status)).length}/${designs.length}</b></div><h2>By topic</h2>${topics.map(t=>bar(t,db.problems.filter(p=>p.topic===t))).join('')}</section>
  <section class="panel"><div class="panel-head"><h2>Recent submissions</h2></div>${s.attempts.map(a=>attemptRow(a,titleOf(a.problem))).join('')||'<div class="empty">Submit a solution to start your history.</div>'}</section>`;
}
const attemptRow=(a,title)=>`<div class="q-plan-task"><span class="${a.passed?'q-green':''}">${a.passed?'✓':'○'}</span><div><b>${esc(title)}</b><small>${langName(a.language)} · ${new Date(a.at).toLocaleString('en-IN')} · ${a.passedCount}/${a.total} tests passed</small></div><button data-q="attempt" data-id="${a.id}">Review code</button></div>`;
function leaderboard(){
  if(!board)return '<div class="loading-state">Loading the leaderboard…</div>';
  return `<section class="panel"><div class="panel-head"><h2>Leaderboard</h2></div><div class="table-wrap"><table><thead><tr><th>Rank</th><th>Student</th><th>Solved</th><th>Points</th></tr></thead><tbody>${board.map(r=>`<tr class="${r.you?'q-you':''}"><td>${r.rank}</td><td>${esc(r.name)}${r.you?' (you)':''}</td><td>${r.solved}</td><td>${r.points}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Nobody has solved a problem yet. You could be first.</td></tr>'}</tbody></table></div></section><p class="notice">Each problem counts once: 10 points for Easy, 25 for Medium and 50 for Hard. In a machine coding problem, the points are shared between its two parts. The programs in low-level design have their own points, from 5 to 50. These are practice points, not an official assessment.</p>`;
}
const currentMock=()=>db.state.mocks.find(m=>!m.finished&&Date.parse(m.deadline)>Date.now()+clockSkew);
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;};
function mock(){
  const m=currentMock(),past=db.state.mocks.filter(x=>x!==m);
  return (m?`<section class="panel q-lesson"><div class="section-title"><h2>Interview in progress</h2><span class="q-clock" data-q-deadline="${m.deadline}">${clock(Date.parse(m.deadline)-Date.now()-clockSkew)}</span></div>${m.problems.map(id=>{const p=find(id);return p?`<div class="q-plan-task"><span class="${m.solved.includes(id)?'q-green':''}">${m.solved.includes(id)?'✓':'○'}</span><div><b>${esc(p.title)}</b><small>${esc(p.topic)} · ${p.level}</small></div><button data-q="open" data-id="${id}">${m.solved.includes(id)?'Review':'Solve'}</button></div>`:'';}).join('')}<div class="q-actions"><button class="primary" data-q="mock-finish" data-id="${m.id}">Finish interview</button></div></section>`
  :`<section class="panel q-lesson"><h2>Three problems. One hour.</h2><p>You get one Easy and two Medium problems, chosen from ones you have not solved where possible. The timer keeps running if you leave. Explain your approach aloud as you would to an interviewer.</p><div class="q-actions"><button class="primary" data-q="mock-start">Start mock interview</button></div></section>`)
  +(past.length?`<section class="panel"><div class="panel-head"><h2>Past interviews</h2></div>${past.map(x=>`<div class="q-plan-task"><div><b>${x.solved.length} of ${x.problems.length} solved</b><small>${new Date(x.startedAt).toLocaleString('en-IN')} · ${x.problems.map(id=>esc(find(id)?.title||'Removed problem')).join(', ')}</small></div></div>`).join('')}</section>`:'');
}
const table=t=>!t?'':t.error?'':`<div class="table-wrap"><table class="q-data"><thead><tr>${t.columns.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(v=>`<td>${v===null?'NULL':esc(v)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${t.columns.length}">No rows</td></tr>`}</tbody></table></div>`;
// Machine coding texts use a little Markdown: paragraphs, lists and `code`.
const rich=t=>esc(t).split('\n\n').map(b=>{const x=b.replace(/`([^`]+)`/g,'<code>$1</code>');return x.startsWith('- ')?`<ul>${x.split('\n').map(l=>`<li>${l.slice(2)}</li>`).join('')}</ul>`:`<p>${x}</p>`;}).join('');
const isDesign=()=>cur.parts.length>0;
// The first line of some problems sets things up and has no answer.
function commandTable(lines,expected,actual){
  const skip=lines.length-expected.length,rows=lines.map((l,i)=>[l,expected[i-skip],actual?.[i-skip]]);
  return `<div class="table-wrap"><table class="q-data"><thead><tr><th>Command</th><th>Answer</th>${actual?'<th>Your answer</th>':''}</tr></thead><tbody>${rows.map(([l,e,a],i)=>i<skip?`<tr><td>${esc(l)}</td><td colspan="${actual?2:1}" class="q-setup">first line</td></tr>`:`<tr class="${actual&&a!==e?'q-differs':''}"><td>${esc(l)}</td><td>${esc(e)}</td>${actual?`<td>${a===undefined?'(none)':esc(a)}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
}
const answers=text=>{if(language()!=='javascript')return text.split('\n');try{const v=JSON.parse(text);return Array.isArray(v)?v.map(String):[text];}catch{return [text];}};
function resultList(){
  if(!results)return '<p>Run your code to see its output here. Submit also checks the hidden cases.</p>';
  const ok=results.filter(r=>r.passed).length;
  return `<p class="${ok===results.length?'q-green':''}"><b>${ok} of ${results.length} cases passed</b></p>`+results.map((r,i)=>`<div class="q-result ${r.passed?'pass':'fail'}"><b>${r.passed?'✓ Passed':'✕ Not passed'} · ${r.hidden?'Hidden case':'Case'} ${i+1}</b>${r.error?`<pre>${esc(r.error)}</pre>`:''}${r.actual!==undefined&&!r.hidden&&isDesign()&&cur.tests[i]?commandTable(cur.tests[i].args[0],cur.tests[i].expected,answers(r.actual)):r.actual!==undefined&&!r.hidden?`<pre>Output: ${esc(r.actual)}</pre>`:''}${r.table?table(r.table)+(r.passed||r.error?'':`<b>Expected</b>${table(r.expectedTable)}`):''}</div>`).join('');
}
function quiz(){
  const p=cur,last=results?.[0],list=matches(),at=list.findIndex(x=>x.id===p.id);
  return `<div class="q-editor-heading"><button data-q="back">← Problems</button><div><b>${esc(p.category)}</b> ${pill(p.level)} <span class="q-meta">${p.points} points${p.solved?' · ✓ solved':''}</span></div><div class="q-nav"><button data-q="save" data-id="${p.id}" aria-label="${has('saved',p.id)?'Unsave':'Save'} question">${has('saved',p.id)?'★':'☆'}</button><button data-q="step" data-id="${list[at-1]?.id||''}" ${at>0?'':'disabled'} aria-label="Previous question">‹</button><button data-q="step" data-id="${at>=0?list[at+1]?.id||'':''}" ${at>=0&&at<list.length-1?'':'disabled'} aria-label="Next question">›</button></div></div>
  <section class="panel q-lesson q-quiz"><span class="eyebrow">${esc(p.topic)}</span><fieldset><legend>${esc(p.description)}</legend>${p.options.map((o,i)=>`<label class="${picked===i&&last?last.passed?'right':'wrong':''}"><input type="radio" name="q-option" value="${i}" ${picked===i?'checked':''}> <span>${esc(o)}</span></label>`).join('')}</fieldset>${error?`<p class="form-error" role="alert">${esc(error)}</p>`:''}<div aria-live="polite">${last?`<p class="${last.passed?'q-green':'q-wrong'}"><b>${last.passed?'✓ Correct':'✕ Not right. Try another answer.'}</b></p>`:''}${p.solved&&p.solution?`<p>${esc(p.solution)}</p>`:''}</div><div class="q-actions"><button class="primary" data-q="answer" ${busy?'disabled':''}>Check answer</button>${at>=0&&at<list.length-1?`<button data-q="step" data-id="${list[at+1].id}">Next question</button>`:''}</div>${p.submissions.length?`<details><summary>Your attempts</summary>${p.submissions.map(a=>`<small class="q-topic">${a.passed?'✓ Correct':'✕ Wrong'} · ${new Date(a.at).toLocaleString('en-IN')}</small>`).join('')}</details>`:''}</section>`;
}
function partBar(p,part){
  if(p.parts.length<2)return '';
  const next=p.parts[part+1],last=p.parts.length-1;
  return `<div class="q-parts">${p.parts.map((x,i)=>{const locked=i>0&&!p.parts[i-1].solved;return `<button class="${i===part?'active':''}" data-q="part" data-id="${x.id}" ${locked?'disabled':''}>Part ${i+1}${x.solved?' ✓':locked?' 🔒':''}</button>`;}).join('')}</div>${p.solved&&next&&!next.solved?`<div class="q-next"><b>Part ${part+1} is done. Now the interviewer changes the task.</b><button class="primary" data-q="part" data-id="${next.id}">Go on to part ${part+2}</button></div>`:!p.solved&&part<last?'<p class="notice">This is part 1 of 2. When all tests pass, the interviewer changes something, and you go on with your own program.</p>':part>0&&!p.solved?`<p class="notice">${p.goesOn.includes(language())?'The editor starts with your own program from part 1.':`You solved part 1 in ${p.goesOn.map(langName).join(' and ')}. In this language you start with a new class.`}</p>`:''}`;
}
function editor(){
  if(cur.language==='quiz')return quiz();
  const p=cur,isSql=p.language==='sql',l=language(),onlyJs=!isSql&&!p.starters.python,missing=db.languages.find(x=>x.id===l&&!x.available),list=matches(),at=list.findIndex(x=>x.id===p.root),m=currentMock(),design=isDesign(),part=p.parts.findIndex(x=>x.id===p.id);
  const description=`<span class="eyebrow">${p.category} · ${esc(p.topic)}</span><h2>${esc(p.title)}</h2>${design?partBar(p,part)+rich(p.description):`<p>${esc(p.description)}</p>`}${isSql?`<h3>Tables</h3><pre>${esc(p.dataset.schema)}</pre><details><summary>Show the sample data</summary><pre>${esc(p.dataset.data)}</pre></details><p class="notice">Column names do not matter, but column order and row order do. Submit also runs your query on a second set of data.</p>`:`<h3>Examples</h3>${p.tests.map((t,i)=>`<div class="q-example"><b>Case ${i+1}</b>${design?commandTable(t.args[0],t.expected):`<pre>Input: ${esc(t.args.map(a=>JSON.stringify(a)).join(', '))}\nExpected: ${esc(JSON.stringify(t.expected))}</pre>`}</div>`).join('')}${p.inputFormat.length&&l!=='javascript'?`<h3>Input your program reads</h3><ul class="q-format">${p.inputFormat.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`:''}<p class="notice">${design&&!['c','rust'].includes(l)?'The function solve reads the commands and calls your class. Answer with text or a number.':['c','rust'].includes(l)?'Read the input and print your answer.':l==='javascript'?'Return your answer from solve.':'Return your answer from solve. The rest of the starter code reads the input and prints the answer.'} Submit also checks ${p.hiddenCount} hidden case${p.hiddenCount===1?'':'s'}.${onlyJs?design?' The given program is in JavaScript. You can write the whole program in any language.':' This problem uses data that only works in JavaScript.':''}</p>`}${p.similar?`<p><a href="https://leetcode.com/problems/${esc(p.similar)}/" target="_blank" rel="noopener noreferrer">Similar problem on LeetCode ↗</a></p>`:''}${p.hint?`<details><summary>Need a hint?</summary><p>${esc(p.hint)}</p></details>`:''}`;
  const panes={Description:description,Solution:p.solved?(p.solution?`<h3>One way to solve it${isSql?'':' in JavaScript'}</h3><pre class="q-solution">${esc(p.solution)}</pre>`:'<p>No written solution is available for this problem.</p>'):'<p>Solve the problem to unlock the solution.</p>',Notes:`<label for="q-note">Your private notes</label><textarea id="q-note" maxlength="5000" placeholder="What was the key idea?">${esc(p.note)}</textarea><small id="q-note-status" role="status">Notes save automatically.</small>`,Submissions:p.submissions.map(a=>attemptRow(a,a.passed?'Accepted':'Not accepted')).join('')||'<p>No submissions yet.</p>'};
  return `<div class="q-editor-heading"><button data-q="back">← ${designOf(p.id)?'Back to the design':m?.problems.includes(p.id)?'Mock interview':'Problems'}</button><div><b>${esc(p.title)}</b> ${pill(p.level)} <span class="q-meta">${p.parts.length>1?`part ${part+1} of ${p.parts.length} · `:''}${p.points} points · about ${p.minutes} min${p.solved?' · ✓ solved':''}</span></div>${designOf(p.id)?'<div></div>':`<div class="q-nav"><button data-q="save" data-id="${p.id}" aria-label="${has('saved',p.root)?'Unsave':'Save'} problem">${has('saved',p.root)?'★':'☆'}</button><button data-q="step" data-id="${list[at-1]?.id||''}" ${at>0?'':'disabled'} aria-label="Previous problem">‹</button><button data-q="step" data-id="${at>=0?list[at+1]?.id||'':''}" ${at>=0&&at<list.length-1?'':'disabled'} aria-label="Next problem">›</button></div>`}</div>
  <div class="q-workspace"><section class="panel q-description"><div class="q-subtabs">${Object.keys(panes).map(t=>`<button class="${pane===t?'active':''}" data-q="pane" data-id="${t}">${t}${t==='Solution'&&!p.solved?' 🔒':''}</button>`).join('')}</div>${panes[pane]}</section>
  <section class="panel q-code-panel"><div class="q-code-toolbar">${isSql||onlyJs?`<span>${isSql?'SQL · SQLite':'JavaScript'}</span>`:`<select id="q-lang" aria-label="Programming language" ${busy?'disabled':''}>${db.languages.map(x=>`<option value="${x.id}" ${x.id===l?'selected':''}>${esc(x.name)}${x.available?'':' (not installed)'}</option>`).join('')}</select>`}<span id="q-save-status" role="status">${dirty?'Unsaved changes':'Draft saved'}</span><span class="q-clock" ${m?`data-q-deadline="${m.deadline}" title="Time left"`:'data-q-elapsed title="Time on this problem"'}>${m?clock(Date.parse(m.deadline)-Date.now()-clockSkew):clock(Date.now()-openedAt)}</span><button class="text-btn" data-q="reset">Reset</button></div><label for="q-code" class="q-editor-label">Solution editor · Ctrl+Enter runs your code</label><textarea id="q-code" spellcheck="false" autocapitalize="off" autocomplete="off">${esc(code())}</textarea>${missing?`<p class="notice q-missing">${db.localCode?`${esc(missing.name)} is not installed on the computer running DriveReady. Install it and restart DriveReady to run this code.`:'Running languages other than JavaScript is turned off.'} Your draft is still saved.</p>`:''}
  <div class="q-run-actions"><button data-q="run" ${busy||missing?'disabled':''}>${busy?'Running…':'▶ Run'}</button><button class="primary" data-q="submit" ${busy||missing?'disabled':''}>Submit</button></div>${error?`<p class="form-error" role="alert">${esc(error)}</p>`:''}
  <div class="q-test-output" aria-live="polite">${isSql?'':`<div class="q-subtabs">${['Tests','Custom input'].map(t=>`<button class="${out===t?'active':''}" data-q="out" data-id="${t}">${t}</button>`).join('')}</div>`}${out==='Custom input'&&!isSql?`<label for="q-custom">${design?'Commands, one on each line':'Input values, separated by commas'}</label><textarea id="q-custom" spellcheck="false">${esc(custom)}</textarea><button data-q="custom" ${busy||missing?'disabled':''}>Run this input</button>${customOut?`<div class="q-result ${customOut.error?'fail':''}"><pre>${esc(customOut.error||(design?answers(customOut.actual).join('\n'):'Output: '+customOut.actual))}</pre></div>`:''}`:resultList()}</div></section></div>`;
}
async function open(id,exact){await flush();await window.designLeave();let p=await api('/problems/'+id);const next=p.parts.find(x=>!x.solved);if(!exact&&next&&next.id!==p.id)p=await api('/problems/'+next.id);cur=p;results=null;customOut=null;picked=null;pane='Description';out='Tests';custom=p.tests[0]?p.parts.length?p.tests[0].args[0].join('\n'):p.tests[0].args.map(a=>JSON.stringify(a)).join(', '):'';openedAt=Date.now();dirty=noteDirty=false;}
async function saveDraft(){clearTimeout(draftTimer);if(!cur||!dirty)return;const data={type:'draft',problem:cur.id,language:language(),code:code()};dirty=false;try{await act(data);}catch(e){dirty=true;throw e;}const s=$('#q-save-status');if(s&&!dirty)s.textContent='Draft saved';}
async function saveNote(){clearTimeout(noteTimer);if(!cur||!noteDirty)return;noteDirty=false;try{await act({type:'note',problem:cur.id,body:cur.note.trim()});}catch(e){noteDirty=true;throw e;}const s=$('#q-note-status');if(s&&!noteDirty)s.textContent='Saved';}
async function flush(){await saveDraft();await saveNote();}
async function refreshProblem(){const fresh=await api('/problems/'+cur.id);cur={...fresh,drafts:cur.drafts,note:cur.note};}
// Submitted code executes only in a worker inside an opaque-origin sandbox iframe.
function execute(code,tests){return new Promise(resolve=>{
  const frame=document.createElement('iframe'),token=crypto.randomUUID();frame.hidden=true;frame.sandbox='allow-scripts';let done=false;
  const finish=rows=>{if(done)return;done=true;clearTimeout(timeout);window.removeEventListener('message',listen);frame.remove();resolve(rows);};
  const timeout=setTimeout(()=>finish(tests.map(()=>({passed:false,error:'Stopped: your code ran for more than 2 seconds.'}))),2500);
  const listen=e=>{if(e.source===frame.contentWindow&&e.data?.token===token)finish(e.data.results);};window.addEventListener('message',listen);
  const workerCode=`self.onmessage=async function(e){const {code,tests}=e.data;let rows=[];const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v;try{const solve=new Function(code+'\\n; return typeof solve === "function" ? solve : null;')();if(!solve)throw Error('Define a function named solve.');for(const t of tests){try{const value=await solve(...structuredClone(t.args));const actual=JSON.stringify(norm(value));rows.push({passed:actual===JSON.stringify(norm(t.expected)),actual:String(actual).slice(0,2000)});}catch(err){rows.push({passed:false,error:String(err&&err.message||err).slice(0,500)});}}}catch(err){rows=tests.map(()=>({passed:false,error:String(err&&err.message||err).slice(0,500)}));}postMessage(rows);}`;
  const safe=v=>JSON.stringify(v).replaceAll('<','\\u003c');
  frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'"><script>const worker=new Worker(URL.createObjectURL(new Blob([${safe(workerCode)}],{type:'text/javascript'})));worker.onmessage=e=>{parent.postMessage({token:${safe(token)},results:e.data},'*');worker.terminate();};worker.onerror=()=>parent.postMessage({token:${safe(token)},results:${safe(tests.map(()=>({passed:false,error:'Your code could not start.'})))}},'*');worker.postMessage(${safe({code,tests})});setTimeout(()=>worker.terminate(),2200);<\/script>`;
  document.body.append(frame);
});}
async function run(submit){
  const p=cur,value=code(),l=language();busy=true;out='Tests';draw();
  try{
    await flush();
    if(p.language==='sql'){const r=await act({type:submit?'attempt':'run-sql',problem:p.id,code:value});results=r.results;}
    else if(l!=='javascript'){const r=await act({type:submit?'attempt':'run-code',problem:p.id,language:l,code:value});results=r.results;}
    else{const tests=submit?(await api(`/problems/${p.id}/judge`)).tests:p.tests;results=(await execute(value,tests)).map((r,i)=>({...r,hidden:tests[i].hidden}));if(submit)await act({type:'attempt',problem:p.id,language:l,code:value,results});}
    board=null;if(submit&&cur===p){await refreshProblem();if(designOf(p.id))db.designs=await api('/designs');}
  }finally{busy=false;}
}
const actions={
  refresh:load,
  async tab(id){await flush();await window.designLeave();cur=null;tab=id;if(id==='Leaderboard'){board=null;draw();board=(await api('/leaderboard')).rows;}},
  category(id){category=id;topic='All topics';page=1;},
  page(id){page=Number(id);},
  open:id=>open(id),step:id=>open(id),part:id=>open(id,true),
  async random(){const list=matches().filter(p=>!has('solved',p.id));if(!list.length)throw Error('No unsolved problems match these filters.');await open(list[Math.floor(Math.random()*list.length)].id);},
  save:id=>act({type:'bookmark',problem:id}),
  lesson:id=>act({type:'lesson',lesson:id}),
  plan:()=>act({type:'plan',days:Number($('#q-plan-days').value),focus:$('#q-plan-focus').value}),
  'mock-start':()=>act({type:'mock-start'}),
  'mock-finish':id=>act({type:'mock-finish',id:Number(id)}),
  async language(id){await saveDraft();lang=id;localStorage.setItem('questLanguage',id);results=customOut=null;},
  async back(){await flush();const inMock=currentMock()?.problems.includes(cur.root);const design=designOf(cur.id);cur=null;results=null;tab=design?'System design':inMock?'Mock interview':'Problems';if(design)await window.designOpen(design.id);},
  async pane(id){await saveNote();pane=id;},
  out(id){out=id;},
  async reset(){cur.drafts[language()]=cur.starters[language()];dirty=true;results=null;await saveDraft();},
  async attempt(id){const a=await api('/submissions/'+id);if(cur?.id!==a.problem)await open(a.problem,true);else await flush();if(cur.language==='javascript'&&cur.starters[a.language])lang=a.language;cur.drafts[language()]=a.code;results=a.results;if(cur.language==='quiz')picked=cur.options.indexOf(a.code);dirty=false;},
  async answer(){if(picked===null)throw Error('Choose an answer first.');const r=await act({type:'attempt',problem:cur.id,answer:picked});results=r.results;board=null;await refreshProblem();},
  run:()=>run(false),submit:()=>run(true),
  async custom(){let args;if(isDesign()){const lines=custom.split('\n').map(l=>l.trim()).filter(Boolean);if(!lines.length)throw Error('Write at least one command.');args=[lines];}else try{args=JSON.parse('['+custom+']');}catch{throw Error('Write the input as JSON values, for example [1,2,3], 2');}busy=true;draw();try{customOut=language()==='javascript'?(await execute(code(),[{args,expected:null}]))[0]:(await act({type:'run-code',problem:cur.id,language:language(),code:code(),args})).results[0];}finally{busy=false;}}
};
async function perform(name,id){
  if(busy)return;error='';
  try{await actions[name]?.(id);}catch(e){error=e.message;}
  const focus=document.activeElement?.id==='q-code'?document.activeElement.selectionStart:null;draw();
  if(focus!==null&&$('#q-code')){$('#q-code').focus();$('#q-code').setSelectionRange(focus,focus);}
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-q]');if(b&&active())perform(b.dataset.q,b.dataset.id);});
document.addEventListener('input',e=>{
  if(!active())return;
  if(e.target.id==='q-search'){const pos=e.target.selectionStart;search=e.target.value;page=1;draw();const f=$('#q-search');f.focus();f.setSelectionRange(pos,pos);}
  if(e.target.id==='q-custom')custom=e.target.value;
  if(e.target.id==='q-code'){cur.drafts[language()]=e.target.value;dirty=true;$('#q-save-status').textContent='Saving draft…';clearTimeout(draftTimer);draftTimer=setTimeout(()=>saveDraft().catch(()=>{const s=$('#q-save-status');if(s)s.textContent='Not saved. Retrying when you type or run.';}),800);}
  if(e.target.id==='q-note'){cur.note=e.target.value;noteDirty=true;$('#q-note-status').textContent='Saving…';clearTimeout(noteTimer);noteTimer=setTimeout(()=>saveNote().catch(()=>{const s=$('#q-note-status');if(s)s.textContent='Not saved. Retrying when you type.';}),800);}
});
document.addEventListener('keydown',e=>{
  if(e.target.id!=='q-code')return;
  if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();e.target.setRangeText('  ',e.target.selectionStart,e.target.selectionEnd,'end');e.target.dispatchEvent(new Event('input',{bubbles:true}));}
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();perform('run');}
  if(e.key==='Escape')$('[data-q="run"]')?.focus();
});
document.addEventListener('change',e=>{
  if(!active())return;
  if(e.target.name==='q-option'){picked=Number(e.target.value);if(results){results=null;draw();$(`[name=q-option][value="${picked}"]`)?.focus();}return;}
  if(e.target.id==='q-lang'){const next=e.target.value;perform('language',next);return;}
  if(e.target.id==='q-topic')topic=e.target.value;else if(e.target.id==='q-level')level=e.target.value;else if(e.target.id==='q-state')filter=e.target.value;else return;
  page=1;draw();
});
setInterval(()=>{
  if(!active()||document.hidden)return;
  document.querySelectorAll('[data-q-elapsed]').forEach(x=>x.textContent=clock(Date.now()-openedAt));
  document.querySelectorAll('[data-q-deadline]').forEach(x=>{const left=Date.parse(x.dataset.qDeadline)-Date.now()-clockSkew;x.textContent=clock(left);if(left<=0&&!busy&&!cur){x.removeAttribute('data-q-deadline');load().catch(()=>{});}});
},1000);
window.addEventListener('beforeunload',e=>{if(dirty||noteDirty||busy){e.preventDefault();e.returnValue='';}});
})();
