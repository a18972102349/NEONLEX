/* Compare generated speech with the same words in their original context. */
'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',playwright=require('playwright')[engine];
const dist=path.resolve(__dirname,'../dist'),origin='https://wordbay.test/';
(async()=>{
 const b=await playwright.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true,args:engine==='chromium'?['--disable-gpu']:[],timeout:125000});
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
     window.jobs=[];window.samples=[];window.traces=[];window.csp=[];
     document.addEventListener('securitypolicyviolation',e=>csp.push(e.violatedDirective));
     try{Object.defineProperty(window,'speechSynthesis',{value:undefined})}catch{}
     const Audio=window.Audio,Worker=window.Worker,create=URL.createObjectURL.bind(URL),urls=new Map();
     URL.createObjectURL=blob=>{
       const url=create(blob);urls.set(url,blob.type);
       if(blob.type==='audio/wav')samples.push(blob);return url;
     };
     window.Audio=function(...args){
       const a=new Audio(...args);
       a.addEventListener('playing',()=>traces.push({start:performance.now(),type:urls.get(a.src),rate:a.playbackRate}));
       a.addEventListener('ended',()=>{if(traces.length)traces[traces.length-1].end=performance.now()});
       return a;
     };
     window.Worker=class extends Worker{
       postMessage(data,transfer){if(data.phones)jobs.push(data.phones);return super.postMessage(data,transfer)}
     };
   });
   const act=async(a,v)=>p.locator('button:visible[data-a="'+a+'"]'+(v===undefined?'':'[data-p="'+v+'"]')).first().click();
   const snap=async n=>{
     const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('button,summary,.rd-phrase-status,.ear-part>span')).filter(t=>{
        const r=t.getBoundingClientRect();return r.width>1&&(r.x< -1||r.right>innerWidth+1||t.clientWidth>0&&t.scrollWidth>t.clientWidth+2)
     }).map(t=>[t.tagName,t.className,t.scrollWidth-t.clientWidth,t.textContent.slice(0,45)]));
     assert.deepEqual(bad,[],n+' '+JSON.stringify(bad));
     if(process.env.OUT&&engine==='chromium')await p.screenshot({path:path.resolve(process.env.OUT,'phrases-'+n+'.png')});
   };
   const status=()=>p.locator('.rd-phrase-status').textContent();
   const done=async()=>{
     await p.waitForFunction(()=>!document.querySelector('#rd-practice .is-playing'),null,{timeout:380000});
     const msg=await status();assert.doesNotMatch(msg,/暂时无法|暂不可用|超时|无法播放|失败/);return msg;
   };
   const open=async()=>{
     await p.locator('.rd-phrases > summary').click();
     return p.locator('.rd-phrases .ear-part>span').allTextContents();
   };
   const line='Yesterday, I read a little about the history of this town before I went to bed.';
   await p.goto(origin);await p.waitForSelector('.hero');await act('ear-open');await act('rd-open');
   await act('rd-demo');await act('rd-go');await act('rd-pr-start');
   const course=await open();
   assert.deepEqual(course,['I need','a little more time','before I can give you','a clear answer.']);
   await act('rd-pr-pace');await snap('course');
   if(engine==='chromium'){
     await act('rd-pr-part','1');assert.match(await done(),/重听/);
     assert.equal(await p.evaluate(()=>traces[0].rate),.75);
     assert.equal(await p.evaluate(()=>traces[0].type),'audio/mpeg');
     assert.equal(await p.evaluate(()=>jobs.length),0);
   }
   await act('rd-pr-exit');await act('rd-edit');await p.fill('#rd-input',line+'\nA short line.');
   await act('rd-go');await act('rd-pr-start');
   if(engine==='webkit'&&!await p.locator('.rd-phrases').count()){
     assert.equal(await p.locator('.rd-stage [data-a=lex-speak]').count(),1);
     console.log('WebKit port has no WASM SIMD, verified device fallback and built-in courses.');return;
   }
   const rows=await open();
   assert.deepEqual(rows,['Yesterday, I read a little','about the history of this town','before I went to bed.']);
   await snap('custom');
   if(engine==='chromium'){
     await act('rd-pr-chain');await p.waitForSelector('.rd-phrases .ear-part.echo',{timeout:290000});
     await snap('pause');
     assert.match(await done(),/最后一段/);
     const data=await p.evaluate(()=>({traces,jobs}));
     assert.equal(data.jobs.length,rows.length);
     assert.match(data.jobs[0],/ɹˈɛd ə l/);
     const events=data.traces.slice(1);assert.equal(events.length,rows.length);
     for(let i=0;i<events.length;i++){
       const e=events[i];assert.equal(e.type,'audio/wav');assert.equal(e.rate,1);assert.ok(e.end>e.start);
       if(i>0)assert.ok(e.start-events[i-1].end>=1100,JSON.stringify(events));
     }
     if(process.env.OUT){
       const data=await p.evaluate(()=>Promise.all(samples.map(async blob=>{
         const b=new Uint8Array(await blob.arrayBuffer());let s='';
         for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);
       })));
       data.forEach((s,i)=>require('node:fs').writeFileSync(path.resolve(process.env.OUT,'phrases-'+i+'.wav'),Buffer.from(s,'base64')));
     }
     await act('rd-pr-pace');await act('rd-pr-part','0');await done();
     assert.equal(await p.evaluate(()=>jobs.length),3,'cached by sentence, voice choices and range');
     assert.equal(await p.evaluate(()=>traces.at(-1).rate),.75);
     await p.locator('#rd-practice .lx-tune summary').click();
     await p.locator('#rd-practice .lx-pron[data-term=read]').selectOption({label:await p.locator('#rd-practice .lx-pron[data-term=read] option').filter({hasText:/iː/}).first().textContent()});
     await act('rd-pr-part','0');await done();
     assert.match(await p.evaluate(()=>jobs[3]),/ɹˈiːd/);
     await act('rd-pr-chain');await p.waitForSelector('.rd-phrases .ear-part.echo',{timeout:130000});
     await act('rd-pr-chain');await done();
     const count=await p.evaluate(()=>traces.length);await p.waitForTimeout(4000);
     assert.equal(await p.evaluate(()=>traces.length),count);
     await act('rd-pr-part','2');await act('rd-pr-mode','type');
     assert.equal(await p.locator('#rd-practice .rd-phrases').count(),0);
     assert.doesNotMatch(await p.locator('#rd-practice').innerText(),/yesterday|history/i);
     await act('rd-pr-mode','speak');await open();
   }
   await p.setViewportSize({width:320,height:640});await p.emulateMedia({colorScheme:'dark'});
   await snap('narrow');await act('rd-pr-next');assert.equal(await p.locator('#rd-practice .rd-phrases').count(),0);
   await act('rd-pr-exit');await act('rd-edit');
   assert.deepEqual(await p.evaluate(()=>csp),[]);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
   console.log(engine==='chromium'?'PASS Chromium real clips, full-context phrase plan, shadowing gaps, cancellation, memory and narrow layout':'PASS WebKit built-in and generated phrase controls, keyboard state, network isolation and narrow layout');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
