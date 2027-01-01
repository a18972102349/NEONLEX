/* Run directly with Node's test runner. No network, accounts, or user files. */
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=path.resolve(__dirname,'../src'),read=k=>fs.readFileSync(path.join(src,k),'utf8');
const RC=require('../src/reading-core'),RF=require('../src/reading-files').create(RC,()=>pako);
const pako=vm.runInThisContext(read('assets/pako-inflate.txt'));
const press=require('../src/reading-data.cjs')();
const data=require('../src/book-data.cjs')(),BK=require('../src/book-core').create(data);
const M=require('../src/memory'),scenes=require('../src/scenes'),words=M.parseWords(read('words.txt'),read('transfer.txt'));
const talk=require('../src/talk-data.cjs')(words);
const api=Function('TALK','BK',read('lexicon.js').split('const shortForms')[0]+'\nreturn {terms:lexTerms,local:localKey}')(talk,BK);
const rl=require('../src/reading-lex').make(RC,press,RF,api);

const lib=require('../src/story-core'),stories=require('../src/stories.json');
const studio=require('../src/studio-index.json'),timings=require('../src/studio-cues.json');
const [tea,rain]=stories;
const round=s=>lib.restore(JSON.parse(JSON.stringify(s)),stories);
const date=M.day();
test('Each lesson is timed to a distinct performance and every word can be looked up offline',()=>{
 let tokens=0,lines=0,gloss=0,questions=0;
 const refs=new Set();
 for(const e of stories){
   assert.match(e.id,/^[a-z]+$/);
   assert.equal(e.quiz.length,2);
   assert.ok(e.lines[e.gap]);
   assert.ok(e.prompt[0]&&e.prompt[1]);
   for(const [i,x] of e.lines.entries()){
     const key='mini-'+e.id+'-'+i;assert.equal(x.id,key);
     const item=lib.line(e,i);assert.ok(lib.range(item.text,item.focus,item.start),JSON.stringify(item));
     assert.ok(x.cn&&x.target[1]&&x.target[2]);
     const track=studio.tracks.find(r=>r[0]===x.id);
     assert.ok(track&&track[1]===x.en&&track[2]==='story');
     assert.ok(!refs.has(track[3]+'-'+track[4]));refs.add(track[3]+'-'+track[4]);
     const cue=timings[key],seen=new Set();
     let j=0;
     for(const m of x.en.matchAll(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g)){
       const local=rl.lookup(m[0],x.en,m.index,e.id);
       assert.ok(local?.zh&&local.def,key+' '+m[0]);
       if(x.gloss?.[m[0].toLowerCase()]){
         const [pos,zh,en]=x.gloss[m[0].toLowerCase()];
         assert.ok(pos&&zh&&en&&!/[\u4e00-\u9fff]/.test(en));gloss++;
       }
       seen.add(m[0].toLowerCase());
       assert.ok(cue[j]>=0&&(j===0||cue[j]>cue[j-1])&&cue[j]<track[6],key+' '+m[0]+' '+cue[j]);j++;tokens++;
     }
     for(const word of Object.keys(x.gloss||{}))assert.ok(seen.has(word));
     assert.equal(j,cue.length,key);lines++;
   }
   for(const q of e.quiz){
     assert.equal(q.length,11);assert.ok(e.lines[q[0]]);assert.ok(q.slice(1).every(s=>s.trim()));
     assert.equal(new Set([q[3],q[5],q[7]]).size,3);questions++;
   }
 }
 assert.equal(lines,35);assert.equal(tokens,400);assert.equal(questions,14);assert.ok(gloss>=80);
 assert.equal(stories[3].lines[0].gloss.read[4],'read');
 assert.equal(stories[3].lines[2].gloss.read[4],'read|alt');
});
test('Quiz feedback locks a choice, restores mid-story, never replaces the first score',()=>{
 let s=lib.blank();s.last=tea.id;
 assert.ok(!lib.respond(s,tea,1,0,date));
 assert.ok(lib.respond(s,tea,0,2,date));
 assert.ok(!lib.respond(s,tea,0,0,date));
 assert.equal(s.saved[0].i,tea.quiz[0][0]);assert.equal(s.saved.length,1);
 s=round(s);
 assert.ok(lib.respond(s,tea,1,0,date));
 assert.ok(!lib.respond(s,tea,2,2,date));
 assert.ok(lib.respond(s,tea,2,1,date));
 assert.equal(lib.page(s,tea).first,1);
 let p=lib.page(s,tea);
 assert.ok(!lib.complete(p,tea));p.heard=31;assert.ok(lib.complete(p,tea));
 assert.equal(lib.pick(s,stories),rain);assert.equal(s.saved.length,2);
 p.finished=true;lib.restart(p);s=round(s);
 for(let i=0;i<3;i++)assert.ok(lib.respond(s,tea,i,0,date));
 assert.equal(lib.result(lib.page(s,tea)),3);assert.equal(lib.page(s,tea).first,1);
 assert.equal(s.saved.length,2);
 assert.ok(lib.match('Sleep in',' sleep    IN! '));assert.ok(!lib.match('sleep in','sleeping in'));
 assert.ok(lib.match('child’s','child\'s'));assert.ok(!lib.match('in','!'));
});
test('Review schedule grows only after an independent due-day recall, delays a miss by one day',()=>{
 const s=lib.blank(),q=lib.line(tea,0),v=lib.put(s,q,date);
 assert.equal(lib.put(s,q,date),v);assert.deepEqual(lib.due(s,date),[]);
 assert.equal(lib.grade(v,date,true),false);
 for(const gap of [1,3,7,14,30,60,60]){
   const day=v.due;
   assert.deepEqual(lib.due(s,day),[v]);assert.equal(lib.grade(v,day,true),true);
   assert.equal(v.due,day+gap);assert.equal(lib.grade(v,day,true),false);
   assert.equal(lib.grade(v,day+gap-1,true),false);
 }
 const t=v.last+1;assert.equal(lib.grade(v,t,false),true);assert.equal(v.due,t+1);
 assert.equal(v.box,0);assert.ok(!lib.grade(v,t,true));assert.equal(v.due,t+1);
 assert.deepEqual(round(s),s);
});
test('Private notebook round trip cannot inject inherited properties, transcripts or arbitrary source offsets',()=>{
 const s=lib.blank();assert.deepEqual(lib.restore(undefined,stories),s);
 const book={bid:'alice',page:1,n:2,index:3,title:'Alice',focus:'tea',zh:'茶',def:'a drink',start:8,text:'Tea and tea.'};
 const first=lib.put(s,book,date);
 assert.ok(first);assert.equal(lib.put(s,book,date),first);
 assert.equal(lib.put(s,{...book,start:0},date),null);
 assert.ok(lib.put(s,{...book,start:0,focus:'Tea'},date));assert.equal(s.saved.length,2);
 lib.put(s,lib.line(rain,2),date);s.saved[0].text='incorrect quote';s.saved[0].url='https://invalid.local/';
 const clean=round(s);
 assert.equal(clean.saved[0].text,rain.lines[2].en);assert.ok(!('url' in clean.saved[0]));
 for(const change of [x=>x.log=JSON.parse('{"__proto__":{}}'),x=>x.saved[0].sid='__proto__',x=>x.saved[0].box=120,x=>x.saved[0].i=-1,x=>x.saved[1].start=2,x=>x.saved[1].bid='../../x',x=>x.saved[2].text='z'.repeat(3000),x=>x.saved[1].id=x.saved[0].id,x=>x.mode='debug',x=>x.rate=0,x=>x.version=999]){
   const data=structuredClone(clean);change(data);assert.throws(()=>round(data),/Invalid listening notebook/);
 }
 assert.ok(!lib.range('sleeping','sleep',0));assert.ok(lib.range('“sleep!”','sleep',1));
});
test('A narrated position resumes only on the same page at the same character offset',()=>{
 const s=lib.blank(),rows=[{start:0},{start:10}];
 lib.remember(s,'alice',8,1,10);assert.equal(lib.position(round(s),'alice',8,rows),1);
 assert.equal(lib.position(s,'alice',9,rows),0);assert.equal(lib.position(s,'alice',8,[{},{}]),0);
 lib.remember(s,'alice',8,0,0);assert.equal(s.places.length,0);
 for(let i=0;i<100;i++)lib.remember(s,'book'+i,3,4,30);
 assert.equal(round(s).places.length,80);
});

