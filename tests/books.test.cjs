'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const data=require('../src/book-data.cjs')(),bk=require('../src/book-core.js').create(data),D=21500;
const N=[720,1600,3500,4500,5500,8500,4800,6500],ids=bk.catalog.map(b=>b.id);
const pick=(s,id='primary',p={})=>assert.equal(bk.configure(s,id,{...bk.prefs(s,id),...p}),true);
const copy=s=>bk.restore(JSON.parse(JSON.stringify(s)));
function correct(s,r){
 const t=bk.step(r);
 if(t.task==='choose')r.options=true;
 assert.equal(bk.grade(s,r,r.day,t.task,t.k),true);
}
const mark=(s,k,n,i=1)=>{s.memo[k]={f:n-1,l:n-1,n,i,a:1,c:Number(i>0)}};
test('All eight volumes have distinct headwords, pronunciation, Chinese glosses, examples and valid membership',()=>{
 assert.deepEqual(ids,['primary','junior','senior','cet4','cet6','tem8','ielts','toefl']);
 assert.deepEqual(bk.catalog.map(b=>b.count),N);assert.equal(bk.entries.length,12585);
 assert.equal(bk.entries.filter(w=>w.ex).length,1173);
 assert.equal(bk.books.primary.topics.length,36);
 assert.equal(new Set(bk.all).size,bk.entries.length);
 for(const w of bk.entries){
  assert.ok(w.books.length);assert.ok(w.ipa&&!/[0-9]/.test(w.ipa));
  assert.match(w.zh,/[\u4e00-\u9fff]/);assert.doesNotMatch(w.zh,/[<>]|\\n/);
  assert.ok(w.pos);for(const id of w.books)assert.ok(bk.books[id].set.has(w.key));
  if(w.ex){assert.ok(w.ex.toLowerCase().includes(w.key));assert.match(w.tr,/[\u4e00-\u9fff]/)}
 }
 for(const b of bk.catalog){
   assert.equal(b.set.size,b.count);assert.ok(b.words.slice(0,b.id==='primary'?b.count:80).every(k=>bk.index[k].tr));
   const s=bk.fresh();pick(s,b.id,{goal:5});const r=bk.begin(s,b.id,D);
   assert.equal(bk.step(r).k,b.words[0]);assert.equal(r.items.length,5);
   for(let i=0;i<5;i++){correct(s,r);assert.equal(bk.advance(s,r),i===4)}
   assert.equal(bk.plan(s,b.id,D).pending,0);assert.equal(bk.plan(s,b.id,D+1).due.length,5);
   assert.deepEqual(s,copy(s));
 }
});
test('Every identical spelling prompt is disambiguated by a bilingual collocation',()=>{
 const groups=new Map();
 for(const w of bk.entries){
   const key=[w.pos,w.zh,w.en.length].join('|');
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(w);
 }
 assert.equal(bk.entries.filter(w=>w.pair).length,160);
 const matched=[...groups.values()].filter(g=>g.length>1);assert.equal(matched.length,42);
 for(const [a,b] of matched){
   assert.equal(a.pair.other,b.key);assert.equal(b.pair.other,a.key);
   assert.notEqual(a.pair.zh,b.pair.zh);
 }
});
test('A plausible different word earns a disambiguation cue, never an extra grade',()=>{
 const s=bk.fresh();pick(s,'junior',{method:'spell'});
 const r=bk.begin(s,'junior',D);r.items=[{k:'almost',role:'new',task:'spell'}];
 assert.ok(!bk.nudge(r,'almost'));assert.ok(!bk.nudge(r,'weather'));
 assert.equal(bk.nudge(r,' Nearly '),true);
 assert.ok(!bk.nudge(r,'nearly'));assert.ok(r.hint);assert.equal(r.related,'nearly');
 assert.deepEqual(s.memo,{});assert.equal(bk.total(bk.row(s,D)),0);assert.deepEqual(copy(s),s);
 const bad=copy(s);bad.runs.junior.related='invalid';assert.throws(()=>bk.restore(bad));
 assert.ok(bk.grade(s,r,D,'spell','almost'));assert.equal(r.results[0].status,'hint');
 assert.deepEqual(copy(s),s);assert.equal(s.memo.almost.i,0);assert.equal(s.memo.almost.n,D+1);
 bk.advance(s,r);assert.ok(!r.related);correct(s,r);assert.equal(bk.row(s,D).right,0);
 assert.equal(bk.row(s,D).extra,1);assert.equal(bk.row(s,D).fresh,1);assert.deepEqual(copy(s),s);
});
test('Local typo suggestions respect the selected volume, alternate forms, transposition and user text',()=>{
 for(const [bad,w] of [['recieve','receive'],['enviroment','environment'],['acommodation','accommodation'],['coluor','color'],['applle','apple']]){
   assert.equal(bk.suggest(bk.all,bad)[0],w);
 }
 assert.deepEqual(bk.suggest(['apple','pineapple'],'enviroment'),[]);
 for(const v of ['apple','<style>','xxx','学校','time to study','12345','a'.repeat(51)])assert.deepEqual(bk.suggest(bk.all,v),[]);
});
test('Every one of 35,620 in-book prompts yields four different options with exactly one keyed answer',()=>{
 const s=bk.fresh();
 for(const b of bk.catalog){
  pick(s,b.id);const r=bk.begin(s,b.id,D);
  for(const k of b.words){
   r.items[0].k=k;const options=bk.variants(r);
   assert.equal(options.length,4);assert.equal(new Set(options.map(o=>bk.index[o].zh)).size,4);
   assert.equal(options.filter(x=>x===k).length,1);assert.ok(options.every(x=>b.set.has(x)));
  }
 }
});
test('Guided, alphabetical and persistent shuffled order all cover the same set',()=>{
 const s=bk.fresh();
 for(const id of ids){
  pick(s,id,{order:'shuffle',seed:440});const p=bk.prefs(s,id),b=bk.books[id];
  const order=bk.order(id,p);
  assert.deepEqual(order,bk.order(id,bk.prefs(copy(s),id)));assert.deepEqual(order.slice().sort(),b.alpha);
  assert.notDeepEqual(order,b.words);assert.notDeepEqual(order,bk.order(id,{...p,seed:441}));
  assert.deepEqual(bk.order(id,{...p,order:'alpha'}),b.alpha);
 }
 assert.equal(bk.configure(s,'no-book',{}),false);
});
test('A hinted spelling and a miss lead to interleaved correction, never a second daily credit',()=>{
 const s=bk.fresh();pick(s,'cet4',{method:'spell',goal:5});let r=bk.begin(s,'cet4',D);
 r.hint=true;correct(s,r);assert.equal(r.items[3].k,'access');
 assert.equal(s.memo.access.i,0);assert.equal(bk.grade(s,r,D,'spell','access'),false);
 assert.deepEqual(copy(s),s);bk.advance(s,r);
 assert.ok(bk.grade(s,r,D,'spell','mispelt'));bk.advance(s,r);
 while(bk.step(r)){correct(s,r);if(bk.advance(s,r))break}
 const row=bk.row(s,D);assert.equal(row.right,3);assert.equal(row.extra,2);assert.equal(row.fresh,5);
 assert.equal(bk.recap(r).retry,2);assert.equal(bk.counts(s,'',D).weak,2);assert.deepEqual(copy(s),s);
 const original=JSON.stringify(s.memo);
 const extra=bk.drill(s,['access'],D,'spell');correct(s,extra);bk.advance(s,extra);assert.equal(JSON.stringify(s.memo),original);
 const next=bk.begin(s,'cet4',D+1);
 assert.deepEqual(next.items.map(o=>o.role),Array(5).fill('review').concat(Array(5).fill('new')));
 assert.equal(bk.plan(s,'cet4',D+1).pending,5);
});
test('Intervals follow only independent answers, cap at 60, and reset on a lapse',()=>{
 const s=bk.fresh();pick(s);const b=bk.books.primary;s.known=b.words.slice(1);
 let d=D;
 for(const [i,gap] of [1,3,7,14,30,60,60,60].entries()){
   const r=bk.begin(s,b.id,d);assert.equal(r.items.length,1);assert.equal(bk.step(r).task,i===0?'choose':'spell');
   correct(s,r);assert.equal(s.memo.book.n,d+gap);assert.equal(s.memo.book.i,Math.min(i+1,6));
   assert.equal(bk.advance(s,r),true);assert.deepEqual(copy(s),s);assert.equal(bk.begin(s,b.id,d+gap-1),null);
   d+=gap;
 }
 const r=bk.begin(s,b.id,d);assert.ok(bk.grade(s,r,d,'show'));assert.equal(s.memo.book.i,0);assert.equal(s.memo.book.n,d+1);
 assert.deepEqual(copy(s),s);assert.equal(bk.nextStats(s,d).forecast[0],1);
});
test('Shared spelling survives switching volumes, reloading and resuming a paused group',()=>{
 const s=bk.fresh();pick(s,'cet4');
 const a=bk.begin(s,'cet4',D);correct(s,a);bk.advance(s,a);
 const paused=bk.step(a).k;assert.equal(paused,'available');
 pick(s,'cet6',{method:'spell',goal:30,order:'alpha'});assert.ok(bk.books.cet6.set.has('access'));
 assert.equal(bk.plan(s,'cet6',D).sum.learned,1);assert.equal(bk.plan(s,'cet6',D).st.fresh,0);
 assert.ok(!bk.plan(s,'cet6',D).next.includes('access'));
 mark(s,paused,D+1);
 const restored=copy(s);pick(restored,'cet4');
 const r=bk.begin(restored,'cet4',D);assert.equal(bk.step(r).k,'require');
 assert.deepEqual(copy(restored),restored);
 assert.ok(bk.retire(restored,D+1));assert.equal(bk.grade(restored,r,D+1,'show'),false);
 assert.deepEqual(bk.plan(restored,'cet4',D+1).due.sort(),['access','available']);
});
test('Known words pause across all volumes without creating an answer or a success',()=>{
 const s=bk.fresh();pick(s,'cet4');
 const r=bk.begin(s,'cet4',D);assert.ok(bk.grade(s,r,D,'skip'));
 assert.equal(bk.row(s,D).fresh,0);assert.equal(s.memo.access,undefined);
 assert.equal(bk.counts(s,'cet6',D).familiar,1);assert.deepEqual(copy(s),s);
 bk.toggle(s.known,'access');assert.ok(bk.plan(s,'cet4',D).next.includes('access'));
 mark(s,'access',D);bk.toggle(s.known,'access');assert.deepEqual(bk.reviews(s,D),[]);
 bk.toggle(s.known,'access');assert.deepEqual(bk.reviews(s,D),['access']);
});
test('Overdue reviews come first, outside-book reviews have their own saved group',()=>{
 const s=bk.fresh();pick(s,'primary');
 mark(s,'ecosystem',D-4);mark(s,'apple',D-1);mark(s,'dog',D-2);
 const r=bk.begin(s,'primary',D);assert.deepEqual(r.items.slice(0,2).map(t=>t.k),['dog','apple']);
 assert.equal(r.items.length,7);const x=bk.begin(s,'primary',D,'other');assert.equal(bk.step(x).k,'ecosystem');
 correct(s,x);assert.deepEqual(copy(s),s);bk.advance(s,x);assert.equal(s.runs.primary.pos,0);
 assert.equal(bk.row(s,D).reviewRight,1);assert.equal(s.memo.ecosystem.n,D+3);
});
test('Offline search is case insensitive, supports Chinese and available conjugations',()=>{
 assert.equal(bk.search(bk.all,'  AcCEss ')[0],'access');
 assert.ok(bk.search(bk.all,'苹果').includes('apple'));
 assert.ok(bk.search(bk.all,'wrote').includes('write'));
 assert.ok(bk.search(bk.all,'保护').includes('protect'));
 const s=bk.fresh();bk.toggle(s.stars,'book');
 assert.deepEqual(bk.filter(s,bk.all,'','stars',D),['book']);
 assert.equal(bk.valid('__proto__'),false);
});
test('Search and suggestions stay local for untrusted queries',()=>{
 for(const term of ['https://example.invalid','<script>', 'query?token=value']){
  assert.ok(bk.search(bk.all,term).every(k=>bk.valid(k)));
  assert.ok(bk.suggest(bk.all,term).every(k=>bk.valid(k)));
 }
});
test('Untrusted backups cannot inject addresses, options, keys, bogus intervals or inconsistent counters',()=>{
 const s=bk.fresh();pick(s,'senior');const r=bk.begin(s,'senior',D);correct(s,r);
 for(const m of [x=>x.version=99,x=>x.active='toString',x=>x.plans.senior.goal=999,
   x=>x.plans.senior.method='action()',x=>x.memo.challenge.i=99,x=>x.memo.challenge.n=1,
   x=>x.runs.senior.items[0].k='<svg>',x=>x.runs.senior.seed=-1,x=>x.runs.senior.results[0].status='unknown',
   x=>x.days[D].senior.fresh=-1,x=>x.days[D].senior.right=6,x=>x.stars=['apple','apple'],x=>x.known=['__proto__']]){
   const next=JSON.parse(JSON.stringify(s));m(next);assert.throws(()=>bk.restore(next));
 }
 assert.deepEqual(copy(s),s);
});
test('Common inflections and alternative spellings resolve to a single scheduled headword',()=>{
 const index=bk.index;
 for(const [query,base] of Object.entries({
   BOOKS:'book',children:'child',studies:'study',cities:'city',tomatoes:'tomato',wives:'wife',indices:'index',went:'go',spoke:'speak',ran:'run',gotten:'get',gave:'give',reading:'read',saw:'see',led:'lead',lay:'lie',written:'write',swam:'swim',begun:'begin',wound:'wind',teeth:'tooth',lied:'lie',happiest:'happy',bought:'buy',geese:'goose',phenomena:'phenomenon',better:'good',criteria:'criterion',took:'take',had:'have'
 }))assert.ok(bk.search(bk.all,query).slice(0,6).includes(base),'lookup '+query+' / '+base);
 assert.equal(bk.search(bk.all,'大学')[0],'university');
 assert.equal(bk.search(bk.all,'“RESUME”')[0],'resume');
 assert.equal(bk.search(bk.all,'苹果')[0],'apple');
 assert.ok(!bk.valid('books')&&!bk.valid('cities'));
 assert.equal(index.record.ipa,'ˈrekərd');assert.equal(index.record.reading.sound,'rɪˈkɔːrd');
 for(const [w,x] of Object.entries({apple:'ˈæpəl',read:'riːd',study:'ˈstʌdi',cut:'kʌt',windy:'ˈwɪndi',tomato:'təˈmeɪtoʊ',access:'ˈækses',use:'juːz',run:'rʌn',refuse:'rɪˈfjuːz',permit:'pərˈmɪt',doctor:'ˈdɑːktər',conduct:'kənˈdʌkt'}))assert.equal(index[w].ipa,x,w);
 for(const entry of bk.entries){
   assert.doesNotMatch(entry.ipa,/ˈ.*ˈ|[<>]/);
   if(entry.reading)assert.ok(entry.reading.gloss&&entry.reading.tag&&entry.reading.sound);
   if(entry.alt){
     assert.ok(!bk.valid(entry.alt));assert.equal(bk.search(bk.all,entry.alt)[0],entry.key);
     const s=bk.fresh(),id=entry.books[0];pick(s,id,{method:'spell',goal:5});const r=bk.begin(s,id,D);
     r.items=[{k:entry.key,role:'new',task:'spell'}];assert.ok(bk.grade(s,r,D,'spell',entry.alt.toUpperCase()));
     assert.equal(s.memo[entry.key].i,1);assert.equal(Object.keys(s.memo).length,1);assert.deepEqual(copy(s),s);
   }
 }
 assert.ok(bk.entries.filter(x=>x.reading).length>=72);assert.ok(bk.entries.filter(x=>x.alt).length>=108);
});
test('A two-option cue is always answerable and never counts as independent recall',()=>{
 const s=bk.fresh();
 for(const b of bk.catalog){
   pick(s,b.id);const r=bk.begin(s,b.id,D);r.hint=true;r.options=true;
   for(const k of b.words){
     r.items[0].k=k;const v=bk.variants(r);assert.equal(v.length,2);assert.equal(v.filter(x=>x===k).length,1);
     assert.equal(new Set(v.map(x=>bk.index[x].zh)).size,2);
   }
   r.items[0].k=b.words[0];correct(s,r);const m=s.memo[b.words[0]];
   assert.equal(r.results[0].status,'hint');assert.equal(m.i,0);assert.equal(m.c,0);assert.equal(m.n,D+1);
   assert.equal(r.items[3].role,'retry');assert.deepEqual(copy(s),s);
 }
});
test('Answer consistency and the current task are checked before a backup can be restored',()=>{
 const s=bk.fresh();pick(s,'primary');const r=bk.begin(s,'primary',D);correct(s,r);
 for (const edit of [
   a=>a.results[0].value='apple',
   a=>a.results[0].status='miss',
   a=>a.results[0].status='shown',
   a=>a.draft='file',
   a=>a.items[0].task='spell'
 ]){
   const candidate=copy(s);edit(candidate.runs.primary);assert.throws(()=>bk.restore(candidate));
 }
});
test('Every single headword can carry a schedule and bookmark below a 2 MiB compact JSON budget',()=>{
 const s=bk.fresh();for(const id of ids)pick(s,id);
 for(const k of bk.all){mark(s,k,D);s.stars.push(k)}
 for(let i=0;i<365;i++)s.days[D-i]={primary:bk.row(s,-1)};
 const bytes=Buffer.byteLength(JSON.stringify(s));assert.ok(bytes<2*1024*1024);
 assert.equal(bk.counts(copy(s),'',D).review,12585);
});
test('A complete 365-day sequence is repeatable after serialization with reviews outside the daily new limit',()=>{
 let s=bk.fresh();pick(s,'primary',{goal:10});
 for(let d=D;d<D+365;d++){
   let r,cycle=0;
   while((r=bk.begin(s,'primary',d))){
     assert.ok(++cycle<250);assert.ok(r.items.length<=10);
     while(bk.step(r)){correct(s,r);if(bk.advance(s,r))break}
   }
   assert.ok(bk.row(s,d).fresh<=10);
   if(d%15===0)s=copy(s);
 }
 const v=bk.nextStats(s,D+364);
 assert.equal(v.sum.learned,720);assert.equal(v.sum.stable,720);assert.equal(v.sum.left,bk.all.length-720);assert.equal(bk.counts(s,'primary',D+364).left,0);
 assert.deepEqual(copy(s),s);
});
