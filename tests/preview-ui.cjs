/* Check the reading-to-vocabulary workflow without changing a wordbook score. */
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
   await click('nav','reading');await view('.reading-page');
   await click('lit-detail','alice','.lit-grid');await click('lp-open','alice','dialog');await check('list');await assertEnglish();
   assert.equal(await p.locator('.lp-list .lp-item').count(),6);
   await click('lp-reveal');await check('reveal');await assertEnglish();
   await click('lp-hide');await check('all');await assertEnglish();
   await click('lp-hide');await click('lp-more');assert.ok(await p.locator('.lp-item').count()>6);
   const word=await get('.lp-title b'),before=await storage();
   await click('lp-save');const current=await storage(),item=current.reading.cards[0];
   assert.equal(item.term,word);assert.equal(item.quote.slice(item.offset,item.offset+word.length),word);
   if(before.books)assert.deepEqual(current.books.memo,before.books.memo);
   await click('lp-save');assert.equal((await storage()).reading.cards.length,current.reading.cards.length);
   await click('lp-find');await view('.lit-token.returning');assert.equal(await get('.returning'),word);await check('jump');
   await click('lp-open',null,'.lit-audio');await view('.lp-list');await click('lp-done');await closed();
   assert.equal(await get('.lit-token.starred'),word);
   log('Preview, reveal, save once, exact source, reader toolbar and mark');
   await p.reload();await view('.hero');assert.equal((await storage()).reading.cards[0].term,word);
   log('Saved a restorable note without claiming a wordbook review');
   await click('nav','books');await click('bk-plan','tem8');await click('bk-confirm');await closed();
   await click('nav','reading');await click('lit-detail','alice','.lit-grid');await click('lp-open','alice','dialog');await click('lp-filter','1');
   await check('active');await assertEnglish();
   assert.ok(await p.locator('.lp-item').count()>0);
   assert.ok(/专业八级|TEM-8/.test(await get('.lp-filters')));await click('lp-reveal');await check('choice');
   await click('lp-done');await view('#lit-viewport');
   assert.equal((await storage()).books.active,'tem8');
   log('Active book filter and reveal return to the original passage');

   assert.deepEqual(errors,[]);log('no outside network or page errors',requests.length,'assets');
 }catch(error){
   console.log('Problems',errors.slice(-3),await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>'-'));
   await shot('problem').catch(()=>{});throw error;
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
