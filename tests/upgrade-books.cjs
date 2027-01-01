/* Exercise an prior Wordbay browser session, in-place upgrade and JSON restore.
   node tests/upgrade-books.cjs old.html [current.html] */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const previous=process.argv[2],current=process.argv[3]||path.join(__dirname,'../dist/index.html');
if(!previous)throw Error('Provide a prior HTML file');
const url='https://wordbay.test/',key='wordbay.zh.study.v1',errors=[];
(async()=>{
 const browser=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,timeout:120000});
 try{
   const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   let serving=previous;
   await ctx.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=UTF-8',path:serving}):r.abort());
   const p=await ctx.newPage();p.setDefaultTimeout(38000);p.setDefaultNavigationTimeout(145000);
   p.on('pageerror',e=>errors.push(e.message));
   await p.clock.setFixedTime(new Date(2027,2,12,15,30));
   const click=(a,v)=>p.locator('[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first().click();
   const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
   const wait=q=>p.waitForSelector(q),back=async()=>{await click('bk-leave');await wait('.bk-dashboard')};
   await p.goto(url);await wait('.hero');await click('start');await click('star');await click('next');await click('leave');await wait('.hero');
   await click('bk-mode','book');await click('bk-plan','cet4');await click('bk-pref','goal|5');
   await click('bk-pref','method|spell');await click('bk-confirm');await click('bk-start');
   await p.fill('#bk-input','acess');await click('bk-submit');await wait('.bk-feedback');
   await click('bk-next');await p.fill('#bk-input','keep this draft');await back();
   await click('bk-shelf');await click('bk-plan','senior');await click('bk-confirm');await click('bk-start');await click('bk-star','challenge');await click('bk-show');
   await wait('.bk-feedback');await back();
   await click('settings');await click('backup');const dl=p.waitForEvent('download');await click('export');
   const buf=fs.readFileSync(await (await dl).path());const before=JSON.parse(buf.toString('utf8'));
   assert.deepEqual(await read(),before);assert.equal(before.books.active,'senior');
   assert.ok(before.books.runs.senior&&before.books.runs.cet4&&before.session);
   assert.ok(before.books.memo.access&&before.books.memo.challenge&&before.stars.length>0);
   serving=current;await p.reload();await wait('.bk-dashboard');
   async function verify(){
     const now=await read();
     for(const k of ['memo','prefs','stars','session','custom','bookmarks','days','faults','roles','books'])assert.deepEqual(k==='prefs'?{englishOnly:false,...now[k]}:now[k],k==='prefs'?{englishOnly:false,...before[k]}:before[k],k);
     await click('bk-start');await wait('.bk-feedback');
     assert.match(await p.locator('.bk-details').first().innerText(),/challenge/i);await back();
     await click('bk-shelf');await click('bk-plan','cet4');await click('bk-confirm');await click('bk-start');
     assert.equal(await p.inputValue('#bk-input'),'keep this draft');await back();
   }
   await verify();console.log('PASS '+engine+' upgrade keeps scene favorites, learning session, two word books, failed recall, open feedback, goal and typed draft');
   await click('settings');await click('backup');
   await p.locator('#restore-file').setInputFiles({name:'wordbay-v3.json',mimeType:'application/json',buffer:buf});
   await wait('[data-a=restore]');assert.equal((await read()).books.active,'cet4');
   await click('restore');await wait('.bk-dashboard');await verify();
   console.log('PASS '+engine+' old JSON restores after confirmation, preserving both queues');
   await click('bk-dict');await p.fill('#bk-search','a little');await click('lex-word','a little');await wait('.lx-meaning,dialog[open]');
   assert.match(await p.locator('dialog[open]').first().innerText(),/一点儿/);
   assert.deepEqual(errors,[]);console.log('PASS local phrase dictionary available to existing learners');
   await ctx.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
