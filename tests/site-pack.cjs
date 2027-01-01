/* Compare all compressed assets with the canonical APK / single-file input.
   The two paths exercise modern streams and a browser without stream support. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto');
const base=path.join(__dirname,'..');
const transport=require('../src/web-transport.js'),voice=require('../src/voice-store.js');
const api=require('../src/voice-index.json'),local=require('../src/local-model.json');
const original=p=>fs.readFileSync(path.join(base,'dist','voice',p.file));
const built=p=>fs.readFileSync(path.join(base,'build','voice',p.file));
const hash=buf=>crypto.createHash('sha256').update(buf).digest('hex');
const lib=vm.runInNewContext(fs.readFileSync(path.join(base,'src/assets/pako-inflate.txt'),'utf8'),{Uint8Array});
const html=fs.readFileSync(path.join(base,'build/index.html'),'utf8');
const table=JSON.parse(html.match(/wordbayWebTransport\(globalThis,(\{[^\n]+\}),WB_INFLATE\)/)[1]);
const origin='https://study.invalid/learn/';
const url=p=>origin+'voice/'+p.file;
const packs=api.concat(local.blocks,require('../src/studio-index.json').blocks);
const byName=new Map(packs.map(p=>[url(p),p]));
let fault='';
const host={
 location:{href:origin},WordbayOffline:{},crypto:crypto.webcrypto,Blob,ReadableStream,DecompressionStream:globalThis.DecompressionStream,
 async fetch(link,options){
   const meta=byName.get(link);assert.ok(meta);
   if(options)assert.deepEqual([options.mode,options.credentials,options.redirect,options.referrerPolicy],['same-origin','same-origin','error','no-referrer']);
   const b=built(meta);
   if(fault==='short')return new Response(b.subarray(1));
   if(fault==='invalid')b[13]^=128;
   if(fault==='denied')return new Response('Denied',{status:403});
   if(fault==='bad-raw'){const raw=original(meta);raw[0]^=1;return new Response(raw)}
   if(fault==='raw')return new Response(original(meta));
   return new Response(b);
 }
};
(async()=>{
 let savings=0;
 const env=transport(host,table,()=>{throw Error('Unexpected fallback')});
 const legacy=transport({...host,DecompressionStream:undefined},table,()=>lib);
 for(const p of packs){
   const raw=original(p),wire=built(p);
   assert.equal(hash(raw),p.sha);assert.equal(raw.length,p.size);
   if(!table[p.file]){assert.deepEqual(wire,raw);continue}
   assert.deepEqual(table[p.file],[raw.length,wire.length]);
   savings+=raw.length-wire.length;
   for(const dispatch of [env,legacy]){
     const bytes=await (await dispatch.fetch(url(p))).arrayBuffer();
     assert.deepEqual(Buffer.from(bytes),raw,p.file);
   }
 }
 console.log('PASS '+packs.length+' assets, '+Object.keys(table).length+' gzip blocks round trip in both readers. '+savings+' bytes saved.');
 const entry=api.find(p=>table[p.file]&&p.keys.length);
 for(const t of [env,legacy]){
   for(fault of ['short','invalid','bad-raw','denied','raw','']){
     const store=voice.create([entry],t);
     const block=store.bytes({pack:0,begin:0,len:entry.lengths[0]});
     if(fault&&fault!=='raw')await assert.rejects(block);
     else assert.deepEqual(Buffer.from(await block),original(entry).subarray(0,entry.lengths[0]));
   }
 }
 console.log('PASS Both paths reject truncated, corrupt and denied assets and accept verified original bytes.');
})().catch(error=>{console.error(error);process.exitCode=1});
