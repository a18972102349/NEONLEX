/* Optional integration tests. Install Playwright and a Chromium browser for this test only.
   Pass BROWSER_PATH or install Playwright's matching Chromium. Never uses a personal profile. */
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs');
const M=require('../src/memory.js'),scenes=require('../src/scenes.js');
const read=k=>fs.readFileSync(path.join(__dirname,'../src',k),'utf8');
const words=M.parseWords(read('words.txt'),read('transfer.txt'));
const dict=Object.fromEntries(words.map(w=>[w.id,w]));
const target=process.argv[2]||pathToFileURL(path.join(__dirname,'../dist/index.html')).href;
const executablePath=process.env.BROWSER_PATH||undefined, errors=[];
const checks=[];
const pass=t=>{checks.push(t);console.log('PASS '+t)};
const loc=(p,a,v)=>p.locator('[data-a="'+a+'"]'+(v!==undefined?'[data-p="'+v+'"]':'')).first();
const click=async(p,a,v)=>await loc(p,a,v).click({timeout:9000});
const memory=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')));
const setDay=async(p,n)=>p.clock.setFixedTime(new Date(2026,9,2+n,12,30));
const fixture=t=>{Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{lang:'en-US',localService:true}],speak(u){window.spoken=(window.spoken||[]).concat(u.text);u.onstart?.();setTimeout(()=>u.onend?.(),30)},cancel(){}}});window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
   let track=null;
   Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
    const ctx=new AudioContext();const dest=ctx.createMediaStreamDestination();
    const source=ctx.createConstantSource();source.offset.value=0;source.connect(dest);source.start();
    window.track=dest.stream.getAudioTracks()[0];return dest.stream;
   }}});
};
async function validateLayout(p){
 const issues=await p.evaluate(()=>{const els=[...document.querySelectorAll('button,h1,.tag,.word-link,.answer,.mode,.surface,.focus-actions,.nav-item,.hero p,.line-text')];const extra=els.filter(e=>e.scrollWidth>e.clientWidth+3&&e.clientWidth>0).map(e=>e.className+' '+e.innerText.slice(0,32));if(document.body.scrollWidth>innerWidth+1)extra.push('body overflow');return extra});
 assert.deepEqual(issues,[]);
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath});
 async function make(width=390,height=844,withMocks=true){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'zh-CN',isMobile:width<740,hasTouch:width<740,reducedMotion:'reduce',acceptDownloads:true});
  p.setDefaultTimeout(13000);
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
  if(withMocks)await p.addInitScript(fixture);
  await setDay(p,0);await p.goto(target);await p.waitForSelector('.hero');
  return p;
 }
 try{
 const p=await make();
 assert.match(await p.locator('.hero h1').innerText(),/咖啡店点单/);
 await click(p,'settings');await click(p,'pref','minutes|5');await click(p,'apply');await click(p,'start');
 assert.equal((await memory(p)).session.queue.length,12);
 await click(p,'star');await click(p,'play');
 // When file: loads the split-resources build, the packaged clip fails asynchronously
 // before the device fallback runs. Assert the actual recorded utterance after it arrives.
 await p.waitForFunction(()=>window.spoken?.length>0);
 assert.equal((await p.evaluate(()=>window.spoken)).at(-1),'to go');
 await click(p,'next');await click(p,'leave');await p.waitForSelector('.hero');await p.reload();await click(p,'start');
 assert.equal(await p.locator('.word-title h1').innerText(),'latte');
 pass('Saved progress, favorite, time preference and simulated speech invocation after reload');
 for(let i=0;i<3;i++)await click(p,'next');
 for(const w of words.slice(0,4)){await click(p,'select-answer',w.id);await click(p,'next')}
 await click(p,'hint');await p.reload();await click(p,'start');
 assert.ok(await p.locator('.hint').count());
 const submit=async t=>{await p.locator('#answer').fill(t);await click(p,'submit');await click(p,'next')};
 await submit('TO GO');await submit('latte!');await submit('iced');
 assert.match(await p.locator('.quiz-top h2').innerText(),/回忆/);
 await submit('to go');await submit('medium');
 assert.ok(await p.locator('.end-card').count());assert.match(await p.locator('.finish-stats').innerText(),/3 \/ 4/);
 let db=await memory(p);assert.equal(db.memo[words[0].id].stage,0);assert.equal(db.memo[words[1].id].stage,1);
 assert.equal(db.session,null);pass('5-minute lesson, normalization, assisted answer, interleaved retry and actual recap');
 await click(p,'return');await setDay(p,1);await p.reload();await click(p,'start');
 assert.match(await p.locator('.gap-sentence').innerText(),/soup/);
 assert.equal(await p.locator('.gap-sentence').innerText().then(t=>t.includes('to go')),false);
 const queued=(await memory(p)).session.queue;
 assert.ok(queued.every(t=>t.review&&t.type==='gap'));
 for(const a of queued)await submit(dict[a.id].en);
 db=await memory(p);const days=Object.values(db.days);assert.equal(days[1].delay,4);assert.equal(days[1].delayed,4);
 assert.equal(db.memo[words[0].id].stage,1);assert.equal(db.memo[words[1].id].stage,2);
 await click(p,'return');await click(p,'nav','progress');assert.match(await p.locator('.retention').innerText(),/100%/);
 pass('Next calendar day, new unseen cue, independent recall and schedule advancement');
 await click(p,'lookup');await p.locator('#search').fill('change');
 assert.ok(await p.locator('.word-link span').allTextContents().then(ws=>ws.filter(x=>x==='change').length===2));
 await p.locator('#search').fill('外带');assert.equal(await p.locator('.word-line').count(),1);await click(p,'word','cafe_to-go');
 await click(p,'close');await click(p,'word-filter','收藏');assert.equal(await p.locator('.word-line').count(),1);
 await click(p,'add');await p.fill('[name=en]','take a break');await p.fill('[name=zh]','休息一下');await p.fill('[name=ex]',"Let's take a break.");await p.fill('[name=tr]','我们休息一下。');await p.click('#entry-form [type=submit]');
 assert.equal((await memory(p)).custom[0].gap,"Let's _.");pass('Bilingual search, bookmarks, polysemy and custom cloze generation');
 await click(p,'settings');await click(p,'backup');
 const [file]=await Promise.all([p.waitForEvent('download'),click(p,'export')]);
 const exported=fs.readFileSync(await file.path(),'utf8');const snap=JSON.parse(exported);
 assert.equal(snap.custom[0].en,'take a break');assert.equal(snap.stars[0],'cafe_to-go');
 await p.locator('#restore-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await p.locator('#restore-feedback').getByText('文件无法识别',{exact:false}).waitFor();
 assert.equal((await memory(p)).rev,snap.rev);
 await p.locator('#restore-file').setInputFiles({name:'ok.json',mimeType:'application/json',buffer:Buffer.from(exported)});
 await click(p,'restore');await p.waitForSelector('.hero');assert.deepEqual((await memory(p)).memo,snap.memo);
 pass('JSON export and restore with invalid-backup protection');
 await click(p,'nav','library');await click(p,'word-filter','自建');await click(p,'word');await click(p,'edit');
 await p.fill('[name=zh]','休息片刻');await p.click('#entry-form [type=submit]');assert.equal((await memory(p)).custom[0].zh,'休息片刻');
 await click(p,'word');await click(p,'edit');await click(p,'delete-entry');await click(p,'confirm-delete');
 assert.equal((await memory(p)).custom.length,0);pass('Edit and delete a custom entry after explicit confirmation');
 await click(p,'nav','scenes');
 for(const s of scenes){
    await click(p,'lesson',s.id);assert.equal(await p.locator('.line').count(),6);
    await click(p,'blind');assert.equal(await p.locator('.dim-line').count(),6);await click(p,'reveal-line','0');
    await click(p,'translate');assert.equal(await p.locator('.line .cn').count(),6);await click(p,'comprehend',String(s.key));
    assert.equal(await p.locator('.explain.positive').count(),1);await click(p,'model');assert.equal(await p.locator('.model').count(),1);
    if(s===scenes[0]){
      await click(p,'book-scene');
      await p.locator('.in-word').first().click();await p.waitForSelector('.word-detail');await click(p,'close');
      await click(p,'listen-all');await p.waitForFunction(()=>window.spoken?.at(-1)?.includes('a receipt'));
    }
    await validateLayout(p);await click(p,'back');await p.waitForSelector('.scenes-page');
 }
 assert.equal((await memory(p)).doneScenes.length,24);pass('All 24 dialogues, 144 lines, blind mode, translation, comprehension and open-ended transfer');
 await click(p,'nav','home');
 await click(p,'drill','listen');await click(p,'play');await click(p,'as-text');await click(p,'reveal');await click(p,'next');
 await click(p,'range');await click(p,'source','fav');await click(p,'play');await submit('to go');await click(p,'return');
 await click(p,'drill','gap');await click(p,'reveal');await click(p,'leave');await p.waitForSelector('.hero');
 await click(p,'drill','build');await click(p,'build');await click(p,'unbuild');await click(p,'build');await click(p,'reset-build');
 const ex=(await p.locator('.build-translation').innerText());const exw=words.find(x=>x.tr===ex);assert.ok(exw);
 for(const word of exw.ex.replace(/[.,?!;:]+$/,'').split(/\s+/)){
   const el=p.locator('.bank .token:not(:disabled)').filter({hasText:new RegExp('^'+word.replaceAll("'","’").replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')+'$')}).first();
   await el.click();
 }
 await click(p,'submit');assert.equal(await p.locator('.feedback.yes').count(),1);await click(p,'leave');await p.waitForSelector('.hero');
 pass('Listening fallback, drill source switching, cloze and sentence ordering with undo');
 await click(p,'drill','speak');await click(p,'play');await click(p,'record');
 await p.waitForSelector('.recording');await p.waitForTimeout(550);await click(p,'record');await p.waitForSelector('[data-a=replay]');
 assert.equal(await p.evaluate(()=>window.track.readyState),'ended');
 await click(p,'replay');await click(p,'self','yes');assert.equal(await p.locator('[data-a=replay]').count(),0);
 assert.ok(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('blob:'));
 assert.deepEqual((await memory(p)).memo,snap.memo);
 pass('Synthetic silent audio track, recording/replay lifecycle, no microphone data in state');
 await click(p,'leave');await p.waitForSelector('.hero');
 await click(p,'start');await setDay(p,2);await click(p,'next');await p.waitForSelector('.hero');
 assert.equal((await memory(p)).session,null);pass('Mid-session date change safely retires stale steps');
 await p.close();
 for (const [w,h] of [[320,568],[360,740],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
  const page=await make(w,h,false);
  await validateLayout(page);await click(page,'start');await validateLayout(page);
  await click(page,'leave');await page.waitForSelector('.hero');await validateLayout(page);
  for(const route of ['scenes','library','progress']){await click(page,'nav',route);await validateLayout(page)}
  await page.close()
 }
 pass('Viewport audit at widths 320, 360, 390, 430, 768, 1024 and 1440');
 assert.deepEqual(errors,[]);console.log(checks.length+' browser integration groups passed, no uncaught errors.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
