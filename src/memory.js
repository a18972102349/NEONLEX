/* Wordbay | Pure, deterministic study logic. Dates are local calendar days.
   Only an eligible cloze task can advance the daily schedule. */
(function (root) {
'use strict';
const SCHEMA=2, planIntervals=[1,3,7,14,30,60];
const day=(dt=new Date())=>Math.floor(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate())/86400000);
const fromDay=n=>new Date(n*86400000);
const pretty=(n,t=day())=> n<t?'已到期':n===t?'今天':n===t+1?'明天':(fromDay(n).getUTCMonth()+1)+' 月 '+fromDay(n).getUTCDate()+' 日';
function normal(s) {
 return String(s||'').normalize('NFKC').toLowerCase().trim().replace(/[‘’´]/g,"'").replace(/[‐‑‒–—−]/g,'-').replace(/^[“"‘]+|[.?!,。！？，"”]+$/g,'').replace(/[-\s]+/g,' ').trim();
}
// A matching word form satisfies production. A different expression can be
// acknowledged without treating it as recall of this particular word.
const spellings={neighborhood:'neighbourhood',neighbor:'neighbour',practice:'practise',racket:'racquet',homemade:'home-made'};
function matchWord(w,answer,dictation=false){
 const a=normal(answer);
 if(a===normal(w.en))return 'target';
 if(w.scene==='mine'||!a)return '';
 if(spellings[w.en]&&a===normal(spellings[w.en]))return 'target';
 if(dictation)return '';
 if(w.en==='afterward'&&a==='afterwards')return 'target';
 if(w.en==='bunch'&&a==='bouquet'&&!/keys/i.test(w.gap))return 'other';
 if(w.en==='leave out'&&a==='omit'&&!/_ of the recipe/.test(w.gap))return 'other';
 if(w.en==='recommend'&&a==='suggest'&&!/to a beginner/.test(w.gap))return 'other';
 if(w.en==='share'&&a==='split'&&!/taxi/.test(w.gap))return 'other';
 if(w.en==='direct'&&['nonstop','non stop'].includes(a))return 'near';
 return (w.alts||[]).some(v=>normal(v)===a)?'other':'';
}
const accepts=(w,answer,exact=false)=>['target','other'].includes(matchWord(w,answer,exact));
function spellDiff(w,answer){
 const t=Array.from(normal(w.en)),a=Array.from(normal(answer));
 const n=t.length,m=a.length,d=Array.from({length:n+1},()=>Array(m+1).fill(0));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)
   d[i][j]=t[i]===a[j]?d[i+1][j+1]+1:Math.max(d[i+1][j],d[i][j+1]);
 const old=[],target=[];let i=0,j=0;
 while(i<n||j<m){
   if(i<n&&j<m&&t[i]===a[j]){
     target.push([t[i++],true]);old.push([a[j++],true]);
   }else if(i<n&&(j===m||d[i+1][j]>=d[i][j+1]))target.push([t[i++],false]);
   else old.push([a[j++],false]);
 }
 return {old,target};
}
function locate(line,word) {
 const tolerant=t=>t.toLowerCase().replace(/[‘’´]/g,"'").replace(/[‐‑‒–—−]/g,'-');
 const x=tolerant(line), y=tolerant(word),res=[];
 if(!y)return res;
 for(let i=0;(i=x.indexOf(y,i))>=0;i+=y.length)
   if(!/[a-z]/i.test(x[i-1]||'')&&!/[a-z]/i.test(x[i+y.length]||''))res.push(i);
 return res;
}
function tilesFor(w,seed){
 const letters=Array.from(w.en.toLowerCase()).filter(c=>/[a-z]/.test(c));
 if(!letters.length||letters.length>20||w.en.length>25)return null;
 const used=new Set(letters);
 const extra=shuffled(Array.from('eaoiuntshrldcmwfypvbgkjqxz').filter(c=>!used.has(c)),seed+19).slice(0,2);
 const tiles=shuffled(letters.concat(extra),seed+103);
 if(tiles.slice(0,letters.length).join('')===letters.join(''))tiles.unshift(tiles.pop());
 return {pattern:w.en.toLowerCase(),length:letters.length,tiles};
}
function tileAnswer(tray,order){
 if(!tray||order.length!==tray.length||new Set(order).size!==order.length||order.some(n=>!Number.isInteger(n)||!tray.tiles[n]))return '';
 let i=0;return tray.pattern.replace(/[a-z]/g,()=>tray.tiles[order[i++]]);
}
function makeBatch(raw,words,room){
 const items=[],alerts=[],seen=new Set(words.map(w=>normal(w.en)+'\n'+w.zh));
 if(raw.length>100000)throw Error('一次最多粘贴 10 万个字符，请分批添加。');
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.filter(x=>x.trim()).length>200)throw Error('每次最多导入 200 行，请分批添加。');
 let repeat=0;
 lines.forEach((line,i)=>{
   if(!line.trim())return;
   const cols=(line.includes('\t')?line.split('\t'):line.includes('|')?line.split('|'):line.replace(/[,，]/,'|').split('|')).map(x=>x.trim());
   try{
     if(cols.length<2||cols.length>4)throw Error('请分别填写英文、中文。例句与译文选填。');
     const word=makeCustom('mine_batch'+i,...cols),k=normal(word.en)+'\n'+word.zh;
     if(seen.has(k)){repeat++;return}
     if(items.length>=room)throw Error('已达到自建词条容量');
     seen.add(k);items.push(word);
   }catch(e){alerts.push({row:i+1,message:e.message})}
 });
 return {items,alerts,repeat};
}
function parsePatterns(raw,scenes) {
 const list=Object.create(null),ids=new Set(scenes.map(s=>s.id));
 const column=(title,pairs)=>{
   const options=pairs.map(x=>x?.split('='));
   if(!title||options.length!==3||options.some(x=>!x||x.length!==2||!x.every(v=>v.trim())))throw Error('Invalid pattern: '+title);
   return {title,options};
 };
 for(const row of raw.trim().split(/\r?\n/)){
   const f=row.split('|'),[id,zh,en,note]=f,tr=f[12];
   if(f.length!==13||!note||!ids.has(id)||list[id]||[zh,en,tr].some(x=>!x.includes('{0}')||!x.includes('{1}')))throw Error('Invalid scene pattern: '+id);
   list[id]={zh,en,tr,note,columns:[column(f[4],f.slice(5,8)),column(f[8],f.slice(9,12))]};
 }
 if(Object.keys(list).length!==ids.size)throw Error('A scene pattern is missing');
 return list;
}
function phrase(scene,patterns,n) {
 if(!Number.isInteger(n)||n<0||n>8)return {zh:scene.task,tr:scene.translation,en:scene.model,note:scene.focus,key:scene.id+'|base'};
 const p=patterns[scene.id];
 const slot=[Math.floor(n/3),n%3];
 const text=(line,lang)=>line.replace(/\{([01])\}/g,(_,i)=>p.columns[i].options[slot[i]][lang]);
 return {zh:text(p.zh,0),tr:text(p.tr,0),en:text(p.en,1),note:p.note,key:scene.id+'|'+n};
}
function parseWords(raw,transfer='') {
 let sc='', out=[];
 for (const row of raw.trim().split(/\r?\n/)) {
   if(!row.trim()) continue;
   if(row.startsWith('@')) {sc=row.slice(1).trim(); continue;}
   const [en,ipa,pos,zh,note,ex,tr,gap,gtr,...alts]=row.split('|');
   out.push({id:sc+'_'+normal(en).replaceAll(' ','-').replaceAll("'",""),scene:sc,en,ipa,pos,zh,note,ex,tr,gap,gtr,alts});
 }
 if(transfer) {
   const items=transfer.trim().split(/\r?\n/);
   if(items.length!==out.length)throw Error('Missing transfer items');
   out.forEach((w,i)=>{
    const [word,gap,gtr,probe,ptr]=items[i].split('|');
    if(word!==w.en||!gtr||gap.split('_').length!==2)throw Error('Transfer misaligned at '+i);
    w.transfer={gap,gtr};
    if(probe||ptr){
     if(!ptr||probe?.split('_').length!==2)throw Error('Checkpoint misaligned at '+i);
     w.checkpoint={gap:probe,gtr:ptr};
    }
   });
 }
 return out;
}
function blank(){
 return {v:SCHEMA,rev:0,prefs:{minutes:10,group:'全部',priority:'',rate:1,auto:false,voice:'',theme:'system',visual:'harbor',still:false,strategy:'guided',englishOnly:false},roles:[],phrases:[],faults:{},memo:{},days:{},stars:[],custom:[],session:null,bookmarks:[],doneScenes:[],lastScene:'',rounds:0};
}
function dayStats(s,d) {
 return s.days[d]||(s.days[d]={fresh:[],review:[],recognize:0,recognized:0,produce:0,produced:0,delay:0,delayed:0,extra:0,speech:0,turns:0,spoken:0,probe:0,probed:0,read:[],tested:[]});
}
function stats(s,d){return s.days[d]||dayStats({days:{}},d)}
const count=(st)=>st.review.length+st.fresh.length;
const isActive=st=>count(st)+st.recognize+st.produce+st.extra+st.speech+st.turns+st.read.length>0;
const budget=s=>Math.round(s.prefs.minutes*0.8);
function shuffled(list,seed=11){
 const arr=[...list];
 let x=(seed|0)||1;
 for(let i=arr.length-1;i>0;i--){
   x=(Math.imul(x,1664525)+1013904223)>>>0;
   const k=x%(i+1);[arr[i],arr[k]]=[arr[k],arr[i]];
 }
 return arr;
}
const cardKey=(id)=>[...id].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,17);
function catalog(s,scenes,words){
 const group=s.prefs.group, pref=s.prefs.priority;
 const order=[...scenes.map(x=>x.id),'mine'];
 if(group!=='全部'){
   const ids=scenes.filter(c=>c.group===group).map(c=>c.id);
   order.sort((a,b)=>Number(ids.includes(b))-Number(ids.includes(a)));
 }
 if(pref&&order.includes(pref)){order.splice(order.indexOf(pref),1);order.unshift(pref)}
 return words.slice().sort((a,b)=>order.indexOf(a.scene)-order.indexOf(b.scene));
}
function plan(s,d,scenes,words,extra=false) {
 const all=catalog(s,scenes,words), done=count(stats(s,d)), target=budget(s);
 const due=all.filter(w=>s.memo[w.id]?.due<=d&&s.memo[w.id].last<d)
   .sort((a,b)=>s.memo[a.id].due-s.memo[b.id].due||s.memo[a.id].stage-s.memo[b.id].stage);
 const unseen=all.filter(w=>!s.memo[w.id]);
 const cap=extra?4:Math.max(0,target-done);
 const review=due.slice(0,cap),fresh=unseen.slice(0,cap-review.length);
 return {done,target,due,unseen,review,fresh,picks:review.concat(fresh),total:due.length+unseen.length,all};
}
function priorityScene(s,scenes,p) {
 const id=s.prefs.priority||p.fresh[0]?.scene||p.review[0]?.scene||s.lastScene||p.unseen[0]?.scene;
 return scenes.find(x=>x.id===id)||scenes.find(x=>x.group===s.prefs.group)||scenes[0];
}
function options(word,words,seed) {
 const others=words.filter(x=>x.id!==word.id&&normal(x.en)!==normal(word.en)&&x.zh!==word.zh);
 const pool=shuffled(others,seed).sort((a,b)=>Number(a.pos!==word.pos)-Number(b.pos!==word.pos));
 const chosen=[word];
 for(const item of pool){
  if(chosen.length>=4)break;
  if(!chosen.some(w=>w.zh===item.zh||w.en===item.en))chosen.push(item)
 }
 return shuffled(chosen,seed+31).map(x=>x.id);
}
function task(id,type,scored=false,review=false){return {id,type,scored,review}}
function begin(s,d,selection,words,meta={}) {
 const picked=[...new Set(selection.map(w=>w.id))];
 const queue=[];
 const eligible=id=>!s.memo[id]||(s.memo[id].due<=d&&s.memo[id].last<d);
 const repeat=picked.filter(id=>s.memo[id]&&eligible(id));
 const rest=picked.filter(id=>!repeat.includes(id));
 for(const id of repeat){
   const m=s.memo[id],w=words.find(w=>w.id===id);
   // Reserve the fourth prompt for the first scheduled retrieval at least a week after acquisition.
   const checkpoint=!!w?.checkpoint&&!m.probe&&d-m.first>=7;
   queue.push({...task(id,'gap',true,true),variant:checkpoint?2:m.attempts%2});
 }
 const seed=d+s.rounds*277;
 for(let i=0;i<rest.length;i+=4) {
   const group=rest.slice(i,i+4);
   if(s.prefs.strategy==='test'){
     for(const id of group)queue.push(task(id,'gap',eligible(id),false));
     continue;
   }
   for(const id of group) queue.push(task(id,'learn'));
   for(const id of group) queue.push({...task(id,'choose'),choices:options(words.find(w=>w.id===id),words,cardKey(id)+seed)});
   for(const id of group) queue.push(task(id,'gap',eligible(id),false));
 }
 return {day:d,kind:'plan',title:meta.title||'今日学习',scene:meta.scene||'',picked,queue,idx:0,feedback:null,hinted:false,results:[],seed};
}
function drill(s,d,list,type,title,source='current',bank=list){
 return {day:d,kind:'free',title,scene:'',picked:list.map(w=>w.id),queue:list.map(w=>type==='choose'?{...task(w.id,type),choices:options(w,bank,cardKey(w.id)+d+s.rounds*277)}:task(w.id,type)),idx:0,feedback:null,hinted:false,results:[],seed:d+s.rounds*277+33,source,mode:type};
}
const faultTypes=['gap','listen','build','choose','speak'];
function faultList(s,words,k=''){
 return words.filter(w=>k?s.faults[w.id]?.[k]!=null:!!s.faults[w.id])
   .sort((a,b)=>Math.max(...Object.values(s.faults[b.id]))-Math.max(...Object.values(s.faults[a.id])));
}
function rememberFault(s,id,mode,d,success){
 if(!faultTypes.includes(mode))return;
 if(!success){(s.faults[id]||(s.faults[id]={}))[mode]=d;return}
 if(s.faults[id]){
   delete s.faults[id][mode];
   if(!Object.keys(s.faults[id]).length)delete s.faults[id];
 }
}
function roleResult(s,scene,role,success,d,count=3){
 if(![0,1].includes(role)||![1,2,3].includes(count)||!Number.isInteger(success)||success<0||success>count)return false;
 const k=scene+'|'+role,st=dayStats(s,d);
 st.turns+=count;st.spoken+=success;
 if(count===3&&!s.roles.includes(k))s.roles.push(k);
 return true;
}
function applySchedule(s,id,d,pass,probe=false) {
 const old=s.memo[id];
 if(old&&(old.last>=d||old.due>d))return null;
 const st=dayStats(s,d);
 const stage=pass?Math.min((old?.stage||0)+1,planIntervals.length):0;
 const due=d+planIntervals[Math.max(0,stage-1)];
 s.memo[id]={first:old?.first??d,last:d,stage,due,attempts:(old?.attempts||0)+1,misses:(old?.misses||0)+Number(!pass)};
 if(old?.probe)s.memo[id].probe={...old.probe};
 else if(probe&&old&&d-old.first>=7){
   s.memo[id].probe={day:d,success:!!pass};
   st.probe++;if(pass)st.probed++;
 }
 st[old?'review':'fresh'].push(id);
 if(old){st.delay++;if(pass)st.delayed++;}
 return due;
}
// A first result survives the interleaved second attempt and rapid double taps.
function answer(s,run,d,correct,choice='',reveal=false) {
 const a=run.queue[run.idx];
 if(!a||a.type==='learn'||run.feedback||run.day!==d)return null;
 const success=correct&&!run.hinted&&!reveal;
 const st=dayStats(s,d);
 let due=null;
 if(run.kind==='plan'){
   if(a.type==='choose'){
     if(!s.memo[a.id]&&!st.tested.includes(a.id)){
       st.tested.push(a.id);st.recognize++;if(success)st.recognized++;
     }else st.extra++;
   }
   if(a.type==='gap'&&a.scored){
     due=applySchedule(s,a.id,d,success,a.review&&a.variant===2);
     if(due!==null){st.produce++;if(success)st.produced++;}
   }
   if(a.type==='gap'&&!success)run.queue.splice(Math.min(run.idx+3,run.queue.length),0,task(a.id,'retry'));
   if(a.type==='retry'||(a.type==='gap'&&!a.scored))st.extra++;
 } else if(a.type==='speak')st.speech++;
 else st.extra++;
 if(a.type!=='retry')rememberFault(s,a.id,a.type,d,success);
 const out={id:a.id,type:a.type,correct:!!correct,success:!!success,hinted:!!run.hinted,revealed:!!reveal,due,choice};
 run.results.push(out);
 run.feedback=out;
 return out;
}
function advance(run) {
 if(!run.queue[run.idx]||(run.queue[run.idx].type!=='learn'&&!run.feedback))return false;
 run.idx++;run.feedback=null;run.hinted=false;
 return run.idx>=run.queue.length;
}
function reviewSet(s,words) {return words.filter(w=>s.memo[w.id]?.stage===0)}
function progress(s,t,span=30){
 const recent=Object.keys(s.days).map(Number).filter(d=>d<=t&&d>t-span);
 const data=recent.map(d=>s.days[d]);
 const sums={};
 for (const key of ['recognize','recognized','produce','produced','delay','delayed','extra','speech','turns','spoken','probe','probed']) sums[key]=data.reduce((n,v)=>n+v[key],0);
 const all=Object.values(s.memo);
 return {...sums,total:all.length,days:Object.values(s.days).filter(isActive).length,
   due:all.filter(w=>w.due<=t).length,weak:all.filter(w=>!w.stage).length,
   stable:all.filter(w=>w.stage>=3).length};
}
function summary(run){
 const graded=run.kind==='free'?run.results:run.results.filter(r=>!['retry','choose'].includes(r.type));
 const success=graded.filter(r=>r.success).length;
 return {graded,success,missed:graded.filter(r=>!r.success).map(r=>r.id),
    scheduled:graded.filter(r=>r.due!=null).length};
}
function promptFor(w,item){
 if(item.type==='gap'&&item.review&&item.variant===2&&w.checkpoint)return {...w,...w.checkpoint};
 if(item.type==='gap'&&item.review&&item.variant===1&&w.transfer)return {...w,...w.transfer};
 if(item.type==='retry'&&w.ex&&w.scene!=='mine'){
   const loc=locate(w.ex,w.en)[0]??-1;
   if(loc!==-1)return {...w,gap:w.ex.slice(0,loc)+'_'+w.ex.slice(loc+w.en.length),gtr:w.tr};
 }
 return w;
}
function hint(w){return w.en.split(' ').map(p=>p[0]+'·'.repeat(Math.max(0,p.length-1))).join(' ')}
function makeCustom(id,en,zh,ex='',tr=''){
 const word=en.trim(), e=ex.trim(), z=zh.trim();
 if(!/^[a-zA-Z][a-zA-Z'’ -]{0,53}$/.test(word)||!z||z.length>60||e.length>190||tr.length>190)throw Error('请填写英文单词或短语和简短释义');
 if(!/[a-z]/i.test(word)||word.includes('  '))throw Error('英文中请使用单个空格');
 const hits=locate(e,word),pos=hits[0]??-1;
 if(e&&(e.includes('_')||hits.length>1))throw Error('请让目标词在例句中独立出现一次，去掉下划线');
 if(e&&pos<0)throw Error('例句中要包含完整的目标词，或留空');
 return {id,scene:'mine',en:word,zh:z,ipa:'',pos:'自建',note:'',ex:e,tr:tr.trim(),gap:e?e.slice(0,pos)+'_'+e.slice(pos+word.length):'_',gtr:tr.trim()||z,alts:[]};
}
function detachCustom(s,id){
 if(!s.custom.some(w=>w.id===id))throw Error('只能移除自建词条');
 const affected=!!s.session?.queue.some(t=>t.id===id||t.choices?.includes(id));
 if(affected)s.session=null;
 s.custom=s.custom.filter(w=>w.id!==id);
 s.stars=s.stars.filter(k=>k!==id);delete s.memo[id];delete s.faults[id];
 if(!s.custom.length&&s.prefs.priority==='mine')s.prefs.priority='';
 // Preserve historical totals without retaining any word, translations or examples.
 return affected;
}
// Import only whitelisted fields. Do not merge arbitrary attributes into a live state.
function restore(data,core,scenes) {
 const bad=()=>{throw Error('备份内容不完整或版本不兼容')};
 const num=(n,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max?n:bad();
 const str=(v,n=120)=>typeof v==='string'&&v.length<=n?v:bad();
 const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
 if(!record(data)||![1,SCHEMA].includes(data.v)||!record(data.prefs)||!record(data.memo)||!record(data.days)||!Array.isArray(data.custom)||data.custom.length>1000)bad();
 const s=blank(),p=data.prefs,scids=scenes.map(x=>x.id);
 s.rev=num(data.rev);s.rounds=num(data.rounds);
 if(![5,10,15].includes(p.minutes)||![0.8,1,1.15].includes(p.rate)||!['全部','日常','旅行','职场','社交'].includes(p.group)||!['','mine',...scids].includes(p.priority))bad();
 if(data.v>=2&&(!['system','light','dark'].includes(p.theme)||!['guided','test'].includes(p.strategy)))bad();
 s.prefs={...s.prefs,minutes:p.minutes,group:p.group,priority:p.priority,rate:p.rate,auto:p.auto===true,englishOnly:p.englishOnly===true,
   theme:p.theme&&data.v>=2?p.theme:'system',
   visual:(['harbor','dawn','orbit','auto','plain'].includes(p.visual)||scids.some(id=>p.visual==='city-'+id))?p.visual:'harbor',still:p.still===true,
   strategy:data.v>=2?p.strategy:'guided',voice:data.v>=2?str(p.voice,300):''};
 s.custom=data.custom.map(w=>{
   if(!/^mine_[a-z0-9]{2,26}$/.test(w.id))bad();
   return makeCustom(w.id,str(w.en),str(w.zh),str(w.ex,190),str(w.tr,190));
 });
 const ids=core.concat(s.custom).map(w=>w.id);
 if(new Set(ids).size!==ids.length)bad();
 const pick=(a,set)=>Array.isArray(a)&&a.length<=set.length&&a.every(v=>set.includes(v))&&new Set(a).size===a.length?[...a]:bad();
 s.stars=pick(data.stars,ids);s.bookmarks=pick(data.bookmarks,scids);s.doneScenes=pick(data.doneScenes,scids);
 s.lastScene=scids.includes(data.lastScene)?data.lastScene:'';
 if(data.v>=2){
   s.phrases=pick(data.phrases||[],scids.flatMap(id=>['base',0,1,2,3,4,5,6,7,8].map(k=>id+'|'+k)));
   s.roles=pick(data.roles,scids.flatMap(id=>[id+'|0',id+'|1']));
   if(!data.faults||typeof data.faults!=='object'||Array.isArray(data.faults))bad();
   for(const [id,entry]of Object.entries(data.faults)){
     if(!ids.includes(id)||!entry||!Object.keys(entry).length)bad();
     s.faults[id]={};
     for(const [k,v]of Object.entries(entry)){if(!faultTypes.includes(k))bad();s.faults[id][k]=num(v,100000)}
   }
 }
 for(const [id,v] of Object.entries(data.memo)){
   if(!ids.includes(id))bad();
   const m={first:num(v.first,100000),last:num(v.last,100000),due:num(v.due,100000),stage:num(v.stage,6),attempts:num(v.attempts),misses:num(v.misses)};
   if(!m.attempts||m.attempts<m.stage||m.first>m.last||m.last>=m.due||m.attempts<m.misses||m.due-m.last!==planIntervals[Math.max(0,m.stage-1)])bad();
   if(v.probe&&data.v>=2){
      if(!core.some(w=>w.id===id&&w.checkpoint)||typeof v.probe.success!=='boolean')bad();
      m.probe={day:num(v.probe.day,100000),success:v.probe.success};
      if(m.probe.day<m.first+7||m.probe.day>m.last)bad();
   }
   if(data.v===1&&m.stage===0)rememberFault(s,id,'gap',m.last,false);
   s.memo[id]=m;
 }
 if(Object.keys(data.days).length>20000)bad();
 for(const [date,d] of Object.entries(data.days)){
   if(!/^\d{1,5}$/.test(date))bad();
   const st=dayStats(s,date);
   const historyIds=arr=>{
    if(!Array.isArray(arr)||arr.length>10000||new Set(arr).size!==arr.length||arr.some(x=>typeof x!=='string'||(!ids.includes(x)&&!/^mine_[a-z0-9]{2,26}$/.test(x))))bad();
    return [...arr];
   };
   st.fresh=historyIds(d.fresh);st.review=historyIds(d.review);st.tested=historyIds(d.tested||[]);st.read=pick(d.read,scids);
   for(const key of ['recognize','recognized','produce','produced','delay','delayed','extra','speech'])st[key]=num(d[key]);
   if(data.v>=2)for(const key of ['turns','spoken','probe','probed'])st[key]=num(d[key]);
   if(st.turns<st.spoken||st.probe<st.probed||st.probe>st.delay)bad();
   if(st.recognize<st.recognized||st.produce<st.produced||st.delay<st.delayed||st.delay!==st.review.length||st.produce!==count(st))bad();
 }
 const r=data.session;
 if(r){
   if(r.kind!=='plan'||!Array.isArray(r.queue)||!r.queue.length||r.queue.length>80||!Array.isArray(r.results)||r.results.length>80)bad();
   const picked=pick(r.picked,ids);
   const queue=r.queue.map(x=>{
     if(!picked.includes(x.id)||!['learn','choose','gap','retry'].includes(x.type))bad();
     const a=task(x.id,x.type,!!x.scored,!!x.review);
     if(a.review)a.variant=x.variant===2&&data.v>=2?2:x.variant===1?1:0;
     if(x.type==='choose'){a.choices=pick(x.choices,ids); if(!a.choices.includes(x.id)||a.choices.length!==4)bad();}
     return a;
   });
   const results=r.results.map(x=>{
    if(!picked.includes(x.id)||!['choose','gap','retry'].includes(x.type)||!['',...ids].includes(x.choice))bad();
    return {id:x.id,type:x.type,correct:!!x.correct,success:!!x.success,hinted:!!x.hinted,revealed:!!x.revealed,due:x.due===null?null:num(x.due,100000),choice:x.choice};
   });
   const idx=num(r.idx,queue.length-1);
   const feedback=r.feedback?results.at(-1):null;
   const submitted=queue.slice(0,idx+(r.feedback?1:0)).filter(a=>a.type!=='learn');
   const planned=queue.filter(a=>a.type==='gap').map(a=>a.id);
   if(planned.length!==picked.length||new Set(planned).size!==picked.length||
      submitted.length!==results.length||submitted.some((a,j)=>a.id!==results[j].id||a.type!==results[j].type))bad();
   if(r.feedback&&(!feedback||feedback.id!==queue[idx].id||feedback.type!==queue[idx].type||
      r.feedback.id!==feedback.id||r.feedback.type!==feedback.type))bad();
   s.session={kind:'plan',day:num(r.day,100000),title:str(r.title,60),scene:scids.includes(r.scene)?r.scene:'',seed:num(r.seed,1e12),picked,queue,idx,results,feedback,hinted:!!r.hinted};
 }
 return s;
}
const api={SCHEMA,parsePatterns,phrase,tilesFor,tileAnswer,spellDiff,locate,makeBatch,faultList,rememberFault,faultTypes,roleResult,planIntervals,day,fromDay,pretty,normal,matchWord,accepts,parseWords,blank,dayStats,stats,count,isActive,budget,shuffled,catalog,plan,priorityScene,begin,drill,applySchedule,answer,advance,reviewSet,progress,summary,promptFor,hint,makeCustom,detachCustom,restore};
root.WordbayMemory=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
