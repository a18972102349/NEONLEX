/* Browser integration and audio audit. No speech API mocks. Run with --web,
   --hd path.wbv, --file path.html, or --apk extracted-assets.html. */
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
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,timeout:240000,args:engine==='chromium'?['--disable-gpu']:[]});
 const width=Number(opt('--width'))||390;
 const p=await b.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
 const el=(a,k=null,root='')=>p.locator(root+' [data-a="'+a+'"]'+(k==null?'':'[data-p="'+k+'"]')).first();
 const click=(...args)=>el(...args).click();
 const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.png')})};
 const step=async txt=>{await p.waitForTimeout(90);const issues=await p.evaluate(()=>{
    const box=document.querySelector('dialog[open]')||document.body,words=[];
    if(document.documentElement.scrollWidth>innerWidth+1)words.push('page width');
    for(const b of box.querySelectorAll('button,.vx-card,.narr-strip,.vx-voice,.vx-opt,.vx-setup')){
     if(!b.offsetWidth)continue;
     const r=b.getBoundingClientRect();
     if((r.left<-1||r.right>innerWidth+1)&&!b.closest('.scroller,.filters,.chips,.lit-categories,.lit-saved,.lit-filters,.lit-featured,.ear-options,.category-list'))words.push((b.getAttribute('data-a')||b.className)+' outside');
     if((b.className.includes('vx-')||b.dataset.a?.startsWith('narr-'))&&b.scrollWidth>b.clientWidth+3)words.push((b.getAttribute('data-a')||b.className)+' clipped');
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
 const modelName=async(name,idx)=>{
    const prev=await n();await click('vx-style',name);
    await wait(prev,'audio/wav');
    assert.equal(await p.evaluate(()=>window.vxEngines.at(-1)),'hd');
    assert.ok(await p.locator('#vx-stage').innerText().then(x=>/practice|试听|voice/i.test(x)),await p.locator('#vx-stage').innerText());
    await dump('voice-'+idx+'.wav');await shot('hd-'+idx);
    log('HD',name,await p.evaluate(()=>window.vxEvents.at(-1)));
 };
 try{
   p.setDefaultTimeout(60000);p.setDefaultNavigationTimeout(300000);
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
   await shot('home');
   await click('vx-open');await p.waitForSelector('.vx-panel,.vx-card');
   await step('voice panel');await shot('voices');
   let count=await n();await click('vx-demo','ai');await wait(count,'audio/mpeg');
   assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='e01')[5]);
   await dump('studio.mp3');await shot('audition');
   count=await n();await click('vx-demo','classic');await wait(count,'audio/mpeg');
   assert.notEqual(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='e01')[5]);
   await click('vx-sample','w2');await click('vx-ai');
   assert.equal(await el('vx-ai').getAttribute('aria-checked'),'false');
   await click('close');await click('vx-open');assert.equal(await el('vx-ai').getAttribute('aria-checked'),'false');
   await click('vx-ai');log('A/B, true recording sizes and voice preference');
   if(hd&&!file&&!apk){
     await p.locator('#vx-file').setInputFiles({name:'bad.wbv',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});
     await p.waitForTimeout(280);assert.equal(await el('vx-style').count(),0);
     await p.locator('#vx-file').setInputFiles(path.resolve(hd));await el('vx-style').waitFor({state:'visible',timeout:90000});
     await p.reload();await p.waitForSelector('.hero');await p.waitForTimeout(300);await click('vx-open');
     assert.equal(await el('vx-hd').getAttribute('aria-checked'),'true');log('HD installation and persisted file');
   }
   if(file||apk||hd){
      for(const [i,v]of ['af_heart','am_michael','af_bella','am_fenrir'].entries()){
        if(i&&!args.includes('--voices'))break;
        await modelName(v,i);
      }
      await click('vx-hd');assert.equal(await el('vx-style').count(),0);
      await click('vx-hd');assert.equal(await el('vx-style').count(),1);
   }
   await click('close');await click('nav','reading');await click('lit-detail','alice','.lit-grid');await click('lit-open',null,'dialog');
   await p.waitForSelector('#lit-viewport');await click('lit-design');await click('narr-keep');await click('narr-keep');
   await click('vx-open',null,'dialog');await click('vx-back');await click('close');
   count=await n();await click('lit-listen');await wait(count,'audio/mpeg');
   assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='alice-0')[5]);
   await p.waitForSelector('.lit-reading');
   await p.waitForFunction(()=>!!(globalThis.CSS?.highlights?.has('wordbay-cue')||document.querySelector('.lit-token.vx-current')));
   log('Measured word alignment on a studio recording');
   await click('narr-hold');const t=await p.evaluate(()=>vxPlayer.currentTime);
   await p.waitForTimeout(500);assert.ok(Math.abs(t-await p.evaluate(()=>vxPlayer.currentTime))<.06);
   await click('narr-hold');await click('narr-rate');
   await click('narr-loop');await click('narr-gap');await step('reader');await shot('reader');
   count=await n();await click('narr-next');await wait(count,'audio/mpeg');
   assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='alice-1')[5]);
   count=await n();await click('narr-prev');await wait(count,'audio/mpeg');
   count=await n();await p.evaluate(()=>{vxPlayer.currentTime=vxPlayer.duration-.1});
   await p.waitForTimeout(540);assert.match(await p.locator('#lit-audio-text').innerText(),/跟读|Your turn/);
   await wait(count,'audio/mpeg');assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='alice-0')[5]);
   await click('narr-loop');await click('lit-listen');
   assert.equal(await p.locator('.narr-strip').count(),0);
   log('Real pause, speed, repeat, shadowing gap, next, previous and stop');
   await click('lit-exit');
   if(opt('--book')){
     const raw=fs.readFileSync(path.resolve(opt('--book'))),sample=JSON.parse(raw.toString('utf8'));
     const attach=async bytes=>{
       if(apk){
         await p.evaluate(data=>{window.vxBook=data},bytes.toString('base64'));
         await click('lit-file',null,'dialog');
       }else await p.locator('#lit-file').setInputFiles({name:'Voice.wba',mimeType:'application/octet-stream',buffer:bytes});
     };
     await click('lit-import');await attach(Buffer.from('{"format":"invalid"}'));
     await p.waitForFunction(()=>!!document.querySelector('#lit-error')?.textContent);
     await attach(raw);await p.waitForSelector('#lit-file-info .vx-book-ready');
     await p.click('#lit-submit');await p.waitForSelector('#spoken-info:not(:empty)');
     const bookId=await p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')).reading.books[0].id);
     await click('lit-open',null,'dialog');await p.waitForSelector('#lit-viewport');
     count=await n();await click('lit-listen');await wait(count,'audio/mpeg');
     assert.equal(await p.evaluate(()=>vxBlob.size),Buffer.from(sample.lines[0].mp3,'base64').length);
     assert.match(await p.innerText('#lit-audio-text'),/我的配音/);
     await shot('audio-book');
     await p.locator('[data-lit-line="1"] .lit-token').first().click();await p.waitForSelector('.lit-gloss');
     assert.equal(await p.locator('.narr-strip').count(),0);
     count=await n();await click('lit-continue');await wait(count,'audio/mpeg');
     assert.equal(await p.evaluate(()=>vxBlob.size),Buffer.from(sample.lines[1].mp3,'base64').length);
     await click('lit-listen');await click('lit-exit');
     await click('lit-import');await attach(raw);await p.waitForSelector('#lit-file-info .vx-book-ready');await p.click('#lit-submit');
     await p.waitForSelector('#spoken-info:not(:empty)');
     assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')).reading.books.length),1);
     assert.equal(await p.evaluate(()=>localStorage.getItem('wordbay.zh.study.v1').includes('wordbay-spoken-v1')),false);
     await click('lit-delete',null,'dialog');await click('lit-remove',null,'dialog');
     await p.waitForTimeout(120);
     assert.equal(await p.evaluate(id=>new Promise(resolve=>{const req=indexedDB.open('wordbay.spoken');req.onsuccess=()=>{const db=req.result,q=db.transaction('books').objectStore('books').count(id);q.onsuccess=()=>{db.close();resolve(q.result)}}}),bookId),0);
     log('Original Qwen audio book import, definition, resume, replace and removal');
   }
   await click('settings');await p.locator('#english-only').check();await click('vx-open',null,'dialog');
   await step('English');await shot('english');
   assert.doesNotMatch(await p.locator('dialog').innerText(),/[\u4e00-\u9fff]/);
   await click('vx-back');await click('apply');
   await click('nav','home');await click('ear-open');await step('ear');await shot('ear');
   count=await n();await click('ear-play','line');await wait(count,'audio/mpeg');
   assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(x=>x[0]==='e01')[5]);
   await click('ear-play','line');await click('vx-open');await click('close');
   assert.deepEqual(errors,[]);assert.deepEqual(await p.evaluate(()=>vxError),[]);
   log('English UI, listening and network isolation',engine,new Set(requests).size,'files');
 }catch(e){
   await shot('failure').catch(()=>{});
   console.log('Audio diagnostics',await p.evaluate(()=>[window.vxError?.slice(-2),window.vxEvents?.slice(-2),window.vxEngines,document.querySelector('#vx-stage')?.textContent,document.querySelector('#lit-audio-text')?.textContent,document.body.innerText.slice(-145)]).catch(()=>'-'));
   throw e;
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
