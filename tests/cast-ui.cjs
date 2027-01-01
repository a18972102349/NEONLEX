/* Verify role alignment and continuous reading through a real media element with the network confined to local fixtures. */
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
     if((b.dataset.a?.startsWith('ep-')||b.dataset.a?.startsWith('sl-')||b.dataset.a?.startsWith('cp-'))&&b.scrollWidth>b.clientWidth+3)words.push((b.getAttribute('data-a')||b.className)+' clipped');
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
   p.setDefaultTimeout(45000);p.setDefaultNavigationTimeout(300000);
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
     const A=Audio,W=Worker,old=URL.createObjectURL.bind(URL),counts=new Map();let prior;
     window.Audio=function(...args){const a=new A(...args);a.addEventListener('playing',()=>{const key=a.currentSrc||a.src;if(prior===key)return;prior=key;window.vxBlob=counts.get(key);window.vxPlayer=a;vxEvents.push([window.vxBlob?.type,a.duration,a.playbackRate,a.currentTime])});return a};
     window.Worker=class extends W{
       constructor(...args){super(...args);this.addEventListener('message',e=>{if(e.data?.error)vxError.push(e.data.error)})}
       postMessage(data,transfer){if(data.action==='load')vxEngines.push(data.hd?'hd':'basic');return super.postMessage(data,transfer)}
     };
     URL.createObjectURL=x=>{const key=old(x);if(x.type.startsWith('audio/'))counts.set(key,{size:x.size,type:x.type});return key};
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
   const oz=args.includes('--oz'),bid=oz?'oz':'pride';
   const tracks=vx.tracks.filter(x=>x[2]==='cast'&&x[0].startsWith(oz?'oz-':'austen-'));
   assert.equal(tracks.length,oz?77:73);
   const cast=oz?require('../src/cyclone.json'):require('../src/chapter.json'),en=args.includes('--english');
   const names=en?{D:'Mrs Bennet',N:'Narrator',M:'Mr Bennet'}:{D:'班纳特太太',N:'旁白',M:'班纳特先生'};
   const row=async i=>{
      const t=tracks[i],part=cast.parts[i];
      assert.equal(t[0],part[0]);
      await p.waitForFunction(([z,txt])=>window.vxBlob?.size===z&&window.vxPlayer&&!window.vxPlayer.paused&&document.querySelector('.lit-reading')?.innerText.replace(/\s+/g,' ').trim()===txt,[t[5],t[1]],{timeout:16000});
      assert.equal(await p.evaluate(()=>vxBlob.type),'audio/mpeg');
      assert.equal((await get('.lit-reading')).replace(/\s+/g,' ').trim(),t[1]);
      assert.ok((await get('#lit-audio-text')).includes(names[part[2]]),await get('#lit-audio-text'));
   };
   const start=async which=>{let a=await n();await click('cp-start',which);await wait(a,'audio/mpeg')};
   await click('ep-list');await view('.ep-catalog');await el('cp-about',bid).scrollIntoViewIfNeeded();await check('catalog');
   await click('cp-about',bid);await check('cast');await assertEnglish();
   if(oz&&!args.includes('--complete')){
     await require('./oz-ui.cjs')({click,view,check,step,assertEnglish,n,wait,p,el,get,vx,tracks,cast,storage,en,log,row,start,engine,file,apk,args});
     assert.deepEqual(errors,[]);log('No external calls or page errors',requests.length,'assets');return;
   }
   if(!oz&&args.includes('--study')){
     await click('cp-menu');await check('scenes');await assertEnglish();
     let begin=await n();await click('cp-pick','15');await wait(begin,'audio/mpeg');await row(15);
     begin=await n();await click('narr-prev');await wait(begin,'audio/mpeg');await row(14);
     begin=await n();await click('narr-next');await wait(begin,'audio/mpeg');await row(15);
     assert.match(await get('#lit-audio-text'),/16\/73/);
     await click('lit-exit');await view('.ep-catalog');await click('cp-about','pride');await click('cp-quiz');await check('challenge');await assertEnglish();
     for(let i=0;i<cast.questions.length;i++){
       const question=cast.questions[i];await click('cp-answer',i+'|'+(i===2?0:question.key));await view('.cp-evidence');await assertEnglish();
       if(i===0){await check('solution');await click('close');await click('cp-about','pride');await click('cp-quiz');await view('.cp-evidence')}
       if(i===2){
         await check('miss');const rec=(await storage()).stories;
         assert.ok(rec.saved.some(x=>x.bid==='pride'&&x.focus==='impossible'&&x.missed));
         assert.equal(rec.chapter.answers.length,3);
         if(!file&&!apk&&!en){await p.reload();await view('.home-page');await click('ep-list');await click('cp-about','pride');await click('cp-quiz');await view('.cp-evidence');assert.match(await get('#panelTitle'),/3 \/ 6/)}
       }
       if(i===4){const at=await n();await click('cp-evidence',String(i));await wait(at+1,'audio/mpeg');assert.equal(await p.evaluate(()=>vxBlob.size),tracks[61][5])}
       await click('cp-next',String(i));
     }
     await check('recap');await assertEnglish();assert.match(await get('.cp-wrapup'),/5 \/ 6/);
     await click('cp-again');await view('.cp-task');assert.equal((await storage()).stories.chapter.first,5);await click('close');await click('cp-about','pride');
     log('Scene jump, cross-page navigation, six questions, evidence playback and repeat');
   }
   await start('first');await row(0);await check('reading');await assertEnglish();
   if(args.includes('--complete')){
     for(let i=0;i<tracks.length;i++){
       if(i){await wait(i,'audio/mpeg');await row(i)}
       if(i===5||i===19||i===57)await shot('role-'+i);
       if(!args.includes('--realtime'))await p.evaluate(()=>{vxPlayer.currentTime=Math.max(.05,vxPlayer.duration-.12)});
       if(!((i+1)%15))log(i+1,'segments');
     }
     await p.waitForFunction(()=>!document.querySelector('.narr-strip'),null,{timeout:30000});
     assert.equal(await n(),tracks.length);
     assert.ok(!(await storage()).stories.places.some(x=>x.bid===bid+'-chapter-1'));
     await p.waitForTimeout(1200);assert.equal(await n(),tracks.length);
     assert.deepEqual(await p.evaluate(()=>vxEngines),[]);await check('complete');
     log('All '+tracks.length+' performances played, chapter 1 stopped and cleared its separate resume point');
   }else{
     for(let i=1;i<=5;i++){
       const a=await n();await click('narr-next');await wait(a,'audio/mpeg');await row(i);
     }
     await check('first-conversation');await click('narr-hold');
     const mark=(await storage()).stories.places.find(x=>x.bid==='pride-chapter-1');assert.equal(mark.i,6);
     await click('lit-exit');await view('.ep-catalog');await click('cp-about','pride');await check('resume');
     await start('resume');await row(5);await click('lit-listen');
     await p.locator('.lit-token',{hasText:/^let$/i}).first().click();await view('dialog[open]');await check('context');await assertEnglish();
     assert.match(await get('dialog[open]'),en?/rent/i:/出租/);
     let point=await n();await click('lit-excerpt','part','dialog');await wait(point,'audio/mpeg');
     assert.equal(await p.evaluate(()=>vxBlob.size),tracks[5][5]);assert.ok(await p.evaluate(()=>vxPlayer.currentTime>.35));
     point=await n();await click('lit-excerpt','line','dialog');
     for(let i=3;i<=5;i++){
       await wait(point+i-3,'audio/mpeg');assert.equal(await p.evaluate(()=>vxBlob.size),tracks[i][5]);
       if(i!==5)await p.evaluate(()=>{vxPlayer.currentTime=vxPlayer.duration-.1});
     }
     await click('sl-book');await view('.sl-panel');await check('practice');await assertEnglish();
     let a=await n();await click('sl-play');await wait(a,'audio/mpeg');assert.equal(await p.evaluate(()=>vxBlob.size),tracks[5][5]);
     await click('ep-save','practice');await click('close');await click('lit-exit');await view('.ep-catalog');
     const note=(await storage()).stories.saved.find(v=>v.bid==='pride');assert.ok(note);
     await click('ep-book');await check('notebook');
     a=await n();await click('ep-play-saved',note.id);await wait(a,'audio/mpeg');assert.equal(await p.evaluate(()=>vxBlob.size),tracks[5][5]);
     await click('ep-origin',note.id);await view('.lit-token.returning');assert.equal((await get('.lit-token.returning')).toLowerCase(),'let');
     log('Role labels, chapter resume, in-context meaning, AB practice and notebook all use the same recording');
   }

   assert.deepEqual(errors,[]);log('no outside network or page errors',requests.length,'assets');
 }catch(error){
   console.log('Problems',errors.slice(-3),await p.evaluate(()=>[window.vxEvents?.length,window.vxBlob?.size,document.getElementById('lit-audio-text')?.innerText]),await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>'-'));
   await shot('problem').catch(()=>{});throw error;
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
