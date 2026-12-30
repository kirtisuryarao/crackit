// Starter code for machine coding problems: a class with one method per command, and the lines that call it.
import {starters} from './quest-languages.mjs';
const parse=a=>{const [name,type='str']=a.split(':');return {name,type};};
const low=s=>s[0].toLowerCase()+s.slice(1);
// spec: {cls, about, setup:['width:int'], methods:[['POINT','point',['side']]]}
export function read(spec){const s=typeof spec==='string'?JSON.parse(spec):spec;return {cls:s.cls,about:s.about,jsOnly:s.jsOnly,it:low(s.cls),setup:s.setup.map(parse),methods:s.methods.map(([word,name,args])=>({word,name,args:args.map(parse)}))};}
const indent=(s,by)=>s.split('\n').map(l=>l?by+l:l).join('\n');
export function jsSolve(spec){
  const {cls,it,setup,methods}=read(spec),num=(a,from)=>a.type==='int'?`Number(${from})`:from;
  return `function solve(commands) {\n${setup.length?`  const [${setup.map(a=>a.name).join(', ')}] = commands[0].split(' ').map(Number);\n`:''}  const ${it} = new ${cls}(${setup.map(a=>a.name).join(', ')});\n  return commands${setup.length?'.slice(1)':''}.map(command => {\n    const [name, ...args] = command.split(' ');\n${methods.map(m=>`    if (name === '${m.word}') return String(${it}.${m.name}(${m.args.map((a,i)=>num(a,`args[${i}]`)).join(', ')}));\n`).join('')}    return 'UNKNOWN COMMAND';\n  });\n}\n`;
}
const jsClass=(spec,ts)=>{const {cls,about,setup,methods}=read(spec),t=a=>ts?`${a.name}: ${a.type==='int'?'number':'string'}`:a.name;
  return `// ${about}\nclass ${cls} {\n  constructor(${setup.map(t).join(', ')}) {\n    // Keep what you need here.\n  }\n${methods.map(m=>`\n  ${m.name}(${m.args.map(t).join(', ')})${ts?': string':''} {\n    return '';\n  }\n`).join('')}}\n`;};
