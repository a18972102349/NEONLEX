/* Contextual meanings, correct / wrong, wrong-only retry, word history and compact displays. */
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
      if(/^(https?|wss?):/.test(u))network.push(u);return r.abort();
   });
   const c=(a,k)=>p.locator('[data-a="'+a+'"]'+(k?'[data-p="'+k+'"]':'')).first().click(),wait=q=>p.waitForSelector(q);
   const snap=async(n)=>{
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(process.env.OUT&&engine==='chromium')await p.screenshot({path:path.join(process.env.OUT,n+'.png')});
   };
   const books=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')).books);
   const bk=require('../src/book-core.js').create(require('../src/book-data.cjs')());
   const press=(a,param)=>p.locator('dialog [data-a="'+a+'"]'+(param===undefined?'':'[data-p="'+param+'"]')).first().click();
   const state=()=>p.locator('dialog .lx-round').evaluate(node=>JSON.parse(node.dataset.round));
   const sample=()=>p.locator('dialog .lx-check-line>p').textContent();
   const fit=async()=>{
     const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('dialog,dialog .sheet-scroll,.lx-check,.lx-check summary,.lx-check p,.lx-check button,.lx-check .lx-join')).filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+2).map(x=>[x.className,x.scrollWidth-x.clientWidth,x.textContent.slice(0,55)]));
     assert.deepEqual(bad,[]);
   };
   await p.goto(origin);await wait('.hero');await c('bk-mode','book');await c('bk-plan','cet4');await c('bk-confirm');
   await c('bk-dict');await wait('#bk-search');const initial=await books();
   await snap('usage-landing');
   await c('lex-usage','get');await wait('dialog .lx-check[open] .lx-check-options');
   await snap('usage-question');await fit();
   const seen=new Set();
   for(let pos=0;pos<6;pos++){
      const q=await state(),target=q.order[pos],wrong=[0,4].includes(pos),pick=wrong?(target+1)%6:target,answer=bk.index.get.senses[target];
      assert.equal(q.pos,pos);assert.equal(q.answers.length,pos);
      assert.equal(bk.normalize(await sample()),bk.normalize(answer.en));
      assert.ok(!seen.has(answer.en));seen.add(answer.en);
      assert.equal(await p.locator('dialog .lx-check-line .sound').getAttribute('data-p'),answer.en);
      assert.equal(await p.locator('.lx-check-feedback').count(),0);
      await press('lex-pick',pick);
      assert.equal(await p.locator('.lx-round button.hit').textContent(),answer.cn);
      assert.ok((await p.locator('.lx-check-feedback').textContent()).includes(answer.zh));
      assert.equal(await p.locator('.lx-round button:disabled').count(),6);
      assert.equal(await p.locator('.lx-round button.miss').count(),Number(wrong));
      await fit();
      if(pos===0){
        await snap('usage-feedback');
        const prev=await state();await p.locator('.lx-check-feedback .lx-token').first().click();
        await press('lex-back');
        assert.deepEqual(await state(),prev);await wait('.lx-check[open] .lx-check-feedback');
      }
      if(pos!==5)await press('lex-next');
   }
   assert.match(await p.innerText('.lx-check-footer'),/4 \/ 6/);
   const order=(await state()).order;
   await press('lex-wrong');
   assert.deepEqual(new Set((await state()).order),new Set([order[0],order[4]]));
   for(let i=0;i<2;i++){
     await press('lex-pick',(await state()).order[i]);
     if(!i)await press('lex-next');
   }
   assert.match(await p.innerText('.lx-check-footer'),/2 \/ 2/);
   await press('lex-again');assert.equal((await state()).order.length,6);
   await p.locator('.lx-picker summary').click();assert.equal(await p.locator('.lx-picker button').count(),72);
   await press('lex-usage','little');await wait('.lx-check[data-key=little][open]');await snap('usage-little');
   await p.locator('.lx-index summary').click();
   assert.equal(await p.locator('.lx-index .lx-example').count(),5);
   await p.locator('.lx-index').evaluate(e=>e.scrollIntoView({block:'start'}));
   await snap('usage-reference');await fit();
   await p.emulateMedia({colorScheme:'dark'});
   await p.setViewportSize({width:320,height:640});
   await p.locator('.lx-picker summary').click();await press('lex-usage','by');
   await wait('.lx-check[data-key=by][open]');await fit();await snap('usage-small');
   await press('lex-pick',0);await fit();await press('close');
   await p.fill('#bk-search','a little');await c('lex-word','a little');await press('lex-usage','little');
   await wait('.lx-check[data-key=little][open]');await press('lex-back');assert.equal(await p.locator('dialog h1').textContent(),'a little');await press('close');
   await p.fill('#bk-search','get');await c('bk-word','get');await p.locator('.lx-check>summary').first().click();await press('lex-pick',2);
   const round=await state();
   await p.locator('.lx-check-feedback .lx-token').first().click();await press('lex-back');assert.deepEqual(await state(),round);await press('close');
   assert.deepEqual(initial,await books());assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log(engine,'256 senses, retry, deep links, back, correct scopes, offline and no schedule changes passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
