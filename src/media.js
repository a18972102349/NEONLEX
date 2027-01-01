/* One cancellable player owns device TTS, natural clips and temporary recordings.
   Stopping a line invalidates delayed fetch, decode and speech callbacks as well. */
function createMedia(notice,onRecord,preferred=()=>'') {
 let began=0,length=0,recTick=0,automaticMiss=false;
 let epoch=0, playing, speechTimer, rec, request=0, recTimer, url, waiting=false, blobAudio, mark, setLine;
 let resumeCursor=null,releaseHold=null,playingLine=false,liveRate=null;
 let watch=0,seekPoint=null,followAgain=null;
 let fileUrl=null,player=null,context=null,htmlPlayer=null,cancelled=null,usingDevice=false;
 const synth=window.WordbayHost?.speech||window.speechSynthesis;
 const utter=window.WordbayHost?.Utterance||window.SpeechSynthesisUtterance;
 const preference=v=>40*Number(!!v.localService)+20*Number(/^en[-_]US$/i.test(v.lang))+8*Number(/natural|neural|enhanced|premium/i.test(v.name))+2*Number(!!v.default);
 const voices=()=>{try{return (synth?.getVoices()||[]).filter(v=>/^en(?:$|[-_])/i.test(v.lang)).sort((a,b)=>preference(b)-preference(a))}catch{return []}};
 voices();
 const hasSource=()=>!!fileUrl||!!player?.bufferedSpeech;
 function unplug(){
   clearTimeout(speechTimer);
   if(watch){cancelAnimationFrame(watch);watch=0}
   seekPoint=followAgain=null;
   releaseHold=null;playingLine=false;resumeCursor=null;vxClear();
   if(player?.bufferedSpeech){player.dispose();player=htmlPlayer}
   if(player&&fileUrl){
     player.onloadedmetadata=player.onplaying=player.onended=player.onerror=player.ontimeupdate=null;
     try{player.pause();player.removeAttribute('src');player.load()}catch{}
   }
   if(fileUrl){URL.revokeObjectURL(fileUrl);fileUrl=null}
 }
 function stop(){
   ++epoch;unplug();liveRate=null;LOCAL_READER.stop();
   if(usingDevice){try{synth?.cancel()}catch{}usingDevice=false}
   if(blobAudio){blobAudio.pause();blobAudio=null}
   mark?.classList.remove('is-playing');mark?.removeAttribute('aria-busy');mark=null;
   const cb=setLine,ended=cancelled;
   setLine=cancelled=null;playing=null;
   cb?.(-1);ended?.();
 }
 function autoPlay(line,elem,rate=1){
   if(automaticMiss)return;
   play(line,elem,rate,null,0,preferred(),true);
 }
 function unlock(){
   // Acquire a decoding fallback during a user gesture, before fetching a web pack.
   try{
     const AudioAPI=window.AudioContext||window.webkitAudioContext;
     if(!context&&AudioAPI)context=new AudioAPI();
     if(context?.state==='suspended')context.resume()?.catch(()=>{});
   }catch{}
 }
 function play(lines,elem,rate=1,cb=null,offset=0,voice=preferred(),automatic=false,options={}){
   if(rec||waiting)return notice(L('请先结束录音','Finish recording first'));
   if(playing&&playing===elem){stop();return}
   stop();
   const turn=epoch,list=Array.isArray(lines)?lines:[lines],api=globalThis.WordbayVoice;
   const candidates=voices(),first=candidates[0],another=candidates.find(v=>v!==first&&v.lang===first.lang&&v.localService===first.localService);
   const explicit=voice&&candidates.find(v=>(v.voiceURI||v.name)===voice);
   setLine=cb;cancelled=options.cancel;playing=mark=elem;
   mark?.classList.add('is-playing');mark?.setAttribute('aria-busy','true');
   const alive=()=>turn===epoch;
   // Prepare at most one uncached sentence while the current one plays. The
   // single worker is never shared by two turns or used for device speech.
   let ahead=null,startedAt=0;
   liveRate=n=>{rate=n;if(player&&hasSource())player.playbackRate=n};
   const nextOf=i=>options.nextIndex?.(i)??(i+1);
   const readyClip=i=>{
     if(options.ranges||options.forceModel)return null;
     const edits=options.pronunciation?.(i);
     if(edits&&Object.keys(edits).length)return null;
     return options.custom?.(i)||vxHit(list[i],options.studio)||
       (!options.studioOnly&&VOICE.locate(list[i]));
   };
   function generate(i,report){
     return LOCAL_READER.render(options.sourceText||list[i],report,options.pronunciation?.(i),options.ranges?.[i]);
   }
   function queueNext(i){
     if(!alive()||!options.local||i>=list.length||readyClip(i))return;
     const job=ahead={i,notify:null};
     job.result=generate(i,step=>job.notify?.(step));
     // A word may be unknown. Show the error only when this sentence is due.
     job.result.catch(()=>{});
   }
   function synthesize(i,pending){
     if(ahead?.i===i){
       const job=ahead;ahead=null;job.notify=pending;return job.result;
     }
     return generate(i,pending);
   }
   const arm=(ms,fn)=>{clearTimeout(speechTimer);speechTimer=setTimeout(()=>{if(alive())fn()},ms)};
   function unavailable(error){
     if(!alive())return;
     stop();
     if(automatic){automaticMiss=true;notice(L('未能自动朗读，点喇叭可以重试。','Tap the speaker to retry playback.'));return}
     if(options.onFail){options.onFail(error);return}
     const msg=L('暂时无法播放，请重试或检查设备的英语语音包。','Unable to play. Retry or check the English voice on your device.');
     const info=document.querySelector('#voice-feedback');
     if(info?.closest('dialog')?.open)info.textContent=msg;else notice(msg);
   }
   function advance(i){
     if(!alive())return;
     const lengthMs=player&&hasSource()&&Number.isFinite(player.duration)?player.duration*1000/rate:0;
     unplug();
     const dest=nextOf(i);
     if(dest>=list.length){
       cancelled=null;stop();options.done?.();return;
     }
     const pause=options.pauseAfter?.(i,lengthMs||(startedAt?performance.now()-startedAt:0));
     arm(pause??options.gap??380,()=>next(nextOf(i)));
   }
   function started(i,mode){
     if(!alive())return;
     automaticMiss=false;startedAt=performance.now();playingLine=true;
     arm(Math.max(15000,list[i].length*235/rate),unavailable);
     if(mode!=='device'&&player&&hasSource()){
       releaseHold=paused=>{
         if(!alive()||!hasSource()||!playingLine)return false;
         if(paused){clearTimeout(speechTimer);player.pause()}
         else{
           player.play()?.then(()=>resumeCursor?.()).catch(()=>{if(alive())unavailable(Error('decoder'))});
           arm(Math.max(15000,list[i].length*235/rate),unavailable);
         }
         return true;
       };
     }
     cb?.(i,mode);
   }
   function speak(i){
     if(!alive())return;
     if(options.clipOnly||!synth||typeof utter!=='function'||list[i].endsWith('|alt'))return unavailable();
     const chunks=api.chunks(list[i]),chosen=explicit||(options.fixedVoice?first:((i+offset)%2?another||first:first));
     usingDevice=true;
     function segment(k){
       if(!alive())return;
       if(k>=chunks.length){usingDevice=false;advance(i);return}
       const u=new utter(chunks[k]);if(chosen)u.voice=chosen;
       u.lang=chosen?.lang||'en-US';u.rate=rate;
       u.onstart=()=>started(i,'device');
       u.onend=()=>{if(alive()){clearTimeout(speechTimer);segment(k+1)}};
       u.onerror=unavailable;
       try{arm(6000,unavailable);synth.speak(u)}catch{unavailable()}
     }
     segment(0);
   }
   function natural(i,item,generated=false){
     let fallback=false,begun=false,finished=false;
     async function device(){
        if(finished||!alive())return;
        finished=true;unplug();
        if(generated)return unavailable(Error('decoder'));
        if(item?.studio||item?.custom){
          if(begun||options.studioOnly)return unavailable(Error(fallback?'decoder':'audio'));
          const backup=item.custom&&vxHit(list[i],options.studio)||VOICE.locate(list[i]);
          if(backup){natural(i,backup);return}
          if(options.local){natural(i,null,true);return}
        }
        if(list[i].endsWith('|alt'))return unavailable();
        // Never substitute the local model for a pronunciation exercise.
        // In the text reader, a saved model can cover a missing course file.
        if(!begun&&options.supplement&&LOCAL_READER.supported()){
          let available=options.local;
          if(!available&&window.WordbayOffline){
            const ids=VOICE.select('model');
            arm(6000,unavailable);
            available=ids.length>0&&(await VOICE.stored(ids)).count===ids.length;
            if(!alive())return;
            clearTimeout(speechTimer);
          }
          if(available){options.supplement();natural(i,null,true);return}
        }
        speak(i);
     }
     function ended(){
       if(!alive()||finished)return;
       if(begun&&jumpToA(true))return;
       finished=true;advance(i);
     }
     // The player stays in the same epoch throughout a loop. Reuse the decoded
     // source and its native time stretch, even for locally synthesised text.
     function jumpToA(end){
       if(!hasSource()||!options.region||!Number.isFinite(player.duration))return false;
       const bounds=options.region(player.duration);
       if(!bounds)return false;
       const [a,b]=bounds;
       if(!(a>=0&&a<b&&b-a>=.18&&b<=player.duration+.01))return false;
       if(!end&&player.currentTime<b)return false;
       try{
         player.currentTime=a;
         if(end)player.play()?.then(()=>resumeCursor?.()).catch(()=>{if(alive())unavailable(Error('decoder'))});
         arm(Math.max(15000,list[i].length*235/rate),unavailable);
         return true;
       }catch{return false}
     }
     function clock(){
       if(!alive()||finished||!hasSource())return;
       if(!player.paused&&!player.seeking){
         if(options.until&&player.currentTime>=options.until){ended();return}
         if(player.bufferedSpeech)options.progress?.(player.currentTime/player.duration);
         jumpToA(false);
       }
       if(Number.isFinite(player.duration)&&player.duration>0)options.position?.(player.currentTime,player.duration);
       watch=requestAnimationFrame(clock);
     }
     function begin(){
       if(!alive()||finished||begun)return;
       begun=true;
       started(i,generated?(VX_HD.active()?'hd':'generated'):item.custom?'custom':item.studio?'studio':'natural');
       if(item?.studio&&player&&hasSource()){
         followAgain=()=>{resumeCursor=vxFollow(item,player,elem)};followAgain();
       }
       if(player&&hasSource()&&(options.position||options.until||player.bufferedSpeech)){
         seekPoint=time=>{
           if(!alive()||finished||!hasSource()||!Number.isFinite(time)||!Number.isFinite(player.duration))return false;
           try{
             player.currentTime=Math.max(0,Math.min(player.duration-.01,time));
             if(!player.paused)arm(Math.max(15000,list[i].length*235/rate),unavailable);
             return true;
           }catch{return false}
         };
         clock();
       }else if(options.position)options.position(null,null);
       const dest=nextOf(i);
       if(i!==dest)queueNext(dest);
     }
     async function decode(data){
       if(fallback||finished||!alive())return;
       fallback=true;unplug();
       if(!context||context.state==='closed'||begun){device();return}
       arm(3800,device);
       try{
          // A click may resume a previously suspended AudioContext. Media
          // rejection can arrive before the browser confirms that resume.
          if(context.state!=='running')await context.resume();
          if(!alive()||finished)return;
          if(context.state!=='running'){device();return}
          const buf=await context.decodeAudioData(data.slice(0));
          if(finished||!alive())return;
          const from=options.initial?.(buf.duration)||0;
          const decoded=WordbayBufferAudio.create(context,buf,from,rate);
          decoded.onended=ended;player=decoded;
          await decoded.play();
          if(!alive()||finished||player!==decoded){decoded.dispose();return}
          begin();
       }catch{device()}
     }
     const pending=step=>{
       if(!alive()||finished)return;
       arm(180000,()=>unavailable(Error('timeout')));options.prepare?.(i,step);
     };
     if(generated)pending(L('正在准备','Preparing'));else arm(7200,device);
     const audioData=generated?synthesize(i,pending):item.custom?item.bytes():item.studio?vxBytes(item):VOICE.bytes(item);
     audioData.then(data=>{
       if(!alive()||finished)return;
       try{
         htmlPlayer=htmlPlayer||new Audio();player=htmlPlayer;
         fileUrl=URL.createObjectURL(new Blob([data],{type:generated?'audio/wav':'audio/mpeg'}));
         player.src=fileUrl;
         player.preservesPitch=true;player.defaultPlaybackRate=rate;player.playbackRate=rate;
         if(options.initial)player.onloadedmetadata=()=>{
           if(!alive()||finished||!player||!Number.isFinite(player.duration))return;
           const from=options.initial(player.duration);
           if(from>0&&from<player.duration)try{player.currentTime=from}catch{}
         };
         player.onplaying=begin;
         player.onended=ended;
         if(options.progress)player.ontimeupdate=()=>{if(alive()&&player.duration>0)options.progress(player.currentTime/player.duration)};
         player.onerror=()=>decode(data);
         arm(5000,()=>decode(data));
         player.play()?.catch(()=>decode(data));
       }catch{decode(data)}
     },generated?unavailable:device);
   }
   function next(i){
     if(!alive())return;
     if(!list[i]){unavailable();return}
     const item=(list[i].endsWith('|alt')||!options.deviceOnly&&(!explicit||options.natural))&&readyClip(i);
     if(item||options.local){unlock();natural(i,item,!item)}else speak(i);
   }
   next(0);
 }
 function endTicker(){clearInterval(recTick);recTick=0}
 function clear(){
   length=0;
   if(url){URL.revokeObjectURL(url);url=null}
 }
 function release(){
   request++;waiting=false;clearTimeout(recTimer);endTicker();
   if(rec){const current=rec;rec=null;try{if(current.state!=='inactive')current.stop()}catch{}current.stream.getTracks().forEach(t=>t.stop())}
   stop();clear();LOCAL_READER.release();
   if(context?.state==='running')context.suspend()?.catch(()=>{});
 }
 async function record(){
   if(rec){if(rec.state==='recording')rec.stop();return}
   if(waiting)return;
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder||!window.isSecureContext){
     notice(L('录音需要支持麦克风的安全浏览器环境。可以直接开口，再查看示例。','Recording needs a secure browser with microphone support. You can still speak and check the example.'));return
   }
   stop();
   const token=++request;waiting=true;onRecord();
   let stream;
   try{
     stream=await navigator.mediaDevices.getUserMedia({audio:true});
     if(request!==token){stream.getTracks().forEach(t=>t.stop());return}
     const r=new MediaRecorder(stream),chunks=[];
     rec=r;waiting=false;
     r.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
     r.onstop=()=>{
       stream.getTracks().forEach(t=>t.stop());
       if(request!==token)return;
       clearTimeout(recTimer);endTicker();rec=null;
       if(chunks.length){clear();length=Math.max(.1,Math.min(30,(performance.now()-began)/1000));url=URL.createObjectURL(new Blob(chunks,{type:r.mimeType||chunks[0].type}))}
       else notice(L('没有录到声音，请重新试一下','No sound recorded. Try again.'));
       onRecord();
     };
     r.onerror=()=>{if(request===token){release();onRecord();notice(L('录音中断，可以直接开口练习','Recording interrupted. You can keep speaking.'))}};
     r.start();began=performance.now();
     recTick=setInterval(()=>{
       const display=document.getElementById('record-time');
       if(display)display.textContent=Math.min(30,Math.floor((performance.now()-began)/1000))+L(' / 30 秒',' / 30 sec');
     },250);
     recTimer=setTimeout(()=>{if(rec===r&&r.state==='recording')r.stop()},30000);
     onRecord();
   }catch{
     stream?.getTracks().forEach(t=>t.stop());
     if(token===request){endTicker();rec=null;waiting=false;onRecord();notice(L('未取得麦克风权限，你仍可以直接跟读。','Microphone unavailable. You can still practise aloud.'))}
   }
 }
 function discard(){if(!rec&&!waiting){stop();clear();onRecord()}}
 function replay(el,onStop=null){
   if(playing===el){stop();return}
   if(!url||rec||waiting)return;
   stop();
   const token=epoch;
   playing=mark=el;cancelled=onStop;
   el.classList.add('is-playing');blobAudio=new Audio(url);
   blobAudio.onended=()=>{if(token===epoch)stop()};
   const failed=()=>{if(token===epoch){stop();notice(L('浏览器无法回放这段录音','This browser cannot play the recording.'))}};
   blobAudio.onerror=failed;
   try{blobAudio.play()?.catch(failed)}catch{failed()}
 }
 return {play,seek:t=>!!seekPoint?.(t),refollow:()=>followAgain?.(),autoPlay,record,replay,stop,release,voices,discard,hold:paused=>!!releaseHold?.(paused),rate:n=>liveRate?.(n),get active(){return !!playing},get length(){return length},get elapsed(){return rec?Math.min(30,Math.floor((performance.now()-began)/1000)):0},get recording(){return !!rec},get waiting(){return waiting},get hasClip(){return !!url}};
}
