/* Audio lessons have their own journal. No typed drafts or recordings go in a backup. */
(function(root){
'use strict';
const steps=[1,3,7,14,30,60],limit=240;
const blank=()=>({version:1,mode:'text',rate:1,last:'',log:{},saved:[],serial:0,places:[],chapter:null,cyclone:null,ozPractice:Array(18).fill(0)});
const base=()=>({at:0,heard:0,answers:[],first:null,round:0,finished:false});
const page=(s,story)=>s.log[story.id]||(s.log[story.id]=base());
const heard=(p,i)=>!!(p.heard&(1<<i));
const count=(p,story)=>story.lines.filter((_,i)=>p&&heard(p,i)).length;
const result=p=>p.answers.filter(x=>x===0).length;
const complete=(p,story)=>!!p&&p.first!==null&&count(p,story)===story.lines.length;
function pick(s,list){
 const ready=e=>!complete(s.log[e.id],e);
 return list.find(e=>e.id===s.last&&ready(e))||list.find(ready)||list.find(e=>e.id===s.last)||list[0];
}
const norm=v=>String(v).normalize('NFKC').toLowerCase().replace(/[’ʼ]/g,"'").replace(/[.,!?;:…“”"‘]+/g,' ').trim().replace(/\s+/g,' ');
const match=(s,v)=>!!norm(s)&&norm(s)===norm(v);
function range(text,focus,start){
 if(typeof text!=='string'||typeof focus!=='string'||!focus||!Number.isSafeInteger(start)||start<0||text.slice(start,start+focus.length)!==focus)return false;
 const word=/[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]/;
 return word.test(focus)&&!word.test(text[start-1]||'')&&!word.test(text[start+focus.length]||'');
}
function line(story,i){
 const x=story.lines[i],t=x.target[0],start=x.en.indexOf(t);
 return {sid:story.id,i,text:x.en,focus:t,start,def:x.target[2],zh:x.target[1],title:story.title};
}
function saved(s,q){
 return s.saved.find(v=>q.sid?v.sid===q.sid&&v.i===q.i:!v.sid&&v.bid===q.bid&&v.index===q.index&&v.text===q.text&&v.start===q.start&&v.focus===q.focus);
}
function put(s,q,day,miss=false){
 let v=saved(s,q);
 if(v){
   if(miss){v.box=0;v.last=day;v.due=day+1;v.missed=true}
   return v;
 }
 // Reserve space for all course material even with a full personal notebook.
 if(!q.sid&&(s.saved.filter(x=>!x.sid).length>=limit||!validPersonal(q)))return null;
 v={...q,id:++s.serial,box:0,due:day+1,last:day,missed:miss};
 s.saved.unshift(v);return v;
}
const due=(s,day)=>s.saved.filter(x=>x.due<=day).sort((a,b)=>a.due-b.due||a.id-b.id);
function grade(v,day,ok){
 if(!ok){
   v.box=0;v.last=day;v.due=day+1;v.missed=true;return true;
 }
 if(v.last>=day||v.due>day)return false;
 v.last=day;v.due=day+steps[v.box];v.box=Math.min(steps.length-1,v.box+1);v.missed=false;
 return true;
}
function respond(s,e,i,choice,day){
 const p=page(s,e);
 if(p.answers.length!==i||p.finished||!Number.isInteger(choice)||choice<0||choice>(i===e.quiz.length?1:2)||i>e.quiz.length)return false;
 p.answers.push(choice);
 if(choice!==0)put(s,line(e,i===e.quiz.length?e.gap:e.quiz[i][0]),day,true);
 if(p.answers.length===e.quiz.length+1&&p.first===null)p.first=result(p);
 return true;
}
function restart(p){
 p.round=Math.min(999999,p.round+1);p.answers=[];p.finished=false;
}
function remember(s,bid,page,i,start){
 s.places=s.places.filter(x=>x.bid!==bid);
 if(i>0)s.places.unshift({bid,page,i,start});
 s.places.length=Math.min(s.places.length,80);
}
function position(s,bid,page,rows){
 const x=s.places.find(x=>x.bid===bid&&x.page===page);
 return x&&rows[x.i]?.start===x.start?x.i:0;
}
const int=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const name=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
const str=(v,max)=>typeof v==='string'&&v.length<=max&&!v.includes('\0');
function validPersonal(q){
 return name(q.bid)&&int(q.index)&&int(q.n,100000)&&int(q.page,32000)&&str(q.title,120)&&str(q.text,480)&&str(q.focus,80)&&range(q.text,q.focus,q.start)&&str(q.zh,220)&&str(q.def,320);
}
function restore(raw,list){
 const s=blank();
 if(raw===undefined)return s;
 const fail=()=>{throw Error('Invalid listening notebook')};
 const check=v=>{if(!v)fail()};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 check(obj(raw)&&raw.version===1&&['text','both','blind'].includes(raw.mode)&&[.7,.85,1,1.15,1.3].includes(raw.rate));
 check((raw.last===''||list.some(e=>e.id===raw.last))&&int(raw.serial)&&obj(raw.log));
 s.last=raw.last;s.mode=raw.mode;s.rate=raw.rate;s.serial=raw.serial;
 for(const slot of ['chapter','cyclone'])if(raw[slot]!=null){
   const p=raw[slot],count=6;
   check(obj(p)&&int(p.at,count)&&Array.isArray(p.answers)&&p.answers.every(x=>int(x,2)));
   check(p.answers.length<=count&&p.answers.length>=p.at&&p.answers.length<=p.at+1);
   check(int(p.round,999999)&&(p.first===null||int(p.first,count)));
   check((p.answers.length<count&&!p.round)||p.first!==null);
   s[slot]={at:p.at,answers:p.answers.slice(),round:p.round,first:p.first};
 }
 if(raw.ozPractice!==undefined){
   check(Array.isArray(raw.ozPractice)&&raw.ozPractice.length===18&&raw.ozPractice.every(x=>int(x,2)));
   s.ozPractice=raw.ozPractice.slice();
 }
 for(const [id,p] of Object.entries(raw.log)){
   const e=list.find(x=>x.id===id);
   check(e&&obj(p)&&int(p.at,e.lines.length-1)&&int(p.heard,(1<<e.lines.length)-1)&&int(p.round,999999));
   const total=e.quiz.length+1;
   check((p.first===null||int(p.first,total))&&Array.isArray(p.answers)&&p.answers.length<=total&&p.answers.every((x,i)=>int(x,i===total-1?1:2)));
   check(typeof p.finished==='boolean'&&(!p.finished||p.answers.length===total)&&(p.answers.length<total||p.first!==null));
   s.log[id]={at:p.at,heard:p.heard,round:p.round,finished:p.finished,first:p.first,answers:p.answers.slice()};
 }
 check(Array.isArray(raw.places)&&raw.places.length<=80);
 for(const x of raw.places){
   check(obj(x)&&name(x.bid)&&int(x.page,32000)&&int(x.i,100000)&&int(x.start,1e7));
   s.places.push({bid:x.bid,page:x.page,i:x.i,start:x.start});
 }
 check(Array.isArray(raw.saved)&&raw.saved.length<=limit+list.reduce((n,x)=>n+x.lines.length,0));
 const ids=new Set();let personal=0;
 for(const x of raw.saved){
   check(obj(x)&&int(x.id,s.serial)&&x.id>0&&!ids.has(x.id)&&int(x.box,steps.length-1)&&int(x.due)&&int(x.last)&&typeof x.missed==='boolean');
   let item;
   if(x.sid){
     const e=list.find(y=>y.id===x.sid);check(e&&int(x.i,e.lines.length-1));item=line(e,x.i);
   }else{
     check(++personal<=limit&&validPersonal(x));
     const {bid,index,page,n,title,text,focus,start,def,zh}=x;
     item={bid,index,page,n,title,text,focus,start,def,zh};
   }
   check(!saved(s,item));ids.add(x.id);
   s.saved.push({...item,id:x.id,box:x.box,due:x.due,last:x.last,missed:x.missed});
 }
 return s;
}
const api={blank,page,base,heard,count,complete,pick,result,match,range,line,saved,put,grade,due,respond,restart,remember,position,restore};
root.WordbayStories=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
