/* Viewport, typography and clipping regression checks for both browser engines. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium',pw=require('playwright')[engine];
const target=process.argv[2]||path.resolve(__dirname,'../dist/index.html'),source=fs.readFileSync(target,'utf8');
const widths=[[320,568],[360,740],[390,844],[430,932],[740,390],[768,1024],[820,1180],[1024,768],[1440,900]];
const url='https://wordbay.test/',issues=[],errors=[];
let count=0;
(async()=>{
 const b=await pw.launch({headless:true,executablePath:engine==='chromium'?process.env.BROWSER_PATH:undefined});
 try{
   const p=await b.newPage({viewport:{width:390,height:844},colorScheme:'dark',isMobile:true,hasTouch:true,locale:'zh-CN',reducedMotion:'reduce'});
   p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',r=>r.request().url()===url?r.fulfill({body:source,contentType:'text/html; charset=UTF-8'}):r.abort());
   await p.goto(url);await p.waitForSelector('.hero');
   const caseAt=async label=>{
     for(const [width,height] of widths){
       await p.setViewportSize({width,height});
       const problems=await p.evaluate(async()=>{
         await document.fonts.ready;
         const result=[],box=document.querySelector('dialog[open]')||document.querySelector('#screen');
         if(document.documentElement.scrollWidth>innerWidth+1)result.push('document');
         const list=box.querySelectorAll('button,.cl-link,.sheet-scroll,h1,h2,.surface,.bk-feedback,.study-card,.bk-forms,.bk-grid,.bk-heading,.bk-alt-sound,.bk-word,.bk-tag,.bk-preview,.bk-tile-copy,.bk-plan-head,.bk-dashboard,.bk-info-row,.bk-summary,.bk-daystats,.bk-toolbox,.bk-word-detail,.bk-mode,.bk-term-head,.cl-row');
         for(const node of list){
           if(node.clientWidth&&node.scrollWidth>node.clientWidth+3)result.push(node.className+' ('+node.clientWidth+'/'+node.scrollWidth+') '+node.innerText.slice(0,22));
         }
         return result;
       });
       count++;
       if(problems.length){issues.push([label,width,problems]);if(issues.length<72)console.log('CLIP',label,width,problems.join(' | '))}
     }
     await p.setViewportSize({width:390,height:844});
   };
   const act=(a,v)=>p.locator('[data-a="'+a+'"]'+(v==null?'':'[data-p="'+v+'"]')).first().click();
   await act('bk-mode','book');await caseAt('shelf');
   await act('bk-plan','tem8');await act('bk-pref','goal|100');await caseAt('plan-100');
   await act('bk-confirm');await caseAt('home');
   await act('bk-start');await caseAt('recall');await act('bk-options');await caseAt('choices');
   await act('bk-answer','nuance');await caseAt('feedback');await act('bk-next');await act('bk-fuzzy');await caseAt('cue');
   await act('bk-leave');await p.waitForSelector('.bk-dashboard');await caseAt('paused');
   await act('bk-view','tem8');await caseAt('volume');await act('bk-quiz-group');await caseAt('drill menu');await act('close');
   await act('bk-kind','weak');await caseAt('empty list');await act('nav','home');await act('bk-dict');await caseAt('dictionary');
   await p.fill('#bk-search','enviroment');await caseAt('suggestions');await p.fill('#bk-search','almost');await act('bk-word','almost');await caseAt('contrast');
   await act('bk-practice');await p.fill('#bk-input','nearly');await act('bk-submit');await caseAt('alternative');await act('bk-leave');await p.waitForSelector('.browse-page');
   await p.fill('#bk-search','record');await caseAt('lookup');await act('bk-word','record');await caseAt('second pronunciation');await act('close');
   await p.fill('#bk-search','electromagnetic');await act('bk-word','electromagnetic');await caseAt('long word');
   await act('bk-practice');await act('bk-hint');await caseAt('spell');
   await p.fill('#bk-input','re'.repeat(29));await act('bk-submit');await caseAt('diff');
   await act('bk-next');await p.fill('#bk-input','electromagnetic');await act('bk-submit');await act('bk-next');await caseAt('recap');
   await act('bk-leave');await p.waitForSelector('.browse-page');await act('nav','progress');await caseAt('progress');
   await act('nav','books');await caseAt('selected');
   console.log(engine,count+' layout checks performed, '+issues.length+' issues, '+errors.length+' JS errors');
   assert.deepEqual(errors,[]);assert.equal(issues.length,0);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
