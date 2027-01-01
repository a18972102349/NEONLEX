/* Phone UI contracts. All traffic is fulfilled in memory or rejected.
   node tests/shelf-ui.cjs [current.html] [v2.html]
   ENGINE=webkit selects the WebKit runtime installed with Playwright. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const target=process.argv[2]||path.resolve(__dirname,'../dist/index.html'),source=fs.readFileSync(target,'utf8'),prior=process.argv[3]&&fs.readFileSync(process.argv[3],'utf8');
const bk=require('../src/book-core.js').create(require('../src/book-data.cjs')());
const url='https://wordbay.test/',key='wordbay.zh.study.v1',errors=[],outbound=[],notes=[];
const pass=t=>{notes.push(t);console.log('PASS '+engine,t)};
const el=(p,a,x,c='')=>p.locator(c+' [data-a="'+a+'"]'+(x==null?'':'[data-p="'+x+'"]')).first();
const db=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const api=p=>({
  at:(a,x,c)=>el(p,a,x,c),click:(a,x,c)=>el(p,a,x,c).click(),wait:q=>p.waitForSelector(q),
  text:q=>p.locator(q).first().innerText(),books:async()=>(await db(p)).books,
  lookup:q=>p.fill('#bk-search',q),close:()=>el(p,'close',null,'dialog[open]').click(),
  restore:async v=>p.locator('#restore-file').setInputFiles({name:'wordbay.json',mimeType:'application/json',buffer:Buffer.isBuffer(v)?v:Buffer.from(JSON.stringify(v))})
});
(async()=>{
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined});
 const make=async(width=390,height=844,scheme='light',data={html:source})=>{
   const ctx=await b.newContext({viewport:{width,height},isMobile:width<740,hasTouch:width<740,colorScheme:scheme,locale:'zh-CN',reducedMotion:'reduce'});
   await ctx.route('**/*',r=>{
      const addr=r.request().url();
      if(addr===url)return r.fulfill({contentType:'text/html; charset=UTF-8',body:data.html});
      if(addr.startsWith(url))return r.abort();
      outbound.push(addr);
      return r.fulfill({contentType:'text/html',body:'<p>Offline test double</p>'});
   });
   const p=await ctx.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)});
   p.setDefaultTimeout(16000);
   // Sending the entire offline lesson through Playwright's request interception can
   // take longer than a UI action on a busy computer.
   p.setDefaultNavigationTimeout(60000);
   await p.addInitScript(()=>{try{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})}catch{}});
   await p.clock.setFixedTime(new Date(2027,0,15,9,0));
   await p.goto(url);await p.waitForSelector('.hero');return p;
 };
 try{
  {
   const p=await make(),{click:c,at,close,books,text,wait,lookup}=api(p);
   await c('bk-mode','book');
   for(const [label,n] of [['基础教育',3],['大学考试',3],['出国考试',2],['全部',8]]){
     await c('bk-group',label);assert.equal(await p.locator('.bk-tile').count(),n);
   }
   for(const v of bk.catalog){
     const item=at('bk-plan',v.id);assert.match(await item.getAttribute('aria-label'),new RegExp(v.count+' 词'));
     await item.click();assert.ok((await text('.bk-plan-head')).includes(v.title));
     assert.ok((await text('.bk-preview')).includes(bk.index[v.words[0]].en));await close();
   }
   await c('bk-plan','primary');await c('bk-pref','goal|10');await c('bk-view');
   assert.equal(await p.locator('#bk-page option').count(),36);
   await p.selectOption('#bk-page','35');assert.equal(await p.locator('.bk-entry').count(),20);
   await c('bk-flip','-1');assert.equal(await p.locator('#bk-page').inputValue(),'34');
   await c('bk-hide');assert.equal(await p.locator('.bk-masked').count(),20);
   await c('bk-word','test');assert.match(await text('.bk-details'),/测验/);await close();
   await c('bk-plan','primary');assert.equal(await at('bk-pref','goal|10').getAttribute('aria-pressed'),'true');
   await c('bk-pref','order|alpha');await c('bk-pref','method|spell');await c('bk-view');
   const first=await p.locator('.bk-entry').first().getAttribute('data-p');assert.equal(first,bk.books.primary.alpha[0]);
   await c('bk-plan','primary');await c('bk-confirm');
   const state=await books();assert.equal(state.plans.primary.goal,10);assert.equal(state.plans.primary.order,'alpha');assert.equal(state.plans.primary.method,'spell');
   await c('bk-start');await p.fill('#bk-input','Wordbay');await p.reload();await wait('.bk-dashboard');
   await c('bk-start');assert.equal(await p.locator('#bk-input').inputValue(),'Wordbay');
   await c('bk-leave');await wait('.bk-dashboard');await c('bk-mode','scene');await wait('.hero');await c('bk-mode','book');await wait('.bk-dashboard');
   pass('All eight tiles, stage filters, 36 primary themes, hidden definitions, preference preview and typed draft survive navigation');
   await c('bk-dict');
   for(const [q,root] of [['APpLes','apple'],['CITIES','city'],['wrote','write'],['gone','go'],['colour','color'],['studies','study'],['mice','mouse'],['bought','buy'],['records','record'],['大学','university'],['résumé','resume']]){
      await lookup(q);const got=await p.locator('.bk-entry').first().getAttribute('data-p');assert.equal(got,root,'lookup '+q+' returned '+got);
   }
   await lookup('record');await c('bk-word','record');assert.match(await text('.bk-details'),/rɪˈkɔːrd/);assert.match(await text('.bk-details'),/录制/);
   assert.equal(await p.locator('dialog[open] a[href]').count(),0);
   await close();await lookup('children');await c('bk-word','child');assert.match(await text('.bk-forms'),/children/);await close();
   await lookup('colour');await c('bk-word','color');assert.match(await text('.bk-details'),/colour/);
   await c('bk-practice');await p.fill('#bk-input','COLOUR');await c('bk-submit');assert.match(await text('.bk-feedback'),/独立答对/);
   assert.equal((await books()).memo.color,undefined);await c('bk-next');await c('bk-leave');await wait('.browse-page');
   await lookup('enviroment');assert.match(await text('.bk-suggest'),/environment/);
   await c('bk-word','environment');assert.match(await text('.bk-details'),/环境/);await close();
   await lookup('almost');await c('bk-word','almost');assert.match(await text('.bk-compare'),/nearly/);
   await c('bk-practice');assert.match(await text('.bk-context'),/_____ everyone/);
   await p.fill('#bk-input','nearly');await c('bk-submit');assert.match(await text('.bk-related'),/也有「几乎」/);
   assert.equal(await p.locator('.bk-feedback').count(),0);assert.equal(await p.locator('#bk-input').inputValue(),'');
   await p.fill('#bk-input','almost');await c('bk-submit');assert.match(await text('.bk-feedback'),/借助提示/);
   await c('bk-next');await p.fill('#bk-input','almost');await c('bk-submit');await c('bk-next');await c('bk-leave');await wait('.browse-page');
   assert.deepEqual(outbound,[]);assert.equal((await books()).memo.almost,undefined);
   pass('Local typo suggestions, contrast pairs and same-meaning answers lead to a second chance with no false score');
   await lookup('ab c<script>not-a-word');assert.equal(await p.locator('.browse-page a[href]').count(),0);
   await lookup('https://test.invalid/');assert.equal(await p.locator('.browse-page a[href]').count(),0);
   await lookup('a term not found');assert.equal(await p.locator('.lx-reader').count(),1);
   assert.equal(await p.locator('.browse-page a[href]').count(),0);
   await lookup('florilegiumtest');assert.equal(await p.locator('.browse-page a[href]').count(),0);
   assert.deepEqual(outbound,[]);
   pass('Inflections, aliases, Chinese search and unknown terms never leave the local dictionary');
   await c('nav','library');await p.fill('#search','access');assert.ok(await at('bk-word','access').isVisible());
   await p.fill('#search','苹果');assert.ok(await at('bk-word','apple').isVisible());await c('bk-results');await wait('.browse-page');
   assert.equal(await p.locator('#bk-search').inputValue(),'苹果');
   await c('bk-word','apple');await c('bk-star','apple','dialog[open]');await c('bk-known');await close();
   await c('nav','home');await c('bk-all','known');assert.equal(await p.locator('.bk-entry').count(),1);
   await c('bk-word','apple');await c('bk-known');await close();await c('bk-kind','stars');assert.ok(await at('bk-word','apple').isVisible());
   await c('bk-star','apple');assert.equal(await p.locator('.bk-entry').count(),0);
   pass('The global word list, shared bookmarks and known-word removal round-trip');
   await p.context().close();
  }
  {
   const p=await make(),{click:c,at,wait,books,text,restore,close}=api(p);
   await c('bk-mode','book');await c('bk-plan','cet4');await c('bk-pref','goal|5');await c('bk-confirm');
   await c('bk-start');await c('bk-star','access');await c('bk-skip');assert.deepEqual((await books()).known,['access']);await c('bk-undo');
   assert.deepEqual((await books()).known,[]);await c('bk-fuzzy');assert.equal(await p.locator('[data-a="bk-answer"]').count(),2);
   await c('bk-answer','access');assert.match(await text('.bk-feedback'),/借助提示/);await c('bk-leave');await wait('.bk-dashboard');
   const s=await books(),d=s.runs.cet4.day;assert.equal(s.memo.access.i,0);
   await c('bk-shelf');await c('bk-plan','senior');await c('bk-confirm');
   assert.match(await text('.bk-coverage'),/1\s*\/\s*3,500/);
   await c('bk-start');await c('bk-options');assert.equal(await p.locator('[data-a="bk-answer"]').count(),4);
   await c('bk-answer','challenge');await c('bk-next');await c('bk-leave');await wait('.bk-dashboard');
   await c('bk-shelf');await c('bk-plan','cet4');await c('bk-confirm');await p.reload();await wait('.bk-dashboard');
   await c('bk-start');assert.match(await text('.bk-feedback'),/借助提示/);await c('bk-next');
   await c('bk-options');await p.locator('[data-a="bk-answer"]:not([data-p="available"])').first().click();assert.match(await text('.bk-feedback'),/你选的/);
   await c('bk-next');await c('bk-show');await c('bk-next');
   for(let i=0;i<8&&await at('bk-options').isVisible();i++){
     const w=await text('.bk-recall h1');await c('bk-options');await c('bk-answer',w);await c('bk-next');
   }
   await wait('.bk-end');const done=await books();assert.equal(done.days[d].cet4.fresh,5);assert.equal(done.days[d].cet4.extra,3);
   assert.equal(done.days[d].cet4.right,2);assert.equal(done.memo.access.c,0);assert.equal(done.memo.access.a,1);assert.equal(done.memo.access.n,d+1);
   assert.ok(done.runs.senior);await c('bk-leave');await wait('.bk-dashboard');
   await c('bk-all','weak');assert.equal(await p.locator('.bk-entry').count(),3);await c('nav','progress');await wait('.due-days');
   assert.match(await text('.due-days'),/6/);assert.equal((await books()).stars[0],'access');
   pass('Three-way recall, wrong-answer corrections and first-try accuracy persist across two books, undo and reload');
   await c('settings');await c('backup');const output=p.waitForEvent('download');await c('export');
   const buf=fs.readFileSync(await (await output).path());const backup=JSON.parse(buf);assert.deepEqual(backup.books,done);await close();
   await c('nav','home');await c('bk-all','stars');await c('bk-star','access');assert.deepEqual((await books()).stars,[]);
   await c('settings');await c('backup');const bad=JSON.parse(buf);bad.books.stars.push('<script>');
   await restore(bad);await p.waitForFunction(()=>document.querySelector('#restore-feedback').innerText.includes('无法识别'));
   assert.equal(await at('restore').count(),0);assert.deepEqual((await books()).stars,[]);
   await restore(buf);await wait('[data-a=restore]');assert.deepEqual((await books()).stars,[]);await c('restore');await wait('.bk-dashboard');assert.deepEqual(await books(),done);
   pass('Real JSON download, preview, rejected corrupt record and confirmed replacement preserve every volume');
   await p.clock.setFixedTime(new Date(2027,0,16,9,0));await p.reload();await wait('.bk-dashboard');
   assert.deepEqual((await books()).runs,{});
   await c('bk-start','daily');await wait('#bk-input');
   const item=(await books()).runs.cet4.items[0];assert.equal(item.role,'review');assert.equal(item.task,'spell');
   assert.equal(await p.locator('.bk-context').count(),Number(!!bk.index[item.k].pair));
   await c('bk-hint');const cue=await p.locator('.bk-context').innerText();
   assert.ok(cue.includes('_____')&&!new RegExp('\\b'+item.k+'\\b','i').test(cue));await p.fill('#bk-input',item.k);await c('bk-submit');assert.equal((await books()).memo[item.k].i,0);
   await c('bk-next');await p.fill('#bk-input','partial');await c('bk-leave');await wait('.bk-dashboard');
   await c('bk-start','daily');assert.equal(await p.locator('#bk-input').inputValue(),'partial');
   await p.clock.setFixedTime(new Date(2027,0,17,0,30));await c('bk-submit');await wait('.bk-dashboard');assert.deepEqual((await books()).runs,{});
   pass('Next-day spelling review, no credit for hints, preserved partial input and safe rollover past midnight');
   await p.context().close();
  }
  if(prior){
   const data={html:prior},p=await make(390,844,'light',data),{click:c,books,wait,close,restore}=api(p);
   await c('settings');await c('pref','theme|dark');await c('pref','minutes|5');await c('apply');
   await c('nav','scenes');await c('lesson','cafe');await c('book-scene');await c('nav','home');
   await c('start');await c('star');await c('next');await c('leave');await wait('.hero');
   await c('lookup');await c('add');await p.fill('[name=en]','in advance');await p.fill('[name=zh]','提前，预先');
   await p.fill('[name=ex]','Please call in advance.');await p.click('#entry-form [type=submit]');await p.waitForSelector('dialog[open]',{state:'hidden'});
   const v2=await db(p);assert.equal(v2.v,2);assert.equal(v2.custom.length,1);assert.ok(!v2.books);
   data.html=source;await p.reload();await wait('.hero');await c('bk-mode','book');await c('bk-plan','ielts');await c('bk-confirm');
   const current=await db(p);for(const k of ['memo','prefs','stars','session','custom','bookmarks','days','faults','roles'])assert.deepEqual(current[k],k==='prefs'?{englishOnly:false,...v2[k]}:v2[k],k);
   assert.equal(current.books.active,'ielts');await c('bk-start');await c('bk-show');await c('bk-leave');await wait('.bk-dashboard');
   await c('bk-mode','scene');await c('start');await wait('.study-card');await c('leave');await wait('.hero');
   assert.ok((await books()).memo.sustain);await c('settings');await c('backup');await restore(v2);await wait('[data-a=restore]');
   assert.ok((await books()).memo.sustain);await c('restore');await wait('.hero');assert.deepEqual((await books()).memo,{});assert.deepEqual((await db(p)).custom,v2.custom);
   await p.context().close();pass('An actual v2 scene in progress, dark theme, saved scene, favorite and custom entry upgrade and import cleanly');
  }
  assert.deepEqual(errors,[]);assert.equal(outbound.length,0);
  console.log(notes.length+' shelf UI groups completed in '+engine);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
