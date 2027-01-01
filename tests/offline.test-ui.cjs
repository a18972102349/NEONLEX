/* Stand-alone loopback server for the optional mobile-web lesson cache.
   Test an actual stopped network response, a real HTTP denial and explicit deletion. */
'use strict';
const http=require('node:http'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const target=path.resolve(__dirname,process.env.WB_SITE?'../build':'../dist');
const sources={'/':'index.html','/index.html':'index.html','/app.webmanifest':'app.webmanifest','/wordbay-worker.js':'wordbay-worker.js','/icon-192.png':'icon-192.png','/icon-512.png':'icon-512.png'};
const voice=require('../src/voice-index.json').concat(require('../src/local-model.json').blocks,require('../src/studio-index.json').blocks);
for(const p of voice)sources['/voice/'+p.file]='voice/'+p.file;
const mime={'.bin':'application/octet-stream','.html':'text/html; charset=UTF-8','.webmanifest':'application/manifest+json','.js':'text/javascript; charset=UTF-8','.png':'image/png'};
const main=fs.readFileSync(path.join(target,'index.html'),'utf8');
let mode='online';
const seen=[],errors=[];
const server=http.createServer((req,res)=>{
 const name=sources[req.url];seen.push(req.url);
 if(mode==='offline'){req.socket.destroy();return}
 if(mode==='denied'&&name==='index.html'){res.writeHead(403,{'Content-Type':'text/plain'});res.end('Permission denied');return}
 if(!name){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(name)],'Cache-Control':'no-store'});
 fs.createReadStream(path.join(target,name)).pipe(res);
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const b=await pw.launch({executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined,headless:true});
 try{
   const ctx=await b.newContext({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const p=await ctx.newPage();
   p.setDefaultTimeout(65000);p.setDefaultNavigationTimeout(120000);p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   const act=(a,v)=>p.locator('[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first().click();
   const storage=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('wordbay.zh.study.v1')));
   await p.addInitScript(()=>{
     window.synthWav=0;window.policyIssues=[];window.offlineTakes=[];
     const blobs=new Map(),Native=Audio;
     window.Audio=function(...args){
       const a=new Native(...args);
       a.addEventListener('playing',()=>window.offlineTakes.push([blobs.get(a.currentSrc||a.src),a.currentTime]));
       return a;
     };
     document.addEventListener('securitypolicyviolation',event=>policyIssues.push(event.violatedDirective));
     const make=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{if(blob.type==='audio/wav')window.synthWav=blob.size;const path=make(blob);if(blob.type==='audio/mpeg')blobs.set(path,blob.size);return path};
   });
   if(process.env.WB_NO_STREAM)await p.addInitScript(()=>Object.defineProperty(window,'DecompressionStream',{value:undefined}));
   await p.goto(url);await p.waitForSelector('.hero');
   assert.equal(await p.evaluate(()=>typeof window.WordbayOffline),'object');
   await act('bk-mode','book');await act('bk-plan','cet4');await act('bk-pref','method|spell');await act('bk-confirm');
   await act('bk-start');await p.fill('#bk-input','never-cache-this-draft');await act('bk-leave');await p.waitForSelector('.bk-dashboard');
   await act('settings');
   assert.equal(seen.includes('/wordbay-worker.js'),false);
   const outcome=await p.evaluate(()=>window.WordbayOffline.status());
   assert.equal(outcome,'empty','Runtime support on this device: '+outcome);
   await act('offline','save');await p.waitForSelector('[data-a="offline"][data-p="confirm"]');
   assert.ok(seen.includes('/wordbay-worker.js'));
   const probe=await p.evaluate(async()=>{
     const key=new URL('wordbay-local-copy',location.href).href;
     const cache=await caches.open('wordbay-lessons-v1');
     const doc=await (await cache.match(key)).text();
     const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(doc));
     return [(await cache.keys()).length,doc.includes('never-cache-this-draft'),Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')];
   });
   assert.deepEqual(probe,[1,false,require('node:crypto').createHash('sha256').update(main).digest('hex')]);
   console.log('PASS App opts in only after a tap. The one cached document is byte-identical to the clean build.');
   await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   assert.equal(seen.some(u=>u.startsWith('/voice/')),false);
   await p.locator('.wb-bundles summary').click();
   const installed=async id=>p.waitForSelector('.wb-bundles [data-group='+id+'] strong',{timeout:260000});
   const list=()=>p.evaluate(async()=>{const cache=await caches.open('wordbay-speech-v1');return (await cache.keys()).map(r=>r.url.split('/').pop())});
   await act('offline','voice-ear');await installed('ear');
   const limited=await list(),clips=require('../src/voice-index.json'),model=require('../src/local-model.json').blocks;
   assert.ok(limited.length>0&&limited.length<clips.length);
   assert.equal(limited.some(f=>f.startsWith('s9')),false);
   const api=require('../src/voice-store.js').create(clips),bk=require('../src/book-core.js').create(require('../src/book-data.cjs')());
   const subset=api.select([...require('../src/ear-data.js').lessons.flatMap(x=>[x.line,x.key,...x.parts]),...bk.hearingTerms.flatMap(k=>bk.index[k].hearing.examples.map(v=>v.en)),'a','a|alt']);
   assert.deepEqual(limited.sort(),subset.map(k=>clips[k].file).sort());
   console.log('PASS Compact offline listening set uses only '+limited.length+' files and no model');
   if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
   await act('offline','voice-model');await installed('model');
   const again=await list();assert.deepEqual(again.sort(),limited.concat(model.map(v=>v.file)).sort());
   // User installed the small listening set and the local model, but did not
   // save other examples. Match a known sentence outside those saved packs.
   const example=bk.entries.map(w=>w.ex).find(s=>s&&s.length>23&&s.length<80&&api.locate(s)&&!limited.includes(clips[api.locate(s).pack].file)&&/^[a-zA-Z ,.!?]+$/.test(s));
   assert.ok(example);
   await act('close');await act('bk-dict');await p.fill('#bk-search',example);
   if(await p.locator('[data-a=lex-speak]').count()){
     mode='offline';const before=seen.length;
     await act('lex-speak');
     await p.waitForFunction(()=>!document.querySelector('.lx-reader .is-playing'),null,{timeout:240000});
     const info=await p.innerText('.lx-reader-info');
     const wav=await p.evaluate(()=>synthWav);
     if(engine==='chromium'){assert.ok(wav>30000,info+' '+example);assert.match(info,/本机合成补读 · 已读完/)}
     const requested=seen.slice(before).filter(s=>s.startsWith('/voice/'));
     assert.ok(requested.every(url=>url==='/voice/'+clips[api.locate(example).pack].file));
     if(wav)console.log('PASS The saved model filled in a missing recorded sentence in the offline reader, WAV bytes '+wav);
     mode='online';
   }else throw Error('No recording found for '+example);
   await act('bk-back');await p.waitForSelector('.bk-dashboard');await act('settings');
   await p.waitForSelector('[data-a="offline"][data-p="confirm"]');
   await installed('model');
   await act('offline','voice-studio');await installed('studio');
   assert.ok(require('../src/studio-index.json').blocks.every(x=>sources['/voice/'+x.file]));
   await act('offline','voice-terms');await act('offline','pause');await installed('model');
   assert.ok((await list()).length>=again.length);
   const prior=seen.length;
   await act('offline','voice');await p.waitForSelector('[data-a="offline"][data-p="sound-confirm"]',{timeout:360000});
   assert.equal(seen.slice(prior).some(url=>again.includes(url.split('/').pop())),false);
   console.log('PASS Separate local synthesis download, pause and full download reuse all verified files');
   const count=await p.evaluate(async()=>{const cache=await caches.open('wordbay-speech-v1');return (await cache.keys()).length});
   assert.equal(count,voice.length);const served=seen.length;
   console.log('PASS Opt-in verified voice pack cache, '+count+' packs');
   mode='offline';await p.goto(url);await p.waitForSelector('.bk-dashboard');
   await act('settings');await act('test-voice');
   await p.waitForFunction(()=>/已开始朗读|无法播放/.test(document.querySelector('#voice-feedback')?.innerText));
   const sound=await p.innerText('#voice-feedback'),missing=engine==='webkit'&&await p.evaluate(()=>!window.AudioContext&&!window.webkitAudioContext)&&/无法播放/.test(sound);
   if(!missing)assert.match(sound,/已开始朗读 · AI 配音/);
   else assert.equal(await p.evaluate(async arr=>{const b=WordbayVoice.create(arr);return (await b.bytes(b.locate('a little'))).byteLength},[voice[0]]),voice[0].lengths[1]);
   assert.equal(seen.slice(served).some(u=>u.startsWith('/voice/')),false);
   await act('close');console.log(missing?'PASS Cached clip and recovery in a runtime with no media output':'PASS Natural speech offline when the origin is disconnected');
   await act('bk-start');assert.equal(await p.inputValue('#bk-input'),'never-cache-this-draft');
   await p.fill('#bk-input','access');await act('bk-submit');assert.match(await p.locator('.bk-details').innerText(),/使用权/);
   await act('bk-next');await act('bk-leave');await p.waitForSelector('.bk-dashboard');await act('bk-dict');
   await p.fill('#bk-search','wrote');await act('bk-word','write');assert.match(await p.locator('dialog .bk-details').innerText(),/写/);
   await act('close');
   const sentence='Plan A could give us a little more time tomorrow.';
   await p.fill('#bk-search',sentence);
   if(await p.locator('[data-a=lex-local]').count()){
     await act('lex-local');
     await p.waitForFunction(()=>!document.querySelector('.lx-reader .is-playing'),null,{timeout:240000});
     const info=await p.innerText('.lx-reader-info');
     const {wav,issues,logged}=await p.evaluate(t=>({wav:synthWav,issues:policyIssues,logged:JSON.stringify(localStorage).includes(t)}),sentence);
     assert.deepEqual(issues,[]);assert.ok(wav>30000,info);
     if(!missing)assert.match(info,/已读完/);
     assert.equal(logged,false);
     assert.equal(seen.slice(served).some(u=>u.startsWith('/voice/')),false);
     console.log('PASS Offline cached worker synthesized a new sentence with no network, CSP violation or stored input. WAV bytes '+wav);
   }else assert.equal(engine,'webkit');
   await p.goto(url+'index.html');await p.waitForSelector('.bk-dashboard');
   assert.equal((await storage()).books.memo.access.i,1);console.log('PASS A disconnected server still allows startup, resume, spelling, lookup and a second load.');
   await act('ep-list');await p.waitForSelector('.ep-catalog');
   await act('ep-jump','classic');await act('cp-about','oz');await act('cp-menu');await act('cp-oz-scene','1');
   await act('cp-oz-gap','5');await p.waitForSelector('#oz-answer');
   if(!missing){
     const dog=require('../src/studio-index.json').tracks.find(x=>x[0]==='oz-26');
     await act('cp-oz-clip','5');await p.waitForFunction(size=>window.offlineTakes.some(v=>v[0]===size),dog[5],{timeout:30000});
     const [bytes,at]=await p.evaluate(()=>offlineTakes.at(-1));assert.equal(bytes,dog[5]);assert.ok(at>2.40&&at<2.84);
     console.log('PASS Cached Cyclone excerpt began in the right take at',at);
   }
   await p.fill('#oz-answer','a little black dog');await act('cp-oz-check','5');await p.waitForSelector('#oz-answer[readonly]');
   assert.equal((await storage()).stories.ozPractice[5],1);
   assert.equal(seen.slice(served).some(u=>u.startsWith('/voice/')),false);
   assert.deepEqual(await p.evaluate(()=>policyIssues),[]);
   mode='denied';const response=await p.goto(url);assert.equal(response.status(),403);assert.match(await p.locator('body').innerText(),/Permission denied/);
   assert.equal(await p.locator('#wordbay-code').count(),0);
   mode='online';await p.goto(url);await p.waitForSelector('.bk-dashboard');await act('settings');
   await act('offline','confirm');await act('offline','remove');await p.waitForSelector('[data-a=offline][data-p=save]');
   assert.equal(await p.evaluate(()=>caches.has('wordbay-lessons-v1')),false);
   assert.equal(await p.evaluate(()=>caches.has('wordbay-speech-v1')),false);
   assert.equal((await storage()).books.memo.access.i,1);assert.equal((await storage()).stories.ozPractice[5],1);assert.deepEqual(errors,[]);
   console.log('PASS An HTTP denial is honored. Removing the lesson cache retains local progress. Engine '+engine);
   await ctx.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.closeAllConnections();server.close()});
