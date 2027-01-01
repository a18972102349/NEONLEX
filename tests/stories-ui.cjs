/* Play the studio clips through a real media element with the network confined to local fixtures. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const args=process.argv.slice(2),opt=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
const engine=process.env.ENGINE||'chromium';
const pw=require('playwright')[engine];
const out=opt('--out'),hd=opt('--hd'),file=opt('--file'),apk=opt('--apk');
const base=path.resolve(__dirname,'..'),web=path.join(base,'build'),dist=path.join(base,'dist');
const vx=require('../src/studio-index.json');
const hdi=require('../src/hd-index.json');
const incoming=apk?require('../src/hd-data.cjs')(true).parts:null;
const packs=new Map([...require('../src/voice-index.json'),...require('../src/local-model.json').blocks,...vx.blocks,...hdi.blocks].map(x=>[x.file,x]));
const origin=apk?'https://appassets.androidplatform.net':'https://wordbay.invalid';
if(out)fs.mkdirSync(out,{recursive:true});
const errors=[],requests=[],log=(...s)=>console.log('PASS',...s);
(async()=>{
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,timeout:240000,args:engine==='chromium'?['--disable-gpu','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']:[]});
 const width=Number(opt('--width'))||390;
 const p=await b.newPage({viewport:{width,height:+opt('--height')||844},isMobile:true,hasTouch:true,deviceScaleFactor:+opt('--scale')||1,locale:'zh-CN',colorScheme:args.includes('--dark')?'dark':'light',reducedMotion:'reduce',serviceWorkers:'block'});
 const el=(a,k=null,root='')=>p.locator(root+' [data-a="'+a+'"]'+(k==null?'':'[data-p="'+k+'"]')).first();
 const click=(...args)=>el(...args).click();
 const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')})};
 const step=async txt=>{await p.waitForTimeout(90);const issues=await p.evaluate(()=>{
    const box=document.querySelector('dialog[open]')||document.body,words=[];
    if(document.documentElement.scrollWidth>innerWidth+1)words.push('page width');
    for(const b of box.querySelectorAll('button,.ep-sentence,.sl-deck,.ep-source,.ep-card,.ep-intro')){
     if(!b.offsetWidth)continue;
     const r=b.getBoundingClientRect();
     if((r.left<-1||r.right>innerWidth+1)&&!b.closest('.scroller,.filters,.chips,.lit-categories,.lit-saved,.lit-filters,.lit-featured,.ear-options,.category-list'))words.push((b.getAttribute('data-a')||b.className)+' outside');
     if((b.dataset.a?.startsWith('ep-')||b.dataset.a?.startsWith('sl-'))&&b.scrollWidth>b.clientWidth+3)words.push((b.getAttribute('data-a')||b.className)+' clipped');
    }
    return words;
 });if(issues.length)throw Error(txt+' '+issues.slice(0,8).join(', '))};
 const dump=async name=>{
   if(!out)return;
   const audio=await p.evaluate(async()=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(vxBlob)}));
   fs.writeFileSync(path.join(out,name),Buffer.from(audio,'base64'));
 };
 const n=()=>p.evaluate(()=>window.vxEvents.length);
 const wait=async(old,target)=>{await p.waitForFunction(([old,target])=>window.vxEvents.slice(old).some(x=>!target||x[0]===target),[old,target],{timeout:180000})};
 try{
   p.setDefaultTimeout(17000);p.setDefaultNavigationTimeout(300000);
   p.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.stack?.slice(0,380))});
   p.on('console',m=>{if(m.type()==='error')console.log('Browser',m.text().slice(0,170))});
   if(apk)await p.exposeFunction('nativeRead',q=>{
     const meta=packs.get(q.file);
     if(!meta||!Number.isInteger(q.start)||!Number.isInteger(q.length)||q.start<0||q.length<1||q.length>131072||q.start+q.length>meta.size)throw Error('read bounds');
     const raw=incoming.get(q.file)||fs.readFileSync(path.join(dist,'voice',q.file));
     requests.push(q.file);
     return raw.subarray(q.start,q.start+q.length).toString('base64');
   });
   await p.route('**/*',async route=>{
     const u=route.request().url();
     if(u.startsWith('data:')||u.startsWith('blob:')||u.startsWith('file:'))return route.continue();
     if(!file&&u===origin+'/')return route.fulfill({path:apk||path.join(web,'index.html'),contentType:'text/html; charset=UTF-8'});
     if(!apk&&!file&&u.startsWith(origin+'/')){
       const key=u.slice(origin.length+1);
       if(['wordbay-worker.js','app.webmanifest','icon-192.png','icon-512.png'].includes(key))return route.fulfill({path:path.join(web,key)});
       if(key.startsWith('voice/')&&packs.has(key.slice(6))){
         requests.push(key.slice(6));
         return route.fulfill({path:path.join(web,key),contentType:'application/octet-stream'});
       }
       if(key==='favicon.ico')return route.fulfill({status:204,body:''});
     }
     errors.push('Unexpected network request');return route.abort();
   });
   await p.addInitScript(()=>{
     window.vxEvents=[];window.vxEngines=[];window.vxError=[];
     const A=Audio,W=Worker,old=URL.createObjectURL.bind(URL);
     window.Audio=function(...args){const a=new A(...args);a.addEventListener('playing',()=>{window.vxPlayer=a;vxEvents.push([window.vxBlob?.type,a.duration,a.playbackRate])});return a};
     window.Worker=class extends W{
       constructor(...args){super(...args);this.addEventListener('message',e=>{if(e.data?.error)vxError.push(e.data.error)})}
       postMessage(data,transfer){if(data.action==='load')vxEngines.push(data.hd?'hd':'basic');return super.postMessage(data,transfer)}
     };
     URL.createObjectURL=x=>{if(x.type.startsWith('audio/'))window.vxBlob=x;return old(x)};
   });
   await p.goto(file?pathToFileURL(path.resolve(file)).href:origin+'/');
   await p.waitForSelector('.hero');
   if(apk)await p.evaluate(()=>{
     const c=new MessageChannel();c.port1.onmessage=async e=>{
       const q=JSON.parse(e.data);
       if(q.type==='pickBook'){
         const emit=x=>c.port1.postMessage(JSON.stringify(x)),v=window.vxBook;
         for(let j=0;j<v.length;j+=100000)emit({type:'bookPart',data:v.slice(j,j+100000)});
         emit({type:'bookEnd',size:atob(v).length,name:'Voice.wba',mime:'application/octet-stream'});
       }
       if(q.type==='clip')c.port1.postMessage(JSON.stringify({type:'clip',serial:q.serial,data:await nativeRead(q)}));
     };
     window.postMessage('wordbay-local-v2','*',[c.port2]);
   });
   const storyData=require('../src/stories.json');
   const storage=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')||'{}'));
   const check=async name=>{await step(name);await shot(name)};
   const closed=()=>p.waitForFunction(()=>!document.querySelector('dialog[open]'));
   const view=async name=>{await p.waitForSelector(name,{timeout:30000})};
   const get=async k=>p.locator(k).first().innerText();
   if(args.includes('--dark'))await p.evaluate(()=>document.documentElement.dataset.theme='dark');
   if(args.includes('--english')){
     await click('settings');await p.locator('#english-only').check();await click('apply');await closed();
   }
   const assertEnglish=async()=>{if(args.includes('--english'))assert.ok(!/[\u3400-\u9fff]/.test(await get('body')),(await get('body')).slice(0,450))};
   await shot('home');await view('.ep-entry');
   await p.locator('.ep-entry').first().scrollIntoViewIfNeeded();await shot('entry');
   await click('ep-list');await view('.ep-catalog');await check('shelf');await assertEnglish();
   assert.equal(await p.locator('.ep-item[data-a="ep-open"]').count(),7);
   await click('ep-open','tea');await view('.ep-frame');await check('player');await assertEnglish();
   if(!args.includes('--english')){await click('ep-mode','both');await check('both')}
   await click('ep-mode','blind');await check('blind');
   assert.ok(!/Dad makes/.test(await get('.ep-frame')));assert.equal(await p.locator('.ep-token').count(),0);
   await click('ep-mode','text');

   await click('ep-lab');await view('.sl-panel');await check('lab');await assertEnglish();
   await click('sl-mode','type');await check('type');await assertEnglish();
   await p.fill('#sl-draft','Every morning, Dad made a cup of tea.');
   await click('sl-check');await check('feedback');await assertEnglish();
   await click('sl-retry');await p.fill('#sl-draft',storyData[0].lines[0].en);await click('sl-check');await view('.ear-report.ok');
   await click('close');await closed();
   await p.locator('.ep-token',{hasText:/^makes$/}).first().click();await view('.ep-dialog');await check('dict');
   if(!args.includes('--english'))assert.match(await get('dialog'),/泡/);await assertEnglish();
   await click('close');await closed();
   await click('ep-quiz');await check('q1');await assertEnglish();
   await click('ep-answer',1);await check('q1wrong');await assertEnglish();
   assert.equal((await storage()).stories.saved.length,1);assert.equal(await p.locator('[data-a="ep-answer"]:disabled').count(),3);
   await click('ep-advance');await view('[data-a="ep-answer"]:enabled');await click('ep-answer',0);
   await click('ep-advance');await view('#ep-answer');await check('gap');
   await p.fill('#ep-answer',' Sleep in! ');await p.press('#ep-answer','Enter');await view('.ep-feedback');
   await click('ep-advance');await check('result');await assertEnglish();
   assert.equal((await storage()).stories.log.tea.first,2);
   await click('ep-book');await check('notebook');await assertEnglish();await click('ep-review');await check('review');
   await click('ep-hint');await check('hint');await click('ep-review-reveal');await check('rev-wrong');
   await click('ep-advance-review');await check('rev-done');await click('ep-review-back');await view('.listenbook-page');
   await click('ep-list');await view('.episodes-page');await click('ep-open','crow');await check('long');
   await click('ep-lab');await check('long-lab');await click('close');await closed();
   log('visibility modes and local gloss, dictation, comprehension, wrong line queue, gap recall, navigation');

   if(args.includes('--audio')){
     const time=()=>p.evaluate(()=>vxPlayer.currentTime);
     const silent=async()=>{await p.waitForTimeout(150);assert.ok(await p.evaluate(()=>!window.vxPlayer||vxPlayer.paused||!vxPlayer.src),'playback should have stopped')};
     const play=async(a,k,kind='audio/mpeg',root='')=>{const i=await n();await click(a,k,root);await wait(i,kind)};
     const seek=async v=>p.locator('#sl-seek').evaluate((x,n)=>{x.value=n;x.dispatchEvent(new Event('input',{bubbles:true}))},v);
     await play('ep-play');await p.waitForFunction(()=>window.vxPlayer.currentTime>.4);
     assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(t=>t[0]==='mini-crow-0')[5]);
     await click('ep-play');const t=await time();await p.waitForTimeout(400);assert.ok(Math.abs(t-await time())<.04);
     await click('ep-rate');assert.ok(Math.abs(await p.evaluate(()=>vxPlayer.playbackRate)-1.15)<.01);
     await click('ep-play');await p.waitForFunction(t=>vxPlayer.currentTime>t+.14,t);
     await click('ep-mode','blind');await view('.ep-blind');
     await click('ep-mode','text');await view('.ep-playing');
     await p.waitForFunction(()=>CSS.highlights?.has('wordbay-cue')||document.querySelector('.ep-token.vx-current'),null,{timeout:7000});
     await shot('playing');await click('ep-lab');await silent();await check('crow-practice');
     await seek(110);await click('sl-a');await seek(173);await play('sl-b');
     const d=await p.evaluate(()=>vxPlayer.duration);
     await p.evaluate(()=>{window.loops=[];vxPlayer.addEventListener('seeked',()=>loops.push(vxPlayer.currentTime))});
     await p.waitForFunction(()=>loops.length>=2,null,{timeout:8000});
     const loops=await p.evaluate(()=>loops.slice(0,2));
     assert.ok(loops.every(x=>Math.abs(x-d*.11)<.25),JSON.stringify(loops));
     await click('sl-play');const frozen=await time();await p.waitForTimeout(240);assert.ok(Math.abs(await time()-frozen)<.02);await shot('ab');
     await click('sl-clear');await play('sl-focus');await p.waitForTimeout(250);await shot('focus');
     const cueAt=await time();assert.ok(cueAt>2&&cueAt<10,'focus turn '+cueAt);
     await click('sl-play');await click('sl-mode','type');await silent();await click('sl-mode','shadow');
     if(!apk&&!file){
       await click('record');await view('#record-time');await p.waitForTimeout(620);
       await click('record');await view('[data-a="sl-compare"]');await check('record');
       await play('sl-compare');await p.evaluate(()=>{vxPlayer.currentTime=vxPlayer.duration-.12});
       await p.waitForFunction(()=>document.querySelector('[data-a="sl-compare"].is-playing')||/我的录音|My recording/.test(document.querySelector('#sl-state').innerText));
     }
     await click('close');await closed();await silent();await click('ep-lab');
     assert.equal(await p.locator('[data-a="sl-compare"]').count(),0);await click('close');
     log('pause, rate, synchronised word cues, region repeats',loops,'phrase start',cueAt,'and clean release');
     await click('ep-list');await view('.ep-catalog');await click('ep-open','tea');
     await p.locator('.ep-token',{hasText:/^a$/}).first().click();await view('.ep-snippet');await check('linking');
     assert.match(await get('.ep-snippet'),/a little note/);
     await play('ep-preview',null,'audio/mpeg','dialog');const when=await time();
     assert.ok(when>3&&when<4.2,'expected weak article group, not whole clip '+when);
     await p.waitForFunction(()=>!document.querySelector('[data-a="ep-preview"].is-playing'),null,{timeout:5000});
     await silent();await click('close');log('a little note preview in context at',when);
     await click('ep-list');await view('.ep-catalog');await click('ep-open','garden');
     const read=p.locator('.ep-token',{hasText:/^read$/});await read.nth(1).click();
     assert.match(await get('dialog'),/\/red\//);await shot('past');await play('lit-sound',null,'audio/mpeg','dialog');
     const past=await p.evaluate(()=>vxBlob.size);
     await click('close');await read.first().click();await play('lit-sound',null,'audio/mpeg','dialog');
     assert.notEqual(past,await p.evaluate(()=>vxBlob.size));await click('close');
     await click('ep-lab');await p.click('dialog .sl-tip summary');await check('tips');await assertEnglish();
     await play('sl-other',null,'audio/mpeg','dialog');
     assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(t=>t[0]==='mini-garden-2')[5]);
     await click('close');await silent();log('Listening tips replay a contrasting take without overwriting the current line');
     await click('ep-list');await click('ep-open','tea');await click('ep-loop');const old=await n();
     await play('ep-line',2);await p.waitForFunction(i=>vxEvents.length>i+1,old,{timeout:15000});
     assert.equal((await storage()).stories.log.tea.at,2);await click('ep-loop');await click('ep-list');await silent();
     assert.equal((await storage()).stories.log.tea.heard,4);
     log('present and past read use different recordings, repeat only credits heard segments');
     if(args.includes('--all')){
       let duration=0,total=0;
       for(const e of storyData){
         await click('ep-open',e.id);await view('.ep-frame');const base=await n();
         await click('ep-line',0);
         await p.waitForFunction(()=>/播放完毕|Ended/.test(document.querySelector('#ep-count').innerText),null,{timeout:80000});
         const list=await p.evaluate(x=>vxEvents.slice(x),base);
         assert.equal(list.length,e.lines.length);
         for(const [i,row] of list.entries()){
           assert.equal(row[0],'audio/mpeg');assert.ok(Math.abs(row[1]-vx.tracks.find(t=>t[0]===e.lines[i].id)[6]/1000)<.2);
           duration+=row[1];total++;
         }
         assert.equal((await storage()).stories.log[e.id].heard,(1<<e.lines.length)-1);await click('ep-list');await view('.ep-catalog');
       }
       log('Full narration',total,'lines',duration.toFixed(2),'s');
     }
     await click('back');await view('.home-page');await click('nav','reading');
     await click('lit-detail','alice','.lit-grid');await click('lit-open',null,'dialog');await view('#lit-viewport');
     await play('lit-listen');await play('narr-next');await click('narr-hold');
     const resume=(await storage()).stories.places.find(x=>x.bid==='alice');assert.ok(resume?.i>0);
     const title=await get('.lit-reading');await click('lit-listen');await play('lit-listen');
     assert.equal(title,await get('.lit-reading'));await click('lit-listen');
     await p.locator('.lit-token',{hasText:/^bank$/}).first().click();await click('sl-book');
     await view('.sl-panel');await check('reader-practice');
     assert.match(await get('.sl-text mark'),/bank/i);await click('ep-save','practice');await click('close');
     assert.ok((await storage()).stories.saved.some(v=>v.bid==='alice'&&v.focus==='bank'));
     await click('lit-exit');await view('.reading-page');
     log('book resume and save original source for review');
     if(opt('--book')){
       const raw=fs.readFileSync(opt('--book')),sample=JSON.parse(raw);
       await click('lit-import');
       if(apk){await p.evaluate(data=>{window.vxBook=data},raw.toString('base64'));await click('lit-file',null,'dialog')}
       else await p.locator('#lit-file').setInputFiles({name:'Voice.wba',mimeType:'application/octet-stream',buffer:raw});
       await view('#lit-file-info .vx-book-ready');await p.click('#lit-submit');await view('#spoken-info:not(:empty)');
       const bookId=(await storage()).reading.books[0].id;
       await click('lit-open',null,'dialog');await view('#lit-viewport');
       await p.locator('.lit-token').first().click();
       await play('lit-excerpt','line','audio/mpeg','dialog');assert.equal(await p.evaluate(()=>vxBlob.size),Buffer.from(sample.lines[0].mp3,'base64').length);
       await click('sl-book');await view('.sl-panel');
       await play('sl-play');assert.equal(await p.evaluate(()=>vxBlob.size),Buffer.from(sample.lines[0].mp3,'base64').length);
       await check('wba-practice');await click('ep-save','practice');await click('close');await click('lit-exit');
       const note=(await storage()).stories.saved.find(v=>v.bid===bookId);assert.ok(note);
       await click('ep-list');await click('ep-book');await play('ep-play-saved',note.id);
       assert.equal(await p.evaluate(()=>vxBlob.size),Buffer.from(sample.lines[0].mp3,'base64').length);
       await click('back');await silent();log('imported WBA source is retained on replay');
     }
     await p.reload();await view('.home-page');await click('ep-list');await click('ep-book');
     assert.ok(await p.locator('.ep-book-row').count()>=2);
     assert.equal((await storage()).stories.log.tea.first,2);log('restored first score, notebook and audio history');
   }

   assert.deepEqual(errors,[]);log('no outside network or page errors',requests.length,'assets');
 }catch(error){
   console.log('Problems',errors.slice(-3),await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>'-'));
   await shot('problem').catch(()=>{});throw error;
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
