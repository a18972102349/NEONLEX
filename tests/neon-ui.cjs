/* Isolated local profile. No study data is read from the running app. */
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const engine=process.env.ENGINE||'chromium',source=process.argv[2]||path.resolve(__dirname,'../dist/index.html');
const url='https://neonlex.test/',key='wordbay.zh.study.v1';
(async()=>{
 const b=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{executablePath:process.env.BROWSER_PATH}:{})});
 const errors=[];
 try{
 const p=await b.newPage({viewport:{width:375,height:740},isMobile:true,hasTouch:true,colorScheme:'light',reducedMotion:'no-preference'});
 p.on('pageerror',err=>errors.push(err.message));
 p.setDefaultTimeout(30000);p.setDefaultNavigationTimeout(90000);
 await p.route('**/*',r=>r.request().url()===url?r.fulfill({path:source,contentType:'text/html; charset=UTF-8'}):r.abort());
 const el=(a,v)=>p.locator('[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first();
 const tap=(a,v)=>el(a,v).click();
 const load=async()=>{await p.goto(url);await p.waitForSelector('.nl-change')};
 const saved=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
 const replace=o=>p.evaluate(({key,o})=>localStorage.setItem(key,JSON.stringify(o)),{key,o});
 const expectRoot=async(theme,wall,still='no')=>p.waitForSelector('html[data-theme="'+theme+'"][data-wall="'+wall+'"][data-still="'+still+'"]',{state:'attached',timeout:11000});
 const size=async(width,height)=>{
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const bad=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.nl-mode-row,.nl-studio,.sheet-scroll,.nl-choices,.nl-spot,.nl-choice,.nl-mark,.nl-change,.bk-summary button,.mode,.hero,.nl-book-hero,.nl-print-grid,.nl-map-link')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(e=>[e.tagName,e.className,e.clientWidth,e.scrollWidth]));
    assert.deepEqual(bad,[],width+'×'+height+' overflow '+JSON.stringify(bad));
 };
 await load();await expectRoot('dark','harbor');
 assert.match(await p.title(),/霓语/);
 assert.equal(await p.locator('.nl-logo img').evaluate(img=>img.complete&&img.naturalWidth>100),true);
 await tap('neon');await tap('neon-pick','theme|light');await tap('neon-pick','visual|dawn');await expectRoot('light','dawn');
 await p.keyboard.press('Escape');await expectRoot('dark','harbor');
 await tap('neon');await tap('neon-pick','visual|plain');await expectRoot('dark','plain','yes');
 await tap('neon-pick','visual|orbit');await p.locator('#nl-still').check();await expectRoot('dark','orbit','yes');
 await tap('neon-apply');await load();await expectRoot('dark','orbit','yes');
 assert.equal((await saved()).prefs.visual,'orbit');
 await tap('neon');await p.locator('#nl-still').uncheck();
 await tap('neon-pick','theme|system');await tap('neon-pick','visual|auto');await tap('neon-apply');await expectRoot('light','dawn');
 await p.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await expectRoot('dark','harbor','yes');
 await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});await expectRoot('light','dawn');
 await tap('neon');
 for(const [w,h] of [[320,568],[375,720],[768,340],[840,960],[1366,780],[390,844]])await size(w,h);
 await tap('neon-collection');assert.equal(await p.locator('.nl-spot').count(),24);
 assert.equal(await p.locator('.nl-stamp').count(),0);
 for(const [w,h] of [[320,568],[375,720],[768,340],[840,960],[1366,780],[390,844]])await size(w,h);
 assert.equal(await p.locator('.nl-spot').evaluateAll(nodes=>new Set(nodes.map(n=>n.dataset.p)).size),24);
 for(const i of [0,5,7,13,19,23]){
    const item=p.locator('.nl-spot').nth(i);
    await item.click();assert.equal(await item.getAttribute('aria-pressed'),'true');
    assert.equal(await p.locator('#nl-preview').textContent(),await item.locator('b').textContent());
    assert.equal(await p.locator('.nl-spot.current').count(),1);
    await expectRoot('light','city');
 }
 await tap('neon-return');await tap('close');await expectRoot('light','dawn');
 await tap('nav','scenes');await tap('lesson','cafe');await tap('comprehend','0');
 await tap('neon','cafe');await expectRoot('light','city');
 assert.equal(await p.locator('.nl-spot.current .nl-stamp').count(),1);
 await tap('neon-apply');await tap('nav','home');await load();await expectRoot('light','city');
 assert.equal((await saved()).prefs.visual,'city-cafe');
 await tap('settings');await tap('pref','visual|plain');await expectRoot('light','plain','yes');await tap('close');await expectRoot('light','city');
 await tap('nav','books');await tap('bk-plan','cet4');await tap('bk-confirm');
 await expectRoot('light','city');await size(320,610);await size(390,844);
 await tap('settings');await p.locator('#english-only').check();await tap('apply');
 await tap('neon');await tap('neon-collection');
 assert.equal(await p.locator('.nl-studio').evaluate(x=>/[\u3400-\u9fff]/u.test(x.innerText)),false);
 assert.equal(await p.locator('.nl-spot.current .nl-stamp').count(),1);
 await size(320,640);await size(390,844);await tap('neon-pick','visual|city-books');await tap('neon-apply');
 const profile=await saved();
 assert.equal(profile.prefs.visual,'city-books');
 assert.ok(profile.doneScenes.includes('cafe'));
 assert.ok(profile.prefs.englishOnly);
 await load();await expectRoot('light','city');await p.waitForSelector('.nl-book-hero');
 assert.match(await p.locator('h1').first().innerText(),/College English 4/);
 delete profile.prefs.visual;delete profile.prefs.still;profile.prefs.theme='light';await replace(profile);await load();
 await expectRoot('light','harbor');await p.waitForSelector('.nl-book-hero');
 await tap('neon');await tap('neon-collection');assert.equal(await p.locator('.nl-stamp').count(),1);await tap('close');
 profile.prefs.visual='city-test.invalid';profile.prefs.still='yes';await replace(profile);await load();await expectRoot('light','harbor');
 await tap('settings');await tap('pref','visual|dawn');await tap('apply');await load();await expectRoot('light','dawn');
 assert.equal((await saved()).prefs.visual,'dawn');assert.deepEqual(errors,[]);
 console.log('PASS',engine,'appearance, reset, system changes, 24 artworks, scene stamp, English, saved books and previous profiles');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