test('First chapter restores all paragraphs in the original order, including dialogue attributions',()=>{
 const meta=require('../src/chapter.json'),srcBook=require('../src/classics/pride.json');
 const pieces=new Map(studio.tracks.map(([id,text,kind,p,start,n,ms])=>[id,{text,duration:ms/1000,kind}]));
 const chapter=require('../src/chapter-core').create(meta,pieces,txt=>txt);
 const pages=RC.paginate(srcBook).pages.filter(x=>x.chapter===meta.index);
 const lines=pages.flatMap(x=>x.lines);
 assert.deepEqual(lines,srcBook[meta.index][1]);
 assert.equal(chapter.table.length,34);
 const parts=lines.flatMap((text,i)=>{
   const cues=chapter.get(text);
   assert.equal(cues.map(x=>x.text).join(' '),text);
   const spans=RC.cues(text,cues);assert.equal(spans.length,cues.length);
   for(const [j,x] of cues.entries()){
     assert.equal(x.p,i);assert.equal(x.clip.kind,'cast');assert.ok(x.clip.duration>0);
     assert.ok(timings[x.id]?.length>0);
     assert.equal(x.text,text.slice(spans[j].start,spans[j].end).trim());
   }
   return cues;
 });
 assert.equal(parts.length,73);assert.ok(chapter.seconds>270&&chapter.seconds<400);
 assert.deepEqual(parts.slice(0,6).map(x=>x.role),['N','N','N','D','N','D']);
 assert.deepEqual(parts.map(x=>x.at),Array.from({length:73},(_,i)=>i));
 assert.deepEqual(new Set(parts.map(x=>x.role)),new Set(['N','D','M']));
 assert.equal(chapter.get('A new passage'),undefined);
 assert.throws(()=>require('../src/chapter-core').create(meta,new Map(),x=>x));
 assert.throws(()=>require('../src/chapter-core').create({...meta,parts:[...meta.parts,meta.parts[0]]},pieces,x=>x));
});
test('Each featured expression has a reviewed playable excerpt',()=>{
 for(const e of stories)for(const line of e.lines){
   const [start,end]=line.span,duration=studio.tracks.find(t=>t[0]===line.id)[6];
   assert.ok(Number.isInteger(start)&&start>=0&&start<duration);
   assert.ok(Number.isInteger(end)&&end<=duration&&(end||duration)-start>=180,line.id);
 }
});
test('An overdue line missed in a story moves to tomorrow exactly once',()=>{
 const s=lib.blank(),q=lib.line(tea,0);
 lib.put(s,q,date-5,true);assert.equal(lib.due(s,date).length,1);
 lib.put(s,q,date,true);lib.put(s,q,date,true);
 assert.equal(s.saved.length,1);assert.equal(s.saved[0].due,date+1);
 assert.equal(lib.due(s,date).length,0);assert.equal(lib.due(s,date+1).length,1);
 lib.remember(s,'pride-chapter-1',1,4,15);
 assert.deepEqual(round(s).places[0],{bid:'pride-chapter-1',page:1,i:4,start:15});
});

