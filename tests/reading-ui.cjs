/* Reader and language integration, including a real deflated EPUB fixture.
   Usage: node tests/reading-ui.cjs [path/to/edition.html] [--android] */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),zlib=require('node:zlib');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const target=process.argv[2]||path.join(__dirname,'../dist/index.html'),android=process.argv.includes('--android');
const source=fs.readFileSync(target,'utf8'),url=android?'https://appassets.androidplatform.net/':'https://wordbay.test/';
const key='wordbay.zh.study.v1';
function crc32(data){
 let crc=-1;
 for(const byte of data){crc^=byte;for(let n=0;n<8;n++)crc=crc>>>1^(crc&1?0xedb88320:0)}
 return (crc^-1)>>>0;
}
function epub(locked=false,external=false){
 const files={
 'mimetype':'application/epub+zip',
 'META-INF/container.xml':'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/pack.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
 'OPS/pack.opf':'<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Forest &amp; River</dc:title><dc:creator>K. Park</dc:creator></metadata><manifest><item href="body/two.xhtml" id="c2" media-type="application/xhtml+xml" /><item href="'+(external?'https://other.invalid/in.xhtml':'body/one.xhtml')+'" id="c1" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>',
 'OPS/body/two.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Two</title></head><body><section><h1>The Bridge</h1><p>I crossed the river.</p><p>We walked home together.</p></section></body></html>',
 'OPS/body/one.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>One</title></head><body><script>window.injected=100</script><h1>The Forest</h1><p>We took a <b>little</b> time.</p><img src="https://other.invalid/image"/><p>Green trees grew along the river bank.</p></body></html>'
 };
 const chunks=[],meta=[];let off=0;
 for(const [name,value] of Object.entries(files)){
  const raw=Buffer.from(value),p=Buffer.from(name),method=name==='mimetype'?0:8,c=method?zlib.deflateRawSync(raw):raw,flags=locked&&name.endsWith('xhtml')?1:0;
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(flags,6);h.writeUInt16LE(method,8);
  h.writeUInt32LE(crc32(raw),14);h.writeUInt32LE(c.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(p.length,26);
  const row=Buffer.alloc(46);row.writeUInt32LE(0x02014b50);row.writeUInt16LE(20,4);h.copy(row,6,4,30);row.writeUInt32LE(off,42);
  chunks.push(h,p,c);meta.push(row,p);off+=h.length+p.length+c.length;
 }
 const tail=Buffer.alloc(22);
 tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(meta.length/2,8);tail.writeUInt16LE(meta.length/2,10);
 tail.writeUInt32LE(Buffer.concat(meta).length,12);tail.writeUInt32LE(off,16);
 return Buffer.concat([...chunks,...meta,tail]);
}
const seen=[],errors=[],network=[],pass=m=>{seen.push(m);console.log('PASS',engine,m)};
const asBase64=bytes=>bytes.toString('base64');
(async()=>{
 assert.doesNotMatch(source,/collinsdictionary\.com|data-collins/i);
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined});
 try{
  const p=await b.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,locale:'zh-CN',colorScheme:'light',reducedMotion:'reduce'});
  p.setDefaultTimeout(95000);p.setDefaultNavigationTimeout(120000);
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  await p.route('**/*',r=>{
    const a=r.request().url();
    if(a===url)return r.fulfill({contentType:'text/html; charset=UTF-8',body:source});
    if(/^https?:/.test(a)&&!a.startsWith(url))network.push(a);
    return r.abort();
  });
  const db=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),lib=async()=>(await db()).reading;
  const act=(name,v,root='')=>p.locator(root+' [data-a="'+name+'"]'+(v!=null?'[data-p="'+v+'"]':'')).first().click();
  const modal=(name,v)=>act(name,v,'dialog[open]');
  const title=()=>p.locator('#panelTitle').textContent();
  const page=async name=>{await p.waitForSelector('main.'+name+'-page')};
  const token=w=>p.locator('.lit-token',{hasText:new RegExp('^'+w+'$')}).first().click();
  const open=id=>act('lit-open',id);
  const close=()=>modal('close');
  const attach=async (name,buffer,mimeType='text/plain')=>{
    if(android){
      await p.evaluate(({name,mimeType,base64})=>{window.nextBook={name,mimeType,base64}},{name,mimeType,base64:asBase64(buffer)});
      await modal('lit-file');
    }else await p.locator('#lit-file').setInputFiles({name,mimeType,buffer});
  };
  const checkEN=async tag=>{
    const out=await p.evaluate(()=>{
      const s=[document.title,document.body.innerText];
      for(const node of document.querySelectorAll('[placeholder],[title],[aria-label]'))s.push(...['placeholder','title','aria-label'].map(a=>node.getAttribute(a)||''));
      return s.join('\n').split('\n').filter(t=>/\p{Script=Han}/u.test(t)).slice(0,12);
    });
    assert.deepEqual(out,[],tag+' contains Chinese UI: '+out.join(' · '));
  };
  await p.goto(url);await page('home');
  if(android){
    await p.evaluate(()=>{const c=new MessageChannel();window.requests=[];
     c.port1.onmessage=e=>{
       const q=JSON.parse(e.data);window.requests.push(q.type);
       const send=v=>c.port1.postMessage(JSON.stringify(v));
       if(q.type==='pickBook'){
         const book=window.nextBook;
         if(!book){send({type:'bookCancel'});return}
         const {name,base64,mimeType}=book;
         for(let i=0;i<base64.length;i+=244)send({type:'bookPart',data:base64.slice(i,i+244)});
         send({type:'bookEnd',name,mime:mimeType,size:atob(base64).length});
       }
     };window.portForTest=c.port1;window.postMessage('wordbay-local-v2','*',[c.port2])});
    await p.waitForFunction(()=>window.WordbayHost.connected);
  }
  await act('nav','reading');await page('reading');assert.equal(await p.locator('.lit-tile').count(),9);
  await act('lit-search');await p.fill('#lit-find','Austen');assert.equal(await p.locator('.lit-tile').count(),1);
  await p.fill('#lit-find','');await act('lit-search');
  for(const id of ['aesop','alice','oz','wilde','garden','island','wild','holmes','pride']){
   await act('lit-detail',id,'.lit-grid');await modal('lit-open',id);await page('novel');
   assert.ok(await p.locator('.lit-token').count()>5);
   await act('lit-exit');await page('reading');
  }
  pass('all nine books, searchable offline shelf, navigation');
  await act('lit-detail','alice','.lit-grid');await modal('lit-open','alice');
  await p.locator('.lit-token').first().focus();
  await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement===document.querySelectorAll('.lit-token')[1]),true);
  await p.keyboard.press('Enter');await p.waitForSelector('.lit-gloss');await close();
  await token('bank');assert.match(await p.locator('.lit-gloss').innerText(),/河岸/);
  await modal('lit-save');assert.equal((await lib()).cards.length,1);
  await close();await act('lit-mark');await act('lit-design');const typeface=()=>p.locator('.lit-token').first().evaluate(s=>getComputedStyle(s).fontFamily);
  const initialFace=await typeface();await modal('lit-pref','face|sans');assert.notEqual(await typeface(),initialFace);await modal('lit-pref','face|serif');assert.equal(await typeface(),initialFace);
  await modal('lit-size','1');await modal('lit-pref','theme|paper');await modal('lit-pref','speed|0.9');assert.equal((await lib()).speed,.9);await close();
  assert.equal((await lib()).marks.length,1);assert.equal((await lib()).size,21);
  await p.evaluate(()=>{const v=document.querySelector('#lit-viewport');v.scrollTop=v.scrollHeight*.5});
  await act('lit-exit');await page('reading');
  assert.ok((await lib()).places.alice.scroll>0);
  await open('alice');assert.ok(await p.locator('#lit-viewport').evaluate(el=>el.scrollTop>1));
  await act('lit-next');await act('lit-prev');await act('lit-next');
  assert.equal((await lib()).places.alice.read.length,1);
  await act('lit-index');await modal('lit-index','alice|marks');await modal('lit-jump');assert.equal((await lib()).places.alice.page,0);
  await act('lit-index');await modal('lit-index','alice|find');await p.fill('#lit-search-text','Cheshire');await modal('lit-jump');
  assert.match(await p.locator('#lit-prose').innerText(),/Cheshire/i);
  await act('lit-exit');await page('reading');await act('lit-cards',null,'.lit-snapshot');await modal('lit-return');
  assert.equal((await lib()).places.alice.page,0);assert.equal(await p.locator('.returning').textContent(),'bank');
  await act('lit-exit');await page('reading');
  pass('context, glossary, settings, scroll, chapters, full text search, return to quote, no duplicate credit');
  await act('lit-quiz',null,'.lit-snapshot');await page('recollect');assert.doesNotMatch(await p.locator('.lit-cloze').innerText(),/\bbank\b/i);
  await p.fill('#lit-answer','BANK');await p.click('#lit-check');assert.ok(await p.locator('.lit-result.right').isVisible());
  const c=(await lib()).cards[0];assert.equal(c.level,1);assert.equal(c.due,c.last+1);
  await act('lit-next-note');await act('back');await page('reading');
  pass('typed cloze recall checks the original form and schedules the next review');
  await act('lit-import');await p.fill('#lit-title','My notes <img onerror="window.injected=1">');
  await p.fill('#lit-text','# First\nA little time is enough. Quazzlomit appears here.\n# Next\nAnother paragraph.');
  await p.click('#lit-submit');await p.waitForSelector('.lit-detail');
  assert.equal(await p.locator('.lit-detail img').count(),0);assert.equal((await lib()).books[0].chapters,2);
  await modal('lit-open');await token('little');await modal('lit-phrase');await modal('lit-save');await close();
  assert.equal((await lib()).cards[0].term,'A little');
  await token('Quazzlomit');await p.fill('#lit-zh','自定释义');await p.fill('#lit-def','a personal test word');await p.click('#lit-entry [type=submit]');await close();
  assert.equal((await lib()).cards[0].def,'a personal test word');
  await act('lit-mark');await act('lit-exit');await page('reading');
  const imported=(await lib()).books[0].id;
  await act('lit-detail',imported,'.lit-grid');await modal('lit-delete');await modal('lit-remove');
  assert.equal((await lib()).books.length,0);assert.equal((await lib()).cards[0].book,'');assert.equal((await lib()).marks.length,1);
  pass('pasted text, escaping, phrases, custom definitions and deletion with excerpt retention');
  await act('lit-import');await attach('Story.txt',Buffer.from('Chapter 1\nHe smiled.\nChapter 2\nHe waved.'));
  await p.waitForSelector('[data-a=lit-clear]');assert.equal(await p.inputValue('#lit-title'),'Story');await p.click('#lit-submit');await p.waitForSelector('.lit-detail');await close();
  for(const buffer of [epub(true),epub(false,true),Buffer.from('bad')]){
    await act('lit-import');await attach('Blocked.epub',buffer,'application/epub+zip');
    await p.waitForFunction(()=>document.querySelector('#lit-error')?.textContent.length);await close();
  }
  await act('lit-import');await attach('Story.epub',epub(),'application/epub+zip');await p.waitForSelector('[data-a=lit-clear]');
  assert.equal(await p.inputValue('#lit-title'),'Forest & River');assert.equal(await p.inputValue('#lit-author'),'K. Park');
  await p.click('#lit-submit');await p.waitForSelector('.lit-detail');await modal('lit-open');
  assert.match(await p.locator('#lit-prose').innerText(),/The Forest/);await act('lit-next');assert.match(await p.locator('#lit-prose').innerText(),/The Bridge/);
  assert.equal(await p.evaluate(()=>window.injected),undefined);await act('lit-exit');await page('reading');
  pass('TXT, real deflated EPUB in spine order, rejects encrypted, remote or broken packages');
  await act('settings');await p.locator('#english-only').check();await checkEN('settings');await modal('apply');await checkEN('reading');
  assert.equal((await db()).prefs.englishOnly,true);
  if(android)assert.ok(await p.evaluate(()=>window.requests.includes('englishOnly')&&window.requests.includes('pickBook')));
  const data=await db();
  await p.reload();await page('home');await checkEN('restart');
  assert.deepEqual((await db()).reading,data.reading);
  await act('nav','reading');await act('lit-detail','alice','.lit-grid');await modal('lit-open');await token('bank');
  assert.match(await p.locator('.lit-gloss').innerText(),/river/);await checkEN('reading glossary');await modal('lex-word');await checkEN('dictionary');await close();
  await act('lit-exit');await page('reading');await act('lit-cards',null,'.lit-snapshot');await checkEN('reading notes');await close();
  await act('lit-quiz',null,'.lit-snapshot');await checkEN('review');await act('lit-reveal');await checkEN('answer');
  await act('back');await page('reading');await act('settings');await p.locator('#english-only').uncheck();await modal('apply');
  assert.equal((await db()).prefs.englishOnly,false);assert.match(await p.locator('body').innerText(),/英文阅读/);
  assert.equal((await lib()).books.length,2);assert.equal((await lib()).cards.length,3);
  pass('persistent English-only mode, hidden captions, reading notes, dictionary and switch back');
  await act('lit-search');await p.fill('#lit-find','a little');
  await act('lit-examples');await p.waitForSelector('#lit-result-count[data-done=yes]');
  assert.ok(await p.locator('#lit-passages section').count()>=5);
  assert.ok(await p.locator('#lit-passages em').evaluateAll(x=>x.every(y=>y.textContent.toLowerCase()==='a little')));
  await modal('lit-jump');await page('novel');assert.equal((await p.locator('.returning').allTextContents()).join(' ').toLowerCase(),'a little');
  await act('lit-exit');await page('reading');await act('nav','home');await page('home');
  await act('lookup');await p.fill('#search','Dickon');await p.waitForSelector('.lit-dict-hit');
  assert.match(await p.locator('.lit-dict-hit').innerText(),/迪|狄|男孩/);
  await p.fill('#search','a little');await act('lex-word','a little');await modal('lit-examples');
  await p.waitForSelector('#lit-result-count[data-done=yes]');assert.ok(await p.locator('dialog .lit-bookmark').count()>6);await close();
  pass('cross-book phrase search, exact title and token anchors, glossary supplement in global dictionary');
  assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
  console.log(seen.length+' checks passed, no external network requests, no page errors');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
