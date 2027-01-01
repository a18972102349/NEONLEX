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
const paged=id=>RC.paginate(JSON.parse(RF.unpack(press.books[id])));
const day=M.day();
test('Nine editions retain 470 original stories and chapters and every paragraph token',()=>{
 const count={chapters:0,sections:0,tokens:0};
 const terms=new Set(),missing=new Set();let excerpted=0;
 for(const b of press.catalog){
  const {pages,toc,words}=paged(b.id);
  assert.equal(words,b.words);assert.equal(toc.length,b.chapters);
  count.chapters+=toc.length;count.sections+=pages.length;
  for(const page of pages){
   assert.equal(page.start+page.n<=words,true);
   assert.ok(page.lines.length>0&&page.lines.length<=16);
   assert.equal(page.n,page.lines.reduce((n,t)=>n+RC.count(t),0));
   for(const s of page.lines){
     assert.equal(RC.split(s).join(''),s);
     for(const x of s.matchAll(RC.tokens)){
       const raw=x[0],k=RC.norm(raw),e=rl.lookup(raw,s,x.index,b.id);
       count.tokens++;terms.add(k);
       if(!e||!/\p{Script=Han}/u.test(e.zh)||!/[a-z]/i.test(e.def)||/[\p{Script=Han}]/u.test(e.def+e.pos+e.ipa+e.second))missing.add(k);
       const q=RC.extract(s,x.index,raw.length);
       if(q.pre||q.post)excerpted++;
       if(q.text.length>390||q.text.slice(q.offset,q.offset+raw.length)!==raw||!s.includes(q.text))throw Error('Wrong quote for '+k);
     }
   }
  }
 }
 assert.equal(count.chapters,470);assert.equal(count.tokens,560325);assert.equal(terms.size,18240);
 assert.ok(excerpted>0);assert.deepEqual([...missing],[]);
 console.log('Verified',count,'different normalized spellings',terms.size);
});
test('Reading senses use surrounding words and never fabricate a result',()=>{
 const sense=(s,t,b='')=>rl.lookup(t,s,s.indexOf(t),b);
 assert.equal(sense('Alice was sitting by the river bank.','bank','alice').zh.includes('河岸'),true);
 assert.equal(sense('I opened a bank account.','bank').zh,'银行');
 assert.equal(sense('The rose was lovely.','rose').zh,'玫瑰');
 assert.equal(sense('He rose to his feet.','rose').key,'rise');
 assert.equal(sense('I saw her.','saw').key,'see');
 assert.equal(sense('I have a saw.','saw').zh,'锯子');
 assert.equal(sense('Buck was a dog.','Buck','wild').pos,'name');
 assert.equal(sense('Plan A is a little tricky.','little').key,'little');
 assert.equal(rl.phrase('Plan A is a little tricky.',12,6).term,'a little');
 assert.equal(rl.phrase('Have a little tea.',5,1).en,'a little');
 assert.equal(rl.phrase('sweat once',3,2),null);
 assert.ok(rl.lookup('neighbours').zh&&rl.lookup('goin').def);
 assert.equal(rl.lookup('Quazzlomit'),null);
 assert.equal(rl.lookup('constructor')?.zh!==undefined||rl.lookup('constructor')===null,true);
});
test('Plain text, headings, encoding, limits, and a gzip round trip',async()=>{
 const s='\ufeff# Forest\r\nTrees and flowers.\r\n\r\nChapter II: River\r\nA little boat.';
 const chapters=RC.parseText(s);
 assert.deepEqual(chapters,[['Forest',['Trees and flowers.']],['Chapter II: River',['A little boat.']]]);
 assert.deepEqual(RF.decode(await RF.encode(chapters)),chapters);
 const many=RC.parseText('A little time in a small town. '.repeat(300));
 const code=await RF.encode(many);
 assert.ok(code.startsWith('g:'));assert.deepEqual(RF.decode(code),many);
 assert.throws(()=>RF.unpack(code.slice(2),40));
 assert.throws(()=>RF.decode(code.slice(0,-10)));
 for(const text of ['','   ','01234','\0test','\u4e2d\u6587','a'.repeat(1500001)])assert.throws(()=>RC.parseText(text));
 const plain=await RF.file(new File(['a'],'single.txt',{type:'text/plain'}));
 assert.equal(plain.chapters[0][1][0],'a');
 const wide=await RF.file(new File([Buffer.from('\ufeffA little time','utf16le')],'wide.md'));
 assert.ok(wide.text.includes('A little'));
 await assert.rejects(RF.file(new File(['PK not an ebook'],'bad.epub')));
 await assert.rejects(RF.file({size:24*1024*1024+1}));
});
test('Independent progress, unique completion, exact resume, and review spacing',()=>{
 const lib=RC.blank(),v=paged('alice');
 RC.updatePosition(lib,'alice',v,1,.81,100);assert.equal(lib.places.alice.scroll,810);
 RC.complete(lib,'alice',v,1,day);assert.equal(RC.complete(lib,'alice',v,1,day),false);
 assert.equal(lib.history[day].pages,1);assert.equal(lib.history[day].words,v.pages[1].n);
 RC.updatePosition(lib,'alice',v,2,.13,120);
 RC.updatePosition(lib,'oz',paged('oz'),0,0,125);
 assert.equal(lib.places.alice.page,2);assert.equal(lib.places.alice.scroll,130);assert.equal(lib.last,'oz');
 assert.equal(RC.progress(lib.places.alice),0);
 for(const [i] of v.pages.entries())RC.complete(lib,'alice',v,i,day);
 assert.equal(lib.history[day].words,v.words);assert.equal(RC.progress(lib.places.alice),100);
 const card={book:'alice',page:0,time:10,key:'bank',term:'bank',quote:'the bank',pre:false,post:false,offset:4,def:'land by a river',zh:'河岸',level:0,last:0,due:day};
 lib.cards.push(card);let now=day;
 for(const gap of [1,3,7,14,30,60,60]){
   assert.equal(RC.due(lib,now).length,1);
   assert.equal(RC.score(lib,card,now,true),true);assert.equal(card.due-now,gap);
   assert.equal(RC.score(lib,card,now,true),false);assert.equal(RC.due(lib,now).length,0);
   now+=gap;
 }
 assert.ok(RC.score(lib,card,now,false));assert.equal(card.level,0);assert.equal(card.due,now+1);
 assert.deepEqual(RC.restore(JSON.parse(JSON.stringify(lib)),press.catalog,RF.checkBook),lib);
});
test('Restore validates imports and excerpts, and removing a book detaches saved sentences',async()=>{
 assert.deepEqual(RC.restore(undefined,press.catalog),RC.blank());
 const lib=RC.blank(),id='u1234567',data=RC.parseText('A new word.'),book={id,title:'Test',author:'',time:9,data:await RF.encode(data),words:3,chapters:1};
 lib.books.push(book);RC.updatePosition(lib,id,RC.paginate(data),0,0);
 lib.marks.push({id,page:0,time:11,quote:'A new word.'});
 lib.cards.push({book:id,page:0,term:'word',key:'word',zh:'单词',def:'unit of language',time:12,quote:'A new word.',offset:6,pre:false,post:false,due:day,level:0,last:0});
 const restore=x=>RC.restore(x,press.catalog,RF.checkBook);
 assert.deepEqual(restore(lib),lib);
 for(const mutate of [x=>x.cards[0].offset=4,x=>x.books[0].data='g:AA==',x=>x.books[0].words=0,x=>x.books[0].id='constructor',x=>x.theme='url',x=>x.places[id].scroll=1001,x=>x.books.push({...book})]){
  const x=structuredClone(lib);mutate(x);assert.throws(()=>restore(x));
 }
 assert.equal(RC.removeBook(lib,'alice'),false);assert.ok(RC.removeBook(lib,id));
 assert.equal(lib.cards.length,1);assert.equal(lib.cards[0].book,'');assert.equal(lib.marks.length,0);
 assert.deepEqual(restore(lib),lib);
});
test('Original and English lessons share IDs, correct answer positions and backup schema',()=>{
 const en=require('../src/language-data.cjs')(scenes,words,data);
 assert.ok(!/\p{Script=Han}/u.test(JSON.stringify(en)));
 assert.equal(Object.keys(en.items).length,192);
 for(const sc of scenes){
   const t=en.course[sc.id];assert.ok(t.options[sc.key]);assert.equal(t.cues.length,sc.dialogue.length);
   assert.equal(new Set(t.options).size,3);
 }
 assert.equal(en.placement.length,24);assert.equal(en.cues.length,32);assert.equal(Object.keys(en.pairs).length,128);
 const older=M.blank();delete older.prefs.englishOnly;
 assert.equal(M.restore(older,words,scenes).prefs.englishOnly,false);
 older.prefs.englishOnly=true;assert.equal(M.restore(older,words,scenes).prefs.englishOnly,true);
});

