/* The lesson player only uses the recorded performance for its own script.
   Sentence practice and the notebook also accept a source in a reader book. */
let epID='',epStage='play',epQuestion=0,epRepeat=false,epStream=null,epSeenEnd=false,epRun=null;
const epState=()=>state.stories;
const epFind=id=>STORIES.find(e=>e.id===id);
const epLive=()=>epFind(epID)||EPS.pick(epState(),STORIES);
const epProg=e=>EPS.page(epState(),e);
const epLog=e=>epState().log[e.id]||EPS.base();
const epTotal=e=>Math.round(e.lines.reduce((n,x)=>n+(vxById.get(x.id)?.duration||0),0));
const epNow=()=>EPS.due(epState(),today());
const epNumber=n=>String(n+1).padStart(2,'0');
const epInfo=e=>esc(e.level)+' · '+epTotal(e)+L(' 秒',' s');
const epTitle=e=>'<span lang="en">'+esc(e.title)+'</span>';
const epMode=()=>englishMode&&epState().mode==='both'?'text':epState().mode;
const epButton=(action,icon,label,k='',style='')=>button('ep-'+action,(icon?ico(icon,17):'')+label,style,k);
const epRates=[.7,.85,1,1.15,1.3];
const epNextRate=v=>epRates[(epRates.indexOf(v)+1)%epRates.length];
const epArt=i=>'<span class="ep-art" aria-hidden="true" style="--x:'+(i%3)+';--y:'+Math.floor(i/3)+'"></span>';
const epSavedButton=(q,code,full=false)=>{
 const v=EPS.saved(epState(),q);
 return button('ep-save',ico(v?'BookmarkCheck':'Bookmark',18)+(full?(v?L('已存入复听本','Saved'):L('存入复听本','Save line')):''),'ep-save'+(full?' full':''),code,v?L('从复听本移除','Remove saved line'):L('存入复听本','Save line'),A(!!v));
};
function epHeader(title,end='',action='back'){
 return '<header class="ep-head">'+iconB(action,'ChevronLeft',L('返回','Back'))+'<h1>'+title+'</h1>'+(end||'<i></i>')+'</header>';
}
function epLaunch(shelf=false){
 const e=EPS.pick(epState(),STORIES),i=STORIES.indexOf(e),n=epNow().length;
 const play=button('ep-open',epArt(i)+'<span class="ep-entry-copy"><small>'+L('每日听读','Daily listening')+' · '+epInfo(e)+'</small><b>'+epTitle(e)+'</b></span>'+ico('CirclePlay',23),'ep-feature',e.id);
 return '<div class="ep-entry'+(shelf?' ep-on-shelf':'')+'">'+play+button('ep-list',ico('ListMusic',19)+'<span>'+L('全部','All')+' '+(STORIES.length+cpLibrary.size)+'</span>','ep-all','',L('听读目录','All stories and chapters'))+
  (n?button('ep-book',ico('NotebookTabs',16)+L(n+' 句待复听',n+' to review')+ico('ChevronRight',15),'ep-due-link'):'')+'</div>';
}
function epShelf(){
 const s=epState(),n=epNow().length,done=STORIES.filter(e=>EPS.complete(s.log[e.id],e)).length;
 return epHeader(L('听读目录','Listening library'),iconB('ep-book','NotebookTabs',L('打开复听本','Open listening notebook'))) +
 '<div class="ep-content"><section class="ep-belt"><div><small>'+L('每日听读','Daily listening')+' · 01</small><h2>'+L('七个小故事','Seven stories')+'</h2><p>'+L('听完整篇，再答三题。','Hear each line. Answer three questions.')+'</p><div class="ep-pips" role="img" aria-label="'+done+' / 7">'+STORIES.map(e=>'<i class="'+(EPS.complete(s.log[e.id],e)?'fill':'')+'"></i>').join('')+'<b>'+done+' / 7</b></div></div>'+epArt(7)+'</section>'+
 '<div class="ep-links">'+
 button('ep-jump',ico('Headphones',19)+'<span><b>'+L('有声原著','Classics')+'</b><small>'+L('2 个完整章节','2 chapters')+'</small></span>'+ico('ChevronDown',15),'ep-shortcut','classic')+
 button('ep-book',ico('NotebookTabs',19)+'<span><b>'+L('复听本','Notebook')+'</b><small>'+(n?L('今天复听 '+n+' 句',n+' due today'):L('已存 '+s.saved.length+' 句',s.saved.length+' saved'))+'</small></span>'+ico('ChevronRight',15),'ep-shortcut')+'</div>'+
 '<div class="ep-catalog">'+STORIES.map((e,i)=>{
   const p=epLog(e),done=EPS.complete(p,e),count=EPS.count(p,e),label=done?L('已完成','Done'):count?L('已听 ','Heard ')+count+'/'+e.lines.length:epTotal(e)+L(' 秒',' s');
   return button('ep-open',epArt(i)+'<span><small>'+epNumber(i)+'　'+esc(e.level)+' · '+label+'</small><b>'+epTitle(e)+'</b>'+L('<span>'+esc(e.zh)+'</span>','')+'</span>'+ico(done?'CircleCheck':'CirclePlay',21),'ep-item'+(done?' done':''),e.id);
 }).join('')+'</div><section class="ep-chapters"><header><h2>'+L('有声原著','Narrated classics')+'</h2>'+button('ep-jump',L('回到短篇','Stories')+ico('ChevronUp',16),'text-btn','stories')+'</header>'+
 '<div class="ep-catalog ep-classics">'+cpLink()+cpLink(false,'oz')+'</div></section><p class="ep-note">'+L('分级为阅读难度建议，可自由选篇。语音由 Qwen3-TTS 合成。','Choose any level. Difficulty levels are estimates. Narration by Qwen3-TTS.')+'</p></div>';
}
function epTokens(t,i){
 let z='',from=0;
 for(const m of t.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)){
   z+=esc(t.slice(from,m.index))+button('ep-word',esc(m[0]),'ep-token'+(m[0].length<3?' ep-short-'+m[0].length:''),i+'|'+m.index);
   from=m.index+m[0].length;
 }
 return z+esc(t.slice(from));
}
function epLines(e){
 const p=epProg(e),mode=epMode();
 if(mode==='blind')return '<div class="ep-blind">'+epArt(STORIES.indexOf(e))+'<strong>'+L('先听一遍，再看原文','Listen first. Read when ready.')+'</strong><div class="ep-slots">'+e.lines.map((_,i)=>button('ep-line',String(i+1),'ep-slot',i,L('第 '+(i+1)+' 句','Line '+(i+1)),'data-epline="'+i+'"')).join('')+'</div></div>';
 return e.lines.map((x,i)=>'<article class="ep-sentence'+(i===p.at?' selected':'')+'" data-epline="'+i+'">'+
 button('ep-line',epNumber(i),'ep-track',i,L('从第 '+(i+1)+' 句播放','Listen from line '+(i+1)))+
 '<div><p class="ep-en" lang="en">'+epTokens(x.en,i)+'</p>'+(mode==='both'?'<p class="ep-cn">'+esc(x.cn)+'</p>':'')+'</div></article>').join('');
}
function epModes(){
 const modes=[['blind',L('盲听','Listen')],['text',L('原文','Transcript')]];
 if(!englishMode)modes.push(['both','双语']);
 return modes.map(([k,title])=>button('ep-mode',title,'',k,'',A(k===epMode()))).join('');
}
function epPlayer(){
 const e=epLive(),i=STORIES.indexOf(e),p=epProg(e);
 if(epStage==='questions')return epQuiz(e,p);
 if(epStage==='result')return epResult(e,p);
 const ctrl=(k,label)=>button('ep-'+k,'','ep-'+k,'',label);
 const quizLabel=p.finished?L('看结果','Results'):p.answers.length?L('继续答题','Continue quiz'):L('测一测','Quiz');
 return '<div class="ep-frame">'+epHeader(L('每日听读','Daily listening')+'　'+epNumber(i)+' / 07',iconB('ep-list','ListMusic',L('短篇目录','Stories'))) +
 '<div class="ep-stage"><div class="ep-intro">'+epArt(i)+'<div><small>'+epInfo(e)+' · AI · '+esc(e.voice)+'</small><h2>'+epTitle(e)+'</h2><p>'+esc(e.prompt[englishMode?0:1])+'</p></div></div>'+
 '<div class="ep-body"><div class="ep-settings"><div class="ep-segments" role="group" aria-label="'+L('原文显示','Transcript display')+'">'+epModes()+'</div>'+
 '<span id="ep-count"></span></div><div class="ep-lines" tabindex="0" role="region" aria-label="'+L('听读内容','Lesson')+'">'+epLines(e)+'</div></div></div>'+
 '<div class="ep-dock"><div class="ep-time"><i></i></div><div class="ep-tools">'+ctrl('rate',L('语速','Speed'))+ctrl('prev',L('上一句','Previous line'))+ctrl('play',L('播放','Play'))+ctrl('next',L('下一句','Next line'))+ctrl('loop',L('单句循环','Repeat line'))+'</div>'+
 '<div class="ep-steps"><span id="ep-star"></span>'+epButton('lab','AudioLines',L('练这句','Practise'),'','soft-btn')+epButton('quiz','ListChecks',quizLabel,'','primary')+'</div></div></div>';
}
function epMount(){
 if(route==='story'&&epStage==='play')epPaint(true);
}
function epPaint(follow=false,fraction){
 const deck=$('.ep-frame');if(!deck)return;
 const e=epLive(),p=epProg(e),s=epStream,idx=p.at;
 const on=!!s&&!s.paused;
 const action=k=>deck.querySelector('[data-a="ep-'+k+'"]');
 const set=(k,html,label,active)=>{
   const el=action(k);if(el.innerHTML!==html)el.innerHTML=html;
   if(label){el.title=label;el.setAttribute('aria-label',label)}
   if(active!==undefined)el.setAttribute('aria-pressed',String(active));
 };
 set('play',ico(on?'Pause':'Play',25),on?L('暂停','Pause'):epSeenEnd?L('从头再听','Play from start'):L('播放','Play'));
 set('prev',ico('ChevronLeft',23));set('next',ico('ChevronRight',23));
 action('prev').disabled=idx===0;action('next').disabled=idx===e.lines.length-1;
 set('loop',ico('Repeat2',20),null,epRepeat);
 set('rate',epState().rate+'×',L('语速 ','Speed ')+epState().rate+'×');
 $('#ep-count').textContent=epSeenEnd?L('播放完毕','Ended'):s?.waiting?L('准备中','Loading'):(idx+1)+' / '+e.lines.length;
 const v=$('#ep-star'),id=idx+'|'+!!EPS.saved(epState(),EPS.line(e,idx));
 if(v.dataset.ref!==id){v.dataset.ref=id;v.innerHTML=epSavedButton(EPS.line(e,idx),'active')}
 const box=$('.ep-lines');
 for(const row of box.querySelectorAll('[data-epline]')){
   const k=Number(row.dataset.epline);
   row.classList.toggle('selected',k===idx);row.classList.toggle('ep-playing',k===idx&&!!s);
   row.classList.toggle('heard',EPS.heard(p,k));
   if(k===idx){
     row.setAttribute('aria-current','true');
     if(follow&&epMode()!=='blind'){
       const a=row.getBoundingClientRect(),b=box.getBoundingClientRect();
       if(a.top<b.top||a.bottom>b.bottom)box.scrollTop+=a.top-b.top-Math.max(0,Math.floor((b.height-a.height)*.3));
     }
   }else row.removeAttribute('aria-current');
 }
 if(fraction!==undefined)epProgress(fraction);
}
function epProgress(fraction){
 const bar=$('.ep-time i');if(!bar)return;
 const e=epLive(),i=epProg(e).at;
 bar.style.width=((i+fraction)*100/e.lines.length).toFixed(2)+'%';
}
const epUnavailable=error=>toast(error?.message==='decoder'?L('当前浏览器无法播放音频，请用系统浏览器或安卓安装版打开。','Audio playback failed. Try your device’s browser or the Android app.'):L('这段配音还没准备好。请联网打开一次，或使用离线版。','Audio unavailable. Connect once or try the offline edition.'));
function epJump(at){
 const e=epLive(),p=epProg(e);
 if(!e.lines[at])return;
 media.stop();
 epSeenEnd=false;p.at=at;persist();
 const h=epStream={paused:false,waiting:true};epPaint(true,0);
 const active=()=>epStream===h&&route==='story'&&epStage==='play';
 const heard=i=>{if(!EPS.heard(p,i)){p.heard|=1<<i;persist()}};
 const play=$('[data-a="ep-play"]');
 media.play(e.lines.slice(at).map(x=>x.en),play,epState().rate,(i,mode)=>{
   if(!active()||i<0)return;
   h.waiting=false;
   if(p.at!==at+i){p.at=at+i;persist()}
   epPaint(true,0);
 },0,'',false,{
   studio:true,natural:true,studioOnly:true,clipOnly:true,
   nextIndex:i=>epRepeat?i:i+1,
   pauseAfter(i){heard(at+i);if(active())epPaint(false,1);return epRepeat?600:325},
   progress(f){if(active())epProgress(f)},
   cancel(){if(active()){epStream=null;epPaint()}},
   done(){
     if(!active())return;
     heard(e.lines.length-1);epStream=null;epSeenEnd=true;epPaint(false,1);
   },onFail:epUnavailable
 });
 if(!media.active&&active()){epStream=null;epPaint()}
}
function epPause(){
 const s=epStream;if(!s){epJump(epSeenEnd?0:epProg(epLive()).at);return}
 if(media.hold(!s.paused)){s.paused=!s.paused;epPaint();return}
 media.stop();epPaint();
}
// Keep the short words around a tap. The article “a” should be heard in a
// natural group, never re-synthesised as the letter name for this control.
function epGroup(q,start,clip=null){
 const words=[...q.text.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)];
 const i=words.findIndex(m=>m.index===start);if(i<0)return null;
 const word=words[i][0].toLowerCase(),hit=clip||vxHit(q.text,true);
 if(!hit)return null;
 const special=ozSpan(hit,q.text,start);if(special)return special;
 if(q.focus.includes(' ')&&start>=q.start&&start<q.start+q.focus.length){
   const range=slFocus({q,hit,duration:hit.duration});
   if(range)return {text:q.focus,hit,range};
 }
 let lo=i,hi=i;
 const connects=j=>j>=0&&j+1<words.length&&/^\s+$/.test(q.text.slice(words[j].index+words[j][0].length,words[j+1].index));
 if(!/^(a|an|the|of|for|into|by|at|to|and|on)$/.test(word)&&connects(lo-1))lo--;
 while(hi-lo<2&&connects(hi))hi++;
 while(hi-lo<2&&connects(lo-1))lo--;
 const startAt=words[lo].index,end=words[hi].index+words[hi][0].length,part=q.text.slice(startAt,end);
 const range=slFocus({q:{text:q.text,focus:part,start:startAt},hit,duration:hit.duration});
 return range?{text:part,hit,range}:null;
}
function epPreview(code,el){
 if(modal!=='ep-gloss')return;
 const [i,start]=code.split('|').map(Number);
 const q=EPS.line(epLive(),i),group=epGroup(q,start);
 if(!group)return;
 const [from,to]=group.range;
 media.play(q.text,el,Math.min(1,epState().rate),null,0,'',false,{
   initial:()=>from,until:to,natural:true,studio:true,studioOnly:true,clipOnly:true,onFail:epUnavailable
 });
}
function epWord(param,el){
 const e=epLive(),[i,o]=param.split('|').map(Number),row=e.lines[i],term=el.textContent;
 if(!row||row.en.slice(o,o+term.length)!==term)return;
 media.stop();const p=epProg(e);p.at=i;epSeenEnd=false;persist();epPaint(false,0);
 const value=RL.lookup(term,row.en,o,e.id),gloss=row.gloss?.[term.toLowerCase()];
 const item=gloss?{...value,pos:gloss[0],zh:gloss[1],def:gloss[2],ipa:gloss[3]||'',sound:gloss[4]||term}:value;
 const q=EPS.line(e,i),t=q.focus,has=q.start<=o&&q.start+t.length>=o+term.length&&t!==term;
 const alt=has?'<div class="ep-target"><b lang="en">'+esc(t)+'</b>'+litMeaning(q)+'</div>':'';
 const group=epGroup(q,o),article=/^(a|an)$/i.test(term);
 if(article&&item){item.zh=L('不定冠词，在这里弱读','');item.ipa=term.toLowerCase()==='a'?'ə':'ən';item.def='An unstressed article before a singular noun.'}
 const word=article&&group?iconB('ep-preview','Volume2',L('听句中的弱读','Hear the weak form'),param,'sound'):litSound(item?.sound||term,L('朗读单词','Play word'));
 const sample=group?button('ep-preview',ico('AudioLines',17)+'<span>'+L('听连读','In context')+' · <b lang="en">'+esc(group.text)+'</b></span>','ep-snippet',param):'';
 const more=item?.main&&localKey(item.main)?button('lex-word',L('查完整词条','Full entry')+ico('ChevronRight',15),'text-btn',item.main):'';
 const saveWord=item?.main&&BK.valid(item.main)?bkStar(item.main):'';

 sheet('ep-gloss',L('随听查词','In this line'),'<div class="lit-entry"><div class="lit-word"><h2 lang="en">'+esc(term)+'</h2><div class="ep-word-tools">'+saveWord+word+'</div></div>'+
 '<div class="lit-word-meta"><i>'+esc(item?.pos||'')+'</i>'+(item?.ipa?'<span>/'+esc(item.ipa)+'/</span>':'')+'</div>'+litMeaning(item)+alt+
 '<div class="ep-quote"><p lang="en">'+epQuote({...q,focus:term,start:o},false)+'</p>'+L('<small>'+esc(row.cn)+'</small>','')+sample+'</div>'+
 '<div class="ep-actions">'+epSavedButton(q,'gloss',true)+epButton('lab','AudioLines',L('精听这句','Practise'),'','primary')+'</div>'+more+'</div>','lit-dialog ep-dialog');
}