test('The first chapter has an offline gloss for every word and distinguishes names and modals',()=>{
 const chapters=require('../src/classics/pride.json');
 const words=chapters[0][1].flatMap(text=>[...text.matchAll(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g)].map(m=>{
   const term=rl.lookup(m[0],text,m.index,'pride');
   assert.ok(term?.zh&&term.def,m[0]);return [m[0],term];
 }));
 assert.equal(words.length,853);
 for(const [word,item] of words){
   if(word==='may')assert.equal(item.pos,'modal');
   if(word==='Long'||word==='Morris')assert.equal(item.pos,'name');
   if(word==='let')assert.match(item.zh,/出租/);
   if(word==='business')assert.match(item.zh,/大事/);
 }
 assert.equal(rl.phrase('he is to take possession',14,10).en,'take possession');
 for(const e of stories)for(const line of e.lines){
   assert.ok(line.tip[0]&&line.tip[1]&&!/[\u4e00-\u9fff]/.test(line.tip[1]));
   if(!line.pair)continue;
   const [id,focus,start]=line.pair,sample=studio.tracks.find(r=>r[0]===id);
   assert.ok(sample&&lib.range(sample[1],focus,start));
 }
});

test('Every scene and comprehension prompt points to the right recording',()=>{
 const data=require('../src/chapter.json'),cast=studio.tracks.filter(x=>x[2]==='cast'&&x[0].startsWith('austen-'));
 assert.equal(data.questions.length,6);assert.equal(data.scenes.length,8);
 for(const [i,[k,zh,en]] of data.scenes.entries()){
   assert.ok(cast[k]&&zh&&en);assert.ok(!i||k>data.scenes[i-1][0]);
 }
 for(const question of data.questions){
   assert.ok(question.options[question.key]&&question.options.length===3);
   assert.ok(question.evidence.includes(question.at)&&question.evidence.every(i=>cast[i]));
 }
});

