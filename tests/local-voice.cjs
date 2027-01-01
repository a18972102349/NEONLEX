/* End-to-end test, no TTS mock: app text -> local phonetics -> ORT in a worker ->
   WAV -> browser audio. Modes: --web, --apk app.html, --file standalone.html.
   Add --out <sample.wav> for an optional listening check. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine],args=process.argv.slice(2);
const opt=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
const apk=opt('--apk'),file=opt('--file'),output=opt('--out');
const origin=apk?'https://appassets.androidplatform.net':'https://wordbay.invalid';
const src=path.resolve(__dirname,process.env.WB_SITE&&!apk&&!file?'../build':'../dist'),inventory=new Map(
 require('../src/voice-index.json').concat(require('../src/local-model.json').blocks,require('../src/studio-index.json').blocks,require('../src/hd-index.json').blocks).map(p=>[p.file,p]));
const high=apk?require('../src/hd-data.cjs')(true).parts:null;
const reads=[],errors=[],network=[];
const started=Date.now();
function ok(data){console.log('PASS',Math.round((Date.now()-started)/1000)+'s',data)}
const utterance=opt('--text')||'Plan A should give us a little more time.';
(async()=>{
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,timeout:150000});
 try{
  const p=await b.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce',locale:'zh-CN'});
  if(process.env.WB_NO_STREAM)await p.addInitScript(()=>Object.defineProperty(window,'DecompressionStream',{value:undefined}));
  const loc=(action,value)=>p.locator('[data-a="'+action+'"]'+(value?'[data-p="'+value+'"]':'')).first();
  const click=(...params)=>loc(...params).click();
  p.setDefaultTimeout(90000);p.setDefaultNavigationTimeout(300000);
  p.on('pageerror',e=>{console.log('pageerror',e.message);errors.push(e.message)});
  p.on('console',m=>{if(!/favicon|warnings/i.test(m.text())&&['warning','error'].includes(m.type()))console.log('page',m.type(),m.text().slice(0,160))});
  if(apk)await p.exposeFunction('nativeRead',q=>{
     const meta=inventory.get(q.file);
     assert.ok(meta&&Number.isInteger(q.start)&&Number.isInteger(q.length)&&q.start>=0&&q.length>0&&q.length<=131072&&q.start+q.length<=meta.size);
     reads.push(q.file);
     return (high.get(q.file)||fs.readFileSync(path.join(src,'voice',q.file))).subarray(q.start,q.start+q.length).toString('base64');
  });
  await p.route('**/*',async route=>{
     const u=route.request().url();
     if(u.startsWith('file:')||u.startsWith('blob:')||u.startsWith('data:'))return route.continue();
     if(!file&&u===origin+'/')return route.fulfill({path:apk||path.join(src,'index.html'),contentType:'text/html; charset=UTF-8'});
     if(!apk&&!file&&u.startsWith(origin+'/')){
       const tail=u.slice(origin.length+1);
       if(['app.webmanifest','wordbay-worker.js','icon-192.png','icon-512.png'].includes(tail))return route.fulfill({path:path.join(src,tail)});
       if(tail.startsWith('voice/')&&inventory.has(tail.slice(6))){
         reads.push(tail.slice(6));
         return route.fulfill({path:path.join(src,tail),contentType:'application/octet-stream'});
       }
       if(tail==='favicon.ico')return route.fulfill({status:204,body:''});
     }
     network.push(u);return route.abort();
  });
  await p.addInitScript(()=>{
    window.violations=[];window.played=[];window.jobs=[];window.speechPlan=[];window.savedWave=null;
    document.addEventListener('securitypolicyviolation',ev=>violations.push(ev.violatedDirective));
    try{Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true})}catch{}
    const Original=window.Audio;
    window.Audio=function(...args){
       const a=new Original(...args);
       a.addEventListener('playing',()=>played.push([a.playbackRate,a.duration]));
       return a;
    };
    const worker=window.Worker;
    window.Worker=class extends worker{
       postMessage(data,transfer){window.jobs.push(data.action);if(data.phones)window.speechPlan.push(data.phones);return super.postMessage(data,transfer)}
    };
    const newURL=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{if(blob.type==='audio/wav')savedWave=blob;return newURL(blob)};
  });
  await p.goto(file?pathToFileURL(path.resolve(file)).href:origin+'/');
  await p.waitForSelector('.hero');
  if(apk)await p.evaluate(()=>{
    const ch=new MessageChannel(),port=ch.port1;
    const send=v=>port.postMessage(JSON.stringify(v));
    port.onmessage=e=>{
      const data=JSON.parse(e.data);
      if(data.type==='ready')send({type:'voices',voices:[]});
      if(data.type==='clip')nativeRead(data).then(raw=>send({type:'clip',serial:data.serial,data:raw}));
      if(data.type==='speak')throw Error('unexpected device TTS');
    };
    port.start();window.postMessage('wordbay-local-v2',location.origin,[ch.port2]);
  });
  // Exercise the live voice path even on text that has a matching AI performance.
  await click('vx-open');await click('vx-ai');await click('close');
  if(args.includes('--reading')){
    await click('nav','reading');
    await p.locator('.lit-grid [data-a="lit-detail"][data-p="alice"]').click();
    await p.locator('dialog [data-a="lit-open"]').click();
    await click('lit-design');
    await p.locator('dialog [data-p="speed|0.9"]').click();
    const canRead=await p.locator('dialog [data-p="voice|auto"]').count();
    if(!canRead&&engine==='webkit'){ok('on this WebKit port a device voice is required');return}
    assert.ok(canRead);
    await click('close');
    const text=await p.locator('[data-lit-line="0"]').textContent();
    assert.equal(text,require('../src/classics/alice.json')[0][1][0]);
    await click('lit-listen');
    await p.waitForFunction(()=>played.length>0||!document.querySelector('[data-a=lit-listen].is-playing'),null,{timeout:525000});
    assert.ok(await p.evaluate(()=>played.length>0),await p.evaluate(()=>JSON.stringify([jobs,violations,document.querySelector('#notice')?.innerText,document.querySelector('#lit-audio-text')?.textContent])));
    assert.match(await p.locator('.lit-reading').textContent(),/^Alice was beginning/);
    assert.match(await p.innerText('#lit-audio-text'),/(?:高清朗读|本机合成).+1\//);
    const stat=await p.evaluate(()=>({played,violations,jobs,size:savedWave?.size||0,phones:speechPlan.slice(0,4)}));
    console.log('synthesis',stat);
    assert.ok(stat.jobs.includes('read')&&stat.size>100000);
    assert.ok(stat.played[0][1]>7);
    assert.equal(stat.played[0][0],.9);
    assert.deepEqual(stat.violations,[]);
    if(output){
     const encoded=await p.evaluate(()=>new Promise(resolve=>{
       const f=new FileReader();f.onload=()=>resolve(f.result.split(',')[1]);f.readAsDataURL(savedWave);
     }));
     fs.writeFileSync(output,Buffer.from(encoded,'base64'));
    }
    if(opt('--screen'))await p.screenshot({path:opt('--screen')});
    ok('Alice opening sentence synthesized in context and highlighted at 0.9x');
    await p.locator('[data-lit-line="1"] .lit-token',{hasText:/^sleepy$/}).first().click();
    assert.equal(await p.locator('.lit-reading').count(),0);
    assert.ok(await p.locator('.lit-gloss').count());
    await click('lit-continue');
    await p.waitForFunction(()=>played.length>1,null,{timeout:525000});
    assert.match(await p.locator('.lit-reading').textContent(),/^So she was considering/);
    assert.match(await p.innerText('#lit-audio-text'),/(?:高清朗读|本机合成).+2\//);
    await click('lit-listen');
    assert.equal(await p.locator('.lit-reading').count(),0);
    await p.waitForTimeout(750);
    assert.equal(await p.evaluate(()=>played.length),2);
    assert.equal(await p.locator('[data-a="lit-listen"][aria-busy]').count(),0);
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    if(file)assert.deepEqual(reads,[]);else assert.ok(new Set(reads).size>=110);
    ok('tap for meaning, listen from the tapped sentence, stop and cancel prefetch without traffic to third parties');
    return;
  }
  await click('bk-mode','book');await click('bk-plan','cet4');await click('bk-confirm');
  await click('bk-dict');ok('open the dictionary');
  const fill=t=>p.fill('#bk-search',t);
  const status=()=>p.innerText('.lx-reader-info');
  const run=async(action='lex-local')=>{
    await click(action);
    try{await p.waitForFunction(()=>!document.querySelector('.lx-reader .is-playing'),null,{timeout:430000})}catch(e){console.log(await status());throw e}
    return status();
  };
  await fill('I like to drink zzygmmphh every morning.');
  const enabled=await loc('lex-local').count();
  if(!enabled&&engine==='webkit'){
    assert.equal(await loc('lex-speak').count(),1);
    console.log('WebKit port does not provide WASM SIMD. Device fallback shown.');return;
  }
  assert.equal(enabled,1,'local synthesis supported');
  const miss=await run();
  assert.match(miss,/zzygmmphh/);
  assert.ok(reads.every(k=>Number(k.slice(1,5))>=9102));
  ok('unknown words do not trigger guessed speech, upload, or model load');
  await fill(utterance);
  if(opt('--screen'))await p.screenshot({path:opt('--screen')});
  await click('lex-local');await click('lex-local');await p.waitForTimeout(750);
  assert.equal(await p.locator('.lx-reader .is-playing').count(),0);
  assert.equal(await p.evaluate(()=>played.length),0);ok('interrupt asset preparation');
  const done=await run();
  const stat=await p.evaluate(()=>({played,violations,jobs,size:savedWave?.size||0}));
  console.log('synthesis',done,reads.length,stat);
  assert.deepEqual(stat.violations,[]);
  assert.ok(stat.jobs.includes('read')&&stat.size>30000);
  if(output){
    const encoded=await p.evaluate(()=>new Promise(resolve=>{
      const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(savedWave);
    }));
    fs.writeFileSync(output,Buffer.from(encoded,'base64'));
  }
  if(engine==='webkit'&&!stat.played.length&&await p.evaluate(()=>!window.AudioContext&&!window.webkitAudioContext)){
    console.log('WebKit provided the WAV. Audio output backend absent.');return;
  }
  assert.match(done,/已读完/);assert.ok(stat.played[0][1]>1.3);
  assert.deepEqual(stat.played.map(v=>v[0]),[1]);ok('real English waveform played');
  const before=reads.length;
  if(file||apk)await p.context().setOffline(true);
  const slow=await run('lex-local-slow');
  assert.match(slow,/已读完/);
  assert.equal(reads.length,before);
  const again=await p.evaluate(()=>({played,jobs}));
  assert.deepEqual(again.jobs,stat.jobs);
  assert.deepEqual(again.played.map(v=>v[0]),[1,.75]);
  assert.ok(!await p.evaluate(t=>JSON.stringify(localStorage).includes(t),utterance));
  ok('instant slow repeat using only an in-memory copy, no saved input');
  let expected=2;
  if(args.includes('--choices')){
    await fill('I read a little and read a little more before bed.');
    const select=p.locator('.lx-pron[data-term="read"]');
    await p.locator('.lx-tune summary').click();
    assert.equal(await select.count(),2);
    await select.nth(1).selectOption('1');
    assert.deepEqual(await select.evaluateAll(nodes=>nodes.map(n=>n.value)),['','1']);
    assert.match(await status(),/已指定 1 处/);
    if(opt('--tune-shot'))await p.screenshot({path:opt('--tune-shot')});
    await select.nth(1).selectOption('0');
    await select.nth(0).selectOption('1');
    await p.locator('.lx-tune summary').click();
    assert.match(await run(),/已读完/);
    const text=await p.evaluate(()=>speechPlan.at(-1));assert.match(text,/ɹˈɛd ə lˈɪɾəl ənd ɹˈiːd ə lˈɪɾəl/);
    await p.locator('.lx-tune summary').click();
    await select.nth(0).selectOption('0');await p.locator('.lx-tune summary').click(); 
    assert.match(await run(),/已读完/);
    assert.match(await p.evaluate(()=>speechPlan.at(-1)),/ɹˈiːd ə lˈɪɾəl ənd ɹˈiːd/);
    expected=4;
    await fill('I read a little before bed. Yesterday I read for an hour.');
    await p.locator('.lx-tune summary').click();
    assert.equal(await select.count(),2);
    assert.deepEqual(await select.evaluateAll(nodes=>nodes.map(n=>n.value)),['','']);
    await select.nth(1).selectOption('0');
    await p.locator('[data-single="1"]').click();
    await p.waitForFunction(()=>!document.querySelector('.lx-reader .is-playing'),null,{timeout:240000});
    assert.match(await p.evaluate(()=>speechPlan.at(-1)),/ɹˈiːd/);
    expected++;
    assert.equal(await p.evaluate(()=>jobs.filter(x=>x==='load').length),1);
    ok('manual pronunciation changes independently, invalidates stale audio, and resets with new input');
  }
  const calls=await p.evaluate(()=>jobs.filter(x=>x==='read').length);
  await fill('We always need a little more time on the way home.');
  await click('lex-local');await p.waitForFunction(calls=>document.querySelector('.lx-reader-info').innerText.includes('正在本机合成')||window.jobs.filter(x=>x==='read').length>calls,calls);
  await fill('a little');await p.waitForTimeout(1100);
  assert.equal(await p.evaluate(()=>played.length),expected);
  assert.ok(await p.locator('.lx-hits').count());ok('editing while speaking cancels the previous worker');
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  if(file)assert.deepEqual(reads,[]);
  else assert.ok(new Set(reads).size>=110);
  ok('no unexpected traffic or script errors');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
