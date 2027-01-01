/* Cross-engine mobile interaction tests. Work on an in-memory response, never make external requests. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',launcher=require('playwright')[engine];
const executablePath=engine==='chromium'?process.env.BROWSER_PATH:undefined;
const M=require('../src/memory.js'),scenes=require('../src/scenes.js'),read=k=>fs.readFileSync(path.join(__dirname,'../src',k),'utf8');
const words=M.parseWords(read('words.txt'),read('transfer.txt'));
const target=process.argv[2]||path.join(__dirname,'../dist/index.html'),content=fs.readFileSync(target,'utf8');
const url='https://wordbay.test/',key='wordbay.zh.study.v1',errs=[],checks=[];
const today=M.day(),pass=t=>{checks.push(t);console.log('PASS',engine,t)};
const ln=(p,k,v,container='')=>p.locator(container+' [data-a="'+k+'"]'+(v!=null?'[data-p="'+v+'"]':'')).first();
const tap=(p,k,v,c)=>ln(p,k,v,c).click({timeout:10000});
const db=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
const seed=async(p,s)=>{await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[key,s]);await p.reload();await p.waitForSelector('.hero')};
const pauseMedia=()=>{try{Object.defineProperty(window,'speechSynthesis',{configurable:true,value:undefined})}catch{}};
const trustedOrigin=async p=>{
 await p.route('**/*',r=>{
  if(r.request().url()===url)return r.fulfill({status:200,contentType:'text/html; charset=UTF-8',body:content});
  if(r.request().url().endsWith('app.webmanifest'))return r.fulfill({contentType:'application/manifest+json',body:'{}'});
  return r.abort();
 });
};
(async()=>{
 const b=await launcher.launch({headless:true,executablePath});
 const make=async(width=390,height=844,colorScheme='light')=>{
  const p=await b.newPage({viewport:{width,height},isMobile:width<740,hasTouch:width<740,deviceScaleFactor:1,locale:'zh-CN',colorScheme,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(pauseMedia);await trustedOrigin(p);await p.goto(url);await p.waitForSelector('.hero');return p;
 };
 try{
  const p=await make(),c=(a,v,k)=>tap(p,a,v,k);
  const t=await p.evaluate(()=>window.WordbayMemory.day());
  const s=M.blank(),r=M.begin(s,t,words.slice(0,4),words);
  s.session=r;M.advance(r);s.stars.push('cafe_to-go');s.prefs.minutes=5;
  const legacy={...s,v:1};delete legacy.faults;delete legacy.roles;delete legacy.prefs.strategy;delete legacy.prefs.theme;delete legacy.prefs.voice;
  await seed(p,legacy);await c('start');assert.equal(await p.locator('.word-title h1').innerText(),'latte');
  assert.equal((await db(p)).v,2);assert.equal((await db(p)).stars[0],'cafe_to-go');await c('leave');await p.waitForSelector('.hero');
  pass('Legacy interrupted lesson restored and persisted with the same saved item');
  await seed(p,M.blank());await c('settings');await c('pref','theme|dark');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
  await c('close');assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'light');
  await c('settings');await c('pref','theme|dark');await c('pref','group|社交');await c('pref','minutes|5');await c('pref','strategy|test');await c('apply');await p.reload();
  assert.match(await p.locator('.hero h1').innerText(),/认识新朋友/);assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
  await c('plan-detail');await c('start',null,'#panel');const truth=words.filter(w=>w.scene==='meetup');
  assert.equal((await db(p)).session.queue.length,4);
  await p.fill('#answer','frist time');await c('submit');assert.ok(await p.locator('.spell-diff mark').count());
  await c('next');
  for(const w of [truth[1],truth[2],truth[0],truth[3]]){await p.fill('#answer',w.en);await c('submit');await c('next')}
  assert.equal((await db(p)).faults['meetup_first-time'].gap,t);
  await c('return');await c('faults');assert.equal(await p.locator('.fault-words[open]').count(),0);await c('repair','gap');
  await p.fill('#answer','first time');await c('submit');await c('next');await c('back-faults');
  const rec=await db(p);assert.deepEqual(rec.faults,{});assert.equal(rec.memo['meetup_first-time'].stage,0);assert.equal(rec.days[t].produced,3);
  pass('Dark mode, direct testing, highlighted misspelling and independent error bank without score inflation');
  await c('nav','library');await c('batch');
  await p.fill('#batch-content',"cozy | 舒适的 | It's cozy here. | 这里很舒适。\ncozy|舒适的\nlook up\t查找\tLook up this word.\t查一下这个单词。\ninvalid\nquiet|<b>安静</b>");
  await c('batch-check');assert.match(await p.locator('#batch-result').innerText(),/可添加 3 个/);assert.equal(await p.locator('.batch-rows span b').count(),0);
  await c('batch-save');const fresh=await db(p);
  assert.equal(fresh.custom.length,3);assert.equal(fresh.custom[1].gap,'_ this word.');await p.reload();await c('lookup');await p.fill('#search','查一下这个');
  assert.equal(await p.locator('.word-link').count(),1);assert.equal(await p.locator('.word-link span').first().innerText(),'look up');
  pass('Paste, duplicate/invalid preview, escaped input, masked example and bilingual search');
  const f=M.blank();f.prefs.minutes=5;const word=words[0];f.session=M.begin(f,t-9,[word],words);
  while(f.session.idx<f.session.queue.length){const a=f.session.queue[f.session.idx];if(a.type!=='learn')M.answer(f,f.session,t-9,true,a.type==='choose'?word.id:'');M.advance(f.session)}
  f.session=M.begin(f,t,[word],words);await seed(p,f);await c('start');
  assert.match(await p.locator('.gap-sentence').innerText(),/pie/);assert.doesNotMatch(await p.locator('.gap-sentence').innerText(),/to go/);
  await p.fill('#answer','to go');await c('submit');assert.equal((await db(p)).memo[word.id].probe.success,true);
  assert.equal(await ln(p,'play',word.checkpoint.gap.replace('_',word.en)).count(),1);
  await p.reload();await c('start');assert.ok(await p.locator('.feedback').count());await c('next');await c('return');await c('nav','progress');
  assert.match(await p.locator('.retention .metric').last().innerText(),/100%/);assert.equal((await db(p)).days[t].probe,1);
  pass('Held-out sentence, actual completed sentence audio, first attempt survives reloading the answer');
  await seed(p,M.blank());await c('role-pick');await p.selectOption('#role-scene','birthday');await c('act','0');
  assert.equal(await p.locator('.my-line [lang=en]').count(),0);
  await c('act-reveal');await c('act-rate','yes');await c('partner-zh');assert.equal(await p.locator('.their-line .cn').count(),1);
  await c('act-reveal');await c('act-rate','no');await c('act-reveal');await c('act-rate','yes');await c('act-again');
  assert.match(await p.locator('.runner').innerText(),/1 \/ 1/);
  await c('act-reveal');await c('act-rate','yes');await c('act-swap');
  assert.match(await p.locator('.acting-heading').innerText(),/丹尼/);
  await c('role-exit');await p.waitForSelector('.hero');
  assert.deepEqual((await db(p)).roles,['birthday|0']);assert.equal((await db(p)).days[t].turns,4);
  pass('First speaker, replay selected turn, switch role and exit, no microphone required');
  await seed(p,M.blank());
  for(const sc of scenes){
    // Same DOM click handlers as touch events, after the above touch/keyboard smoke checks.
    const result=await p.evaluate(id=>{
      const q=x=>document.querySelector(x),btn=(k,v,base=document)=>{const el=base.querySelector('[data-a="'+k+'"]'+(v!=null?'[data-p="'+v+'"]':''));if(!el)throw Error('missing '+k);el.click()};
      if(!q('.hero'))btn('role-pick',null);else btn('role-pick');
      q('#role-scene').value=id;q('#role-scene').dispatchEvent(new Event('change',{bubbles:true}));btn('act','0',q('#panel'));
      const seen=[];
      for(let i=0;i<2;i++){
        if(i)btn('act-swap');
        for(let j=0;j<3;j++){
         if(q('.sample-line'))throw Error('premature reveal');btn('act-reveal');seen.push(q('.sample-line p').textContent);
         if(document.documentElement.scrollWidth>innerWidth+1)throw Error(id+' body overflow');
         btn('act-rate','yes');
        }
        if(!q('.role-recap'))throw Error('missing recap');
      }
      return seen;
    },sc.id);
    assert.deepEqual(result,[0,2,4,1,3,5].map(i=>sc.dialogue[i][0].replaceAll("'",'’')));
  }
  const all=await db(p);assert.equal(all.roles.length,48);assert.equal(all.days[t].turns,144);assert.equal(all.days[t].spoken,144);assert.equal(all.days[t].produce,0);
  pass('24 scenes, 48 roles and all 144 speaking prompts, no leakage into cloze accuracy');
  await seed(p,M.blank());await c('drill','listen');await c('play');await c('as-text');await c('reveal');
  const failed=await db(p);assert.ok(Object.values(failed.faults).every(x=>x.gap===t&&x.listen===undefined));
  pass('Device without TTS uses text fallback and correct mistake type');
  await seed(p,M.blank());await c('drill','gap');await c('range');await c('source','all');await c('leave');await p.waitForSelector('.hero');
  const g=M.blank();for(const k of M.faultTypes)g.faults[words[M.faultTypes.indexOf(k)].id]={[k]:t};
  await seed(p,g);await c('faults');await c('fault-tab','choose');await c('repair','choose');
  await c('select-answer',words[M.faultTypes.indexOf('choose')].id);await c('next');
  assert.match(await p.locator('.finish-stats').innerText(),/1 \/ 1/);assert.equal(Object.keys((await db(p)).faults).length,4);
  pass('Choice drill keeps four other skill records and reports a real denominator');
  await seed(p,M.blank());await c('role-pick');await c('go-phrase');
  await c('vary-slot','0|1');await c('vary-slot','1|2');
  const targetLine='Could I get a medium lemon tea to go, please?';
  assert.equal(await p.locator('#speak-task .task-desc').innerText(),'点一杯中杯柠檬茶，请店员打包。');
  assert.equal(await p.locator('#speak-task .model').count(),0);await c('model');
  assert.equal(await p.locator('#speak-task .model [lang=en]').innerText(),targetLine);
  assert.equal(await p.locator('#speak-task .task-desc').innerText(),'麻烦给我来一杯中杯柠檬茶，打包带走，好吗？');
  await c('save-sentence');await c('custom-talk');await c('model');await c('save-sentence');
  assert.deepEqual((await db(p)).phrases,['cafe|base','cafe|5']);await p.reload();await c('nav','library');await c('saved-lines');
  assert.match(await p.locator('#panel').innerText(),/中杯柠檬茶，打包带走/);
  assert.equal(await p.locator('.pocket-line [lang=en]').count(),0);await c('show-sentence','cafe|5');
  assert.equal(await p.locator('.pocket-line [lang=en]').innerText(),targetLine);
  await c('save-sentence','cafe|base','#panel');assert.equal(await p.locator('.pocket-line').count(),1);await c('practice-line','cafe|5');
  assert.equal(await p.locator('#speak-task .model').count(),0);await c('model');assert.equal(await p.locator('#speak-task .model [lang=en]').innerText(),targetLine);
  await c('vary-slot','0|2');assert.equal(await p.locator('#speak-task .model').count(),0);
  assert.deepEqual((await db(p)).phrases,['cafe|5']);assert.deepEqual((await db(p)).days,{});
  pass('Two contextual swaps, hidden model, saved variants, persistent pocket list, recall without credit');
  const test=M.blank();test.prefs.strategy='test';await seed(p,test);await c('start');await c('tiles');
  const letter=async x=>p.locator('.letter-tray .letter:not(:disabled)').filter({hasText:new RegExp('^'+x+'$','i')}).first().click();
  await letter('o');await c('undo-tile');assert.equal(await p.locator('.letter-slots .used').count(),0);
  for(const x of 'togo')await letter(x);
  await c('submit');const assisted=await db(p);
  assert.equal(assisted.session.feedback.correct,true);assert.equal(assisted.session.feedback.success,false);
  assert.equal(assisted.memo['cafe_to-go'].stage,0);assert.equal(assisted.days[t].produced,0);assert.equal(assisted.days[t].produce,1);
  await c('next');await c('tiles');await c('type-keys');await p.reload();await c('start');
  assert.ok((await db(p)).session.hinted);await p.fill('#answer','latte');await c('submit');
  assert.equal((await db(p)).days[t].produced,0);assert.equal((await db(p)).days[t].produce,2);
  pass('Touch letter tray, duplicate letters, undo, punctuation, assisted attempt and persisted hint on resuming');
  await seed(p,M.blank());await c('nav','scenes');await c('sampler');await c('sample-track','旅行');
  assert.equal(await ln(p,'sample-next','commit').isEnabled(),false);
  await c('sample-option','2');await c('sample-next','commit');await p.fill('#sample-input','PLATFORM');await p.press('#sample-input','Enter');
  await c('sample-next','skip');await p.fill('#sample-input','<i>my silent answer</i>');await c('sample-next','commit');await c('sample-option','1');await c('sample-next','commit');await p.fill('#sample-input','separately');await c('sample-next','commit');
  assert.match(await p.locator('.sample-result').innerText(),/海边租单车/);assert.deepEqual(await p.locator('.sample-scores b').allTextContents(),['2 / 3','2 / 3']);
  await p.locator('.sample-review summary').click();assert.equal(await p.locator('.sample-review i').count(),0);
  const sPrev=await db(p);assert.deepEqual(sPrev,M.blank());
  await c('sample-use');await p.waitForSelector('.hero');const after=await db(p);
  assert.equal(after.prefs.priority,'bike');assert.equal(after.prefs.group,'旅行');assert.equal(after.prefs.strategy,'guided');assert.deepEqual(after.days,{});
  assert.ok(!JSON.stringify(after).includes('silent answer'));assert.match(await p.locator('.hero h1').innerText(),/海边租单车/);
  await c('start');await c('leave');await p.waitForSelector('.hero');const paused=await db(p);
  await c('nav','scenes');await c('sampler');await c('sample-track','社交');
  for(const item of require('../src/placement.js').sets['社交']){
    if(item.type==='read')await c('sample-option',item.key);else await p.fill('#sample-input',item.key);
    await c('sample-next','commit');
  }
  await c('sample-use');await p.waitForSelector('.hero');const again=await db(p);
  assert.equal(again.prefs.strategy,'test');assert.equal(again.prefs.priority,'hobby');assert.deepEqual(again.session,paused.session);
  pass('Optional course sampler, explicit consent, no stored answers, paused lesson survives a new preference');
  const start=M.blank();start.prefs.strategy='test';
  const bill=words.find(w=>w.en==='bill');start.session=M.begin(start,t,[bill],words);
  await seed(p,start);await c('start');await p.fill('#answer','check');await c('submit');
  assert.match(await p.locator('.other-answer').innerText(),/还没计分/);assert.equal(await p.locator('#answer').inputValue(),'');
  const still=await db(p);assert.deepEqual(still.memo,{});assert.equal(still.session.feedback,null);
  await p.fill('#answer','Bill!');await c('submit');assert.equal((await db(p)).memo[bill.id].stage,1);
  await seed(p,start);await c('start');await p.fill('#answer','check');await c('submit');
  await c('reveal',null,'.other-answer');const seen=await db(p);
  assert.equal(seen.memo[bill.id].stage,0);assert.equal(seen.days[t].produced,0);assert.equal(seen.session.queue.at(-1).type,'retry');
  pass('A different valid expression prompts another attempt without showing or crediting the target');
  await p.close();
  for(const [width,height]of [[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
    const page=await make(width,height,'dark');const act=(a,v)=>tap(page,a,v);
    async function layout(label) {
      const issues=await page.evaluate(()=>{
        const err=[];if(document.documentElement.scrollWidth>innerWidth+1)err.push('page');
        const list=document.querySelector('dialog[open]')||document.querySelector('#screen');
        for(const el of list.querySelectorAll('button,h1,h2,.surface,.study-card,.role-option,.book-tools,.row-start,.my-line,.sheet-scroll,.hero,.scene-text,.line-text,.word-link')){
         if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3)err.push(el.className+' '+el.innerText.slice(0,12));
        }return err;
      });assert.deepEqual(issues,[],label+' at '+width+' '+JSON.stringify(issues));
    }
    await layout('home');await act('settings');await layout('settings');await act('close');await act('role-pick');await layout('picker');await act('act','1');await act('act-reveal');await layout('role');await act('role-exit');await page.waitForSelector('.hero');await act('nav','library');await layout('library');await act('batch');await layout('batch');await act('close');await act('nav','scenes');await layout('scenes');await act('sampler');await layout('goals');await act('sample-track','职场');await layout('sample');await act('close');await act('lesson','interview');await layout('interview');await act('custom-talk');await act('model');await layout('substitutions');await act('save-sentence');await act('nav','library');await act('saved-lines');await act('show-sentence');await layout('pocket');await act('close');
    await act('nav','home');await act('drill','gap');await act('tiles');await layout('tiles');await page.close();
  }
  pass('Dark theme, seven widths, thirteen views per width incl. short phones, tablet and desktop');
  assert.deepEqual(errs,[]);console.log(checks.length+' cross-engine groups completed in '+engine+'.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
