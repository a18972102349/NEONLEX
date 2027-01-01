/* Shared offline browser fixture in cast-ui.cjs. Use --oz, --oz --all or
   --oz --complete [--realtime]. WebKit also exercises the silent path. */
'use strict';
const assert=require('node:assert/strict');
module.exports=async ({click,view,check,step,assertEnglish,n,wait,p,el,get,vx,tracks,cast,storage,en,log,row,start,engine,file,apk,args})=>{
 const audio=engine==='chromium',extra=args.includes('--all');
 const play=async (action,k,size,offset=0)=>{
    const before=await n();await click(action,k);await wait(before,'audio/mpeg');
    assert.equal(await p.evaluate(()=>vxBlob.size),size);
    if(offset){
      // The element releases its source at the end of a short phrase. Inspect
      // the start timestamp captured by 'playing' before the runner resumes.
      const actual=await p.evaluate(i=>vxEvents[i][3],before);
      assert.ok(actual>=offset-.03&&actual<offset+.35,action+' '+k+' began at '+actual+' expected '+offset);
    }
 };
 const intro=async (id='oz')=>{await click('cp-about',id);await view(id==='oz'?'.oz-intro':'.cp-cast')};
 const leave=async()=>{await click('lit-exit');await view('.ep-catalog')};
 const panel=async (selector,name)=>{await view(selector);await check(name);await assertEnglish()};
 const stored=async()=> (await storage()).stories;
 const lesson=cast.lessons[5];
 await click('close');await click('ep-jump','stories');await check('library');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.a),'ep-open');
 await click('ep-jump','classic');await check('classics');
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.a),'cp-about');
 await intro();await click('cp-menu');await panel('.oz-index','menu');assert.equal(await p.locator('.oz-slot').count(),6);
 await click('cp-oz-scene','1');await panel('.oz-lesson','list');assert.match(await get('.cp-panel'),/a little black dog/);
 await click('cp-oz-play','5');await panel('.sl-panel','line');
 await p.locator('details.sl-tip summary').click();await panel('.sl-other','contrast');
 assert.match(await get('.sl-tip'),/Plan A/);
 if(audio){
    await play('sl-focus',null,tracks[26][5],lesson.span[0]/1000);
    assert.match(await get('.sl-a'),/2\.4/);assert.match(await get('.sl-b'),/3\.7/);
    await check('loop');
    await play('cp-oz-compare','w3',vx.tracks.find(r=>r[0]==='w3')[5]);
 }
 await click('cp-oz-gap','5');await panel('#oz-answer','gap');
 assert.doesNotMatch(await get('.oz-line'),/little black dog/);
 if(audio){
    await play('cp-oz-whole','5',tracks[26][5]);
    await play('cp-oz-clip','5',tracks[26][5],2.445);
    await p.waitForFunction(()=>vxPlayer.paused||vxPlayer.ended,null,{timeout:3500});
    assert.ok(await p.evaluate(()=>vxPlayer.currentTime<4.08));
 }
 const fill=async(text)=>{await p.locator('#oz-answer').fill(text);await p.locator('#oz-answer').press('Enter')};
 await fill('');assert.ok((await get('#oz-feedback')).length);assert.ok(!(await stored())?.ozPractice[5]);
 await fill('a little brown dog');await check('hint');await assertEnglish();assert.match(await get('#oz-feedback'),/3/);
 await fill('a little dog');assert.equal((await stored()).ozPractice[5],2);
 await fill('   A   LITTLE BLACK dog! ');await panel('#oz-answer[readonly]','correct');assert.equal((await stored()).ozPractice[5],1);
 assert.equal((await stored()).saved.filter(x=>x.focus==='a little black dog'&&x.missed&&x.bid==='oz').length,1);
 await click('cp-oz-gap','6');await click('cp-oz-reveal','6');assert.equal((await stored()).ozPractice[6],2);await assertEnglish();
 await click('cp-oz-scene','2');await click('cp-oz-scene','1');await panel('.oz-type .ico-Check','recalled');
 await click('cp-menu');await click('cp-about','oz','dialog[open]');await click('cp-oz-list');await view('.oz-lesson');assert.match(await get('.oz-head'),/01/);
 if(extra){
   for(const [j,item]of cast.lessons.entries()){
     await click('cp-oz-gap',j);await view('#oz-answer');await assertEnglish();
     if(audio)await play('cp-oz-clip',j,tracks[item.at][5],item.span[0]/1000);
     await fill(item.target[0]);assert.equal((await stored()).ozPractice[j],1);
   }
   await click('cp-oz-scene','5');await click('cp-oz-scene','0');await check('recalled-all');
 }
 await click('close');await intro();
 assert.match(await get('.oz-link'),extra?/18 \/ 18/:/1 \/ 18/);
 log('Six scenes, listening contrast, precise loop, spelling hints, reveal, independent recall and notebook');
 await click('cp-quiz');await panel('.cp-task','quiz');
 for(const [i,item]of cast.questions.entries()){
   const chosen=i?(item.key):(item.key+2)%3;
   await click('cp-answer',i+'|'+chosen);await view('.cp-evidence');await assertEnglish();
   if(i===0){
     await check('evidence');assert.ok((await stored()).saved.some(x=>x.focus==='by wagon'&&x.missed&&x.bid==='oz'));
     if(audio)await play('cp-evidence','0',tracks[item.evidence[0]][5]);
     await click('close');await intro('pride');await click('cp-quiz');await click('cp-answer','0|1');await click('cp-next','0');await click('close');
     if(!file&&!apk){await p.reload();await view('.hero');await click('ep-list');await view('.ep-catalog')}
     const state=await stored();
     assert.equal(state.chapter.at,1);assert.equal(state.cyclone.at,0);
     assert.deepEqual(state.chapter.answers,[1]);assert.deepEqual(state.cyclone.answers,[chosen]);assert.equal(state.ozPractice[5],1);
     await intro();await click('cp-quiz');await view('.cp-evidence');
   }
   await click('cp-next',String(i));
 }
 await panel('.cp-wrapup','result');assert.match(await get('.cp-wrapup'),/5 \/ 6/);
 await click('cp-again');await view('.cp-task');assert.equal((await stored()).cyclone.first,5);assert.equal((await stored()).chapter.first,null);
 await click('close');await intro('pride');await click('cp-quiz');assert.match(await get('#panelTitle'),/2 \/ 6/);await click('close');
 log('Independent chapter scores, review and reload');
 if(!audio)return;
 await intro();await click('cp-menu');let ai=await n();await click('cp-pick','29');await wait(ai,'audio/mpeg');await row(29);
 ai=await n();await click('narr-next');await wait(ai,'audio/mpeg');await row(30);await click('narr-hold');await check('scene');await leave();
 await intro('pride');await click('cp-menu');ai=await n();await click('cp-pick','15');await wait(ai,'audio/mpeg');
 assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(v=>v[0]==='austen-15')[5]);await click('narr-hold');await leave();
 if(!file&&!apk){await p.reload();await view('.hero');await click('ep-list');await view('.ep-catalog')}
 const saved=await stored();
 assert.equal(await p.locator('.ep-classics .cp-status').count(),2);await click('ep-jump','classic');await check('positions');
 assert.ok(['pride','oz'].every(b=>saved.places.some(v=>v.bid===b+'-chapter-1')));
 await intro();await panel('.oz-intro','resume');await start('resume');await row(30);await click('lit-listen');
 await p.locator('.lit-token',{hasText:/^grayer$/i}).first().click();await panel('dialog[open]','context');
 assert.match(await get('dialog[open]'),en?/more gray/i:/更灰暗的/);
 await click('close');await leave();await intro('pride');await start('resume');
 assert.equal(await p.evaluate(()=>vxBlob.size),vx.tracks.find(v=>v[0]==='austen-15')[5]);await leave();
 const q=saved.saved.find(v=>v.focus==='a little black dog');
 await click('ep-book');await view('.ep-book-row');await play('ep-play-saved',q.id,tracks[26][5]);await check('notebook');
 await click('ep-origin',q.id);await view('.lit-token.returning');
 await p.locator('.lit-token',{hasText:/^dog$/i}).first().click();await panel('dialog[open]','phrase');
 assert.match(await get('.lit-related'),/a little black dog/i);await click('lit-phrase');await panel('.lit-word-panel','group');
 assert.match(await get('dialog[open]'),en?/a small dog with black fur/i:/一只小黑狗/);
 await play('lit-excerpt','part',tracks[26][5],2.445);
 await play('lit-excerpt','line',tracks[26][5]);ai=await n();await wait(ai,'audio/mpeg');
 assert.equal(await p.evaluate(()=>vxBlob.size),tracks[27][5]);
 await click('lit-save');await click('sl-book');await view('.sl-panel');await assertEnglish();await click('close');
 await click('lit-note-list');await panel('.lit-note','saved-quote');
 await play('lit-saved-voice','0',tracks[26][5]);ai=await n();await p.evaluate(()=>{vxPlayer.currentTime=vxPlayer.duration-.13});await wait(ai,'audio/mpeg');
 assert.equal(await p.evaluate(()=>vxBlob.size),tracks[27][5]);
 log('Two original chapter recordings and independent positions, precise phrase playback from the reading room, definitions in context');
};