export const jsStarter=spec=>jsSolve(spec)+'\n'+jsClass(spec,false);
function python(spec,base){
  const {cls,about,it,setup,methods}=read(spec),num=(a,from)=>a.type==='int'?`int(${from})`:from;
  const code=`class ${cls}:\n    """${about}"""\n\n    def __init__(${['self',...setup.map(a=>a.name)].join(', ')}):\n        pass  # Keep what you need here.\n${methods.map(m=>`\n    def ${m.name}(${['self',...m.args.map(a=>a.name)].join(', ')}):\n        return ""\n`).join('')}\n\ndef solve(commands):\n${setup.length?`    ${it} = ${cls}(*map(int, commands[0].split()))\n`:`    ${it} = ${cls}()\n`}    answers = []\n    for command in commands${setup.length?'[1:]':''}:\n        name, *args = command.split()\n${methods.map((m,i)=>`        ${i?'elif':'if'} name == "${m.word}":\n            answers.append(str(${it}.${m.name}(${m.args.map((a,j)=>num(a,`args[${j}]`)).join(', ')})))\n`).join('')}    return answers\n`;
  return base.replace(/def solve[\s\S]*?return \[\]\n/,()=>code);
}
function typescript(spec,base){
  const code=jsClass(spec,true)+'\n'+jsSolve(spec).replace('solve(commands)','solve(commands: string[]): string[]');
  return base.replace(/function solve[\s\S]*?\n}\n/,()=>code);
}
function java(spec,base){
  const {cls,about,it,setup,methods}=read(spec),type=a=>`${a.type==='int'?'int':'String'} ${a.name}`,num=(a,from)=>a.type==='int'?`Integer.parseInt(${from})`:from;
  const code=`// ${about}\nstatic class ${cls} {\n    ${cls}(${setup.map(type).join(', ')}) {\n        // Keep what you need here.\n    }\n${methods.map(m=>`\n    String ${m.name}(${m.args.map(type).join(', ')}) {\n        return "";\n    }\n`).join('')}}\n\nstatic String[] solve(String[] commands) {\n${setup.length?'    String[] first = commands[0].split(" ");\n':''}    ${cls} ${it} = new ${cls}(${setup.map((a,i)=>num(a,`first[${i}]`)).join(', ')});\n    List<String> answers = new ArrayList<>();\n    for (int i = ${setup.length?1:0}; i < commands.length; i++) {\n        String[] part = commands[i].split(" ");\n        switch (part[0]) {\n${methods.map(m=>`            case "${m.word}": answers.add(${it}.${m.name}(${m.args.map((a,i)=>num(a,`part[${i+1}]`)).join(', ')})); break;\n`).join('')}        }\n    }\n    return answers.toArray(new String[0]);\n}\n`;
  return base.replace(/    static String\[\] solve[\s\S]*?\n    }\n/,()=>indent(code,'    '));
}
function cpp(spec,base){
  const {cls,about,it,setup,methods}=read(spec),type=a=>a.type==='int'?`int ${a.name}`:`const string& ${a.name}`,num=(a,from)=>a.type==='int'?`stoi(${from})`:from;
  const code=`// ${about}\nclass ${cls} {\npublic:\n    ${cls}(${setup.map(type).join(', ')}) {\n        // Keep what you need in private members.\n    }\n${methods.map(m=>`\n    string ${m.name}(${m.args.map(type).join(', ')}) {\n        return "";\n    }\n`).join('')}};\n\nvector<string> words(const string& text) {\n    istringstream in(text);\n    vector<string> list;\n    string word;\n    while (in >> word) list.push_back(word);\n    return list;\n}\n\nvector<string> solve(vector<string>& commands) {\n${setup.length?'    vector<string> first = words(commands[0]);\n':''}    ${cls} ${it}${setup.length?`(${setup.map((a,i)=>num(a,`first[${i}]`)).join(', ')})`:''};\n    vector<string> answers;\n    for (size_t i = ${setup.length?1:0}; i < commands.size(); i++) {\n        vector<string> part = words(commands[i]);\n${methods.map((m,i)=>`        ${i?'else ':''}if (part[0] == "${m.word}") answers.push_back(${it}.${m.name}(${m.args.map((a,j)=>num(a,`part[${j+1}]`)).join(', ')}));\n`).join('')}    }\n    return answers;\n}\n`;
  return base.replace(/vector<string> solve[\s\S]*?\n}\n/,()=>code);
}
function go(spec,base){
  const {cls,about,it,setup,methods}=read(spec),type=a=>`${a.name} ${a.type==='int'?'int':'string'}`,num=(a,from)=>a.type==='int'?`number(${from})`:from,up=s=>s[0].toUpperCase()+s.slice(1);
  const code=`// ${cls}: ${about}\ntype ${cls} struct {\n\t// Keep what you need here.\n}\n\nfunc New${cls}(${setup.map(type).join(', ')}) *${cls} {\n\treturn &${cls}{}\n}\n${methods.map(m=>`\nfunc (${it} *${cls}) ${up(m.name)}(${m.args.map(type).join(', ')}) string {\n\treturn ""\n}\n`).join('')}\nfunc solve(commands []string) []string {\n${setup.length?'\tfirst := strings.Fields(commands[0])\n\tcommands = commands[1:]\n':''}\t${it} := New${cls}(${setup.map((a,i)=>num(a,`first[${i}]`)).join(', ')})\n\tanswers := []string{}\n\tfor _, command := range commands {\n\t\tpart := strings.Fields(command)\n\t\tswitch part[0] {\n${methods.map(m=>`\t\tcase "${m.word}":\n\t\t\tanswers = append(answers, ${it}.${up(m.name)}(${m.args.map((a,i)=>num(a,`part[${i+1}]`)).join(', ')}))\n`).join('')}\t\t}\n\t}\n\treturn answers\n}\n`;
  return base.replace(/func solve[\s\S]*?\n}\n/,()=>code);
}
export const designShape={params:[{name:'commands',type:'str[]'}],returns:'str[]'};
export function designStarters(spec){if(read(spec).jsOnly)return {};const base=starters(designShape);return {...base,python:python(spec,base.python),typescript:typescript(spec,base.typescript),java:java(spec,base.java),cpp:cpp(spec,base.cpp),go:go(spec,base.go)};}
