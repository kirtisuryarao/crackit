// Runs Code Lab workspaces with the tools installed on this computer. Like Code Quest, this is not a sandbox.
import {mkdtemp,mkdir,rm,writeFile,readFile,readdir,stat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {run,tools,enabled} from './quest-code-runner.mjs';
const exe=process.platform==='win32'?'.exe':'',flags=['--no-warnings'],extra={PYTHONIOENCODING:'utf-8',PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1',NO_COLOR:'1',GO111MODULE:'on',GOFLAGS:'-mod=mod',GOPROXY:'off'};
const toolFor={python:'python','python-ds':'python',java:'java',cpp:'cpp',go:'go'};
let packs=null;
export async function status(){
  const t=await tools();packs??=enabled&&t.python?run(t.python,['-c','import pandas, numpy'],{timeout:40000,extra}).then(r=>r.code===0):Promise.resolve(false);
  return {enabled,python:Boolean(t.python),'python-ds':await packs,node:enabled,sql:enabled,web:true,java:Boolean(t.java),cpp:Boolean(t.cpp),go:Boolean(t.go)};
}
const sqlSetup=`import {DatabaseSync} from 'node:sqlite';import {readFileSync,existsSync} from 'node:fs';
function open(more){const db=new DatabaseSync(':memory:');for(const f of ['schema.sql','data.sql'])if(existsSync(f))db.exec(readFileSync(f,'utf8'));if(more)db.exec(more);return db;}
function rows(file,more){const s=open(more).prepare(readFileSync(file,'utf8'));return s.columns().length?s.all().map(r=>({...r})):(s.run(),[]);}
`;
const sqlRun=sqlSetup+`try{const file=process.argv[2],s=open().prepare(readFileSync(file,'utf8')),names=s.columns().map(c=>c.name);if(!names.length){s.run();console.log('Done. This statement returns no rows.');}else{
s.setReturnArrays?.(true);const all=s.all().map(r=>(Array.isArray(r)?r:Object.values(r)).map(v=>v===null?'NULL':String(v))),shown=all.slice(0,200),w=names.map((n,i)=>Math.max(n.length,...shown.map(r=>r[i].length))),line=r=>r.map((v,i)=>v.padEnd(w[i])).join('  ').trimEnd();
console.log(line(names));console.log(w.map(n=>'-'.repeat(n)).join('  '));for(const r of shown)console.log(line(r));console.log('\\n'+all.length+(all.length===1?' row':' rows')+(all.length>200?', first 200 shown':''));}}catch(e){console.error(process.argv[2]+': '+e.message);process.exit(1);}`;
const nodeChecks=`import assert from 'node:assert/strict';import {appendFileSync} from 'node:fs';
const list=[],check=(name,work)=>list.push([name,work]),note=r=>appendFileSync('_driveready_results.txt',JSON.stringify(r)+'\\n');
const same=(got,want)=>assert.deepEqual(got,want,'the result was '+JSON.stringify(got)+', expected '+JSON.stringify(want));
const plain=e=>{const m=String(e?.message??e);return e?.generatedMessage?m.split('\\n').slice(0,24).join('\\n'):m.split(/\\n(?:\\+ actual|\\n.* !== )/)[0];};
process.on('unhandledRejection',()=>{});
`;
const nodeEnd=`
for(const [name,work] of list){note({start:name});let late;try{await Promise.race([Promise.resolve().then(work),new Promise((_,no)=>{late=setTimeout(()=>no(Error('This check took longer than 5 seconds.')),5000);})]);note({name,passed:true});}catch(e){note({name,passed:false,message:plain(e)});}finally{clearTimeout(late);}}
process.exit(0);`;
const pythonChecks=`import json, sys, subprocess, traceback, os
sys.path.insert(0, os.getcwd())
_checks = []
def _note(r):
    with open("_driveready_results.txt", "a", encoding="utf-8") as f: f.write(json.dumps(r) + "\\n")
def check(name):
    def keep(work): _checks.append((name, work)); return work
    return keep
def close(a, b, gap=1e-6): return abs(a - b) <= gap
def raises(kind, work, *args):
    try: work(*args)
    except kind as e: return e
    except Exception as e: raise AssertionError(f"expected {kind.__name__}, got {type(e).__name__}: {e}")
    raise AssertionError(f"expected {kind.__name__}, but nothing was raised")
def run_cli(*args):
    r = subprocess.run([sys.executable, *args], capture_output=True, text=True, encoding="utf-8", timeout=15); return r.returncode, r.stdout, r.stderr
def _explain(e):
    text = str(e).strip()
    if isinstance(e, AssertionError):
        if text: return text
        code = [f.line for f in traceback.extract_tb(e.__traceback__) if f.line]
        return "This was not true: " + (code[-1][7:] if code and code[-1].startswith("assert ") else code[-1] if code else "the check")
    own = [f for f in traceback.extract_tb(e.__traceback__) if "_driveready" not in f.filename and f.filename.startswith(os.getcwd())]
    return f"{type(e).__name__}: {text}" + (f" ({os.path.relpath(own[-1].filename)}, line {own[-1].lineno})" if own else "")
_source = open("_driveready_tests.txt", encoding="utf-8").read()
_failed = None
try:
    import linecache; linecache.cache["_driveready_tests"] = (len(_source), None, _source.splitlines(True), "_driveready_tests")
    exec(compile(_source, "_driveready_tests", "exec"), globals())
except BaseException as e: _failed = _explain(e) if not isinstance(e, SyntaxError) else f"SyntaxError: {e}"
if _failed: _note({"setup": _failed})
else:
    for _name, _work in _checks:
        _note({"start": _name})
        try: _work(); _note({"name": _name, "passed": True})
        except BaseException as e: _note({"name": _name, "passed": False, "message": _explain(e)})
`;
const internal=f=>/^_driveready/i.test(f);
async function folderFor(files,work){
  const dir=await mkdtemp(path.join(os.tmpdir(),'driveready-lab-'));
  try{for(const f of files){const full=path.join(dir,...f.path.split('/'));await mkdir(path.dirname(full),{recursive:true});await writeFile(full,f.content);}return await work(dir);}
  finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});}
}
async function walk(dir,base=''){const all=[];for(const e of await readdir(path.join(dir,base),{withFileTypes:true})){const rel=base?base+'/'+e.name:e.name;if(e.isDirectory()){if(!['__pycache__','node_modules','.git'].includes(e.name)&&rel.split('/').length<4)all.push(...await walk(dir,rel));}else if(e.isFile())all.push(rel);if(all.length>200)break;}return all;}
// Files a program made, so the student can open them afterwards. Binary and very large files are left out.
async function made(dir,files){
  const known=new Set(files.map(f=>f.path)),found=[];
  for(const rel of await walk(dir)){if(known.has(rel)||internal(rel)||/\.(class|exe|o|pyc)$|^go\.(mod|sum)$/.test(rel)||rel==='_main')continue;const full=path.join(dir,rel);if((await stat(full)).size>200000)continue;const data=await readFile(full);if(data.includes(0))continue;found.push({path:rel,content:data.toString('utf8')});if(found.length===20)break;}
  return found;
}
const missing={python:'Python is not installed on this computer, or DriveReady cannot find it. Install it from python.org, tick "Add to PATH", then restart DriveReady.',java:'A Java JDK is not installed on this computer, or DriveReady cannot find it.',cpp:'A C++ compiler (g++ or clang++) is not installed on this computer, or DriveReady cannot find it.',go:'Go is not installed on this computer, or DriveReady cannot find it.'};
async function prepare(runtime,dir,files){
  if(!enabled)return {error:'Running code is turned off on this server.'};
  const name=toolFor[runtime],tool=name?(await tools())[name]:process.execPath;if(!tool)return {error:missing[name]};
  const clean=s=>s.split('\n').filter(l=>!/^Picked up /.test(l)).join('\n').replaceAll(pathToFileURL(dir).href+'/','').replaceAll(dir+path.sep,''),build=async args=>{const r=await run(tool,args,{timeout:60000,cwd:dir,extra});return r.code===0?null:{error:r.late?'Compiling took longer than 60 seconds.':clean(r.err||r.out).trim()||'The code did not compile.'};};
  const has=e=>files.filter(f=>f.path.endsWith(e)).map(f=>f.path),out=path.join(dir,'_driveready_main'+exe);let failed=null;
  if(runtime==='java'){failed=await build(['-encoding','UTF-8','-d',dir,...has('.java')]);if(!failed)return {clean,command:[path.isAbsolute(tool)?path.join(path.dirname(tool),'java'+exe):'java',a=>['-Xmx256m','-XX:TieredStopAtLevel=1','-Dfile.encoding=UTF-8','-cp',dir,...a]]};}
  else if(runtime==='cpp'){failed=await build(['-std=c++17','-O1','-I',dir,'-o',out,...has('.cpp')]);if(!failed)return {clean,command:[out,a=>a.slice(1)]};}
  else if(runtime==='go'){if(!files.some(f=>f.path==='go.mod'))await writeFile(path.join(dir,'go.mod'),'module playground\n\ngo 1.21\n');failed=await build(['build','-o',out,'.']);if(!failed)return {clean,command:[out,a=>a.slice(1)]};}
  else if(runtime==='sql'){await writeFile(path.join(dir,'_driveready_sql.mjs'),sqlRun);return {clean,command:[tool,a=>[...flags,'_driveready_sql.mjs',...a]]};}
  else return {clean,command:[tool,a=>runtime==='node'?[...flags,...a]:a]};
  return failed;
}
// Runs one command. args[0] is the file or class to start; the rest go to the program.
export function runLab({runtime,files,args,input=''}){
  return folderFor(files,async dir=>{
    const p=await prepare(runtime,dir,files);if(p.error)return {code:1,out:'',err:p.error,made:[]};
    const started=Date.now(),r=await run(p.command[0],p.command[1](args),{input,timeout:15000,cwd:dir,extra}),err=p.clean(r.err);
    return {code:r.code,out:r.out.slice(0,60000),err:(r.missing?'The program could not start.':r.late?err+'\nStopped: the program ran for more than 15 seconds.':r.big?err+'\nStopped: the program printed too much.':/EOFError|NoSuchElementException/.test(err)?err+'\n\nYour program asked for input. Type it in the Program input tab, then run again.':err).trim(),ms:Date.now()-started,made:await made(dir,files)};
  });
}
export const trim=s=>String(s).replaceAll('\r\n','\n').split('\n').map(l=>l.trimEnd()).join('\n').trim();
export function testLab(lab,files){
  const fresh=files.filter(f=>!internal(f.path));
  return folderFor(fresh,async dir=>{
    const every=message=>lab.checks.map(name=>({name,passed:false,message}));
    const p=await prepare(lab.runtime,dir,fresh);if(p.error)return {blocked:Object.values(missing).includes(p.error)||!enabled,results:every(p.error.slice(0,3000))};
    if(lab.cases.length){
      const results=[],entry=lab.entry.replace(/\.java$/,'');
      for(const c of lab.cases){
        const r=await run(p.command[0],p.command[1]([entry]),{input:c.repeat?c.repeat.before+c.repeat.text.repeat(c.repeat.times)+c.repeat.after:c.input,cwd:dir,extra}),got=trim(r.out),want=trim(c.expected),ok=!r.late&&!r.big&&r.code===0&&got===want;
        results.push({name:c.name,passed:ok,...(ok?{}:{message:r.late?'Your program ran for more than 5 seconds.':r.big?'Your program printed too much.':r.code!==0?p.clean(r.err).trim().slice(0,1500)||'Your program stopped with an error.':'The output was different.',...(c.repeat?{}:{input:c.input,got:got.slice(0,1000),expected:want})})});
      }
      return {results};
    }
    const python=lab.runtime.startsWith('python');let args;
    if(python){await writeFile(path.join(dir,'_driveready_tests.txt'),lab.tests);await writeFile(path.join(dir,'_driveready_check.py'),pythonChecks);args=['_driveready_check.py'];}
    else{const imports=lab.tests.match(/^import .+$/gm)||[];await writeFile(path.join(dir,'_driveready_check.mjs'),imports.join('\n')+'\n'+nodeChecks+(lab.runtime==='sql'?sqlSetup.replace(/^import.+\n/,m=>m):'')+lab.tests.replace(/^import .+$/gm,'')+nodeEnd);args=[...flags,'_driveready_check.mjs'];}
    const r=await run(python?p.command[0]:process.execPath,args,{timeout:45000,cwd:dir,extra});
    const lines=(await readFile(path.join(dir,'_driveready_results.txt'),'utf8').catch(()=>'')).split('\n').filter(Boolean).flatMap(l=>{try{return [JSON.parse(l)];}catch{return [];}});
    const setup=lines.find(l=>l.setup)?.setup,byName=new Map(lines.filter(l=>l.name).map(l=>[l.name,l])),begun=new Set(lines.filter(l=>l.start).map(l=>l.start)),err=p.clean(r.err).trim();
    if(setup&&/No module named '(pandas|numpy)'/.test(setup))return {blocked:true,results:every('This lab needs pandas and NumPy. In a terminal, run: python -m pip install pandas numpy')};
    return {output:p.clean(r.out).trim().slice(0,8000),results:lab.checks.map(name=>{const l=byName.get(name);return l?{name,passed:l.passed===true,...(l.passed?{}:{message:String(l.message||'This check failed.').slice(0,2000)})}:{name,passed:false,message:setup||(begun.has(name)?(r.late?'Stopped: this check did not finish in time.':'Your code ended the program during this check.'):!begun.size?err.slice(-1500)||'The checks could not start.':'Not run because an earlier check stopped the program.')};})};
  });
}
