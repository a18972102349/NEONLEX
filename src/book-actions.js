/* Event dispatch is scoped to bk-* intents. Settings drafts do not commit on dismiss. */
function resetBookUI(){
 bookView={id:'',kind:'all',query:'',page:0,hidden:false};statsMode='';shelfFilter='全部';
 bookPrefs=null;bookRun=null;bookExitTo='home';
}
function openBookList(id='',kind='all',query='',focus=false){
 const preview=modal==='bk-plan';
 const next={id,kind,query,page:0,hidden:false,preview};
 if(route!=='browse'){bookView=next;go('browse')}
 else{closePanel();bookView=next;render(true)}
 if(focus)$('#bk-search')?.focus();
}
function bookDayOK(){
 const stale=bookRun&&['cards','recap'].includes(route)&&bookRun.day!==today();
 if(stale){
   cycleDay();closePanel();bookRun=null;go('home',false);toast(L('日期已更新，昨天的作答已保存。','New day. Yesterday’s answers are saved.'));return false;
 }
 return true;
}
function bookExit(){
 const pause=bookRun&&route==='cards'&&bookRun.kind!=='drill',goHome=route==='recap'&&bookRun?.kind!=='drill';
 if(pause){pendingBookDraft=null;persist()}
 bookRun=null;
 if(goHome)go('home',false);else back(bookExitTo);
 if(pause)toast(storage==='ok'?L('已保存本组进度，回到词书计划可以继续','Saved. Continue from your book plan.'):L('请在离开前导出本页进度','Export this session before leaving'));
}
function bkSpeak(which,el){
 const r=bookRun,t=r&&BK.step(r);if(!r||!t||t.task!=='listen'||BK.feedback(r)||bkMeaningSteps.has(t))return;
 const box=$('#bk-listen-status'),w=BK.index[t.k],phrase=which==='phrase';if(!box||!el)return;
 const ready=()=>bkHeardSteps.has(t),finished=()=>ready()?L('听完了，写出你听到的单词','Type the word you heard'):L('点喇叭，从头再听一遍','Tap the speaker to replay');
 const label=phrase?w.usage.en:w.en;
 media.play(label,el,which==='slow'?.75:state.prefs.rate,i=>{
   box.textContent=i<0?finished():phrase?L('正在播放搭配','Playing a phrase'):L('正在朗读单词','Playing the word');
 },0,'',false,{natural:true,clipOnly:true,done(){
   if(!box.isConnected||bookRun!==r||BK.step(r)!==t||BK.feedback(r))return;
   if(!phrase)bkHeardSteps.add(t);
   box.textContent=ready()?finished():L('再听一下中间的单词，就可以作答了','Listen to the word again to start typing');
   if(!ready())return;
   for(const a of ['bk-skip','bk-hint','bk-show','bk-submit']){const n=$('[data-a="'+a+'"]');if(n)n.disabled=a==='bk-submit'&&!r.draft.trim()}
 },onFail(){box.textContent=ready()?L('播放失败，可重试或继续作答。','Playback failed. Retry or keep going.'):L('示范音暂不可用。可重试或切换到看义拼写。','Audio unavailable. Retry or switch to a definition.')}});
}
function bkAuto(){
 if(!bookRun||!state.prefs.auto||BK.feedback(bookRun))return;
 if(BK.step(bookRun)?.task==='listen'){bkSpeak('word',$('.bk-ear-main'));return}
 if(BK.step(bookRun)?.task!=='choose')return;
 const el=$('.bk-recall .sound');
 if(el)media.autoPlay(el.dataset.p,el,state.prefs.rate);
}
function bkLaunch(r){
 if(!r){toast(L('这个范围暂时没有能练习的单词','No words to practise in this selection'));return}
 if(!['cards','recap'].includes(route))bookExitTo=route;
 bookRun=r;
 if(r.kind!=='drill')persist();
 go('cards');bkAuto();
}
function bkFree(keys,task,id=''){
 bkLaunch(BK.drill(B(),keys,today(),task,id));
}
function bkRepaint(scroll=true){
 media.stop();render(scroll);
}
function bkAnswer(action,value=''){
 const r=bookRun;
 if(!r||!bookDayOK())return;
 if(action==='spell'&&BK.nudge(r,value)){
   pendingBookDraft=null;
   if(r.kind!=='drill')persist();
   bkRepaint();$('#bk-input')?.focus();return;
 }
 if(!BK.grade(B(),r,today(),action,value))return;
 pendingBookDraft=null;
 persist();bkRepaint();
 if(state.prefs.auto&&['spell','cloze'].includes(BK.step(r).task)){
   const el=BK.step(r).task==='cloze'?$('.bk-complete .sound'):$('.bk-details .sound');if(el)media.autoPlay(el.dataset.p,el,state.prefs.rate);
 }
}
let bookSaveTimer=0,pendingBookDraft=null;
function saveBookDraft(){
 const r=pendingBookDraft;pendingBookDraft=null;
 clearTimeout(bookSaveTimer);
 if(r&&B().runs[r.kind==='other'?'other':r.id]===r&&!BK.feedback(r))persist();
}
window.addEventListener('pagehide',saveBookDraft);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveBookDraft()});
function bookInput(el){
 if(el.id==='bk-search'){bookView.query=el.value;bookView.page=0;updateBookList()}
 if(el.id==='bk-input'&&bookRun){
    bookRun.draft=el.value.slice(0,64);
    if(bookRun.kind!=='drill'){
       pendingBookDraft=bookRun;
       clearTimeout(bookSaveTimer);bookSaveTimer=setTimeout(saveBookDraft,450);
    }
    const btn=$('[data-a="bk-submit"]');if(btn)btn.disabled=!bkCanSubmit(BK.step(bookRun))||!bookRun.draft.trim();
 }
}
function refreshBookMarks(k){
 const on=B().stars.includes(k);
 for(const node of $$('[data-a="bk-star"]')){
   if(node.dataset.p!==k)continue;
   node.classList.toggle('on',on);node.setAttribute('aria-pressed',String(on));
   node.title=on?L('取消词书收藏','Unsave word'):L('收藏词书单词','Save word');node.setAttribute('aria-label',node.title);
 }
 if(route==='browse'&&bookView.kind==='stars')updateBookList();
 if(route==='library')$('#shelf-search').innerHTML=libraryBookSearch();
}
function quizGroup(){
 const whole=bookListKeys(),list=whole.slice(bookView.page*20,bookView.page*20+20);
 if(!list.length)return;
 const parts=[list.slice(0,10),list.slice(10)].filter(q=>q.length);
 sheet('bk-group',L('练习这一组','Practise set'),L('<div class="info-body bk-extras"><p>每轮最多 10 词，首答单独记录为加练，复习日期保持不变。</p>','<div class="info-body bk-extras"><p>Up to 10 words. First attempts count as extra practice and leave review dates unchanged.</p>')+
 parts.map((group,i)=>L('<div><h3>第 ','<div><h3>No.  ')+(i*10+1)+' – '+(i*10+group.length)+L(' 词</h3><p lang="en">',' words</h3><p lang="en">')+esc(group.slice(0,3).map(k=>BK.index[k].en).join(' · '))+(group.length>3?' …':'')+'</p><div class="sheet-actions bk-four">'+button('bk-unit',L('看词选义','Match meaning'),'soft-btn',i+'|choose')+button('bk-unit',L('看义拼写','Spell'),'soft-btn',i+'|spell')+button('bk-unit',L('听音拼写','Dictation'),'soft-btn',i+'|listen')+button('bk-unit',L('例句填空','Example gap'),'primary',i+'|cloze')+'</div></div>').join('')+'</div>');
}
function bookAction(a,p='',el){
 if(!bookDayOK())return;
 const s=B(),d=today(),r=bookRun;
 if(!['cards','recap'].includes(route))cycleDay();
 switch(a){
 case 'bk-mode':
   if(p==='book'&&!s.active){shelfFilter='全部';go('books');return}
   if(!['book','scene'].includes(p))return;
   s.mode=p;statsMode='';persist();
   if(route==='home')render(true);else go('home');return;
 case 'bk-settings':if(p)selectBook(p);else{closePanel();shelfFilter='全部';go('books')}return;
 case 'bk-shelf':shelfFilter='全部';go('books');return;
 case 'bk-group':shelfFilter=p;render();return;
 case 'bk-plan':selectBook(p,route==='browse'&&bookView.preview&&bookPrefs?.id===p);return;
 case 'bk-pref':{
    const [k,v]=p.split('|');
    if(!bookPrefs)return;
    bookPrefs[k]=k==='goal'?Number(v):v;
    if(k==='order'&&v==='shuffle')bookPrefs.seed=(Date.now()>>>0)||1;
    selectBook(bookPrefs.id,true);$$('[data-a="bk-pref"]').find(b=>b.dataset.p===p)?.focus({preventScroll:true});return;
 }
 case 'bk-confirm':
   if(bookPrefs?.id!==p||!BK.configure(s,p,bookPrefs))return;
   statsMode='';bookPrefs=null;persist();go('home');return;
 case 'bk-tab':statsMode=p;render(true);return;
 case 'bk-stats':statsMode='book';go('progress');return;
 case 'bk-back':back('books');return;
 case 'bk-dict':openBookList('','all','',true);return;
 case 'bk-results':openBookList('','all',p);return;
 case 'bk-view':openBookList(p);return;
 case 'bk-in':openBookList(s.active,p);return;
 case 'bk-all':openBookList('',p);return;
 case 'bk-clear':openBookList(bookView.id);return;
 case 'bk-flip':bookView.page+=Number(p);updateBookList(true);return;
 case 'bk-kind':bookView.kind=p;bookView.page=0;render();$$('[data-a="bk-kind"]').find(b=>b.dataset.p===p)?.scrollIntoView({block:'nearest',inline:'nearest'});return;
 case 'bk-hide':bookView.hidden=!bookView.hidden;render();return;
 case 'bk-word':bkWordSheet(p);return;
 case 'bk-known':{
   const on=BK.toggle(s.known,p);persist();bkWordSheet(p);
   if(route==='browse')updateBookList();
   if(route==='library')$('#shelf-search').innerHTML=libraryBookSearch();
   toast(on?L('已暂停这个词在所有词书中的复习','Paused reviews across all books'):L('已移出熟词，恢复原有学习进度','Reviews resumed with previous progress'));return;
 }
 case 'bk-star':BK.toggle(s.stars,p);persist();refreshBookMarks(p);return;
 case 'bk-notice':bookSource();return;
 case 'bk-help':sheet('bk-help',L('词书学习规则','How book practice works'),'<div class="info-body">'+bookRules()+'</div>');return;
 case 'bk-quiz-group':quizGroup();return;
 case 'bk-unit':{
   const [half,task]=p.split('|'),start=bookView.page*20+Number(half)*10;
   bkFree(bookListKeys().slice(start,start+10),task,bookView.id);return;
 }
 case 'bk-practice':bkFree([p],'spell',bookView.id);return;
 case 'bk-cloze':
   if(p&&BK.valid(p)&&!['cards','recap','run','role','ear','radio','pairs'].includes(route))bkFree([p],'cloze',bookView.id);
   else if(!p&&route==='recap'&&r)bkFree(BK.recap(r).keys,'cloze',r.id);
   return;
 case 'bk-start':{
   if(!s.active)return;
   if(p==='recall'){
     const keys=BK.filter(s,BK.books[s.active].words,'','learned',d);
     bkFree(M.shuffled(keys.length?keys:BK.books[s.active].words,s.rounds+d),'choose',s.active);
   }else{
     const group=BK.begin(s,s.active,d,p||'daily');
     if(!group){persist();go('home',false);toast(L('这组单词已在其他词书中完成','Already completed in another book'));return}
     bkLaunch(group);
   }
   return;
 }
 case 'bk-retry':if(r)bkFree(BK.recap(r).weak,BK.step(r)?.task||r.items[0].task,r.id);return;
 case 'bk-leave':bookExit();return;
 }
 if(!r||route!=='cards')return;
 const task=BK.step(r);
 if(!bkCanSubmit(task)&&['bk-submit','bk-show','bk-skip','bk-hint'].includes(a)){toast(L('先听完单词，或改用看义拼写。','Listen first or spell from the definition.'));return}
 switch(a){
 case 'bk-sound':bkSpeak(p,el);return;
 case 'bk-by-meaning':if(task?.task!=='listen'||BK.feedback(r))return;bkMeaningSteps.add(task);bkRepaint();$('#bk-input')?.focus();return;
 case 'bk-fuzzy':case 'bk-options':
   if(BK.feedback(r)||r.options||BK.step(r)?.task!=='choose')return;
   r.options=true;r.hint=a==='bk-fuzzy';if(r.kind!=='drill')persist();bkRepaint();return;
 case 'bk-hint':r.hint=true;if(r.kind!=='drill')persist();bkRepaint(false);$('#bk-input')?.focus();return;
 case 'bk-submit':if(!r.draft.trim()){$('#bk-input')?.focus();return}bkAnswer(task?.task==='listen'?'listen':task?.task==='cloze'?'cloze':'spell',r.draft);return;
 case 'bk-answer':bkAnswer('choose',p);return;
 case 'bk-show':bkAnswer('show');return;
 case 'bk-skip':bkAnswer('skip');return;
 case 'bk-undo':
   if(r.results[r.pos]?.status!=='skip')return;
   r.results.pop();s.known=s.known.filter(k=>k!==BK.step(r).k);persist();bkRepaint();return;
 case 'bk-next':
   if(!BK.feedback(r))return;
   if(BK.advance(s,r))route='recap';
   persist();bkRepaint();if(route==='cards')bkAuto();return;
 }
}
function bookHotkey(e){
 if(e.key==='Escape'){e.preventDefault();bookExit();return}
 if(route!=='cards'||!bookRun||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){
   const button=BK.feedback(bookRun)?$('[data-a="bk-next"]'):$('[data-a="bk-options"]');
   if(button){e.preventDefault();button.click()}
 }
 if(/^[1-4]$/.test(e.key)&&!BK.feedback(bookRun)&&bookRun.options){e.preventDefault();$$('[data-a="bk-answer"]')[Number(e.key)-1]?.click()}
}
