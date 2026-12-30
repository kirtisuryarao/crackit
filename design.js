// The System design tab of Code Quest: list of low-level design problems, and the workspace for one of them.
(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rich=t=>esc(t).replace(/`([^`]+)`/g,'<code>$1</code>').split('\n\n').map(p=>`<p>${p}</p>`).join('');
const store=(k,v)=>{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);};
const pill=l=>`<span class="pill ${l==='Easy'?'green':l==='Medium'?'orange':'q-hard'}">${l}</span>`;
const options=(list,value)=>list.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`;}).join('');
const NOTES={Rules:'What must always be true? What is refused, and what happens then?',Objects:'Which classes are there? What does each one know and do?',Patterns:'Which pattern helps here, and what does it cost? “None” can be right.',Concurrency:'What can go wrong when two things happen at once? What do you lock?',Extensions:'What will they ask for next? Which class changes?',Testing:'Which three tests would you write first?'};
const ROUNDS={design:['Design round','Explain your classes. Write real code only for the hard method.'],build:['Machine coding round','Write the whole program. All tests must pass.'],hard:['Only the hard part','The program is there, and you write the methods that are missing.']};
const KINDS={class:'Class',abstract:'Abstract class',interface:'Interface',enum:'Enum',text:'Text'},LINKS={has:'has',uses:'uses',implements:'implements',extends:'extends'};
const active=()=>location.hash==='#codequest'&&Boolean($('.d-root'));
let db=null,cur=null,left='Problem',right='Notes',error='',busy=false;
let search='',level='All levels',kind='All kinds',state='All';
let selected=null,past=[],future=[],zoom=1,typed=false,dirty=new Set(),timer=null,saving=null;
const all=()=>db.designs.designs,path=()=>'/designs/'+cur.id,work=()=>cur.work,experienced=()=>store('designFor')==='more';
const minutes=()=>work().round==='design'?cur.minutes:cur.codes[work().round].minutes;
const clock=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const checks=name=>cur.checks[name].map((t,i)=>({key:`${name}-${i}`,more:t[0]==='+',text:t.replace(/^\+/,'')})).filter(c=>experienced()||!c.more);
const checkList=list=>`<ul>${list.map(c=>`<li>${esc(c.text)}</li>`).join('')}</ul>`;

/* ---------- list ---------- */
function matches(){const s=search.toLowerCase();return all().filter(d=>`${d.title} ${d.also} ${d.kind} ${store('designIdeas')==='on'?d.idea:''}`.toLowerCase().includes(s)&&(level==='All levels'||d.level===level)&&(kind==='All kinds'||d.kind===kind)&&(state==='All'||state==='Saved'?state==='All'||d.saved:d.status===state));}
function list(){
  const found=matches(),kinds=[...new Set(all().map(d=>d.kind))],done=all().filter(d=>['Done','Solved'].includes(d.status)).length,ideas=store('designIdeas')==='on';
  const mark={New:'○',Started:'◷',Done:'✓',Solved:'✓'};
  return `<section class="panel d-intro"><div><h2>Low-level design</h2><p>Classes, rules and working code. You get a short task, as in an interview, and you design the program behind it.</p></div><div class="q-bar"><progress max="${all().length}" value="${done}" aria-label="Problems done"></progress><b>${done} of ${all().length} done</b></div></section>
  ${store('designFirst')==='hidden'?'':`<section class="panel d-first"><div class="section-title"><h2>Is this your first design interview? Do these five, in this order.</h2><button class="text-btn" data-d="hide-first">Hide</button></div><ol>${db.designs.first.map(([id,why])=>{const d=all().find(x=>x.id===id);return `<li><button class="text-btn q-title" data-d="open" data-id="${id}">${esc(d.title)}</button> ${pill(d.level)}<small>${esc(why)}</small></li>`;}).join('')}</ol></section>`}
  <section class="panel"><div class="q-filters"><input id="d-search" type="search" placeholder="Search designs…" value="${esc(search)}" aria-label="Search designs"><select id="d-level" aria-label="Level">${options(['All levels','Easy','Medium','Hard'],level)}</select><select id="d-kind" aria-label="Kind of product">${options(['All kinds',...kinds],kind)}</select><select id="d-state" aria-label="Status">${options([['All','Any status'],'New','Started','Done','Solved','Saved'],state)}</select><label class="d-check"><input type="checkbox" id="d-ideas" ${ideas?'checked':''}> Show ideas</label><button data-d="random">Pick one for me</button></div><div class="q-count">${found.length} problems</div>
  <div class="table-wrap"><table><thead><tr><th>Status</th><th>Problem</th><th>Level</th><th>Time</th><th></th></tr></thead>${kinds.filter(k=>found.some(d=>d.kind===k)).map(k=>`<tbody><tr class="d-kind"><th colspan="5" scope="rowgroup">${esc(k)}</th></tr>${found.filter(d=>d.kind===k).map(d=>`<tr><td><span class="${['Done','Solved'].includes(d.status)?'q-green':''}">${mark[d.status]} ${d.status}</span></td><td><button class="text-btn q-title" data-d="open" data-id="${d.id}">${esc(d.title)}</button>${ideas?`<small class="q-topic">${esc(d.idea)}</small>`:''}</td><td>${pill(d.level)}</td><td>${d.minutes} min</td><td><button data-d="open" data-id="${d.id}">Design</button><button class="text-btn" data-d="save-list" data-id="${d.id}" aria-label="${d.saved?'Unsave':'Save'} ${esc(d.title)}">${d.saved?'★':'☆'}</button></td></tr>`).join('')}</tbody>`).join('')||'<tbody><tr><td colspan="5" class="empty">No matching problems. Try another filter.</td></tr></tbody>'}</table></div></section>`;
}

