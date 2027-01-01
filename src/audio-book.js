/* Offline import contract for a book recorded by the companion app.
   One paragraph and one complete 24 kHz MP3 per cue. The learning log holds
   normal book text only. Binary data stays in a separate device database. */
const WB_AUDIO_BOOK=(()=>{
 const bad=()=>{throw Error('audioBook')};
 let cache=null;
 function bytes64(encoded){
   if(typeof encoded!=='string'||encoded.length<512||encoded.length>680000||encoded.length%4||!/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded))bad();
   const plain=atob(encoded),raw=new Uint8Array(plain.length);
   for(let i=0;i<plain.length;i++)raw[i]=plain.charCodeAt(i);
   // MPEG-2 Layer III, 24 kHz, mono, 64 kbps. No tags, URLs or mixed payloads.
   let i=0,frames=0;
   while(i<raw.length){
      if(raw[i]!==255||raw[i+1]!==243||(raw[i+2]&252)!==132||(raw[i+3]&192)!==192)bad();
      i+=192+((raw[i+2]>>1)&1);frames++;
   }
   if(i!==raw.length||frames<9||frames>2200)bad();
   return raw.buffer;
 }
 async function file(f){
   if(f.size<550||f.size>24*1024*1024)bad();
   try{
     const j=JSON.parse(await f.text());
     if(!j||j.format!=='wordbay-spoken-v1'||!Array.isArray(j.lines)||!j.lines.length||j.lines.length>120||
       typeof j.title!=='string'||j.title.length>100||!['Ryan','Aiden','Vivian','Heart','Michael','Bella','Fenrir'].includes(j.voice))bad();
     const audio=j.lines.map(row=>{
       if(typeof row?.text!=='string'||row.text.length>300||/[\x00-\x1f]/.test(row.text)||!/[A-Za-z]/.test(row.text))bad();
       const text=RC.clean(row.text);
       return {text,mp3:bytes64(row.mp3)};
     });
     const chapters=RC.checkChapters([['',audio.map(x=>x.text)]]);
     return {title:RC.clean(j.title),author:(['Ryan','Aiden','Vivian'].includes(j.voice)?'Qwen3-TTS':'Kokoro')+' · '+j.voice,chapters,audio};
   }catch{bad()}
 }
 function run(write,action){
   return new Promise((resolve,reject)=>{
     const req=indexedDB.open('wordbay.spoken',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('books');
     req.onerror=()=>reject(Error('speechSpace'));
     req.onsuccess=()=>{
       const db=req.result;
       try{
         const tx=db.transaction('books',write?'readwrite':'readonly');
         const result=action(tx.objectStore('books'));
         tx.oncomplete=()=>{db.close();resolve(result.result)};
         tx.onabort=()=>{db.close();reject(Error('speechSpace'))};
       }catch{db.close();reject(Error('speechSpace'))}
     };
   });
 }
 async function save(book,audio){
   try{
      await run(true,s=>s.put(audio,book.id));
      cache={id:book.id,value:Promise.resolve(audio)};
      book.spoken=true;
   }catch{throw Error('speechSpace')}
 }
 async function erase(id){
   if(cache?.id===id)cache=null;
   try{await run(true,s=>s.delete(id))}catch{}
 }
 function data(id){
   if(cache?.id!==id)cache={id,value:run(false,s=>s.get(id)).catch(()=>null)};
   return cache.value;
 }
 function clip(book,index,line){
   if(!book.spoken||lit().voice==='device')return null;
   return {custom:true,bytes:async()=>{
     const rows=await data(book.id),item=rows?.[index];
     if(item?.text!==line||!(item.mp3 instanceof ArrayBuffer))throw Error('no-audio');
     return item.mp3;
   }};
 }
 async function status(book){
   const el=$('#spoken-info');
   if(!book.spoken||!el)return;
   const available=await data(book.id);
   if(!el.isConnected)return;
   el.textContent=available?.length?L('本机配音 · '+available.length+' 段。换设备时请另存 .wba 文件。','Local recording · '+available.length+' clips. Keep your .wba file when moving devices.'):L('此设备只有正文。重新添加原 .wba 文件即可恢复配音。','Text only on this device. Re-import the .wba file to restore its audio.');
 }
 return {file,save,erase,clip,status,release(){cache=null}};
})();
function litScript(text){
 const cast=cpScript(text);if(cast)return cast;
 return litVolume?.b?.spoken&&text.length<=300?[{text,clip:''}]:VOICE.script(text);
}
