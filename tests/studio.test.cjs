'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {test}=require('node:test'),assert=require('node:assert/strict');
const data=require('../src/book-data.cjs')(),bk=require('../src/book-core.js').create(data);
const {lessons,groups}=require('../src/ear-data.js'),lab=require('../src/listen-core.js');
const api=require('../src/voice-store.js'),packs=require('../src/voice-index.json');
const inventory=require('../src/voice-list.cjs')(),words=require('../src/memory.js').parseWords(...['words.txt','transfer.txt'].map(p=>fs.readFileSync(path.join(__dirname,'../src/',p),'utf8')));
const talk=require('../src/talk-data.cjs')(words);
const blob=p=>fs.readFileSync(path.join(__dirname,'../dist/voice/',p.file));
const known=api.create(packs);
test('Full bilingual dictionary covers every headword, second part of speech, example and gloss',()=>{
 assert.equal(data.definitions.length,12585);
 let second=0;
 for(const w of bk.entries){
   assert.ok(w.def&&w.def.length>=3,w.en);
   assert.equal(Boolean(w.more),Boolean(w.second),w.en);
   if(w.second)second++;
   assert.match(w.usage.en,new RegExp('\\b'+w.en+'\\b','i'));
   assert.match(w.usage.zh,/[\u4e00-\u9fff]/);
   assert.doesNotMatch(w.def+w.second+w.usage.en+w.usage.zh,/[<>]|undefined|lorem ipsum|\bTBD\b/i);
 }
 assert.equal(second,bk.entries.filter(w=>w.more).length);
 assert.ok(second>1800);
 assert.equal(data.nuances.length,200);
 assert.equal(bk.entries.filter(w=>w.nearby||w.pair?.note).length,415);
 for(const [terms,note] of data.nuances){
   for(const k of terms)assert.ok(bk.index[k].pair?.note===note||bk.index[k].nearby?.some(x=>x.note===note),k);
 }
 for(const w of bk.entries)if(w.pair)assert.ok(w.pair.note,w.key);
 assert.equal(talk.filter(x=>!x.supplement).length,132);
 assert.ok(talk.filter(x=>x.supplement).length>=808);
 for(const x of talk)if(x.supplement)assert.ok(!bk.valid(x.key),x.key);
 assert.equal(new Set(talk.map(x=>x.key)).size,talk.length);
 for(const t of talk){assert.ok(t.def&&t.en&&t.ipa&&t.zh&&t.ex&&t.tr,t.key)}
});
test('Regular, irregular and derived forms open the correct dictionary entry',()=>{
 const forms=new Map(talk.flatMap(w=>(w.variants||[]).map(f=>[f,w.key])));
 for(const [x,k] of Object.entries({ponies:'pony',trophies:'trophy',mattresses:'mattress',resetting:'reset',galloped:'gallop',offenders:'offender',skiers:'skier'})){
   assert.equal(forms.get(x),k);
 }
 for(const [x,k] of Object.entries({children:'child',grandchildren:'grandchild',bookshelves:'bookshelf',twenties:'twenty',thirties:'thirty',fenced:'fence',flowered:'flower',paced:'pace',staged:'stage',shaded:'shade',campaigned:'campaign',lined:'line',rearranges:'rearrange',topped:'top',parted:'part',foretold:'foretell',sewn:'sew',treading:'tread',abhorred:'abhor',redrawn:'redraw',untied:'untie',written:'write',underlying:'underlie',rewound:'rewind'})){
   assert.ok(bk.forms(x).includes(k),x);
   assert.ok(bk.search(bk.all,x).slice(0,5).includes(k),x);
 }
 assert.equal(bk.index.grandchild.plural,'grandchildren');
 assert.equal(bk.index.line.forms,'lined/lined/lining/lines');
 assert.equal(bk.index.toe.forms,'toed/toed/toeing/toes');
 for(const w of bk.entries){
   for(const v of [w.plural,...(w.forms||'').split('/')].filter(Boolean))assert.ok(bk.forms(v).includes(w.key),v);
 }
});
test('Listening material, example sentences and learner definitions have a local lookup for each English token',()=>{
 const entries=new Set(talk.flatMap(t=>[t.key,...(t.variants||[])]));
 const rows=[...inventory.filter(x=>!['main','reading','word','target','extraTerm'].includes(x.kind)).map(x=>x.text),
   ...bk.entries.flatMap(w=>[w.def,w.second]).filter(Boolean),...talk.map(x=>x.def),...data.senses.map(x=>x[3])];
 const known=k=>entries.has(k)||bk.forms(k).length;
 const gaps=new Set();let count=0;
 for(const text of rows){
   const clean=bk.normalize(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   for(const t of clean.match(/[a-z]+(?:['-][a-z]+)*/g)||[]){
     count++;
     if(!known(t)&&!(t.endsWith("'s")&&known(t.slice(0,-2))))gaps.add(t);
   }
 }
 assert.ok(count>190000);
 assert.deepEqual([...gaps],[]);
 for(const w of ["can't","won't","don't","wouldn't"])assert.ok(entries.has(w));
 assert.equal(bk.hearingTerms[0],'a');
 assert.deepEqual(bk.index.a.hearing.examples.map(x=>x.sound),['ə','eɪ']);
});
test('Full bilingual contexts are complete sentences and resolve to a spoken source',()=>{
 const scenes=require('../src/scenes.js'),m=require('../src/memory.js');
 const patterns=m.parsePatterns(fs.readFileSync(path.join(__dirname,'../src/patterns.txt'),'utf8'),scenes);
 const bank=require('../src/context-index.js').index(bk,talk,words,scenes,lessons,patterns,m);
 const spoken=new Set(inventory.map(x=>x.key));
 const prosody=require('../src/phonetics.js');
 let longCount=0;
 for(const x of bank.sentences){
   if(x.en.split(/ +/).length>=8){
     longCount++;
     const parts=prosody.groups(x.en).map(g=>g.text);
     assert.ok(parts.length>=2,x.en);
     assert.equal(parts.join(' '),x.en);
     assert.doesNotMatch(parts.join(' / '),/\ba \/ (?:little|few)\b|\bplan \/ A\b/i);
   }
   assert.ok(spoken.has(bk.normalize(x.en)),x.en);
   assert.match(x.zh,/[\u4e00-\u9fff]/);
 }
 assert.equal(longCount,2743);
 const translations=new Map(bank.sentences.map(x=>[x.en,x.zh]));
 assert.equal(translations.get("I'll take care of the cake. Could you help decorate the room?"),'蛋糕我来负责。你能帮忙布置房间吗？');
 assert.equal(translations.get('Could I get a medium lemon tea to go, please?'),'麻烦给我来一杯中杯柠檬茶，打包带走，好吗？');
 assert.equal(data.senses.length,256);assert.equal(bk.senseKeys.length,73);
 for(const k of bk.senseKeys){
   const w=bk.index[k];
   assert.ok(w.senses.length>=2&&w.senses.length<=6,k);
   for(const sense of w.senses){
     assert.ok(spoken.has(bk.normalize(sense.en)),sense.en);
     assert.equal(translations.get(sense.en),sense.zh);
     assert.equal(m.locate(sense.en,sense.focus).length,1,sense.focus);
     assert.equal(m.locate(sense.en,k).length,1,sense.en);
   }
 }
 const noFullSentence=bk.entries.filter(w=>!bank.examples(w.key).length);
 console.log('CONTEXT',bank.sentences.length,'SENTENCES',bk.entries.length-noFullSentence.length,'HEADWORDS');
 assert.deepEqual(noFullSentence.map(w=>w.key),[]);
 for(const w of bk.entries){
   for(const row of bank.examples(w.key))assert.ok(m.locate(row.en,w.key).length,row.en);
   for(let i=0;i<Math.min(bank.examples(w.key).length,5);i++){
     const prompt=bank.cloze(w.key,i);
     assert.ok(prompt.count>=1&&prompt.en.includes('_____'),JSON.stringify(prompt));
     assert.ok(!(bk.normalize(prompt.en).match(/[a-z]+(?:['-][a-z]+)*/g)||[]).includes(w.key),w.key);
     assert.equal((prompt.en.match(/_____/g)||[]).length,prompt.count);
     assert.equal(bk.normalize(prompt.en.replaceAll('_____',w.key)),bk.normalize(prompt.row.en));
   }
 }
});
test('Listening history survives a version 3 import, validates IDs and is independent from word scores',()=>{
 const original=lab.blank(),old=lab.restore(undefined,lessons,talk);
 assert.deepEqual(old,original);
 const sample={...old,done:[0,1],dictated:[1],stars:['a little'],rate:.75,loops:3,side:'listen',examples:false};
 const copy=lab.restore(sample,lessons,talk);assert.deepEqual(copy,sample);
 copy.done.push(2);assert.deepEqual(sample.done,[0,1]);
 for(const patch of [{done:[lessons.length]},{dictated:[-1]},{stars:['<script>']},{stars:['a little','a little']},{rate:2},{loops:6},{side:'wrong'},{last:lessons.length+1},{examples:1}]){
   assert.throws(()=>lab.restore({...sample,...patch},lessons,talk));
 }
});
test('Listening bookmarks survive order changes, match only their own books, and allow direct group access',()=>{
 const prog=lab.blank();
 const pick=(s)=>lab.restore(s,lessons,talk,bk.hearingTerms,bk.catalog);
 const b=bk.books.tem8,terms=b.words.map(k=>bk.index[k]);
 prog.positions.tem8=b.words[8412];
 assert.deepEqual(pick(prog),prog);
 const old={...prog};delete old.positions;assert.deepEqual(pick(old).positions,{});
 for(const positions of [{primary:b.words.find(k=>!bk.books.primary.set.has(k))},{toString:'a'},{tem8:1},[],null]){
   assert.throws(()=>pick({...prog,positions}));
 }
 assert.deepEqual(lab.findListening(terms,'425'),[8480]);
 assert.deepEqual(lab.findListening(terms,'426'),[]);
 assert.deepEqual(lab.findListening(terms,'0'),[]);
 assert.deepEqual(lab.findListening(terms,'',424),[8360,8380,8400,8420,8440,8460,8480]);
 assert.deepEqual(lab.findListening(terms.slice(0,25),'',1),[0,20]);
 assert.equal(lab.findListening(terms,b.words[5905])[0],5905);
 assert.equal(lab.findListening(terms,'a').length,8);
 for(const book of bk.catalog){
   assert.equal(lab.findListening(book.words.map(k=>bk.index[k]),String(Math.ceil(book.words.length/20)))[0],20*(Math.ceil(book.words.length/20)-1));
 }
});
test('A spelling has two independent listening outcomes. Blind review samples distinct terms only',()=>{
 const terms=bk.hearingTerms;
 assert.equal(terms.length,128);assert.equal(new Set(terms).size,128);
 const s=lab.blank(),v3=lab.restore(undefined,lessons,talk,terms);
 const pick=(opts={})=>lab.hearingSet(terms,s,{rand:()=>.75,...opts});
 assert.deepEqual(s,v3);assert.equal(pick().length,5);
 assert.deepEqual(pick({onlyMiss:true}),[]);
 const old={...s};delete old.heard;delete old.missed;
 assert.deepEqual(lab.restore(old,lessons,talk,terms),s);
 lab.heardAnswer(s,'read~1',false);lab.heardAnswer(s,'read~0',false);
 lab.heardAnswer(s,'live~0',false);lab.heardAnswer(s,'close~1',false);
 assert.deepEqual(pick({onlyMiss:true}),['read~1','live~0','close~1']);
 assert.deepEqual(pick().slice(0,2),['read~1','live~0']);
 assert.equal(pick({first:'refuse'})[0],'refuse~1');
 assert.equal(pick().filter(t=>s.missed.includes(t)).length,2);
 lab.heardAnswer(s,'read~1',true);
 assert.deepEqual(s.heard,['read~1']);assert.equal(pick({onlyMiss:true})[0],'read~0');
 assert.deepEqual(lab.restore(s,lessons,talk,terms),s);
 assert.throws(()=>lab.restore({...s,missed:s.heard},lessons,talk,terms));
 for(const id of ['fake~0','__proto__~0','read~9','<script>','read','read~0~1',null]){
   assert.throws(()=>lab.restore({...s,heard:[id]},lessons,talk,terms));
 }
 for(const term of terms)for(const n of [0,1])lab.heardAnswer(s,term+'~'+n,true);
 assert.equal(s.heard.length,256);assert.equal(pick().length,5);assert.equal(pick({onlyMiss:true}).length,0);
 assert.deepEqual(s.done,[]);assert.deepEqual(s.dictated,[]);
 const fresh=lab.blank();
 for(const id of ['read~1','record~1','live~0','lead~1','tear~1'])lab.heardAnswer(fresh,id,true);
 const mix=lab.hearingSet(terms,fresh,{rand:()=>.1});
 assert.deepEqual(mix.slice(0,2),['read~0','record~0']);
 assert.equal(mix.length,5);
 assert.equal(new Set(mix.map(id=>id.split('~')[0])).size,5);
 assert.equal(lab.hearingSet(terms,fresh,{first:'live'})[0],'live~1');
 for(const k of terms)lab.heardAnswer(s,k+'~1',false);
 assert.equal(pick().length,5);
 assert.equal(pick().filter(t=>s.missed.includes(t)).length,2);
 assert.deepEqual(pick({onlyMiss:true}).length,5);
 for(const k of terms)lab.heardAnswer(s,k+'~0',false);
 assert.equal(pick().length,2);
 assert.equal(pick({onlyMiss:true}).length,5);
});
test('Word-level dictation distinguishes missing, extra, misspelled and exact tokens',()=>{
 for(const l of lessons){
   assert.ok(lab.check(l.line,l.line.toUpperCase().replace(/[,.?!]/g,'')).ok,l.line);
   assert.ok(lab.check(l.line,l.line.replaceAll('’',"'")).ok);
   assert.equal(lab.check(l.line,'').matched,0);
 }
 assert.equal(lab.check("Meet me at 7:30 on Friday.","Meet me at 7:15 on Friday.").ok,false);
 assert.deepEqual(lab.check('It costs 32 dollars.','It costs dollars.').parts.find(x=>x[0]==='miss'),['miss','32','']);
 assert.equal(lab.check("I’ll go to the café.","I'll go to the café").ok,true);
 const phrase='I need a little more time.';
 for(const [input,diff] of [['I need little more time',['miss','a','']],['I need a litte more time',['wrong','little','litte']],['I need just a little more time',['extra','','just']]]){
   const r=lab.check(phrase,input);
   assert.equal(r.ok,false);assert.deepEqual(r.parts.filter(x=>x[0]!=='ok'),[diff]);
 }
});
test('Sentence and article normalization preserves letter names, stress cues and natural phrases',()=>{
 assert.equal(api.language('A little milk.'),'a little milk.');
 assert.equal(api.language('A litte milk.'),'a little milk.');
 assert.equal(api.language('I need A litte more time.'),'I need a little more time.');
 assert.equal(api.language('Give me A little more space.'),'Give me a little more space.');
 assert.equal(api.language('A few options: plan A, plan B and plan C.'),'a few options: plan A, plan B and plan C.');
 assert.equal(api.language('Plan A and Plan B. A to B.'),'Plan A and Plan B. A to B.');
 assert.equal(api.language('She got an A.'),'She got an A.');
 assert.equal(api.language('  I’ve got   a little   time. '),"I've got a little time.");
 assert.deepEqual(known.locate('a litte'),known.locate('a little'));
 assert.ok(known.locate('a little'));
 const paragraph='Could you speak a little more slowly, so I can write down what you are saying? '.repeat(8);
 const parts=api.chunks(paragraph);
 assert.ok(parts.length>1);
 assert.equal(parts.join(' '),api.language(paragraph));
 for(const p of parts){assert.ok(p.length<=155);assert.doesNotMatch(p,/\b(?:a|a little|the|an)$/i)}
 for(const row of lessons){assert.equal(api.chunks(row.line).length,1);assert.equal(row.line,row.parts.join(' '))}
});
test('Sentence lookup reuses unique recordings even after typesetting edits and never joins words across a full stop',()=>{
 const make=keys=>api.create([{keys,lengths:keys.map(()=>10),size:keys.length*10}]);
 const bank=make(['a','a|alt','a little','plan a, according to the message, is fine.',"i'll call you.",'we can go?','we can go!', 'the man left.','us','am']);
 assert.equal(bank.recording('A.'),'a|alt');
 assert.equal(bank.recording('a'),'a');
 assert.equal(bank.recording('“A Little!”'),'a little');
 assert.equal(bank.recording('a LiTTe'),'a little');
 assert.equal(bank.recording('US'),'');assert.equal(bank.recording('us'),'us');
 assert.equal(bank.recording('Plan A according to the message is fine'),'plan a, according to the message, is fine.');
 assert.equal(bank.recording('Plan A. According to the message is fine.'),'');
 assert.equal(bank.recording("Ill call you."),'');
 assert.equal(bank.recording('We, can go'),'');
 assert.deepEqual(bank.script("A Little. I’ll call you. New words!").map(x=>x.clip),['a little',"i'll call you.",'']);
 assert.deepEqual(api.sentences("Dr. Green is here. Plan A. Would that cost $5.50?"),["Dr. Green is here.","Plan A.","Would that cost $5.50?"]);
 assert.equal(api.language('A Little help would be nice.'),'a little help would be nice.');
 assert.equal(api.language('A LITTLE milk.'),'a little milk.');
 assert.equal(api.language('Try plan A and take a little time.'),'Try plan A and take a little time.');
 assert.equal(api.key('Wi‑Fi'),'wi-fi');
 assert.equal(bk.normalize('Wi‑Fi'),'wi-fi');
 const q=lessons[31].line;
 assert.equal(api.language(q),q);
 for(const l of lessons)if(known.locate(l.line)){
   assert.deepEqual(known.locate(l.line.replace(/,/g,'')),known.locate(l.line),l.line);
 }
});
test('All coaching levels and every sense group have separate, complete local utterances',()=>{
 assert.deepEqual(groups,['弱读','连读','意群','长句']);assert.equal(lessons.length,32);
 const peaks=require('../src/ear-peaks.json');
 assert.equal(peaks.length,lessons.length);
 for(const [i,line] of lessons.entries()){
   assert.equal(peaks[i].line,line.line);assert.equal(peaks[i].bars.length,52);
   if(i>=24){assert.ok(line.parts.length>=5);assert.ok(line.line.split(' ').length>=24);assert.ok(peaks[i].duration>5)}
   assert.ok(talk.some(x=>x.key===bk.normalize(line.key)&&x.coach===i),line.key);
 }
 assert.equal(lab.restore({...lab.blank(),last:31,done:[23,25,31]},lessons,talk).last,31);
 for(const g of groups)assert.equal(lessons.filter(l=>l.topic===g).length,8);
 for(const x of lessons){
   assert.ok(x.parts.length>=2&&x.note&&x.zh);
   assert.ok(x.line.toLowerCase().includes(x.key.toLowerCase()),x.line);
   for(const t of [x.key,x.line,...x.parts])assert.ok(known.locate(t),t);
 }
});
test('Listening spelling uses all eight books, shares spelling grades, retains typed drafts and distinguishes common homophones',()=>{
 for(const k of ['to','two','too','right','write','weak','week','son','sun','flower','flour'])assert.ok(bk.confusable(k),k);
 for(const b of bk.catalog){
   const s=bk.fresh(),id=b.id,d=22014;
   assert.ok(bk.configure(s,id,{...bk.prefs(s,id),method:'listen',goal:5}));
   const r=bk.begin(s,id,d);assert.ok(r.items.every(x=>x.task==='listen'));r.draft='draft';
   assert.deepEqual(bk.restore(JSON.parse(JSON.stringify(s))),s);
   assert.equal(bk.grade(s,r,d,'choose','fake'),false);
   assert.equal(bk.grade(s,r,d,'listen',' '),false);
   assert.ok(bk.grade(s,r,d,'listen','unknownword'));
   assert.equal(r.items[3].role,'retry');assert.equal(r.items[3].task,'listen');
   assert.deepEqual(bk.restore(JSON.parse(JSON.stringify(s))),s);
   while(!bk.advance(s,r)){
     assert.ok(bk.grade(s,r,d,'listen',bk.step(r).k.toUpperCase()));
   }
   const row=bk.row(s,d,id);assert.equal(row.fresh,5);assert.equal(row.spell,5);assert.equal(row.spelled,4);
   assert.deepEqual(bk.restore(JSON.parse(JSON.stringify(s))),s);
   const x=bk.drill(s,b.words,d,'listen',id);assert.equal(bk.step(x).task,'listen');
 }
});
test('Only-due plan leaves today’s new-word allowance untouched and can resume intact',()=>{
 const s=bk.fresh(),id='primary',d=22150;
 assert.ok(bk.configure(s,id,bk.prefs(s,id)));
 assert.equal(bk.begin(s,id,d,'review'),null);
 const due=bk.books[id].words.slice(0,3);
 for(const k of due)s.memo[k]={f:d-1,l:d-1,n:d,i:1,a:1,c:1};
 const pending=bk.plan(s,id,d).pending,r=bk.begin(s,id,d,'review');
 assert.equal(r.items.length,3);assert.ok(r.items.every(x=>x.role==='review'));
 assert.deepEqual(bk.restore(JSON.parse(JSON.stringify(s))),s);
 while(bk.step(r)){
    const t=bk.step(r);
    if(t.task==='choose')r.options=true;
    assert.ok(bk.grade(s,r,d,t.task,t.k));if(bk.advance(s,r))break;
 }
 assert.equal(bk.row(s,d,id).review,3);assert.equal(bk.row(s,d,id).fresh,0);
 assert.equal(bk.plan(s,id,d).pending,pending);assert.equal(bk.plan(s,id,d).due.length,0);
 assert.equal(bk.begin(s,id,d,'review'),null);
 assert.ok(bk.begin(s,id,d).items.every(x=>x.role==='new'));
});
test('Complete pack order, lengths, deduplication, audio headers, SHA-256 checksums and alternate readings',()=>{
 const expected=inventory.map(r=>r.key);
 assert.equal(known.total,expected.length);
 assert.equal(new Set(expected).size,expected.length);
 let i=0;
 for(const p of packs){
   const raw=blob(p);
   assert.equal(raw.length,p.size);
   assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),p.sha);
   let off=0;
   for(let j=0;j<p.keys.length;j++){
     assert.equal(p.keys[j],expected[i++]);
     assert.ok(p.lengths[j]>700&&p.lengths[j]<131072);
     assert.equal(raw[off],255);assert.equal(raw[off+1]&224,224);off+=p.lengths[j];
   }
   assert.equal(off,p.size);
 }
 for(const w of bk.entries){
   assert.ok(known.locate(w.key));assert.ok(known.locate(w.usage.en));
   for(const x of w.senses||[])assert.ok(known.locate(x.en),x.en);
   if(w.reading)assert.notDeepEqual(known.locate(w.key+'|alt'),known.locate(w.key));
 }
 for(const t of talk){assert.ok(known.locate(t.en),t.en);assert.ok(known.locate(t.ex),t.ex)}
 assert.equal(data.readings.length,128);
 const hits=new Set();
 for(const row of data.readings){
   const w=bk.entries[row[0]],e=w.hearing;
   assert.equal(e.examples.length,2);assert.ok(e.note.length>9);
   for(const ex of e.examples){assert.ok(known.locate(ex.en),ex.en);hits.add(ex.en)}
   assert.notEqual(e.examples[0].sound,e.examples[1].sound);
 }
 assert.equal(hits.size,256);
});
test('All three storage routes slice exact MP3 bytes, including unaligned offsets and truncated files',async()=>{
 const p=packs[0],raw=blob(p),encoded=raw.toString('base64');
 const native=api.create(packs,{WordbayHost:{clip(file,offset,len){assert.equal(file,p.file);return raw.subarray(offset,offset+len).toString('base64')}}});
 const offline=api.create(packs,{document:{getElementById(id){assert.equal(id,'wb-sound-0');return {firstChild:{substringData:(i,n)=>encoded.slice(i,i+n)}}}}});
 let requests=0;
 const env={WordbayOffline:true,crypto:crypto.webcrypto,location:{href:'https://wordbay.test/'},fetch:async()=>{requests++;return new Response(raw)}};
 const hosted=api.create(packs,env);
 const assets=[native,offline,hosted];
 for(const pos of [0,1,2,5,p.keys.length-1]){
    const item=known.locate(p.keys[pos]);
    const replies=await Promise.all(assets.map(a=>a.bytes(item)));
    for(const buf of replies)assert.deepEqual(Buffer.from(buf),raw.subarray(item.begin,item.begin+item.len));
 }
 assert.equal(requests,1);
 const first=known.locate(p.keys[0]);
 for(const initial of [null,{firstChild:{length:10}}]){
   let done=false;
   const loading=api.create(packs,{document:{readyState:'loading',
     getElementById(id){assert.equal(id,'wb-sound-0');return done?{firstChild:{substringData:(i,n)=>encoded.slice(i,i+n)}}:initial},
     addEventListener(evt,resolve,opts){assert.equal(evt,'DOMContentLoaded');assert.ok(opts.once);done=true;queueMicrotask(()=>resolve())}
   }});
   assert.deepEqual(Buffer.from(await loading.bytes(first)),raw.subarray(0,first.len));
 }
 for(const a of assets)await assert.rejects(()=>a.bytes({pack:0,begin:p.size-1,len:8}));
 await assert.rejects(()=>api.create(packs,{...env,fetch:async()=>new Response(raw.subarray(1))}).bytes(known.locate(p.keys[0])),/incomplete/);
 await assert.rejects(()=>api.create(packs,{...env,fetch:async()=>new Response(new Uint8Array(p.size))}).bytes(known.locate(p.keys[0])),/mismatch/);
});
