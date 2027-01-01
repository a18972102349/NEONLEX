'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const RC=require('../src/reading-core'),EPS=require('../src/story-core'),CP=require('../src/chapter-core');
const vx=require('../src/studio-index.json'),marks=require('../src/studio-cues.json');
const data=require('../src/cyclone.json'),book=require('../src/classics/oz.json');
const tracks=new Map(vx.tracks.map(([id,text,kind,p,start,n,ms])=>[id,{id,text,duration:ms/1000,kind}]));
const perf=CP.create(data,tracks,s=>s),rows=[...perf.byTrack.values()];
const lessons=new Map(data.lessons.map(x=>[x.at,x]));
const ctx=Function('CYCLONE','RC','EPS','cpLibrary',fs.readFileSync(require.resolve('../src/cyclone.js'),'utf8')+'\nreturn {ozSense,ozExpression,ozSpan};')(data,RC,EPS,new Map([['oz',{perf,rows,lessons}]]));
const tokenise=text=>[...text.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)];
const backup=s=>EPS.restore(JSON.parse(JSON.stringify(s)),require('../src/stories.json'));
test('The Cyclone restores exactly 20 paragraphs from 77 measured clips on all pages',()=>{
 const original=book[0][1],paragraphs=RC.paginate(book).pages.filter(p=>!p.chapter).flatMap(p=>p.lines);
 assert.deepEqual(paragraphs,original);assert.equal(original.length,20);
 assert.equal(tracks.size,vx.tracks.length);assert.equal(tracks.size,390);
 assert.equal(rows.length,77);assert.equal(data.gaps.length,77);assert.equal(data.cn.length,77);
 assert.equal(Math.round(perf.seconds*1000),393696);
 assert.deepEqual(perf.table.map(part=>part.map(v=>v.text).join(' ')),original);
 for(const row of rows){
   assert.equal(row.voice,'Aiden');assert.equal(row.clip.kind,'cast');assert.ok(row.clip.duration>0);
   assert.equal(row.pause,data.gaps[row.at]);assert.match(data.cn[row.at],/[\u3400-\u9fff]/);
   const cues=marks[row.id];assert.equal(cues.length,tokenise(row.text).length);
   assert.ok(cues.every((t,i)=>t>=0&&t<1000*row.clip.duration&&(!i||t>=cues[i-1])),row.id);
 }
 for(const pause of [-1,3.37,3000,'300'])assert.throws(()=>CP.create({...data,gaps:[pause,...data.gaps.slice(1)]},tracks,x=>x));
});
test('All 1142 words have a local definition with the correct paragraph and no leakage to personal books',()=>{
 let count=0,seen=new Set();
 for(const text of book[0][1])for(const token of tokenise(text)){
   const item=ctx.ozSense(token[0],text,token.index,'oz');assert.ok(item&&item.zh&&item.def,token[0]);
   assert.match(item.zh,/[\u3400-\u9fff]/);assert.doesNotMatch(item.def,/[\u3400-\u9fff]/);
   assert.equal(ctx.ozSense(token[0],text,token.index,'user-oz'),null);
   seen.add(RC.norm(token[0]));count++;
 }
 assert.deepEqual([count,seen.size],[1142,414]);assert.deepEqual(seen,new Set(Object.keys(data.defs)));
 assert.equal(data.specific.length,93);
 for(const [i,t,zh,def]of data.specific){
   const line=rows[i].text,key=RC.norm(line);
   let k=key.indexOf(t);while(k>=0&&!EPS.range(key,t,k))k=key.indexOf(t,k+1);
   assert.ok(k>=0,'Missing '+i+' '+t);
   const item=t.includes(' ')?ctx.ozExpression(line,k,t.split(' ')[0].length,'oz'):ctx.ozSense(t,line,k,'oz');
   assert.ok(item&&item.zh&&item.def,i+' '+t);
   if(!t.includes(' '))assert.deepEqual(item,{zh,def});
 }
});
test('Six scenes each have three timed drills and one question with exact, playable evidence',()=>{
 assert.equal(data.scenes.length,6);assert.equal(data.lessons.length,18);assert.equal(data.questions.length,6);
 for(const [i,[at,z,e]]of data.scenes.entries()){
   const stop=data.scenes[i+1]?.[0]??rows.length;
   assert.ok(z&&e&&stop>at&&rows[at]);
   assert.equal(data.lessons.filter(x=>x.at>=at&&x.at<stop).length,3);
   const q=data.questions[i];assert.equal(q.options.length,3);assert.ok(q.options[q.key]&&q.evidence.includes(q.at)&&q.evidence.every(j=>rows[j]));
   assert.ok(q.q.every(Boolean)&&q.why.every(Boolean));
 }
 for(const entry of [...data.lessons,...data.questions]){
   const [word,zh,def]=entry.target,cue=rows[entry.at],text=cue.text,start=text.indexOf(word);
   assert.ok(zh&&def&&EPS.range(text,word,start),word);
   const copy=EPS.blank();assert.ok(EPS.put(copy,{bid:'oz',page:0,n:0,index:cue.p,title:'Oz',text,focus:word,start,zh,def},20750,true));
   assert.equal(backup(copy).saved[0].focus,word);
   if(!entry.span)continue;
   const [a,b]=entry.span;assert.ok(a>=0&&b>a+200&&b<=cue.clip.duration*1000+1,word);
   const para=book[0][1][cue.p],pos=para.indexOf(text)+start;
   for(const t of tokenise(word)){
     const group=ctx.ozExpression(para,pos+t.index,t[0].length,'oz');assert.equal(group.term,word);
     assert.deepEqual(ctx.ozSpan(cue.clip,text,start+t.index).range,[a/1000,b/1000]);
   }
   assert.equal(ctx.ozSpan(cue.clip,text,start+word.length),null);
   assert.ok(entry.tip.every(Boolean));assert.ok(EPS.match(word.toUpperCase()+'!',word));
 }
 assert.deepEqual(data.lessons[5].span,[2445,3792]);
});
test('The complete printed sentence follows a tap anywhere, including a short saved excerpt or a change of voice',()=>{
 for(const [meta,original] of [[data,book],[require('../src/chapter.json'),require('../src/classics/pride.json')]]){
   const edition=CP.create(meta,tracks,x=>x);let longest=0;
   for(const [k,line]of original[0][1].entries()){
     const cues=RC.cues(line,edition.table[k]);
     for(const m of tokenise(line)){
       const [left,right]=RC.excerptEdges(line,m.index,m[0].length),x=RC.extract(line,m.index,m[0].length);
       const card={book:meta.book,quote:x.text,offset:x.offset,term:m[0]};
       const anchor=edition.table[k][cues.findIndex(c=>c.start<=m.index&&m.index<c.end)];
       const result=CP.passage(edition,RC,card,anchor.id);
       assert.ok(result&&result.includes(anchor));assert.ok(result.map(v=>v.text).join(' ').includes(line.slice(left,right).trim()));
       const unanchored=CP.passage(edition,RC,card);if(unanchored)assert.deepEqual(unanchored,result);
       assert.equal(CP.passage(edition,RC,{...card,book:'unrelated'}),null);
       assert.equal(CP.passage(edition,RC,card,'unknown'),null);
       longest=Math.max(result.length,longest);
     }
   }
   assert.ok(longest>=4);
 }
});
test('A 7.0 backup opens with 18 fresh gaps while two independent quiz scores and listening positions round trip',()=>{
 const before=EPS.blank();delete before.cyclone;delete before.ozPractice;
 before.chapter={at:6,answers:[1,2,1,0,2,1],round:0,first:4};
 EPS.remember(before,'pride-chapter-1',2,1,0);
 const s=backup(before);assert.deepEqual(s.chapter,before.chapter);assert.deepEqual(s.ozPractice,Array(18).fill(0));assert.equal(s.cyclone,null);
 s.cyclone={at:1,answers:[0,1],round:1,first:5};s.ozPractice[5]=1;s.ozPractice[6]=2;
 EPS.remember(s,'oz-chapter-1',3,1,4);assert.deepEqual(backup(s),s);
 EPS.remember(s,'oz-chapter-1',0,0,0);assert.deepEqual(backup(s).places,before.places);
 for(const invalid of [null,[],Array(19).fill(2),Array(18).fill(4),Array(18).fill('1')])assert.throws(()=>backup({...s,ozPractice:invalid}));
 for(const invalid of [{at:7},{at:5,answers:[]},{first:72},{answers:[-1,0]}])assert.throws(()=>backup({...s,cyclone:{...s.cyclone,...invalid}}));
});