const epPair=(q,n)=>'<span lang="en">'+esc(q[n])+'</span>'+L('<small>'+esc(q[n+1])+'</small>','');
function epQuote(q,hidden=true){
 return esc(q.text.slice(0,q.start))+(hidden?'<span class="ep-blank" aria-label="'+L('待填词语','Missing words')+'">____</span>':'<mark>'+esc(q.focus)+'</mark>')+esc(q.text.slice(q.start+q.focus.length));
}
function epAudio(q,el){
 const chapter=cpSavedTrack(q);
 if(chapter)return media.play(q.text,el,epState().rate,null,0,'',false,{custom:()=>chapter,natural:true,studioOnly:true,clipOnly:true,onFail:epUnavailable});
 const book=q.bid&&litBook(q.bid),custom=book?WB_AUDIO_BOOK.clip(book,q.index,q.text):null;
 if(q.sid)return media.play(q.text,el,epState().rate,null,0,'',false,{natural:true,studio:true,studioOnly:true,clipOnly:true,onFail:epUnavailable});
 litPlay(el,[{text:q.text}],null,{custom:()=>custom});
}
function epInput(code){
 return '<form id="ep-fill"><input type="text" class="ep-write" id="ep-answer" name="answer" maxlength="100" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the missing words…" aria-label="'+L('填写缺少的英文','Fill in the gap')+'"><div class="ep-actions">'+
 epButton(code+'-reveal','',L('看答案','Reveal'),'','text-btn')+epButton(code+'-check','Check',L('核对','Check'),'','primary')+'</div></form>';
}
function epQuiz(e,p){
 const j=epQuestion,q=e.quiz[j],item=EPS.line(e,q?q[0]:e.gap),choice=p.answers[j],graded=choice!==undefined;
 const right=choice===0;
 const back=epHeader(L('听后小测','Quick quiz')+'　'+(j+1)+' / 3',iconB('ep-read','BookOpen',L('回到原文','Read again')),'ep-read');
 // Rotate the correct position between lessons and attempts without reshuffling on reload.
 const pos=(STORIES.indexOf(e)*2+p.round+j+1)%3;
 const order=[0,1,2].map((_,k)=>(k+3-pos)%3);
 const prompt=q?'<h2>'+epPair(q,1)+'</h2><div class="ep-options">'+order.map((x,i)=>{
   const state=graded?(x===0?' right':choice===x?' wrong':''):'';
   const icon=graded&&(choice===x||x===0)?ico(x===0?'Check':'X',16):'ABC'[i];
   return button('ep-answer','<b>'+icon+'</b><span>'+epPair(q,3+x*2)+'</span>','ep-option'+state,x,'',graded?'disabled':'');
 }).join('')+'</div>':
 '<h2>'+L('听原句，补全空缺','Listen and fill in the gap')+'</h2><p lang="en" class="ep-example">'+epQuote(item,!graded)+'</p>'+
 epButton('evidence','Volume2',L('听原句','Listen'),'','soft-btn')+(graded?'':epInput('fill'));
 const feedback=graded?'<section role="status" class="ep-feedback'+(right?'':' missed')+'"><h3>'+ico(right?'CircleCheck':'NotebookTabs',19)+(right?L('答对了','Correct'):L('已加入复听本','Saved for review'))+'</h3>'+
 (q?'<div class="ep-source"><p lang="en">'+esc(item.text)+'</p>'+iconB('ep-evidence','Volume2',L('听原句','Play evidence'))+'</div>'+L('<small>'+esc(e.lines[item.i].cn)+'</small>','')+'<div class="ep-reason">'+epPair(q,9)+'</div>':
 '<b lang="en">'+esc(item.focus)+'</b>'+litMeaning(item))+'</section>'+
 '<div class="ep-actions">'+epButton('evidence-lab','AudioLines',L('练这句','Practise'),'','soft-btn')+epButton('advance','',j===2?L('看结果','Results'):L('下一题','Next'),'','primary')+'</div>':'';
 return back+'<div class="ep-content ep-narrow"><section class="ep-card"><small>'+epTitle(e)+'</small>'+prompt+feedback+'</section></div>';
}
function epChoose(choice){
 const e=epLive();
 if(epStage!=='questions'||!EPS.respond(epState(),e,epQuestion,choice,today()))return;
 media.stop();persist();render();
 const out=$('.ep-feedback');if(out)out.scrollIntoView({block:'nearest'});
 const x=$('[data-a="ep-advance"]');if(x){x.focus({preventScroll:true});x.scrollIntoView({block:'nearest'})}
}
function epResult(e,p){
 const n=EPS.result(p),seen=EPS.count(p,e),index=STORIES.indexOf(e);
 const rem=STORIES.slice(index+1).concat(STORIES.slice(0,index)).find(x=>!EPS.complete(epLog(x),x));
 const finish=seen===e.lines.length;
 return epHeader(L('听读回顾','Story recap'),iconB('ep-list','ListMusic',L('短篇目录','All stories')),'ep-read')+
 '<div class="ep-content ep-narrow"><section class="ep-card ep-result">'+epArt(index)+'<h2>'+epTitle(e)+'</h2>'+
 '<div class="ep-grades"><div><b>'+seen+' / '+e.lines.length+'</b>'+L('完整听过','Lines heard')+'</div><div><b>'+p.first+' / 3</b>'+L('首次答对','First score')+'</div><div><b>'+n+' / 3</b>'+L('本次答对','This round')+'</div></div>'+
 '<p>'+(n===3?L('三题都答对了。试着不用原文复述故事吧。','All three correct. Try retelling the story without the text.'):L('已把答错的题目对应的原句放进复听本。','The lines behind your mistakes are in your notebook.'))+'</p>'+
 (!finish?epButton('unheard','Headphones',L('补听剩下的句子','Play unheard lines'),'','primary wide'):rem?epButton('open','CirclePlay',L('下一篇','Next story')+' · '+epTitle(rem),rem.id,'primary wide'):epButton('list','CircleCheck',L('全部听完 · 返回目录','All done · Stories'),'','primary wide'))+
 '<div class="ep-actions">'+epButton('restart','RotateCcw',L('再测一次','Retry quiz'),'','text-btn')+epButton('book','NotebookTabs',L('复听本','Notebook'),'','text-btn')+'</div></section></div>';
}
function epDueLabel(v){
 const left=v.due-today();
 return left<=0?L('今天复听','Due today'):left===1?L('明天复听','Tomorrow'):L(left+' 天后','In '+left+' days');
}
function epSource(q){
 if(q.sid)return esc(epFind(q.sid).title)+' · '+epNumber(q.i);
 const title=englishMode&&/[\u3400-\u9fff]/.test(q.title)?'My book':q.title;
 return esc(title)+' · '+(q.page+1);
}
function epOrigin(q){
 if(!q)return;
 if(q.sid){
   const e=epFind(q.sid);if(!e)return;
   epProg(e).at=q.i;epAction('ep-open',q.sid,null,true);return;
 }
 const b=litBook(q.bid);
 if(!b){litMsg('原读物已移除，仍可在这里复习摘句','The source was removed. You can still review this line.');return}
 try{
   const text=litGet(q.bid)?.pages[q.page]?.lines[q.n]||'';
   const cue=text.indexOf(q.text);
   const offset=cue<0?RC.norm(text).indexOf(RC.norm(q.focus)):cue+q.start;
   litOpen(q.bid,q.page,{line:q.n,offset:Math.max(0,offset),length:q.focus.length});
 }catch(e){litBad(e)}
}
function epBook(){
 const saved=epState().saved,due=epNow(),n=due.length;
 const sorted=[...saved].sort((a,b)=>a.due-b.due||b.id-a.id);
 const info=n?L('今天复听 '+n+' 句',n+' due today'):!saved.length?L('收藏难句，隔天再听','Save a line and listen again tomorrow'):L('今天已复习完','All caught up');
 return epHeader(L('复听本','Listening notebook'),iconB('ep-list','ListMusic',L('短篇目录','All stories')))+
 '<div class="ep-content ep-narrow"><section class="ep-belt ep-book-top"><div><small>'+L('听句填空','Listen & recall')+' · '+saved.length+'</small><h2>'+info+'</h2>'+
 (saved.length?epButton('review','Play',n?L('开始复听','Review now'):L('提前练习','Extra practice'),'','primary tiny'):epButton('list','BookHeadphones',L('去听短篇','Explore stories'),'','primary tiny'))+'</div>'+epArt(8)+'</section>'+
 '<p class="ep-note">'+(saved.length?L('答对后逐步延长复听间隔。提前练习不加速，答错、看提示或看答案会安排明天再听。','Correct recalls extend the interval. Extra practice cannot speed it up. A miss, hint or reveal schedules tomorrow.'):L('短篇小测答错时自动存句。读原著时，点词后选「精听这句」也能存入。','A missed quiz item saves its line. In a book, tap a word and choose Practise line.'))+'</p>'+
 sorted.map(v=>'<article class="ep-book-row"><div><small>'+(v.sid||litBook(v.bid)?button('ep-origin','<span>'+epSource(v)+'</span>'+ico('ChevronRight',14),'ep-place',v.id):epSource(v))+'</small><b>'+epDueLabel(v)+'</b></div><p lang="en">'+epQuote(v,false)+'</p><div>'+
 epButton('play-saved','Volume2',L('回放','Listen'),v.id,'text-btn')+epButton('lab-saved','AudioLines',L('精听','Practise'),v.id,'text-btn')+iconB('ep-delete','Trash2',L('从复听本移除','Remove saved line'),v.id)+'</div></article>').join('')+'</div>';
}
const epByKey=id=>epState().saved.find(x=>x.id===Number(id));
const epCurrent=()=>epRun&&epByKey(epRun.ids[epRun.index]);
function epReview(){
 const v=epCurrent(),h=epRun;
 if(!v||!h)return epHeader(L('复听小结','Review complete'))+'<div class="ep-content ep-narrow"><section class="ep-card ep-result">'+epArt(8)+'<h2>'+L('复听完成','All done')+'</h2><p>'+L('独立答对 ','Unassisted ')+(h?.ok||0)+' / '+(h?.index||0)+'</p>'+epButton('review-back','',L('回到复听本','Back to notebook'),'','primary wide')+'</section></div>';
 const {graded,okay:ok,hint}=h;
 const label=ok&&!hint?L('答对了','Correct'):ok?L('在提示下答对了','Correct with a hint'):L('再听一遍','Try listening again');
 return epHeader((h.extra?L('提前练习','Extra practice'):L('今日复听','Review'))+'　'+(h.index+1)+' / '+h.ids.length)+
 '<div class="ep-content ep-narrow"><section class="ep-card"><small>'+epSource(v)+'</small>'+
 '<h2>'+L('听一听，补全这句','Listen and fill in the gap')+'</h2><p class="ep-example" lang="en">'+epQuote(v,!graded)+'</p>'+
 '<div class="ep-actions">'+epButton('replay','Volume2',L('听原句','Listen'),'','soft-btn')+(!graded&&!hint?epButton('hint','Lightbulb',L('看提示','Hint'),'','text-btn'):'')+'</div>'+
 (hint&&!graded?'<div class="ep-hint">'+litMeaning(v)+'<p>'+L('首字母 ','Starts with ')+esc(v.focus[0])+' · '+L('明天再听一次','Review again tomorrow')+'</p></div>':'')+
 (graded?'<section role="status" class="ep-feedback'+(ok&&!hint?'':' missed')+'"><h3>'+ico(ok?'CircleCheck':'Ear',19)+label+'</h3><b>'+esc(v.focus)+'</b>'+litMeaning(v)+'<small>'+epDueLabel(v)+'</small></section>'+
 '<div class="ep-actions">'+epButton('lab-saved','AudioLines',L('精听','Practise'),v.id,'soft-btn')+epButton('advance-review','',h.index+1===h.ids.length?L('完成','Finish'):L('下一句','Next'),'','primary')+'</div>':epInput('review'))+'</section></div>';
}
function epMark(ok){
 const h=epRun,v=epCurrent();
 if(!h||!v||h.graded)return;
 media.stop();h.graded=true;h.okay=ok;if(ok&&!h.hint)h.ok++;
 EPS.grade(v,today(),ok&&!h.hint);persist();render();
 $('[data-a="ep-advance-review"]')?.focus();
}
function epRemove(id){
 const s=epState();s.saved=s.saved.filter(x=>x.id!==id);persist();
}
function epSave(code,el){
 const q=code==='practice'?sl?.q:EPS.line(epLive(),epProg(epLive()).at);
 if(!q)return;
 const s=epState(),v=EPS.saved(s,q);
 if(v){epRemove(v.id);toast(L('已从复听本移除','Removed from notebook'))}
 else{
   if(!EPS.put(s,q,today())){toast(L('复听本已满，请先清理一些原句。','Your notebook is full. Remove a line first.'));return}
   persist();toast(L('已存入复听本，明天再听','Saved for tomorrow'));
 }
 if(code!=='active')el.outerHTML=epSavedButton(q,code,true);
 epPaint();
}
function epStageTo(k){
 media.stop();epStage=k;render(true);
}
function epAction(a,t,el,locate=false){
 const e=epLive(),p=epLog(e),s=epState(),x=epCurrent();
 const evidence=()=>EPS.line(e,e.quiz[epQuestion]?.[0]??e.gap);
 switch(a){
 case 'ep-open':
   if(!epFind(t))return;
   media.stop();epID=s.last=t;epRepeat=epSeenEnd=false;epStage='play';epQuestion=0;
   {const current=epProg(epLive());if(!locate&&current.at===epLive().lines.length-1&&EPS.count(current,epLive())===epLive().lines.length)current.at=0}
   persist();go('story');break;
 case 'ep-jump':{
   const first=$(t==='classic'?'.ep-classics .cp-feature':'.ep-catalog .ep-item');
   const anchor=$(t==='classic'?'.ep-chapters':'.ep-head');
   if(!first||!anchor)return;
   anchor.scrollIntoView({block:'start'});first.focus({preventScroll:true});break;
 }
 case 'ep-list':
   if(route==='listenbook'&&trail.at(-1)?.route==='story'&&trail.at(-2)?.route==='episodes'&&history.state?.wordbay&&history.state.depth===trail.length){
     // Going to the catalog from a notebook opened by a story should leave
     // the same Back destination as going to it directly from that story.
     trail.pop();closePanel();media.release();history.go(-2);
   }else if(trail.at(-1)?.route==='episodes')back('episodes');
   else go('episodes',route!=='story'&&route!=='listenbook');
   break;
 case 'ep-origin':epOrigin(epByKey(t));break;
 case 'ep-book':go('listenbook');break;
 case 'ep-mode':
   if(!['blind','text','both'].includes(t)||t===epMode()||englishMode&&t==='both')return;
   s.mode=t;persist();
   $('.ep-segments').innerHTML=epModes();$('.ep-lines').innerHTML=epLines(e);epPaint(true);media.refollow?.();break;
 case 'ep-play':epPause();break;
 case 'ep-line':epJump(Number(t));break;
 case 'ep-prev':epJump(p.at-1);break;
 case 'ep-next':epJump(p.at+1);break;
 case 'ep-loop':epRepeat=!epRepeat;epPaint();break;
 case 'ep-rate':s.rate=epNextRate(s.rate);persist();media.rate(s.rate);epPaint();break;
 case 'ep-preview':epPreview(t,el);break;
 case 'ep-word':epWord(t,el);break;
 case 'ep-lab':slOpen(EPS.line(e,p.at),epMode()==='blind');break;
 case 'ep-save':epSave(t,el);break;
 case 'ep-read':epStageTo('play');break;
 case 'ep-quiz':
   epQuestion=Math.max(0,p.answers.length-1);epStageTo(p.finished?'result':'questions');break;
 case 'ep-answer':epChoose(Number(t));break;
 case 'ep-fill-reveal':epChoose(1);break;
 case 'ep-fill-check':
 case 'ep-review-check':{
   const field=$('#ep-answer');
   if(!field?.value.trim()){field?.focus();return}
   if(a==='ep-fill-check')epChoose(EPS.match(evidence().focus,field.value)?0:1);
   else if(x)epMark(EPS.match(x.focus,field.value));
   break;
 }
 case 'ep-evidence':epAudio(evidence(),el);break;
 case 'ep-evidence-lab':slOpen(evidence());break;
 case 'ep-advance':
   if(p.answers.length!==epQuestion+1)break;
   if(epQuestion===e.quiz.length){p.finished=true;persist();epStageTo('result')}
   else{epQuestion++;epStageTo('questions')}break;
 case 'ep-restart':EPS.restart(p);persist();epQuestion=0;epStageTo('questions');break;
 case 'ep-unheard':epStageTo('play');epJump(e.lines.findIndex((_,i)=>!EPS.heard(p,i)));break;
 case 'ep-play-saved':if(epByKey(t))epAudio(epByKey(t),el);break;
 case 'ep-lab-saved':if(epByKey(t))slOpen(epByKey(t));break;
 case 'ep-delete':
   if(!epByKey(t))break;
   sheet('ep-delete',L('移除这句？','Remove this line?'),'<p class="meta">'+L('将删除这句的复听安排，保留原来的读物和词条。','This deletes its review schedule. Your book and words will stay.')+'</p><div class="ep-actions">'+button('close',L('取消','Cancel'),'secondary')+epButton('delete-ok','Trash2',L('移除','Remove'),t,'primary')+'</div>');break;
 case 'ep-delete-ok':closePanel();epRemove(Number(t));render();break;
 case 'ep-review':{
   const due=epNow();epRun={ids:(due.length?due:s.saved).map(x=>x.id),index:0,ok:0,hint:false,graded:false,extra:!due.length};go('listenquiz');break;
 }
 case 'ep-hint':
   if(epRun&&!epRun.graded&&x){
     const draft=$('#ep-answer')?.value||'';media.stop();
     epRun.hint=true;EPS.grade(x,today(),false);persist();render();$('#ep-answer').value=draft;
   }break;
 case 'ep-replay':if(x)epAudio(x,el);break;
 case 'ep-review-reveal':epMark(false);break;
 case 'ep-advance-review':
   if(epRun?.graded){media.stop();epRun.index++;epRun.hint=epRun.graded=epRun.okay=false;render(true)}break;
 case 'ep-review-back':back('listenbook');break;
 }
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='ep-fill')return;
 e.preventDefault();$('#ep-fill [data-a$="-check"]')?.click();
});
