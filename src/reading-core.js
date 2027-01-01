/* Pure reader model. All positions are per text and independent of font or screen size. */
(function(root){
'use strict';
const tokens=/[A-Za-zÀ-ÖØ-öø-ÿŒœ]+(?:['’ʼ][A-Za-zÀ-ÖØ-öø-ÿŒœ]+)*/g;
const days=[1,3,7,14,30,60];
const norm=s=>String(s||'').toLowerCase().normalize('NFC').replace(/[‘’ʼ]/g,"'").trim();
const count=s=>(s.match(tokens)||[]).length;
const split=s=>s.split(/([A-Za-zÀ-ÖØ-öø-ÿŒœ]+(?:['’ʼ][A-Za-zÀ-ÖØ-öø-ÿŒœ]+)*)/);
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const limits={characters:1500000,compressed:1700000,expanded:4000000,books:40,notes:1300,marks:600,chapters:900};
const clean=s=>s.replace(/\u0000/g,'').replace(/[\u00ad\u2060\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim();
const shorten=(s,n)=>s.length>n?s.slice(0,n-1).trimEnd()+'…':s;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function meaningful(s){
 return /[A-Za-z]/.test(s.replace(/https?:\/\/\S+/g,''));
}
function cut(s,size=850){
 const list=[];
 while(s.length>size){
   const t=s.slice(0,size),end=[...t.matchAll(/[.!?…][”’"')\]]*(?=\s)/g)].at(-1);
   let k=end&&end.index>size*.44?end.index+end[0].length:t.lastIndexOf(' ');
   if(k<1)k=size;
   list.push(s.slice(0,k).trimEnd());s=s.slice(k).trimStart();
 }
 if(s)list.push(s);return list;
}
function chapterText(s){
 return String(s).replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\u2028|\u2029/g,'\n').trim();
}
function parseText(s,defaultName=''){
 if(typeof s!=='string'||s.length>limits.characters)throw Error('length');
 const input=chapterText(s);
 if(!meaningful(input)||/[\x00-\x08\x0e-\x1a]/.test(input)||input.includes('\ufffd'))throw Error('invalid');
 const lines=input.split('\n'),blank=lines.filter(x=>!x.trim()).length;
 // Many plain text editions hard-wrap each line. Preserve explicit paragraph breaks.
 const join=blank>=1&&lines.filter(x=>x.trim().length>=49&&x.trim().length<100).length>lines.length*.42;
 const chapters=[];let name=defaultName,paras=[],buf=[];
 const flush=()=>{const text=clean(buf.join(' '));if(text)paras.push(text);buf=[]};
 function end(){flush();if(paras.length){chapters.push([name,paras]);paras=[]}}
 for(const line of lines){
   const s=clean(line);
   if(!s){flush();continue}
   const isHeading=s.length<=118&&(/^(?:chapter|part|book|section|act)\s+(?:\d+|[IVXLCDM]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b(?:\s*[.:\-–—]|\s*$)/i.test(s)||/^#{1,3}\s+\S/.test(s));
   if(isHeading){end();name=s.replace(/^#{1,3}\s+/,'');continue}
   buf.push(s);if(!join)flush();
 }
 end();return checkChapters(chapters);
}
function checkChapters(chapters){
 if(!Array.isArray(chapters)||!chapters.length||chapters.length>limits.chapters)throw Error('chapters');
 let chars=0,paragraphs=0,n=0;
 for(const c of chapters){
   if(!Array.isArray(c)||c.length!==2||typeof c[0]!=='string'||c[0].length>180||!Array.isArray(c[1])||!c[1].length)throw Error('invalid');
   chars+=c[0].length;
   for(const line of c[1]){
     if(typeof line!=='string'||!line.trim()||line.includes('\0'))throw Error('invalid');
     chars+=line.length;if(chars>limits.characters||++paragraphs>45000)throw Error('length');
     n+=count(line);
   }
 }
 if(!n)throw Error('invalid');return chapters;
}
function paginate(chapters){
 const pages=[],toc=[];
 let words=0;
 for(const [i,[title,paras]] of chapters.entries()){
   const entry={title,start:pages.length,words:0};
   let lines=[],n=0,chars=0;
   function flush(){
     if(!lines.length)return;
     pages.push({chapter:i,lines,n,start:words});
     words+=n;entry.words+=n;lines=[];n=0;chars=0;
   }
   for(const para of paras){
     for(const s of cut(para)){
       const size=count(s);
       if(lines.length&&(n+size>195||chars+s.length>1250||lines.length>=16))flush();
       lines.push(s);n+=size;chars+=s.length;
     }
   }
   flush();entry.end=pages.length;toc.push(entry);
 }
 if(!words||!pages.length||pages.length>32000)throw Error('invalid');
 return {pages,toc,words};
}
// Match normalized audio to the exact original text. Quotations, ligatures
// and ellipses can change character counts when the speech text is normalized.
// Sentences and breath groups break on spaces. Anchor them by word boundaries.
function cues(s,script){
 const positions=[...s.matchAll(/[^\s\u200b]+/g)].map(m=>m.index);
 let from=0,word=0;
 if(!script.length)return [{text:'',start:0,end:s.length}];
 return script.map(({text},i)=>{
   word+=(text.match(/\S+/g)||[]).length;
   const start=from,end=i===script.length-1?s.length:positions[word]??s.length;
   from=end;
   return {text,start,end};
 });
}
// Whole words and phrases. Never interpolate the query into a regular expression.
// Report a small number of examples per book and count all matching paragraphs.
function examples(volume,query,limit=3){
 const term=norm(query).replace(/\s+/g,' '),list=[];
 let count=0;
 if(!term||term.length>100)return {count,list};
 const letter=ch=>/[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]/.test(ch||'');
 const apostrophe=ch=>/['’ʼ]/.test(ch||'');
 for(const [i,page] of volume.pages.entries())for(const [j,s] of page.lines.entries()){
   const lower=s.toLowerCase().replace(/[‘’ʼ]/g,"'");
   let start=0;
   while(start<s.length){
     const k=lower.indexOf(term,start);
     if(k<0)break;
     const end=k+term.length;start=k+1;
     if(letter(lower[k-1])||letter(lower[end])||apostrophe(lower[k-1])&&letter(lower[k-2])||apostrophe(lower[end])&&letter(lower[end+1]))continue;
     // Keep anchors tied to the source even when lowercasing a character expands it.
     if(norm(s.slice(k,end))!==term)continue;
     count++;
     if(list.length<limit)list.push({i,j,k,end,text:s});
     break;
   }
 }
 return {count,list};
}
// Is this a weak article? Retain the spelling in the book, but read a
// short group of words if pronouncing it alone would turn it into a letter.
function article(line,start,raw){
 if(!/^(?:a|an)$/i.test(raw)||line.slice(start,start+raw.length)!==raw)return '';
 const tail=line.slice(start+raw.length),before=line.slice(0,start);
 const m=tail.match(/^\s+([a-z]+(?:['’\-][a-z]+)*)(?:\s+([a-z]+(?:['’\-][a-z]+)*))?/i);
 if(!m)return '';
 if(raw==='A'&&!/^(?:little|few)$/i.test(m[1])){
   if(/\b(?:option|group|part|team|plan|class|type|vitamin|grade|category|section|room|platform|route|form|case|test|model|letter|number|capital|choice|item|point|list|chapter|answer|gate|station|version|level|line|size|channel|table|an)\s+$/i.test(before))return '';
   if(/^(?:to|and|or|through|versus|vs)$/i.test(m[1])&&/^[B-Z]$/.test(m[2]||''))return '';
 }
 const add=m[2]&&/^(?:very|good|big|small|young|new|old|single|red|blue|tiny|large|great|beautiful|long|short|little|few)$/i.test(m[1])&&!/^(?:every|each|more|less|higher|better|later|further|longer|different|and|if|but|so|or|is|of|was|are|were|to|that|as|in|at|for|by|on|who|he|has|had)$/i.test(m[2]);
 return [raw,m[1],...(add?[m[2]]:[])].join(' ');
}
// Sentence stops inside titles do not end a quote, whether they come before
// or after the selected word. Keep the same character offsets as the source.
function excerptEdges(line,start,length){
 let lo=0,hi=line.length;
 for(const m of line.matchAll(/[.!?][”"’')\]]*\s+/g)){
   if(m[0][0]==='.'&&/\b(?:Mr|Mrs|Ms|Mx|Dr|St|Prof|Capt|Col|Gen|Rev|Lt|Sgt|Jr|Sr|No|[A-Z])$/.test(line.slice(0,m.index)))continue;
   const to=m.index+m[0].length;
   if(to<=start)lo=to;
   else if(m.index>=start+length){hi=to;break}
 }
 return [lo,hi];
}
function extract(line,start,length){
 const end=start+length;
 let [a,b]=excerptEdges(line,start,length);
 // Preserve the full sentence whenever it fits. If we need an excerpt,
 // prefer a nearby clause break and keep exact source offsets.
 const left=a,right=b;
 if(b-a>255){
   if(start-a>112){a=line.indexOf(' ',start-112)+1;if(a<=0||a>start)a=start-112}
   if(b-end>132){
    const tailEnd=line.slice(end+48,end+132),point=tailEnd.search(/[:;,—]\s+/);
    b=point<0?line.lastIndexOf(' ',end+132):end+48+point;
    if(b<end)b=end+132;
   }
 }
 return {text:line.slice(a,b).trimEnd(),offset:start-a,pre:a>left,post:b<right};
}
function blank(){
 return {v:1,last:'',theme:'auto',size:20,leading:1.78,face:'serif',mark:true,voice:'auto',speed:0,books:[],places:{},marks:[],cards:[],history:{}};
}
function updatePosition(lib,id,book,index,scroll=0,stamp=Date.now()){
 const prev=lib.places[id],page=book.pages[index];if(!page)return;
 const same=prev?.count===book.pages.length;
 const p={page:index,count:book.pages.length,chapter:page.chapter,scroll:clamp(Math.round(scroll*1000),0,1000),
   done:same?!!prev.done:false,time:stamp,read:same?prev.read:[]};
 lib.last=id;lib.places[id]=p;return p;
}
function daily(lib,day){
 const key=String(day);
 if(!own(lib.history,key))lib.history[key]={words:0,pages:0,cards:0,correct:0};
 for(const k of Object.keys(lib.history))if(+k<day-366)delete lib.history[k];
 return lib.history[key];
}
function complete(lib,id,book,index,day){
 const p=lib.places[id],page=book.pages[index];if(!page||!p)return false;
 if(p.read.includes(index))return false;
 const st=daily(lib,day);st.words+=page.n;st.pages++;p.read.push(index);
 p.done=p.read.length===book.pages.length;
 return true;
}
function progress(p){return p?.count?p.done?100:Math.min(99,Math.floor(p.read.length*100/p.count)):0}
function due(lib,d){return lib.cards.filter(c=>c.due<=d).sort((a,b)=>a.due-b.due||a.time-b.time)}
function score(lib,c,day,success){
 if(!lib.cards.includes(c)||c.due>day||c.last===day)return false;
 c.last=day;c.level=success?Math.min(days.length,c.level+1):0;
 c.due=day+(success?days[c.level-1]:1);
 const h=daily(lib,day);h.cards++;if(success)h.correct++;
 return true;
}
function removeBook(lib,id){
 if(!lib.books.some(b=>b.id===id))return false;
 lib.books=lib.books.filter(b=>b.id!==id);
 lib.marks=lib.marks.filter(m=>m.id!==id);
 for(const c of lib.cards)if(c.book===id){c.book='';c.page=0}
 delete lib.places[id];if(lib.last===id)lib.last='';return true;
}
function restore(value,catalog,verifyBook){
 if(value===undefined)return blank();
 const err=()=>{throw Error('Invalid reading data')};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:err();
 const str=(s,l=160,required=true)=>typeof s==='string'&&s.length<=l&&(!required||s.trim())?s:err();
 const bit=x=>typeof x==='boolean'?x:err();
 const one=(x,list)=>list.includes(x)?x:err();
 const num=(x,max=1e9)=>Number.isSafeInteger(x)&&x>=0&&x<=max?x:err();
 const arr=(a,n)=>Array.isArray(a)&&a.length<=n?a:err();
 const src=obj(value),lib=blank(),ids=new Set(catalog.map(b=>b.id));
 if(src.v!==1)err();
 lib.size=one(src.size,[17,18,19,20,21,22,23,24,25,26,27,28,29,30]);
 lib.theme=one(src.theme,['auto','white','paper','night']);lib.leading=one(src.leading,[1.55,1.78,2]);lib.face=one(src.face,['serif','sans']);lib.mark=bit(src.mark);
 lib.speed=src.speed===undefined?0:one(src.speed,[0,.75,.9,1,1.2]);
 lib.voice=src.voice===undefined?'auto':one(src.voice,['auto','device']);
 let bytes=0,chars=0;
 lib.books=arr(src.books,limits.books).map(b=>{
   obj(b);if(!/^u[a-z0-9]{6,32}$/.test(str(b.id,33))||ids.has(b.id))err();ids.add(b.id);
   const data=str(b.data,limits.compressed);if((bytes+=data.length)>limits.compressed)err();
   const copy={id:b.id,title:str(b.title,100),author:str(b.author,76,false),data,words:num(b.words,limits.characters),chapters:num(b.chapters,limits.chapters),time:num(b.time,1e14)};
   if(b.spoken!==undefined)copy.spoken=bit(b.spoken);
   if(!/^[gz]:/.test(data)||!copy.words||!copy.chapters)err();
   if(verifyBook){chars+=verifyBook(copy);if(chars>limits.expanded*2)err()}
   return copy;
 });
 const valid=id=>ids.has(id)?id:err();
 lib.last=src.last===''?'':valid(src.last);
 for(const [id,p] of Object.entries(obj(src.places))){
  valid(id);obj(p);
  const n=num(p.count,32000);if(!n)err();
  const read=arr(p.read,n).map(i=>num(i,n-1));
  if(new Set(read).size!==read.length)err();
  lib.places[id]={page:num(p.page,n-1),count:n,chapter:num(p.chapter,limits.chapters-1),scroll:num(p.scroll,1000),done:read.length===n,read,time:num(p.time,1e14)};
 }
 lib.marks=arr(src.marks,limits.marks).map(m=>({id:valid(m.id),page:num(m.page,31999),quote:str(m.quote,160),time:num(m.time,1e14)}));
 lib.cards=arr(src.cards,limits.notes).map(x=>{
   const c={book:x.book===''?'':valid(x.book),page:num(x.page,31999),time:num(x.time,1e14),term:str(x.term,80),key:str(x.key,80),
    quote:str(x.quote,390),pre:!!x.pre,post:!!x.post,offset:num(x.offset,390),zh:str(x.zh,220,false),def:str(x.def,320,false),level:num(x.level,days.length),last:num(x.last,1e6),due:num(x.due,1e6)};
   if(c.quote.slice(c.offset,c.offset+c.term.length)!==c.term||!c.def&&!c.zh||!/^[A-Za-zÀ-ÖØ-öø-ÿŒœ'’ʼ -]+$/.test(c.key))err();return c;
 });
 if(Object.keys(obj(src.history)).length>370)err();
 for(const [key,h] of Object.entries(src.history)){
   if(!/^[0-9]{1,6}$/.test(key))err();obj(h);
   lib.history[key]={words:num(h.words),pages:num(h.pages),cards:num(h.cards),correct:num(h.correct,h.cards)};
 }
 return lib;
}
// Rank headwords in one reading page. This is a pre-reading aid, independent
// of the tested scheduling logic in the vocabulary and reading notebooks.
function previewTokens(page,book,day,bank,log,lookup){
 const current=bank.books[log.active],known=new Set(log.known),stars=new Set(log.stars);
 const ignore=/^(?:the|and|but|for|with|your|you|this|that|these|those|they|them|their|his|her|she|him|its|our|their|mine|any|some|much|many|have|had|has|are|was|were|been|being|will|would|could|should|can|shall|did|does|not|there|here|then|which|when|where|what|why|who|whom|whose|how|all|out|from|into|very|about|one|only|other|each|such|than|also|myself|himself|herself|ourselves|again|more|most|nothing|something|everything|anything|every|somebody|anyone|said|say|just|really|now|never|even|well|own|come|after|before|may|might|must|make|think|know|give|take|tell|look|first|like|see|get|day|over|off|little|good|two|man|men|way|still|back|yes|too|through|under|long|down|upon|miss|mrs|sir)$/;
 const rows=new Map();
 for(const [n,text] of page.lines.entries()){
   for(const m of text.matchAll(tokens)){
     const t=m[0],w=norm(t),offset=m.index;
     if(t.length<3||t.length>70)continue;
     const item=lookup(t,text,offset,book);
     if(!item?.zh||!item.def||/^(?:name|title|abbr\.?|art\.?|prep\.?|conj\.?|pron\.?|num\.?|det\.?|modal|interj\.?)$/i.test(item.pos))continue;
     const key=norm(item.main||item.key||t);
     if(known.has(key)||known.has(w)||!key||key.length>72||!/^[a-zà-öø-ÿœ' -]+$/i.test(key))continue;
     const entry=bank.valid(key)&&bank.index[key],memo=Object.hasOwn(log.memo,key)?log.memo[key]:null;
     const due=!!memo&&memo.n<=day,hard=!!memo&&memo.i===0,star=stars.has(key);
     const inBook=!!current&&current.set.has(key);
     if(!due&&!hard&&!star&&(ignore.test(key)&&!item.context||ignore.test(w)&&!item.context||memo?.i>=3))continue;
     if(!entry&&!item.context&&/^[A-Z]/.test(t)&&offset>1)continue;
     if(!entry&&!item.context&&t.length<5)continue;
     let row=rows.get(key);
     if(!row){
       row={key,inBook,due,hard,star,first:rows.size,n,offset,t,item,hits:0};
       rows.set(key,row);
     }
     row.hits++;
     if(item.context&&!row.item.context)Object.assign(row,{n,offset,t,item});
   }
 }
 for(const row of rows.values()){
   const {key,t,hits,due,hard,star,inBook,item}=row;
   row.rank=(due?180:0)+(hard?58:0)+(star?38:0)+(inBook?30:0)+(item.context?14:0)+Math.min(4,hits-1)*7+Math.min(11,key.length)+(!ignore.test(t.toLowerCase())?5:0);
 }
 return [...rows.values()].sort((a,b)=>b.rank-a.rank||a.first-b.first);
}
const api={previewTokens,tokens,norm,article,count,split,clamp,limits,clean,shorten,cut,parseText,checkChapters,paginate,extract,excerptEdges,cues,examples,blank,updatePosition,daily,complete,progress,due,score,removeBook,restore};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayReading=api;
})(globalThis);
