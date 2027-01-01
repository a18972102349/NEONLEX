/* Exact word matches only. The private review and delayed-test prompts never
   enter this index. One natural recording can illustrate several headwords. */
(function(root){
'use strict';
function index(books,talk,words,scenes,lessons,patterns,memory){
 const seen=new Set(),pool=[],keys=new Map();
 function sentence(en,zh,source){
   if(!en||!zh||!/[.?!]$/.test(en))return;
   const k=books.normalize(en);if(seen.has(k))return;
   seen.add(k);
   const row={en,zh,source};
   pool.push(row);
   for(const token of new Set(k.match(/[a-z]+(?:['-][a-z]+)*/g)||[])){
     if(!books.valid(token))continue;
     if(!keys.has(token))keys.set(token,[]);
     keys.get(token).push(row);
   }
 }
 for(const w of books.entries)sentence(w.ex,w.tr,'词书');
 for(const w of books.entries)for(const x of w.hearing?.examples||[])sentence(x.en,x.zh,'辨音');
 for(const w of words)sentence(w.ex,w.tr,'场景');
 for(const x of lessons)sentence(x.line,x.zh,'精听');
 for(const [en,zh] of books.contexts)sentence(en,zh,'双解');
 for(const w of talk)sentence(w.ex,w.tr,'双解');
 for(const x of scenes){
   for(const [en,zh] of x.dialogue)sentence(en,zh,'对话');
   for(let i=0;i<9;i++){
     const q=memory.phrase(x,patterns,i);sentence(q.en,q.tr,'场景');
   }
 }
 for(const w of books.entries)if(w.pair)sentence(w.pair.en,w.pair.zh,'辨析');
 // Pick a reproducible sentence from the first few matching examples. Mask every
 // occurrence, leaving other words, contractions and hyphenated forms intact.
 function cloze(k,seed=0){
    const rows=keys.get(k);if(!rows?.length)return null;
    const row=rows[(seed>>>0)%Math.min(rows.length,5)];
    const match=/[a-z]+(?:['’‘ʼ\u2010\u2011-][a-z]+)*/gi;
    let n=0;
    const blank=s=>s.replace(match,t=>books.normalize(t)===k?(n++,'_____'):t);
    const en=blank(row.en),count=n;
    return {row,en,zh:blank(row.zh),count};
 }
 return {sentences:pool,examples:k=>keys.get(k)||[],cloze};
}
if(typeof module!=='undefined'&&module.exports)module.exports={index};
else root.WordbayExamples={index};
})(globalThis);
