'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8');
const M=require('../src/memory.js'),scenes=require('../src/scenes.js'),words=M.parseWords(read('words.txt'),read('transfer.txt'));
const today=M.day(new Date(2027,0,4)),s0=()=>M.blank(),w=words[0],id=w.id;
const restore=s=>M.restore(JSON.parse(JSON.stringify(s)),words,scenes);
const all=words.map(w=>w.id),tests=[];
const test=(name,fn)=>{fn();tests.push(name);console.log('PASS '+name)};
function one(s,day,ok=true,withHint=false){
 const r=M.begin(s,day,[w],words);
 while(r.queue[r.idx].type!=='gap'){
  const a=r.queue[r.idx];if(a.type!=='learn')M.answer(s,r,day,true,id);
  M.advance(r);
 }
 s.session=r;r.hinted=withHint;
 const a=r.queue[r.idx],result=M.answer(s,r,day,ok);
 assert.deepEqual(restore(s),s);
 s.session=null;
 return {a,result};
}
test('Migrate v1 progress, paused first result, bookmark and custom history without changing due dates',()=>{
 const s=s0();one(s,today,false);s.stars=[id];s.bookmarks=['cafe'];s.custom=[M.makeCustom('mine_uniq','take care','当心')];
 s.session=M.begin(s,today+1,[w],words);s.session.hinted=true;
 const old=JSON.parse(JSON.stringify(s));old.v=1;
 delete old.roles;delete old.faults;delete old.prefs.theme;delete old.prefs.strategy;delete old.prefs.voice;
 for(const d of Object.values(old.days))for(const name of ['turns','spoken','probe','probed'])delete d[name];
 const migrated=restore(old);assert.deepEqual(migrated,s);assert.deepEqual(migrated.memo,s.memo);
 assert.equal(migrated.session.hinted,true);assert.equal(migrated.faults[id].gap,today);
});
test('New contexts are withheld until the first due recall at least seven days after acquisition',()=>{
 const s=s0();const a=one(s,today),b=one(s,today+1),c=one(s,today+4);
 assert.equal(a.result.due,today+1);assert.equal(b.result.due,today+4);assert.equal(c.result.due,today+11);
 assert.notEqual(M.promptFor(w,b.a).gap,w.checkpoint.gap);
 assert.notEqual(M.promptFor(w,c.a).gap,w.checkpoint.gap);
 const extra=M.begin(s,today+7,[w],words).queue.find(x=>x.type==='gap');
 assert.equal(extra.scored,false);assert.notEqual(M.promptFor(w,extra).gap,w.checkpoint.gap);
 const checkpoint=one(s,today+11,true,true);assert.equal(checkpoint.a.variant,2);
 assert.equal(M.promptFor(w,checkpoint.a).gap,w.checkpoint.gap);
 assert.deepEqual(s.memo[id].probe,{day:today+11,success:false});assert.equal(checkpoint.result.due,today+12);
 assert.notEqual(one(s,today+12).a.variant,2);const g=M.progress(s,today+12);
 assert.equal(g.probe,1);assert.equal(g.probed,0);assert.equal(M.progress(s,today+42).probe,0)
});
test('A late return uses one checkpoint, preserves the initial result and cannot double-grade',()=>{
 const s=s0();one(s,today);assert.equal(one(s,today+7).a.variant,2);assert.equal(s.memo[id].probe.success,true);
 const old=JSON.stringify(s.memo);one(s,today+7,false,true);assert.equal(JSON.stringify(s.memo),old);
 assert.equal(M.progress(s,today+7).probed,1);assert.equal(M.progress(s,today+7).probe,1);
});
test('A new-word challenge skips presentation and multiple choice, with the same correction rules',()=>{
 const s=s0();s.prefs.strategy='test';const r=M.begin(s,today,words.slice(0,8),words);
 assert.equal(r.queue.length,8);assert.ok(r.queue.every(x=>x.type==='gap'&&x.scored));
 M.answer(s,r,today,false);assert.equal(r.queue[3].type,'retry');assert.equal(s.memo[id].stage,0);assert.equal(M.stats(s,today).recognize,0);
});
test('Listen, gap, choose, build and shadow errors clear only for the matching skill',()=>{
 const s=s0();const grade=(k,ok)=>{const r=M.drill(s,today,[w],k,'专项','faults',words);M.answer(s,r,today,ok,k==='choose'?id:'');return M.summary(r)};
 for(const k of M.faultTypes){const summary=grade(k,false);assert.equal(summary.graded.length,1);assert.deepEqual(summary.missed,[id])}
 assert.equal(M.faultList(s,words).length,1);assert.equal(Object.keys(s.faults[id]).length,5);assert.deepEqual(restore(s),s);
 for(const k of M.faultTypes){assert.equal(M.faultList(s,words,k).length,1);grade(k,true);assert.equal(M.faultList(s,words,k).length,0)}
 assert.deepEqual(s.faults,{});assert.deepEqual(s.memo,{});
});
test('Same-round retries never remove an error or move a due date',()=>{
 const s=s0();s.prefs.strategy='test';const run=M.begin(s,today,[w],words);
 M.answer(s,run,today,false);M.advance(run);assert.equal(run.queue[run.idx].type,'retry');M.answer(s,run,today,true);
 assert.equal(s.faults[id].gap,today);assert.equal(s.memo[id].stage,0);assert.equal(M.stats(s,today).extra,1);
 one(s,today+1,true);assert.equal(s.faults[id],undefined);assert.equal(s.memo[id].stage,1);
});
test('All 48 speaking roles and partial rehearsals have independent self-reports',()=>{
 const s=s0();for(const sc of scenes)for(const side of [0,1]){
  assert.ok(M.roleResult(s,sc.id,side,2,today));assert.ok(M.roleResult(s,sc.id,side,1,today,1));
 }
 assert.equal(s.roles.length,48);const g=M.progress(s,today);
 assert.equal(g.spoken,144);assert.equal(g.turns,192);assert.equal(g.days,1);assert.equal(g.produce,0);
 assert.equal(M.roleResult(s,'cafe',0,4,today),false);assert.deepEqual(restore(s),s);
});
test('Bilingual batch accepts spreadsheet, pipes and comma pairs and deduplicates by sense',()=>{
 const t=M.makeBatch("to go\t外带，打包\njump\t跳\tI can jump.\t我可以跳。\n Jump | 跳 \njoin,参加，加入\ntake care|注意|Watch out.\nonly English\n|错误",words,100);
 assert.equal(t.items.length,2);assert.equal(t.items[0].gap,'I can _.');assert.equal(t.items[1].zh,'参加，加入');
 assert.equal(t.alerts.length,3);assert.equal(t.repeat,2);assert.deepEqual(t.alerts.map(x=>x.row),[5,6,7]);
 assert.equal(M.makeBatch('hello|你好\nhi|嗨',words,1).alerts.length,1);assert.throws(()=>M.makeBatch('a|b\n'.repeat(201),words,1000));
});
test('Custom examples match whole tokens, including punctuation and internal substrings',()=>{
 assert.equal(M.makeCustom('mine_aa','ice','冰','Nice ice!','好冰！').gap,'Nice _!');
 assert.equal(M.makeCustom('mine_ab',"don't","不要","Please don’t run.").gap,'Please _ run.');
 assert.equal(M.makeCustom('mine_ac','to','到','Today we go to the fair.').gap,'Today we go _ the fair.');
 assert.throws(()=>M.makeCustom('mine_ad','it','它','It was it.'));
});
test('Dictation requires the spoken target while cloze accepts selected alternatives',()=>{
 const bill=words.find(w=>w.en==='bill');
 assert.ok(M.accepts(bill,'check'));assert.ok(!M.accepts(bill,'check',true));assert.ok(M.accepts(bill,'BILL!',true));
 const diff=M.spellDiff({en:'receipt'},'reciept');
 assert.deepEqual(diff.old.filter(z=>z[1]).map(z=>z[0]),diff.target.filter(z=>z[1]).map(z=>z[0]));
 assert.equal(diff.target.filter(z=>!z[1]).length,1)
});
test('Validation rejects bad alternatives, role values, counters, dates and preferences',()=>{
 const s=s0();one(s,today);one(s,today+8);const bad=fn=>{const value=restore(s);fn(value);assert.throws(()=>restore(value))};
 bad(x=>x.prefs.strategy='unknown');bad(x=>x.prefs.theme='blank');bad(x=>x.roles=['cafe|2']);
 bad(x=>x.faults[id]={read:today});bad(x=>x.faults.fake={speak:today});bad(x=>x.memo[id].probe.day=today+6);bad(x=>x.days[today].probed=1);bad(x=>x.v=5);
});
test('A year of mixed practice preserves statistics and can be restored after every week',()=>{
 let s=s0(),trials=0;
 for(let day=0;day<365;day++){
   const now=today+day;s.prefs.strategy=day%2?'test':'guided';s.prefs.minutes=[5,10,15][day%3];
   const p=M.plan(s,now,scenes,words),r=M.begin(s,now,p.picks,words);s.session=r;
   if(p.picks.length)while(r.idx<r.queue.length){
    const t=r.queue[r.idx];if(t.type!=='learn'){M.answer(s,r,now,++trials%11!==0,t.type==='choose'?t.id:'')}
    M.advance(r);
   }
   s.session=null;if(day%7===0){const round=restore(s);assert.deepEqual(round,s);s=round}
 }
 const m=Object.values(s.memo),g=M.progress(s,today+364,365);
 assert.equal(m.length,words.length);assert.equal(g.probe,m.filter(x=>x.probe).length);
 assert.equal(g.probed,m.filter(x=>x.probe?.success).length);assert.ok(g.probe>100);assert.deepEqual(restore(s),s);
});
test('All 216 alternate prompts and 24 originals work in Chinese, English and saved state',()=>{
 const data=read('patterns.txt'),sets=M.parsePatterns(data,scenes),keySet=new Set(),eng=new Set(),zh=new Set();
 const s=s0();
 for(const sc of scenes){
   const pattern=sets[sc.id];
   assert.equal(pattern.columns.length,2);
   assert.deepEqual(M.phrase(sc,sets),{zh:sc.task,tr:sc.translation,en:sc.model,note:sc.focus,key:sc.id+'|base'});
   assert.ok(sc.translation&&sc.translation!==sc.task,sc.id);
   s.phrases.push(sc.id+'|base');
   for(let i=0;i<9;i++){
     const a=M.phrase(sc,sets,i),pos=[Math.floor(i/3),i%3];
     assert.equal(a.key,sc.id+'|'+i);assert.notEqual(a.zh,a.tr);assert.doesNotMatch(a.en+a.zh+a.tr,/[{}|]|undefined| {2,}/);
     for(let j=0;j<2;j++){
       const [ch,en]=pattern.columns[j].options[pos[j]];
       assert.ok(a.en.includes(en)&&a.zh.includes(ch)&&a.tr.includes(ch),a.key);
     }
     keySet.add(a.key);eng.add(a.en);zh.add(a.zh);s.phrases.push(a.key);
   }
 }
 assert.equal(keySet.size,216);assert.equal(eng.size,216);assert.equal(zh.size,216);
 assert.equal(s.phrases.length,240);assert.deepEqual(restore(s).phrases,s.phrases);
 for(const k of [['cafe|9'],['cafe|undefined'],['x|1'],['cafe|base','cafe|base']])assert.throws(()=>restore({...s,phrases:k}));
 assert.throws(()=>M.parsePatterns(data+'\n'+data.split('\n')[0],scenes));
 assert.throws(()=>M.parsePatterns(data.slice(data.indexOf('\n')+1),scenes));
});
test('The spelling aid can reconstruct all entries and supplies two distractors, punctuation and spaces',()=>{
 for(const w of words.concat([{en:"I'm"},{en:'twenty-four'},{en:"apple pie"}])){
   for(const seed of [1,111,365,76324]){
    const tray=M.tilesFor(w,seed),order=[];
    assert.ok(tray,w.en);assert.equal(tray.tiles.length,tray.length+2);
    for(const c of w.en.toLowerCase().match(/[a-z]/g)){
     const ix=tray.tiles.findIndex((x,k)=>x===c&&!order.includes(k));assert.notEqual(ix,-1);
     order.push(ix);
    }
    assert.equal(M.tileAnswer(tray,order),w.en.toLowerCase());
    assert.equal(M.tileAnswer(tray,order.slice(1)),'');
    if(order.length>1)assert.equal(M.tileAnswer(tray,order.map(()=>0)),'');
    assert.equal(M.tileAnswer(tray,order.map(()=>-1)),'');
   }
 }
 assert.equal(M.tilesFor({en:'0123'},23),null);assert.equal(M.tilesFor({en:'y'.repeat(25)},23),null);
});
test('All course samples match their domain and target, including 256 possible binary score patterns',()=>{
 const S=require('../src/placement.js');
 assert.equal(Object.keys(S.sets).length,4);
 for(const [group,list] of Object.entries(S.sets)){
  assert.equal(list.length,6);assert.equal(list.filter(q=>q.type==='spell').length,3);
  assert.equal(S.result(group,[],scenes,words,{}),null);
  for(const item of list){
    const sc=scenes.find(s=>s.id===item.scene);assert.equal(sc.group,group);
    if(item.type==='spell'){
      assert.ok(words.some(w=>w.scene===sc.id&&w.en===item.key),item.key);
      assert.equal(item.line.split('_').length,2);assert.ok(S.correct(item,' '+item.key.toUpperCase()+'。'));
    }else{
      assert.equal(item.options.length,3);assert.equal(new Set(item.options).size,3);
      assert.ok(item.options[item.key]);
    }
    assert.ok(S.correct(item,item.key));assert.equal(S.correct(item,null),false);
  }
  for(let mask=0;mask<64;mask++){
    const truth=list.map((q,k)=>!!(mask&(1<<k))),answers=list.map((item,i)=>truth[i]?item.key:null);
    const r=S.result(group,answers,scenes,words,{});
    assert.equal(r.spell+r.read,truth.filter(Boolean).length);assert.deepEqual(r.scores,truth);
    assert.equal(r.strategy,mask===63?'test':'guided');assert.equal(r.complete,false);
    if(mask!==63)assert.equal(r.scene,list[truth.indexOf(false)].scene);
    const partial=Object.fromEntries(words.filter(w=>w.scene===r.scene).map(w=>[w.id,{stage:1}]));
    assert.notEqual(S.result(group,answers,scenes,words,partial).scene,r.scene);
    const done=Object.fromEntries(words.map(w=>[w.id,{stage:1}]));
    assert.equal(S.result(group,answers,scenes,words,done).complete,true);
  }
 }
});
test('Spelling, changed meaning and context-sensitive wording are distinguished',()=>{
 const of=en=>words.find(w=>w.en===en);
 for(const [en,alt]of [['neighbor','neighbour'],['practice','practise'],['racket','racquet'],['homemade','home-made']]){
  assert.equal(M.matchWord(of(en),alt,true),'target');
 }
 assert.equal(M.matchWord(of('afterward'),'afterwards',false),'target');
 assert.equal(M.matchWord(of('afterward'),'afterwards',true),'');
 assert.equal(M.matchWord(of('direct'),'nonstop'),'near');assert.equal(M.matchWord(of('bill'),'check'),'other');
 assert.equal(M.matchWord(of('bunch'),'bouquet'),'other');
 assert.equal(M.matchWord(M.promptFor(of('bunch'),{type:'gap',review:true,variant:1}),'bouquet'),'');
 assert.equal(M.matchWord(of('leave out'),'omit'),'other');
 assert.equal(M.matchWord(M.promptFor(of('leave out'),{type:'gap',review:true,variant:2}),'omit'),'');
 assert.equal(M.matchWord(of('change'),'switch'),'');
 assert.equal(M.matchWord(words.find(w=>w.scene==='rail'&&w.en==='change'),'switch'),'other');
 for(const w of words){
   assert.equal(M.matchWord(w,' '+w.en.toUpperCase()+'！',true),'target');
   for(const a of w.alts)assert.ok(['target','other'].includes(M.matchWord(w,a)));
 }
});
test('Broken backup structures and paused queues with mismatched feedback are rejected before restore',()=>{
 const fresh=s0();fresh.prefs.strategy='test';fresh.session=M.begin(fresh,today,[w],words);
 M.answer(fresh,fresh.session,today,false);assert.deepEqual(restore(fresh),fresh);
 for(const change of [s=>s.memo=[],s=>s.days=[],s=>s.memo[id].attempts=0,s=>s.session.results=[],
   s=>s.session.feedback.type='choose',s=>s.session.queue[0].id='bad',s=>s.session.queue[0].type='retry']){
    const clone=JSON.parse(JSON.stringify(fresh));change(clone);assert.throws(()=>restore(clone));
 }
});
console.log(tests.length+' additional feature groups passed.');
