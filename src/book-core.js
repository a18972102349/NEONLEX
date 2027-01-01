/* Wordbay | Independent retrieval scheduler for graded books.
   Book membership is a view. A canonical spelling has ONE memory across volumes.
   This scheduler never overwrites the separate, sense-specific scene course. */
(function(root){
'use strict';
const steps=[1,3,7,14,30,60],goals=[5,10,15,20,30,50,100];
const orders=['guided','alpha','shuffle'],methods=['mix','choose','spell','listen'];
const has=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const int=(x,max=1e8)=>Number.isInteger(x)&&x>=0&&x<=max;
function normalize(s){return String(s||'').normalize('NFKC').trim().toLowerCase().replace(/[‘’ʼ]/g,"'").replace(/[\u2010\u2011\u2212]/g,'-').replace(/\u00ad/g,'').replace(/\s+/g,' ')}
function shuffled(list,seed){
 const a=list.slice();let x=(seed|0)||1;
 for(let i=a.length-1;i>0;--i){x=(Math.imul(x,1664525)+1013904223)>>>0;const j=x%(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
const hash=s=>Array.from(s).reduce((v,c)=>(Math.imul(v,31)+c.charCodeAt(0))>>>0,37);
const fresh=()=>({version:1,mode:'scene',active:'',plans:{},memo:{},stars:[],known:[],days:{},runs:{},rounds:0});
const dayRow=()=>({fresh:0,review:0,right:0,reviewRight:0,spell:0,spelled:0,extra:0});
const total=row=>row.fresh+row.review;
const settings=(i=0)=>({goal:[5,10,15,20,20,30,20,30][i]||10,order:'guided',method:'mix',seed:101+i*113});
const nums=n=>n.toLocaleString('en-US');
function create(data){
 const entries=data.entries.map(([en,ipa,pos,zh,more,forms,ex,tr])=>({key:en.toLowerCase(),en,ipa,pos,zh,more,forms,ex,tr,books:[]}));
 for(const [i,def,second,example,translation] of data.definitions||[]){
   Object.assign(entries[i],{def,second,usage:{en:example,zh:translation}});
 }
 const index=Object.fromEntries(entries.map(w=>[w.key,w]));
 const catalog=data.catalog.map((b,i)=>{
   const keys=b.words.map(n=>{entries[n].books.push(b.id);return entries[n].key});
   const alpha=keys.slice().sort();return {...b,i,words:keys,set:new Set(keys),alpha};
 });
 const books=Object.fromEntries(catalog.map(b=>[b.id,b]));
 const ids=Object.keys(books);
 const valid=k=>typeof k==='string'&&has(index,k);
 const formsIndex=new Map();
 const addForm=(w,f)=>{
   if(!f||f===w.key)return;
   if(!formsIndex.has(f))formsIndex.set(f,new Set());
   formsIndex.get(f).add(w.key);
 };
 for(const w of entries)if(w.forms)for(const f of w.forms.split('/'))addForm(w,f);
 for(const [n,plural='',alt='',more=''] of data.inflections||[]){
   const w=entries[n];w.plural=plural;w.alt=alt;
   for(const f of [plural,alt,...more.split(' ')])addForm(w,f);
 }
 for(const [n,tag,sound,gloss] of data.readings||[])entries[n].reading={tag,sound,gloss};
 const similarSounds=new Map();
 const earKey=s=>s.replace(/[ˈˌː ]/g,'');
 for(const w of entries)for(const p of [w.ipa,w.reading?.sound].filter(Boolean)){
   const k=earKey(p);if(!similarSounds.has(k))similarSounds.set(k,new Set());
   similarSounds.get(k).add(w.key);
 }
 const confusable=k=>valid(k)&&similarSounds.get(earKey(index[k].ipa)).size>1;
 const senseKeys=[];
 for(const [n,focus,cn,gloss,en,zh] of data.senses||[]){
   const w=entries[n];
   if(!w.senses){senseKeys.push(w.key);w.senses=[]}
   w.senses.push({focus,cn,gloss,en,zh});
 }
 const hearingTerms=[];
 for(const [n,a,b,p,x,q,y,note] of data.hearing||[]){
   hearingTerms.push(entries[n].key);
   const word=entries[n];
   word.hearing={examples:[{label:a,en:p,zh:x,sound:word.ipa},{label:b,en:q,zh:y,sound:word.reading.sound}],note};
 }
 // Let a learner start with the article in “a little” without changing recording IDs.
 if(hearingTerms.includes('a'))hearingTerms.unshift(hearingTerms.splice(hearingTerms.indexOf('a'),1)[0]);
 for(const [a,b,ea,za,eb,zb] of data.contrasts||[]){
   const x=entries[a],y=entries[b];
   x.pair={other:y.key,en:ea,zh:za};y.pair={other:x.key,en:eb,zh:zb};
 }
 for(const [keys,note] of data.nuances||[]){
   for(const k of keys){
     const w=index[k];
     if(w.pair&&keys.length===2&&keys.includes(w.pair.other))w.pair.note=note;
     else (w.nearby||=[]).push({keys,note});
   }
 }
 function forms(text){
   const key=normalize(text),s=new Set();
   if(valid(key))s.add(key);
   for(const k of formsIndex.get(key)||[])s.add(k);
   return [...s];
 }
 const altIndex=new Map(entries.filter(w=>w.alt).map(w=>[w.alt,w.key]));
 const accepts=(k,answer)=>valid(k)&&!!answer&&(answer===k||index[k].alt===answer);
 const all=entries.map(e=>e.key);
 const prefs=(s,id)=>s.plans[id]||settings(books[id].i);
 function order(id,p){
   const b=books[id];
   return p.order==='guided'?b.words:p.order==='alpha'?b.alpha:shuffled(b.words,p.seed);
 }
 function row(s,d,id){
   if(id)return s.days[d]?.[id]||dayRow();
   const r=dayRow();
   for(const q of Object.values(s.days[d]||{}))for(const k of Object.keys(r))r[k]+=q[k];
   return r;
 }
 function cat(s,k,d,known=new Set(s.known)){
   if(known.has(k))return 'known';
   const r=s.memo[k];
   return !r?'new':r.n<=d?'due':r.i===0?'weak':r.i>=3?'stable':'learning';
 }
 function counts(s,id,d,known=new Set(s.known)){
   let learned=0,stable=0,familiar=0,weak=0,review=0;
   const keys=id?books[id].words:all;
   for(const k of keys){
     if(known.has(k)){familiar++;continue}
     const r=s.memo[k];if(!r)continue;learned++;
     if(r.i>=3)stable++;if(r.i===0)weak++;if(r.n<=d)review++;
   }
   return {learned,stable,familiar,weak,review,covered:learned+familiar,left:keys.length-learned-familiar,count:keys.length};
 }
 function reviews(s,d,id='',outside=false){
   const known=new Set(s.known),set=books[id]?.set;
   return Object.keys(s.memo).filter(k=>s.memo[k].n<=d&&!known.has(k)&&(!set||set.has(k)!==outside))
     .sort((a,b)=>s.memo[a].n-s.memo[b].n||s.memo[a].i-s.memo[b].i||a.localeCompare(b));
 }
 function plan(s,id,d,override){
   const pref=override||prefs(s,id),known=new Set(s.known);
   const st=row(s,d,id),sum=counts(s,id,d,known),due=reviews(s,d,id);
   const pending=Math.max(0,Math.min(sum.left,pref.goal-st.fresh));
   const pool=order(id,pref),next=[];
   for(const k of pool){
      if(!known.has(k)&&!s.memo[k])next.push(k);
      if(next.length>=10)break;
   }
   const days=pending?Math.ceil((sum.left-pending)/pref.goal)+1:Math.ceil(sum.left/pref.goal);
   return {pref,st,sum,due,pending,next,days,rest:pending+due.length,paused:s.runs[id]?.day===d?s.runs[id]:null};
 }
 function nextStats(s,d,span=30){
   const totals=dayRow(),forecast=Array(7).fill(0),week=[];let days=0;
   for(const day of Object.keys(s.days)){
     const r=row(s,day);if(total(r)||r.extra)days++;
     if(+day>=d-span+1&&+day<=d)for(const k of Object.keys(totals))totals[k]+=r[k];
   }
   for(let i=6;i>=0;i--)week.push(row(s,d-i));
   const known=new Set(s.known);
   for(const [k,r] of Object.entries(s.memo))if(!known.has(k)&&r.n>d&&r.n<=d+7)forecast[r.n-d-1]++;
   return {sum:counts(s,'',d,known),forecast,week,totals,days};
 }
 function configure(s,id,options){
   if(!ids.includes(id))return false;
   const {goal,order,method,seed}=options;
   if(!goals.includes(goal)||!orders.includes(order)||!methods.includes(method)||!int(seed,4294967295)||!seed)return false;
   s.plans[id]={goal,order,method,seed};s.active=id;s.mode='book';return true;
 }
 function retire(s,d){
   let changed=false;
   for(const k of Object.keys(s.runs))if(s.runs[k].day!==d){delete s.runs[k];changed=true}
   return changed;
 }
 function toggle(list,k){
   if(!valid(k))return false;
   const i=list.indexOf(k);
   if(i<0){list.push(k);return true}list.splice(i,1);return false;
 }
 function search(keys,q){
   const t=normalize(q).replace(/^[“"‘'(]+|[“”"’'.,!？?！。…）)]+$/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   if(!t)return normalize(q)?[]:keys;
   const exact=[],inflected=[],meaning=[],start=[],inside=[],lemma=formsIndex.get(t);
   const en=/^[a-z -]+$/.test(t);
   for(const k of keys){
      const w=index[k];
      if(accepts(k,t)||!en&&w.zh===t)exact.push(k);
      else if(lemma?.has(k)||!en&&w.zh.split(/[，、]/)[0]===t)inflected.push(k);
      else if(!en&&w.zh.split(/[，、]/).includes(t))meaning.push(k);
      else if((en?k:w.zh).startsWith(t)||en&&w.alt?.startsWith(t))start.push(k);
      else if(en?k.includes(t)||w.alt?.includes(t):(w.zh+' '+w.more+' '+(w.reading?.gloss||'')).includes(t))inside.push(k);
   }
   return exact.concat(inflected,meaning,start,inside);
 }
 // Bounded edit distance, including one adjacent transposition, for empty searches.
 // Suggestions never select a result or navigate outside the app.
 function suggest(keys,q){
   const text=normalize(q);
   if(!/^[a-z]{4,24}$/.test(text))return [];
   const n=text.length,limit=n<=5?1:2,matches=[];
   let prev2=new Uint8Array(n+1),prev=new Uint8Array(n+1),cur=new Uint8Array(n+1);
   function distance(candidate){
     if(Math.abs(candidate.length-n)>limit)return limit+1;
     for(let j=0;j<=n;j++)prev[j]=j;
     for(let i=1;i<=candidate.length;i++){
        let low=i;cur[0]=i;
        for(let j=1;j<=n;j++){
           const cost=candidate[i-1]===text[j-1]?0:1;
           let v=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+cost);
           if(i>1&&j>1&&candidate[i-1]===text[j-2]&&candidate[i-2]===text[j-1])v=Math.min(v,prev2[j-2]+1);
           cur[j]=v;low=Math.min(low,v);
        }
        if(low>limit)return limit+1;
        const spare=prev2;prev2=prev;prev=cur;cur=spare;
     }
     return prev[n];
   }
   for(const k of keys){
     const alt=index[k].alt,d=Math.min(distance(k),alt?distance(alt):limit+1);
     if(d===0)return [];
     if(d<=limit)matches.push({k,d,start:k[0]===text[0]?0:1});
   }
   matches.sort((a,b)=>a.d-b.d||a.start-b.start||a.k.localeCompare(b.k));
   return matches.slice(0,3).filter(x=>x.d===matches[0].d).map(x=>x.k);
 }
 function filter(s,keys,q,kind,d){
   const stars=new Set(s.stars),known=new Set(s.known);
   const pool=kind==='all'?keys:keys.filter(k=>{
     if(kind==='stars')return stars.has(k);
     if(kind==='known')return known.has(k);
     if(known.has(k))return false;
     const m=s.memo[k];
     switch(kind){
       case 'new':return !m;
       case 'learned':return !!m;
       case 'weak':return m?.i===0;
       case 'due':return !!m&&m.n<=d;
       case 'stable':return !!m&&m.i>=3;
     }
     return false;
   });
   return search(pool,q);
 }

 /* Runs retain only headwords, never generated UI strings. Every eligible answer
    is committed once. An assisted success and a correction cannot lengthen a gap. */
 const feedback=r=>!!r&&r.results.length>r.pos;
 const step=r=>r?.items[r.pos];
 function clearStep(r){r.options=false;r.hint=false;r.draft='';delete r.related}
 function sharedSense(k,other){
   if(!valid(k)||!valid(other)||k===other)return '';
   const x=index[k],y=index[other];
   if(x.pos!==y.pos)return '';
   const meanings=y.zh.split(/[，、]/);
   return x.zh.split(/[，、]/).find(t=>meanings.includes(t))||'';
 }
 // A plausible alternative is a request to disambiguate. No attempt is graded yet.
 function nudge(r,value){
   const t=step(r);
   if(t?.task!=='spell'||r.hint||feedback(r))return false;
   const query=normalize(value),other=altIndex.get(query)||query;
   if(!sharedSense(t.k,other))return false;
   r.hint=true;r.related=other;r.draft='';return true;
 }
 function cleanQueue(s,r){
   if(!r||r.kind==='drill')return;
   const start=r.pos+Number(feedback(r));
   const known=new Set(s.known);
   const old=step(r);
   r.items=r.items.filter(({k,role},n)=>{
      if(n<start)return true;
      if(known.has(k))return false;
      const m=s.memo[k];
      return role==='retry'||(role==='new'?!m:!!m&&m.n<=r.day);
   });
   if(old!==step(r))clearStep(r);
 }
 function make(s,id,kind,items,day){
   const r={id,kind,items,pos:0,results:[],day,seed:(hash(id+'|'+kind+'|'+day+'|'+s.rounds)||1)};
   clearStep(r);return r;
 }
 function begin(s,id,d,kind='daily'){
   if(!ids.includes(id)||!s.plans[id]||!['daily','more','other','review'].includes(kind))return null;
   retire(s,d);
   const slot=kind==='other'?'other':id,prev=s.runs[slot];
   if(prev){
     cleanQueue(s,prev);
     if(step(prev)){
        if(kind==='other')prev.id=id;
        return prev;
     }
     delete s.runs[slot];
   }
   const p=plan(s,id,d);
   const due=kind==='other'?reviews(s,d,id,true):p.due;
   const keys=due.slice(0,10);
   if(kind!=='other'&&kind!=='review')keys.push(...p.next.slice(0,Math.min(10-keys.length,kind==='more'?10:p.pending)));
   if(!keys.length)return null;
   const items=keys.map(k=>{
     const role=s.memo[k]?'review':'new',method=p.pref.method;
     return {k,role,task:method==='mix'?(role==='new'?'choose':'spell'):method};
   });
   const r=make(s,id,kind,items,d);s.runs[slot]=r;return r;
 }
 function drill(s,keys,d,method='choose',id=''){
   const unique=[...new Set(keys)].filter(valid).slice(0,10);
   if(!unique.length)return null;
   return make(s,id||s.active||index[unique[0]].books[0],'drill',unique.map(k=>({k,role:'free',task:['spell','listen','cloze'].includes(method)?method:'choose'})),d);
 }
 function variants(r){
   const item=step(r);if(!item||item.task!=='choose')return [];
   const seed=hash(item.k+'|'+r.seed+'|'+r.pos),w=index[item.k],choices=[w.key];
   const words=books[r.id].words,seen=new Set();
   function compatible(x){
      const a=[x.zh,x.more].join(' ').split(/[，、 /]+/).filter(z=>z&&!z.includes('.'));
      return !a.some(t=>[...seen].some(y=>t===y||(t.length>1&&y.length>1&&(y.includes(t)||t.includes(y)))));
   }
   function mark(x){
     for(const fragment of [x.zh,x.more].join(' ').split(/[，、 /]+/))if(fragment&&!fragment.includes('.'))seen.add(fragment);
   }
   mark(w);
   for(let i=0;choices.length<4&&i<words.length+160;i++){
     const j=i<160?(seed+Math.imul(i+1,2053))%words.length:(seed+i-160)%words.length;
     const x=index[words[j]];
     if((i<160&&x.pos!==w.pos)||x.key===w.key||choices.includes(x.key)||!compatible(x))continue;
     choices.push(x.key);mark(x);
   }
   // A self-reported uncertain answer gets one plausible distractor.
   return shuffled(r.hint?choices.slice(0,2):choices,seed);
 }
 function grade(s,r,d,action,value=''){
   if(!r||d!==r.day||feedback(r)||!step(r))return false;
   const item=step(r),{k,role,task}=item;
   const planned=role==='new'||role==='review',m=s.memo[k];
   if(planned&&(s.known.includes(k)||(role==='new'?!!m:(!m||m.n>d))))return false;
   if(action==='skip'){
     if(!planned)return false;
     s.known.push(k);
     r.results.push({status:'skip',value:'',due:0});return true;
   }
   if(action!=='show'&&action!==task)return false;
   let right=false;
   if(action==='choose'){
      if(!r.options||!variants(r).includes(value))return false;
      right=k===value;
   }else if(action==='spell'||action==='listen'||(action==='cloze'&&r.kind==='drill')){
      if(!normalize(value))return false;
      value=String(value).trim().slice(0,64);right=accepts(k,normalize(value));
   }else value='';
   const status=right?(r.hint?'hint':'hit'):action==='show'?'shown':'miss';
   const hit=status==='hit';
   const days=(s.days[d]||={}),st=(days[r.id]||=dayRow());
   let due=0;
   if(planned){
      const i=hit?Math.min((m?.i||0)+1,steps.length):0;
      due=d+(steps[i-1]||1);
      s.memo[k]={f:m?.f??d,l:d,n:due,i,a:(m?.a||0)+1,c:(m?.c||0)+Number(hit)};
      if(role==='new')st.fresh++;
      else{st.review++;if(hit)st.reviewRight++}
      if(hit)st.right++;
      if(task!=='choose'){st.spell++;if(hit)st.spelled++}
   }else st.extra++;
   r.results.push({status,value,due});
   if(role!=='retry'&&!hit)r.items.splice(Math.min(r.pos+3,r.items.length),0,{k,role:'retry',task});
   return true;
 }
 function advance(s,r){
   if(!feedback(r))return false;
   r.pos++;clearStep(r);cleanQueue(s,r);
   if(step(r))return false;
   if(r.kind!=='drill')delete s.runs[r.kind==='other'?'other':r.id];
   s.rounds++;return true;
 }
 function recap(r){
   const out={new:0,review:0,hit:0,miss:0,skip:0,free:0,retry:0,keys:[],weak:[]};
   r.results.forEach((f,i)=>{
     const {k,role}=r.items[i];
     if(role==='retry'){if(f.status==='hit')out.retry++;return}
     if(f.status==='skip'){out.skip++;return}
     out.keys.push(k);out[role]++;
     if(f.status==='hit')out.hit++;else{out.miss++;out.weak.push(k)}
   });
   return out;
 }

 function restore(data){
   const check=x=>{if(!x)throw Error('无效的词书记录')};
   const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
   const day=n=>int(n,1000000);
   const list=x=>Array.isArray(x)&&x.length<=entries.length&&x.every(valid)&&x.length===new Set(x).size;
   const bool=x=>typeof x==='boolean',str=x=>typeof x==='string'&&x.length<=64;
   check(obj(data)&&data.version===1&&obj(data.plans)&&obj(data.memo)&&obj(data.days)&&obj(data.runs));
   check(list(data.stars)&&list(data.known)&&int(data.rounds));
   const s=fresh();s.rounds=data.rounds;s.stars=data.stars.slice();s.known=data.known.slice();
   for(const [id,p] of Object.entries(data.plans))check(obj(p)&&configure(s,id,p));
   check((data.active===''||has(s.plans,data.active))&&typeof data.active==='string');
   check(data.mode==='scene'||(data.mode==='book'&&data.active));
   s.mode=data.mode;s.active=data.active;
   for(const [k,m] of Object.entries(data.memo)){
     check(valid(k)&&obj(m));const {f,l,n,i,a,c}=m;
     check(day(f)&&day(l)&&day(n)&&f<=l&&int(i,steps.length)&&int(a)&&a>0&&int(c,a)&&i<=c&&n===l+(steps[i-1]||1));
     s.memo[k]={f,l,n,i,a,c};
   }
   check(Object.keys(data.days).length<=40000);
   for(const [d,val] of Object.entries(data.days)){
     check(day(+d)&&String(+d)===d&&obj(val));
     const rows={};
     for(const [id,q] of Object.entries(val)){
        check(ids.includes(id)&&obj(q));
        const r=dayRow();
        for(const k of Object.keys(r)){check(int(q[k]));r[k]=q[k]}
        check(r.right<=total(r)&&r.reviewRight<=Math.min(r.review,r.right)&&r.right-r.reviewRight<=r.fresh&&r.spell<=total(r)&&r.spelled<=Math.min(r.spell,r.right));
        rows[id]=r;
     }
     s.days[d]=rows;
   }
   for(const [slot,r] of Object.entries(data.runs)){
     check(obj(r)&&has(s.plans,r.id)&&ids.includes(r.id)&&['daily','more','other','review'].includes(r.kind)&&slot===(r.kind==='other'?'other':r.id));
     check(day(r.day)&&int(r.seed,4294967295)&&r.seed>0&&int(r.pos,19)&&Array.isArray(r.items)&&r.items.length>r.pos&&r.items.length<=20);
     check(Array.isArray(r.results)&&r.results.length>=r.pos&&r.results.length<=r.pos+1&&bool(r.options)&&bool(r.hint)&&str(r.draft));
     const distinct=new Set(),retries=new Set();
     const items=r.items.map((t,i)=>{
       check(obj(t)&&valid(t.k)&&(r.kind==='other'||books[r.id].set.has(t.k))&&['spell','choose','listen'].includes(t.task));
       if(t.role==='retry'){
         const j=r.items.findIndex(o=>o.k===t.k);
         check(distinct.has(t.k)&&!retries.has(t.k)&&j<i&&r.items[j].task===t.task&&r.results[j]&&['shown','miss','hint'].includes(r.results[j].status));
         retries.add(t.k);
       }else{
         check((t.role==='review'||(t.role==='new'&&r.kind!=='other'&&r.kind!=='review'))&&!distinct.has(t.k));distinct.add(t.k);
       }
       return {k:t.k,role:t.role,task:t.task};
     });
     check(distinct.size<=10);
     if(r.options)check(items[r.pos].task==='choose');
     if(r.draft)check(items[r.pos].task!=='choose');
     const results=r.results.map((a,i)=>{
       check(obj(a)&&['hit','hint','shown','miss','skip'].includes(a.status)&&str(a.value)&&day(a.due));
       const {status,value,due}=a,t=items[i];
       if(t.task==='choose'&&value)check(valid(value));
       if(status==='hit'||status==='hint')check(t.task==='choose'?value===t.k:accepts(t.k,normalize(value)));
       if(status==='miss')check(!!value&&(t.task==='choose'?value!==t.k:!accepts(t.k,normalize(value))));
       if(status==='shown')check(!value);
       if(status==='skip')check(t.role!=='retry'&&!value&&!due);
       else if(t.role!=='retry')check(!!s.memo[t.k]&&steps.includes(due-r.day));
       else check(due===0);
       return {status,value,due};
     });
     const {id,kind,pos,seed,options,hint,draft}=r;
     s.runs[slot]={id,kind,items,pos,results,day:r.day,seed,options,hint,draft};
     if(has(r,'related')){
       check(hint&&items[pos].task==='spell'&&sharedSense(items[pos].k,r.related));
       s.runs[slot].related=r.related;
     }
   }
   return s;
 }
 return {catalog,books,entries,index,confusable,contexts:data.contexts||[],hearingTerms,senseKeys,all,forms,valid,accepts,fresh,goals,orders,methods,prefs,row,total,order,cat,counts,reviews,plan,nextStats,configure,retire,toggle,search,suggest,sharedSense,nudge,filter,feedback,step,cleanQueue,begin,drill,variants,grade,advance,recap,restore,normalize,nums,notice:data.notice};
}
const api={create,normalize,steps};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayBooks=api;
})(globalThis);
