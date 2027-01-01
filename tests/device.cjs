/* Load the actual APK WebView asset in isolated Chromium. Emulates the Java side of its port,
   never requests physical microphone access, and performs no external network calls. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const asset=process.argv[2];
if(!asset||!fs.existsSync(asset))throw Error('Pass the path to the APK assets/index.html file.');
const origin='https://appassets.androidplatform.net';
const errors=[],checks=[];
const ok=t=>{checks.push(t);console.log('PASS '+t)};
const loc=(p,a,v)=>p.locator('[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first(), click=(p,a,v)=>loc(p,a,v).click();
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined});
 try{
  const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:"reduce",locale:"zh-CN"});
  p.setDefaultTimeout(70000);p.setDefaultNavigationTimeout(160000);
  const java=fs.readFileSync(path.join(__dirname,'../android/StudyActivity.java'),'utf8');
  const probe=java.match(/v\.evaluateJavascript\("(!!\(window\.wordbayBack[^"]+)",result->/);
  assert.ok(probe,'Check the same readiness condition evaluated by StudyActivity');
  const packs=require('../src/voice-index.json').concat(require('../src/local-model.json').blocks,require('../src/studio-index.json').blocks);
  const voiceDirectory=path.resolve(__dirname,'../dist/voice');
  const clips=[];
  await p.exposeFunction('nativeRead',q=>{
    const pack=packs.find(k=>k.file===q.file);
    assert.ok(pack&&Number.isInteger(q.start)&&Number.isInteger(q.length)&&q.start>=0&&q.length>0&&q.length<=131072&&q.start+q.length<=pack.size);
    const raw=fs.readFileSync(path.join(voiceDirectory,pack.file)).subarray(q.start,q.start+q.length);
    if(q.start===0){assert.equal(raw[0],255);assert.equal(raw[1]&224,224)}
    clips.push(q);
    return raw.toString('base64');
  });
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
  const network=[];
  await p.route('**/*',r=>{
   if(r.request().url()===origin+'/')return r.fulfill({path:asset,contentType:'text/html; charset=UTF-8'});
   network.push(r.request().url());return r.abort()
  });
  await p.addInitScript(()=>{window.blocked=[];document.addEventListener('securitypolicyviolation',e=>blocked.push(e.violatedDirective))});
  await p.goto(origin+'/');await p.waitForSelector('.hero');
  assert.equal(await p.evaluate(probe[1]),true,'Cold start with a scene plan');
  assert.equal(await p.evaluate(()=>window.wordbayBack()),false);
  const connect=async()=>p.evaluate(()=>{
    const ch=new MessageChannel(),port=ch.port1;window.dataStream=[];window.sendBack=v=>port.postMessage(JSON.stringify(v));
    port.onmessage=e=>{
      const q=JSON.parse(e.data);window.dataStream.push(q);
      if(q.type==='ready')sendBack({type:'voices',voices:[{name:'英语 1',lang:'en-US',voiceURI:'device.reader',localService:true}]});
      if(q.type==='clip')nativeRead(q).then(data=>sendBack({type:'clip',serial:q.serial,data}));
      if(q.type==='speak'){
        sendBack({type:'speech',id:q.id,status:'start'});
        // Keep the role prompt active until the tested Activity pause.
        if(!q.text.includes('What can I get'))setTimeout(()=>sendBack({type:'speech',id:q.id,status:'done'}),60);
      }
      if(q.type==='open'){const data=window.dataStream.findLast(v=>v.type==='save')?.data;sendBack({type:'file',data})}
    };
    port.start();window.postMessage('wordbay-local-v2',location.origin,[ch.port2]);
  });
  await connect();
  await p.waitForFunction(()=>window.WordbayHost.speech.getVoices().length===1);
  ok('Trusted origin, one transferred message port and the packaged CSP');
  await click(p,'settings');assert.equal(await p.locator('#voice option').count(),2);
  await click(p,'test-voice');
  await p.waitForFunction(()=>/已开始朗读.*AI 配音/.test(document.querySelector('#voice-feedback')?.textContent));
  assert.ok(clips.length>=1&&clips.length<=3);assert.ok(clips.every(q=>q.file===require('../src/studio-index.json').blocks[0].file));assert.equal(await p.evaluate(()=>window.dataStream.some(m=>m.type==='speak')),false);
  ok('Natural audio plays from the actual signed pack bytes via the simulated bounded WebView clip bridge');
  await p.selectOption('#voice','device.reader');await click(p,'pref','rate|0.8');await click(p,'test-voice');
  await p.waitForFunction(()=>window.dataStream.some(x=>x.type==='speak'&&x.voice==='device.reader'&&x.rate===0.8));
  assert.match(await p.locator('#voice-feedback').innerText(),/已开始朗读/);
  await click(p,'pref','theme|dark');await click(p,'apply');
  await p.waitForFunction(()=>window.dataStream.some(x=>x.type==='theme'&&x.dark===true));
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'dark');
  ok('Voice list, native selection, rate preview and system bar theme');
  await click(p,'start');await click(p,'play');await click(p,'next');
  assert.equal(await p.evaluate(()=>window.wordbayBack()),true);await p.waitForSelector('.hero');
  await click(p,'settings');await click(p,'backup');await click(p,'export');
  await p.waitForFunction(()=>window.dataStream.some(x=>x.type==='save'));
  const saved=await p.evaluate(()=>JSON.parse(window.dataStream.find(v=>v.type==='save').data));
  assert.equal(saved.session.idx,1);assert.equal(saved.prefs.voice,'device.reader');
  await click(p,'import');await p.waitForSelector('[data-a=restore]');await click(p,'restore');await click(p,'start');
  assert.equal(await p.locator('.word-title h1').innerText(),'latte');
  ok('Back, resume and full native backup round trip with confirmation');
  await p.evaluate(()=>window.wordbayBack());await p.waitForSelector('.hero');
  await click(p,'role-pick');await click(p,'act','1');await p.waitForSelector('.my-line');
  await p.waitForFunction(()=>window.dataStream.some(x=>x.type==='speak'&&x.text.includes('What can I get')));
  await p.evaluate(()=>window.wordbayPause());
  await p.waitForFunction(()=>window.dataStream.at(-1)?.type==='silence');
  await p.evaluate(()=>window.wordbayBack());await p.waitForSelector('.hero');
  await click(p,'nav','scenes');await click(p,'lesson','rail');await click(p,'listen-all');
  await p.waitForFunction(()=>window.dataStream.some(v=>v.type==='speak'&&v.text.includes('eleven thirty')));
  await p.waitForSelector('.is-playing',{state:'detached'});
  ok('Role prompt, background stop and six native utterance callbacks');
  await click(p,'settings');await click(p,'method');await p.locator('#panel a').first().click();
  await p.waitForFunction(()=>window.dataStream.some(x=>x.type==='research'&&x.href.startsWith('https://doi.org/')));
  assert.equal(await p.evaluate(()=>window.wordbayBack()),true);
  assert.equal(await p.locator('#panel').isVisible(),false);
  assert.deepEqual(await p.evaluate(()=>window.blocked),[]);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  ok('Research is opt-in, zero external page requests, no CSP or JS errors');
  await click(p,'nav','books');await click(p,'bk-plan','cet4');await click(p,'bk-confirm');await click(p,'bk-start');
  await click(p,'bk-options');await click(p,'bk-answer','access');
  assert.equal(await p.locator('.bk-details a[href]').count(),0);
  assert.equal(await p.evaluate(()=>window.dataStream.some(v=>v.type==='dictionary')),false);
  assert.equal(await p.evaluate(()=>window.wordbayBack()),true);await p.waitForSelector('.bk-dashboard');
  await click(p,'bk-start');assert.equal(await p.locator('.bk-details h1').textContent(),'access');
  assert.deepEqual(await p.evaluate(()=>window.blocked),[]);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  ok('The word detail has no external destination and the session resumes after Back');
  await p.evaluate(()=>window.wordbayPause());
  await p.reload();await p.waitForSelector('.bk-dashboard');
  assert.equal(await p.locator('.hero').count(),0);
  assert.equal(await p.evaluate(probe[1]),true,'Cold start with a book plan');
  await connect();
  await p.waitForFunction(()=>window.WordbayHost.speech.getVoices().length===1);
  await click(p,'bk-start');
  assert.equal(await p.locator('.bk-details h1').textContent(),'access');
  assert.equal(await p.evaluate(()=>window.wordbayBack()),true);
  await p.waitForSelector('.bk-dashboard');
  assert.deepEqual(await p.evaluate(()=>window.blocked),[]);
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  ok('Relaunch with a saved book passes the Android startup check and restores the unfinished answer');
  console.log(checks.length+' packaged-page checks passed (native endpoints simulated).');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
