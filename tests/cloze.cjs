/* Verify the optional sentence drill preserves earlier grades and drafts. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const origin='https://wordbay.test/',dist=path.resolve(__dirname,'../dist');
const target=process.argv[2]||path.join(dist,'index.html');
(async()=>{
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,timeout:120000});
 try{
   const p=await b.newPage({viewport:{width:390,height:844},locale:'zh-CN',isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   p.setDefaultTimeout(45000);p.setDefaultNavigationTimeout(150000);
   const errors=[],network=[];
   p.on('pageerror',e=>{errors.push(e.message);console.log('Page error',e.message)});
   await p.route('**/*',r=>{
      const u=r.request().url();
      if(u===origin)return r.fulfill({path:target,contentType:'text/html; charset=utf-8'});
      if(u.startsWith(origin+'voice/'))return r.fulfill({path:path.join(dist,'voice',path.basename(u)),contentType:'application/octet-stream'});
      if(u.startsWith(origin))return r.abort();
      network.push(u);return r.abort();
   });
   const c=(a,k)=>p.locator('[data-a="'+a+'"]'+(k?'[data-p="'+k+'"]':'')).first().click(),wait=q=>p.waitForSelector(q);
   const snap=async(n)=>{
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(process.env.OUT&&engine==='chromium')await p.screenshot({path:path.join(process.env.OUT,n+'.png')});
   };
   const books=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')).books);
   const answer=async s=>{await p.fill('#bk-input',s);await c('bk-submit');await wait('.bk-complete')};
   await p.goto(origin);await wait('.hero');await c('bk-mode','book');await c('bk-plan','cet4');
   await c('bk-pref','method|spell');await c('bk-pref','goal|5');await c('bk-confirm');
   await c('bk-start');await p.fill('#bk-input','access');await c('bk-submit');await c('bk-next');
   await p.fill('#bk-input','halfway');await c('bk-leave');await wait('.bk-dashboard');
   const original=await books();assert.equal(original.memo.access.i,1);
   await c('bk-dict');await p.fill('#bk-search','access');await c('bk-word','access');await snap('cloze-word');
   await c('bk-cloze','access');await wait('.bk-cloze');await snap('cloze-attempt');
   const phrase=await p.locator('.bk-cloze h1').innerText();
   assert.ok(phrase.includes('_____')&&!phrase.toLowerCase().includes('access'));
   assert.equal(await p.locator('.bk-study .sound').count(),0);
   await p.fill('#bk-input','ac');await c('bk-hint');await wait('.bk-cloze-hint');await snap('cloze-reveal');
   assert.equal(await p.inputValue('#bk-input'),'ac');
   assert.ok(await p.locator('.bk-cloze-hint .sound').count());
   await answer('access');assert.match(await p.innerText('.bk-feedback'),/借助提示/);
   assert.match(await p.innerText('.bk-complete'),/access/i);
   await snap('cloze-answer');await c('bk-next');await wait('.bk-cloze');
   await answer('ACCESS');await c('bk-next');await wait('.bk-end');
   assert.match(await p.innerText('.finish-stats'),/重练答对/);await c('bk-leave');await wait('.browse-page');
   await p.fill('#bk-search','color');await c('bk-word','color');await c('bk-cloze','color');await answer('colour');
   assert.match(await p.innerText('.bk-feedback'),/独立答对/);
   await c('bk-next');await c('bk-leave');await wait('.browse-page');
   console.log('PASS '+engine+' hide, hint, reveal, correction, alternative spelling');
   await p.setViewportSize({width:320,height:640});
   await p.fill('#bk-search','');await c('bk-quiz-group');await snap('cloze-options');
   await c('bk-unit','0|cloze');await wait('.bk-cloze');await snap('cloze-mini');
   await c('bk-show');await wait('.bk-complete');await c('bk-leave');await wait('.browse-page');
   const copy=await books();for(const k of ['runs','plans','memo','known','stars'])assert.deepEqual(copy[k],original[k],k);
   assert.equal(Object.values(copy.days)[0].cet4.extra,4);
   await c('nav','home');await c('bk-start');assert.equal(await p.inputValue('#bk-input'),'halfway');
   console.log('PASS '+engine+' four free attempts preserved the active spelling draft and next review');
   await c('bk-show');await wait('.bk-feedback');
   for(let i=0;i<12;i++){
     await c('bk-next');
     if(await p.locator('.bk-end').count())break;
     await c('bk-show');
   }
   await wait('.bk-end');const when=(await books()).memo;await c('bk-cloze');await wait('.bk-cloze');await c('bk-show');
   assert.deepEqual((await books()).memo,when);assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
   console.log('PASS '+engine+' start sentence practice directly from the recap, unchanged grades');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
