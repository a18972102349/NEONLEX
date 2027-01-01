/* Graded shelf, book planning, local search, offline definitions and book statistics. */
let bookView={id:'',kind:'all',query:'',page:0,hidden:false},bookPrefs=null,shelfFilter='全部',statsMode='';
let bookRun=null,bookExitTo='home';
const B=()=>state.books;
const countText=n=>BK.nums(n);
const bkPct=(n,t)=>!n?'0%':n===t?'100%':n*100<t?L('不足 1%','Under 1%'):Math.floor(n*100/t)+'%';
const getBookChoices=()=>({order:[['guided',L('推荐顺序','Suggested')],['alpha','A–Z'],['shuffle',L('打乱','Shuffle')]],method:[['mix',L('先认后拼','Mixed')],['choose',L('看词选义','Match')],['spell',L('看义拼写','Spell')],['listen',L('听音拼写','Dictation')]]});
let bookChoices=getBookChoices();
const getBookFilters=()=>({all:L('全部','All'),new:L('未学','New'),learned:L('已学','Studied'),due:L('待复习','Due'),weak:L('错词','Missed'),stars:L('收藏','Saved'),known:L('熟词','Known'),stable:L('已巩固','Stable')});
let bkFilters=getBookFilters();
const bkCourse=b=>({primary:L('小学英语','Primary'),junior:L('初中英语','Junior'),senior:L('高中英语','Senior'),cet4:L('大学四级','CET-4'),cet6:L('大学六级','CET-6'),tem8:L('专业八级','TEM-8'),ielts:L('雅思','IELTS'),toefl:L('托福','TOEFL')})[b.id];
const bkNumbers=(n,t)=>'<strong>'+countText(n)+'</strong><span> / '+countText(t)+'</span>';
const bkTrack=(n,t)=>'<div class="track" aria-hidden="true"><i style="width:'+Math.min(100,n/(t||1)*100)+'%"></i></div>';
function cover(b,cls=''){
 return '<span class="bk-cover '+cls+'" aria-hidden="true" style="--bx:'+(b.i%4*100/3)+'%;--by:'+(b.i<4?'0':'100')+'%"><i></i><b lang="en">'+b.code+'</b></span>';
}
function learningModes(book){
 const has=B().active;
 const text=book||has?L('词书背词','Word books'):L('选书背单词','Pick a book');
 return nlTop(L('<div class="bk-modes" role="group" aria-label="今日学习模式">','<div class="bk-modes" role="group" aria-label="Study mode">')+
 button('bk-mode',ico('Compass',19)+L('场景英语','Scenes'),'bk-switch'+(!book?' current':''),'scene','',A(!book))+
 button('bk-mode',ico('LibraryBig',19)+text,'bk-switch'+(book?' current':''),'book','',A(book))+'</div>');
}
function bookRules(){
 return L('<h3>词书 · 先想，再核对</h3><p>每组最多 10 个词，先安排这本书到期的词，再安排新词。复习不占新词名额。默认先看词选义，跨日复习再看中文拼写。选「模糊」会去掉两个干扰项。用过提示、看了答案或答错的词，本组再练一次，明天复习。重练不抬高首答成绩。</p><h3>听音拼写</h3><p>先听完单词再写。可以慢听或听搭配，常见同音词会附中文提示。示范音暂不可用时，点「本题改用看义拼写」后再答题。两种都计入拼写。使用首字母提示后会安排重练。</p><h3>例句填空</h3><p>看英文上下文和译文，补出原句用的词。按原句或已收录的替代拼写核对，其他通顺的写法也可能与原句不同。点提示可看首字母、听完整句子。例句填空只记加练次数，不改变复习日期。</p><h3>今天只练复习</h3><p>当本书同时有到期词和新词时，可在今日计划点「只复习到期词」。这一轮不加新词，结束后可按需继续，也可以直接休息。每天的目标数和已排好的日期不会被改动。</p><h3>查词与拼写</h3><p>常见的复数和动词变形可查到原形。拼写接受词条列出的英美变体，忽略大小写。如果另一个词的词性和部分简释相同，会先提示一次。辨析搭配里的空格不算提示。霓语双解和例句可离线查看，查词无需跳转到浏览器。</p><h3>换书时会发生什么？</h3><p>每本书分别保存计划，词书之间同一拼写共用记录。标为熟词会暂停该词在所有词书里的复习，可以从「熟词」恢复。已学和熟词合计为全书进度。场景词按具体含义单独安排。</p><h3>词书复习间隔</h3><p>独立答对后，依次间隔 1、3、7、14、30、60 天复习，最多 60 天。周期是可检验的学习计划，只统计在本机真正作答的结果。每个学习日按设备当地日期计算。</p>','<h3>Word books · recall before checking</h3><p>Each set has up to ten words. Due reviews come first and do not use up the daily new-word allowance. In mixed mode you recognize a meaning first, then spell the word on a later day. “Unsure” removes two options. Missed or assisted words return later in the set and again tomorrow. Retries leave first-attempt scores unchanged.</p><h3>Dictation</h3><p>Listen before you type. Play slowly or listen to a phrase. A meaning helps distinguish common homophones. If audio is unavailable, switch to spelling from a definition. Both count as spelling. A first-letter hint schedules a retry.</p><h3>Example gap</h3><p>Use context to restore the original word. Listed spelling variants are accepted. A hint shows the first letter and plays the full sentence. This extra practice leaves your schedule unchanged.</p><h3>Review only</h3><p>When both new and due words are available, you can start with due words only. You can stop after this round or continue with new words. Your goal and dates stay the same.</p><h3>Lookup and spelling</h3><p>Search most common plurals or verb forms to find the headword. Spelling ignores case and accepts listed variants. A near match may give you another try. Gaps in contrast examples do not count as help. Definitions and examples work offline.</p><h3>Switching books</h3><p>Each book has its own plan. The same spelling shares one record across books. Marking a word known pauses its reviews everywhere until you restore it. Coverage counts studied and known words. Scene lessons track each sense separately.</p><h3>Review intervals</h3><p>Answers recalled without help return in 1, 3, 7, 14, 30 and 60 days. The maximum is 60 days. Scores reflect real attempts on this device and use local dates.</p>')+button('bk-notice',ico('Info',17)+L('词表来源与许可','Sources and licenses'),'text-btn');
}
function settingsBookLink(){
 const b=BK.books[B().active];
 return button('bk-settings',ico('LibraryBig',21)+'<span><strong>'+(b?L('词书计划 · ','Book plan · ')+bkCourse(b):L('选择单词书','Choose a book'))+'</strong><small>'+(b?L('每天 ','Daily · ')+BK.prefs(B(),b.id).goal+L(' 个新词 · 复习另计',' new, plus reviews'):L('小学到雅思、托福，8 本可选','8 books from Primary to TOEFL'))+'</small></span>'+ico('ChevronRight',18),'bk-pref-link',b?.id||'');
}
function bookSource(){
 sheet('notice',L('词表来源与许可','Sources and licenses'),L('<div class="info-body bk-source"><p>霓语双解由霓语编写，收录 ','<div class="info-body bk-source"><p>NEONLEX includes ')+countText(BK.entries.length)+L(' 个不同拼写和 ',' headwords and ')+TALK.length+L(' 个补充词条。释义、搭配与用法均可离线查阅。词典查询在本机完成。</p><p>书中词量按单册计算，书间存在重复词。部分单词只列常用义，音标和朗读可能采用不同口音。</p><pre>',' additional entries. Definitions, phrases and usage examples are available offline. Dictionary lookups stay on your device.</p><p>Counts are per book and some words overlap. We focus on common senses. Transcriptions and audio may reflect different accents.</p><pre>')+esc(englishMode?englishLicense():BK.notice)+L('</pre><details class="wb-licenses"><summary>模型、运行库和图标许可</summary><pre lang="en">','</pre><details class="wb-licenses"><summary>Models, libraries and icons</summary><pre lang="en">')+esc(WB_CREDITS)+'</pre></details></div>');
}
function externalSearchBox(){
 return button('bk-dict',ico('Search',20)+L('<span>查单词、短语或中文</span><b>霓语双解</b>','<span>Look up words and phrases</span><b>Dictionary</b>')+ico('ChevronRight',15),'bk-dict-search');
}
function shelfTile(b){
 const current=b.id===B().active,s=BK.counts(B(),b.id,today());
 return button('bk-plan',cover(b)+'<span class="bk-tile-copy"><strong>'+bkCourse(b)+'</strong><span>'+countText(b.count)+L(' 词</span>',' words</span>')+
 (s.covered?'<small class="bk-done">'+(s.covered*100<s.count?L('进度 ','Progress ')+s.covered+L(' 词',' words'):bkPct(s.covered,b.count))+'</small>'+bkTrack(s.covered,b.count):'<small lang="en">'+b.code+'</small>')+
 '</span>'+(current?'<i>'+ico('Check',13,2.8)+'</i>':''),'surface bk-tile'+(current?' selected':''),b.id,b.title+L('，',', ')+b.code+L('，',', ')+b.count+L(' 词',' words')+(current?L('，当前选择',', current book'):'')+L('，查看和选用',', view and choose'));
}
function shelfPage(){
 const id=B().active,b=BK.books[id],d=today();
 const p=b&&BK.plan(B(),id,d);
 const top=b?'<section class="bk-active surface"><div>'+cover(b)+L('<div><p class="meta">当前词书 · 每天 ','<div><p class="meta">Current · Daily ')+p.pref.goal+L(' 个新词</p><h2>',' new</p><h2>')+b.title+L('</h2><p class="meta">还有 ','</h2><p class="meta">Left · ')+p.pending+L(' 个新词 · ',' new · ')+p.due.length+L(' 个到期</p></div></div>',' due</p></div></div>')+
 button('bk-mode',p.paused?L('继续学习','Continue'):L('回到计划','Open plan'),'primary tiny','book')+'</section>':'';
 const rows=BK.catalog.filter(x=>shelfFilter==='全部'||x.group===shelfFilter);
 return mainTitle(L('选择单词书','Choose a book'),iconB('bk-notice','Info',L('词表来源与许可','Sources and licenses')),L('8 本分级词书 · 换书保留进度','8 word books · Each saves your place'))+top+
 '<div class="bk-shelf-tools">'+externalSearchBox()+'<div class="filters bk-groups">'+['全部','基础教育','大学考试','出国考试'].map(t=>chip('bk-group',t,appLabel(t),shelfFilter===t)).join('')+'</div></div>'+
 '<div class="bk-shelf-grid">'+rows.map(shelfTile).join('')+'</div>'+
 L('<div class="bk-caption"><span>学习词表按实际收词计数，含跨阶段常用词。</span>','<div class="bk-caption"><span>Counts include shared words across levels.</span>')+button('bk-notice',L('词表来源','Sources'),'text-btn')+'</div>';
}
function selectBook(id,keep=false){
 const b=BK.books[id];if(!b)return;
 if(!keep)bookPrefs={id,...BK.prefs(B(),id)};
 const q=bookPrefs,p=BK.plan(B(),id,today(),q),s=p.sum;
 const field=(label,key,opts,info='')=>'<fieldset><legend>'+label+'</legend><div class="pref-options bk-'+key+'">'+opts.map(([k,t])=>chip('bk-pref',key+'|'+k,t,k===q[key])).join('')+'</div>'+(info?'<p class="meta">'+info+'</p>':'')+'</fieldset>';
 const methodInfo={mix:L('初学先选词义，到期再看中文拼写。','Match a meaning first. Spell from a definition when the word is due.'),choose:L('先回想，再选义。模糊时可减少两个选项。','Recall first, then choose. Unsure removes two options.'),spell:L('看常用中文释义写出英文，可用首字母提示。','Read a definition and spell the word. A first-letter hint is available.'),listen:L('听自然美音写单词。可以慢听、听搭配，同音词会给出中文提示。','Listen and spell. Try a slow replay or a phrase. Homophones have a clue.')};
 const paused=B().runs[id];
 const days=p.days?L('预计 ','About ')+countText(p.days)+L(' 个学习日学完新词。',' study days to finish new words.'):L('已覆盖全书，继续巩固到期词。','All words covered. Keep reviewing the ones that are due.');
 const summary=s.covered?L('已学 ','Studied ')+countText(s.learned)+L(' · 熟词 ',' · Known ')+countText(s.familiar)+L(' · 未学 ',' · New ')+countText(s.left):b.description;
 const intro='<div class="bk-plan-head">'+cover(b)+'<div><h3>'+b.title+'</h3><p class="bk-sub">'+b.code+' · '+countText(b.count)+L(' 词</p><p class="meta">',' words</p><p class="meta">')+summary+'</p></div></div>';
 const preview=p.next.slice(0,3).map(k=>BK.index[k].en);
 sheet('bk-plan',B().active===id?L('调整词书计划','Edit book plan'):L('选择这本书','Choose book'),intro+
 (id==='tem8'?L('<p class="meta bk-breakdown">收录 3,500 个进阶词和 5,000 个大学基础巩固词。</p>','<p class="meta bk-breakdown">Includes 3,500 advanced words and 5,000 core university words.</p>'):'')+
 button('bk-view','<span lang="en">'+(preview.length?preview.map(esc).join(' · '):'A – Z')+L('</span><b>查看词表 ','</span><b>View words ')+ico('ChevronRight',15)+'</b>','bk-preview',id)+
 '<div class="settings-body bk-gauge">'+field(L('每天新学几个词？','New words per day'),'goal',BK.goals.map(n=>[n,n+'']),L('复习另计。','Reviews are extra.')+days)+
 field(L('学习顺序','Order'),'order',bookChoices.order)+field(L('记忆方式','Practice'),'method',bookChoices.method,methodInfo[q.method])+'</div>'+
 (paused?L('<p class="meta bk-pause-info">本书上次的练习会保留，新设置从下一组开始。</p>','<p class="meta bk-pause-info">Your current set is kept. Changes start with the next set.</p>'):'')+
 '<div class="panel-footer">'+button('bk-confirm',B().active===id?L('保存并回到计划','Save plan'):B().plans[id]?L('切换并继续学习','Switch & continue'):L('选用这本书','Use this book'),'primary wide',id)+'</div>','settings-panel bk-plan-panel',keep);
}
function bkStat(value,label){return '<div><div>'+value+'</div><span>'+label+'</span></div>'}
function bkTools(){
 const b=BK.books[B().active],s=BK.counts(B(),'',today());
 const tools=[
 ['stars','Bookmark',L('收藏词','Saved'),B().stars.length+lab().stars.length,'honey'],
 ['weak','NotebookPen',L('错词','Missed'),s.weak,'peach'],
 ['known','CheckCheck',L('熟词','Known'),B().known.length,'mint'],
 ['learned','BookOpenCheck',L('已学词','Studied'),s.learned,'ocean']
 ];
 return '<section class="bk-tools">'+section(L('我的词汇','My words'),L('查词典','Dictionary'),'bk-dict')+'<div class="bk-toolbox">'+
 tools.map(([id,ic,title,n,c])=>button('bk-all','<span class="'+c+'">'+ico(ic,20)+'</span><b>'+title+'</b><small>'+countText(n)+'</small>','bk-tool surface',id)).join('')+
 '</div></section>';
}
function bookHome(){
 const id=B().active,b=BK.books[id],d=today(),p=BK.plan(B(),id,d),s=p.sum,other=BK.reviews(B(),d,id,true);
 const paused=p.paused,action=paused?L('继续上次学习','Continue learning'):p.due.length?L('开始复习','Start review'):p.pending?L('开始背单词','Start learning'):s.left?L('再学一组','Another set'):L('回顾已学词','Review words');
 const completed=!paused&&!p.rest;
 const right=completed?L('今日目标已完成','Daily goal reached'):paused?L('上次到第 ','Resume at step ')+(paused.pos+1)+' / '+paused.items.length+L(' 步',''):L('每天 ','Daily · ')+p.pref.goal+L(' 个新词',' new');
 const resuming=B().runs.other?.day===d;
 const dueHint=resuming||other.length?button('bk-start',ico('CalendarDays',18)+(resuming?L('继续上次跨书复习','Resume mixed review'):L('其他词书还有 ','Other books · ')+countText(other.length)+L(' 个词到期',' due'))+ico('ChevronRight',17),'bk-other','other'):'';
 const hero=L('<section class="bk-dashboard surface" aria-label="今日词书计划">','<section class="bk-dashboard surface" aria-label="Daily book plan">')+
   '<div class="nl-book-hero">'+nlWeather()+'<div class="bk-info-row">'+button('bk-view',cover(b),'bk-cover-button',id,L('浏览','Browse')+b.title+L('词表','Words'))+
   '<div class="bk-detail"><div class="row"><span>'+right+'</span>'+button('bk-shelf',L('换书','Switch')+ico('ChevronRight',16),'text-btn')+'</div>'+
   '<h1>'+b.title+L('</h1><div class="row bk-coverage"><span>总进度 ','</h1><div class="row bk-coverage"><span>Coverage ')+bkNumbers(s.covered,b.count)+'</span><b>'+bkPct(s.covered,b.count)+'</b></div>'+bkTrack(s.covered,b.count)+'</div></div></div>'+
   '<div class="bk-daystats">'+bkStat(bkNumbers(p.st.fresh,p.pref.goal),L('今日新学','New today'))+bkStat('<strong>'+countText(p.due.length)+'</strong>',L('待复习','Due'))+bkStat('<strong>'+p.st.review+'</strong>',L('今日复习','Reviewed'))+'</div>'+
   button('bk-start',ico(completed?'CircleCheck':'Play',19,2.4)+action,'primary wide bk-main',!paused&&!p.rest?(s.left?'more':'recall'):'daily')+
   (!paused&&p.due.length&&p.pending?button('bk-start',ico('CalendarDays',16)+L('只复习到期词 · ','Due only · ')+countText(p.due.length),'bk-review-only','review'):'')+
   '<div class="bk-controls">'+button('bk-view',ico('List',18)+L('全书词表','All words'),'',id)+button('bk-plan',ico('SlidersHorizontal',17)+L('学习计划','Study plan'),'',id)+button('bk-stats',ico('ChartNoAxesCombined',18)+L('学习进度','Progress'))+'</div>'+dueHint+'</section>';
 const mode=bookChoices.method.find(([k])=>k===p.pref.method)[1];
 const rightPanel=L('<section class="surface bk-side"><div class="row"><h2>这本书</h2>','<section class="surface bk-side"><div class="row"><h2>This book</h2>')+iconB('bk-help','CircleHelp',L('查看词书学习规则','Book study guide'))+'</div><p class="meta">'+mode+' · '+(p.days?L('约 ','About ')+countText(p.days)+L(' 个学习日学完新词',' study days left'):L('已覆盖全部词目','All words covered'))+'</p>'+
   '<div class="bk-summary">'+[['new',L('未学','New'),s.left],['learned',L('已学','Studied'),s.learned],['known',L('熟词','Known'),s.familiar]].map(([k,t,n])=>button('bk-in',t+'<b>'+countText(n)+'</b>'+ico('ChevronRight',16),'',k)).join('')+'</div>'+
   button('bk-in',ico('NotebookPen',19)+L('本书错词 <b>','Tricky words <b>')+s.weak+'</b>'+ico('ChevronRight',16),'bk-side-link','weak')+'</section>';
 return learningModes(true)+'<div class="bk-desk">'+hero+rightPanel+neonLinks(true)+bkTools()+
 '<section class="bk-lookup">'+section(L('查词','Look up'))+externalSearchBox()+L('<p class="meta">本地 ','<p class="meta">Offline · ')+countText(BK.entries.length)+L(' 词 · 英文释义、搭配与例句均可离线查阅</p></section></div>',' words with definitions and examples</p></section></div>');
}
function bkStar(k,cls=''){
 const on=B().stars.includes(k);
 return button('bk-star',ico('Bookmark',21),'icon-btn star '+(on?'on ':'')+cls,k,on?L('取消词书收藏','Unsave word'):L('收藏词书单词','Save word'),A(on));
}
function bkStatus(k,d){
 const m=B().memo[k];
 if(B().known.includes(k))return L('熟词','Known');
 return !m?'':m.n<=d?L('待复习','Due'):!m.i?L('待巩固','Tricky'):m.i>=3?L('已巩固','Stable'):L('已学','Studied');
}
function bkRow(k,short=false){
 const w=BK.index[k],label=bkStatus(k,today());
 return '<div class="bk-word">'+audioB(w.en,'subtle',L('朗读 ','Play ')+w.en)+
 button('bk-word','<strong lang="en">'+txt(w.en)+'</strong><small'+(bookView.hidden&&!short?' class="bk-masked"':'')+'>'+(bookView.hidden&&!short?L('点击查看释义','Show meaning'):esc(partOfSpeech(w.pos)+' '+gloss(w)))+'</small>','bk-entry',k)+
 (label&&!short?'<span class="bk-status">'+label+'</span>':'')+bkStar(k,'subtle')+'</div>';
}
function bkForms(w){
 const rows=[];
 if(w.plural)rows.push([L('名词复数','Plural'),w.plural===w.key?w.plural+L('（同形）',' (unchanged)'):w.plural]);
 if(w.forms)w.forms.split('/').forEach((form,i)=>rows.push([[L('过去式','Past'),L('过去分词','Past participle'),L('现在分词','Present participle'),L('第三人称单数','Third person')][i],w.key==='be'&&i===0?'was / were':form]));
 const notes={lie:L('上列为“躺、位于”的变化。表示“说谎”时，过去式和过去分词都是 lied。','Forms above are for resting or being located. For an untrue statement, the past and past participle are lied.'),bear:L('表示“出生”时常用 be born。','Use “be born” for birth.'),get:L('过去分词也可用 got。','The past participle can also be got.'),learn:L('过去式和过去分词也可用 learnt。','The past and past participle can also be learnt.'),hang:L('表示“绞死”时，过去式和过去分词用 hanged。','For execution, use hanged for both the past and past participle.'),dive:L('过去式也可用 dove。','The past can also be dove.')};
 if(!rows.length)return '';
 return '<div class="bk-forms">'+rows.map(([label,word])=>'<span>'+label+'<b lang="en">'+esc(word)+'</b></span>').join('')+'</div>'+
 (notes[w.key]?'<p class="meta bk-morph-note">'+esc(notes[w.key])+'</p>':'');
}
function bkCompare(w){
 if(!w.pair)return '';
 return L('<section class="bk-compare"><h3>搭配辨析</h3>','<section class="bk-compare"><h3>Compare phrases</h3>')+(!englishMode&&w.pair.note?'<p class="lx-difference">'+esc(w.pair.note)+'</p>':'')+[w,BK.index[w.pair.other]].map(x=>{
   const {en,zh}=x.pair;
   return '<div><p><span lang="en">'+emphasize(en,x.en)+'</span><small>'+esc(englishMode?dictionaryCue(x):zh)+'</small></p>'+audioB(en,'subtle',L('朗读搭配 ','Play phrase ')+en)+'</div>';
 }).join('')+'</section>';
}
function bkSuggestions(q,keys){
 const suggested=BK.suggest(keys,q);
 if(!suggested.length)return '';
 return L('<div class="bk-suggest"><span>你可能想查</span>','<div class="bk-suggest"><span>Did you mean</span>')+suggested.map(k=>button('bk-word','<span lang="en">'+txt(BK.index[k].en)+'</span>','soft-btn tiny',k)).join('')+'</div>';
}
function bkWordContent(w,showStar=true){return lexMain(w,showStar,modal==='bk-word'||!bookRun)}
function bkWordSheet(k){
 const w=BK.index[k],m=B().memo[k],known=B().known.includes(k);
 if(!w)return;
 const detail=known?L('已标为熟词，暂停所有词书中的复习。','Marked known. Reviews are paused in all books.'):m?L('已作答 ','Attempts ')+m.a+L(' 次 · ',' · ')+(m.n<=today()?L('现在可以复习','Ready for review'):nowLabel(m.n)+L('复习','')):L('还未开始计划学习','No study history yet');
 sheet('bk-word',L('霓语双解','Dictionary'),'<div class="word-detail bk-word-detail">'+bkWordContent(w)+
   '<div class="bk-tags">'+w.books.map(id=>'<span>'+BK.books[id].short+'</span>').join('')+'</div>'+
   '<p class="meta">'+detail+'</p>'+
   '<div class="sheet-actions">'+button('bk-known',ico(known?'RotateCcw':'CheckCheck',18)+(known?L('移出熟词','Resume reviews'):L('标为熟词','Mark known')),'secondary',k)+button('bk-practice',ico('PencilLine',17)+L('拼写练习','Spell'),'primary',k)+'</div></div>');
}
function bkInlineResults(q){
 const reader=passageBox(q);
 if(reader)return reader;
 const keys=BK.search(BK.all,q),phrases=lexMatches(q);
 if(phrases&&!keys.length)return phrases;
 return phrases+L('<div class="surface bk-inline"><div class="row"><b>霓语双解 · ','<div class="surface bk-inline"><div class="row"><b>Dictionary · ')+countText(keys.length)+'</b>'+button('bk-results',L('查看全部','Show all')+ico('ChevronRight',16),'text-btn',q)+'</div>'+
 (keys.length?keys.slice(0,3).map(k=>bkRow(k,true)).join(''):'<p class="meta">'+L('没有匹配的本地词条，试试其他拼写。','No local entries. Try another spelling.')+'</p>')+(!keys.length?bkSuggestions(q,BK.all):'')+'</div>';
}
function libraryBookSearch(){
 const q=libraryQuery.trim();
 if(q&&libraryFilter==='全部'&&!libScene)return bkInlineResults(q);
 if(q)return '';
 return '<div class="bk-cross">'+button('bk-dict',ico('Search',18)+L('霓语双解','Dictionary')+ico('ChevronRight',16),'')+
 button('bk-all',ico('Bookmark',18)+L('收藏词和表达 <b>','Saved words and phrases <b>')+(B().stars.length+lab().stars.length)+'</b>'+ico('ChevronRight',16),'','stars')+'</div>';
}
function bookListKeys(){
 const {id,query,kind}=bookView,p=id?(bookPrefs?.id===id&&bookView.preview?bookPrefs:BK.prefs(B(),id)):null;
 const pool=id?BK.order(id,p):BK.all;
 return BK.filter(B(),pool,query,kind,today());
}
function bookSearchLine(){
 return '<div class="search">'+ico('Search',20)+L('<input id="bk-search" type="search" placeholder="单词、整句或中文" autocomplete="off" autocapitalize="off" spellcheck="false" autocorrect="off" maxlength="380" enterkeyhint="search" aria-label="查单词、整句或中文释义" value="','<input id="bk-search" type="search" placeholder="Word or sentence" autocomplete="off" autocapitalize="off" spellcheck="false" autocorrect="off" maxlength="380" enterkeyhint="search" aria-label="Search words or sentences" value="')+esc(bookView.query)+'"></div>';
}
function bookListPage(){
 const v=bookView,b=BK.books[v.id],id=v.id,title=b?bkCourse(b)+L('词表','Words'):L('霓语双解','Dictionary');
 const t=b?button('bk-plan',B().active===id?L('调整计划','Edit plan'):L('选用这本','Choose'),'soft-btn tiny',id):iconB('bk-notice','Info',L('来源与说明','About'));
 return '<div class="bk-browse-heading">'+iconB('bk-back','ChevronLeft',L('返回','Back'))+'<h1>'+title+'</h1>'+t+'</div>'+
 '<div class="bk-list-tools">'+bookSearchLine()+button('bk-hide',ico(v.hidden?'Eye':'EyeOff',18)+(v.hidden?L('显示释义','Show meanings'):L('遮住释义','Hide meanings')),'secondary tiny','', '',A(v.hidden))+'</div>'+
 '<div class="filters bk-filters">'+Object.entries(bkFilters).map(([k,label])=>chip('bk-kind',k,label,v.kind===k)).join('')+'</div>'+
 '<div id="bk-list-results">'+bookListResults()+'</div>';
}
function bookListResults(){
 const v=bookView,b=BK.books[v.id],q=v.query.trim();
 const reader=!b&&v.kind==='all'&&passageBox(q,v.hidden);
 if(reader)return reader;
 const keys=bookListKeys();
 const total=keys.length,n=Math.ceil(total/20);v.page=Math.max(0,Math.min(n-1,v.page));
 const p=v.page,list=keys.slice(p*20,p*20+20);
 const order=b?(bookView.preview&&bookPrefs?.id===b.id?bookPrefs.order:BK.prefs(B(),b.id).order):'alpha';
 const topics=v.kind==='all'&&!q&&order==='guided'&&b?.topics;
 const describe=i=>topics?topics[i]:!q&&order==='alpha'?BK.index[keys[i*20]].en+' – '+BK.index[keys[Math.min(total-1,i*20+19)]].en:L('第 ','Set ')+(i+1)+L(' 组','');
 const group=n>1?'<label class="select-box bk-page-picker">'+ico('List',16)+L('<select id="bk-page" aria-label="跳到指定分组">','<select id="bk-page" aria-label="Jump to set">')+Array.from({length:n},(_,i)=>'<option value="'+i+'" '+(p===i?'selected':'')+'>'+(topics||order==='alpha'&&!q?(i+1)+' · ':'')+esc(describe(i))+'</option>').join('')+'</select>'+ico('ChevronDown',15)+'</label>':'';
 const local=!b&&['all','stars'].includes(v.kind)?lexMatches(q,v.kind==='stars',v.hidden):'';
 const quick=!b&&v.kind==='all'&&!q&&v.page===0?lexSuggestions():'';
 const line=q&&!total&&!local&&v.kind==='all'&&!isPassage(q)?bkSuggestions(q,b?b.words:BK.all):'';
 const hint=q?L('试试换个关键词，或查看全部词书。','Try another search or browse all books.'):({new:L('这部分已完成，可以回顾已学词。','Complete. Revisit the words you have studied.'),stars:L('点击词条旁的书签就能收藏。','Tap the bookmark beside a word to save it.'),known:L('在词条详情中标为熟词后，就能在这里找到。','Mark a word known in its entry to see it here.'),weak:L('独立首答需要巩固的词会收在这里。','Words missed or answered with help appear here.'),due:L('今天暂时没有到期的词。','No words due today.'),stable:L('连续 3 次独立答对的词会出现在这里。','Words recalled three times in a row appear here.')})[v.kind]||L('开始背词后，这里会自动更新。','Start practising to see your words here.');
 const emptyUI='<div class="empty"><div>'+ico('BookOpen',30)+'</div><h3>'+(q?L('没有匹配的词条','No matches'):L('还没有这类单词','No words yet'))+'</h3><p>'+hint+'</p>'+
 (q&&v.id?button('bk-results',L('搜索全部词书','Search all books'),'soft-btn',q):button('bk-clear',L('查看全部单词','All words'),'soft-btn'))+'</div>';
 const header='<div class="bk-list-info"><div><span aria-live="polite">'+bkFilters[v.kind]+' · '+countText(total)+L(' 词</span>',' words</span>')+
 (group||'')+'</div>'+(total?'<div class="bk-list-buttons">'+iconB('ear-radio','Headphones',L('随身听这一组','Listen to this set'))+button('bk-quiz-group',ico('Play',16)+L('练这组','Practise'),'text-btn')+'</div>':'')+'</div>';
 const pages=n<=1?'':'<div class="bk-pagination">'+button('bk-flip',ico('ChevronLeft',17)+L('上一组','Previous'),'secondary tiny','-1','',p===0?'disabled':'')+
 '<span>'+(p+1)+' / '+n+'</span>'+button('bk-flip',L('下一组','Next')+ico('ChevronRight',17),'secondary tiny','1','',p===n-1?'disabled':'')+'</div>';
 return quick+local+(local&&!total?'':'<section class="surface bk-list">'+header+(total?'<div class="bk-grid">'+list.map(k=>bkRow(k)).join('')+'</div>'+pages:emptyUI)+'</section>')+line;
}
function updateBookList(top=false){
 const el=$('#bk-list-results');
 if(el){el.innerHTML=bookListResults();if(top)window.scrollTo(0,0)}
}
function statsTabs(kind){
 return L('<div class="bk-modes bk-stat-tabs" role="group" aria-label="学习进度类型">','<div class="bk-modes bk-stat-tabs" role="group" aria-label="Progress type">')+[['scene',L('场景进度','Scenes')],['book',L('词书进度','Books')]].map(([k,t])=>button('bk-tab',t,'bk-switch'+(kind===k?' current':''),k,'',A(k===kind))).join('')+'</div>';
}
function dueMeter(sum,forecast,d){
 const id=B().active,peak=Math.max(...forecast),i=forecast.indexOf(peak);
 const total=forecast.reduce((n,x)=>n+x,0),day=i===0?L('明天','Tomorrow'):timeText(d+i+1);
 const title=peak?L('未来一周共 ','Next week · ')+countText(total)+L(' 词',' words'):L('未来一周暂无排期','No reviews next week');
 const peakInfo=peak?L('按现有排期，','Busiest day · ')+day+L(' 最多，需复习 ',' · ')+countText(peak)+L(' 词。',' words.'):L('完成第一次学习后，这里会显示后续复习安排。','Complete a set to see upcoming reviews.');
 const p=id&&BK.plan(B(),id,d),suggest=p&&p.due.length>=p.pref.goal&&p.pending;
 const action=p&&!p.paused&&p.due.length&&p.pending?button('bk-start',L('本书只复习','Review only'),'text-btn','review'):id?button('bk-plan',L('调整计划','Edit plan'),'text-btn',id):'';
 return '<div class="bk-due-meter"><div class="row"><strong>'+title+'</strong>'+action+'</div>'+
 '<p class="meta">'+peakInfo+(suggest?L('本书今天的到期量已达到每日新词目标。时间紧时，可以先只复习。','Your reviews have reached the daily new-word target. Focus on them first if time is short.'):'')+'</p></div>';
}
function bookProgress(){
 const s=B(),d=today(),{sum,forecast,week,totals:r,days}=BK.nextStats(s,d),peak=Math.max(1,...week.map(BK.total));
 const metric=(title,k,n)=>'<div class="metric"><div><b>'+title+'</b><strong>'+pct(k,n)+'</strong></div>'+bkTrack(k,n)+'<p>'+(n?k+' / '+n+L(' 次独立答对',' correct unaided'):L('暂无作答数据','No answers yet'))+'</p></div>';
 const books=BK.catalog.filter(b=>s.plans[b.id]).sort((a,b)=>Number(b.id===s.active)-Number(a.id===s.active));
 return statsTabs('book')+mainTitle(L('词书进度','Books'),iconB('bk-help','CircleHelp',L('了解词书进度','About progress')),L('跨书按拼写去重 · ','Unique spellings · ')+timeText(d)+L('，星期',', ')+cnDay(d))+
 '<div class="stat-summary"><div><strong>'+countText(sum.learned)+L('</strong><span>已学词</span></div><div><strong>','</strong><span>Studied</span></div><div><strong>')+days+L('</strong><span>学习天数</span></div><div><strong>','</strong><span>Study days</span></div><div><strong>')+countText(sum.stable)+L('</strong><span>连续答对 ≥ 3 次</span></div><div><strong>','</strong><span>3+ in a row</span></div><div><strong>')+countText(sum.review)+L('</strong><span>待复习</span></div></div>','</strong><span>Due</span></div></div>')+
 L('<div class="progress-grid"><div class="surface study-week"><h2>近 7 天</h2><p>今天新学 ','<div class="progress-grid"><div class="surface study-week"><h2>Last 7 days</h2><p>Today · New ')+week[6].fresh+L(' 个，复习 ',' · Reviewed ')+week[6].review+L(' 个</p><div class="bars">','</p><div class="bars">')+week.map((v,i)=>'<div class="bar-col '+(i===6?'today':'')+'"><strong>'+BK.total(v)+'</strong><div><span style="height:'+100*BK.total(v)/peak+'%"></span></div><b>'+(i===6?L('今天','Today'):L('周','')+cnDay(d-6+i))+'</b></div>').join('')+L('</div><p class="meta">统计新学与到期复习的首答词数，重练单独记录。</p></div>','</div><p class="meta">First attempts on new and due words. Retries are counted separately.</p></div>')+
 L('<div class="surface retention"><h2>近 30 天首答</h2>','<div class="surface retention"><h2>First attempts · 30 days</h2>')+metric(L('看词选义','Match meaning'),r.right-r.spelled,BK.total(r)-r.spell)+metric(L('看义拼写','Spell'),r.spelled,r.spell)+metric(L('跨日到期复习','Later reviews'),r.reviewRight,r.review)+L('<p class="meta">使用提示或查看答案记为需要巩固。纠错与加练共 ','<p class="meta">Hints and revealed answers count as tricky. Extra attempts and retries · ')+r.extra+L(' 次。</p></div>',' attempts.</p></div>')+
 L('<div class="surface schedule"><h2>未来 7 天复习</h2><p>汇总全部词书，作答后会更新。</p><div class="due-days">','<div class="surface schedule"><h2>Next 7 days</h2><p>Across all books. Updates after each answer.</p><div class="due-days">')+forecast.map((n,i)=>'<div><span>'+(i===0?L('明天','Tomorrow'):L('周','')+cnDay(d+i+1))+'</span><strong>'+n+'</strong></div>').join('')+'</div>'+
 dueMeter(sum,forecast,d)+button('bk-mode',s.active?L('回到词书计划','Back to plan'):L('选择单词书','Choose a book'),'soft-btn','book')+'</div>'+
 '<div class="surface bk-by-book">'+section(L('已选词书','My books'),L('去选书','Choose'),'bk-shelf')+(books.length?books.map(b=>{
    const c=BK.counts(s,b.id,d);
    return button('bk-plan',cover(b)+'<div><strong>'+b.title+'</strong><p>'+countText(c.learned)+L(' 已学 · ',' studied · ')+countText(c.familiar)+L(' 熟词 · ',' known · ')+countText(c.review)+L(' 待复习</p>',' due</p>')+bkTrack(c.covered,b.count)+'</div>'+ico('ChevronRight',16),'bk-stat-row',b.id);
 }).join(''):L('<p class="meta">选定词书后，就能在这里查看各本进度。</p>','<p class="meta">Choose a book to see its progress here.</p>'))+'</div></div>';
}