/* ---------- class drawing ---------- */
const CHAR=7.3,LINE=17;
function size(n){
  const body=n.body?n.body.split('\n'):[],text=n.kind==='text',label=['interface','enum','abstract'].includes(n.kind);
  const w=Math.max(text?60:120,...body.map(l=>l.length*CHAR+24),n.name.length*7.8+24),head=text&&!n.name?6:label?44:32;
  return {w:Math.min(w,460),h:head+(body.length?body.reduce((s,l)=>s+(l==='---'?9:LINE),12):text?0:10),head,label,body};
}
function border(a,s,tx,ty){ // where the line from the middle of a box to (tx,ty) leaves the box
  const cx=a.x+s.w/2,cy=a.y+s.h/2,dx=tx-cx,dy=ty-cy,k=Math.min(dx?s.w/2/Math.abs(dx):Infinity,dy?s.h/2/Math.abs(dy):Infinity);
  return Number.isFinite(k)&&k<1?[cx+dx*k,cy+dy*k]:[cx,cy];
}
function shapes(d,edit){
  const at=new Map(d.nodes.map(n=>[n.id,[n,size(n)]]));
  return d.edges.map(e=>{
    const [a,sa]=at.get(e.from),[b,sb]=at.get(e.to);
    const [x1,y1]=border(a,sa,b.x+sb.w/2,b.y+sb.h/2),[x2,y2]=border(b,sb,a.x+sa.w/2,a.y+sa.h/2),t=Math.atan2(y2-y1,x2-x1)*180/Math.PI;
    const tip=e.kind==='has'?`<path class="d-full" d="M0 0L9-5L18 0L9 5Z" transform="translate(${x1} ${y1}) rotate(${t})"/>`:e.kind==='uses'?`<path class="d-open" d="M-10-5L0 0L-10 5" transform="translate(${x2} ${y2}) rotate(${t})"/>`:`<path class="d-hollow" d="M0 0L-13-7L-13 7Z" transform="translate(${x2} ${y2}) rotate(${t})"/>`;
    return `<line class="${['uses','implements'].includes(e.kind)?'d-dashed':''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${tip}`;
  }).join('')+d.nodes.map(n=>{
    const s=size(n);let y=s.head+4;
    return `<g class="d-node d-${n.kind} ${edit&&selected===n.id?'on':''}" transform="translate(${n.x} ${n.y})" data-n="${n.id}" ${edit?`tabindex="0" role="button" aria-label="${esc(`${KINDS[n.kind]} ${n.name}`)}"`:''}><rect width="${s.w}" height="${s.h}" rx="5"/>${s.label?`<text class="d-label" x="${s.w/2}" y="16">«${n.kind}»</text>`:''}<text class="d-name" x="${s.w/2}" y="${s.label?34:21}">${esc(n.name)}</text>${s.body.length&&n.kind!=='text'?`<line class="d-rule" x1="0" x2="${s.w}" y1="${s.head}" y2="${s.head}"/>`:''}${s.body.map(l=>{if(l==='---'){y+=9;return `<line class="d-rule" x1="0" x2="${s.w}" y1="${y-3}" y2="${y-3}"/>`;}y+=LINE;return `<text x="11" y="${y-3}">${esc(l)}</text>`;}).join('')}</g>`;
  }).join('');
}
const extent=d=>d.nodes.reduce(([w,h],n)=>{const s=size(n);return [Math.max(w,n.x+s.w),Math.max(h,n.y+s.h)];},[0,0]);
function layout(cells){ // cells: [node, column, row]; rows and columns take the size of their largest part
  const widths=[],heights=[];for(const [n,c,r] of cells){const s=size(n);widths[c]=Math.max(widths[c]||0,s.w);heights[r]=Math.max(heights[r]||0,s.h);}
  const sum=(a,n,gap)=>a.slice(0,n).reduce((t,v)=>t+(v||0)+gap,20);
  for(const [n,c,r] of cells){const s=size(n);n.x=Math.round(sum(widths,c,75)+((widths[c]||0)-s.w)/2);n.y=Math.round(sum(heights,r,55));}
}
function model([nodes,edges]){const cells=nodes.map(([name,kind,body,c,r])=>[{id:name,name,kind,body,x:0,y:0},c,r]);layout(cells);return {nodes:cells.map(c=>c[0]),edges:edges.map(([from,to,kind])=>({from,to,kind}))};}
const legend=`<p class="d-legend"><span>◆— has</span><span>- -&gt; uses</span><span>- -▷ implements</span><span>—▷ extends</span></p>`;
const read=d=>`<ul>${d.edges.map(e=>{const name=id=>esc(d.nodes.find(n=>n.id===id).name);return `<li>${name(e.from)} <b>${LINKS[e.kind]}</b> ${name(e.to)}</li>`;}).join('')}</ul>`;
function modelDrawing(){const d=model(cur.solution.diagram),[w,h]=extent(d);return `<div class="d-canvas d-model"><svg class="d-svg" viewBox="0 0 ${w+20} ${h+20}" width="${w+20}" height="${h+20}" role="img" aria-label="Class diagram of the model answer">${shapes(d,false)}</svg></div>${legend}<details><summary>Connections as a list</summary>${read(d)}</details>`;}
const node=id=>work().drawing.nodes.find(n=>n.id===id);
function area(){const c=$('#d-canvas'),[w,h]=extent(work().drawing);return [Math.max(w+140,(c?.clientWidth||600)/zoom-2),Math.max(h+100,(c?.clientHeight||400)/zoom-2)];}
function paint(focus){
  const svg=$('#d-svg');if(!svg)return;const [w,h]=area();
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w*zoom);svg.setAttribute('height',h*zoom);svg.innerHTML=shapes(work().drawing,true);
  if(focus&&selected)svg.querySelector(`[data-n="${selected}"]`)?.focus({preventScroll:true});
  for(const [id,off] of [['undo',!past.length],['redo',!future.length]]){const b=$(`[data-d="${id}"]`);if(b)b.disabled=off;}
  $('#d-empty').hidden=work().drawing.nodes.length>0;$('#d-zoom').textContent=Math.round(zoom*100)+'%';
}
const remember=()=>{past.push(JSON.stringify(work().drawing));if(past.length>100)past.shift();future=[];};
const changed=()=>touch('drawing');
function form(){
  const n=node(selected),d=work().drawing,name=id=>esc(node(id).name||'(no name)');
  const links=n?d.edges.map((e,i)=>[e,i]).filter(([e])=>e.from===n.id||e.to===n.id):[];
  return `${n?`<div class="d-form"><label>Name <input id="d-name" maxlength="60" value="${esc(n.name)}"></label><label>Kind <select id="d-node-kind">${options(Object.entries(KINDS),n.kind)}</select></label><button data-d="remove-node">Delete part</button><label class="d-wide">Fields, then <code>---</code>, then methods<textarea id="d-body" maxlength="1000" rows="5" spellcheck="false">${esc(n.body)}</textarea></label>
  <div class="d-wide d-link"><span>${name(n.id)}</span><select id="d-link-kind" aria-label="Kind of connection">${options(Object.entries(LINKS),'has')}</select><select id="d-link-to" aria-label="Connect to">${options(d.nodes.filter(x=>x.id!==n.id).map(x=>[x.id,x.name||'(no name)']),'')}</select><button data-d="connect" ${d.nodes.length>1?'':'disabled'}>Connect</button></div>${links.length?`<ul class="d-wide">${links.map(([e,i])=>`<li>${name(e.from)} <b>${LINKS[e.kind]}</b> ${name(e.to)} <button class="text-btn" data-d="cut" data-id="${i}" aria-label="Remove connection from ${name(e.from)} to ${name(e.to)}">Remove</button></li>`).join('')}</ul>`:''}</div>`:'<p class="d-help">Choose a part to change it or to connect it.</p>'}
  <details><summary>Parts and connections as a list</summary>${d.nodes.length?`<ul>${d.nodes.map(x=>`<li><button class="text-btn" data-d="select" data-id="${x.id}">${name(x.id)}</button> (${KINDS[x.kind].toLowerCase()})</li>`).join('')}</ul>${read(d)}`:'<p>Nothing yet.</p>'}</details>
  <details><summary>Keys</summary><p>Tab goes to the next part. <kbd>N</kbd> adds a class, <kbd>Enter</kbd> changes the chosen part, the arrow keys move it, <kbd>C</kbd> connects it, and <kbd>Delete</kbd> removes it. <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes the last change.</p></details>`;
}
const refreshForm=()=>{const f=$('#d-form');if(f)f.innerHTML=form();};
function select(id,focus){selected=id;typed=false;refreshForm();paint(focus);}
function add(k){
  const d=work().drawing;if(d.nodes.length>=60)throw Error('A drawing can have up to 60 parts.');remember();
  const n={id:'n'+(1+Math.max(0,...d.nodes.map(x=>Number(x.id.slice(1))))),kind:k,name:k==='text'?'Note':'New'+KINDS[k].split(' ')[0],body:'',x:0,y:0},c=$('#d-canvas');
  const ox=Math.round((c?.scrollLeft||0)/zoom)+30,oy=Math.round((c?.scrollTop||0)/zoom)+30;let i=0;
  // Take the first free place, so that new parts do not hide others.
  do{n.x=ox+(i%3)*200;n.y=oy+Math.floor(i/3)*130;i++;}while(i<60&&d.nodes.some(o=>{const s=size(o);return n.x<o.x+s.w+10&&n.x+130>o.x&&n.y<o.y+s.h+10&&n.y+50>o.y;}));
  d.nodes.push(n);changed();select(n.id);$('#d-name')?.select();
}
function tidy(){
  const d=work().drawing;if(!d.nodes.length)return;remember();
  const depth=new Map(d.nodes.map(n=>[n.id,0]));
  // A part stands below the parts that point to it. Interfaces stand above the classes that keep them.
  for(let k=0;k<d.nodes.length;k++)for(const e of d.edges){const [up,down]=['implements','extends'].includes(e.kind)?[e.to,e.from]:[e.from,e.to];if(depth.get(down)<=depth.get(up)&&depth.get(up)<8)depth.set(down,depth.get(up)+1);}
  const rows=[...new Set(depth.values())].sort((a,b)=>a-b);let r=0;const cells=[];
  for(const level of rows){const row=d.nodes.filter(n=>depth.get(n.id)===level);row.forEach((n,i)=>cells.push([n,i%4,r+Math.floor(i/4)]));r+=Math.ceil(row.length/4);}
  layout(cells);changed();paint();
}
function travel(from,to){if(!from.length)return;to.push(JSON.stringify(work().drawing));work().drawing=JSON.parse(from.pop());if(!node(selected))selected=null;typed=false;changed();refreshForm();paint(true);if(!selected)$('#d-canvas')?.focus({preventScroll:true});}
const drawingPane=()=>`<div class="d-tools"><select id="d-add" aria-label="Add a part"><option value="">+ Add a part</option>${options(Object.entries(KINDS),'')}</select><button data-d="undo">Undo</button><button data-d="redo">Redo</button><button data-d="tidy">Tidy up</button><button data-d="zoom" data-id="-" aria-label="Zoom out">−</button><span id="d-zoom">100%</span><button data-d="zoom" data-id="+" aria-label="Zoom in">+</button><button data-d="fit">Fit</button><button data-d="full">Full screen</button></div>
  <div class="d-stage"><div class="d-canvas" id="d-canvas" tabindex="0" aria-label="Drawing area. Press N to add a class."><svg class="d-svg" id="d-svg" aria-label="Your class diagram"></svg></div><p id="d-empty">Add your first class. Then drag parts to move them.</p></div>${legend}<div id="d-form">${form()}</div>`;

