/* Tests use the same packaged phonetic data as the browser and Android builds. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {test}=require('node:test');
const engine=require('../src/phonetics.js'),api=require('../src/voice-store.js');
const files=require('../src/local-model.json'),packs=require('../src/voice-index.json');
const bytes=p=>fs.readFileSync(path.join(__dirname,'../dist/voice',p.file));
const concatenate=section=>Buffer.concat(files.blocks.slice(section.first,section.first+section.count).map(bytes));
const bk=require('../src/book-core.js').create(require('../src/book-data.cjs')());
const extra=fs.readFileSync(path.join(__dirname,'../src/classics/speech.tsv'),'utf8');
const reader=engine.create(concatenate(files.assets.phones).toString('utf8'),bk,extra);
const plan=(s,opt)=>reader.plan(s,opt);
const pron=(s,k)=>plan(s).items.filter(t=>t.k===k).map(t=>t.ph);
test('On-device voice components are present, chunked, ordered and verifiable',()=>{
 assert.equal(files.words,reader.count);assert.ok(reader.count>=120000);
 let first=0;
 for(const key of ['wasm','model','style','phones']){
   const s=files.assets[key];assert.equal(s.first,first);
   const buf=concatenate(s);
   assert.equal(buf.length,s.length);
   if(key==='wasm')assert.deepEqual([...buf.subarray(0,4)],[0,97,115,109]);
   if(key==='style')assert.equal(s.length,400*256*4);
   first+=s.count;
 }
 assert.equal(files.blocks.length,first);
 const all=new Set(packs.map(p=>p.file));
 for(const r of files.blocks){
   assert.match(r.file,/^s9\d{3}-[a-f0-9]{12}\.bin$/);
   const buf=bytes(r);
   assert.ok(!all.has(r.file));all.add(r.file);
   assert.equal(buf.length,r.size);assert.ok(buf.length<=384*1024);
   assert.equal(crypto.createHash('sha256').update(buf).digest('hex'),r.sha);
 }
});
test('Article a and the letter A retain their separate sounds within one sentence',()=>{
 for(const input of ['a little','A Little.','A LITTLE BIT','A litte more time.','You need a little luck!','I went a little too fast.']){
   const plan0=plan(input);assert.equal(plan0.items.find(w=>w.k==='a').ph,'ə');
   assert.ok(plan0.sections.some(x=>x.phones.includes('ə lˈɪɾəl')),input);
 }
 assert.deepEqual(pron('Plan A should give us a little more time.','a'),['ˈeɪ','ə']);
 assert.deepEqual(pron('A little more effort will turn a B into an A.','a'),['ə','ə','ˈeɪ']);
 for(const s of ['From A to B, we need a map.','Grade A milk is a choice.','Vitamin A is a nutrient.','The letter A is a vowel.','Option A was a little easier.'])assert.deepEqual(pron(s,'a'),['ˈeɪ','ə'],s);
 assert.deepEqual(pron('A little water and a little coffee.','a'),['ə','ə']);
 assert.deepEqual(pron('The old man and the young boy.','the'),['ði','ðə']);
 assert.deepEqual(pron('The hour and the university.','the'),['ði','ðə']);
 assert.deepEqual(pron('I can do it. Yes, I can!','can'),['kən','kˈæn']);
 assert.deepEqual(pron('This can open a can of beans.','can'),['kən','kˈæn']);
 assert.deepEqual(pron('The US sent us a message.','us'),['jˈuː ˈɛs','ˌʌs']);
});
test('Read, live, close, use and record change with the context of a clause',()=>{
 assert.deepEqual(pron('We read the news yesterday, but I read a little every day.','read'),['ɹˈɛd','ɹˈiːd']);
 assert.deepEqual(pron('I have read this novel. I plan to read another.','read'),['ɹˈɛd','ɹˈiːd']);
 assert.deepEqual(pron('She read the book last week. Can you read it?','read'),['ɹˈɛd','ɹˈiːd']);
 assert.deepEqual(pron('I live near a cafe with live music.','live'),['lˈɪv','lˈaɪv']);
 assert.deepEqual(pron('Are we live? They now live in Paris.','live'),['lˈaɪv','lˈɪv']);
 assert.deepEqual(pron('Please close the door and stay close to me.','close'),['klˈoʊz','klˈoʊs']);
 assert.deepEqual(pron('There is a use for the tools we use.','use'),['jˈuːs','jˈuːz']);
 assert.deepEqual(pron('I want to record a record.','record'),['ɹɪkˈɔːɹd','ɹˈɛkɚd']);
 assert.equal(bk.index.reading.ipa,'ˈriːdɪŋ');
 assert.equal(bk.index.effect.ipa,'ɪˈfekt');
 assert.equal(bk.index.emergency.ipa,'ɪˈmɝːdʒənsi');
});
test('Questions, role changes and familiar phrases resolve without a manual override',()=>{
 const check=(k,one,two,reverse=false)=>{
   const sounds=bk.index[k].hearing.examples.map(x=>engine.marked(x.sound));
   if(reverse)sounds.reverse();
   assert.equal(pron(one,k)[0],sounds[0],one);
   assert.equal(pron(two,k)[0],sounds[1],two);
 };
 for(const q of ['Did she read your note yesterday?','Did you ever read the whole book?','Can you read out what I wrote last week?','I had to read this twice yesterday.','Please read the card I sent last night.'])assert.deepEqual(pron(q,'read'),['ɹˈiːd'],q);
 for(const q of ['Have you read my note?','Has he ever read a book about music?','I have already read that book.','I was asked if I had read the whole page.','The last two pages were read out loud.'])assert.deepEqual(pron(q,'read'),['ɹˈɛd'],q);
 check('bow','She wore a red bow.','I took a bow after my dance.');
 check('house','I walked into an old house.','These rooms can house six guests.');
 check('contrast','The contrast was obvious.','Please contrast the two examples.');
 check('refund','He asked for a refund.','We can refund your money.');
 check('use','I can use a pen.','There is no use in waiting.');
 check('abuse','We discussed the abuse of power.','Never abuse their trust.');
 check('record','This record is new.','Will they record the interview?');
 check('attribute','Kindness is an important attribute.','We attribute the delay to rain.');
 check('dove','The dove sat by the window.','She dove under the water.');
 check('row','They sat in the front row.','They had a row over the bill.');
 check('wound','The wound looks much better.','She wound the string around a stick.');
 check('aged','I know a boy aged ten.','My aged father enjoys fresh air.');
 check('lead','I can lead the way.','The old battery contains lead.');
 assert.deepEqual(pron('WE CAN PLAN A LITTLE BETTER.','a'),['ə']);
 assert.deepEqual(pron('I chose Plan A because I have a little time.','a'),['ˈeɪ','ə']);
});
test('Phrasal verbs, noun phrases and distant cues keep natural sounds in longer text',()=>{
 const check=(k,line,phones)=>assert.deepEqual(pron(line,k),phones,line);
 check('read','The teacher read the note before she answered my question.',['ɹˈɛd']);
 check('read','Can the new student read the instructions?',['ɹˈiːd']);
 check('read','The students read their books at home every evening.',['ɹˈiːd']);
 check('close','We live in close proximity to the library, so we can stay until the doors close.',['klˈoʊs','klˈoʊz']);
 check('live','They live near the theater where we saw live entertainment.',['lˈɪv','lˈaɪv']);
 check('use','They use a smaller engine to reduce energy use.',['jˈuːz','jˈuːs']);
 check('use','Use what you have and put it to good use.',['jˈuːz','jˈuːs']);
 check('used','He is used to reading a little before bed.',['jˈuːst']);
 check('used','The sensor is used to check the temperature.',['jˈuːzd']);
 check('wound','The path wound between two buildings.',['wˈaʊnd']);
 check('wound','She had a deep wound.',['wˈuːnd']);
 check('wound','She had an open wound between two fingers.',['wˈuːnd']);
 check('wound','A narrow road wound past the lake.',['wˈaʊnd']);
 check('use','Can the phone use this app?',['jˈuːz']);
 check('remit','Please remit the money today.',['ɹɪmˈɪt']);
 check('remit','That falls within our remit.',['ɹˈiːmɪt']);
 check('suspect','Police suspect arson but have yet to identify a suspect.',['səspˈɛkt','sˈʌspɛkt']);
 check('progress','High costs are an obstacle to progress.',['pɹˈɑːɡɹɛs']);
});
test('English dates, clock times and US abbreviations keep sentence boundaries',()=>{
 const seq=t=>engine.tokens(t).map(x=>x.k).join(' ');
 assert.deepEqual(api.sentences('Dr. Li arrived at 9 a.m. We left at 4 p.m. He lives in the U.S. It is far.'),['Dr. Li arrived at 9 a.m.','We left at 4 p.m.','He lives in the U.S.','It is far.']);
 assert.deepEqual(api.sentences('We visited the U.S. Embassy. The cost was $12.50.'),['We visited the U.S. Embassy.','The cost was $12.50.']);
 assert.equal(seq('Meet me on Jan. 3 at 7:00 pm.'),'meet me on january third at seven pm');
 assert.equal(seq('I called on July 4, 2026.'),'i called on july fourth twenty twenty six');
 assert.equal(seq('We left at 9:05am.'),'we left at nine oh five am');
 assert.deepEqual(pron('I am awake by 7 am.','am'),['æm','ˈeɪ ˈɛm']);
 assert.deepEqual(pron('It ends at 8:00 p.m.','pm'),['pˈiː ˈɛm']);
 assert.equal(seq('The coffee cost $0.50.'),'the coffee cost fifty cents');
 assert.equal(seq('The bill was $1.01.'),'the bill was one dollar and one cent');
 assert.equal(seq('We spent $1 in 2020.'),'we spent one dollar in twenty twenty');
 assert.equal(seq('The event drew 2,022 people.'),'the event drew two thousand twenty two people');
});
test('A manual choice affects just one occurrence and never silently overrides another word',()=>{
 const input='I read a little and read more.';
 const yes=plan(input,{1:{term:'read',sound:'red'},2:{term:'read',sound:'red'}});
 assert.deepEqual(yes.items.filter(t=>t.k==='read').map(x=>x.ph),['ɹˈɛd','ɹˈiːd']);
 assert.equal(yes.items[2].ph,'ə');
 assert.equal(plan(input).items[1].ph,'ɹˈiːd');
 assert.equal(engine.marked('eɪ'),'ˈeɪ');assert.equal(engine.marked('ə'),'ə');
 for(const k of bk.hearingTerms)for(const q of bk.index[k].hearing.examples){
   const ph=engine.marked(q.sound);
   assert.doesNotMatch(ph,/[\s0-9]/);
   assert.equal(plan('I said '+k+'.',{2:{term:k,sound:q.sound}}).items[2].ph,ph,k);
 }
});
test('Times, amounts, punctuation and independent clauses keep their order',()=>{
 const seq=t=>engine.tokens(t).map(x=>x.k).join(' ');
 assert.equal(seq("It’s 8:05 a.m."),"it's eight oh five am");
 assert.equal(seq('The bill was $12.50.'),'the bill was twelve dollars and fifty cents');
 assert.equal(seq('Meet at 6:30 on the 21st.'),'meet at six thirty on the twenty first');
 assert.equal(seq('This is 13.5% of 2,000.'),'this is thirteen point five percent of two thousand');
 const long='I wanted to stay for a little longer because there was still time to take a short walk by the river, but we had to leave early to catch the last train to the city, so I asked my friend to come back next week and enjoy a little more time together before the start of the new term.';
 const p=plan(long);assert.ok(p.sections.length>=2);
 assert.ok(p.sections.every(x=>x.phones.length<300&&!/ ə,?$/.test(x.phones)));
 assert.equal(p.sections.map(x=>x.phones).join('').replace(/[^a-zˈˌɹæθ]/g,''),p.items.map(t=>t.ph).join('').replace(/[^a-zˈˌɹæθ]/g,''));
 assert.throws(()=>plan('Please try xyzzqskq.'),e=>e.word==='xyzzqskq');
 assert.throws(()=>plan('A bus at 29:67.'),e=>e.word==='29:67');
 assert.throws(()=>plan('I like it ☀.'),e=>!!e.word);
});
test('The local front end retains every spoken English text, including all occurrences of a little',()=>{
 let n=0,short=0;
 const inv=require('../src/voice-list.cjs')();
 for(const item of inv){
   if(item.key.endsWith('|alt'))continue;
   const p=plan(item.text);
   for(const group of p.sections){
     const symbols=(group.phones.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu)||[]).join(' ');
     assert.ok(symbols.length>0&&symbols.length<=375,item.text);
   }
   if(/\ba little\b/i.test(item.text)){
     short++;
     assert.ok(p.sections.some(g=>g.phones.includes('ə lˈɪɾəl')),item.text);
   }
   n++;
 }
 assert.equal(n,inv.length-bk.hearingTerms.length);
 assert.ok(short>=15);
});
test('A custom shadowing phrase keeps the context and the selected pronunciation of the full sentence',()=>{
 const sample=[
   'When I have a little more time, I read a few pages before I go to bed.',
   'I need a little more time before I give you a clear answer.',
   'I left home at 7:30 a.m. and got back at 9:05 p.m.',
   'I have been working on this project for a little more than two hours.',
   'When I was little, I read a few pages after dinner every day.',
   'Plan A should give us a little more time.',
   'When I read a little before bed, I sleep better.',
   'Yesterday, I read a little about the history of this town before I went to bed.',
   'On March 9, we paid $11.20 for a little food at the store.',
   'I live near a station where we can listen to live music on Fridays.',
   'They asked me to record a record and then present it to the whole class.'
 ];
 assert.deepEqual(engine.groups('A little time.'),[]);
 assert.deepEqual(engine.groups('Here you are. Could I have an aisle seat?').map(x=>x.text),['Here you are.','Could I have an aisle seat?']);
 assert.deepEqual(engine.groups(sample[1]).map(x=>x.text),['I need a little more time','before I give you a clear answer.']);
 for(const line of sample){
   const parts=engine.groups(line);
   assert.ok(parts.length>=2,line);
   assert.equal(parts.map(x=>x.text).join(' '),line);
   const all=plan(line).items.map(x=>x.ph);
   assert.deepEqual(parts.flatMap(range=>reader.plan(line,{},range).items.map(x=>x.ph)),all,line);
   for(const part of parts){
     assert.ok(!/\b(?:[Aa]|an|the|a little more)$/i.test(part.text)||/plan A$/.test(part.text),part.text);
     assert.ok(part.from>=0&&part.to>part.from);
   }
 }
 for(const s of [sample[4],sample[7],'Last year, I read a lot of books.','Two years ago, I read it on the train.']){
   assert.deepEqual(pron(s,'read'),['ɹˈɛd'],s);
 }
 assert.deepEqual(pron('Yesterday, he asked me to read the letter.','read'),['ɹˈiːd']);
 assert.deepEqual(pron('Last Tuesday, did you read the note?','read'),['ɹˈiːd']);
 assert.deepEqual(pron("I know you'll read it later.",'read'),['ɹˈiːd']);
 const line='Last year, on vacation, I read a little about the history of our town.';
 const ranges=engine.groups(line),ix=engine.tokens(line).findIndex(w=>w.k==='read');
 const part=ranges.find(x=>x.from<=ix&&x.to>ix);
 assert.equal(reader.plan(line,{[ix]:{term:'read',sound:'red'}},part).items.find(t=>t.k==='read').ph,'ɹˈɛd');
 const rare='Xyzzqskq was reading a little more before the bus arrived.';
 const last=engine.groups(rare).at(-1);
 assert.ok(last&&last.from>0);
 assert.ok(reader.plan(rare,{},last).items.length);
 assert.throws(()=>reader.plan(rare,{},engine.groups(rare)[0]),e=>e.word==='xyzzqskq');
 assert.throws(()=>reader.plan(line,{}, {from:0,to:888}),/length/);
 assert.throws(()=>reader.plan(line,{}, {from:-2,to:4}),/length/);
 assert.deepEqual(engine.groups('When we went ☀ outside we had a little fun.'),[]);
});
test('Native bounded reads, SHA validation, corrupt bytes and cancelled preparation',async()=>{
 const section=files.assets.phones;
 const blocks=new Map(files.blocks.map(p=>[p.file,p]));
 let bad=false,requests=0;
 const env={crypto:crypto.webcrypto,WordbayHost:{
   async clip(file,start,len){
     const meta=blocks.get(file);
     assert.ok(start>=0&&len>0&&len<=131072&&start+len<=meta.size);requests++;
     const raw=bytes(meta).subarray(start,start+len);if(bad)raw[0]^=1;return raw.toString('base64')
   }
 }};
 const voice=api.create(packs,env,files.blocks);
 assert.equal(voice.total,api.create(packs).total);
 assert.equal(voice.count,packs.length+files.blocks.length);
 let amount=0;
 const buffer=await voice.asset(section,n=>amount+=n);
 assert.deepEqual(Buffer.from(buffer),concatenate(section));assert.equal(amount,buffer.byteLength);
 assert.ok(requests>=section.count*2);
 bad=true;await assert.rejects(voice.asset(section),/mismatch/);
 await assert.rejects(voice.asset(section,()=>{},()=>true),/cancelled/);
});

test('Literary names, currency, typography and sentence boundaries keep context',()=>{
 assert.deepEqual(api.sentences('“Mr. Bennet will be just a little late.” They waited.'),['"Mr. Bennet will be just a little late."','They waited.']);
 assert.deepEqual(plan('£4 a week.').items.map(t=>t.k),['four','pounds','a','week']);
 assert.deepEqual(plan('I stayed for 2-3 days.').items.map(t=>t.k),['i','stayed','for','two','to','three','days']);
 assert.deepEqual(plan('£1 and 4½ percent.').items.map(t=>t.k),['one','pound','and','four','and','a','half','percent']);
 assert.deepEqual(plan('62° 17′ 20′′').items.map(t=>t.k),['sixty','two','degrees','seventeen','minutes','twenty','seconds']);
 assert.deepEqual(pron('Dickon gave François a little time.','a'),['ə']);
 assert.equal(plan('Pemberley').items.length,1);
 assert.throws(()=>plan('zzygmmphh'),e=>e.word==='zzygmmphh');
});
test('All spoken passages in the nine classics fit both the offline lexicon and synthesis worker',()=>{
 const rc=require('../src/reading-core'),catalog=require('../src/classics/catalog.json');
 const voice=api.create(packs);
 const worker=fs.readFileSync(path.join(__dirname,'../src/voice-worker.js'),'utf8');
 const alphabet=new Set(JSON.parse(worker.match(/const symbols=Array\.from\((".+")\);/)[1]));
 let pages=0,lines=0,sections=0;
 for(const b of catalog){
  const volume=rc.paginate(require('../src/classics/'+b.id+'.json'));
  for(const page of volume.pages){
   pages++;
   for(const para of page.lines)for(const {text} of voice.script(para)){
    if(!/[a-z0-9]/i.test(text))continue;
    lines++;
    assert.ok(text.length<=380);
    try{
     for(const {phones} of plan(text).sections){
      const seq=phones.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu).join(' ');
      assert.ok(seq.length<=375&&seq.length>0);
      for(const ch of seq)if(!alphabet.has(ch))throw Error('Unknown symbol '+ch);
      sections++;
     }
    }catch(e){throw Error([b.id,e.message,e.word,text].join(' '))}
   }
  }
 }
 assert.equal(pages,3710);
 assert.ok(lines>33000&&sections>lines);
 console.log('Reader checks',pages,'pages',lines,'lines',sections,'synthesis sections');
});
