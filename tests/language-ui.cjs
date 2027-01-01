// Language, keyboard labels, course flow and layout. No personal profiles or network access.
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine],fs=require('fs'),path=require('path');
const english=!process.argv.includes('--bilingual'),width=Number(process.env.WIDTH)||375;
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'../dist/index.html'),'utf8');
const violations=[],seen=new Set();let n=0;
(async()=>{
 const browser=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined});
 try{
 const mode=english?'English':'Bilingual';
 const p=await browser.newPage({viewport:{width,height:width>740?850:780},isMobile:width<=740,hasTouch:width<=740,locale:'zh-CN',colorScheme:'light',reducedMotion:'reduce'});
 p.on('pageerror',e=>{violations.push(e.message);console.log('Page error',e.stack?.slice(0,500))});
 p.setDefaultTimeout(35000);p.setDefaultNavigationTimeout(120000);
 await p.route('**/*',r=>r.request().url()==='https://wordbay.test/'?r.fulfill({body:html,contentType:'text/html; charset=UTF-8'}):r.abort());
 await p.goto('https://wordbay.test/');await p.waitForSelector('.hero');
 const click=(k,v)=>p.locator('[data-a="'+k+'"]'+(v==null?'':'[data-p="'+v+'"]')).first().click();

 const audit=async k=>{
  await p.evaluate(()=>document.fonts.ready);
  const problems=await p.evaluate(english=>{
   const list=[],box=document.querySelector('dialog[open]')||document.querySelector('#screen');
   if(english){
    const parts=[document.title,document.body.innerText];
    for(const n of document.querySelectorAll('[placeholder],[title],[aria-label],optgroup'))parts.push(...['placeholder','title','aria-label','label'].map(key=>n.getAttribute(key)||''));
    const bad=parts.join('\n').split('\n').filter(t=>/\p{Script=Han}/u.test(t));
    if(bad.length)list.push('language '+bad.slice(0,8).join(' / '));
   }
   if(document.documentElement.scrollWidth>innerWidth+1)list.push('document overflow '+document.documentElement.scrollWidth);
   for(const n of box.querySelectorAll('button,h1,h2,.sheet-scroll,.surface,.bk-grid,.bk-mode,.study-card,.pref-row,.nav,.hero,.pill,.bk-cover,.bk-plan-head,.bk-stat-tabs,.bk-previews,.lx-usage-head,.focus-actions,.lab-launch,.lit-toolbar,.lit-reader')){
     const s=getComputedStyle(n);if(s.display==='inline'||s.overflowX==='hidden'&&s.textOverflow==='ellipsis')continue;
     if(n.clientWidth&&n.scrollWidth>n.clientWidth+3)list.push(n.tagName+'.'+n.className+' '+n.clientWidth+' / '+n.scrollWidth+' '+n.innerText.slice(0,43).replace(/\s+/g,' '));
   }
   return [...new Set(list)].slice(0,8);
  },english);
  for(const t of problems){if(!seen.has(t)){violations.push(t);console.log(mode,k,t);seen.add(t)}}
  n++;
 };

 if(english){await click('settings');await p.locator('#english-only').check();await click('apply')}
 await audit('home');
 await click('nav','reading');await audit('bookshelf');
 await click('lit-import');await audit('add book');await click('close');
 await click('lit-detail','alice');await audit('book detail');await p.click('dialog [data-a=lit-open]');await audit('reading');
 await click('lit-design');await audit('reading style');await click('close');await click('lit-index');await audit('contents');await click('close');
 await p.locator('.lit-token',{hasText:/^bank$/}).first().click();await audit('glossary');await click('lit-save');await click('close');
 await click('lit-exit');await p.waitForSelector('.reading-page');await click('lit-cards');await audit('reading list');await click('close');
 await click('lit-quiz');await audit('reading recall');await click('lit-reveal');await audit('reading feedback');await click('back');await p.waitForSelector('.reading-page');
 await click('nav','home');
 await click('settings');await click('method');await audit('guide');await click('close');
 await click('settings');await click('backup');await audit('backup');await click('close');
 await click('settings');await click('bk-notice');await audit('licenses');await click('close');
 await click('ear-open');await audit('listen');
 await click('rd-open');await audit('paste editor');await click('rd-demo');await click('rd-go');await audit('paragraph');
 await click('rd-pr-start');await audit('sentence shadowing');
 await p.locator('.rd-phrases summary').click();await click('rd-pr-pace');await audit('phrase shadowing');
 await click('rd-pr-mode','type');await audit('personal dictation');
 await p.fill('#rd-pr-draft','I need a litte more time.');await click('rd-pr-check');await audit('personal correction');
 await click('rd-pr-exit');
 await click('rd-edit');await p.fill('#rd-input','I read a little and read a little more. Plan A might help us.');
 await click('rd-go');await p.locator('.lx-tune summary').click();await audit('tune individual words');await click('back');await p.waitForSelector('.ear-lead');
 await click('lex-word','a little');await audit('expression');await click('close');await click('ear-menu');await audit('coach catalog');await click('close');
 await click('ear-mode','type');await audit('transcribe');await p.fill('#ear-draft','I need a litte more time.');await click('ear-check');await audit('dictation review');
 await click('back');await p.waitForSelector('.hero');
 await click('pair-open');await audit('pair');await click('pair-answer','-1');await audit('pair review');await click('pair-menu');await audit('pair catalog');await click('close');
 await click('back');await p.waitForSelector('.hero');
 await click('ear-radio');await audit('radio');await click('ear-r-reveal');await audit('radio answer');
 await click('ear-r-menu');await audit('playlists');await p.locator('.radio-row').filter({hasText:english?/TEM-8|Majors 8/:'专业八级'}).click();
 await click('ear-r-groups');await audit('jump groups');await click('close');await click('back');await p.waitForSelector('.hero');
 await click('settings');await audit('settings');await click('close');await click('role-pick');await audit('picker');await click('act','0');await audit('role');await click('act-reveal');await audit('role reveal');await click('role-exit');await p.waitForSelector('.hero');
 await click('start');await audit('learn');for(let i=0;i<4;i++)await click('next');await audit('choose');await click('select-answer','cafe_to-go');await audit('choose-ok');await click('next');
 for(let i=0;i<3;i++){await click('reveal');await click('next')}
 await audit('gap');await p.fill('#answer','to take away');await click('submit');await audit('synonym');await click('tiles');await audit('spell');await click('type-keys');await p.fill('#answer','to goo');await click('submit');await audit('wrong');await click('leave');await p.waitForSelector('.hero');
 await click('faults');await audit('faults');await click('nav','library');await audit('library');await click('batch');await audit('bulk');await click('close');await click('add');await audit('custom');await click('close');await click('nav','scenes');await audit('scenes');
 await click('sampler');await audit('sampler');await click('sample-track','日常');await click('sample-option','1');await audit('sample-choice');await click('sample-next','commit');await audit('sample-written');
 for(let i=0;i<5;i++)await click('sample-next','skip');
 await p.locator('.sample-review summary').click();await audit('sample-result');await click('close');await click('lesson','hobby');if(!english)await click('translate');await audit('story');
 await click('comprehend','0');await audit('story-answer');await click('custom-talk');await click('model');await audit('transfers');await click('save-sentence');await click('nav','library');await click('saved-lines');await click('show-sentence');await audit('pocket');await click('close');await click('nav','progress');await audit('progress');
 await click('nav','books');await audit('shelf');await click('bk-plan','tem8');await audit('plan');
 await click('bk-pref','goal|5');await click('bk-view','tem8');await audit('volume');
 await p.fill('#bk-search','record');await audit('lookup');await click('bk-word','record');await audit('readings');await click('close');
 await click('bk-plan','tem8');await click('bk-confirm');await audit('book home');
 await click('bk-start');await audit('recall');await click('bk-fuzzy');await audit('aided');
 await click('bk-answer','nuance');await audit('feedback');await click('bk-next');await click('bk-options');await audit('choice');
 await click('bk-skip');await audit('known');await click('bk-leave');await p.waitForSelector('.bk-dashboard');
 await click('bk-dict');await audit('local dictionary');
 await click('lex-usage','get');await audit('meaning from a sentence');
 const target=await p.locator('.lx-round').evaluate(el=>JSON.parse(el.dataset.round).order[0]);
 await click('lex-pick',String((target+1)%6));await audit('meaning feedback');
 await p.locator('.lx-index summary').click();await p.locator('.lx-picker summary').click();await audit('meaning comparison');
 await click('close');await click('lex-sample');await audit('sentence lookup');
 await p.fill('#bk-search','read');await click('bk-word','read');await p.locator('dialog .pair-dict summary').click();await audit('context pair');await click('close');
 await p.fill('#bk-search','enviroment');await audit('suggestions');await p.fill('#bk-search','almost');await click('bk-word','almost');await audit('contrast');
   await click('bk-practice');await p.fill('#bk-input','nearly');await click('bk-submit');await audit('alternative');await click('bk-leave');await p.waitForSelector('.browse-page');
 await p.fill('#bk-search','access');await click('bk-word','access');await audit('definition');
 await click('bk-practice');await audit('type');await p.fill('#bk-input','accsess');await click('bk-submit');await audit('correction');
 await click('bk-next');await p.fill('#bk-input','access');await click('bk-submit');await click('bk-next');await audit('recap');
 await click('bk-cloze');await audit('example fill');await click('bk-hint');await audit('example hint');
 await click('bk-show');await audit('example answer');
 await click('bk-leave');await p.waitForSelector('.browse-page');await click('nav','progress');await audit('book progress');

 console.log(engine,mode,width,n,'views checked,',violations.length,'distinct issues');
 if(violations.length)process.exitCode=2;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