test('The reading dictionary distinguishes a weak article from the letter A and preserves quoted sentences',()=>{
 const line='Plan A is to read a little every day.';
 assert.equal(RC.article(line,5,'A'),'');assert.equal(RC.article(line,line.indexOf('a little'),'a'),'a little');
 assert.equal(rl.lookup('A',line,5).ipa,'eɪ');assert.equal(rl.lookup('a',line,line.indexOf('a little')).ipa,'ə');
 assert.equal(RC.article('A little note.',0,'A'),'A little note');
 assert.equal(RC.article('A to Z.',0,'A'),'');assert.equal(RC.article('vitamin A is',8,'A'),'');
 assert.equal(RC.article('an orange',0,'an'),'an orange');
 assert.equal(rl.phrase('a little girl',2,6),null);assert.equal(rl.phrase('a little higher',2,6).en,'a little');
 const t='He came home. I told Mr. Smith about Dr. Wells. He sat down.';
 for(const word of ['told','Smith','Wells']){
   const part=RC.extract(t,t.indexOf(word),word.length);
   assert.equal(part.text,'I told Mr. Smith about Dr. Wells.');
   assert.equal(part.text.slice(part.offset,part.offset+word.length),word);
 }
});

test('The preview ranks real due items, excludes known words and preserves exact context and current plan',()=>{
 const volume=require('../src/classics/pride.json'),page=RC.paginate(volume).pages[0],log=BK.fresh();
 const active=BK.catalog.find(x=>x.set.has('truth'));
 assert.ok(active);log.active=active.id;log.memo.truth={n:date,i:2};log.known=['wife'];
 const snap=JSON.stringify(log);
 const candidates=RC.previewTokens(page,'pride',date,BK,log,rl.lookup);
 assert.equal(JSON.stringify(log),snap);assert.equal(candidates[0].key,'truth');
 assert.ok(candidates[0].due&&candidates[0].inBook);
 assert.ok(!candidates.some(x=>x.key==='wife'||['morris','long','bennet'].includes(x.key)));
 assert.equal(new Set(candidates.map(x=>x.key)).size,candidates.length);
 for(const item of candidates){
    const part=RC.extract(page.lines[item.n],item.offset,item.t.length);
    assert.equal(part.text.slice(part.offset,part.offset+item.t.length),item.t);
    assert.ok(item.item.def&&item.item.zh);
 }
 assert.deepEqual(RC.previewTokens({lines:['! ... 10']},'custom',date,BK,log,rl.lookup),[]);
});

test('Chapter progress survives a round trip and rejects invalid answer positions',()=>{
 const s=lib.blank();s.chapter={at:2,answers:[0,1,0],first:null,round:0};
 assert.deepEqual(round(s).chapter,s.chapter);
 for(const invalid of [{at:4},{answers:[0,1,0,2]},{at:7},{first:9},{answers:[0,5,1]},{round:1}]){
   assert.throws(()=>round({...s,chapter:{...s.chapter,...invalid}}));
 }
 s.chapter={at:0,answers:[],first:4,round:1};assert.deepEqual(round(s).chapter,s.chapter);
 const data=require('../src/chapter.json');
 for(const item of data.questions){
   const id=data.parts[item.at][0],text=studio.tracks.find(x=>x[0]===id)[1];
   const [focus,zh,def]=item.target;assert.ok(zh&&def&&lib.range(text,focus,text.indexOf(focus)));
 }
});
