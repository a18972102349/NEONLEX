/* Static collection. Imported books never pass through the build. */
'use strict';
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {gzipSync,gunzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const model=require('./reading-core');
const load=name=>readFileSync(join(__dirname,'classics',name),'utf8').replace(/\r\n/g,'\n');
function pack(text){
 const g=gzipSync(text,{level:9});
 if(gunzipSync(g).toString('utf8')!==text)throw Error('Reading archive verification failed');
 return g.toString('base64');
}
module.exports=function(){
 const books={},catalog=JSON.parse(load('catalog.json'));
 if(catalog.length!==9||new Set(catalog.map(b=>b.id)).size!==9)throw Error('Unexpected reader library');
 for(const [i,b] of catalog.entries()){
   if(!/^[a-z]+$/.test(b.id)||b.cover!==i)throw Error('Book id or cover');
   const raw=load(b.id+'.json'),chapters=model.checkChapters(JSON.parse(raw));
   if(createHash('sha256').update(raw).digest('hex')!==b.sha||b.chapters!==chapters.length)throw Error('Invalid text '+b.id);
   const words=model.paginate(chapters).words;
   if(b.words!==words)throw Error('Word count '+b.id+' '+words+' vs. '+b.words);
   books[b.id]=pack(raw);
 }
 const data={catalog,books};
 for(const t of ['readings','forms','names']){
   const text=load(t+'.tsv'),lines=text.trimEnd().split('\n'),keys=new Set();
   if(text.length>4800000)throw Error('Reading glossary too large');
   for(const s of lines){
     const f=s.split('\t');
     if(f.length!==(t==='forms'?2:4)||!f[0]||keys.has(f[0]))throw Error('Reader entry '+f[0]);
     keys.add(f[0]);
   }
   data[t]=pack(text);
 }
 return data;
};