test('Cue offsets reconstruct the original paragraph and never replace book typography',()=>{
 const sentence='“Hello…”  A little more — it’s 4½ percent. Wait!';
 const rows=RC.cues(sentence,[{text:'"Hello..."'},{text:"A little more — it's 41⁄2 percent."},{text:'Wait!'}]);
 assert.deepEqual(rows.map(x=>sentence.slice(x.start,x.end)),['“Hello…”  ','A little more — it’s 4½ percent. ','Wait!']);
 assert.equal(rows.map(x=>sentence.slice(x.start,x.end)).join(''),sentence);
});

test('Find in books matches complete words, curly apostrophes, phrases and exact anchors',()=>{
 const v=RC.paginate([['One',["Banker, bank! 'Bank' too.",'Time for a little tea.','I’d like to know.','Bancroft without a river.']]]);
 const hits=RC.examples(v,'bank');assert.equal(hits.count,1);assert.equal(hits.list[0].k,8);
 assert.equal(RC.examples(v,"I'd").count,1);
 assert.equal(RC.examples(v,'I').count,0);
 let paragraphs=0;
 for(const b of press.catalog){
   const entries=RC.examples(paged(b.id),'a little');paragraphs+=entries.count;
   for(const {text,k,end} of entries.list)assert.equal(text.slice(k,end).toLowerCase(),'a little');
 }
 assert.equal(paragraphs,426);
});
