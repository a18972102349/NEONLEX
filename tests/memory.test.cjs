'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const tests=[];
const check=(name,b)=>{b();tests.push(name);console.log('PASS ',name)};
const M=require('../src/memory.js'),scenes=require('../src/scenes.js');
const read=k=>fs.readFileSync(path.join(__dirname,'../src',k),'utf8');
const words=M.parseWords(read('words.txt'),read('transfer.txt')),ids=words.map(w=>w.id);
const today=M.day(new Date(2026,2,8)),pick=words.slice(0,4);
const fresh=()=>M.blank();
const restore=s=>M.restore(JSON.parse(JSON.stringify(s)),words,scenes);
const plan=(s,d=today)=>M.plan(s,d,scenes,words);
function complete(s,run,wrong='',hint='',loopCheck=false){
 let guard=0;
 while(run.idx<run.queue.length){
   const task=run.queue[run.idx];
   if(task.type!=='learn'){
    if(hint===task.id&&task.type==='gap')run.hinted=true;
    const answer=task.id!==wrong||task.type!=='gap';
    const res=M.answer(s,run,run.day,answer,task.type==='choose'?task.id:'');
    assert.ok(res);
    assert.equal(M.answer(s,run,run.day,true),null);
    if(loopCheck){s.session=run;assert.deepEqual(restore(s).session,run)}
   }
   M.advance(run);
   assert.ok(++guard<100);
 }
 s.session=null;
}
check('24 lessons, 144 turns, 192 distinct senses and 768 contexts',()=>{
 assert.equal(scenes.length,24);assert.equal(words.length,192);assert.equal(new Set(ids).size,192);
 const contexts=new Set();
 for(const sc of scenes){
  assert.equal(sc.dialogue.length,6);assert.equal(sc.options.length,3);assert.ok(sc.options[sc.key]);assert.ok(sc.model&&sc.task&&sc.why);
  assert.equal(words.filter(w=>w.scene===sc.id).length,8);
 }
 for(const w of words){
  assert.ok(w.ipa&&w.tr&&w.zh&&w.note&&w.pos);
  assert.ok(w.ex.toLowerCase().includes(w.en));contexts.add(w.ex.toLowerCase());
  for(const ctx of [w,w.transfer,w.checkpoint]){
   assert.equal(ctx.gap.split('_').length,2);assert.ok(ctx.gtr);
   assert.ok(!new RegExp('\\b'+w.en+'\\b','i').test(ctx.gap),w.id+' leaked in gap');
   contexts.add(ctx.gap.replace('_',w.en).toLowerCase());
  }
 }
 assert.equal(contexts.size,768);
});
check('Same form in separate senses has separate IDs',()=>{
 const w=words.filter(w=>w.en==='change'),s=fresh();
 assert.equal(w.length,2);M.applySchedule(s,w[0].id,today,true);assert.equal(s.memo[w[1].id],undefined);
});
check('Normalize case, whitespace, apostrophes, British spelling and punctuation',()=>{
 assert.ok(M.accepts(words[0],' TO  go! '));
 assert.ok(M.accepts(words.find(w=>w.en==="that's all"),'That’s all.'));
 assert.ok(M.accepts(words.find(w=>w.en==='one-way'),'one way'));
 assert.ok(M.accepts(words.find(w=>w.en==='afterward'),'afterwards'));
 assert.ok(!M.accepts(words[0],'Too go'));
});
check('5, 10 and 15 minute budgets are 4, 8, 12 words',()=>{
 const s=fresh();for(const m of [5,10,15]){s.prefs.minutes=m;assert.equal(plan(s).picks.length,m*.8)}
});
check('Priority setting changes new material without displacing due work',()=>{
 const s=fresh();s.prefs.group='职场';assert.equal(plan(s).fresh[0].scene,'desk');s.prefs.priority='air';
 M.applySchedule(s,ids[0],today,true);
 const p=plan(s,today+1);assert.equal(p.picks[0].id,ids[0]);assert.equal(p.picks[1].scene,'air');
});
check('First quiz follows four presentations; choices unique, same-sense ambiguity excluded',()=>{
 const s=fresh();for(const sc of scenes){
 const r=M.begin(s,today,words.filter(w=>w.scene===sc.id),words);
 assert.deepEqual(r.queue.slice(0,4).map(t=>t.type),Array(4).fill('learn'));
 for(const a of r.queue.filter(t=>t.type==='choose')){
   assert.equal(new Set(a.choices).size,4);assert.ok(a.choices.includes(a.id));
   assert.equal(new Set(a.choices.map(id=>words.find(w=>w.id===id).en)).size,4);
 }
 }
});
check('A hint and an error each generate a retry, never a second first result',()=>{
 const s=fresh(),r=M.begin(s,today,pick,words);
 complete(s,r,ids[0],ids[1],true);
 assert.equal(r.queue.length,14);assert.equal(r.queue[11].type,'retry');
 assert.equal(M.stats(s,today).produced,2);assert.equal(M.stats(s,today).produce,4);
 assert.equal(M.stats(s,today).extra,2);assert.equal(M.stats(s,today).recognized,4);
 assert.equal(s.memo[ids[0]].stage,0);assert.equal(s.memo[ids[1]].stage,0);
 assert.equal(M.summary(r).success,2);assert.equal(M.summary(r).missed.length,2);
});
check('No schedule from reading, multiple choice or duplicate submissions',()=>{
 const s=fresh(),r=M.begin(s,today,[words[0]],words);M.advance(r);
 M.answer(s,r,today,true);assert.equal(M.answer(s,r,today,false),null);assert.equal(Object.keys(s.memo).length,0);
 assert.equal(M.stats(s,today).recognized,1);M.advance(r);assert.equal(M.advance(r),false);
});
check('Early drills and self-ratings cannot inflate delayed retention',()=>{
 const s=fresh();M.applySchedule(s,ids[0],today,true);const before=JSON.stringify(s.memo);
 for (const type of ['listen','build','speak','gap'])complete(s,M.drill(s,today,pick,type,'drill'));
 complete(s,M.begin(s,today,[words[0]],words));assert.equal(JSON.stringify(s.memo),before);assert.equal(M.stats(s,today).delay,0);
});
check('1, 3, 7, 14, 30, 60 day schedule and cap; lapse resets to one day',()=>{
 const s=fresh();let d=today;
 for(const n of [1,3,7,14,30,60,60]){
   const due=M.applySchedule(s,ids[0],d,true);assert.equal(due-d,n);assert.equal(M.applySchedule(s,ids[0],d,false),null);d=due;
 }
 assert.equal(M.applySchedule(s,ids[0],d,false),d+1);assert.equal(s.memo[ids[0]].stage,0);
});
check('Next-day review hides yesterday’s sentence, then rotates',()=>{
 const s=fresh();complete(s,M.begin(s,today,pick,words));
 const r=M.begin(s,today+1,pick,words);
 assert.equal(r.queue.length,4);assert.equal(M.promptFor(words[0],r.queue[0]).gap,words[0].transfer.gap);
 complete(s,r,'',ids[0],true);
 assert.equal(M.stats(s,today+1).delayed,3);assert.equal(M.stats(s,today+1).delay,4);
 assert.equal(M.progress(s,today+1).delayed,3);
 const again=M.begin(s,today+2,[words[0]],words);assert.equal(M.promptFor(words[0],again.queue[0]).gap,words[0].gap);
});
check('Backlog limits daily volume and sorts oldest first',()=>{
 const s=fresh();s.prefs.minutes=5;pick.forEach(w=>M.applySchedule(s,w.id,today,true));
 M.applySchedule(s,ids[7],today-10,false);const p=plan(s,today+5);
 assert.equal(p.review.length,4);assert.equal(p.fresh.length,0);assert.equal(p.picks[0].id,ids[7]);
});
check('Calendar boundaries across a year, leap day and daylight-saving day',()=>{
 assert.equal(M.day(new Date(2027,0,1,0,1))-M.day(new Date(2026,11,31,23,59)),1);
 assert.equal(M.day(new Date(2028,2,1))-M.day(new Date(2028,1,28)),2);
 assert.equal(M.day(new Date(2026,2,9))-M.day(new Date(2026,2,8)),1);
});
check('Stale queued submissions do not affect scores',()=>{
 const s=fresh(),r=M.drill(s,today,pick,'gap','自由练习');assert.equal(M.answer(s,r,today+1,true),null);
 assert.equal(Object.keys(s.days).length,0);
});
check('Empty state and zero data contain no fabricated results',()=>{
 const s=fresh();assert.deepEqual(restore(s),s);assert.equal(M.progress(s,today).days,0);assert.equal(M.progress(s,today).delay,0);assert.equal(Object.keys(s.days).length,0);
});
check('Custom words validate boundaries and generate masked prompts',()=>{
 const w=M.makeCustom('mine_abc','take a break','休息一下','We can take a break.','我们可以休息一下。');
 assert.equal(w.gap,'We can _.');assert.throws(()=>M.makeCustom('mine_abc','ice','冰','It is nice.'));
 assert.throws(()=>M.makeCustom('mine_abc','no','不','No, no.'));
 assert.throws(()=>M.makeCustom('mine_abc','<html>','词条',''));const s=fresh();s.custom=[w];s.stars=[w.id];assert.deepEqual(restore(s),s);
});
check('Corrupt and unsupported backup structures are rejected',()=>{
 assert.throws(()=>restore({}));const s=fresh();s.stars=['__proto__'];assert.throws(()=>restore(s));
 const t=fresh();t.prefs.minutes=999;assert.throws(()=>restore(t));const u=fresh();u.memo.hacked={};assert.throws(()=>restore(u));
});
check('365-day simulated use: budget held, all items scheduled, reversible snapshot',()=>{
 const s=fresh();
 for(let i=0;i<365;i++){
   const p=plan(s,today+i);assert.ok(p.picks.length<=8);
   if(!p.picks.length)continue;
   complete(s,M.begin(s,today+i,p.picks,words),i%5===0?p.picks[0].id:'');
   const st=M.stats(s,today+i);assert.ok(st.produced<=st.produce);assert.ok(st.delayed<=st.delay);
 }
 assert.deepEqual(restore(s),s);assert.equal(Object.keys(s.memo).length,192);
 assert.equal(plan(s,today+365).unseen.length,0);
});
check('Deleting a custom entry clears content and leaves anonymous totals restorable',()=>{
 const s=fresh(),w=M.makeCustom('mine_a12','take care','当心');
 s.custom.push(w);s.stars.push(w.id);s.prefs.priority='mine';
 complete(s,M.begin(s,today,[w],words.concat(w)));s.session=M.begin(s,today+1,[w],words.concat(w));
 assert.equal(M.detachCustom(s,w.id),true);assert.equal(s.session,null);assert.equal(s.prefs.priority,'');
 assert.equal(s.custom.length,0);assert.ok(!JSON.stringify(s).includes('take care'));assert.equal(M.stats(s,today).produce,1);
 assert.deepEqual(restore(s),s);assert.throws(()=>M.detachCustom(s,words[0].id));
});
check('Repeated lesson cannot inflate same-day recognition',()=>{
 const s=fresh();complete(s,M.begin(s,today,pick,words));complete(s,M.begin(s,today,pick,words));
 assert.equal(M.stats(s,today).recognize,4);assert.equal(M.stats(s,today).produce,4);
});
console.log(tests.length+' verification groups completed.');
