/* The test signal is only for measuring pitch and timing, never shipped as audio. */
'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {create,stretch}=require('../src/buffer-audio');
function make(channels,length,sampleRate){
 const data=Array.from({length:channels},()=>new Float32Array(length));
 return {getChannelData:c=>data[c],sampleRate,numberOfChannels:channels,duration:length/sampleRate,length};
}
const context={currentTime:0,state:'running',createBuffer:make};
test('Spoken replay keeps pitch, duration, channel relation, amplitude and finite values',()=>{
 for(const hz of [16000,24000,44100,48000]){
  const source=make(2,hz,hz),left=source.getChannelData(0),right=source.getChannelData(1);
  for(let i=0;i<hz;i++){left[i]=.6*Math.sin(i*2*Math.PI*227/hz);right[i]=-left[i]}
  assert.equal(stretch(context,source,1),source);
  for(const speed of [.7,.85,1.15,1.3,1.5]){
    const rendered=stretch(context,source,speed);
    assert.ok(Math.abs(rendered.duration-1/speed)<1/hz);
    const row=rendered.getChannelData(0),opposite=rendered.getChannelData(1);
    let steps=0;
    for(let k=1;k<row.length;k++){
     assert.ok(Math.abs(row[k])<=.60001&&Math.abs(row[k]+opposite[k])<1e-7&&Math.abs(row[k]-row[k-1])<.14);
     if(row[k]>=0&&row[k-1]<0)steps++;
    }
    assert.ok(Math.abs(steps/rendered.duration-227)<3);
  }
 }
});
test('Pausing, seeking and switching rate stay on the source clock, disposal prevents late starts',async()=>{
 const calls=[],ctx={...context,createBufferSource(){
  const src={connect(){},disconnect(){},stop(){this.stopped=true},start(t,v){this.from=v;calls.push(this)}};
  return src;
 }};
 const player=create(ctx,make(1,48000,24000),.31,1);
 let ended=0;player.onended=()=>ended++;
 await player.play();ctx.currentTime+=.45;
 assert.ok(Math.abs(player.currentTime-.76)<.0001);player.pause();ctx.currentTime+=.99;
 assert.ok(player.paused&&calls[0].stopped);assert.equal(player.currentTime,.76);
 player.playbackRate=.7;player.currentTime=1.4;await player.play();
 assert.ok(Math.abs(calls[1].from-2)<.0001);ctx.currentTime+=.2;
 assert.ok(Math.abs(player.currentTime-1.54)<1e-4);
 player.playbackRate=1.15;assert.equal(calls.length,3);assert.ok(calls[1].stopped);
 player.currentTime=.5;assert.ok(calls[2].stopped);calls[3].onended();
 assert.ok(player.ended&&player.paused);assert.equal(ended,1);
 player.currentTime=.25;await player.play();const fn=calls[4].onended;
 player.dispose();assert.ok(calls[4].stopped);fn();await player.play();
 assert.equal(calls.length,5);assert.equal(ended,1);
});
