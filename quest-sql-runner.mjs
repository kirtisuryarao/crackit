// Child process: runs one practice query against throwaway in-memory databases, then exits.
// quest-server.mjs kills it when it takes too long, so a runaway query cannot block the app.
import {DatabaseSync} from 'node:sqlite';
let input='';for await(const chunk of process.stdin)input+=chunk;
const {schema,datasets,query}=JSON.parse(input);
const out=datasets.map(data=>{const db=new DatabaseSync(':memory:');try{
  db.exec(schema);db.exec(data);const statement=db.prepare(query),columns=statement.columns().map(c=>c.name);statement.setReturnArrays?.(true);
  const rows=[];for(const row of statement.iterate()){if(rows.length>=200)throw new Error('The query returned more than 200 rows.');rows.push((Array.isArray(row)?row:Object.values(row)).map(v=>typeof v==='bigint'?Number(v):v instanceof Uint8Array?'[binary]':typeof v==='string'?v.slice(0,500):v));}
  return {columns,rows};
}catch(error){return {error:String(error.message).slice(0,500)};}finally{db.close();}});
process.stdout.write(JSON.stringify(out));
