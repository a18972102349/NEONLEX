/* Optional local high-quality voice bundle. Only an exact, pinned model and style
   set is accepted. Hosted builds have the verification index, never the weights. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const info=require('./hd-index.json');
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
module.exports=function hd(include=false){
 const bundled=!!(include&&process.env.WORDBAY_HD);
 const parts=new Map();
 if(bundled){
   const data=fs.readFileSync(path.resolve(process.env.WORDBAY_HD));
   if(data.length!==info.bytes||sha(data)!==info.sha)throw Error('Expected the verified Wordbay .wbv file');
   let start=0;
   for(const x of info.blocks){
      const raw=data.subarray(start,start+x.size);
      if(!/^s7[0-9]{3}-[a-f0-9]{12}[.]bin$/.test(x.file)||sha(raw)!==x.sha||parts.has(x.file))throw Error('Corrupt HD block');
      parts.set(x.file,raw);start+=x.size;
   }
   if(start!==data.length)throw Error('HD file length mismatch');
 }
 return {index:{...info,bundled,blocks:bundled?info.blocks:[]},parts};
};
