/* Audio inventory, also consumed by content and integration tests. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),base=__dirname;
function inventory(){
 const read=f=>fs.readFileSync(path.join(base,f),'utf8');
 const M=require('./memory.js'),scenes=require('./scenes.js'),books=require('./book-core.js').create(require('./book-data.cjs')());
 const words=M.parseWords(read('words.txt'),read('transfer.txt')),patterns=M.parsePatterns(read('patterns.txt'),scenes);
 const {lessons}=require('./ear-data.js'),map=new Map();
 function add(text,kind,detail='',who=0,extra=''){
    if(!text||text.includes('_'))throw Error('Bad phrase '+text);
    const key=text.toLowerCase().replace(/[‘’]/g,"'").trim().replace(/\s+/g,' ');
    if(map.has(key))return;
    map.set(key,{key,text,kind,detail,who,extra});
 }
 const seen=new Set();
 for(const l of lessons.slice(0,24)){
    add(l.line,'coach',l.zh);
    add(l.key,'focus');
    l.parts.forEach(part=>add(part,'part'));
 }
 add('Could I get a coffee to go, please?','example');
 for(const w of words){
   add(w.ex,'example',w.tr);
   for(const x of [w,w.transfer,w.checkpoint])add(x.gap.replace('_',x.gap.startsWith('_')?w.en[0].toUpperCase()+w.en.slice(1):w.en),'exercise',x.gtr);
 }
 for(const ls of scenes){
    ls.dialogue.forEach(([en,cn],i)=>add(en,'dialogue',cn,i%2));
    add(ls.model,'model',ls.translation);
    for(let i=0;i<9;i++){
       const row=M.phrase(ls,patterns,i);add(row.en,'combination',row.tr);
    }
 }
 for(const w of books.entries){
   if(w.ex)add(w.ex,'bilingual',w.tr);
   if(w.pair)add(w.pair.en,'pair',w.pair.zh);
 }
 for(const w of words)if(!books.valid(w.en.toLowerCase()))add(w.en,'target',w.zh,0,w.ipa);
 for(const b of books.catalog)for(const k of b.words.slice(0,b.id==='primary'?720:80)){
    const w=books.index[k];add(w.en,'main',w.zh,0,w.ipa)
 }
 for(const w of words){
    const x=books.index[w.en.toLowerCase()];if(x)add(x.en,'main',x.zh,0,x.ipa);
 }
 // Keep the initial 72 recordings in their established positions for patch builds.
 const readings=require('./book-data.cjs')().readings,core=readings.slice(0,72),extra=readings.slice(72,120);
 const priority=new Set(core.map(([n])=>books.entries[n].key));
 for(const w of books.entries)if(priority.has(w.key)||w.alt||w.pair||w.ex)add(w.en,'main',w.zh,0,w.ipa);
 for(const w of books.entries)add(w.en,'word',w.zh,0,w.ipa);
 function addAlternates(rows){for(const [n,tag,sound,gloss] of rows){
   add(books.entries[n].key+'|alt','reading',gloss,0,sound);
 }}
 addAlternates(core);
 const talk=require('./talk-data.cjs')(words);
 for(const x of talk)if(!x.supplement){
   add(x.en,'expression',x.zh,0,x.ipa);add(x.ex,'usage',x.tr);
 }
 addAlternates(extra);
 for(const [n] of readings.slice(0,120)){
   const w=books.entries[n];
   for(const x of w.hearing.examples)add(x.en,'hearing',x.zh);
 }
 // A collocation already recorded for a lesson or an example reuses that exact take.
 for(const w of books.entries)if(w.usage)add(w.usage.en,'collocation',w.usage.zh);
 // The short weak-form drills follow the previously indexed phrases.
 addAlternates(readings.slice(120));
 for(const [n] of readings.slice(120))for(const x of books.entries[n].hearing.examples)add(x.en,'hearing',x.zh);
 for(const x of talk)if(x.supplement){
   add(x.en,'extraTerm',x.zh,0,x.ipa);add(x.ex,'extraExample',x.tr);
 }
 for(const [en,zh] of books.contexts)add(en,'context',zh);
 // Later lessons share the phrase recordings above. Keep raw book keys stable.
 for(const l of lessons.slice(24)){
   add(l.line,'context',l.zh);
   add(l.key,'context');
   l.parts.forEach(part=>add(part,'context'));
 }
 return [...map.values()];
}
if(require.main===module){
 const out=inventory();
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out));
 const count={};for(const x of out)count[x.kind]=(count[x.kind]||0)+1;
 console.log(count,out.length);
 console.log('A little',out.filter(x=>/\ba little\b/i.test(x.text)).map(x=>x.text));
 console.log('Numbers/symbols',out.filter(x=>/[0-9£%@$]|[a-z][.][a-z]/i.test(x.text)).map(x=>x.text).slice(0,20));
 console.log('Target examples',out.filter(x=>x.kind==='target').slice(0,4));
}
module.exports=inventory;
