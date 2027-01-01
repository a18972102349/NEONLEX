/* Share the offline pronunciation planner with the phone. Text only enters
   over standard input and never appears in a shell command or temporary file. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const file=f=>path.join(root,f);
const read=f=>fs.readFileSync(file(f),'utf8');
const idx=JSON.parse(read('src/local-model.json')),p=idx.assets.phones;
const bytes=idx.blocks.slice(p.first,p.first+p.count).map(part=>{
 const data=fs.readFileSync(file('dist/voice/'+part.file));
 if(data.length!==part.size||crypto.createHash('sha256').update(data).digest('hex')!==part.sha)throw Error('Missing phoneme data');
 return data;
});
const reader=require('../src/phonetics.js').create(Buffer.concat(bytes).toString('utf8'),null,read('src/classics/speech.tsv'));
if(reader.count!==idx.words)throw Error('Incomplete data');
const input=JSON.parse(fs.readFileSync(0,'utf8'));
if(!Array.isArray(input)||input.length>120||input.some(s=>typeof s!=='string'||s.length>300))throw Error('input');
const lines=input.map(s=>{
 try{return {parts:reader.plan(s).sections.map(x=>x.phones)}}
 catch(e){return {skip:e.word||'',reason:e.message==='unknown'?'unknown':'split'}}
});
process.stdout.write(JSON.stringify(lines));
