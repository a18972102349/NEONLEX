function patchStar(id){
 state.stars=toggle(state.stars,id);persist();
 $$('[data-a="star"]').filter(x=>x.dataset.p===id).forEach(x=>{
   const on=state.stars.includes(id);x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on));
   x.title=on?L('取消收藏','Unsave word'):L('收藏词条','Save word');x.setAttribute('aria-label',x.title);
 });
 if(route==='library'&&libraryFilter==='收藏')$('#word-results').innerHTML=wordResults();
}
function selectAnswer(){
 if(!run||run.feedback)return;
 const a=run.queue[run.idx],w=byID[a.id];
 if(a.type==='build'){
  if(arranged.length!==mixPieces.length)return;
  answeredInput=arranged.map(j=>mixPieces[j]).join(' ');submitGrade(M.normal(answeredInput)===M.normal(w.ex||w.en));return;
 }
 if(!['gap','retry','listen'].includes(a.type))return;
 const proposedAnswer=tileSet?M.tileAnswer(tileSet,tileOrder):$('#answer')?.value?.trim()||'';
 if(!proposedAnswer){$('#answer')?.focus();return}
 const match=M.matchWord(M.promptFor(w,a),proposedAnswer,a.type==='listen'&&!transfer);
 if(match==='other'||match==='near'){
   otherAnswer={word:proposedAnswer,near:match==='near'};
   inputDraft='';tileOrder=[];tileSet=null;render();$('#answer')?.focus();
   $('.other-answer')?.scrollIntoView({block:'nearest'});return;
 }
 answeredInput=proposedAnswer;otherAnswer=null;
 submitGrade(match==='target');
}
function downloadJSON(raw){
 if(window.WordbayHost){window.WordbayHost.save(raw?saved:JSON.stringify(state),raw);return}
 try{
 const blob=new Blob([raw?saved:JSON.stringify(state)],{type:'application/json'}),url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='NEONLEX-'+ymd()+(raw?'-raw':'')+'.json';
 panel.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
 }catch{toast(L('当前浏览器无法导出文件。请用系统浏览器打开。','This browser cannot export files. Open the app in your system browser.'))}
}
async function importJSON(file){
 if(!file)return;
 const el=$('#restore-feedback');
 try{
   if(file.size>6*1024*1024)throw Error();
   const next=restoreApp(JSON.parse(await file.text()));
   if(modal!=='backup'||!el.isConnected)return;
   importData=next;
   el.innerHTML=L('<div class="restore-info"><p>备份中有 ','<div class="restore-info"><p>This backup contains ')+Object.keys(next.memo).length+L(' 个场景已学词、',' scene words, ')+Object.keys(next.books.memo).length+L(' 个词书已学词、',' book words, ')+next.custom.length+L(' 个自建词条、',' personal entries, ')+next.reading.books.length+L(' 本导入读物和 ',' imported texts and ')+next.reading.cards.length+L(' 条摘词。将替换当前进度，原有记录不会合并。</p>',' saved reading words. Restoring replaces all current data.</p>')+button('restore',L('确认替换当前记录','Replace current data'),'secondary wide danger')+'</div>';
 }catch{importData=null;el.textContent=L('文件无法识别或记录不完整，当前进度未更改。','Invalid or incomplete backup. No data was changed.')}
}
function refreshLibrary(){
 maxWords=24;
 const extra=$('#shelf-search');if(extra)extra.innerHTML=libraryBookSearch();
 const el=$('#word-results');if(el)el.innerHTML=wordResults();
}
function cleanLibrary(){
 libraryQuery='';libraryFilter='全部';libScene='';maxWords=24;
}
function updateSection(el,html){media.stop();const node=$(el);if(node)node.innerHTML=html}
function leavePractice(){
 const save=run?.kind==='plan';
 run=null;inputDraft='';back();
 if(save)toast(storage==='ok'?L('进度已保存，可从今日页继续','Saved. Resume from Today.'):L('本页暂存进度，关闭前请先导出备份','Export a backup before closing this session.'));
}
function handleAction(a,p,el){
 if(a==='neon'||a.startsWith('neon-')){nlClick(a,p,el);return}
 if(a.startsWith('lp-')){lpAction(a,p,el);return}
 if(a.startsWith('cp-')){cpAction(a,p,el);return}
 if(a.startsWith('ep-')){epAction(a,p,el);return}
 if(a.startsWith('sl-')){slAction(a,p,el);return}
 if(a.startsWith('vx-')){vxAction(a,p,el);return}
 if(a.startsWith('narr-')){narrAction(a,p,el);return}
 if(a.startsWith('lit-')){litAction(a,p,el);return}
 if(a.startsWith('pair-')){pairAction(a,p,el);return}
 if(a.startsWith('ear-')){earAction(a,p,el);return}
 if(a.startsWith('rd-')){rdAction(a,p,el);return}
 if(a.startsWith('lex-')){lexAction(a,p,el);return}
 if(a.startsWith('bk-')){bookAction(a,p,el);return}
 const scene=lesson(currentLesson);
 if(route==='run'&&!ensureCurrent())return;
 switch(a) {
 case 'nav':if(p!=='progress')statsMode='';tabTo(p);break;
 case 'back':back();break;
 case 'close':closePanel();break;
 case 'settings':settingsPanel();break;
 case 'offline':offlineState(p);break;
 case 'sampler':case 'sample-track':case 'sample-option':case 'sample-next':case 'sample-use':case 'sample-browse':sampleAction(a,p);break;
 case 'lookup':cleanLibrary();if(route!=='library')tabTo('library');else render(true);$('#search').focus();break;
 case 'method':methodPanel();break;
 case 'backup':backupPanel();break;
 case 'export':downloadJSON(false);break;
 case 'raw':downloadJSON(true);break;
 case 'import':if(window.WordbayHost)window.WordbayHost.open();else{$('#restore-file').value='';$('#restore-file').click()}break;
 case 'restore':{
    if(!importData)return;
    const previous=state,priorStore=storage,priorWarning=warning;
    state=importData;cycleDay(false);
    if(!persist(true)){
      state=previous;storage=priorStore;warning=priorWarning;
      toast(L('本机空间不足或无法写入，未替换原有进度。','Storage unavailable. Your original progress has been kept.'));return;
    }
    litReset();syncLocale();indexWords();setAppearance();cleanLibrary();run=null;resetBookUI();
    go('home',false);toast(storage==='ok'?L('已恢复备份','Backup restored'):warning);break;
 }
 case 'pref':{
    const [k,v]=p.split('|');if(k==='group')settings.priority='';
    settings[k]=['rate','minutes'].includes(k)?Number(v):v;
    media.stop();settingsPanel(true);$$('[data-a="pref"]').find(b=>b.dataset.p===p)?.focus({preventScroll:true});break;
 }
 case 'apply':state.prefs={...settings};syncLocale();persist();closePanel();setAppearance();render();toast(L('学习设置已更新','Settings saved'));break;
 case 'all-scenes':sceneFilter='全部';if(route==='scenes')render(true);else go('scenes');break;
 case 'topic':sceneFilter=p;render();break;
 case 'lesson':showLesson(p);break;
 case 'book-scene':state.bookmarks=toggle(state.bookmarks,p);persist();el.innerHTML=ico(state.bookmarks.includes(p)?'BookmarkCheck':'Bookmark',20)+(state.bookmarks.includes(p)?L('已收藏','Saved'):L('收藏场景','Save scene'));el.classList.toggle('brand-text',state.bookmarks.includes(p));el.setAttribute('aria-pressed',String(state.bookmarks.includes(p)));break;
 case 'blind':
    passage.hidden=!passage.hidden;passage.opened=[];passage.translated=[];
    if(passage.hidden)passage.zh=false;
    $('.conversation').querySelector('[data-a="translate"]')?.classList.toggle('brand-text',passage.zh);
    $('.conversation').querySelector('[data-a="translate"]')?.setAttribute('aria-pressed',String(passage.zh));
    el.innerHTML=ico(passage.hidden?'Eye':'EyeOff',17)+(passage.hidden?L('看原文','Show text'):L('盲听','Listen only'));
    el.classList.toggle('brand-text',passage.hidden);el.setAttribute('aria-pressed',String(passage.hidden));
    updateSection('#lines',passageLines(scene));break;
 case 'translate':
    passage.zh=!passage.zh;passage.translated=[];
    if(passage.zh&&passage.hidden){passage.hidden=false;const b=$('[data-a="blind"]');b.classList.remove('brand-text');b.setAttribute('aria-pressed','false');b.innerHTML=ico('EyeOff',17)+L('盲听','Listen only')}
    el.classList.toggle('brand-text',passage.zh);el.setAttribute('aria-pressed',String(passage.zh));
    updateSection('#lines',passageLines(scene));break;
 case 'reveal-line':{
    const i=+p;
    if(passage.hidden&&!passage.opened.includes(i))passage.opened.push(i);
    else passage.translated=toggle(passage.translated||[],i);
    updateSection('#lines',passageLines(scene));break;
 }
 case 'listen-all':
    media.play(scene.dialogue.map(l=>l[0]),el,state.prefs.rate,i=>{
      el.innerHTML=ico(i<0?'Play':'Square',16)+(i<0?L('连续播放','Play all'):L('停止播放','Stop'));
      $$('.line').forEach((node,j)=>{node.classList.toggle('active',i===j);
        if(i===j){const r=node.getBoundingClientRect();if(r.bottom>innerHeight-90||r.top<80)node.scrollIntoView({block:'center',behavior:neonMotion()?'smooth':'instant'})}
      });
    });break;
 case 'comprehend':{
    if(passage.selected>=0)break;
    passage.selected=+p;
    const st=M.dayStats(state,today());
    if(!st.read.includes(scene.id))st.read.push(scene.id);
    if(!state.doneScenes.includes(scene.id))state.doneScenes.push(scene.id);
    persist();updateSection('#question',questionArea(scene));$('.explain')?.scrollIntoView({block:'nearest'});break;
 }
 case 'relisten':
    passage.selected=-1;
    updateSection('#question',questionArea(scene));
    $('.conversation').scrollIntoView({block:'start'});$('[data-a="listen-all"]').click();break;
 case 'model':case 'custom-talk':case 'vary-slot':case 'save-sentence':case 'saved-lines':case 'show-sentence':case 'practice-line':case 'go-phrase':phraseAction(a,p,el);break;
 case 'play':case 'slow':media.play(p,el,a==='slow'?.8:state.prefs.rate,null,Number(el.dataset.voice||0));break;
 case 'record':media.record();break;
 case 'replay':media.replay(el);break;
 case 'discard':media.discard();break;
 case 'star':patchStar(p);break;
 case 'word':openWord(p);break;
 case 'all-words':cleanLibrary();render(true);break;
 case 'word-filter':libraryFilter=p;maxWords=24;if(p==='自建')libScene='';render();break;
 case 'more-words':maxWords+=24;$('#word-results').innerHTML=wordResults();break;
 case 'add':addPanel();break;
 case 'edit':if(byID[p]?.scene==='mine')addPanel(p);break;
 case 'delete-entry':{
    const affected=state.session?.queue.some(t=>t.id===p||t.choices?.includes(p));
    sheet('delete-entry',L('删除自建词条？','Remove this entry?'),L('<div class="info-body"><p>将从单词本和复习计划中移除「','<div class="info-body"><p>Remove “')+esc(byID[p].en)+L('」。历史练习次数保留。','” from your words and schedule. Past attempts are kept.')+(affected?L('当前计划包含此词，删除后需要重新开始一组。','The current set includes this word. Removing it will restart the set.'):'')+'</p>'+button('confirm-delete',L('确认删除','Remove'),'secondary wide danger',p)+button('edit',L('保留词条','Keep entry'),'soft-btn wide',p)+'</div>');break
 }
 case 'confirm-delete':{
   if(modal!=='delete-entry'||byID[p]?.scene!=='mine')return;
   M.detachCustom(state,p);indexWords();persist();closePanel();render();toast(L('已移除自建词条','Personal word removed'));break
 }
 case 'one-practice':freeStart('gap','selected',[byID[p]]);break;
 case 'practice-filter':freeStart('gap','selected',M.shuffled(filtered(),today()+state.rounds).slice(0,5));break;
 case 'study-word':planStart([byID[p]],L('单词学习','Study'));break;
 case 'study-scene':planStart(inScene(p),lesson(p).title,p);break;
 case 'start':planStart();break;
 case 'resume':proposed=null;planStart();break;
 case 'replace-plan':{
    if(!proposed)return;
    const {selection,title,scene:sceneId}=proposed;proposed=null;
    state.session=null;planStart(selection,title,sceneId);break;
 }
 case 'drill':freeStart(p);break;
 case 'shadow':freeStart('speak','selected',[byID[p]]);break;
 case 'weak':freeStart('gap','weak');break;
 case 'range':openSource();break;
 case 'source':freeStart(run.mode,p);break;
 case 'leave':leavePractice();break;
 case 'next':continueRun();break;
 case 'tiles':case 'tile':case 'undo-tile':case 'type-keys':useTiles(a,p);break;
 case 'hint':
   if(run.feedback)break;run.hinted=true;if(run.kind==='plan')persist();render();$('#answer')?.focus();break;
 case 'as-text':transfer=true;if(run?.kind==='free'&&run.queue[run.idx]?.type==='listen')run.queue[run.idx].type='gap';media.stop();render();break;
 case 'reveal':answeredInput=$('#answer')?.value?.trim()||'';submitGrade(false,'',true);break;
 case 'select-answer':submitGrade(p===run.queue[run.idx].id,p);break;
 case 'submit':selectAnswer();break;
 case 'self':
   if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));break}
   if(M.answer(state,run,today(),p==='yes'))continueRun();break;
 case 'build':if(!arranged.includes(+p))arranged.push(+p);render();break;
 case 'unbuild':arranged.splice(+p,1);render();break;
 case 'reset-build':arranged=[];render();break;
 case 'repeat-missed':freeStart(run.mode||'gap','selected',M.summary(run).missed.map(id=>byID[id]));break;
 case 'again':
   if(run.source==='faults'){const list=M.faultList(state,words,run.mode);if(list.length)freeStart(run.mode,'faults',list);else{run=null;go('faults',false)}}
   else if(run.source==='selected')freeStart(run.mode,'selected',M.shuffled(run.picked.map(id=>byID[id]).filter(Boolean),today()+state.rounds));
   else freeStart(run.mode,run.source);break;
 case 'after-story':run=null;showLesson(p);break;
 case 'return':run=null;go('home',false);break;
 case 'back-faults':run=null;go('faults',false);break;
 case 'after-act':rolePicker(p);break;
 default:extraAction(a,p,el);
 }
}
document.addEventListener('click',e=>{
 const note=$('#notice.on');
 if(note){clearTimeout(flashTimer);note.classList.remove('on');note.textContent=''}
 const el=e.target.closest('button[data-a],.lit-token[data-a]');
 if(!el){const line=e.target.closest('[data-line-toggle]');if(line)handleAction('reveal-line',line.dataset.lineToggle,line);return}
 if(el.disabled||!el.isConnected)return;
 handleAction(el.dataset.a,el.dataset.p,el);
});
document.addEventListener('input',e=>{
 if(e.target.id==='sample-input'&&trial){trial.draft=e.target.value.trim();$('#panel [data-p="commit"]').disabled=!trial.draft}
 if(e.target.id==='answer'){inputDraft=e.target.value;const b=$('[data-a="submit"]');if(b)b.disabled=!inputDraft.trim()}
 bookInput(e.target);
 if(e.target.id==='search'){libraryQuery=e.target.value;refreshLibrary()}
});
document.addEventListener('change',e=>{
 if(e.target.id==='bk-page'){bookView.page=Number(e.target.value);updateBookList(true)}
 if(e.target.id==='scene-select'){libScene=e.target.value;refreshLibrary()}
 if(e.target.id==='restore-file')importJSON(e.target.files[0]);
 if(e.target.id==='priority')settings.priority=e.target.value;
 if(e.target.id==='english-only'){settings.englishOnly=e.target.checked;state.prefs.englishOnly=settings.englishOnly;syncLocale();persist();render();settingsPanel(true);$('#english-only')?.focus({preventScroll:true})}
 if(e.target.id==='nl-still'&&(modal==='settings'||modal==='neon')){nlPreferences().still=e.target.checked;setAppearance()}
 if(e.target.id==='auto')settings.auto=e.target.checked;
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='bk-spell'){bookAction('bk-submit');return}
 if(e.target.id==='answer-form'){selectAnswer();return}
 if(e.target.id==='sample-form'){sampleAction('sample-next','commit');return}
 if(e.target.id==='entry-form'){
   const form=new FormData(e.target);
   try{
     if(!editID&&state.custom.length>=1000)throw Error(L('本机最多保存 1000 个自建词条。','You can save up to 1,000 personal entries.'));
     const old=editID&&byID[editID],keep=englishMode&&old;
     const w=M.makeCustom(editID||newWordID(),form.get('en'),form.get('zh')||keep?.zh||'',form.get('ex')||keep?.ex||'',form.get('tr')||keep?.tr||'');
     if(words.some(t=>t.id!==editID&&M.normal(t.en)===M.normal(w.en)&&t.zh===w.zh))throw Error(L('这个词和释义已在单词本中。','This word and definition are already saved.'));
     if(editID){
       const idx=state.custom.findIndex(t=>t.id===editID);if(idx<0)throw Error(L('找不到这个自建词条','Personal word not found'));
       state.custom[idx]=w;
     }else state.custom.unshift(w);
     if(form.has('priority'))state.prefs.priority='mine';
     indexWords();persist();closePanel();cleanLibrary();libraryFilter='自建';render(true);toast(editID?L('词条已更新','Entry updated'):L('已加入单词本','Word saved'));
   }catch(err){$('#entry-error').textContent=localizedError(err.message)}
 }
});
document.addEventListener('keydown',e=>{
 if(panel.open||e.isComposing||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
 if(route==='novel'||route==='recollect'){litHotkey(e);return}
 if(route==='cards'||route==='recap'){bookHotkey(e);return}
 if(e.key==='Escape'&&['ear','radio','pairs','reader'].includes(route)){e.preventDefault();back();return}
 if(e.key==='Escape'&&route==='role'){e.preventDefault();roleAction('role-exit');return}
 if((e.key==='Enter'||e.key===' ')&&e.target.hasAttribute('data-line-toggle')){e.preventDefault();handleAction('reveal-line',e.target.dataset.lineToggle,e.target);return}
 if(e.key==='Escape'&&route==='run'){e.preventDefault();leavePractice();return}
 if(route!=='run'||!run||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
 const item=run.queue[run.idx];
 if(!run.feedback&&item?.type==='choose'&&/^[1-4]$/.test(e.key)){e.preventDefault();$$('[data-a="select-answer"]')[Number(e.key)-1]?.click()}
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&(run.feedback||item?.type==='learn')){e.preventDefault();continueRun()}
});
function resumeDay(){
 if(!ensureCurrent()||!bookDayOK())return;
 if((cycleDay()&&!['reader','novel','recollect'].includes(route))||(['home','progress','books','reading'].includes(route)&&!panel.open))render();
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(narr)narr.stop();litLeave();media.release();paintRecorder()}else resumeDay();
});
window.addEventListener('pagehide',()=>{litLeave();media.release()});
window.addEventListener('storage',e=>{
 if(e.key===KEY&&e.newValue!==saved){
   if(!run&&!panel.open&&!['cards','recap','role','ear','radio','pairs','reader','novel','recollect'].includes(route)){state=readState();litReset();syncLocale();indexWords();cycleDay();setAppearance();render();toast(L('已同步本机其他页面的进度','Synced progress from another tab'))}
   else{storage='conflict';warning=L('另一页面已修改进度，请先导出本页备份，再刷新。','Another tab has saved progress. Back up this tab before refreshing.');toast(warning)}
 }
});
if(window.WordbayHost){
 const host=window.WordbayHost;
 host.onRead=file=>{if(modal==='backup')importJSON(file)};
 host.onBack=()=>{
    if(panel.open){closePanel();return true}
    if(route==='home')return false;
    if(route==='cards'||route==='recap'){bookExit();return true}
    if(route==='browse'){back('books');return true}
    if(route==='run'){leavePractice();return true}
    if(route==='role'){roleAction('role-exit');return true}
    if(route==='finish'){run=null;go('home',false);return true}
    if(['lesson','faults','ear','radio','pairs','reader','novel','recollect'].includes(route))back();else go('home',false);
    return true;
 };
 host.onHide=()=>{if(narr)narr.stop();litLeave();radioStop();saveBookDraft();media.release();paintRecorder()};
 host.onSystemMode=dark=>{nativeNight=dark;setAppearance()};
}
syncLocale();
render();
