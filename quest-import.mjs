// Adds questions you own or have a licence to use: npm run quest:import -- questions.json
import {readFileSync} from 'node:fs';
import {openDatabase} from './database.mjs';
import {prepareQuest,saveProblem} from './quest-store.mjs';
const file=process.argv[2];if(!file){console.error('Usage: npm run quest:import -- questions.json');process.exit(1);}
const list=JSON.parse(readFileSync(file,'utf8')),errors=[],levels={Easy:[10,20],Medium:[25,35],Hard:[50,50]},seen=new Set();
if(!Array.isArray(list)){console.error('The file must contain a JSON array of questions.');process.exit(1);}
const store=openDatabase();prepareQuest(store);
const ready=list.map((q,i)=>{
  const bad=message=>errors.push(`Question ${i+1} (${q?.id||'no id'}): ${message}`);
  if(!q||typeof q!=='object'){bad('must be an object');return null;}
  if(!/^[a-z0-9-]{1,80}$/.test(q.id||''))bad('id must use a-z, 0-9 and dashes');
  if(seen.has(q.id))bad('id is repeated in this file');seen.add(q.id);
  if(store.sql.prepare("SELECT 1 FROM quest_problems WHERE id=? AND source='driveready'").get(String(q.id||'')))bad('id belongs to a built-in question');
  for(const key of ['title','topic','description'])if(typeof q[key]!=='string'||!q[key].trim())bad(key+' is required');
  if(!levels[q.level])bad('level must be Easy, Medium or Hard');
  if(!/^function solve\([\w\s,]*\)$/.test(q.signature||''))bad('signature must look like: function solve(a, b)');
  if(!Array.isArray(q.tests)||!q.tests.length||!q.tests.every(t=>t&&Array.isArray(t.args)&&t.expected!==undefined))bad('tests need args (an array) and expected');
  const [points,minutes]=levels[q.level]||[];
  return {id:q.id,category:'DSA',language:'javascript',title:q.title,topic:q.topic,level:q.level,points,minutes,description:q.description,hint:String(q.hint||''),starter:`${q.signature} {\n  // Write your solution here.\n  \n}\n`,solution:String(q.solution||''),tests:q.tests};
});
if(errors.length){console.error(errors.slice(0,50).join('\n')+`\nNothing was imported. ${errors.length} problem(s) to fix.`);process.exit(1);}
const start=store.sql.prepare('SELECT coalesce(max(position),0) AS n FROM quest_problems').get().n;
store.transaction(()=>ready.forEach((p,i)=>saveProblem(store.sql,p,start+i+1,'import')));
console.log(`Imported ${ready.length} question(s) into ${store.filename}.`);store.sql.close();
