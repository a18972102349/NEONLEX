/* Compare a previous self-contained Wordbay release with this one in an isolated browser.
   node tests/upgrade.cjs /path/to/v1.html /path/to/current.html */
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const files=process.argv.slice(2);if(files.length!==2)throw Error('Expected v1 and current HTML paths');
const [oldHTML,newHTML]=files.map(f=>fs.readFileSync(f,'utf8'));
const url='https://wordbay.test/',key='wordbay.zh.study.v1';
const errors=[];
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH});
 let html=oldHTML;
 try{
   const ctx=await b.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844},locale:'zh-CN',reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=UTF-8',body:html}):r.abort());
   const page=async()=>{
     const p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
     await p.clock.setFixedTime(new Date(2027,0,14,9,0));await p.goto(url);await p.waitForSelector('.hero');return p;
   };
   const click=(p,a,x)=>p.locator('[data-a="'+a+'"]'+(x!=null?'[data-p="'+x+'"]':'')).first().click();
   const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   const p=await page(),c=(a,x)=>click(p,a,x);
   await c('settings');await c('pref','minutes|5');await c('apply');await c('nav','scenes');await c('lesson','cafe');await c('book-scene');await c('nav','home');
   await c('start');await c('star');
   for(let i=0;i<4;i++)await c('next');
   for(const id of ['cafe_to-go','cafe_latte','cafe_iced','cafe_medium']){await c('select-answer',id);await c('next')}
   await p.fill('#answer','to go');await c('submit');await c('next');
   await p.fill('#answer','late');await c('submit');await c('leave');await p.waitForSelector('.hero');
   await c('lookup');await c('add');
   await p.fill('[name=en]','on my way');await p.fill('[name=zh]','正在路上');await p.fill('[name=ex]',"I’m on my way home.");
   await p.click('#entry-form [type=submit]');await p.waitForSelector('.sheet-bar',{state:'hidden'});
   await c('settings');await c('backup');
   const out=p.waitForEvent('download');await c('export');
   const backup=fs.readFileSync(await (await out).path());
   const old=await read(p);assert.equal(old.v,1);assert.equal(old.custom.length,1);assert.equal(old.session.feedback.id,'cafe_latte');
   assert.deepEqual(JSON.parse(backup.toString('utf8')),old);
   html=newHTML;await p.reload();await p.waitForSelector('.hero');
   assert.match(await p.locator('.hero h1').innerText(),/继续/);
   await c('start');await p.waitForSelector('.feedback');
   const check=async()=>{
     const now=await read(p);
     assert.equal(now.v,2);assert.deepEqual(now.memo,old.memo);assert.deepEqual(now.stars,old.stars);assert.deepEqual(now.custom,old.custom);
     assert.deepEqual(now.bookmarks,old.bookmarks);assert.equal(now.prefs.minutes,5);assert.equal(now.session.idx,old.session.idx);
     assert.deepEqual(now.session.feedback,old.session.feedback);assert.deepEqual(now.session.queue,old.session.queue);
     assert.equal(now.faults.cafe_latte.gap,old.session.day);assert.equal(now.days[old.session.day].produce,2);
   };
   await check();await c('next');await p.fill('#answer','iced');await c('submit');await c('leave');await p.waitForSelector('.hero');
   assert.equal((await read(p)).days[old.session.day].produce,3);
   console.log('PASS Previous release wrote a real v1 record. Upgrading in place keeps dates, bookmarks, custom content, pending correction and counters.');
   await c('settings');await c('backup');
   await p.locator('#restore-file').setInputFiles({name:'v1.json',mimeType:'application/json',buffer:backup});
   await p.waitForSelector('[data-a=restore]');assert.equal((await read(p)).days[old.session.day].produce,3);await c('restore');await p.waitForSelector('.hero');await check();
   console.log('PASS Import of an actual older JSON export takes effect only after confirmation.');
   const other=await page();await c('start');await click(other,'lookup');await click(other,'star','cafe_to-go');
   await p.waitForFunction(()=>document.querySelector('#notice').innerText.includes('另一页面'));
   const latest=await read(other);assert.deepEqual(latest.stars,[]);
   await c('next');assert.deepEqual(await read(p),latest);
   console.log('PASS Two tabs do not silently overwrite a newer revision.');
   await other.close();await p.close();
   const limited=await ctx.newPage();await limited.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('no storage')}}));
   limited.on('pageerror',e=>errors.push(e.message));
   await limited.goto(url);await limited.waitForSelector('.warn');await click(limited,'start');
   assert.equal(await limited.locator('.word-title h1').innerText(),'to go');
   console.log('PASS Local storage disabled still allows practice with an explicit save warning.');
   await limited.close();assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
