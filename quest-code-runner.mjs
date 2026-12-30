// Compiles and runs practice code with the compilers installed on this computer.
// This is not a sandbox: the code has the same access as the DriveReady server. The server only
// listens on 127.0.0.1. Set QUEST_LOCAL_CODE=off to turn this feature off.
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile,readdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const win=process.platform==='win32',exe=win?'.exe':'',home=os.homedir();
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(path|pathext|systemroot|systemdrive|comspec|temp|tmp|tmpdir|home|userprofile|localappdata|appdata|programfiles.*|programdata|java_home|gopath|goroot|gocache|cargo_home|rustup_home|lang|include|lib)$/i.test(k)));
export function run(command,args,{input='',timeout=5000,cwd,extra={}}={}){
  return new Promise(resolve=>{
    let out='',err='',late=false,big=false,done=false;const child=spawn(command,args,{cwd,env:{...env,...extra},windowsHide:true,stdio:['pipe','pipe','pipe']});
    const end=r=>{if(!done){done=true;clearTimeout(timer);resolve({out,err,late,big,...r});}};
    const stop=()=>{if(win&&child.pid)spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'}).on('error',()=>{});child.kill('SIGKILL');};
    const timer=setTimeout(()=>{late=true;stop();setTimeout(()=>end({code:-1}),1000);},timeout);
    child.stdout.on('data',d=>{out+=d;if(out.length>1e6&&!big){big=true;stop();}});child.stderr.on('data',d=>{if(err.length<20000)err+=d;});
    child.on('error',e=>end({code:-1,missing:e.code==='ENOENT'}));child.on('close',code=>end({code}));
    child.stdin.on('error',()=>{});child.stdin.end(input);
  });
}
const under=async(folder,...rest)=>{try{return (await readdir(folder)).sort().reverse().map(d=>path.join(folder,d,...rest));}catch{return [];}};
async function first(candidates,args=['--version']){for(const c of candidates.filter(Boolean)){const r=await run(c,args,{timeout:15000});if(r.code===0)return c;}return null;}
const gnu=name=>[name,...(win?['C:\\msys64\\ucrt64\\bin\\','C:\\msys64\\mingw64\\bin\\','C:\\MinGW\\bin\\','C:\\mingw64\\bin\\'].map(d=>d+name+exe):[])];
const finders={
  python:()=>first(win?['python','py',path.join(home,'anaconda3','python.exe')]:['python3','python']),
  typescript:async()=>process.features.typescript||process.allowedNodeEnvironmentFlags.has('--experimental-strip-types')?process.execPath:null,
  java:async()=>first([process.env.JAVA_HOME&&path.join(process.env.JAVA_HOME,'bin','javac'+exe),'javac',...await under(path.join(home,'.jdks'),'bin','javac'+exe),...(win?await under('C:\\Program Files\\Java','bin','javac.exe'):[])],['-version']),
  cpp:()=>first([...gnu('g++'),'clang++']),c:()=>first([...gnu('gcc'),'clang']),
  go:()=>first(['go',win&&'C:\\Program Files\\Go\\bin\\go.exe'],['version']),
  rust:()=>first(['rustc',path.join(home,'.cargo','bin','rustc'+exe)])
};
let found=null;
export const enabled=process.env.QUEST_LOCAL_CODE!=='off';
export function tools(){return found??=enabled?Promise.all(Object.entries(finders).map(async([k,f])=>[k,await f()])).then(Object.fromEntries):Promise.resolve({});}
const plans={
  python:(t,d)=>({file:'main.py',run:[t,['-I',path.join(d,'main.py')]]}),
  typescript:(t,d)=>({file:'main.mts',run:[t,['--no-warnings',...(process.features.typescript?[]:['--experimental-strip-types']),path.join(d,'main.mts')]]}),
  java:(t,d)=>({file:'Main.java',compile:[t,['-encoding','UTF-8','-d',d,path.join(d,'Main.java')]],run:[path.isAbsolute(t)?path.join(path.dirname(t),'java'+exe):'java',['-Xmx256m','-XX:TieredStopAtLevel=1','-cp',d,'Main']]}),
  cpp:(t,d)=>({file:'main.cpp',compile:[t,['-std=c++17','-O1','-o',path.join(d,'main'+exe),path.join(d,'main.cpp')]],run:[path.join(d,'main'+exe),[]]}),
  c:(t,d)=>({file:'main.c',compile:[t,['-std=c11','-O1','-o',path.join(d,'main'+exe),path.join(d,'main.c'),'-lm']],run:[path.join(d,'main'+exe),[]]}),
  go:(t,d)=>({file:'main.go',compile:[t,['build','-o',path.join(d,'main'+exe),path.join(d,'main.go')]],run:[path.join(d,'main'+exe),[]]}),
  rust:(t,d)=>({file:'main.rs',compile:[t,['--edition','2021','-O','-o',path.join(d,'main'+exe),path.join(d,'main.rs')]],run:[path.join(d,'main'+exe),[]]})
};
// Returns one {output} or {error} per input.
export async function runCode(language,code,inputs){
  const tool=(await tools())[language];if(!tool)return null;
  const dir=await mkdtemp(path.join(os.tmpdir(),'driveready-'));
  try{
    const plan=plans[language](tool,dir),clean=s=>s.split('\n').filter(l=>!/^Picked up /.test(l)).join('\n').replaceAll(dir+path.sep,'').trim().slice(0,2000);
    await writeFile(path.join(dir,plan.file),code);
    if(plan.compile){const r=await run(...plan.compile,{timeout:60000,cwd:dir});if(r.code!==0)return inputs.map(()=>({error:r.late?'Compiling took too long.':clean(r.err||r.out)||'The code did not compile.'}));}
    const results=[];
    for(const input of inputs){const r=await run(...plan.run,{input,cwd:dir});results.push(r.late?{error:'Stopped: your code ran for more than 5 seconds.'}:r.big?{error:'Your code printed too much.'}:r.code!==0?{error:clean(r.err)||'Your code stopped with an error.'}:{output:r.out});if(r.late)break;}
    while(results.length<inputs.length)results.push({error:'Not run because an earlier case took too long.'});
    return results;
  }finally{await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});}
}
