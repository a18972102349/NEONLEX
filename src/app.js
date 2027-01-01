let englishMode=false;
const L=(zh,en)=>englishMode?en:zh;
const M=globalThis.WordbayMemory,SCENES=globalThis.WordbayScenes;
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const screenEl=$('#screen'),panel=$('#panel');
const KEY='wordbay.zh.study.v1', today=()=>M.day();
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const txt=t=>esc(t).replaceAll('&#39;','’');
const cnDay=n=>(englishMode?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['日','一','二','三','四','五','六'])[M.fromDay(n).getUTCDay()];
const timeText=d=>englishMode?M.fromDay(d).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"}):(M.fromDay(d).getUTCMonth()+1)+'月'+M.fromDay(d).getUTCDate()+'日';
const ico=(key,size=21,sw=1.9)=>'<svg class="ico ico-'+key+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(GLYPHS[key]||[]).map(([el,p])=>'<'+el+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>';
function button(action,inside,cls='',param='',label='',attrs=''){
 return '<button type="button" data-a="'+action+'" data-p="'+esc(param)+'" class="'+cls+'"'+(label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':'')+' '+attrs+'>'+inside+'</button>';
}
const iconB=(a,i,label,p='',cls='')=>button(a,ico(i,22),'icon-btn '+cls,p,label);
const audioB=(line,extra='',name=L('朗读英语','Read aloud'),k=0)=>button('play',ico('Volume2',20),'icon-btn sound '+extra,line,name,'data-voice="'+k+'"');
const A=(v)=>v?' aria-pressed="true"':' aria-pressed="false"';
const toggle=(arr,id)=>arr.includes(id)?arr.filter(t=>t!==id):arr.concat(id);
const ymd=()=>new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0')+'-'+String(new Date().getDate()).padStart(2,'0');
const chip=(a,p,s,on)=>button(a,s,'chip'+(on?' active':''),p,'',A(on));
const mainTitle=(h,tools='',sub='')=>'<div class="page-heading"><div><h1>'+h+'</h1>'+(sub?'<p>'+sub+'</p>':'')+'</div>'+tools+'</div>';
function emphasize(line,target){
 const i=M.locate(line,target)[0]??-1;
 return i<0?txt(line):txt(line.slice(0,i))+'<em>'+txt(line.slice(i,i+target.length))+'</em>'+txt(line.slice(i+target.length));
}
let flashTimer=0;
function toast(t){
 const el=$('#notice');(panel.open?panel:document.body).append(el);el.textContent=t;el.classList.add('on');clearTimeout(flashTimer);
 flashTimer=setTimeout(()=>{el.classList.remove('on');el.textContent=''},3700);
}
let storage='ok',saved='',warning='';
function virgin(){
 const fresh=M.blank();fresh.prefs.theme='dark';
 return {...fresh,books:BK.fresh(),lab:WordbayListening.blank(),reading:RC.blank(),stories:EPS.blank()};
}
function restoreApp(data){
 const next=M.restore(data,BASE,SCENES);
 next.books=data.books===undefined?BK.fresh():BK.restore(data.books);
 next.lab=WordbayListening.restore(data.lab,WordbayEar.lessons,TALK,BK.hearingTerms,BK.catalog);
 next.stories=EPS.restore(data.stories,STORIES);
 next.reading=RC.restore(data.reading,PRESS.catalog,RF.checkBook);
 return next;
}
function readState(){
 storage='ok';warning='';
 try {
   const ls=window.localStorage;
   saved=ls.getItem(KEY)||'';
   if(!saved){ls.setItem(KEY+'.probe','1');ls.removeItem(KEY+'.probe');return virgin()}
   try{return restoreApp(JSON.parse(saved))}
   catch{storage='invalid';warning=L('本机记录无法读取，原数据已保留。当前练习仅在本页有效。','Saved data could not be read. The original is safe. This session will stay on this page only.');return virgin()}
 }catch{storage='none';warning=L('浏览器限制了本机存储。离开前请在设置中导出进度。','Local storage is unavailable. Export your progress from Settings before you leave.');return virgin()}
}
let state=readState(),words,byID;
englishMode=state.prefs.englishOnly;
function indexWords(){words=[...BASE,...state.custom];byID=Object.fromEntries(words.map(w=>[w.id,w]))}
indexWords();
function persist(force=false){
 if(storage==='invalid'&&!force)return false;
 try{
   if(!force&&(localStorage.getItem(KEY)||'')!==saved){
     storage='conflict';warning=L('另一个页面更新了进度。请先导出本页备份，再刷新读取新进度。','Another tab saved progress. Export a backup of this tab before refreshing.');
     toast(warning);return false
   }
   state.rev++;const json=JSON.stringify(state);localStorage.setItem(KEY,json);saved=json;storage='ok';warning='';return true;
 }catch{storage='none';warning=L('当前无法保存到本机。请从学习设置导出进度。','Unable to save locally. Export your progress in Settings.');toast(warning);return false}
}
const lesson=id=>SCENES.find(s=>s.id===id)||SCENES[0];
const lessonName=id=>id==='mine'?L('我的单词','My words'):lesson(id).title;
const inScene=id=>words.filter(w=>w.scene===id);
const currentPlan=(extra=false)=>M.plan(state,today(),SCENES,words,extra);
const activeScene=()=>{
 const p=currentPlan(),focus=state.session?.picked[0]||p.picks[0]?.id||currentPlan(true).picks[0]?.id;
 return focus&&byID[focus]?.scene!=='mine'?lesson(byID[focus].scene):M.priorityScene(state,SCENES,p);
};
const media=createMedia(toast,paintRecorder,()=>state.prefs.voice);
function cycleDay(save=true){
 const d=today();let change=BK.retire(state.books,d);
 if(state.session&&state.session.day!==d){state.session=null;change=true}
 if(change&&save)persist();
 return change;
}
cycleDay();
let editID='';
let route='home',currentLesson='cafe',passage={zh:false,hidden:false,selected:-1,model:false,opened:[]},
 sceneFilter='全部',sceneQuery='',libraryFilter='全部',libraryQuery='',libScene='',maxWords=24,
 run=null,inputDraft='',arranged=[],transfer=false,answeredInput='',settings=null,modal='',lastPanelFocus=null,importData=null;
const modeLabels=()=>({
 listen:{title:L('单词听写','Dictation'),short:L('听写','Listen'),hint:L('听读音，写单词','Spell what you hear'),color:'sky',icon:'Headphones'},
 gap:{title:L('语境填空','Fill the gap'),short:L('填空','Gaps'),hint:L('在句子里用词','Use words in context'),color:'apricot',icon:'PenLine'},
 build:{title:L('连词成句','Build a sentence'),short:L('组句','Build'),hint:L('练习英文语序','Put words in order'),color:'lilac',icon:'Layers'},
 speak:{title:L('口语跟读','Shadowing'),short:L('跟读','Speak'),hint:L('对照自己的发音','Compare your voice'),color:'sea',icon:'Mic'}
});
let modes=modeLabels();
const tabLabels=()=>[['home','House',L('今日','Today')],['books','LibraryBig',L('词书','Books')],['reading','BookText',L('阅读','Read')],['scenes','Compass',L('场景','Scenes')],['library','BookOpen',L('单词本','Words')],['progress','ChartNoAxesCombined',L('进度','Stats')]];
let tabs=tabLabels();
function nav(){
 const active=route==='browse'?'books':route==='lesson'?'scenes':route==='faults'?'library':route;
 return L('<nav class="nav" aria-label="主导航">','<nav class="nav" aria-label="Main navigation">')+tabs.map(([id,icon,t])=>button('nav',ico(icon,22,active===id?2.4:1.9)+'<span>'+t+'</span>','nav-item '+(active===id?'active':''),id,'',active===id?'aria-current="page"':'')).join('')+'</nav>';
}
function header(){
 return '<header class="header"><div class="container header-inner">'+neonLogo()+nav()+'<div class="header-tools">'+iconB('lookup','Search',L('搜索单词','Find a word'))+iconB('settings','Settings',L('学习设置','Settings'))+'</div></div></header>';
}
function empty(i,title,detail,act='',label=''){
 return '<div class="empty"><div>'+ico(i,30)+'</div><h3>'+title+'</h3><p>'+detail+'</p>'+(act?button(act,label,'soft-btn'):'')+'</div>';
}
function warnBar(){return warning?'<div class="warn">'+ico('Info',17)+esc(warning)+'</div>':''}
function render(top=false){
 if(narr)narr.stop();
 const focus=['cards','recap','ear','radio','pairs','reader','novel','recollect','episodes','story','listenbook','listenquiz'].includes(route)||route==='run'||route==='finish'||route==='role';
 document.body.classList.toggle('focus-page',focus);
 const pages={home,episodes:epShelf,story:epPlayer,listenbook:epBook,listenquiz:epReview,reading:litShelf,novel:litNovel,recollect:litDrill,reader:readerPage,ear:earPage,radio:radioPage,pairs:pairPage,books:shelfPage,browse:bookListPage,cards:bookQuizPage,recap:bookEndPage,scenes:sceneList,lesson:lessonPage,library:wordLibrary,progress:progressPage,run:practicePage,finish:finishPage,role:rolePage,faults:faultPage};
 let title=tabs.find(x=>x[0]===route)?.[2]||({episodes:L('有声短篇','Audio stories'),story:L('每日听读','Daily listening'),listenbook:L('复听本','Listening notebook'),listenquiz:L('复听练习','Listening review'),novel:L('英文阅读','Reading'),recollect:L('原句复习','Recall'),reader:L('粘贴朗读','Read aloud'),ear:L('长句精听','Listening'),radio:L('随身听','Audio'),pairs:L('一词两音','Two sounds'),books:L('选择词书','Word books'),browse:L('词表与词典','Words and dictionary'),cards:L('词书学习','Book practice'),recap:L('词书小结','Book results'),lesson:lesson(currentLesson).title,run:run?.title,finish:L('本组小结','Set complete'),role:L('角色对练','Role-play'),faults:L('错题本','Mistakes')})[route]||L('英语学习','Learn English');
 document.title=titleInMode(title)+L(' · 霓语 NEONLEX',' · NEONLEX');
 screenEl.innerHTML=(focus?'':header())+'<main id="main" tabindex="-1" class="container '+route+'-page">'+warnBar()+pages[route]()+'</main>';
 if(route==='novel')litMount();
 if(route==='story')epMount();
 if(top){window.scrollTo(0,0);$('#main')?.focus({preventScroll:true})}
}
const trail=[];
function go(to,track=true){
 if(route==='novel')litLeave();
 if(route==='radio')radioStop();
 closePanel();media.release();
 if(track&&route!==to&&!['cards','recap','novel','recollect'].includes(route)&&route!=='finish'&&route!=='run'&&route!=='role'){
   trail.push({route,bookView:route==='browse'?{...bookView}:null,lesson:currentLesson,y:window.scrollY});
   try{history.pushState({wordbay:true,depth:trail.length},'')}catch{}
 }
 route=to;render(true);
}
function back(fallback='home'){
 if(route==='reader'&&rdBackToText())return;
 if(route==='novel')litLeave();
 if(route==='radio')radioStop();
 closePanel();media.release();
 if(trail.length&&history.state?.wordbay){history.back();return}
 const prev=trail.pop();if(prev?.bookView)bookView=prev.bookView;route=prev?.route||fallback;render(true);
}
function tabTo(page){
 if(!tabs.some(t=>t[0]===page))return;
 if(route===page){window.scrollTo({top:0,behavior:neonMotion()?'smooth':'instant'});return}
 go(page);
}
window.addEventListener('popstate',()=>{
 if(route==='novel')litLeave();
 if(route==='radio')radioStop();
 closePanel();media.release();actor=null;const prev=trail.pop();
 saveBookDraft();bookRun=null;if(prev?.bookView)bookView=prev.bookView;route=prev?.route||'home';if(prev)currentLesson=prev.lesson;
 if(run&&route!=='run'&&route!=='finish'){run=null;inputDraft=''}
 render(true);if(prev?.y)window.scrollTo(0,prev.y);
});
function sheet(key,title,contents,modifier='',preserve=false){
 if(modal==='sl'&&key!=='sl')slEnd();
 if(narr)narr.stop();
 if(!panel.open){
   if(route==='radio')radioStop();
   lastPanelFocus=document.activeElement;
   if(media.waiting||media.recording){media.release();paintRecorder()}
   else media.stop();
 }
 const prev=panel.querySelector('.sheet-scroll')?.scrollTop||0;
 const notice=$('#notice');if(notice&&panel.contains(notice))document.body.append(notice);
 modal=key;
 panel.className='panel '+modifier;
 panel.innerHTML='<div class="sheet-bar"><h2 id="panelTitle">'+title+'</h2>'+iconB('close','X',L('关闭','Close'))+'</div><div class="sheet-scroll">'+contents+'</div>';
 if(!panel.open){panel.showModal();document.body.classList.add('locked')}
 if(preserve)panel.querySelector('.sheet-scroll').scrollTop=prev;
}
function closePanel(){
 if(modal==='sl')slEnd();
 if(panel.open){const n=$('#notice');if(n&&panel.contains(n))document.body.append(n);panel.close();panel.replaceChildren();document.body.classList.remove('locked');media.stop();lastPanelFocus?.focus?.({preventScroll:true})}
 if(modal==='sampler')trial=null;
 litDismiss();
 modal='';nlDraft=null;importData=null;setAppearance();batchPreview=null;batchText='';
}
panel.addEventListener('cancel',e=>{e.preventDefault();closePanel()});
panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel()}});
function star(w,extra=''){
 const on=state.stars.includes(w.id);
 return button('star',ico('Bookmark',21),'icon-btn star '+(on?'on ':'')+extra,w.id,on?L('取消收藏','Unsave word'):L('收藏词条','Save word'),A(on));
}
function imageScene(s,cls=''){
 const i=s.art;const atlas=['town','away','city','friends'][Math.floor(i/6)];
 return '<div class="scene-visual '+cls+'"><div class="atlas '+atlas+'" style="--x:'+((i%3)*50)+'%;--y:'+(Math.floor((i%6)/3)*100)+'%" aria-hidden="true"></div></div>';
}
function sceneCard(s){
 const complete=state.doneScenes.includes(s.id);
 return button('lesson',imageScene(s)+'<div class="scene-text"><h3>'+s.title+'</h3><p lang="en">'+(englishMode?appLabel(s.group):s.en)+'</p></div><span class="scene-tag">'+(state.roles.some(k=>k.startsWith(s.id+'|'))?ico('Mic',14)+L(' 已对练',' Practised'):complete?ico('Check',14)+L(' 已读',' Read'):s.level)+'</span>','scene-card',s.id,s.title+L('，',', ')+s.level+L('，',', ')+s.en);
}
function section(h,cta='',a=''){
 return '<div class="section-title"><h2>'+h+'</h2>'+(cta?button(a,cta,'text-btn'):'')+'</div>';
}
function wordLine(w,small=false){
 const m=state.memo[w.id];
 const label=m?(m.due<=today()?L('待复习','Due'):m.stage===0?L('待巩固','Tricky'):nowLabel(m.due)+L('复习','')):'';
 return '<div class="word-line">'+audioB(w.en,'subtle',L('朗读 ','Play ')+w.en)+button('word','<span lang="en">'+txt(w.en)+'</span><small>'+esc(gloss(w))+'</small>','word-link',w.id)+(small?'':label?'<span class="word-badge '+(m.stage===0?'caution':'')+'">'+label+'</span>':'')+star(w,'subtle')+'</div>';
}
function wordTitleClass(w){
 const longest=Math.max(...w.en.split(/\s+/).map(t=>t.length));
 return 'word-title'+(longest>19?' long-lexeme':longest>=11?' mid-lexeme':'');
}
function wordBody(w,full=false){
 return '<div class="lex-top"><span class="tag">'+esc(lessonName(w.scene))+'</span>'+star(w)+'</div><div class="'+wordTitleClass(w)+'"><h1 lang="en">'+txt(w.en)+'</h1>'+audioB(w.en,'',L('朗读 ','Play ')+w.en)+'</div>'+
 (w.ipa?L('<p class="ipa" lang="en-US">美 &nbsp;/','<p class="ipa" lang="en-US">US &nbsp;/')+esc(w.ipa)+'/</p>':'')+
 '<div class="definition"><span>'+esc(partOfSpeech(w.pos))+'</span><strong>'+esc(gloss(w))+'</strong></div>'+
 (w.ex?'<div class="example"><div class="row-start"><p lang="en">'+emphasize(w.ex,w.en)+'</p>'+audioB(w.ex,'subtle',L('朗读例句','Play example'))+'</div>'+(!englishMode&&w.tr?'<p class="cn">'+esc(w.tr)+'</p>':'')+'</div>':'')+
 (!englishMode&&w.note?'<div class="note">'+ico('Lightbulb',18)+'<div>'+esc(w.note)+'</div></div>':'')+
 lexCaption(w.en)+(full?(w.alts?.length?L('<p class="meta word-alts">相关表达　','<p class="meta word-alts">Related expressions ')+w.alts.map(t=>txt(t)).join(L('、',', '))+'</p>':'')+memoryStatus(w)+(state.memo[w.id]?.probe?'<div class="memory-line">'+ico('BookOpenCheck',16)+L('<span>满一周后首次到期 · ','<span>First review after a week · ')+(state.memo[w.id].probe.success?L('独立答对','Unaided'):L('需要巩固','Practise again'))+'</span><b>'+timeText(state.memo[w.id].probe.day)+'</b></div>':''):'');
}
function memoryStatus(w){
 const m=state.memo[w.id];
 return m?'<div class="memory-line">'+ico('CalendarDays',18)+L('<span>计划首答 ','<span>Attempts ')+m.attempts+L(' 次 · ',' · ')+(m.stage===0?L('待巩固','Tricky'):m.stage>=3?L('连续答对 ','Streak ')+m.stage+(m.stage===6?L(' 次以上','+'):L(' 次','')):L('连续答对 ','Streak ')+m.stage+L(' 次',''))+'</span><b>'+nowLabel(m.due)+(m.due>=today()?L('复习',''):'')+'</b></div>':L('<p class="meta">尚未进入复习计划</p>','<p class="meta">No scheduled review yet</p>');
}
function openWord(id){
 const w=byID[id];if(!w)return;
 sheet('word',L('词条详情','Word details'),'<div class="word-detail">'+wordBody(w,true)+(w.scene==='mine'?button('edit',ico('PencilLine',17)+L('编辑词条','Edit entry'),'text-btn',id):'')+'<div class="sheet-actions">'+button('one-practice',ico('PenLine',18)+L('练习这个词','Practise word'),'soft-btn',id)+button('study-word',state.memo[id]?(state.memo[id].due<=today()?L('现在复习','Review now'):L('提前练习','Practise early')):L('学习并安排复习','Start learning'),'primary',id)+'</div></div>');
}
