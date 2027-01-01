/* Voices are a device preference. Never put executable files, audio or
   hardware settings into a portable study log. */
const vxStyles=['af_heart','am_michael','af_bella','am_fenrir'];
const vxKey='wordbay.voice.v1';
const vxPrefs=(()=>{
 let p={};try{p=JSON.parse(localStorage.getItem(vxKey))||{}}catch{}
 return {
   studio:p.studio!==false,hd:p.hd!==false,style:vxStyles.includes(p.style)?p.style:vxStyles[0],
   gap:[0,1,2].includes(p.gap)?p.gap:0,loop:false,
   keep:!!p.keep
 };
})();
function vxSave(){
 try{localStorage.setItem(vxKey,JSON.stringify({...vxPrefs,loop:false}))}
 catch{toast(L('声音选择仅在本次打开期间有效','Voice settings apply to this session only'))}
}
function vxNorm(s){
 // Preserve letter names and sentence punctuation. Only trim a final full stop.
 return WordbayVoice.language(s).replace(/\.$/,'').replace(/^([A-Z])(?=[a-z])/,x=>x.toLowerCase());
}
const vxById=new Map(),vxByLine=new Map(),vxBuffers=new Map();
for(const [id,text,kind,block,begin,len,ms,bars] of STUDIO_DATA.tracks){
 const t={studio:true,id,text,kind,block,begin,len,duration:ms/1000,bars};
 vxById.set(id,t);
 if(kind!=='cast')vxByLine.set(vxNorm(text),t);
}
function vxHit(s,allow=vxPrefs.studio){
 if(!allow||!s||!s.includes(' '))return null;
 return vxByLine.get(vxNorm(s))||null;
}
async function vxBytes(track){
 const {block,begin,len}=track;
 let job=vxBuffers.get(block);
 if(!job){
    const item=STUDIO_DATA.blocks[block];
    job=VOICE.asset({first:LOCAL_FILES.blocks.length+block,count:1,length:item.size});
    if(vxBuffers.size>=4)vxBuffers.delete(vxBuffers.keys().next().value);
    vxBuffers.set(block,job);
 }
 try{
   const data=await job;
   return data.slice(begin,begin+len);
 }catch(e){
   if(vxBuffers.get(block)===job)vxBuffers.delete(block);
   throw e;
 }
}
const vxPeak=i=>vxHit(EAR[i].line)||EAR_PEAKS[i];
function vxMode(mode){
 switch(mode){
   case 'studio':return L('AI 配音','AI audio');
   case 'custom':return L('我的配音','My audio');
   case 'hd':return L('高清朗读','HD voice');
   case 'generated':return L('本机合成','On-device');
   case 'natural':return L('示范音','Original');
   default:return L('设备语音','System voice');
 }
}
const VX_HD=(()=>{
 let saved=false,unavailable=false;
 function database(mode,action){
   return new Promise((resolve,reject)=>{
     let pending;
     try{pending=indexedDB.open('wordbay.voice',1)}catch(e){reject(e);return}
     pending.onerror=()=>reject(Error('database'));
     pending.onupgradeneeded=()=>pending.result.createObjectStore('packs');
     pending.onsuccess=()=>{
       const db=pending.result;
       try{
         const tx=db.transaction('packs',mode);
         const q=action(tx.objectStore('packs'));
         tx.oncomplete=()=>{db.close();resolve(q.result)};
         tx.onabort=()=>{db.close();reject(tx.error||Error('storage'))};
       }catch(e){db.close();reject(e)}
     };
   });
 }
 const key=HD_INDEX.sha;
 const init=HD_INDEX.bundled?Promise.resolve():database('readonly',s=>s.count(key)).then(n=>{saved=n===1}).catch(()=>{});
 const available=()=>HD_INDEX.bundled||saved;
 const active=()=>available()&&vxPrefs.hd&&!unavailable;
 const size=()=>HD_INDEX.assets.model.bytes+HD_INDEX.assets[vxPrefs.style].bytes;
 async function hash(bytes){
   const raw=await crypto.subtle.digest('SHA-256',bytes);
   return Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,'0')).join('');
 }
 async function install(file){
   if(HD_INDEX.bundled||!file||file.size!==HD_INDEX.bytes)throw Error('file');
   if(!globalThis.crypto?.subtle)throw Error('secure');
   await init;
   const bytes=await file.arrayBuffer();
   if(await hash(bytes)!==key)throw Error('file');
   // Store an owned copy: a File handle can be invalidated if its source moves.
   await database('readwrite',s=>s.put(new Blob([bytes]),key));
   saved=true;unavailable=false;vxPrefs.hd=true;vxSave();
 }
 async function remove(){
   await init;
   await database('readwrite',s=>s.delete(key));saved=false;unavailable=false;
 }
 async function get(progress,aborted){
   await init;
   const style=vxPrefs.style;
   const start=LOCAL_FILES.blocks.length+STUDIO_DATA.blocks.length;
   const blob=HD_INDEX.bundled?null:await database('readonly',s=>s.get(key));
   if(!HD_INDEX.bundled&&blob?.size!==HD_INDEX.bytes){saved=false;throw Error('missing')}
   async function part(name){
     const x=HD_INDEX.assets[name];
     if(aborted())throw Error('cancelled');
     if(!blob)return VOICE.asset({first:start+x.first,count:x.count,length:x.bytes},progress,aborted);
     const b=await blob.slice(x.start,x.start+x.bytes).arrayBuffer();
     progress(x.bytes);
     return b;
   }
   const model=await part('model'),voice=await part(style);
   return {model,style:voice,hd:[HD_INDEX.assets.model,HD_INDEX.assets[style]]};
 }
 return {available,active,init,size,get,install,remove,get failed(){return unavailable},fail(){unavailable=true},retry(){unavailable=false}};
})();
