// Loads the question bank into SQLite and moves progress saved by the first Code Quest version.
import {createHash} from 'node:crypto';
import {questBank} from './quest-bank.mjs';
import {prepareDesigns} from './lld-server.mjs';
export function saveProblem(sql,p,position,source){
  sql.prepare(`INSERT INTO quest_problems(id,position,category,language,title,topic,level,points,minutes,description,hint,starter,solution,source,similar,design,part_of,active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)
    ON CONFLICT(id) DO UPDATE SET position=excluded.position,category=excluded.category,language=excluded.language,title=excluded.title,topic=excluded.topic,level=excluded.level,points=excluded.points,minutes=excluded.minutes,description=excluded.description,hint=excluded.hint,starter=excluded.starter,solution=excluded.solution,source=excluded.source,similar=excluded.similar,design=excluded.design,part_of=excluded.part_of,active=1`)
    .run(p.id,position,p.category,p.language,p.title,p.topic,p.level,p.points,p.minutes,p.description,p.hint||'',p.starter,p.solution||'',source,p.similar||'',p.design||'',p.partOf||'');
  sql.prepare('DELETE FROM quest_tests WHERE problem_id=?').run(p.id);
  const insert=sql.prepare('INSERT INTO quest_tests(problem_id,position,args,expected,hidden) VALUES(?,?,?,?,?)');
  p.tests.forEach((t,i)=>insert.run(p.id,i,JSON.stringify(t.args),t.expected===undefined?null:JSON.stringify(t.expected),t.hidden?1:0));
}
export function prepareQuest(store){
  prepareDesigns(store.sql);
  const {sql}=store,hash=createHash('sha256').update(JSON.stringify(questBank)).digest('hex');
  // Databases made before quiz questions existed only allow DSA and SQL. Rebuild that one table without the limit.
  const made=sql.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='quest_problems'").get().sql;
  if(made.includes("CHECK(category IN ('DSA','SQL'))")){
    sql.exec('PRAGMA foreign_keys=OFF');
    try{store.transaction(()=>{
      const next=made.replace(" CHECK(category IN ('DSA','SQL'))",'').replace(" CHECK(language IN ('javascript','sql'))",'').replace(/quest_problems/,'quest_problems_new');
      const columns=sql.prepare("SELECT name FROM pragma_table_info('quest_problems')").all().map(c=>c.name).join(',');
      sql.exec(`${next};INSERT INTO quest_problems_new(${columns}) SELECT ${columns} FROM quest_problems;DROP TABLE quest_problems;ALTER TABLE quest_problems_new RENAME TO quest_problems;CREATE INDEX IF NOT EXISTS quest_problem_filter ON quest_problems(active,category,topic,level)`);
      if(sql.prepare('PRAGMA foreign_key_check').all().length)throw new Error('Code Quest could not update its problem table.');
    });}finally{sql.exec('PRAGMA foreign_keys=ON');}
  }
  const addColumn=(table,name,type)=>{if(!sql.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name=?`).get(name))sql.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);};
  for(const name of ['similar','design','part_of'])addColumn('quest_problems',name,"TEXT NOT NULL DEFAULT ''");addColumn('quest_submissions','language',"TEXT NOT NULL DEFAULT 'javascript'");
  if(store.getMeta('questBankHash')!==hash)store.transaction(()=>{
    const ids=new Set(questBank.map(p=>p.id));
    for(const {id} of sql.prepare("SELECT id FROM quest_problems WHERE source='driveready'").all())if(!ids.has(id))sql.prepare('UPDATE quest_problems SET active=0 WHERE id=?').run(id);
    questBank.forEach((p,i)=>saveProblem(sql,p,i+1,'driveready'));
    store.setMeta('questBankHash',hash);
  });
  const legacy=sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='quest_progress'").get();
  if(legacy&&!store.getMeta('questProgressMoved',false))store.transaction(()=>{
    // The old quest_progress table is left untouched as a backup.
    const known=new Set(sql.prepare('SELECT id FROM quest_problems').all().map(r=>r.id));
    for(const row of sql.prepare('SELECT student_id,data FROM quest_progress').all()){
      const old=JSON.parse(row.data),s=row.student_id;
      for(const [id,d] of Object.entries(old.drafts||{}))if(known.has(id)&&typeof d.code==='string')sql.prepare('INSERT OR IGNORE INTO quest_drafts VALUES(?,?,?,?)').run(s,id,d.code,d.updatedAt||new Date().toISOString());
      for(const a of [...(old.attempts||[])].reverse())if(known.has(a.problem))sql.prepare('INSERT INTO quest_submissions(student_id,problem_id,code,passed,passed_count,total_count,results,created_at) VALUES(?,?,?,?,?,?,?,?)').run(s,a.problem,a.code||'',a.passed?1:0,a.results.filter(r=>r.passed).length,a.results.length,JSON.stringify(a.results),a.at);
      for(const id of old.saved||[])if(known.has(id))sql.prepare('INSERT OR IGNORE INTO quest_saved VALUES(?,?)').run(s,id);
      for(const id of old.lessons||[])sql.prepare('INSERT OR IGNORE INTO quest_lessons_done VALUES(?,?,?)').run(s,id,new Date().toISOString());
      if(old.plan)sql.prepare('INSERT OR IGNORE INTO quest_plans VALUES(?,?,?,?)').run(s,old.plan.days,old.plan.createdAt,JSON.stringify(old.plan.tasks.filter(t=>known.has(t.problem))));
    }
    store.setMeta('questProgressMoved',true);
  });
}
