let proposed=null,freeSource='current',mixPieces=[],tileSet=null,tileOrder=[],otherAnswer=null;
function resetTask(){
 media.release();inputDraft='';arranged=[];answeredInput='';transfer=false;tileSet=null;tileOrder=[];otherAnswer=null;
 const a=run?.queue[run?.idx];
 if(a?.type==='build'){
   const tokens=(byID[a.id].ex||byID[a.id].en).replace(/[.,?!;:]+$/,'').split(/\s+/);
   mixPieces=M.shuffled(tokens,run.seed+run.idx);
   if(mixPieces.length>1&&mixPieces.join(' ')===tokens.join(' '))mixPieces.push(mixPieces.shift());
 }
}
function maybeRead(){
 const a=run?.queue[run.idx];
 if(route==='run'&&a&&!run.feedback&&a.type==='learn'&&state.prefs.auto){const el=$('.word-title .sound');if(el)media.autoPlay(byID[a.id].en,el,state.prefs.rate)}
}
function launch(next){
 if(!next?.queue.length){toast(L('这组还没有可练习的词，请选择其他内容。','No suitable words yet. Try another set.'));return}
 run=next;
 if(next.kind==='plan'){state.session=next;persist()}
 resetTask();
 if(route==='run'||route==='finish'){closePanel();route='run';render(true)}else go('run');
 maybeRead();
}
function planStart(selection,title='',scene=''){
 cycleDay();
 if(state.session&&selection){
   proposed={selection,title,scene};
   sheet('change',L('有一组学习还没完成','You have a set in progress'),L('<div class="info-body"><p>继续上次学习，或换到新的一组。换组后，已提交的作答和复习日期会保留，未答题目将重新安排。</p>','<div class="info-body"><p>Continue where you left off or start a new set. Switching keeps your answers and dates. The remaining questions will be rescheduled.</p>')+button('resume',L('继续上次学习','Continue learning'),'primary wide')+button('replace-plan',L('换到新的一组','Start a new set'),'secondary wide')+'</div>');
   return;
 }
 if(state.session)return launch(state.session);
 if(!selection){
   const p=currentPlan();selection=p.picks.length?p.picks:currentPlan(true).picks;
   if(!selection.length)return showLesson(activeScene().id);
   if(!title)title=p.picks.length?L('今日学习','Daily practice'):L('再练一组','Another set');
 }
 const mixed=new Set(selection.map(w=>w.scene));
 if(!scene&&mixed.size===1&&selection[0].scene!=='mine')scene=selection[0].scene;
 launch(M.begin(state,today(),selection,words,{title,scene}));
}
function freeStart(mode,source='current',pool=null){
 freeSource=source;
 const first=currentPlan().picks[0]?.scene,sceneID=first==='mine'&&!['speak','build'].includes(mode)?'mine':activeScene().id;
 const selected=pool||({current:inScene(sceneID),fav:words.filter(w=>state.stars.includes(w.id)),weak:M.reviewSet(state,words),learned:words.filter(w=>state.memo[w.id]),all:words})[source]||words;
 let list=selected.filter(w=>!['build','speak'].includes(mode)||w.ex);
 if(!list.length){toast(L('还没有符合要求的词条，换一组试试','No eligible words. Try a different set.'));return}
 if(!pool)list=M.shuffled(list,today()+state.rounds*13+mode.length*7);
 if(source!=='selected'||list.length>12)list=list.slice(0,5);
 launch(M.drill(state,today(),list,mode,mode==='choose'?L('看词选义','Match meaning'):modes[mode].title,source,words));
}
function openSource(){
 const sceneID=currentPlan().picks[0]?.scene==='mine'&&!['speak','build'].includes(run.mode)?'mine':activeScene().id;
 sheet('source',L('选择练习范围','Practise from'),'<div class="source-list">'+[['current',lessonName(sceneID),inScene(sceneID)],['learned',L('已学单词','Studied words'),words.filter(w=>state.memo[w.id])],['weak',L('待巩固','Tricky'),M.reviewSet(state,words)],['fav',L('我的收藏','Saved words'),words.filter(w=>state.stars.includes(w.id))],['all',L('全部词条','All words'),words]].map(([k,t,arr])=>{
   const n=arr.filter(w=>!['build','speak'].includes(run.mode)||w.ex).length;
   return button('source',esc(t)+'<span>'+n+L(' 个词',' words')+(freeSource===k?L('　当前',' · Current'):'')+'</span>','source',k,'',!n?'disabled':'')
 }).join('')+L('<p class="meta">每次最多 5 题。切换范围会重新开始一组，已提交的练习会保留。组句和跟读仅使用带例句的词条。</p></div>','<p class="meta">Up to 5 questions. Switching sets keeps submitted answers. Building sentences and shadowing use entries with examples.</p></div>'));
}
function recorderUI(inLab=false){
 const practice=$('#rd-practice')?.lesson;
 const compare=!inLab&&practice&&media.hasClip&&!media.waiting&&!media.recording&&(practice.rows[practice.cursor]?.clip||LOCAL_READER.supported());
 const label=media.waiting?L('等待麦克风…','Waiting for microphone…'):media.recording?L('停止录音','Stop recording'):media.hasClip?L('重新录音','Record again'):L('录一遍','Record');
 return '<div class="recorder">'+button('record',ico(media.recording?'Square':'Mic',19)+label,'soft-btn '+(media.recording?'recording':''),'','',media.waiting?'disabled':'')+
 (media.recording?'<span id="record-time" role="timer">'+media.elapsed+L(' / 30 秒</span>',' / 30 sec</span>'):
   media.hasClip&&!media.waiting?button('replay',ico('Headphones',18)+L('回听','Replay'),'secondary')+iconB('discard','Trash2',L('清除这段录音','Delete recording')):'')+'</div>'+
 '<p class="rec-note">'+(media.recording?L('正在录音。点停止，或等 30 秒自动结束。','Recording. Stop now or wait for the 30-second limit.'):media.hasClip?L('已录 ','Recorded ')+media.length.toFixed(1)+L(' 秒，仅供回听。换题或切到后台会清除。',' sec. This recording is cleared when you leave the page or question.'):L('录音可选，最长 30 秒。换题或切到后台会清除。','Optional, up to 30 seconds. Cleared when you switch questions or leave.'))+'</p>'+
 (inLab&&media.hasClip&&!media.waiting&&!media.recording?button('sl-compare',ico('AudioLines',18)+L('连听原句和我的录音','Compare line and recording'),'soft-btn rd-compare'):compare?button('rd-pr-compare',ico('AudioLines',18)+L('连听示范和我的录音','Compare example & recording'),'soft-btn rd-compare'):'');
}
function paintRecorder(){const el=$('#panel .record-area')||$('.record-area');if(el)el.innerHTML=recorderUI(!!el.closest('.sl-panel'))}
function practiceHeader(){
 const f=run.kind==='free',i=run.idx+1,n=run.queue.length;
 return '<div class="focus-header">'+iconB('leave','X',f?L('退出练习','Leave practice'):L('保存并退出','Save & exit'))+
 '<div class="runner"><div class="row"><strong>'+esc(titleInMode(run.title))+'</strong><span>'+i+' / '+n+'</span></div><div class="track"><i style="width:'+((i-1+(run.feedback?1:0))*100/n)+'%"></i></div></div>'+
 (f?iconB('range','SlidersHorizontal',L('选择练习范围','Practise from')):iconB('method','CircleHelp',L('学习规则','Practice guide')))+'</div>';
}
function footerButtons(content){return '<div class="focus-actions">'+content+'</div>'}
function chooseView(w,a,f){
 return L('<div class="quiz-top"><h2>先回忆，再选词义</h2>','<div class="quiz-top"><h2>Recall, then choose</h2>')+star(w)+'</div>'+
 '<div class="recall"><div class="'+wordTitleClass(w)+'"><h1 lang="en">'+txt(w.en)+'</h1>'+audioB(w.en)+'</div>'+(w.ipa?'<p class="ipa">/'+esc(w.ipa)+'/</p>':'')+L('<p class="meta">场景 · ','<p class="meta">Scene · ')+esc(lessonName(w.scene))+'</p></div>'+
 '<div class="answers">'+a.choices.map((id,i)=>{
   const hit=id===w.id,selected=f?.choice===id;
   return button('select-answer','<span class="key">'+('ABCD'[i])+'</span><span>'+esc(gloss(byID[id]))+'</span>'+(f&&(hit||selected)?ico(hit?'Check':'X'):''),
   'answer '+(f?(hit?'correct':selected?'incorrect':''):''),id,'',f?'disabled':'')
 }).join('')+'</div>';
}
function tilesPanel(){
 let i=0;
 const slots=Array.from(tileSet.pattern).map(ch=>{
   if(!/[a-z]/.test(ch))return '<i>'+esc(ch===' '?'\u00a0':ch)+'</i>';
   const cell=tileSet.tiles[tileOrder[i++]];
   return '<span class="'+(cell?'used':i===tileOrder.length+1?'here':'')+'">'+(cell||'')+'</span>';
 }).join('');
 const chosen=tileOrder.map(n=>tileSet.tiles[n]).join(' ');
 return L('<div class="tile-exercise"><div class="tile-status"><span>拼字提示</span>','<div class="tile-exercise"><div class="tile-status"><span>Letter tiles</span>')+
 button('type-keys',ico('Keyboard',17)+L('键盘输入','Keyboard'),'text-btn')+'</div>'+
 '<div class="letter-slots" role="status" lang="en" aria-label="'+esc((chosen||'empty')+', '+tileOrder.length+' of '+tileSet.length)+'">'+slots+'</div>'+
 '<div class="letter-tray" lang="en">'+tileSet.tiles.map((c,i)=>button('tile',c,'letter',i,c,tileOrder.includes(i)||tileOrder.length>=tileSet.length?'disabled':'')).join('')+'</div>'+
 '<div class="help-row">'+button('undo-tile',ico('RotateCcw',16)+L('撤回一个','Undo'),'text-btn','','',!tileOrder.length?'disabled':'')+
 button('reveal',L('想不起来','Reveal'),'plain')+L('</div><p class="meta">按顺序点选字母，空格和标点自动填入。这次会记为使用提示。</p></div>','</div><p class="meta">Tap the letters in order. Spaces and punctuation are automatic. Using tiles counts as a hint.</p></div>');
}
function useTiles(action,param){
 const a=run?.queue[run.idx];
 if(!a||!['retry','listen','gap'].includes(a.type)||run.feedback)return;
 if(action==='tiles'){
   tileSet=M.tilesFor(byID[a.id],run.seed+run.idx);if(!tileSet)return;
   tileOrder=[];run.hinted=true;if(run.kind==='plan')persist();
   if(document.activeElement?.tagName==='INPUT')document.activeElement.blur();
 }else if(!tileSet)return;
 else if(action==='tile'){
   const n=Number(param);
   if(!Number.isInteger(n)||tileOrder.includes(n)||!tileSet.tiles[n]||tileOrder.length>=tileSet.length)return;
   tileOrder.push(n);
 }else if(action==='undo-tile')tileOrder.pop();
 else if(action==='type-keys'){tileSet=null;tileOrder=[]}
 const oldY=window.scrollY;render();if(window.scrollY!==oldY)window.scrollTo(0,oldY);
 if(!tileSet)$('#answer')?.focus();
 else if(action==='tiles')$('.letter-tray')?.scrollIntoView({block:'nearest'});
 else if(action==='tile'&&tileOrder.length===tileSet.length)$('[data-a="submit"]')?.focus({preventScroll:true});
}
function gapView(w,a,f){
 const listen=a.type==='listen'&&!transfer;
 const title=listen?L('听一听，写出英文','Listen, then spell'):a.type==='retry'?L('再回忆一次','Recall it again'):a.review?(a.variant===2?L('换句子试试','Try a new context'):L('到期复习','Due review')):w.gap==='_'?L('根据词义写英文','Spell from the definition'):L('用目标词补全句子','Complete the sentence');
 let q='';
 if(listen){
   q='<div class="listen-word">'+button('play',ico('Volume2',38,1.85),'play-big',w.en,L('播放单词','Play word'))+L('<div>点按听发音</div>','<div>Tap to listen</div>')+
     (f?'':button('as-text',L('改练文字题','Use a text prompt'),'text-btn'))+'</div>';
 }else {
   const [before,after]=w.gap.split('_');
   q='<div class="gap-sentence">'+(w.gap==='_'?'<h2>'+esc(englishMode?testCue(w):w.zh)+'</h2>':'<p lang="en">'+txt(before)+'<span class="gap-slot '+(f?'filled':'')+'">'+(f?txt(!before.trim()?w.en[0].toUpperCase()+w.en.slice(1):w.en):L('<span role="img" aria-label="空格，待填写"></span>','<span role="img" aria-label="Fill this gap"></span>'))+'</span>'+txt(after)+'</p><div>'+esc(englishMode?testCue(w):w.gtr)+'</div>')+'</div>';
 }
 return '<div class="quiz-top"><h2>'+title+'</h2>'+(!f?'<span class="tag">'+(a.type==='retry'?L('本轮纠错','Retry'):run.kind==='free'?L('自由练习','Free practice'):a.review?(a.variant===2?L('满一周首测','One-week check'):L('跨日回忆','Later recall')):a.scored?L('主动回忆','Recall'):L('提前练习','Practise early'))+'</span>':star(w))+'</div>'+
 q+(!f&&otherAnswer?'<div class="other-answer" role="status"><b lang="en">'+txt(otherAnswer.word)+'</b> '+
   (otherAnswer.near?L('表示中途不停。题目只要求途中不用换车或换机，还可能停站。',' means no stops. This journey can include stops, as long as you do not change vehicles.'):L('放在这里也说得通。',' also makes sense here.'))+
   L('<p>再试试这课学的词。还没计分，可以继续作答或查看目标词。</p>','<p>Try the word from this lesson. No score yet. Answer again or reveal it.</p>')+button('reveal',L('查看目标词','Reveal word'),'text-btn')+'</div>':'')+
 (!f?tileSet?tilesPanel():L('<form id="answer-form"><label for="answer">输入英文','<form id="answer-form"><label for="answer">Enter English')+(w.en.includes(' ')?L('短语','Phrase'):L('单词','Word'))+'</label><input type="text" id="answer" value="'+esc(inputDraft)+'" lang="en" placeholder="'+(run.hinted?esc(M.hint(w)):L('在这里输入答案','Your answer'))+'" autocorrect="off" spellcheck="false" autocapitalize="none" autocomplete="off" maxlength="95" enterkeyhint="done">'+
 '<div class="help-row">'+(run.hinted?'<span class="hint" lang="en">'+esc(M.hint(w))+'</span>':button('hint',ico('Lightbulb',17)+L('首字母提示','First letter'),'text-btn'))+(M.tilesFor(w,0)?button('tiles',L('拼字提示','Letter tiles'),'text-btn'):'')+button('reveal',L('想不起来','Reveal'),'plain')+'</div>'+
 (run.hinted?L('<p class="meta">本次按提示后作答记录。</p>','<p class="meta">This attempt counts as assisted.</p>'):'')+'</form>':'');
}
function buildView(w,f){
 const full=(w.ex||w.en).replace(/[.,?!;:]+$/,'');
 return L('<div class="quiz-top"><h2>按顺序点选单词</h2><span class="tag">连词成句</span></div><p class="build-translation">','<div class="quiz-top"><h2>Tap the words in order</h2><span class="tag">Build a sentence</span></div><p class="build-translation">')+esc(cueLine(w))+'</p>'+
 '<div class="built" lang="en">'+(arranged.length?arranged.map((j,k)=>button('unbuild',txt(mixPieces[j]),'token placed',k,'',f?'disabled':'')).join(''):L('<span>点下方单词组句</span>','<span>Build a sentence below</span>'))+'</div>'+
 (!f?'<div class="bank" lang="en">'+mixPieces.map((p,j)=>button('build',txt(p),'token',j,'',arranged.includes(j)?'disabled':'')).join('')+'</div>'+
 '<div class="help-row">'+button('reset-build',ico('RotateCcw',16)+L('重新排列','Reset'),'text-btn')+button('reveal',L('看原句','Reveal'),'plain')+'</div>':'<p class="meta" lang="en">'+esc(full)+'</p>');
}
function shadowView(w){
 return L('<div class="quiz-top"><h2>先听原句，再跟读</h2>','<div class="quiz-top"><h2>Listen, then repeat</h2>')+star(w)+'</div>'+
 '<div class="shadow-phrase"><p lang="en">'+emphasize(w.ex,w.en)+'</p><p>'+esc(cueLine(w))+'</p><div class="play-row">'+button('play',ico('Volume2',19)+L('听原句','Listen'),'soft-btn',w.ex)+button('slow',L('慢速 0.8×','Slow 0.8×'),'plain',w.ex)+'</div></div>'+
 '<div class="record-area">'+recorderUI()+'</div>'+
 '<div class="note">'+ico('Lightbulb',18)+L('<div>比较停顿、重读和句末语调。录音可选，按自己的感受完成自评。</div></div>','<div>Compare pauses, stress and intonation. Record if useful, then rate yourself.</div></div>');
}
function spellMark(diff) {
 return diff.map(([ch,ok])=>ok?esc(ch):'<mark>'+esc(ch===' '?'␣':ch)+'</mark>').join('');
}
function feedbackBox(w,a,f){
 const see=f.revealed||!f.correct,prod=a.type!=='choose',build=a.type==='build';
 let title=f.revealed?L('看看参考答案','Check the example'):!f.correct?(prod?L('对照一下目标表达','Compare the target'):L('再看一下这个词','Review this word')):f.hinted?L('借助提示答对了','Correct with help'):a.type==='retry'?L('这次想起来了','You remembered it'):L('答对了','Correct');
 const due=f.due==null?'':nowLabel(f.due)+L('复习','Review');
 const showAnswer=prod&&!f.correct&&answeredInput&&!build;
 const gap=a.type==='gap'||a.type==='retry';
 const filled=gap&&w.gap!=='_'?w.gap.replace('_',w.gap.startsWith('_')?w.en[0].toUpperCase()+w.en.slice(1):w.en):'';
 const text=filled|| (build?w.ex:a.type==='listen'&&!transfer?w.en:w.ex||w.en);
 const line=englishMode?'':filled?w.gtr:w.tr;
 const diff=showAnswer?M.spellDiff(w,answeredInput):null;
 const alternative=f.correct&&answeredInput&&!build&&M.normal(answeredInput)!==M.normal(w.en);
 return '<div class="feedback '+(see?'adjust':'yes')+'" role="status"><div class="row"><strong>'+ico(see?'Lightbulb':'CircleCheck',20)+title+'</strong><small>'+due+'</small></div>'+
 (showAnswer?L('<div class="spell-diff"><div class="was">你的答案<span lang="en">','<div class="spell-diff"><div class="was">Your answer<span lang="en">')+spellMark(diff.old)+L('</span></div><div class="target">目标拼写<span lang="en">','</span></div><div class="target">Target<span lang="en">')+spellMark(diff.target)+'</span></div></div>':'')+
 (alternative?L('<p class="feedback-note">你写的 ','<p class="feedback-note">Your answer ')+txt(answeredInput)+L(' 也正确。本课示范用 ',' also works. This lesson uses ')+txt(w.en)+L('。</p>','.</p>'):'')+
 '<div class="feedback-word"><b lang="en">'+txt(w.en)+'</b><span>'+esc(gloss(w))+'</span>'+audioB(w.en,'subtle',L('朗读目标词','Play target word'))+'</div>'+
 (filled?'<div class="played-line">'+button('play',ico('Volume2',17)+L('听完整句子','Hear the sentence'),'text-btn',filled)+'</div>':text&&text!==w.en?'<div class="row-start"><p lang="en">'+emphasize(text,w.en)+'</p>'+audioB(text,'subtle',L('朗读完整句子','Play full sentence'))+'</div>':'')+
 (line&&!filled&&text!==w.en?'<p class="cn">'+esc(line)+'</p>':'')+
 (!englishMode&&w.note&&see?'<div class="feedback-note">'+esc(w.note)+'</div>':'')+
 (a.type==='gap'&&run.kind==='plan'&&!f.success?L('<div class="feedback-note">这组结束前会再练一次，保留首次作答结果。</div>','<div class="feedback-note">Try this again before finishing. Your first attempt is kept.</div>'):'')+'</div>';
}
function practicePage(){
 const a=run.queue[run.idx],w=M.promptFor(byID[a.id],a),f=run.feedback;
 const step=a.type==='learn'?'learn':a.type==='choose'?'choice':a.type==='build'?'build':a.type==='speak'?'speak':'fill';
 const content=step==='learn'?(w.scene==='mine'?'':imageScene(lesson(w.scene),'learn-image'))+wordBody(w):step==='choice'?chooseView(w,a,f):step==='build'?buildView(w,f):step==='speak'?shadowView(w):gapView(w,a,f);
 let actions='';
 if(f||step==='learn'){
   const terminal=run.idx===run.queue.length-1;
   actions=button('next',terminal?L('查看本组小结','Results'):step==='learn'?L('继续','Continue'):L('下一题','Next'),'primary wide');
 }else if(step==='choice')actions=button('reveal',L('想不起来，先看答案','Show answer'),'secondary wide');
 else if(step==='speak')actions=button('self',L('还要再练','More practice'),'secondary','no')+button('self',L('我能跟读','I can say it'),'primary','yes');
 else actions=button('submit',L('检查答案','Check'),'primary wide','','',step==='fill'?!(tileSet?M.tileAnswer(tileSet,tileOrder):inputDraft.trim())?'disabled':'':arranged.length<mixPieces.length?'disabled':'');
 return '<div class="focus-layout">'+practiceHeader()+'<div class="focus-mid"><section class="study-card '+step+' '+(f?'answered':'')+'">'+content+(f?feedbackBox(w,a,f):'')+'</section></div>'+footerButtons(actions)+'</div>';
}
function submitGrade(right,choice='',reveal=false){
 if(!run||run.feedback)return;
 if(!ensureCurrent())return;
 const f=M.answer(state,run,today(),right,choice,reveal);
 if(!f)return;
 media.release();
 persist();render();
 const next=$('[data-a="next"]');next?.focus({preventScroll:true});
 requestAnimationFrame(()=>{const box=$('.feedback');if(box&&box.getBoundingClientRect().bottom>innerHeight-100)box.scrollIntoView({block:'center'})});
}
function ensureCurrent(){
 if(run&&run.day!==today()){cycleDay();run=null;go('home',false);toast(L('新的一天，已答的记录已保留。请开始今天的练习。','New day. Answers saved. Start today’s practice.'));return false}
 return true;
}
function continueRun(){
 if(!ensureCurrent())return;
 if(M.advance(run)){
   if(run.kind==='plan')state.session=null;
   state.rounds++;persist();media.release();route='finish';render(true);
 }else{resetTask();persist();render(true);maybeRead()}
}
function finishPage(){
 const sum=M.summary(run),scene=run.scene?lesson(run.scene):null,free=run.kind==='free',speak=run.mode==='speak';
 const title=speak?L('跟读完成','Shadowing complete'):free?L('练习完成','Practice complete'):L('本组学习完成','Set complete');
 const due=sum.graded.filter(t=>t.due!==null).map(t=>t.due);
 return '<div class="finish-layout"><div class="end-card surface"><div class="nl-souvenir" aria-hidden="true">'+(scene?imageScene(scene):epArt(8))+'</div><div class="award">'+ico('Trophy',35)+'</div><h1>'+title+'</h1><p class="dim">'+
  (speak?L('你已完成 ','Completed ')+sum.graded.length+L(' 句跟读自评',' self-checks'):free?L('专项练习保留在练习记录中，不改变复习计划。','Drills are recorded separately. Review dates stay the same.'):sum.scheduled?L('已为 ','Scheduled ')+sum.scheduled+L(' 个词安排复习，最近一次在',' words. Next review · ')+nowLabel(Math.min(...due))+L('。','.'):L('提前练习完成，保留了原有复习日期。','Early practice complete. The original dates are kept.'))+'</p>'+
  '<div class="finish-stats"><div><strong>'+sum.success+' / '+sum.graded.length+'</strong><span>'+(speak?L('自评能跟读','Confident'):free?L('独立答对','Unaided'):L('首次独立填对','First try'))+'</span></div><div><strong>'+sum.missed.length+L('</strong><span>还想再练</span></div></div>','</strong><span>Try again</span></div></div>')+
  (sum.missed.length?'<div class="missed-list">'+sum.missed.map(id=>button('word',txt(byID[id].en),'chip',id)).join('')+'</div>':'')+
  (sum.missed.length?button('repeat-missed',L('重练这 ','Retry ')+sum.missed.length+(speak?L(' 句',' lines'):L(' 个词',' words')),'primary wide'):'')+
  (scene?button('after-story',ico('BookHeadphones',18)+L('听读「','Listen to “')+scene.title+L('」','”'),sum.missed.length?'secondary wide':'primary wide',scene.id)+button('after-act',ico('MessagesSquare',18)+L('角色对练','Role-play'),'soft-btn wide',scene.id):free?(run.source==='faults'?button('back-faults',L('回到错题本','Mistakes'),sum.missed.length?'secondary wide':'primary wide'):button('again',run.source==='selected'?L('再练这组','Repeat set'):L('再练一组','Another set'),sum.missed.length?'secondary wide':'primary wide')):'')+
  button('return',L('回到今日','Today'),'text-btn')+'</div></div>';
}
