/* Exercise Web Audio with a deliberately unsupported HTML media element. */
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
   await p.addInitScript(()=>{
     window.audioStarts=[];window.audioStops=0;
     window.wbNotices=[];new MutationObserver(()=>{let v=document.querySelector('#notice')?.textContent;if(v&&wbNotices.at(-1)!==v)wbNotices.push(v)}).observe(document,{childList:true,subtree:true});HTMLMediaElement.prototype.play=function(){return Promise.reject(new DOMException('test','NotSupportedError'))};
     if(!window.AudioBufferSourceNode)return;
     const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop;
     proto.start=function(when,offset,...args){
       audioStarts.push({duration:this.buffer?.duration||0,at:offset||0,when:performance.now()});
       return start.call(this,when,offset,...args);
     };
     proto.stop=function(...args){audioStops++;return stop.apply(this,args)};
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
   const size=()=>p.evaluate(()=>audioStarts.length);
   const waitCount=async n=>p.waitForFunction(i=>audioStarts.length>=i,n,{timeout:15000});
   const seek=async v=>p.locator('#sl-seek').evaluate((x,n)=>{x.value=n;x.dispatchEvent(new Event('input',{bubbles:true}))},v);
   await click('ep-list');await view('.ep-catalog');
   const selected=el('ep-open','crow');
   await selected.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await selected.click();await view('.ep-frame');await click('ep-play');
   const supported=await p.evaluate(()=>!!(window.AudioContext||window.webkitAudioContext));
   if(supported){
     await waitCount(1);await p.waitForTimeout(350);
     await p.waitForFunction(()=>CSS.highlights?.has('wordbay-cue')||document.querySelector('.ep-token.vx-current'),null,{timeout:8000});
     await click('ep-play');assert.equal(await p.evaluate(()=>audioStops),1);
     await click('ep-rate');await click('ep-play');await waitCount(2);
     const [first,resume]=await p.evaluate(()=>audioStarts);
     assert.ok(resume.at>.12&&Math.abs(resume.duration*1.15-first.duration)<.06,JSON.stringify([first,resume]));
     await click('ep-lab');await view('.sl-panel');await seek(110);await click('sl-a');await seek(173);await click('sl-b');
     await waitCount(5);const ab=await p.evaluate(()=>audioStarts.slice(2,5));
     assert.ok(ab.every(r=>r.at>.6&&Math.abs(r.at/ r.duration-.11)<.015),JSON.stringify(ab));
     await click('sl-play');const paused=await size();await p.waitForTimeout(1050);
     assert.equal(await size(),paused);await click('sl-clear');await click('sl-focus');await waitCount(paused+1);
     const actual=await p.evaluate(()=>audioStarts.at(-1));assert.ok(actual.at>3.8);
     await click('close');const after=await size();await p.waitForTimeout(500);assert.equal(await size(),after);
     assert.ok(await p.evaluate(()=>audioStops>=5));
     log('Web Audio decoded original speech, moved the word cursor, supported speed, resume and precise A–B loops, and released sources',ab.map(x=>x.at));
   }else{
     await p.waitForFunction(()=>/浏览器无法播放|Audio playback failed/.test(document.body.innerText),null,{timeout:15000});
     await shot('unavailable');
     assert.ok(!(await storage()).stories.log.crow.heard);
     log('No decoder is available. Clear guidance, no listening credit.');
   }

   assert.deepEqual(errors,[]);log('no outside network or page errors',requests.length,'assets');
 }catch(error){
   console.log('Problems',await p.evaluate(()=>[audioStarts,audioStops,document.querySelector('#sl-state')?.textContent,wbNotices]),errors.slice(-3),await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>'-'));
   await shot('problem').catch(()=>{});throw error;
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
