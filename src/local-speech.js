/* The dynamic sentence reader never passes user text to a remote service.
   Keep only a few recent WAVs in memory. Kill the worker when the user stops
   a synthesis, leaves the app, or lets the loaded voice sit idle. */
const LOCAL_READER=(()=>{
 const cache=new Map(),files=LOCAL_FILES.assets;
 let workerKey=null,worker=null,url='',lex=null,outstanding=null,idle=0,process=0,running=false;
 const size=Object.values(files).reduce((n,x)=>n+x.length,0);
 function supported(){
   try{
     return typeof Worker==='function'&&typeof BigInt64Array==='function'&&typeof WebAssembly==='object'&&typeof TextDecoder==='function'&&
       typeof URL.createObjectURL==='function'&&
       WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));
   }catch{return false}
 }
 function dispose(){
   clearTimeout(idle);
   if(worker){worker.terminate();worker=null;workerKey=null}
   if(url){URL.revokeObjectURL(url);url=''}
   const prev=outstanding;
   prev?.(Error('cancelled'));
 }
 function stop(){
   if(!running)return;
   running=false;process++;dispose();
 }
 function release(){stop();dispose();lex=null;cache.clear()}
 function wait(id,action,data,transfer=[]){
   return new Promise((resolve,reject)=>{
     const w=worker;
     const done=(err,msg)=>{
       if(outstanding!==done)return;
       outstanding=null;
       if(err)reject(err);else resolve(msg);
     };
     outstanding=done;
     w.onmessage=event=>{
       if(event.data?.id!==id||w!==worker)return;
       done(event.data.error?Error('model'):null,event.data);
     };
     w.onerror=()=>done(Error('worker'));
     w.onmessageerror=()=>done(Error('worker'));
     try{w.postMessage({id,action,...data},transfer)}catch{done(Error('worker'))}
   });
 }
 function combine(raws){
   if(raws.length===1)return raws[0];
   const pause=4800;
   const total=44+raws.reduce((n,x)=>n+x.byteLength-44,0)+pause*(raws.length-1);
   if(total>5500000)throw Error('length');
   const data=new Uint8Array(total);
   data.set(new Uint8Array(raws[0],0,44));
   let start=44;
   for(const part of raws){data.set(new Uint8Array(part,44),start);start+=part.byteLength-44+pause}
   const d=new DataView(data.buffer);
   d.setUint32(4,total-8,true);d.setUint32(40,total-44,true);
   return data.buffer;
 }
 function keep(key,raw){
   let used=raw.byteLength;
   for(const item of cache.values())used+=item.byteLength;
   while(cache.size&&(cache.size>=8||used>8*1024*1024)){
     const first=cache.keys().next().value;
     used-=cache.get(first).byteLength;cache.delete(first);
   }
   if(used<=8*1024*1024)cache.set(key,raw);
 }
 async function render(input,report=()=>{},edits={},range=null){
   stop();
   const mode=VX_HD.active()?vxPrefs.style:'basic',high=mode!=='basic';
   if(worker&&workerKey!==mode)dispose();
   const line=WordbayVoice.printable(input),key=JSON.stringify([mode,line,edits,range?.from,range?.to]);
   if(cache.has(key)){
     const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;
   }
   if(!supported())throw Error('unsupported');
   if(!line||line.length>380)throw Error('length');
   running=true;clearTimeout(idle);
   const id=++process,aborted=()=>id!==process;
   const check=()=>{if(aborted())throw Error('cancelled')};
   const total=high?VX_HD.size()+files.wasm.length+files.phones.length:size;
   let n=lex?files.phones.length:0,percent=-1;
   const progress=bytes=>{
     check();n+=bytes;
     const v=Math.min(100,Math.floor(n/total*100));
     if(percent!==v){percent=v;report((high?L('加载高清声音 ','Loading HD voice '):L('正在加载本机语音 ','Loading local voice '))+v+'%')}
   };
   const read=name=>VOICE.asset(files[name],progress,aborted);
   try{
     if(!lex){
       progress(0);
       const buf=await read('phones');check();
       lex=WordbayProsody.create(new TextDecoder().decode(buf),BK,LIT_SOUNDS);
       if(lex.count!==LOCAL_FILES.words){lex=null;throw Error('voice-data')}
     }
     const plan=lex.plan(line,edits,range);
     if(!worker){
       progress(0);
       const wasm=await read('wasm');check();
       const {model,style,hd}=high?await VX_HD.get(progress,aborted):{model:await read('model'),style:await read('style')};
       check();
       report(L('正在启动本机语音','Starting local voice'));
       url=URL.createObjectURL(new Blob([LOCAL_WORKER],{type:'application/javascript'}));
       worker=new Worker(url);workerKey=mode;
       const answer=await wait(id,'load',{wasm,model,style,hd},[wasm,model,style]);
       check();
       if(!answer.ready)throw Error('model');
     }
     const parts=[];
     for(const section of plan.sections){
       check();
       report(L('正在本机合成','Generating locally')+(plan.sections.length>1?' '+(parts.length+1)+' / '+plan.sections.length:''));
       const answer=await wait(id,'read',section);
       check();
       if(!(answer.raw instanceof ArrayBuffer)||answer.raw.byteLength<=44)throw Error('model');
       parts.push(answer.raw);
     }
     const raw=combine(parts);
     keep(key,raw);return raw;
   }catch(e){
     if(!aborted()&&!['unknown','length'].includes(e.message))dispose();
     if(high&&!aborted()&&!['unknown','length','cancelled'].includes(e.message)){
       VX_HD.fail();
       report(L('高清声音未能加载，改用轻量声音','HD unavailable. Switching to the compact voice.'));
       return render(input,report,edits,range);
     }
     throw e;
   }finally{
     if(!aborted()){running=false;idle=setTimeout(()=>{dispose();lex=null},120000)}
   }
 }
 function errorText(e){
   const tail=L('请改用设备语音。','Try a device voice.');
   if(e?.message==='unknown'&&e.word)return L('暂时无法确定「','Pronunciation unavailable for “')+e.word+L('」的读音。可检查拼写，或用设备朗读。','”. Check its spelling or try a device voice.');
   if(e?.message==='length')return L('这段内容较长，试着分成两三句。','Try splitting this text into a few sentences.');
   if(e?.message==='decoder')return L('语音已合成，但当前浏览器无法播放。可换用设备语音或其他浏览器。','Speech is ready but cannot play in this browser. Try a system voice or a different browser.');
   if(e?.message==='unsupported')return L('当前浏览器不支持本机合成。','On-device synthesis is unavailable here. ')+tail;
   if(e?.message==='timeout')return L('本机合成超时，试试短句或设备语音。','On-device speech timed out. Try a shorter sentence or a device voice.');
   if(window.WordbayOffline&&!['model','worker'].includes(e?.message))return L('本机语音暂不可用。请联网重试，或在学习设置中保存发音包。','Local voice unavailable. Reconnect or save a voice pack in Settings.');
   return L('本机语音暂不可用。','Local voice unavailable. ')+tail;
 }
 return {size,supported,render,stop,release,errorText};
})();
