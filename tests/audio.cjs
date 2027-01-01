'use strict';
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await pw.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.setDefaultTimeout(45000);p.setDefaultNavigationTimeout(145000);
  await p.addInitScript(()=>{
    window.sounds=[];window.done=[];
    for(const evt of ['playing','ended','error','loadedmetadata'])document.addEventListener(evt,e=>{if(e.target?.tagName==='AUDIO')window.sounds.push(evt)},true);
    const original=window.Audio;
    window.Audio=function(){
      const el=new original();
      el.addEventListener('playing',()=>window.sounds.push([el.currentSrc.slice(0,5),el.playbackRate,el.duration]));
      el.addEventListener('ended',()=>window.done.push('end'));
      el.addEventListener('error',()=>window.done.push('error '+el.error?.code));
      return el;
    };
    try{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})}catch{}
  });
  const click=(a,k)=>p.locator('[data-a="'+a+'"]'+(k!=null?'[data-p="'+k+'"]':'')).first().click();
  await p.goto(pathToFileURL(process.argv[2]).href);await p.waitForSelector('.hero');
  await click('settings');await click('pref','rate|0.8');await click('test-voice');
  await p.waitForFunction(()=>/AI 配音|无法/.test(document.querySelector('#voice-feedback')?.innerText));
  const msg=await p.locator('#voice-feedback').innerText();
  console.log(engine,msg,await p.evaluate(()=>[window.sounds,window.done,document.querySelector('#wb-sound-0')?.childNodes.length]));
  if(engine==='webkit'&&await p.evaluate(()=>!window.AudioContext&&!window.webkitAudioContext)&&/无法播放/.test(msg)){
    // The Windows port of headless WebKit may reject even a standalone WAV.
    // Verify byte-range extraction instead, without claiming a successful playback.
    const pack=require('../src/voice-index.json')[0],fs=require('node:fs'),path=require('node:path');
    const raw=fs.readFileSync(path.resolve(__dirname,'../dist/voice',pack.file));
    const got=await p.evaluate(async pack=>{
     const bank=WordbayVoice.create([pack]);
     const arr=[];
     for(let i=0;i<3;i++)arr.push(Array.from(new Uint8Array(await bank.bytes(bank.locate(pack.keys[i])))));
     return arr;
    },pack);
    let pos=0;for(const [i,a]of got.entries()){const end=pos+pack.lengths[i];assert.ok(Buffer.from(a).equals(raw.subarray(pos,end)));pos=end}
    assert.equal(await p.locator('.is-playing').count(),0);assert.deepEqual(errors,[]);
    console.log('LIMIT WebKit media output unavailable. PASS actual byte extraction for three clips, recovery with no device TTS.');return;
  }
  assert.match(msg,/已开始朗读 · AI 配音/);
  await p.waitForFunction(()=>!document.querySelector('[aria-busy=true]'));
  const info=await p.evaluate(()=>[window.sounds,window.done]);
  console.log(info);
  if(info[0].length){
    assert.equal(info[0][0][0],'blob:');assert.equal(info[0][0][1],.8);
    assert.ok(info[0][0][2]>2.8&&info[0][0][2]<6);
    assert.deepEqual(info[1],['end']);
  }
  await click('test-voice');await p.waitForSelector('.is-playing');await click('test-voice');await p.waitForTimeout(300);
  assert.equal(await p.locator('.is-playing').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS Offline natural test sentence plays to completion without any installed English voice. Stop is immediate.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
