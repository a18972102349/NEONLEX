/* Exercise long paste, sentence controls and the local synthesizer.
   Run after node build.cjs. No public network requests or clipboard access. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const dir=path.join(__dirname,'../dist'),origin='https://wordbay.test/';
(async()=>{
 const b=await pw.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true,timeout:140000});
 try{
   const p=await b.newPage({locale:'zh-CN',viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   p.setDefaultTimeout(60000);p.setDefaultNavigationTimeout(170000);
   const errors=[],traffic=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   await p.route('**/*',r=>{
     const u=r.request().url();
     if(u.startsWith('blob:')||u.startsWith('data:'))return r.continue();
     if(u===origin)return r.fulfill({path:path.join(dir,'index.html'),contentType:'text/html; charset=UTF-8'});
     if(u.startsWith(origin+'voice/'))return r.fulfill({path:path.join(dir,'voice',path.basename(u)),contentType:'application/octet-stream'});
     if(u.startsWith(origin))return r.abort();
     traffic.push(u);return r.abort();
   });
   await p.addInitScript(()=>{
     window.framesPlayed=[];window.wordbayAudio=[];
     window.readerFaults=[];window.queuedAhead=0;window.slowPlaying=false;
     const Original=window.Worker;
     window.Worker=class extends Original{
       postMessage(msg,...args){
         if(msg.action==='read'&&slowPlaying)window.queuedAhead++;
         return super.postMessage(msg,...args);
       }
       constructor(...args){super(...args);this.addEventListener('error',e=>readerFaults.push(e.message||'worker error'));this.addEventListener('message',e=>{if(e.data.error)readerFaults.push(e.data.error)})}};
     const make=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{if(blob.type.startsWith('audio/'))wordbayAudio.push([blob.type,blob.size]);return make(blob)};
     const Base=window.Audio;
     window.Audio=function(...args){
       const a=new Base(...args);
       a.addEventListener('playing',()=>{framesPlayed.push(a.playbackRate);window.slowPlaying=a.playbackRate===.75});
       for(const key of ['pause','error','ended','emptied'])a.addEventListener(key,()=>{window.slowPlaying=false});
       return a;
     };
     try{Object.defineProperty(window,'speechSynthesis',{value:undefined})}catch{}
   });
   const c=(a,extra='')=>p.locator('[data-a="'+a+'"]'+extra).first().click();
   const snap=async name=>{
     assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
     if(process.env.OUT&&engine==='chromium')await p.screenshot({path:path.resolve(process.env.OUT,'rd-'+name+'.png')});
   };
   const done=async()=>{
     await p.waitForFunction(()=>!document.querySelector('.lx-reader .is-playing'),null,{timeout:360000});
     return p.innerText('.lx-reader-info');
   };
   await p.goto(origin);await p.waitForSelector('.hero');await c('ear-open');await snap('ear');await c('rd-open');
   const input=p.locator('#rd-input');
   await snap('blank');await c('rd-demo');const example=await input.inputValue();
   await snap('demo');await c('rd-go');await snap('ready');
   assert.equal(await p.locator('.lx-sentence').count(),2);
   assert.equal(await p.locator('.lx-caption').count(),2);
   await c('lex-speak','[data-single="0"]');
   if(engine==='chromium')assert.match(await done(),/已读完/);else await done();
   await p.locator('.lx-token[data-p="little"]').first().click();await p.waitForSelector('dialog[open]');
   await c('close');await c('rd-edit');assert.equal(await input.inputValue(),example);await c('rd-clear');
   await input.fill('x'.repeat(2417));assert.match(await p.innerText('#rd-warn'),/17/);
   assert.ok(await p.isDisabled('[data-a=rd-go]'));await c('rd-clear');await c('back');await p.waitForSelector('.ear-lead');
   await c('back');await p.waitForSelector('.hero');await c('lookup');
   const intro='Plan A should give us a little more time. Yesterday I read a short story. ';
   const end='The final sentence is right here.';
   const long=intro+'When the weather is good, I like to sit by the river and read a little before breakfast. '.repeat(8)+end;
   await p.locator('#search').evaluate((el,text)=>{
     const e=new Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(e,'clipboardData',{value:{getData:()=>text}});el.dispatchEvent(e);
   },long);
   assert.equal(await input.inputValue(),long);await snap('pasted');await c('rd-go');
   assert.match(await p.locator('.lx-passage').last().innerText(),/right here/);
   assert.equal(await p.locator('.lx-sentence').count(),11);
   await p.setViewportSize({width:320,height:682});await snap('narrow');
   console.log('PASS',engine,'pasting more than 380 characters keeps all 11 sentences. Length warning and return navigation work.');
   if(await p.locator('[data-a=lex-local]').count()){
     const first=p.locator('[data-single="0"]');await first.click();
     const msg=await done();
     assert.deepEqual(await p.evaluate(()=>readerFaults),[]);
     assert.ok(await p.evaluate(()=>wordbayAudio.some(([kind,len])=>kind==='audio/wav'&&len>30000)),msg);
     if(engine==='chromium'){
       assert.match(msg,/已读完/);
       await p.setViewportSize({width:390,height:844});await c('lex-local-slow');
       await p.waitForFunction(()=>document.querySelectorAll('.lx-sentence')[1].classList.contains('reading')&&window.framesPlayed.length>3,null,{timeout:120000});
       await snap('reading');await c('lex-local-slow');assert.equal(await p.locator('.reading').count(),0);
       assert.deepEqual(await p.evaluate(()=>framesPlayed.slice(-2)),[.75,.75]);
       assert.ok(await p.evaluate(()=>queuedAhead)>0,'The next line should be in progress during the previous playback.');
       assert.equal(await p.locator('.lx-reader [aria-busy=true]').count(),0);
       console.log('PASS Slow reading prepares the next line during playback. A single tap stops both.');
     }
     console.log('PASS',engine,'reader generated an English WAV, bytes verified');
   }
   await c('rd-edit');await input.fill(('Although we arrived a little earlier than we had expected, we had time to walk around the garden and look at the flowers, ').repeat(4)+end);
   const single=await input.inputValue();await c('rd-go');
   assert.equal(await p.locator('.lx-passage').evaluateAll(nodes=>nodes.map(n=>n.textContent).join(' ')),single);
   assert.match(await p.innerText('.lx-reader h3'),/分段/);
   await c('back');await p.waitForSelector('#search');
   assert.equal(await p.evaluate(t=>JSON.stringify(localStorage).includes(t),intro.trim()),false);
   assert.equal(await p.locator('#rd-input').count(),0);assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
   console.log('PASS',engine,'very long sentence kept every word and original case. No unexpected network or stored draft.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
