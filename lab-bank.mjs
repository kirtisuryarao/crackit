// Reads the labs in labs/*.lab. See "Add your own labs" in the README for the file format.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const folder=path.join(path.dirname(fileURLToPath(import.meta.url)),'labs');
export const runtimes=['python','python-ds','node','web','sql','java','cpp','go'];
const required=['title','summary','track','language','runtime','difficulty','type','industry','minutes','skills','team','entry'];
export function parseLabs(text,source='labs'){
  const labs=[];let lab,part;
  for(const line of text.replaceAll('\r\n','\n').split('\n')){
    const m=line.match(/^@@(lab|brief|file|readonly|tests|cases|solution)(?: (.+))?$/);
    if(!m){if(part)part.lines.push(line);else if(lab&&line.trim()){const i=line.indexOf(':');if(i<1)throw Error(`${source}: "${line}" in ${lab.id} should look like "title: My lab"`);lab[line.slice(0,i).trim()]=line.slice(i+1).trim();}continue;}
    if(m[1]==='lab'){lab={id:m[2],parts:[]};part=null;labs.push(lab);continue;}
    if(!lab)throw Error(`${source}: ${line} comes before the first @@lab line`);
    part={kind:m[1],path:m[2]||'',lines:[]};lab.parts.push(part);
  }
  return labs.map(({parts,...lab})=>{
    const bad=message=>{throw Error(`${source}: lab ${lab.id} ${message}`);};
    if(!/^[a-z0-9-]{3,60}$/.test(lab.id||''))bad('needs an id made of small letters, digits and dashes');
    for(const key of required)if(!lab[key])bad(`has no ${key}`);
    if(!runtimes.includes(lab.runtime))bad(`has an unknown runtime, use one of ${runtimes.join(', ')}`);
    if(!['Beginner','Intermediate','Advanced'].includes(lab.difficulty))bad('needs the difficulty Beginner, Intermediate or Advanced');
    if(!['Build','Repair'].includes(lab.type))bad('needs the type Build or Repair');
    lab.minutes=Number(lab.minutes);if(!Number.isInteger(lab.minutes)||lab.minutes<1)bad('needs whole minutes');
    lab.skills=lab.skills.split(',').map(s=>s.trim()).filter(Boolean);
    const body=p=>p.lines.join('\n').trimEnd()+'\n',of=kind=>parts.filter(p=>p.kind===kind);
    lab.files=parts.filter(p=>p.kind==='file'||p.kind==='readonly').map(p=>({path:p.path,content:body(p),readonly:p.kind==='readonly'}));
    lab.solution=of('solution').map(p=>({path:p.path,content:body(p)}));
    lab.brief=of('brief').map(body).join('');lab.tests=of('tests').map(body).join('');lab.cases=of('cases').length?JSON.parse(body(of('cases')[0])):[];
    lab.checks=lab.cases.length?lab.cases.map(c=>c.name):[...lab.tests.matchAll(/^@?check\((['"])(.+?)\1/gm)].map(m=>m[2]);
    for(const f of [...lab.files,...lab.solution])if(!validPath(f.path))bad(`has a file name that is not allowed: ${f.path}`);
    if(!lab.files.some(f=>f.path===lab.entry))bad('has no file with the entry name');if(!lab.brief)bad('has no @@brief');
    if(!lab.checks.length||new Set(lab.checks).size!==lab.checks.length)bad('needs checks with different names');
    return lab;
  });
}
export const validPath=p=>typeof p==='string'&&p.length<=100&&/^[A-Za-z0-9_-][A-Za-z0-9_.-]*(\/[A-Za-z0-9_-][A-Za-z0-9_.-]*){0,3}$/.test(p)&&!p.toLowerCase().startsWith('_driveready')&&!/(^|\/)(con|prn|aux|nul|com\d|lpt\d)(\.|\/|$)/i.test(p)&&!/\.(\/|$)/.test(p);
export function loadLabs(){
  const order={Beginner:0,Intermediate:1,Advanced:2},labs=readdirSync(folder).filter(f=>f.endsWith('.lab')).sort().flatMap(f=>parseLabs(readFileSync(path.join(folder,f),'utf8'),'labs/'+f));
  const seen=new Set();for(const l of labs){if(seen.has(l.id))throw Error(`Two labs use the id ${l.id}`);seen.add(l.id);}
  return labs.map((l,i)=>[l,i]).sort(([a,i],[b,j])=>order[a.difficulty]-order[b.difficulty]||i-j).map(([l])=>l);
}
export const paths=[
  {id:'data-analyst',title:'Data analyst path',about:'Clean raw records, build tables people can plan from, and query a database.',modules:[{title:'Clean and count',labs:['canteen-demand','hostel-water-meters','library-fine-report']},{title:'Join and reconcile',labs:['bookshop-order-match','pharmacy-stock-double-count','warehouse-stock-ledger']},{title:'Look at behaviour over time',labs:['bus-delay-report','gym-retention-cohorts','website-visit-sessions','clinic-no-show-review']}]},
  {id:'data-scientist',title:'Data scientist path',about:'Compare fairly, find what is unusual, and test an idea before you trust it.',modules:[{title:'Compare fairly',labs:['fair-exam-scaling','rent-listing-outliers']},{title:'Repair and forecast',labs:['greenhouse-gap-repair','solar-output-forecast']},{title:'Find what matters',labs:['grocery-basket-pairs','signup-button-experiment','survey-in-two-numbers']}]},
  {id:'machine-learning',title:'Machine learning from the ground up',about:'Write the models yourself so you can explain every step in an interview.',modules:[{title:'Measure before you model',labs:['plant-photo-scorecard','clinic-model-leak','card-fraud-threshold']},{title:'Models with few parts',labs:['support-ticket-sorter','delivery-zone-clusters','film-club-suggestions']},{title:'Train a model',labs:['used-scooter-prices','loan-risk-regression','crop-advice-tree']}]},
  {id:'sql',title:'SQL for interviews',about:'Go from counting rows to ranking, calendars and hierarchies.',modules:[{title:'Join and count',labs:['library-fine-report','cinema-seat-sales','contact-list-duplicates']},{title:'Rank and compare',labs:['regional-best-sellers','clinic-no-show-review','warehouse-stock-ledger']},{title:'Think in time and trees',labs:['gym-membership-months','company-reporting-lines','machine-downtime-runs']}]},
  {id:'back-end',title:'Back end foundations',about:'Read messy input, serve requests, and keep work under control.',modules:[{title:'Input you cannot trust',labs:['donor-list-import','settings-layer-merge','night-log-triage']},{title:'Rules and limits',labs:['airport-parking-bill','workshop-invoice-text','ticket-window-limiter']},{title:'Files and speed',labs:['duplicate-file-finder','weather-lookup-cache']},{title:'Services',labs:['tiny-router-repair','room-booking-api','payment-notice-receiver','photo-job-queue','shared-notes-store']}]},
  {id:'front-end',title:'Front end essentials',about:'Pages that react, stay safe and work for everyone.',modules:[{title:'Lay out a page',labs:['farm-stall-price-board']},{title:'Make a page react',labs:['plan-price-switch','volunteer-signup-checks','ferry-timetable-sort']},{title:'Make it solid',labs:['flat-share-expenses','clinic-info-tabs','booking-cancel-dialog']},{title:'Put it all together',labs:['station-search-box','repair-shop-task-board']}]}
];
const page=(title,extra,body)=>`<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>${title}</title>\n  <link rel="stylesheet" href="style.css">\n${extra}</head>\n<body>\n${body}\n</body>\n</html>\n`;
export const stacks={
  python:{title:'Python',about:'Scripts and command line tools.',runtime:'python',entry:'main.py',files:{'main.py':'def greet(name):\n    return f"Hello, {name}!"\n\n\nprint(greet("DriveReady"))\n'}},
  'python-ds':{title:'Python data science',about:'pandas and NumPy.',runtime:'python-ds',entry:'main.py',files:{'main.py':'import pandas as pd\n\nmarks = pd.read_csv("marks.csv")\nprint(marks.groupby("subject")["marks"].agg(["mean", "max"]))\n','marks.csv':'student,subject,marks\nAsha,Maths,82\nBen,Maths,74\nAsha,Physics,91\nBen,Physics,66\n'}},
  node:{title:'Node.js',about:'JavaScript outside the browser.',runtime:'node',entry:'main.mjs',files:{'main.mjs':"import {greet} from './greet.mjs';\n\nconsole.log(greet('DriveReady'));\n",'greet.mjs':"export const greet = name => `Hello, ${name}!`;\n"}},
  'node-api':{title:'Node.js full stack',about:'A small API with a script that calls it.',runtime:'node',entry:'main.mjs',files:{'main.mjs':"import {app} from './server.mjs';\n\napp.listen(0, '127.0.0.1', async () => {\n  const base = `http://127.0.0.1:${app.address().port}`;\n  await fetch(base + '/tasks', {method: 'POST', body: JSON.stringify({title: 'Write tests'})});\n  console.log(await (await fetch(base + '/tasks')).json());\n  app.close();\n});\n",'server.mjs':"import http from 'node:http';\nimport {DatabaseSync} from 'node:sqlite';\n\nconst db = new DatabaseSync(':memory:');\ndb.exec('CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL)');\n\nexport const app = http.createServer(async (req, res) => {\n  let body = '';\n  for await (const chunk of req) body += chunk;\n  if (req.method === 'POST') db.prepare('INSERT INTO tasks(title) VALUES (?)').run(JSON.parse(body).title);\n  res.setHeader('Content-Type', 'application/json');\n  res.end(JSON.stringify(db.prepare('SELECT * FROM tasks').all()));\n});\n"}},
  java:{title:'Java',about:'Classes in more than one file.',runtime:'java',entry:'Main.java',files:{'Main.java':'public class Main {\n    public static void main(String[] args) {\n        System.out.println(new Greeter("DriveReady").greet());\n    }\n}\n','Greeter.java':'public class Greeter {\n    private final String name;\n\n    public Greeter(String name) {\n        this.name = name;\n    }\n\n    public String greet() {\n        return "Hello, " + name + "!";\n    }\n}\n'}},
  cpp:{title:'C++',about:'C++17 with your own headers.',runtime:'cpp',entry:'main.cpp',files:{'main.cpp':'#include <iostream>\n#include "greet.h"\n\nint main() {\n    std::cout << greet("DriveReady") << "\\n";\n}\n','greet.h':'#pragma once\n#include <string>\n\ninline std::string greet(const std::string& name) {\n    return "Hello, " + name + "!";\n}\n'}},
  go:{title:'Go',about:'A small Go program.',runtime:'go',entry:'main.go',files:{'main.go':'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println(greet("DriveReady"))\n}\n','greet.go':'package main\n\nfunc greet(name string) string {\n\treturn "Hello, " + name + "!"\n}\n'}},
  sql:{title:'SQL',about:'SQLite tables you design yourself.',runtime:'sql',entry:'query.sql',files:{'query.sql':'SELECT city, COUNT(*) AS people\nFROM people\nGROUP BY city\nORDER BY people DESC;\n','schema.sql':'CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT, city TEXT);\n','data.sql':"INSERT INTO people VALUES (1,'Asha','Pune'),(2,'Ben','Goa'),(3,'Chitra','Pune');\n"}},
  web:{title:'HTML and CSS',about:'A page with live preview.',runtime:'web',entry:'index.html',files:{'index.html':page('My page','','  <h1>Hello!</h1>\n  <button id="count">Clicked 0 times</button>\n  <script src="app.js"></script>'),'style.css':'body { font-family: system-ui, sans-serif; margin: 32px; }\nh1 { color: #008f87; }\n','app.js':"let clicks = 0;\nconst button = document.querySelector('#count');\nbutton.addEventListener('click', () => {\n  button.textContent = `Clicked ${++clicks} times`;\n});\n"}},
  react:{title:'React',about:'React 18 with live preview. Needs the internet.',runtime:'web',entry:'index.html',files:{'index.html':page('React playground','  <script src="https://unpkg.com/react@18.3.1/umd/react.development.js"></script>\n  <script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.development.js"></script>\n  <script src="https://unpkg.com/@babel/standalone@7.26.4/babel.min.js"></script>\n','  <div id="root"></div>\n  <script type="text/babel" src="App.jsx"></script>'),'App.jsx':"const {useState} = React;\n\nfunction App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main>\n      <h1>Hello from React</h1>\n      <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>\n    </main>\n  );\n}\n\nReactDOM.createRoot(document.getElementById('root')).render(<App />);\n",'style.css':'body { font-family: system-ui, sans-serif; margin: 32px; }\nh1 { color: #008f87; }\n'}}
};
