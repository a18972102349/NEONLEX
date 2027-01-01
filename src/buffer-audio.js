/* Optional Web Audio playback when the browser rejects the HTML media source.
   Normal playback still uses the browser's pitch-preserving media pipeline. */
(function(root){
'use strict';
// Time-scale a short spoken clip. A 12 ms overlap and a local correlation
// search preserve a speaker's pitch when replaying a slower or faster line.
// Read the original buffer on each change so noise never accumulates.
function stretch(ctx,source,speed){
 if(speed===1||source.duration<.075)return source;
 const hz=source.sampleRate,N=source.length,channels=source.numberOfChannels;
 const count=Math.max(1,Math.round(N/speed)),out=ctx.createBuffer(channels,count,hz);
 const step=Math.round(.021*hz),mix=Math.round(.012*hz),reach=Math.round(.007*hz);
 const jump=Math.max(1,Math.round(hz/12000)),sample=Math.max(1,Math.round(hz/8000));
 const input=[],rows=[];
 for(let c=0;c<channels;c++){
   input.push(source.getChannelData(c));rows.push(out.getChannelData(c));
   rows[c].set(input[c].subarray(0,Math.min(count,N,step+mix)));
 }
 const a=input[0],b=rows[0],fade=new Float32Array(mix);
 for(let k=0;k<mix;k++)fade[k]=.5-.5*Math.cos(Math.PI*(k+1)/mix);
 for(let pos=step;pos<count;pos+=step){
   const len=Math.min(step+mix,count-pos),over=Math.min(mix,len);
   const center=Math.max(0,Math.min(N-len,Math.round(pos*speed)));
   let best=center,score=-Infinity;
   const lo=Math.max(0,center-reach),hi=Math.min(N-len,center+reach);
   let lhs=1e-8;
   for(let k=0;k<over;k+=sample)lhs+=b[pos+k]*b[pos+k];
   if(lhs>1e-6){
     for(let i=lo;i<=hi;i+=jump){
       let cross=0,rhs=1e-8;
       for(let k=0;k<over;k+=sample){
         const x=a[i+k];cross+=b[pos+k]*x;rhs+=x*x;
       }
       const value=cross/Math.sqrt(lhs*rhs)-.07*((i-center)/reach)**2;
       if(value>score){score=value;best=i}
     }
   }
   for(let c=0;c<channels;c++){
     const from=input[c],to=rows[c];
     for(let k=0;k<over;k++)to[pos+k]+=(from[best+k]-to[pos+k])*fade[k];
     if(len>over)to.set(from.subarray(best+over,best+len),pos+over);
   }
 }
 return out;
}
function create(ctx,raw,initial,rate=1){
 const duration=raw.duration;
 const limit=v=>Math.max(0,Math.min(duration,Number.isFinite(v)?v:0));
 const speed=n=>Number.isFinite(n)?Math.max(.55,Math.min(1.7,n)):1;
 let current=limit(initial),base=0,factor=speed(rate),node=null,closed=false,track=null;
 const now=()=>limit(current+(node?Math.max(0,ctx.currentTime-base)*factor:0));
 function silence(){
   if(!node)return;
   const last=node;current=now();node=null;last.onended=null;
   try{last.stop()}catch{}
   try{last.disconnect()}catch{}
 }
 function start(){
   if(closed||node)return;
   if(current>=duration)current=0;
   if(!track)track=stretch(ctx,raw,factor);
   const n=ctx.createBufferSource();n.buffer=track;n.connect(ctx.destination);
   n.onended=()=>{
     if(closed||n!==node)return;
     n.onended=null;n.disconnect();node=null;current=duration;api.onended?.();
   };
   base=ctx.currentTime;node=n;
   try{n.start(0,Math.max(0,Math.min(current/factor,track.duration-.0001)))}
   catch(e){silence();throw e}
 }
 const api={
   duration,bufferedSpeech:true,seeking:false,onended:null,
   get paused(){return !node},get ended(){return !node&&current>=duration},
   get currentTime(){return now()},
   set currentTime(v){
     const running=!!node;
     silence();current=limit(v);if(running)start();
   },
   get playbackRate(){return factor},
   set playbackRate(v){
     if(speed(v)===factor)return;
     const running=!!node;silence();factor=speed(v);track=null;if(running)start();
   },
   async play(){if(ctx.state==='suspended')await ctx.resume();if(!closed)start()},
   pause:silence,
   dispose(){closed=true;silence();api.onended=null;track=null}
 };
 return api;
}
const api={create,stretch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayBufferAudio=api;
})(globalThis);
