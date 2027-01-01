/* Included only in the Android asset. A single port is transferred to our embedded page. */
(function(){
 'use strict';
 let port=null,voices=[],id=0,utterance=null;
 const changes=new Set(),pending=[],clips=new Map();
 let serial=0,picked=null;
 function post(type,options={}){
   const message=JSON.stringify({type,...options});
   if(port)port.postMessage(message);
   else if(pending.length<10)pending.push(message);
 }
 class Utterance {
   constructor(text){this.text=text;this.lang='en-US';this.voice=null;this.rate=1}
 }
 const speech={
   getVoices(){return voices.slice()},
   addEventListener(name,fn){if(name==='voiceschanged')changes.add(fn)},
   cancel(){id++;utterance=null;post('silence')},
   speak(u){utterance=u;post('speak',{id:++id,text:String(u.text),rate:u.rate,voice:u.voice?.voiceURI||''})}
 };
 function receiveBook(msg){
   const bus=picked;if(!bus)return;
   const finish=()=>{clearTimeout(bus.timer);picked=null};
   try{
     if(msg.type==='bookPart'){
       const raw=atob(msg.data);
       if(!raw.length||raw.length>144*1024||(bus.size+=raw.length)>24*1024*1024)throw Error('file');
       const bytes=new Uint8Array(raw.length);
       for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
       bus.parts.push(bytes);return;
     }
     finish();
     if(msg.type==='bookCancel'){bus.resolve(null);return}
     if(msg.type!=='bookEnd'||!bus.size||msg.size!==bus.size)throw Error('file');
     bus.resolve(new File(bus.parts,msg.name||'Reading.txt',{type:msg.mime||'application/octet-stream'}));
   }catch(e){finish();bus.reject(Error('file'))}
 }
 const host=window.WordbayHost={
   speech,Utterance,onRead:null,onBack:null,onHide:null,
   save(data,raw){post('save',{data,raw:!!raw})},
   open(){post('open')},
   language(value){post('englishOnly',{value:!!value})},
   chooseBook(){
     return new Promise((resolve,reject)=>{
       if(picked||!port){reject(Error('file'));return}
       const timer=setTimeout(()=>{if(picked?.timer===timer){picked=null;reject(Error('file'))}},600000);
       picked={resolve,reject,timer,parts:[],size:0};
       post('pickBook');
     });
   },
   clip(file,start,length){
     return new Promise((resolve,reject)=>{
       const serialID=++serial;
       const timer=setTimeout(()=>{clips.delete(serialID);reject(Error('Clip timed out'))},5800);
       clips.set(serialID,raw=>{clearTimeout(timer);if(raw)resolve(raw);else reject(Error('No clip'))});
       post('clip',{serial:serialID,file,start,length});
     });
   },
   theme(dark,save=true){post('theme',{dark,save})},
   get connected(){return !!port}
 };
 window.addEventListener('message',e=>{
   if(port||e.data!=='wordbay-local-v2'||e.ports?.length!==1||window!==window.top)return;
   port=e.ports[0];
   port.onmessage=e=>{
    let msg;try{msg=JSON.parse(e.data)}catch{return}
    if(['bookPart','bookEnd','bookCancel','bookError'].includes(msg.type)){receiveBook(msg);return}
    if(msg.type==='voices'){
     voices=msg.voices;changes.forEach(f=>f());
    }else if(msg.type==='clip'){
      const done=clips.get(msg.serial);clips.delete(msg.serial);done?.(msg.data);
    }else if(msg.type==='file'&&typeof msg.data==='string'){
     host.onRead?.(new File([msg.data],'NEONLEX.json',{type:'application/json'}));
    }else if(msg.type==='pause'){host.onHide?.()}
    else if(msg.type==='mode'){host.onSystemMode?.(!!msg.dark)}
    else if(msg.type==='speech'&&msg.id===id&&utterance){
     const action=msg.status,u=utterance;
     if(action==='start')u.onstart?.();
     else{utterance=null;if(action==='done')u.onend?.();else u.onerror?.()}
    }
   };
   port.start();post('ready');while(pending.length)port.postMessage(pending.shift());
 });
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="https://doi.org/"]');
  if(a){e.preventDefault();post('research',{href:a.getAttribute('href')})}
 });
 window.wordbayBack=function(){return !!host.onBack?.()};
 window.wordbayPause=function(){host.onHide?.()};
})();
