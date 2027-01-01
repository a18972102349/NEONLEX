/* Test the pasted-sentence practice with an isolated in-memory microphone.
   No physical microphone, online speech service, or existing storage is used. */
'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',playwright=require('playwright')[engine];
const dist=path.resolve(__dirname,'../dist'),origin='https://wordbay.test/';
(async()=>{
 const b=await playwright.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true,timeout:125000});
 try{
   const p=await b.newPage({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   p.setDefaultTimeout(83000);p.setDefaultNavigationTimeout(165000);
   const external=[],errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   await p.route('**/*',r=>{
     const u=r.request().url();
     if(/^(blob|data):/.test(u))return r.continue();
     if(u===origin)return r.fulfill({path:path.join(dist,'index.html'),contentType:'text/html; charset=utf-8'});
     if(u.startsWith(origin+'voice/')&&/^s[0-9]{4}-[0-9a-f]{12}\.bin$/.test(path.basename(u)))
       return r.fulfill({path:path.join(dist,'voice',path.basename(u)),contentType:'application/octet-stream'});
     if(!u.startsWith(origin))external.push(u);return r.abort();
   });
   await p.addInitScript(()=>{
     window.micCalls=0;window.trace=[];window.urls=new Map();window.csp=[];
     document.addEventListener('securitypolicyviolation',e=>csp.push(e.violatedDirective));
     const make=URL.createObjectURL.bind(URL),remove=URL.revokeObjectURL.bind(URL);
     URL.createObjectURL=blob=>{const url=make(blob);if(blob.type.startsWith('audio/'))urls.set(url,blob.type);return url};
     URL.revokeObjectURL=u=>{urls.delete(u);return remove(u)};
     try{Object.defineProperty(window,'speechSynthesis',{value:undefined})}catch{}
     const Player=window.Audio;
     window.Audio=function(...args){
       const a=new Player(...args);
       a.addEventListener('playing',()=>trace.push({src:urls.get(a.src),rate:a.playbackRate}));
       return a;
     };
     if(window.AudioContext&&window.MediaRecorder)Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
       getUserMedia:async()=>{
         micCalls++;
         const ctx=new AudioContext(),dest=ctx.createMediaStreamDestination();
         const source=ctx.createConstantSource();source.offset.value=0;source.connect(dest);source.start();
         window.track=dest.stream.getAudioTracks()[0];return dest.stream;
       }
     }});
   });
   const act=async(a,v)=>p.locator('button:visible[data-a="'+a+'"]'+(v===undefined?'':'[data-p="'+v+'"]')).first().click();
   const shot=async k=>{
     const issues=await p.evaluate(()=>{
       const bad=Array.from(document.querySelectorAll('button,textarea,select,h1')).filter(x=>{
         const r=x.getBoundingClientRect();return r.width>1&&(r.x< -1||r.right>innerWidth+1)
       }).map(x=>x.outerHTML.slice(0,110));
       return [document.documentElement.scrollWidth>innerWidth+1,bad];
     });
     assert.deepEqual(issues,[false,[]],k+JSON.stringify(issues));
     if(process.env.OUT&&engine==='chromium')await p.screenshot({path:path.resolve(process.env.OUT,'drill-'+k+'.png')});
   };
   const status=()=>p.locator('#rd-practice .lx-reader-info').innerText();
   const playbackDone=()=>p.waitForFunction(()=>!document.querySelector('#rd-practice .is-playing'),null,{timeout:230000});
   const input=p.locator('#rd-input'),draft=p.locator('#rd-pr-draft');
   await p.goto(origin);await p.waitForSelector('.hero');await act('ear-open');await act('rd-open');
   const lines=['I need a little more time before I can give you a clear answer.','Yesterday I read a new story at 7:30.','A little honey will sweeten the tea.'];
   const raw=lines.join('\n');
   await input.fill(raw);await act('rd-go');await shot('whole');await act('rd-pr-start');
   assert.equal(await p.locator('[data-rd-jump]').inputValue(),'0');
   assert.equal(await p.evaluate(()=>micCalls),0);await shot('shadow');
   if(engine==='chromium'){
     await act('record');await p.waitForSelector('.recording');
     await act('rd-pr-next');
     assert.equal(await p.locator('[data-rd-jump]').inputValue(),'0');
     await p.waitForTimeout(700);await act('record');await p.waitForSelector('[data-a=rd-pr-compare]');
     assert.equal(await p.evaluate(()=>track.readyState),'ended');
     await p.waitForSelector('#notice.on',{state:'hidden'});await shot('compare');
     await act('rd-pr-compare');
     await p.waitForFunction(()=>trace.length===2);await playbackDone();
     const trace=await p.evaluate(()=>trace);
     assert.equal(trace[0].src,'audio/mpeg');assert.match(trace[1].src,/audio\/(?:webm|ogg|mp4)/);
     assert.equal(await p.evaluate(()=>Array.from(urls.values()).length),1);
     assert.match(await status(),/重音/);
     console.log('PASS Real MP3 followed by recorded audio from the synthetic track. No microphone on entry and no recording while moving.');
   }
   await act('rd-pr-next');assert.equal(await p.locator('[data-rd-jump]').inputValue(),'1');
   assert.equal(await p.evaluate(()=>Array.from(urls.values()).length),0);
   const tune=p.locator('#rd-practice .lx-pron[data-term=read]');
   if(await tune.count()){
     await p.locator('#rd-practice .lx-tune summary').click();
     await tune.selectOption('1');
     assert.equal(await p.locator('#rd-preview .lx-pron[data-term=read]').inputValue(),'1');
   }
   await act('rd-pr-mode','type');assert.equal(await p.locator('#rd-practice .lx-passage').count(),0);
   assert.doesNotMatch(await p.locator('#rd-practice').innerText(),/Yesterday/);
   await shot('blind');
   if(await p.locator('#rd-practice [data-a=lex-local-slow]').count()&&engine==='chromium'){
     await act('lex-local-slow');await playbackDone();
     assert.match(await status(),/已读完/);
     assert.deepEqual(await p.evaluate(()=>trace.at(-1)),{src:'audio/wav',rate:.75});
   }
   await draft.fill('Yesterday I read a new story at 7:15.');await act('rd-pr-check');
   assert.equal(await p.locator('.ear-report mark').innerText(),'7:30');
   assert.equal(await p.locator('.ear-report del').innerText(),'7:15');await shot('correction');
   await act('rd-pr-retry');assert.equal(await draft.inputValue(),'');
   await draft.fill(lines[1].toUpperCase());await act('rd-pr-check');await p.waitForSelector('.ear-report.ok');
   await p.selectOption('[data-rd-jump]','2');assert.equal(await draft.inputValue(),'');await act('rd-pr-show');assert.match(await p.locator('.ear-report').innerText(),/honey/);
   await act('rd-pr-prev');await p.waitForSelector('.ear-report.ok');
   assert.equal(await draft.inputValue(),lines[1].toUpperCase());
   console.log('PASS Single-sentence dictation detects numbers, retains drafts across jumps and supports reveal and retry in',engine);
   await p.setViewportSize({width:320,height:680});await shot('small');await act('rd-pr-mode','speak');await shot('small-speak');
   await p.locator('#rd-practice .lx-token').first().click();await p.waitForSelector('dialog[open]');await act('close');
   await act('back');await p.waitForSelector('#rd-preview:not([hidden])');
   assert.equal(await p.locator('#rd-practice').count(),0);
   assert.match(await p.locator('#rd-preview .lx-reader-info').innerText(),/第 2 句/);
   await shot('small-whole');await act('rd-pr-start');assert.equal(await p.locator('[data-rd-jump]').inputValue(),'1');
   await act('rd-pr-mode','type');assert.equal(await draft.inputValue(),'');await act('rd-pr-exit');
   await act('rd-edit');assert.equal(await input.inputValue(),raw);
   await input.fill('Give me a little more time.');await act('rd-go');await act('rd-pr-start');
   assert.equal(await p.locator('[data-rd-jump]').count(),0);await shot('single');
   await act('rd-pr-exit');await act('back');await p.waitForSelector('.ear-lead');
   assert.equal(await p.locator('#rd-input').count(),0);
   const leak=await p.evaluate(()=>/Yesterday I read a new story|7:15/i.test(JSON.stringify([localStorage,sessionStorage])));
   assert.equal(leak,false);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(await p.evaluate(()=>csp),[]);
   console.log('PASS Full passage, chosen pronunciation, dictionary and editing remain available. No draft retained after exit or sent outside the app.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
