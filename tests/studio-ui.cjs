'use strict';
// Usage: node tests/studio-ui.cjs <standalone.html> [--bridge] [--partial]
// The bridge option supplies the packaged clips to a small Android HTML shell.
// The Windows WebKit port lacks an MP3 decoder, so it exercises the controller with
// playback events. audio.cjs checks actual frame decoding and reports platform limits.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const bridge=process.argv.includes('--bridge'),partial=process.argv.includes('--partial'),sim=engine==='webkit';
const bk=require('../src/book-core.js').create(require('../src/book-data.cjs')());
const bank=new Map(require('../src/voice-index.json').concat(require('../src/local-model.json').blocks).map(p=>[p.file,p.size]));
const url=pathToFileURL(process.argv[2]).href;
(async()=>{
 const browser=await pw.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true});
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',colorScheme:'light',locale:'zh-CN'});
 const errors=[],traffic=[];
 p.setDefaultTimeout(30000);p.setDefaultNavigationTimeout(170000);
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))traffic.push(r.url())});
 if(bridge)await p.exposeFunction('appClip',(file,begin,len)=>{
   assert.ok(bank.has(file)&&Number.isInteger(begin)&&Number.isInteger(len)&&begin>=0&&len>0&&begin+len<=bank.get(file));
   const b=fs.readFileSync(path.join(__dirname,'../dist/voice',file));
   return b.subarray(begin,begin+len).toString('base64');
 });
 await p.addInitScript(({bridge,sim})=>{
   Math.random=()=>.85;
   try{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})}catch{}
   if(bridge)window.WordbayHost={theme(){},clip:(...args)=>window.appClip(...args)};
   window.events=[];window.fail=false;
   const orig=window.Audio,Self=window;
   if(sim){
     window.Audio=class{
      constructor(){this.currentTime=0;this.duration=1}
      removeAttribute(){this.src=''}load(){}
      pause(){clearTimeout(this.t)}
      play(){
        if(Self.fail)return Promise.reject(Error('simulated media unavailable'));
        if(!this.src.startsWith('blob:'))throw Error('Expected byte source');
        this.t=setTimeout(()=>{this.onplaying?.();Self.events.push(this.playbackRate);this.t=setTimeout(()=>this.onended?.(),260)},30);
        return Promise.resolve();
      }
     };
   }else{
     window.Audio=function(...args){
       const a=new orig(...args),start=a.play.bind(a);
       a.play=()=>Self.fail?Promise.reject(Error('simulated media unavailable')):start();
       a.addEventListener('playing',()=>Self.events.push(a.playbackRate));
       return a;
     };
   }
   const create=URL.createObjectURL.bind(URL);
   URL.createObjectURL=v=>Self.fail?create(new Blob(['test invalid bytes'])):create(v);
   if(window.BaseAudioContext){
     const old=window.BaseAudioContext.prototype.decodeAudioData;
     window.BaseAudioContext.prototype.decodeAudioData=function(...args){
       if(Self.fail)return Promise.reject(Error('decoder failure fixture'));
       return old.apply(this,args);
     };
   }
 },{bridge,sim});
 const at=(a,v,scope='')=>p.locator(scope+'[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first();
 const c=async(a,v,scope)=>{await at(a,v,scope).click()};
 const visible=sel=>p.locator(sel).first().waitFor();
 const has=async(sel,rx)=>assert.match(await p.locator(sel).first().innerText(),rx);
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')));
 const size=async name=>{
   const over=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('.studio button,.ear-menu button,dialog .lx-sense,dialog .pair-line')).filter(a=>a.clientWidth>0&&a.scrollWidth>a.clientWidth+4).map(a=>a.outerHTML.slice(0,110))]);
   assert.ok(over[0]<=1&&over.length===1,name+' overflow '+JSON.stringify(over));
 };
 const message=(id,word)=>p.waitForFunction(([id,word])=>document.getElementById(id)?.textContent.includes(word),[id,word]);
 try{
   await p.goto(url);await visible('.hero');
   await c('ear-open');await size('listening');
   assert.equal(await p.locator('.ear-part').count(),4);
   await c('ear-zh');await has('.ear-zh',/明确/);
   await c('ear-play','slow');await message('ear-status','已听完');
   assert.equal(await p.evaluate(()=>window.events[0]),.75);
   assert.deepEqual((await saved()).lab.done,[0]);
   await c('ear-play','parts');await visible('.ear-part.active');
   await c('ear-play','parts');assert.equal(await p.locator('.ear-part.active').count(),0);
   await c('lex-word','a little','.ear-focus ');
   await has('dialog .lx-body',/一点儿，少量/);await has('dialog .lx-body',/稍微，有点/);
   await has('dialog .pair-dict summary',/轻读 a 和字母 A/);await p.locator('dialog .pair-dict summary').click();
   await has('dialog .pair-lines',/plan A/);await has('dialog .pair-lines',/eɪ/);
   if(!partial){
     await c('pair-say','a~both','dialog ');await visible('dialog .pair-line.saying[data-cue="a~0"]');
     await visible('dialog .pair-line.saying[data-cue="a~1"]');
   }
   await c('lex-star','a little','dialog ');assert.deepEqual((await saved()).lab.stars,['a little']);
   await c('lex-word','little','dialog .lx-rel ');await has('dialog h1',/^little$/);
   await c('lex-back');await has('dialog h1',/^a little$/);
   await c('close');await c('ear-mode','type');
   assert.equal(await p.locator('.ear-reading,.ear-part').count(),0);
   assert.ok(await at('ear-check').isDisabled());
   await p.fill('#ear-draft','I need a litte more time before I can give you clear answer.');await c('ear-check');
   await has('.ear-report',/对照听漏的词/);assert.equal(await p.locator('.ear-report mark').count(),2);
   assert.equal(await p.locator('.ear-report del').count(),1);
   assert.deepEqual((await saved()).lab.dictated,[]);
   await c('ear-retry');await p.fill('#ear-draft','i need a little more time before I can give you a clear answer');await c('ear-check');
   await has('.ear-report.ok',/整句写对了/);assert.deepEqual((await saved()).lab.dictated,[0]);
   await c('ear-menu');assert.equal(await p.locator('.ear-row').count(),32);
   await c('ear-go','23');await c('ear-show');await has('.ear-reading',/What I mean/);
   await c('ear-menu');await c('ear-group','3');await c('ear-go','31');await c('ear-show');
   await has('.ear-reading',/Plan A/);await has('.ear-tip',/eɪ/);await has('.ear-tip',/ə/);
   await size('long sentence');assert.equal(await p.locator('.ear-part').count(),5);
   if(!partial){await c('ear-play','line');await message('ear-status','已听完');assert.ok((await saved()).lab.done.includes(31))}
   assert.deepEqual((await saved()).lab.dictated,[0]);await c('back');await visible('.hero');
   console.log('PASS listening, slow audio, cancellation, dictionary history, favorite, word diff, first and last sentences');
   await c('bk-mode','book');await c('bk-plan','cet4');await c('bk-confirm');await visible('.bk-dashboard');
   await c('bk-dict');await p.fill('#bk-search','a litte');await has('.lx-hits',/你可能想查/);
   await c('lex-word','a little','.lx-hits ');await has('dialog h1',/a little/);await c('close');
   await p.fill('#bk-search','');await c('lex-sample');await has('.lx-reader',/自然美音/);
   await p.fill('#bk-search','I need A litte more time before I can give you a clear answer.');
   await has('.lx-rewrite',/建议拼写/);await has('.lx-caption',/明确的答复/);
   assert.equal(await p.locator('a[href*="dictionary"]').count(),0);
   await c('lex-slow');await p.waitForFunction(()=>document.querySelector('.lx-reader-info').textContent.includes('已读完'));
   await c('lex-word','little','.lx-passage ');await has('dialog h1',/little/);await c('close');
   await c('lex-word','a little','.lx-snippets ');await has('dialog h1',/a little/);await c('close');
   await c('bk-hide');assert.equal(await p.locator('.lx-caption').count(),0);await c('bk-hide');
   const longLine=require('../src/ear-data.js').lessons[31].line;
   await p.fill('#bk-search',longLine.replaceAll(',',''));await has('.lx-caption',/博物馆/);await has('.lx-note',/eɪ/);await size('caseless punctuation');
   await p.fill('#bk-search','I have a reservation under Chen. Could I check out a little later?');
   await has('.lx-caption',/可以晚一点退房吗/);
   await p.fill('#bk-search','Is Anna little? Give her a little more time.');
   assert.equal(await p.locator('.lx-snippets [data-a="lex-word"][data-p="a little"]').count(),1);
   await p.fill('#bk-search','I need a little more time before I can give you a clear answer. A Little more time would help.');
   await has('.lx-reader',/逐句精听/);assert.equal(await p.locator('.lx-caption').count(),2);await size('multi sentence');
   await p.locator('[data-single="1"]').click();await p.waitForFunction(()=>document.querySelector('.lx-reader-info').textContent.includes('已读完'));
   await c('lex-speak',undefined,'.lx-listen ');await p.waitForFunction(()=>document.querySelector('.lx-reader-info').textContent.includes('已读完'));
   await p.fill('#bk-search','When I leave for work, I can usually save a little time if I take the train instead of driving.');
   await has('.lx-reader',/设备语音/);assert.equal(await p.locator('.lx-caption,a[href*="dictionary"]').count(),0);
   await c('lex-speak');await has('.lx-reader-info',/无法使用设备语音/);
   assert.ok(!JSON.stringify(await saved()).includes('When I leave for work'));
   await p.fill('#bk-search','look forward to');await c('lex-word','look forward to','.lx-hits ');await has('dialog .lx-note',/动名词/);await c('close');
   await p.fill('#bk-search','galloped');await c('lex-word','gallop','.lx-hits ');await has('dialog .bk-forms',/galloping/);await c('close');
   await p.fill('#bk-search','grandchildren');await c('bk-word','grandchild');await has('dialog .bk-forms',/grandchildren/);await c('close');
   await p.fill('#bk-search','Wi‑Fi');await c('lex-word','wi-fi','.lx-hits ');await has('dialog h1',/Wi-Fi/);await c('close');
   await p.fill('#bk-search','wifi');await c('lex-word','wi-fi','.lx-hits ');await has('dialog h1',/Wi-Fi/);await c('close');
   await p.fill('#bk-search','I can’t hear you clearly.');await c('lex-word',"can't",'.lx-passage ');
   await has('dialog .lx-sense',/不能/);await has('dialog .lx-sense',/cannot/);
   await c('lex-word','can','dialog .lx-rel ');await has('dialog h1',/^can$/);await c('lex-back');await has('dialog h1',/^can[’']t$/);await c('close');
   for(const key of ['as','if']){
      await p.fill('#bk-search',key);await c('lex-word',key,'.lx-hits ');await has('dialog h1',new RegExp('^'+key+'$'));await c('close');
   }
   await p.fill('#bk-search','enough');await c('bk-word','enough');
   await p.locator('dialog .lx-near summary').first().click();await has('dialog .lx-near[open]',/sufficient evidence/);
   await c('lex-word','sufficient','dialog .lx-near ');await has('dialog h1',/^sufficient$/);
   await c('lex-back');await visible('dialog .lx-near[open]');await c('close');
   await p.fill('#bk-search','national');await c('bk-word','national');
   await has('dialog .lx-body',/national law/);await c('close');
   await p.fill('#bk-search','read');await c('bk-word','read');
   await p.locator('dialog .lx-usage summary').click();await visible('dialog .lx-usage[open] .lx-example');
   await has('dialog .lx-body',/to look at written words/);await has('dialog .lx-alt',/red/);
   await p.locator('dialog .pair-dict summary').click();await size('dictionary');
   assert.equal(await p.locator('dialog .pair-line').count(),2);
   await c('lex-word','every','dialog .pair-line ');
   await has('dialog h1',/^every$/);await c('lex-back');await has('dialog h1',/^read$/);
   assert.ok(await p.locator('dialog .pair-dict[open]').count());
   assert.equal(await p.locator('dialog [data-a=bk-known]').count(),1);
   await c('close');await c('nav','home');await visible('.bk-dashboard');
   console.log('PASS local spelling correction, primary and secondary IPA, inline lookup with return to book');

   const before=await saved();await c('ear-radio');
   await has('.radio-top',/大学四级/);
   await c('ear-r-menu');assert.equal(await p.locator('.radio-row:not([disabled])').count(),11);
   await p.locator('.radio-row').filter({hasText:'我的收藏'}).click();
   await has('.radio-display h2',/^a little$/);
   await c('ear-r-side');await visible('.radio-blind');await c('ear-r-reveal');
   await has('.radio-display',/稍微|一点/);
   await c('ear-r-side');await c('ear-r-side');
   await c('ear-r-menu');await p.locator('.radio-row').filter({hasText:'专业八级'}).click();
   await has('.radio-groups',/425/);await c('ear-r-groups');await p.fill('#radio-jump','426');await visible('.radio-nohit');
   await p.fill('#radio-jump','425');await c('ear-r-jump','8480');await has('.radio-groups',/425 \/ 425/);
   assert.equal((await p.locator('.radio-display h2').textContent()).toLowerCase(),bk.books.tem8.words[8480]);
   await c('ear-r-groups');await p.fill('#radio-jump',bk.books.tem8.words[1765]);await c('ear-r-jump','1765');
   assert.equal((await p.locator('.radio-display h2').textContent()).toLowerCase(),bk.books.tem8.words[1765]);
   await p.setViewportSize({width:320,height:640});await p.emulateMedia({colorScheme:'dark'});await size('320px dark');
   await c('ear-r-menu');await size('menu 320px');await p.locator('.radio-row').filter({hasText:'小学英语'}).click();
   await c('ear-r-groups');await size('groups 320px');await p.fill('#radio-jump','3');await p.press('#radio-jump','Enter');
   await c('ear-r-play');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')).lab.positions.primary);
   await c('ear-r-play');assert.equal((await saved()).lab.positions.primary,bk.books.primary.words[40]);
   await c('ear-r-next');await c('ear-r-reveal');await size('player 320px');
   await c('back');await visible('.bk-dashboard');await p.reload();await visible('.bk-dashboard');
   await c('ear-radio');await c('ear-r-menu');await p.locator('.radio-row').filter({hasText:'小学英语'}).click();
   await has('.radio-groups',/3 \/ 36/);assert.equal((await p.locator('.radio-display h2').textContent()).toLowerCase(),bk.books.primary.words[40]);
   await c('back');await visible('.bk-dashboard');assert.deepEqual((await saved()).books,before.books);
   console.log('PASS access to last book group, word jump, restore position, no change to spaced practice');
   await p.evaluate(()=>window.fail=true);await c('pair-open');await message('pair-status','暂不可用');
   assert.equal(await p.locator('.pair-answer:disabled').count(),2);
   await c('pair-answer','-1');await visible('.pair-line');await size('pair skip 320px');
   assert.deepEqual((await saved()).lab.heard,[]);assert.deepEqual((await saved()).lab.missed,[]);
   await c('pair-menu');assert.equal(await p.locator('.pair-menu-item').count(),128);
   await p.fill('#pair-filter','neversuchaword');await visible('#pair-empty');await p.fill('#pair-filter','read');
   await p.evaluate(()=>window.fail=false);
   await c('pair-open','read','dialog ');await has('.pair-question h2',/read/);
   if(!partial){
     await message('pair-status','听到的是');await c('pair-answer','0');await has('.pair-question',/再听听差别/);
     assert.deepEqual((await saved()).lab.missed,['read~1']);
     await c('pair-say','read~both');await visible('.pair-line.saying[data-cue="read~0"]');
     await visible('.pair-line.saying[data-cue="read~1"]');await c('pair-next');
     await c('pair-retry');await message('pair-status','听到的是');await c('pair-answer','1');
     await has('.pair-question',/听对了/);await c('pair-next');await has('.pair-quiz',/听对/);
     assert.deepEqual((await saved()).lab.missed,[]);assert.deepEqual((await saved()).lab.heard,['read~1']);
     console.log('PASS both contextual clips, incorrect choice, replay both, only misses, corrective grading');
   }else console.log('PARTIAL audio inventory. Scored pair flow deferred.');
   await c('back');await visible('.bk-dashboard');
   assert.deepEqual((await saved()).books,before.books);
   await p.setViewportSize({width:1180,height:825});await p.emulateMedia({colorScheme:'light'});
   await c('ear-open');await size('desktop');await c('back');await visible('.bk-dashboard');
   await p.setViewportSize({width:360,height:740});
   await c('bk-shelf');await c('bk-plan','primary');await c('bk-pref','method|listen');await size('listen plan');
   await c('bk-confirm');await visible('.bk-dashboard');await c('bk-start');await visible('.bk-ear-main');
   const beforeAudio=await saved(),key0=beforeAudio.books.runs.primary.items[0].k;
   assert.equal(beforeAudio.books.plans.primary.method,'listen');
   await p.fill('#bk-input',key0);assert.ok(await at('bk-submit').isDisabled());
   await p.evaluate(()=>window.fail=true);await c('bk-sound','word');await message('bk-listen-status','暂不可用');
   assert.ok(await at('bk-show').isDisabled());assert.ok(await at('bk-submit').isDisabled());
   assert.equal(Object.keys((await saved()).books.memo).length,0);
   await c('bk-leave');await c('bk-start');await visible('.bk-ear-main');assert.equal(await p.locator('#bk-input').inputValue(),key0);
   await p.evaluate(()=>window.fail=false);await c('bk-sound','slow');await message('bk-listen-status','听完了');
   assert.equal(await p.evaluate(()=>window.events.at(-1)),.75);
   if(!partial){await c('bk-sound','phrase');await message('bk-listen-status','正在播放搭配');await message('bk-listen-status','听完了')}
   await c('bk-submit');await has('.bk-feedback',/独立答对/);await c('bk-next');await visible('.bk-ear-main');
   assert.ok(await at('bk-show').isDisabled());
   await c('bk-by-meaning');await visible('.bk-spelling');
   await p.fill('#bk-input','notmyword');await c('bk-submit');await has('.bk-feedback',/再看一遍/);await visible('.spell-diff');
   await c('bk-leave');await visible('.bk-dashboard');
   await p.reload();await visible('.bk-dashboard');await c('bk-start');await has('.bk-feedback',/再看一遍/);
   await c('bk-next');await visible('.bk-ear');await c('bk-leave');await visible('.bk-dashboard');
   await c('bk-dict');await p.fill('#bk-search','too');await c('bk-quiz-group');await c('bk-unit','0|listen');
   await has('.bk-hear-clue',/同音提示/);await size('homophone drill');await c('bk-leave');await c('nav','home');await visible('.bk-dashboard');
   console.log('PASS audio spelling, disabled scoring, retry, slow, book plan, homophones and draft restore');
   await c('bk-mode','scene');await visible('.hero');await c('ear-radio');await has('.radio-top',/场景/);
   await c('back');await visible('.hero');
   assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);
   console.log('PASS '+engine+' offline studio, simulated decoder error, scene preferences, zero remote requests'+(sim?' (controller events simulated)':' (native MP3 playback)'));
 }catch(e){
   console.error((await p.locator('body').innerText().catch(()=>'' )).slice(0,540));
   if(process.env.QA_FAIL_IMAGE)await p.screenshot({path:process.env.QA_FAIL_IMAGE}).catch(()=>{});
   throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
