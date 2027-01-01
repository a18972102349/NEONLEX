/* Focus mode: attempt retrieval, open choices or answer, then review in context. */
function bkQuizHeader(r){
 const title=r.kind==='drill'?L('词书加练','Extra practice'):r.kind==='other'?L('跨书复习','Mixed review'):r.kind==='review'?L('只复习到期词','Due words only'):bkCourse(BK.books[r.id]);
 return '<div class="focus-header">'+iconB('bk-leave','X',r.kind==='drill'?L('退出加练','Leave practice'):L('保存并退出','Save & exit'))+
 '<div class="runner"><div class="row"><strong>'+title+'</strong><span>'+(r.pos+1)+' / '+r.items.length+'</span></div>'+bkTrack(r.results.length,r.items.length)+'</div>'+
 iconB('bk-help','CircleHelp',L('词书学习规则','How book practice works'))+'</div>';
}
function bkChoose(r,w){
 return '<div class="bk-recall'+(r.options?' options':'')+'"><div class="'+wordTitleClass(w)+'"><h1 lang="en">'+txt(w.en)+'</h1>'+audioB(w.en,'',L('朗读 ','Play ')+w.en)+L('</div><p class="ipa" lang="en-US">美 &nbsp;/','</div><p class="ipa" lang="en-US">US &nbsp;/')+esc(w.ipa)+'/</p>'+
   (!r.options?button('slow',ico('AudioWaveform',19)+L('慢听 0.8×','Slow · 0.8×'),'nl-slow',w.en,L('用 0.8 倍速听 ','Listen at 0.8× · ')+w.en)+L('<p class="meta">先想一想，它是什么意思？</p>','<p class="meta">Recall the meaning</p>'):r.hint?L('<p class="meta">排除了两个选项，再想一想</p>','<p class="meta">Two options removed. Try again.</p>'):L('<p class="meta">选出这个词的意思</p>','<p class="meta">Choose the meaning</p>'))+'</div>'+
   (r.options?'<div class="answers bk-answers">'+BK.variants(r).map((k,i)=>{
     const m=BK.index[k];return button('bk-answer','<span class="key">'+('ABCD'[i])+'</span><span><small>'+esc(m.pos)+'</small>'+esc(gloss(m))+'</span>','answer',k);
   }).join('')+'</div>':'');
}
const bkHeardSteps=new WeakSet(),bkMeaningSteps=new WeakSet();
const bkCanSubmit=t=>!t||t.task!=='listen'||bkHeardSteps.has(t)||bkMeaningSteps.has(t);
function bkSoundCard(t,w){
 const ready=bkHeardSteps.has(t),label=ready?L('听完了，写出你听到的单词','Type the word you heard'):L('先听单词，再拼写','Listen, then spell');
 const homonym=BK.confusable(w.key)?L('<p class="bk-hear-clue">同音提示 · ','<p class="bk-hear-clue">Sound-alike · ')+esc(englishMode?testCue(w):w.zh)+'</p>':'';
 return '<div class="bk-ear"><div class="bk-ear-controls">'+
   button('bk-sound',ico('Gauge',19)+L('慢听','Slow'),'text-btn','slow',L('用 0.75 倍速听单词','Listen at 0.75×'))+
   button('bk-sound',ico('Volume2',32),'primary bk-ear-main','word',L('播放单词','Play word'))+
   button('bk-sound',ico('AudioLines',19)+L('搭配','Phrase'),'text-btn','phrase',L('放在搭配里听','Hear it in a phrase'))+'</div>'+
   '<p id="bk-listen-status" role="status">'+label+'</p>'+homonym+
   button('bk-by-meaning',L('本题改用看义拼写','Use a definition instead')+ico('ChevronRight',15),'text-btn bk-to-meaning')+'</div>';
}
function bkClozeLine(r,t){return sentenceBank().cloze(t.k,r.seed)}
function bkCloze(r,t,w){
 const q=bkClozeLine(r,t),length=w.en.length,variants=w.alt&&w.alt.length!==length?L(' 或 ',' or ')+w.alt.length:'';
 const prefix=length>1?w.en[0]+' ·'.repeat(length-1):'';
 const hint=r.hint?'<div class="bk-cloze-hint">'+
    (prefix?'<b lang="en">'+txt(prefix)+'</b>':L('<b>听原句</b>','<b>Listen</b>'))+
    audioB(q.row.en,'subtle',L('听原句提示','Hear the full sentence'))+'</div>':'';
 return '<div class="bk-cloze"><h1 lang="en">'+esc(q.en).replaceAll('_____','<b>_____</b>')+'</h1>'+
   '<p>'+esc(englishMode?testCue(w):q.zh)+'</p><small>'+(q.count>1?L('每空填同一个词','Use the same word in each gap'):L('还原原句中的词','Restore the original word'))+' · '+length+variants+L(' 个字母</small></div>',' letters</small></div>')+hint+
   bkSpellField(r)+'<div class="row bk-hint">'+(r.hint?L('<span class="meta">已使用提示，稍后再练一次</span>','<span class="meta">Hint used · This will return</span>'):
     button('bk-hint',ico('Lightbulb',17)+(prefix?L('首字母与原声','First letter & audio'):L('原声提示','Audio hint')),'text-btn'))+'<small>'+(w.alt?L('接受两种拼写','Two accepted spellings'):L('按原句核对','Use the original word'))+'</small></div>';
}
function bkSpellField(r){return L('<form id="bk-spell"><input id="bk-input" type="text" lang="en" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="64" enterkeyhint="go" placeholder="写出英文单词" aria-label="写出英文单词" value="','<form id="bk-spell"><input id="bk-input" type="text" lang="en" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="64" enterkeyhint="go" placeholder="Type a word" aria-label="Type a word" value="')+esc(r.draft)+'"></form>'}
function bkType(r,w){
 const t=BK.step(r),listen=t.task==='listen'&&!bkMeaningSteps.has(t);
 const dots=w.en.length,alt=w.alt&&w.alt.length!==dots?L(' 或 ',' or ')+w.alt.length:'';
 const related=r.related&&BK.index[r.related];
 let letters=1;
 if(related)while(letters<dots-1&&w.key.slice(0,letters)===related.key.slice(0,letters))letters++;
 const mask=r.hint?esc(w.en.slice(0,letters))+' ·'.repeat(dots-letters):'';
 const context=r.hint?(w.ex?{en:w.ex,zh:w.tr}:w.pair||w.usage):listen?null:w.pair;
 const phrase=context?.en;
 const clue=phrase?phrase.replace(new RegExp('\\b'+w.key+'\\b','gi'),'_____'):'';
 const altAnswer=related?'<p role="status" class="bk-related"><b lang="en">'+esc(related.en)+(englishMode?'</b> is close. Try another word for this clue.</p>':'</b> 也有「'+esc(BK.sharedSense(w.key,r.related))+'」的意思。请根据提示再想一个词。</p>'):'';
 const translation=!englishMode&&context?.zh?'<small lang="zh-CN">'+esc(context.zh)+'</small>':'';
 return (listen?bkSoundCard(t,w):'<div class="bk-spelling"><h1>'+esc(englishMode?testCue(w):w.zh)+'</h1><p class="meta">'+esc(partOfSpeech(w.pos))+' · '+dots+alt+L(' 个字母</p></div>',' letters</p></div>'))+
 (clue?'<p class="bk-context" lang="en">'+esc(clue)+translation+'</p>':'')+altAnswer+
 (r.hint?'<div class="bk-mask" lang="en">'+mask+'</div>':'')+
 bkSpellField(r)+
 '<div class="row bk-hint">'+(r.hint?L('<span class="meta">已使用提示 · 答完再巩固</span>','<span class="meta">Hint used · Try again later</span>'):button('bk-hint',ico('Lightbulb',17)+(listen?L('首字母提示','First letter'):w.ex?L('例句提示','Example hint'):w.pair?L('首字母提示','First letter'):L('搭配提示','Phrase hint')),'text-btn','','',bkCanSubmit(t)?'':'disabled'))+'<small>'+(w.alt?L('接受两种拼写','Two accepted spellings'):L('不区分大小写','Case insensitive'))+'</small></div>';
}
function bkFeedback(r,t,w,f){
 const passed=f.status==='hit',known=f.status==='skip';
 const title=({hit:t.role==='retry'?L('这次答对了','Correct this time'):L('独立答对','Unaided'),hint:L('借助提示答对','Correct with help'),shown:L('先记住这个词','Study this word'),miss:L('再看一遍','Take another look'),skip:L('已标为熟词','Marked known')})[f.status];
 const info=known?L('暂停跨书复习','All reviews paused'):f.due?nowLabel(f.due)+L('复习','Review'):t.role==='retry'?L('保留首答结果','First score kept'):L('加练不改日期','Schedule unchanged');
 const wrongChoice=f.status==='miss'&&t.task==='choose'&&BK.index[f.value];
 const diff=t.task!=='choose'&&f.status==='miss'?M.spellDiff(w,f.value):null;
 return '<div class="feedback bk-feedback '+(passed||known?'yes':'adjust')+'" role="status"><div class="row"><strong>'+ico(passed||known?'CircleCheck':'Lightbulb',19)+title+'</strong><small>'+info+'</small></div>'+
   (wrongChoice?L('<div class="feedback-note">你选的「','<div class="feedback-note">Your choice “')+esc(gloss(wrongChoice))+L('」对应 <b lang="en">','” matches <b lang="en">')+esc(wrongChoice.en)+L('</b>。</div>','</b>.</div>'):'')+
   (diff?L('<div class="spell-diff"><div class="was">你的答案<span lang="en">','<div class="spell-diff"><div class="was">Your answer<span lang="en">')+spellMark(diff.old)+L('</span></div><div class="target">目标拼写<span lang="en">','</span></div><div class="target">Target<span lang="en">')+spellMark(diff.target)+'</span></div></div>':'')+
   (!known&&!passed&&t.role!=='retry'?L('<p class="feedback-note">本组结束前会再练一次。</p>','<p class="feedback-note">This word will return before the end of the set.</p>'):'')+'</div>'+
   (t.task!=='choose'&&w.alt&&BK.normalize(f.value)===w.alt?L('<p class="meta bk-alt-used">你的拼写 <b lang="en">','<p class="meta bk-alt-used">Your spelling <b lang="en">')+esc(w.alt)+L('</b> 也正确。</p>','</b> is also correct.</p>'):'')+
   (t.task==='cloze'?lexExample(bkClozeLine(r,t).row.en,bkClozeLine(r,t).row.zh,w.en,'bk-complete')+lexMain(w,true,false,true):bkWordContent(w))+
   (known?button('bk-undo',ico('RotateCcw',16)+L('撤销熟词，重新作答','Undo & answer again'),'text-btn bk-undo'):'');
}
function bookQuizPage(){
 const r=bookRun,t=BK.step(r);
 if(!t)return bookGone();
 const w=BK.index[t.k],f=r.results[r.pos];
 const name=({new:L('新词','New'),review:L('到期复习','Due review'),retry:L('再练一次','Retry'),free:L('加练','Extra')})[t.role],spell=t.task!=='choose';
 const canSkip=['new','review'].includes(t.role);
 const title='<div class="bk-task-head"><div><span class="tag">'+name+'</span><span class="bk-task-name">'+(t.task==='cloze'?L('例句填空','Example gap'):t.task==='listen'&&!bkMeaningSteps.has(t)?L('听音拼写','Dictation'):spell?L('看义拼写','Spell'):L('看词选义','Match meaning'))+'</span></div>'+(!spell?bkStar(t.k):'')+'</div>';
 const content=f?bkFeedback(r,t,w,f):title+(t.task==='cloze'?bkCloze(r,t,w):spell?bkType(r,w):bkChoose(r,w))+
   (canSkip?button('bk-skip',ico('CheckCheck',17)+L('标为熟词，不再复习','Mark known and stop reviews'),'plain bk-skip','','',bkCanSubmit(t)?'':'disabled'):'');
 let action=f?button('bk-next',(r.pos===r.items.length-1?L('查看小结','Results'):L('下一个','Next'))+ico('ChevronRight',18),'primary'):
   button('bk-show',spell?L('想不起来','Reveal'):L('不认识','Skip'),'secondary','','',bkCanSubmit(t)?'':'disabled')+
   (spell?button('bk-submit',L('检查拼写','Check'),'primary','','',bkCanSubmit(t)&&r.draft.trim()?'':'disabled'):r.options?'':button('bk-fuzzy',L('模糊','Unsure'),'soft-btn')+button('bk-options',L('认识','I know it')+ico('ChevronRight',18),'primary'));
 return '<div class="focus-layout">'+bkQuizHeader(r)+'<div class="focus-mid"><div class="study-card bk-study'+(f?' bk-answered':'')+'">'+content+'</div></div>'+footerButtons(action)+'</div>';
}
function bookGone(){return L('<div class="finish-layout"><section class="end-card"><h1>本组已结束</h1>','<div class="finish-layout"><section class="end-card"><h1>This set is over</h1>')+button('bk-leave',L('回到学习','Back to study'),'primary wide')+'</section></div>'}
function bookEndPage(){
 const r=bookRun;if(!r)return bookGone();
 const v=BK.recap(r),b=BK.books[r.id],free=r.kind==='drill',p=!free&&BK.plan(B(),r.id,today());
 const only=r.kind==='review';
 const main=only?(p.due.length?L('这组复习完成了','Review complete'):L('本书到期词已复习完','All due words reviewed')):free?L('加练完成','Practice complete'):r.kind==='other'?L('跨书复习完成','Mixed review complete'):p.rest?L('这一组完成了','Set complete'):p.sum.left?L('今日计划已完成','Daily goal reached'):L('全书新词已学完','All new words covered');
 const resumeOther=r.kind==='other'&&BK.reviews(B(),today(),r.id,true).length;
 const next=only?p.due.length:!free&&(resumeOther||p.rest||p.sum.left);
 const hint=only?(p.due.length?L('本书还有 ','This book has ')+p.due.length+L(' 个词到期。',' words due.'):L('可以休息了。想学新词时，回到今日页即可。','Time for a break. Return to Today when you want new words.')):free?L('加练不会改变下次复习日期。','Practice leaves the next review date unchanged.'):resumeOther?L('其他词书还有 ','Other books · ')+resumeOther+L(' 个词待复习。',' words due.'):p.rest?L('本书还剩 ','In this book · ')+p.pending+L(' 个新词，',' new, ')+p.due.length+L(' 个到期。',' due.'):L('今天新学 ','Today · New ')+p.st.fresh+L(' 个词，复习 ',' words, review ')+p.st.review+L(' 个。',' words.');
 const stats=free?[[v.free,L('练习词数','Practised')],[v.hit,L('首答正确','First try')],[v.retry,L('重练答对','On retry')]]:[[v.new,L('新学','New')],[v.review,L('复习','Review')],[v.hit,L('首答正确','First try')],[v.skip,L('熟词','Known')]];
 return '<div class="finish-layout"><div class="end-card bk-end"><div class="nl-souvenir" aria-hidden="true">'+epArt(8)+'</div>'+cover(b)+'<h1>'+main+'</h1><p class="dim">'+hint+'</p>'+
 '<div class="finish-stats">'+stats.map(([n,l])=>'<div><strong>'+n+'</strong><span>'+l+'</span></div>').join('')+'</div>'+
 (v.weak.length?L('<div class="bk-weak-list"><div class="row"><h2>再回顾一下</h2>','<div class="bk-weak-list"><div class="row"><h2>Quick recap</h2>')+button('bk-retry',L('再练错词','Retry misses'),'text-btn')+'</div>'+
 v.weak.map(k=>'<div><b lang="en">'+esc(BK.index[k].en)+'</b><span>'+esc(gloss(BK.index[k]))+'</span>'+audioB(BK.index[k].en,'subtle',L('朗读 ','Play ')+BK.index[k].en)+'</div>').join('')+'</div>':'')+
 (next?button('bk-start',resumeOther||p.rest?L('继续下一组','Next set'):L('再学一组新词','More new words'),'primary wide',only?'review':resumeOther?'other':p.rest?'daily':'more'):'')+
 (v.keys.length&&r.items[0]?.task!=='cloze'?button('bk-cloze',ico('TextQuote',17)+L('用这组词练例句填空','Practise example gaps'),'soft-btn wide'):'')+
 button('bk-leave',free?L('结束加练','Finish practice'):L('回到词书计划','Back to plan'),(next?'secondary':'primary')+' wide')+'</div></div>';
}
