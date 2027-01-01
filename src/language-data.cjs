/* Validate each English prompt against its original item. Answer keys stay in
   the course data. The two interfaces share memory, dates and attempts. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'en',name+'.tsv'),'utf8').trimEnd().split(/\r?\n/).map(l=>l.split('\t'));
module.exports=(scenes,words,books)=>{
 const course={},items={},pairs={},patterns={};
 const lines=read('scenes'),defs=read('cues'),prompts=read('patterns'),roles=read('roles');
 if([lines,defs,prompts,roles].some(x=>x.length!==scenes.length))throw Error('Scene translation count');
 for(const [i,s] of scenes.entries()){
   const [id,r1,r2,aim,question,a,b,c,why,task,focus]=lines[i];
   const [key,...meanings]=defs[i],set=words.filter(w=>w.scene===id);
   const [one,two,ask,tip]=prompts[i];
   if(s.id!==id||id!==key||lines[i].length!==11||set.length!==meanings.length||!tip||!ask.includes('{0}')||!ask.includes('{1}'))throw Error('Missing translation '+s.id);
   const [roleKey,...cues]=roles[i];if(roleKey!==s.id||cues.length!==s.dialogue.length)throw Error('Role prompt '+s.id);
   course[id]={cues,title:s.en,roles:[r1,r2],aim,question,options:[a,b,c],why,task,translation:task,focus};
   for(const [j,w] of set.entries())items[w.id]=meanings[j];
   patterns[id]={names:[one,two],ask,tip};
 }
 const check=Object.values(require('./placement').sets).flat();
 const placement=read('placement').map((row,i)=>{
   const [ask,...rest]=row,why=rest.pop();
   if(check[i]?.type==='read'?rest.length!==3:rest.length!==0)throw Error('Placement prompt '+i);
   return rest.length?{ask,options:rest,why}:{ask,why};
 });
 const sound=read('sounds');
 for(const [i,[key,a,b]] of sound.entries()){
   if(key!==books.entries[books.hearing[i][0]][0].toLowerCase()||!a||!b)throw Error('Hearing translation '+key);
   pairs[key]=[a,b];
 }
 const cues=read('listening').map(([x])=>x);
 if(placement.length!==check.length||sound.length!==books.hearing.length||cues.length!==require('./ear-data').lessons.length)throw Error('English prompt count');
 const credits=read('credits').map(([t])=>t);
 const notice=books.notice.split('\n').map(l=>/\p{Script=Han}/u.test(l)?credits.shift():l);
 if(credits.length||notice.some(l=>typeof l!=='string'||/\p{Script=Han}/u.test(l)))throw Error('Missing source note');
 return {course,patterns,items,cues,pairs,placement,notice:notice.join('\n')};
};
