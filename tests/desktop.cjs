/* Speech studio end-to-end test. Pass --runtime <python> --library <dir>
   --out <screens> [--render] to verify the local AI speech path. */
'use strict';
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const args=process.argv.slice(2);
const opt=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
const quick=args.includes('--fast'),run=args.includes('--render')||quick,dest=opt('--out');
if(dest)fs.mkdirSync(dest,{recursive:true});
const app=spawn(path.resolve(opt('--runtime')),['-B',path.resolve(__dirname,'../companion/studio.py'),'--library',path.resolve(opt('--library')),'--no-browser'],{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,PYTHONUTF8:'1'}});
const start=new Promise((ok,bad)=>{
 let s='',t=setTimeout(()=>bad(Error('startup timeout')),90000);
 app.on('error',bad);app.on('exit',code=>{clearTimeout(t);if(code)bad(Error('startup failed '+code))});
 app.stdout.on('data',d=>{s+=d;const m=s.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(t);ok(m[0])}});
 app.stderr.on('data',d=>{if(/error/i.test(String(d)))console.log('Engine diagnostic',String(d).slice(-160))});
});
(async()=>{
 const origin=await start;
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH,args:['--disable-gpu']});
 const p=await b.newPage({viewport:{width:1330,height:1020},acceptDownloads:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const shot=async name=>{if(dest)await p.screenshot({path:path.join(dest,name+'.png'),fullPage:true})};
 try{
  await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(origin)||/^(?:blob|data):/.test(u))return r.continue();errors.push('External request');return r.abort()});
  await p.goto(origin);
  assert.equal((await p.request.get(origin+'status')).status(),403);
  await p.click('#example');assert.match(await p.inputValue('#text'),/a little/);
  await p.click('#lang');assert.equal(await p.locator('html').getAttribute('lang'),'en');
  await p.setViewportSize({width:330,height:790});
  assert.equal(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
  await shot('mobile');await p.setViewportSize({width:1330,height:1020});
  await p.click('#lang');
  if(quick){await p.click('#fast');await p.locator('[value=Heart]').check();assert.equal(await p.innerText('#limit'),'9000')}
  else if(await p.isVisible('#express'))await p.click('#express');
  await p.fill('#text','Just a little more time would help.');await p.fill('#title','A Little Time');
  await p.click('#speed');assert.equal(await p.innerText('#speed'),'1.2×');
  if(quick){await p.fill('#text','I read a little every morning.\nI read this story last night.\nPlan A is to catch the train at nine.\nA little rain will not stop us.')}
  await shot('desktop');
  console.log('PASS local access, UI, narrow layout, language and input');
  if(run){
    await p.click('#create');await p.waitForSelector('#tracks .track');
    await shot('recording');
    await p.waitForFunction(()=>!document.querySelector('#book').disabled||/暂时无法合成|没有找到|显存不足/.test(document.querySelector('#message').textContent),null,{timeout:900000});
    assert.equal(await p.isEnabled('#book'),true,await p.innerText('#message'));
    await p.click('#play');await p.waitForFunction(()=>document.querySelector('#line').textContent.length>1);
    await p.waitForTimeout(350);await shot('recorded');
    for(const [b,ext]of [['book','wba'],['mp3','mp3'],['wav','wav']]){
       const download=p.waitForEvent('download');await p.click('#'+b);
       const file=await download;assert.ok(file.suggestedFilename().endsWith('.'+ext));
       if(dest){const name=path.join(dest,'trial.'+ext);await file.saveAs(name);assert.ok(fs.statSync(name).size>1000);if(b==='book')assert.equal(JSON.parse(fs.readFileSync(name,'utf8')).lines.map(x=>x.text).join('\n'),await p.inputValue('#text'))}
    }
    console.log('PASS browser, '+(quick?'Kokoro CPU':'Qwen')+', playback, WAV, MP3 and WBA export');
    if(quick){
      const take=async name=>{
        const v=p.waitForEvent('download');await p.click('#book');const f=await v;
        return JSON.parse(fs.readFileSync(await f.path(),'utf8'));
      };
      const original=await take('original');
      await p.locator('.track .edit').nth(1).click();
      await p.fill('#spoken','中文');await p.click('#apply-edit');
      assert.ok(await p.isVisible('#correct[open]'));await p.waitForFunction(()=>document.querySelector('#edit-error').textContent.length>1&&!document.querySelector('#apply-edit').disabled);
      await p.click('#reset-reading');assert.equal(await p.innerText('#edit-error'),'');
      assert.equal(await p.inputValue('#spoken'),original.lines[1].text);
      await p.fill('#spoken','');await p.click('#apply-edit');assert.ok((await p.innerText('#edit-error')).length);
      await p.fill('#spoken','I red this story last night.');assert.equal(await p.innerText('#edit-error'),'');
      assert.equal(await p.locator('#spoken').getAttribute('aria-invalid'),null);
      await shot('pronounce');
      await p.setViewportSize({width:330,height:724});await shot('pronounce-mobile');
      assert.ok(await p.locator('#correct').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
      await p.setViewportSize({width:1330,height:1020});await p.fill('#spoken','I read this story on Monday evening.');await p.click('#apply-edit');
      await p.waitForFunction(()=>!document.querySelector('#correct[open]')&&!document.querySelector('#book').disabled,null,{timeout:160000});
      const changed=await take('corrected');
      assert.ok(changed.lines[1].mp3!==original.lines[1].mp3);
      await p.locator('.track .edit').nth(1).click();assert.equal(await p.inputValue('#spoken'),'I read this story on Monday evening.');await p.keyboard.press('Escape');
      assert.equal(changed.lines[1].text,original.lines[1].text);
      assert.deepEqual(changed.lines[0],original.lines[0]);
      await p.locator('.track .edit').nth(1).click();await p.click('#revert');
      await p.waitForSelector('#correct',{state:'hidden'});const reverted=await take('restored');
      assert.deepEqual(reverted,original);
      console.log('PASS pronunciation changes only the selected audio, undo restores exact original WBA');
      await p.fill('#text','A little rain.\nQxzxttvvr at home.');await p.click('#create');
      await p.waitForSelector('.track.unclear',{timeout:60000});
      await shot('unfamiliar');await p.click('.track.unclear .edit');await p.fill('#spoken','Zoe at home.');await p.click('#apply-edit');
      await p.waitForSelector('#resume:visible',{timeout:90000});await shot('fixed');await p.click('#resume');
      await p.waitForSelector('#book:enabled',{timeout:180000});
      const fixed=await take('unknown');
      assert.equal(fixed.lines[1].text,'Qxzxttvvr at home.');
      console.log('PASS unfamiliar spelling resolved in-place and incomplete batch resumed');
    }
    await p.click('#clear');await p.waitForFunction(()=>!document.querySelector('#tracks').children.length);
  }
  await p.click('#quit');await p.waitForFunction(()=>!document.querySelector('header'));
  assert.deepEqual(errors,[]);console.log('PASS no remote calls, no page errors, clean shutdown');
 }catch(e){await shot('failure');await p.evaluate(()=>document.querySelector('#correct[open]')?.close()).catch(()=>{});await p.click('#quit',{timeout:2000}).catch(()=>{});throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>{if(app.exitCode===null)setTimeout(()=>{if(app.exitCode===null)app.kill()},2200)});
