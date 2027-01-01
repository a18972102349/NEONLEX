/* Listening history is independent of the spaced-retrieval evidence. */
(function(root){
'use strict';
const blank=()=>({done:[],dictated:[],stars:[],positions:{},heard:[],missed:[],last:0,rate:1,loops:1,side:'front',examples:true});
function restore(value,lessons,talk,terms=[],catalog=[]){
 const out=blank();
 if(value===undefined)return out;
 const fail=()=>{throw Error('Invalid listening history')};
 if(!value||typeof value!=='object'||Array.isArray(value))fail();
 const lesson=k=>Number.isInteger(k)&&k>=0&&k<lessons.length;
 for(const k of ['done','dictated','stars']){
   const items=value[k];
   if(!Array.isArray(items)||items.length>(k==='stars'?talk.length:lessons.length)||items.length!==new Set(items).size)fail();
   if(!items.every(k==='stars'?x=>talk.some(t=>t.key===x):lesson))fail();
   out[k]=items.slice();
 }
 if(value.positions!==undefined){
   const v=value.positions;
   if(typeof v!=='object'||v===null||Array.isArray(v)||Object.keys(v).length>catalog.length)fail();
   for(const [id,k] of Object.entries(v)){
     const book=catalog.find(x=>x.id===id);
     if(!book||typeof k!=='string'||!book.set.has(k))fail();
     out.positions[id]=k;
   }
 }
 const valid=new Set(terms.flatMap(k=>[k+'~0',k+'~1']));
 for(const k of ['heard','missed']){
   if(value[k]===undefined)continue;
   const ids=value[k];
   if(!Array.isArray(ids)||ids.length>valid.size||new Set(ids).size!==ids.length||!ids.every(id=>valid.has(id)))fail();
   out[k]=ids.slice();
 }
 if(out.missed.some(id=>out.heard.includes(id)))fail();
 if(!lesson(value.last)||![.75,.8,.85,1,1.15].includes(value.rate)||![1,2,3].includes(value.loops)||
   !['front','listen','both'].includes(value.side)||typeof value.examples!=='boolean')fail();
 for(const k of ['last','rate','loops','side','examples'])out[k]=value[k];
 return out;
}
function check(line,answer){
 const words=s=>String(s).normalize('NFKC').replace(/[‘’ʼ]/g,"'").replace(/[‐‑−]/g,'-').match(/[a-zA-ZÀ-ÖØ-öø-ÿ]+(?:['-][a-zA-ZÀ-ÖØ-öø-ÿ]+)*|\d+(?:[.,:]\d+)*(?:st|nd|rd|th)?/gi)||[];
 const a=words(line),b=words(answer).slice(0,300);
 const d=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));
 for(let i=0;i<=a.length;i++)d[i][0]=i;
 for(let j=0;j<=b.length;j++)d[0][j]=j;
 const same=(i,j)=>a[i-1].toLowerCase()===b[j-1].toLowerCase();
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(!same(i,j)));
 }
 let i=a.length,j=b.length;const parts=[];
 while(i||j){
    if(i&&j&&same(i,j)){parts.unshift(['ok',a[--i],b[--j]]);continue}
    if(i&&j&&d[i][j]===d[i-1][j-1]+1)parts.unshift(['wrong',a[--i],b[--j]]);
    else if(i&&d[i][j]===d[i-1][j]+1)parts.unshift(['miss',a[--i],'']);
    else parts.unshift(['extra','',b[--j]]);
 }
 return {parts,ok:!d[a.length][b.length],matched:parts.filter(x=>x[0]==='ok').length,count:a.length};
}
// Each side of a context pair carries its own listening history.
function hearingSet(terms,record,{onlyMiss=false,first='',rand=Math.random,limit=5}={}){
 const bad=new Set(record.missed),done=new Set(record.heard);
 const picks=[],used=new Set();
 const take=key=>{
   if(!key||picks.length>=limit||picks.includes(key))return;
   const word=key.split('~')[0];
   if(used.has(word))return;
   picks.push(key);used.add(word);
 };
 const valid=new Set(terms);
 const choose=k=>{
   const one=k+'~0',two=k+'~1';
   if(bad.has(one)||bad.has(two))return record.missed.find(id=>id===one||id===two);
   if(done.has(one)!==done.has(two))return done.has(one)?two:one;
   return rand()<.5?one:two;
 };
 if(first&&valid.has(first)&&(!onlyMiss||bad.has(first+'~0')||bad.has(first+'~1')))take(choose(first));
 // Include at most two misses in a mixed round, even when every word has already been tried.
 for(const id of record.missed){
   if(!onlyMiss&&picks.filter(t=>bad.has(t)).length>=2)break;
   if(valid.has(id.split('~')[0]))take(id);
 }
 if(!onlyMiss){
   // Mix in up to two untried readings of previously heard words, oldest first.
   const other=record.heard.map(id=>id.slice(0,-1)+(id.endsWith('0')?'1':'0'))
     .filter(id=>valid.has(id.split('~')[0])&&!done.has(id)&&!bad.has(id));
   const room=Math.min(2,Math.max(0,limit-picks.length-1));
   const from=picks.length;
   for(const id of other)if(picks.length-from<room)take(id);
   // Offer unseen words in the graded order of the collection.
   for(const k of terms){
     if(picks.length===limit)break;
     if(![0,1].some(n=>done.has(k+'~'+n)||bad.has(k+'~'+n)))take(choose(k));
   }
   for(const id of other)take(id);
   if(terms.length&&picks.length<limit) {
     const start=Math.floor(rand()*terms.length);
     for(let i=0;i<terms.length&&picks.length<limit;i++){
       const k=terms[(i+start)%terms.length],one=k+'~0',two=k+'~1';
       if(bad.has(one)&&bad.has(two))continue;
       take(bad.has(one)?two:bad.has(two)?one:choose(k));
     }
   }
 }
 return picks;
}
function heardAnswer(record,id,ok){
 for(const prop of ['heard','missed'])record[prop]=record[prop].filter(key=>key!==id);
 record[ok?'heard':'missed'].push(id);
}
function findListening(items,input,part=0){
 const pages=Math.ceil(items.length/20);
 if(!input){
   const start=Math.max(0,Math.min(part-3,pages-7));
   return Array.from({length:Math.min(7,pages)},(_,j)=>(start+j)*20);
 }
 if(/^\d+$/.test(input)){
   const page=Number(input);
   return page>=1&&page<=pages?[(page-1)*20]:[];
 }
 const exact=[],prefix=[],related=[];
 for(let i=0;i<items.length;i++){
   const w=items[i],term=w.en.toLowerCase().replace(/[’‘]/g,"'");
   if(term===input||w.alt===input)exact.push(i);
   else if(prefix.length<8&&term.startsWith(input))prefix.push(i);
   else if(related.length<8&&term.includes(input))related.push(i);
 }
 return [...exact,...prefix,...related].slice(0,8);
}
const api={blank,restore,check,hearingSet,heardAnswer,findListening};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayListening=api;
})(globalThis);