/* ---------- workspace ---------- */
function plan(){
  const m=minutes(),r=work().round,at=x=>Math.round(m*x);
  const steps=r==='design'?[['Rules',0,1/6,'Say what must always be true, and what is not part of the task.',checks('Rules')],['Classes',1/6,1/2,'Name the classes, what each one knows, and how they are connected.',[...checks('Objects'),...checks('Patterns')]],['The hard method',1/2,5/6,'Write the one method in which a mistake is most likely.',[{text:'You went through the method with one example, step by step.'},...checks('Testing')]],['What comes next',5/6,1,'Talk about many users at once and about later wishes.',[...checks('Concurrency'),...checks('Extensions')]]]
    :r==='build'?[['Read and plan',0,.15,'Read the commands and name your classes.',checks('Rules')],['Make it run',.15,.7,'Write the simple commands first and run the examples often.',checks('Objects')],['Hidden cases',.7,1,'Think of the limits, submit, and clean up your code.',checks('Testing')]]
    :[['Read the program',0,.4,'Find out who calls the missing methods, and what they expect.',checks('Objects')],['Write the methods',.4,1,'Write one method after the other and run the examples.',checks('Testing')]];
  return `<h3>A plan for ${m} minutes</h3><ol class="d-plan">${steps.map(([name,a,b,text,list])=>`<li><b>${name}</b> <span>${at(a)} to ${at(b)} min</span><p>${text}</p>${list.length?`<details><summary>Check</summary>${checkList(list)}</details>`:''}</li>`).join('')}</ol>`;
}
function problemPane(){
  const w=work(),r=w.round,d=all().find(x=>x.id===cur.id);
  return `${rich(cur.brief)}<fieldset class="d-rounds"><legend>Which round do you practise?</legend>${Object.entries(ROUNDS).map(([k,[name,text]])=>`<label class="${r===k?'on':''}"><input type="radio" name="d-round" value="${k}" ${r===k?'checked':''}><span><b>${name}</b> · ${k==='design'?cur.minutes:cur.codes[k].minutes} min<small>${text}</small></span></label>`).join('')}</fieldset>
  ${r!=='design'?`<div class="q-actions"><button class="primary" data-q="open" data-id="${cur.codes[r].id}">${r==='build'?'Open the whole program':'Open the hard part'}</button></div>`:''}
  <h3>What would you ask?</h3>${cur.answers?`<dl class="d-asks">${cur.answers.map(([q,a])=>`<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>${w.questions.trim()?`<details><summary>Your own questions</summary><p class="d-own">${esc(w.questions)}</p></details>`:''}`:`<p>An interviewer leaves things out on purpose. Write your questions first.</p><textarea id="d-questions" maxlength="3000" rows="4" aria-label="Your questions" placeholder="For example: how many people use it at once?">${esc(w.questions)}</textarea><div class="q-actions"><button data-d="ask">I have asked. Show the answers</button></div>`}
  <label class="d-check"><input type="checkbox" id="d-always" ${store('designAlways')==='on'?'checked':''}> Always show the answers at once</label>
  ${plan()}<fieldset class="d-rounds d-for"><legend>You prepare for</legend>${[['first','A first job'],['more','A job after some years. The checks ask for more.']].map(([k,t])=>`<label><input type="radio" name="d-for" value="${k}" ${(experienced()?'more':'first')===k?'checked':''}><span>${t}</span></label>`).join('')}</fieldset>
  <details><summary>The idea in this problem</summary><p>${esc(d.idea)}.</p></details><h3>Go on with</h3><p>${cur.related.map(x=>`<button class="text-btn" data-d="open" data-id="${x.id}">${esc(x.title)}</button>`).join(' · ')}</p>`;
}
function solutionPane(){
  if(!cur.solution)return `<p>The model answer opens when you finish your design. Write your rules first, and your objects as notes or as a drawing. Then you can compare the two.</p><div class="q-actions"><button class="primary" data-d="finish">Finish my design</button></div>`;
  const s=cur.solution,list=Object.keys(NOTES).flatMap(checks),ticks=new Set(work().ticks),n=list.filter(c=>ticks.has(c.key)).length;
  return `<h3>Check your own design</h3><p>Read the model answer below. Then tick what your design really had.</p><p id="d-score" class="q-green"><b>${n} of ${list.length} points</b></p>${Object.keys(NOTES).map(k=>`<fieldset class="d-ticks"><legend>${k}</legend>${checks(k).map(c=>`<label><input type="checkbox" data-tick="${c.key}" ${ticks.has(c.key)?'checked':''}> <span>${esc(c.text)}</span></label>`).join('')}</fieldset>`).join('')}
  <h3>One good design</h3><p>There are other good ones. This one shows the reasons for each choice.</p>${modelDrawing()}${Object.entries(s.answer).map(([k,t])=>`<h3>${k}</h3>${rich(t)}`).join('')}<h3>The program</h3><p>The hard part is in ${s.methods.map(m=>`<code>${m}</code>`).join(', ')}. The program passes all tests.</p><details><summary>Show the program in JavaScript</summary><pre class="q-solution">${esc(s.program)}</pre></details>`;
}
const card=(k,text)=>{const c=cur.codes[k];return `<article class="q-example"><h3>${ROUNDS[k][0]} ${c.solved?'<span class="q-green">✓ solved</span>':''}</h3><p>${text}</p><div class="q-actions"><button class="${c.solved?'':'primary'}" data-q="open" data-id="${c.id}">${k==='hard'?'Open the hard part':'Open the whole program'}</button><span class="q-meta">about ${c.minutes} min · ${c.points} points</span></div></article>`;};
function view(){
  const w=work(),finished=Boolean(w.finishedAt);
  const lefts={Problem:problemPane,Hints:()=>`${cur.hints.length?`<ol class="d-hints">${cur.hints.map(h=>`<li>${esc(h)}</li>`).join('')}</ol>`:'<p>Try it on your own first. Then take one hint at a time.</p>'}${cur.hints.length<cur.hintCount?`<div class="q-actions"><button data-d="hint">${cur.hints.length?'Show the next hint':'Show the first hint'}</button></div>`:'<p>These are all the hints.</p>'}`,Solution:solutionPane,Submissions:()=>cur.attempts.map(a=>`<div class="q-plan-task"><span class="${a.passed?'q-green':''}">${a.passed?'✓':'○'}</span><div><b>${a.problem===cur.codes.hard.id?'The hard part':'The whole program'}</b><small>${esc(a.language)} · ${new Date(a.at).toLocaleString('en-IN')} · ${a.passedCount}/${a.total} tests passed</small></div><button data-q="attempt" data-id="${a.id}">Review code</button></div>`).join('')||'<p>No submissions yet. They come from the Code tab.</p>'};
  const rights={Notes:()=>Object.entries(NOTES).map(([k,text])=>`<div class="d-note"><label for="d-note-${k}"><b>${k}</b> ${text}</label><textarea id="d-note-${k}" data-note="${k}" maxlength="5000" rows="4">${esc(w.notes[k]||'')}</textarea><details><summary>Check this step</summary>${checkList(checks(k))}</details></div>`).join(''),Drawing:drawingPane,Code:()=>`<p>Both programs open in the full editor. Your code is saved there.</p>${card('hard','The program is there, but the methods that decide everything are empty. You see the classes of the model answer there, so make your own design first.')}${card('build','You start with an empty class and write everything, in any language of Code Quest.')}`};
  return `<div class="q-editor-heading"><button data-d="back">← System design</button><div><b>${esc(cur.title)}</b> ${pill(cur.level)} <span class="q-meta"><span id="d-clock">${clock(w.seconds)}</span> of about ${minutes()} min${finished?' · ✓ design finished':''}</span></div><div class="q-nav"><span id="d-status" class="q-meta" role="status">Saves by itself</span><button data-d="bookmark" aria-label="${w.saved?'Unsave':'Save'} for revision">${w.saved?'★':'☆'}</button>${finished?'':'<button class="primary" data-d="finish">Finish my design</button>'}</div></div>${error?`<p class="form-error" role="alert">${esc(error)}</p>`:''}
  <div class="q-workspace d-workspace"><section class="panel q-description"><div class="q-subtabs">${Object.keys(lefts).map(t=>`<button class="${left===t?'active':''}" data-d="left" data-id="${t}">${t}${t==='Hints'?` ${cur.hints.length}/${cur.hintCount}`:t==='Solution'&&!finished?' 🔒':''}</button>`).join('')}</div>${lefts[left]()}</section>
  <section class="panel q-description"><div class="q-subtabs">${Object.keys(rights).map(t=>`<button class="${right===t?'active':''}" data-d="right" data-id="${t}">${t}</button>`).join('')}</div>${rights[right]()}</section></div>`;
}
window.designView=data=>{db=data;return `<div class="d-root">${cur?view():(error?`<p class="form-error" role="alert">${esc(error)}</p>`:'')+list()}</div>`;};
window.designMount=()=>{if(cur&&right==='Drawing')paint();};
const draw=()=>window.questDraw();

/* ---------- saving ---------- */
function touch(field){dirty.add(field);const s=$('#d-status');if(s)s.textContent='Saving…';clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),800);}
async function flush(){
  clearTimeout(timer);if(saving)await saving.catch(()=>{});if(!cur||!dirty.size)return;
  const fields=[...dirty],data={type:'save',seconds:work().seconds};for(const f of fields)data[f]=work()[f];dirty.clear();
  saving=window.questApi(path(),data);
  try{await saving;const s=$('#d-status');if(s&&!dirty.size)s.textContent='Saved';}
  catch(e){for(const f of fields)dirty.add(f);const s=$('#d-status');if(s)s.textContent='Not saved. Trying again when you type.';throw e;}
  finally{saving=null;}
}
async function send(data){await flush();const mine=work(),fresh=await window.questApi(path(),data);cur={...fresh,work:{...fresh.work,notes:mine.notes,drawing:mine.drawing,questions:mine.questions,round:mine.round,ticks:mine.ticks,seconds:Math.max(mine.seconds,fresh.work.seconds)}};}
async function refreshList(){db.designs=await window.questApi('/designs');}
async function open(id){
  await leave();cur=await window.questApi('/designs/'+id);error='';left='Problem';right='Notes';selected=null;past=[];future=[];zoom=1;
  if(!cur.answers&&store('designAlways')==='on')await send({type:'ask'});
}
async function leave(){if(!cur)return;dirty.add('seconds');await flush();cur=null;await refreshList();}
window.designLeave=leave;
window.designOpen=async id=>{await refreshList();await open(id);right='Code';};

/* ---------- actions ---------- */
const actions={
  async open(id){await open(id);scrollTo(0,0);},
  back:leave,
  async random(){const list=matches().filter(d=>d.status==='New');if(!list.length)throw Error('No new problem matches these filters.');await open(list[Math.floor(Math.random()*list.length)].id);},
  async 'save-list'(id){await window.questApi('/designs/'+id,{type:'bookmark'});await refreshList();},
  'hide-first'(){store('designFirst','hidden');},
  async left(id){await flush();left=id;},async right(id){await flush();right=id;},
  ask:()=>send({type:'ask'}),hint:()=>send({type:'hint'}),bookmark:()=>send({type:'bookmark'}),
  async finish(){await send({type:'finish'});left='Solution';}
};
// These change only the drawing, so the page is not built again.
const drawActions={
  undo:()=>travel(past,future),redo:()=>travel(future,past),tidy,
  zoom(id){zoom=Math.min(2,Math.max(.3,Math.round((zoom+(id==='+'?.1:-.1))*10)/10));paint();},
  fit(){const c=$('#d-canvas'),[w,h]=extent(work().drawing);if(w)zoom=Math.min(1.5,Math.max(.3,Math.min(c.clientWidth/(w+30),c.clientHeight/(h+30))));paint();c.scrollTo(0,0);},
  async full(){if(document.fullscreenElement)await document.exitFullscreen();else await $('.d-stage').requestFullscreen();},
  select:id=>select(id,true),
  'remove-node'(){remember();const d=work().drawing;d.nodes=d.nodes.filter(n=>n.id!==selected);d.edges=d.edges.filter(e=>e.from!==selected&&e.to!==selected);changed();select(null);},
  connect(){const d=work().drawing,e={from:selected,to:$('#d-link-to').value,kind:$('#d-link-kind').value};if(d.edges.some(x=>x.from===e.from&&x.to===e.to&&x.kind===e.kind))return;if(d.edges.length>=120)throw Error('A drawing can have up to 120 connections.');remember();d.edges.push(e);changed();select(selected);},
  cut(id){remember();work().drawing.edges.splice(Number(id),1);changed();select(selected);}
};
async function perform(name,id){
  if(busy)return;
  if(drawActions[name]){try{await drawActions[name](id);}catch(e){error=e.message;draw();error='';}return;}
  busy=true;error='';try{await actions[name]?.(id);}catch(e){error=e.message;}finally{busy=false;}draw();
  if(error)$('.d-root .form-error')?.scrollIntoView({block:'center'});
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-d]');if(b&&active())perform(b.dataset.d,b.dataset.id);});
document.addEventListener('input',e=>{
  if(!active())return;const t=e.target;
  if(t.id==='d-search'){const pos=t.selectionStart;search=t.value;draw();const f=$('#d-search');f.focus();f.setSelectionRange(pos,pos);}
  else if(t.dataset.note){work().notes[t.dataset.note]=t.value;touch('notes');}
  else if(t.id==='d-questions'){work().questions=t.value;touch('questions');}
  else if(t.id==='d-name'||t.id==='d-body'){if(!typed){remember();typed=true;}node(selected)[t.id==='d-name'?'name':'body']=t.value;changed();paint();}
});
document.addEventListener('change',e=>{
  if(!active())return;const t=e.target;
  if(t.id==='d-level')level=t.value;else if(t.id==='d-kind')kind=t.value;else if(t.id==='d-state')state=t.value;else if(t.id==='d-ideas')store('designIdeas',t.checked?'on':'off');
  else if(t.name==='d-round'){work().round=t.value;touch('round');draw();$(`[name=d-round][value=${t.value}]`)?.focus();return;}
  else if(t.name==='d-for'){store('designFor',t.value);draw();$(`[name=d-for][value=${t.value}]`)?.focus();return;}
  else if(t.id==='d-always'){store('designAlways',t.checked?'on':'off');if(t.checked&&!cur.answers)perform('ask');return;}
  else if(t.dataset.tick){const s=new Set(work().ticks);if(t.checked)s.add(t.dataset.tick);else s.delete(t.dataset.tick);work().ticks=[...s];touch('ticks');const list=Object.keys(NOTES).flatMap(checks);$('#d-score').innerHTML=`<b>${list.filter(c=>s.has(c.key)).length} of ${list.length} points</b>`;return;}
  else if(t.id==='d-add'){const k=t.value;t.value='';if(k)try{add(k);}catch(x){error=x.message;draw();error='';}return;}
  else if(t.id==='d-node-kind'){remember();node(selected).kind=t.value;changed();paint();return;}
  else return;
  draw();$('#'+t.id)?.focus();
});
let drag=null;
document.addEventListener('pointerdown',e=>{
  const g=e.target.closest?.('#d-svg [data-n]');if(!g){if(e.target.id==='d-svg'&&selected)select(null);return;}
  const n=node(g.dataset.n);e.preventDefault();if(selected!==n.id)select(n.id);paint(true);drag={n,x:e.clientX,y:e.clientY,nx:n.x,ny:n.y,before:JSON.stringify(work().drawing),moved:false};
});
document.addEventListener('pointermove',e=>{if(!drag)return;const x=Math.max(0,Math.round(drag.nx+(e.clientX-drag.x)/zoom)),y=Math.max(0,Math.round(drag.ny+(e.clientY-drag.y)/zoom));if(x===drag.n.x&&y===drag.n.y)return;if(!drag.moved){past.push(drag.before);future=[];drag.moved=true;}drag.n.x=x;drag.n.y=y;paint();});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{if(drag?.moved){changed();paint(true);}drag=null;});
document.addEventListener('keydown',e=>{
  if(!active()||!cur||right!=='Drawing'||e.target.closest('input,textarea,select'))return;
  const inside=e.target.closest('.d-stage,.d-tools');if(!inside)return;const key=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(key)){e.preventDefault();perform(key==='y'||e.shiftKey?'redo':'undo');return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(key==='n'){e.preventDefault();try{add('class');}catch{}return;}
  const g=e.target.closest('[data-n]');if(!g)return;const id=g.dataset.n;
  if(selected!==id)select(id,true);
  const step={arrowleft:[-10,0],arrowright:[10,0],arrowup:[0,-10],arrowdown:[0,10]}[key];
  if(step){e.preventDefault();remember();const n=node(id);n.x=Math.max(0,n.x+step[0]);n.y=Math.max(0,n.y+step[1]);changed();paint(true);}
  else if(key==='enter'){e.preventDefault();$('#d-name').focus();}
  else if(key==='c'){e.preventDefault();$('#d-link-to').focus();}
  else if(key==='delete'||key==='backspace'){e.preventDefault();perform('remove-node');}
});
document.addEventListener('fullscreenchange',()=>{if(active())window.designMount();});
// The time counts only while this page is open and visible.
setInterval(()=>{if(!cur||!active()||document.hidden||!$('#d-clock'))return;work().seconds++;$('#d-clock').textContent=clock(work().seconds);if(work().seconds%30===0){dirty.add('seconds');flush().catch(()=>{});}},1000);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cur){dirty.add('seconds');flush().catch(()=>{});}});
window.addEventListener('beforeunload',e=>{if([...dirty].some(f=>f!=='seconds')){e.preventDefault();e.returnValue='';}});
})();
