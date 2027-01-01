function home(){
 if(state.books.mode==='book'&&state.books.active)return bookHome();
 const p=currentPlan(),paused=state.session, extra=currentPlan(true),d=today(),done=p.done>=p.target||!p.picks.length;
 const deck=paused?.picked.map(id=>byID[id])||(p.picks.length?p.picks:extra.picks),first=deck[0];
 const distinct=new Set(deck.map(w=>w.scene));
 const main=first&&first.scene!=='mine'?lesson(first.scene):activeScene();
 const heading=paused?L('继续上次学习','Continue learning'):done?L('今日计划已完成','Daily goal reached'):distinct.size===1&&first?lessonName(first.scene):p.review.length?L('今日复习与新词','Review & learn'):L('今日英语','Today’s English');
 const sub=paused?L('上次学到第 ','Resume at step ')+(paused.idx+1)+' / '+paused.queue.length+L(' 步',''):
   done?L('今天已练 ','Practised ')+p.done+L(' 个词',' words')+(p.due.length?L(' · 还有 ',' · ')+p.due.length+L(' 个到期',' due'):''):
   !p.fresh.length&&p.review.length?'<b>'+p.review.length+L('</b> 个到期词<span class="sep"></span>先复习','</b> due<span class="sep"></span>Review first'):
   !p.review.length&&distinct.size===1&&first.scene!=='mine'?'<b>'+p.fresh.length+L('</b> 个新词<span class="sep"></span>','</b> new<span class="sep"></span>')+appLabel(main.group)+' · '+main.level:
   L('新学 <b>','New <b>')+p.fresh.length+L('</b> 个<span class="sep"></span>复习 <b>','</b><span class="sep"></span>Review <b>')+p.review.length+L('</b> 个','</b>');
 const label=paused?L('继续学习','Continue'):done?(extra.picks.length?L('再练一组','Another set'):L('去练听说','Practise speaking')):p.review.length?L('开始复习','Start review'):L('开始学习','Start learning');
 const rotate=Math.max(0,Math.floor(Object.keys(state.memo).length/4)+state.doneScenes.length);
 const pool=['旅行','日常','社交','职场'].map((g,i)=>{
   const rows=SCENES.filter(x=>x.group===g&&x.id!==main.id);
   return rows[(rotate+i*Math.min(rotate,1))%rows.length];
 });
 const pickScenes=[main,...pool].slice(0,4);
 const reserved=new Set(p.due.map(w=>w.id).concat(paused?.picked||[],state.prefs.strategy==='test'?deck.map(w=>w.id):[]));
 const allowed=inScene(main.id).filter(w=>!reserved.has(w.id));
 const quote=allowed[Math.abs(d-(Object.values(state.memo).reduce((m,x)=>Math.min(m,x.first),d)))%allowed.length]||BASE.find(w=>!reserved.has(w.id))||BASE[0];
 return learningModes(false)+'<div class="home-grid">'+
 L('<div class="hero-wrap"><section class="hero" aria-label="今日学习计划"><div class="hero-content">','<div class="hero-wrap"><section class="hero" aria-label="Today’s study plan"><div class="hero-content">')+button('settings',ico('Clock3',16,2.2)+L('今日计划 · ','Plan · ')+state.prefs.minutes+L(' 分钟',' min')+ico('PencilLine',14,2.2),'plan-edit')+
  '<h1 class="'+(heading.length>=7?'long-heading':'')+'">'+heading+'</h1><p>'+sub+'</p>'+
  button('start',ico('Play',18,2.4)+label,'primary start')+'</div>'+nlWeather()+'</section>'+progressShort(p,main)+'</div>'+neonLinks()+
 L('<section class="quote-card"><div class="row"><h2>每日一句</h2>','<section class="quote-card"><div class="row"><h2>Daily sentence</h2>')+star(quote,'quote-star')+'</div>'+
 '<div class="quote-center"><span class="quotation" aria-hidden="true">“</span><p lang="en">'+emphasize(quote.ex,quote.en)+'</p><div>'+esc(englishMode?lessonName(quote.scene):quote.tr)+'</div></div>'+
 nlWaves()+'<div class="quote-controls">'+audioB(quote.ex,'quote-sound',L('朗读每日一句','Play daily sentence'))+button('shadow',ico('Mic',18)+L('跟读这句','Shadow'),'quote-speak',quote.id)+'</div></section>'+
 '<section class="quick">'+section(L('专项练习','Practice'))+'<div class="practice-grid">'+Object.entries(modes).map(([k,m])=>
   button('drill',art(k)+'<span><b>'+m.title+'</b><small>'+m.hint+'</small></span>','mode '+m.color,k)).join('')+'</div></section>'+
 '<section class="featured">'+section(L('场景精选','Featured scenes'),L('全部场景','All scenes'),'all-scenes')+'<div class="scene-grid picks">'+pickScenes.map(sceneCard).join('')+'</div></section>'+
 '</div>';
}
function sceneList(){
 const rows=SCENES.filter(s=>(sceneFilter==='全部'||s.group===sceneFilter||(sceneFilter==='收藏'&&state.bookmarks.includes(s.id))||(sceneFilter==='已读'&&state.doneScenes.includes(s.id))));
 return mainTitle(L('场景英语','Scenes'),button('sampler',ico('Compass',19)+L('6 题选课','Find a level'),'soft-btn sampler-link'),L('从听懂对话，到说出下一句。','Listen to a conversation and learn to reply.'))+
 '<div class="filters">'+['全部','日常','旅行','职场','社交','收藏','已读'].map(k=>chip('topic',k,appLabel(k),sceneFilter===k)).join('')+'</div>'+
 (rows.length?'<div class="scene-grid all-cards">'+rows.map(sceneCard).join('')+'</div>':empty(sceneFilter==='收藏'?'Bookmark':'BookOpen',sceneFilter==='收藏'?L('暂时没有收藏的场景','No saved scenes yet'):L('还没读完场景','No completed scenes yet'),L('打开一段对话，收藏喜欢的场景或完成理解题。','Open a conversation and save it or answer the question.'),'all-scenes',L('浏览场景','Browse scenes')));
}
function showLesson(id){
 if(!SCENES.some(s=>s.id===id))return;
 currentLesson=id;passage={zh:false,hidden:false,selected:-1,model:false,opened:[]};
 state.lastScene=id;persist();go('lesson');
}
function markDialogue(text,s,i){
 const all=inScene(s.id).map(w=>{
   const index=M.locate(text,w.en)[0]??-1;
   return {index,w};
 }).filter(({index,w})=>index>=0&&!/[a-z]/i.test(text[index-1]||'')&&!/[a-z]/i.test(text[index+w.en.length]||'')).sort((a,b)=>a.index-b.index||b.w.en.length-a.w.en.length);
 let start=0,html='';
 for(const {index,w} of all){
   if(index<start)continue;
   html+=lexLine(text.slice(start,index))+button('word',txt(text.slice(index,index+w.en.length)),'in-word',w.id,L('查看词条 ','See entry for ')+w.en);
   start=index+w.en.length;
 }
 return '<div class="line-text spoken-line" lang="en"'+(englishMode?'':' data-line-toggle="'+i+'" tabindex="0" aria-label="'+esc(text)+L('，按回车切换翻译"',', press Enter to toggle the translation"'))+'>'+html+lexLine(text.slice(start))+'</div>';
}
function passageLines(s){
 return s.dialogue.map(([line,tr],i)=>{
   const see=!passage.hidden||passage.opened.includes(i);
   return '<div class="line" data-line="'+i+'"><span class="speaker sp'+(i%2)+'">'+s.roles[i%2]+'</span><div class="line-center">'+
   (see?markDialogue(line,s,i):button('reveal-line','<span class="dim-line">'+ico('AudioLines',17)+L(' 点按显示原句</span>',' Reveal line</span>'),'line-text',i,L('显示原句','Show original')))+
   (!englishMode&&see&&(passage.zh!==!!passage.translated?.includes(i))?'<div class="cn">'+esc(tr)+'</div>':'')+'</div><div class="lx-line-tools">'+audioB(line,'subtle',L('朗读第 ','Play line ')+(i+1)+L(' 句',' lines'),i%2)+(!englishMode&&see?button('reveal-line',ico('Captions',17),'icon-btn lx-line-cn',i,L('切换第 ','Toggle caption for line ')+(i+1)+L(' 句译文',''),A(passage.zh!==!!passage.translated?.includes(i))):'')+'</div></div>';
 }).join('');
}
function questionArea(s){
 const a=passage.selected,ok=a===s.key;
 return L('<div class="question-wrap"><h2>听懂了吗？</h2><p class="question">','<div class="question-wrap"><h2>Did you catch it?</h2><p class="question">')+s.question+'</p><div class="answers">'+s.options.map((o,i)=>button('comprehend','<span class="key">'+('ABC'[i])+'</span><span>'+o+'</span>'+(a>=0&&(i===s.key||i===a)?ico(i===s.key?'Check':'X'):''),
 'answer '+(a>=0?(i===s.key?'correct':i===a?'incorrect':''):''),
 i,'',a>=0?'disabled':'')).join('')+'</div>'+
 (a>=0?'<div class="explain '+(ok?'positive':'check')+'"><b>'+(ok?L('答对了','Correct'):L('再听一遍关键句','Listen for the key detail'))+'</b><p>'+esc(s.why)+'</p>'+button('relisten',L('重新听读','Listen again'),'text-btn')+'</div>':'')+'</div>';
}
function lessonPage(){
 const s=lesson(currentLesson),on=state.bookmarks.includes(s.id);
 return '<div class="lesson-heading">'+button('back',ico('ChevronLeft',20)+L('返回','Back'),'plain')+
 button('book-scene',ico(on?'BookmarkCheck':'Bookmark',20)+(on?L('已收藏','Saved'):L('收藏场景','Save scene')),'plain '+(on?'brand-text':''),s.id,'',A(on))+'</div>'+
 '<div class="lesson-layout"><aside class="lesson-summary surface">'+'<div class="nl-panorama">'+imageScene(s,'panorama')+button('neon',ico('WandSparkles',18)+L('设为首页','Use on Home'),'nl-set-home',s.id,L('用这幅插画装饰首页','Preview on Home'),'aria-haspopup="dialog"')+'</div>'+
 '<div class="lesson-bio"><div class="eyeline">'+appLabel(s.group)+L('英语  ·  ',' English · ')+s.level+'  ·  '+s.dialogue.length+L(' 句对话</div><h1>',' lines</div><h1>')+s.title+'</h1>'+(englishMode?'':'<div class="en-title" lang="en">'+s.en+'</div>')+'<p>'+s.aim+'</p>'+ '<div class="scene-actions">'+button('study-scene',ico('BookOpen',19)+L('学本课 ','Learn ')+inScene(s.id).length+L(' 词',' words'),'primary',s.id)+button('role-pick',ico('MessagesSquare',18)+L('角色对练','Role-play'),'soft-btn',s.id)+'</div></div></aside>'+
 '<div class="dialogue-col"><section class="conversation surface"><div class="listen-controls">'+button('listen-all',ico('Play',16)+L('连续播放','Play all'),'soft-btn tiny')+
 '<div class="text-controls">'+button('blind',ico(passage.hidden?'Eye':'EyeOff',17)+(passage.hidden?L('看原文','Show text'):L('盲听','Listen only')),'plain '+(passage.hidden?'brand-text':''),'','',A(passage.hidden))+
 (englishMode?'':button('translate',ico('Captions',19)+L('中文','Captions'),'plain '+(passage.zh?'brand-text':''),'','',A(passage.zh)))+'</div></div><div class="lx-dialogue-tip">'+ico('BookA',16)+L('点英文查词，点每句右侧的字幕图标看译文</div><div id="lines">','Tap a word to look it up. Try listening once with the text hidden.</div><div id="lines">')+passageLines(s)+'</div></section>'+
 '<section id="question" class="surface">'+questionArea(s)+'</section>'+
 '<section id="speak-task" class="surface">'+spokenTask(s)+'</section></div>'+
 L('<section class="lesson-words surface"><h2>场景词汇</h2>','<section class="lesson-words surface"><h2>Scene words</h2>')+inScene(s.id).map(w=>wordLine(w,true)).join('')+'</section></div>';
}
function filtered(){
 const key=M.normal(libraryQuery);
 return words.filter(w=>!libScene||w.scene===libScene).filter(w=>libraryFilter==='全部'||
  (libraryFilter==='已学'&&state.memo[w.id])||(libraryFilter==='收藏'&&state.stars.includes(w.id))||
  (libraryFilter==='待巩固'&&state.memo[w.id]?.stage===0)||(libraryFilter==='自建'&&w.scene==='mine'))
 .filter(w=>!key||M.normal(w.en).includes(key)||M.normal(gloss(w)).includes(key)||M.normal(w.ex).includes(key)||!englishMode&&M.normal(w.tr).includes(key)||w.alts?.some(t=>M.normal(t).includes(key)));
}
function wordResults(){
 if(libraryFilter==='全部'&&!libScene&&isPassage(libraryQuery))return '';
 const data=filtered(),msg=libraryQuery?L('换个英文或中文关键词试试。','Try another word or phrase.'):libraryFilter==='收藏'?L('点击词条旁的书签，就能在这里找到它。','Use the bookmark beside a word to save it here.'):libraryFilter==='自建'?L('把你刚遇到的单词加进来，安排复习。','Add a word you just met and schedule a review.'):L('切换筛选条件，或者开始今天的学习。','Change your filters or start learning from Today.');
 if(!data.length&&libraryQuery.trim()&&libraryFilter==='全部'&&!libScene)return '';
 return L('<div class="word-count"><span>共 ','<div class="word-count"><span>Total · ')+data.length+L(' 个词条</span>',' entries</span>')+(data.length?button('practice-filter',ico('PenLine',15)+L('练习这组','Practise set'),'text-btn'):'')+'</div>'+
 (data.length?'<div class="word-grid">'+data.slice(0,maxWords).map(w=>wordLine(w)).join('')+'</div>'+
 (data.length>maxWords?button('more-words',L('再显示 ','Show ')+Math.min(data.length-maxWords,24)+L(' 条',' more'),'secondary wide'):''):
 empty('BookOpen',libraryQuery?L('没找到匹配的词条','No matching words'):L('这里还没有词条','No words here yet'),msg,libraryFilter==='自建'?'add':'all-words',libraryFilter==='自建'?L('添加单词','Add word'):L('查看全部','Show all')));
}
function wordLibrary(){
 return mainTitle(L('单词本','Words'),'<div class="book-tools">'+button('batch',ico('Import',17)+L('批量添加','Import'),'text-btn')+button('add',ico('Plus',18)+L('添加单词','Add word'),'soft-btn tiny')+'</div>')+
 '<div class="library-tools"><div class="search">'+ico('Search',21)+L('<input type="search" placeholder="查单词、整句或中文" id="search" aria-label="搜索英文、中文或例句" value="','<input type="search" placeholder="Search a word or a sentence" id="search" aria-label="Search words or examples" value="')+esc(libraryQuery)+'" maxlength="380" autocapitalize="off" spellcheck="false" autocorrect="off" autocomplete="off" enterkeyhint="search"></div>'+
 '<label class="select-box">'+ico('ListFilter',18)+L('<select id="scene-select" aria-label="筛选场景"><option value="">全部场景</option>','<select id="scene-select" aria-label="Filter by scene"><option value="">All scenes</option>')+SCENES.map(s=>'<option value="'+s.id+'" '+(libScene===s.id?'selected':'')+'>'+s.title+'</option>').join('')+'</select>'+ico('ChevronDown',16)+'</label></div>'+
 '<div class="filters library-filters">'+['全部','已学','收藏','待巩固','自建'].map(k=>chip('word-filter',k,appLabel(k),libraryFilter===k)).join('')+'</div>'+
 litNotesLink()+button('saved-lines',ico('TextQuote',19)+L('收藏句子 <b>','Sentences <b>')+state.phrases.length+'</b>'+ico('ChevronRight',17),'saved-shortcut')+
 (M.faultList(state,words).length?button('faults',ico('NotebookPen',19)+L('错题本 <b>','Mistakes <b>')+M.faultList(state,words).length+'</b>'+ico('ChevronRight',18),'fault-shortcut'):'')+
 '<div id="shelf-search">'+libraryBookSearch()+'</div><section id="word-results" class="surface">'+wordResults()+'</section>';
}
function pct(n,t){return t?Math.round(n/t*100)+'%':'—'}
function progressPage(){
 if((statsMode||state.books.mode)==='book')return bookProgress()+litStatsLink();
 const t=today(),g=M.progress(state,t),d=M.stats(state,t),next=[...Array(7)].map((_,i)=>Object.values(state.memo).filter(w=>w.due===t+i+1).length);
 const week=[...Array(7)].map((_,i)=>M.stats(state,t-6+i));
 const peak=Math.max(1,...week.map(M.count));
 const acc=(name,n,k)=>'<div class="metric"><div><b>'+name+'</b><strong>'+pct(n,k)+'</strong></div><div class="track"><i style="width:'+(k?100*n/k:0)+'%"></i></div><p>'+(k?n+' / '+k+L(' 次独立答对',' correct unaided'):L('暂无作答数据','No answers yet'))+'</p></div>';
 return statsTabs('scene')+mainTitle(L('学习进度','Progress'),iconB('method','CircleHelp',L('查看统计口径','How stats work')),L('按本机日期记录 · ','Device date · ')+timeText(t)+L('，星期',', ')+cnDay(t))+
 '<div class="stat-summary"><div><strong>'+g.total+L('</strong><span>已学词条</span></div><div><strong>','</strong><span>Studied</span></div><div><strong>')+g.days+L('</strong><span>学习天数</span></div><div><strong>','</strong><span>Study days</span></div><div><strong>')+g.stable+L('</strong><span>连续答对 ≥ 3 次</span></div><div><strong>','</strong><span>3+ in a row</span></div><div><strong>')+g.due+L('</strong><span>待复习</span></div></div>','</strong><span>Due</span></div></div>')+
 litStatsLink()+L('<div class="progress-grid"><div class="surface study-week"><h2>近 7 天</h2><p>今天新学 ','<div class="progress-grid"><div class="surface study-week"><h2>Last 7 days</h2><p>Today · New ')+d.fresh.length+L(' 个，复习 ',' · Reviewed ')+d.review.length+L(' 个</p><div class="bars">','</p><div class="bars">')+week.map((v,i)=>'<div class="bar-col '+(i===6?'today':'')+'"><strong>'+M.count(v)+'</strong><div><span style="height:'+100*M.count(v)/peak+'%"></span></div><b>'+(i===6?L('今天','Today'):L('周','')+cnDay(t-6+i))+'</b></div>').join('')+L('</div><p class="meta">柱高表示每天完成计划首答的词条数。</p></div>','</div><p class="meta">Bars count the first planned attempts for each day.</p></div>')+
 L('<div class="surface retention"><div class="row"><h2>近 30 天首答</h2>','<div class="surface retention"><div class="row"><h2>First attempts · 30 days</h2>')+iconB('method','Info',L('统计口径','About these stats'))+'</div>'+acc(L('看词选义','Match meaning'),g.recognized,g.recognize)+acc(L('语境填空','Fill the gap'),g.produced,g.produce)+acc(L('跨日复习 · 填空','Later recall · fill in'),g.delayed,g.delay)+acc(L('满一周后 · 新句首答','New context after a week'),g.probed,g.probe)+
 '<p class="meta">'+(g.probe?L('新句首答只计每个内置词学满 7 天后的首次到期复习。题量少时，请结合次数看结果。','This counts the first due review at least a week after learning a word. Check how many attempts the rate is based on.'):L('内置词学满 7 天后的首次到期复习，会出现一个从没练过的新句子。','On the first due review after at least a week, you’ll see the word in a new sentence.'))+'</p></div>'+
 L('<div class="surface schedule"><h2>未来 7 天复习</h2><p>依照当前记录估算，答题后会更新。</p>','<div class="surface schedule"><h2>Next 7 days</h2><p>Estimated from saved results. Updates as you answer.</p>')+
 '<div class="due-days">'+next.map((n,i)=>'<div><span>'+(i===0?L('明天','Tomorrow'):L('周','')+cnDay(t+i+1))+'</span><strong>'+n+'</strong></div>').join('')+'</div>'+
 button(g.due?'start':'nav',g.due?L('开始复习','Start review'):L('回到今日学习','Back to Today'),'soft-btn','home')+'</div>'+
 L('<div class="surface practice-status"><h2>练习记录</h2>','<div class="surface practice-status"><h2>Practice history</h2>')+
 L('<div class="stat-row"><span>已完成理解题的场景</span><b>','<div class="stat-row"><span>Scene questions completed</span><b>')+state.doneScenes.length+' / '+SCENES.length+'</b></div>'+
 L('<div class="stat-row"><span>近 30 天专项作答与加练</span><b>','<div class="stat-row"><span>Extra practice in the past 30 days</span><b>')+g.extra+L(' 次</b></div>','</b></div>')+
 L('<div class="stat-row"><span>已对练的角色</span><b>','<div class="stat-row"><span>Roles practised</span><b>')+state.roles.length+' / '+SCENES.length*2+'</b></div>'+
 L('<div class="stat-row"><span>近 30 天自评能说出</span><b>','<div class="stat-row"><span>Confident replies · 30 days</span><b>')+(g.turns?g.spoken+' / '+g.turns+L(' 句',' lines'):'—')+'</b></div>'+
 L('<div class="stat-row"><span>近 30 天跟读自评</span><b>','<div class="stat-row"><span>Shadowing self-checks · 30 days</span><b>')+g.speech+L(' 次</b></div>','</b></div>')+
 L('<div class="stat-row"><span>需要巩固的词条</span><b>','<div class="stat-row"><span>Words to revisit</span><b>')+g.weak+L(' 个</b></div>','</b></div>')+
 button(g.weak?'weak':'all-scenes',g.weak?L('重练待巩固词','Practise tricky words'):L('去练一段对话','Try a conversation'),'text-btn')+'</div></div>';
}

let offlineBusy=false,voiceJob=null;
let pocketSets;
function offlineGroups(){
 if(!pocketSets){
   const lessons=EAR.flatMap(x=>[x.line,x.key,...x.parts]);
   const hearing=BK.hearingTerms.flatMap(k=>BK.index[k].hearing.examples.map(x=>x.en));
   const terms=BK.entries.flatMap(w=>w.reading?[w.key,w.key+'|alt']:[w.key]);
   pocketSets=[
     ['studio',L('AI 配音','AI recordings'),VOICE.select('studio')],
     ['ear',L('精听与辨音','Listening and sounds'),VOICE.select([...lessons,...hearing,'a','a|alt'])],
     ['terms',L('词书单词','Word book audio'),VOICE.select(terms)],
     ['model',L('本机合成','On-device voice'),VOICE.select('model')]
   ];
 }
 return pocketSets;
}
const wbSize=n=>(Math.ceil(n/1e5)/10).toFixed(1)+' MB';
function offlineOption(){
 if(!window.WordbayOffline)return '';
 return L('<section class="bk-offline" aria-labelledby="wb-package"><h3 id="wb-package">离线学习</h3>','<section class="bk-offline" aria-labelledby="wb-package"><h3 id="wb-package">Offline access</h3>')+
  L('<p class="meta">先保存课程和词典，再选需要的发音包。断网后用同一浏览器打开原网址。建议连接 Wi-Fi。</p>','<p class="meta">Save lessons, books and the dictionary, then choose a voice pack. Reopen this address in the same browser offline. Wi-Fi is recommended.</p>')+
  L('<div id="wb-copy" role="status" aria-live="polite">正在检查本机…</div>','<div id="wb-copy" role="status" aria-live="polite">Checking this device…</div>')+
  '<div id="wb-voices" aria-live="polite"></div></section>';
}
function audioProgress(){
 const view=$('#wb-voices');
 if(!view||!voiceJob)return;
 const n=Math.floor(100*voiceJob.saved/voiceJob.total),label=voiceJob.stop?L('正在暂停…','Pausing…'):voiceJob.label+' · '+n+'%';
 const info=view.querySelector('strong');
 if(info){info.textContent=label;view.querySelector('.track i').style.width=n+'%';return}
 view.innerHTML='<div><strong>'+label+'</strong>'+button('offline',L('暂停','Pause'),'text-btn','pause')+'</div>'+bkTrack(n,100);
}
async function offlineState(action){
 const web=window.WordbayOffline,el=$('#wb-copy'),sounds=$('#wb-voices');
 if(!el||!web||offlineBusy)return;
 const ctl=(name,label)=>button('offline',label,'text-btn',name);
 const failed=()=>L('<p class="meta">暂时无法保存。请联网后重试，或使用离线 HTML 文件或安卓安装版。</p>','<p class="meta">Unable to save. Reconnect or use the offline HTML or Android edition.</p>')+ctl('save',L('重试','Retry'));
 if(voiceJob&&action){
    if(action==='pause'){voiceJob.stop=true;audioProgress();return}
    return toast(L('请先暂停发音包下载','Pause the audio download first'));
 }
 const download=action==='voice'||/^voice-(ear|terms|model|studio)$/.test(action);
 if(action==='confirm'){
   sounds.innerHTML='';
   el.innerHTML=L('<p>将移除本机课程、词典和发音包副本，学习记录仍会保留。</p><div>','<p>Remove the offline lessons, dictionary and audio copies? Your progress will stay.</p><div>')+ctl('remove',L('确认移除','Remove'))+ctl('',L('取消','Cancel'))+'</div>';return;
 }
 if(action==='clear-audio'){await VOICE.remove().catch(()=>toast(L('移除失败，请重试','Could not remove files. Try again.')));action=''}
 if(action==='sound-confirm'){
    sounds.innerHTML=L('<p>移除发音包后，示范音与本机语音模型将按需加载。</p><div>','<p>After removal, audio and the local voice model will load on demand.</p><div>')+ctl('clear-audio',L('移除发音包','Remove audio'))+ctl('',L('取消','Cancel'))+'</div>';return;
 }
 let warning='';
 try{
   if(action==='save'||action==='remove'){
     offlineBusy=true;sounds.innerHTML='';
     el.textContent=action==='save'?L('正在保存课程与词典…','Saving lessons and dictionary…'):L('正在移除离线副本…','Removing offline copy…');
     if(action==='remove')await VOICE.remove();
     await web[action]();
   }else if(download){
     const chosen=offlineGroups().find(([id])=>action==='voice-'+id);
     const selection=chosen?.[2];
     voiceJob={saved:0,stop:false,total:VOICE.weight(selection),label:chosen?.[1]||L('保存发音包','Save audio')};sounds.innerHTML='';audioProgress();
     try{
       if(await web.status()!=='ready')throw Error('Save the lessons first');
       await VOICE.save(n=>{voiceJob.saved=n;audioProgress()},()=>voiceJob.stop,selection);
     }catch{warning=L('<p class="meta">未能全部保存。请检查网络和可用空间，已保存的部分可以继续使用。</p>','<p class="meta">Some files could not be saved. Check storage and your connection. Completed files are still available.</p>')}
     finally{voiceJob=null}
   }
   const result=await web.status();
   if(!el.isConnected)return;
   el.innerHTML={
     ready:'<div><strong>'+ico('CircleCheck',17)+L('课程和词典已保存</strong>','Lessons and dictionary saved</strong>')+ctl('confirm',L('移除副本','Remove copy'))+'</div>',
     old:'<div>'+ctl('save',L('更新离线版','Update offline'))+ctl('confirm',L('移除副本','Remove copy'))+'</div>',
     empty:ctl('save',ico('Download',17)+L('保存课程和词典','Save for offline')),
     unsupported:L('<p class="meta">这个浏览器暂不支持离线启动。可使用离线 HTML 文件或安卓安装版。</p>','<p class="meta">This browser cannot start offline. Use the offline HTML or Android edition.</p>')
   }[result]||failed();
   if(voiceJob){audioProgress();return}
   sounds.innerHTML='';
   if(result==='ready'){
     const {count,bytes}=await VOICE.stored();
     const rows=count===VOICE.count?[]:await Promise.all(offlineGroups().map(async([id,title,ids])=>{
       const local=await VOICE.stored(ids),space=VOICE.weight(ids)-local.bytes;
       return '<div data-group="'+id+'"><span>'+title+'</span>'+(space>0?ctl('voice-'+id,(local.count?L('继续 ','Continue '):L('保存 ','Save '))+wbSize(space)):'<strong>'+ico('CircleCheck',15)+L('已保存</strong>','Saved</strong>'))+'</div>';
     }));
     if(!el.isConnected||voiceJob)return;
     sounds.innerHTML=warning+(count===VOICE.count?
       '<div><strong>'+ico('CircleCheck',17)+L('自然美音已保存 · 含本机合成</strong>','Voice and local model saved</strong>')+ctl('sound-confirm',L('移除发音包','Remove audio'))+'</div>':
       L('<div><span>全部发音 · ','<div><span>All audio · ')+wbSize(VOICE.size-bytes)+'</span>'+ctl('voice',count?L('补齐全部','Finish download'):L('保存全部','Save all'))+'</div>'+
       '<details class="wb-bundles"'+(count||download?' open':'')+L('><summary>按需保存</summary>','><summary>Choose packs</summary>')+rows.join('')+
       L('<p class="meta">精听与辨音含 32 组长句课和 256 句辨音。词书单词含八册词头，本机合成可读自己输入的句子。所有搭配、例句和场景音频随完整包保存。</p></details>','<p class="meta">Listening contains 32 lessons and 256 contrast sentences. The book pack includes all eight books. The on-device voice reads your own text. The full pack adds phrases, examples and dialogues.</p></details>')+
       (count?L('<div><span>已保存 ','<div><span>Saved ')+wbSize(bytes)+'</span>'+ctl('sound-confirm',L('移除发音包','Remove audio'))+'</div>':''));
   }
 }catch{if(el.isConnected)el.innerHTML=action==='remove'?L('<p class="meta">移除未完成，请稍后重试。</p>','<p class="meta">Some files remain. Try again later.</p>')+ctl('',L('重新检查','Check again')):failed()}
 finally{
    if(download||['save','remove'].includes(action)){
      if(!download)offlineBusy=false;
      if(!el.isConnected&&$('#wb-copy'))offlineState();
    }
 }
}
function settingsPanel(preserve=false){
 if(!preserve)settings={...state.prefs};
 const row=(h,description,base,opts)=>'<fieldset><legend>'+h+'</legend><div class="pref-options">'+opts.map(([id,v])=>chip('pref',base+'|'+id,v,settings[base]===id)).join('')+'</div><p class="meta">'+description+'</p></fieldset>';
 const body='<div class="settings-body">'+languageSetting()+settingsBookLink()+
 row(L('场景课每天想学多久？','Daily time for scenes'),L('每组计划最多 ','Up to ')+Math.round(settings.minutes*.8)+L(' 个词，包含到期复习。用时因人而异。',' words per set, including due reviews. Actual time varies.'),'minutes',[[5,L('5 分钟','5 min')],[10,L('10 分钟','10 min')],[15,L('15 分钟','15 min')]])+
 row(L('想先学哪类英语？','Focus area'),L('只调整新词的顺序，已到期的词优先复习。','Changes the order of new words. Due reviews come first.'),'group',['全部','日常','旅行','职场','社交'].map(x=>[x,appLabel(x)]))+
 L('<label class="pref-row">优先学习的场景<span class="select-box"><select aria-label="优先学习的场景" id="priority"><option value="">自动安排</option>','<label class="pref-row">Priority scene<span class="select-box"><select aria-label="Priority scene" id="priority"><option value="">Automatic</option>')+
 SCENES.filter(s=>settings.group==='全部'||settings.group===s.group).map(s=>'<option value="'+s.id+'" '+(settings.priority===s.id?'selected':'')+'>'+s.title+'</option>').join('')+
 (state.custom.length?'<option value="mine" '+(settings.priority==='mine'?'selected':'')+L('>我的单词</option>','>My words</option>'):'')+'</select>'+ico('ChevronDown',17)+'</span></label>'+
 row(L('场景课新词怎么学？','New scene words'),settings.strategy==='guided'?L('先读词卡，再选义，换一句话填空。','Read a card, match the meaning and fill a gap in a different sentence.'):L('跳过词卡和选义，直接填空。答错会在本组再练一次。','Start with a gap. Missed items return later in this set.'),'strategy',[['guided',L('循序练习','Guided')],['test',L('直接填空','Direct recall')]])+
 row(L('朗读速度','Playback speed'),L('试听整句，留意 a little 中轻读的 a。','Listen for the weak a in “a little.”'),'rate',[[0.8,'0.8×'],[1,'1.0×'],[1.15,'1.15×']])+
 vxSettings()+voiceRow()+L('<label class="pref-row">新词自动朗读<input id="auto" type="checkbox" role="switch" ','<label class="pref-row">Play new words automatically<input id="auto" type="checkbox" role="switch" ')+(settings.auto?'checked':'')+'></label>'+
 row(L('外观','Appearance'),L('选择跟随系统，夜间阅读时可自动切换。','Follow your device to switch automatically at night.'),'theme',[['system',L('跟随系统','System')],['light',L('浅色','Light')],['dark',L('深色','Dark')]])+
 nlLooks(settings,true)+offlineOption()+
 (state.session?L('<p class="meta">进行中的练习将保留，新计划从下一组开始。</p>','<p class="meta">The current set is safe. New plans start with the next set.</p>'):'')+
 '<div class="setting-links">'+button('method',ico('BookOpenCheck',18)+L('学习方法','How it works'),'plain')+button('backup',ico('Database',18)+L('备份与恢复','Backup & restore'),'plain')+'</div>'+
 '<div class="wb-credit-link">'+button('bk-notice',L('霓语 8.0 · 词典与语音来源','NEONLEX 8.0 · Sources and licenses'),'text-btn')+'</div>'+
 '<p class="meta">'+(window.WordbayHost?L('记录保存在本机应用内。卸载或清除数据前请先导出备份。','Records stay in this app. Export a backup before uninstalling or clearing data.'):L('学习记录保存在此浏览器。清除网站数据或更换设备可能使记录丢失。','Records stay in this browser. Export a backup before clearing site data or changing devices.'))+'</p>'+
 '</div><div class="panel-footer">'+button('apply', L('保存设置','Save settings'),'primary wide')+'</div>';
 sheet('settings',L('学习设置','Settings'),body,'settings-panel',preserve);setAppearance(settings.theme);offlineState();
}
function methodPanel(){
 sheet('method',L('霓语怎样安排复习？','How are reviews scheduled?'),'<div class="info-body">'+bookRules()+L('<h3>场景课 · 先看例句，再自己想</h3><p>每次认识最多 4 个新词，再遮住释义选词义，最后换一句话填空。也可以在设置中选「直接填空」。复习直接从填空开始。内置词换用新的复习语境，学满 7 天后的首次到期复习会再换一句，单独统计。单词和含义一起记录，例如 change 的「找零」和「换乘」会分别排期。</p>','<h3>Scenes · recall in context</h3><p>Learn up to four new words at a time. Match their meanings, then fill the gaps in new sentences. Direct recall skips the cards. Reviews begin with a gap. A new example is reserved for the first due review after a week. Different senses of change, such as money returned and switching trains, have separate schedules.</p>')+
 L('<h3>下次什么时候见？</h3><p>首次独立填对，明天复习。以后连续答对，间隔依次增加至 3、7、14、30、60 天。填错、看过答案或用过提示，次日再练。具体天数是产品初始参数。</p>','<h3>When will a word return?</h3><p>After a correct answer without help, review tomorrow. Further correct answers extend the interval to 3, 7, 14, 30 and 60 days. A hint, revealed answer or error brings it back tomorrow. These are default intervals.</p>')+
 L('<h3>怎样读懂进度？</h3><p>看词选义与语境填空分开计数。跨日复习只统计之前学过、本次到期的首次填空。专项和本轮纠错不改变复习日期，也不抬高首答正确率。填空按本课目标词核对，部分英美拼写均可。遇到已收录的同义表达，先提示重试。其他合理说法可能未收录。</p>','<h3>Reading your stats</h3><p>Word recognition and recall are counted separately. Later recall counts the first due gap for a previously studied word. Drills and retries do not change review dates or first-attempt accuracy. Gap answers are checked against the lesson word. Some spelling variants are accepted, and known synonyms give you another try. Other valid answers may be missing.</p>')+
 L('<h3>一周后还能用吗？</h3><p>内置词在初学至少 7 天后的第一次到期复习，才会出现保留的第四句。例子里，周一学词，周二、周五都答对后，下周五才会遇到这道题。结果按实际复习日记录。它不代表固定第 7 天的记忆率。</p><h3>少量多次</h3><p>计划优先处理到期词，剩余名额才安排新词。有积压时可以再练一组。记录按本机自然日更新，跨过午夜会保留已作答结果，未答题目重新排队。</p>','<h3>A week later</h3><p>A fourth sentence is reserved for the first due review at least a week after the first lesson. Learn on Monday and succeed on Tuesday and Friday, and you will see that question the following Friday. The score reflects the day you actually answered.</p><h3>Little and often</h3><p>Reviews come first. New words fill the remaining places. Start another set if you have a backlog. Days follow your device clock. At midnight, answers are kept and outstanding questions are rescheduled.</p>')+
 L('<h3>研究阅读</h3><p><a rel="noopener noreferrer" target="_blank" href="https://doi.org/10.1126/science.1152408">主动提取与延迟回忆 · Science</a><br><a rel="noopener noreferrer" target="_blank" href="https://doi.org/10.1111/lang.12479">二语间隔练习元分析 · Language Learning</a></p></div>','<h3>Research</h3><p><a rel="noopener noreferrer" target="_blank" href="https://doi.org/10.1126/science.1152408">Retrieval and delayed recall · Science</a><br><a rel="noopener noreferrer" target="_blank" href="https://doi.org/10.1111/lang.12479">Spaced practice in second-language learning · Language Learning</a></p></div>'));
}
function backupPanel(){
 sheet('backup',L('备份与恢复','Backup & restore'),L('<div class="info-body"><h3>导出学习记录</h3><p>文件包含各本词书的计划、进度、熟词、场景课学习记录、错题、角色自评统计、收藏、自建词条、学习设置，以及导入的读物全文、阅读进度、书签和摘词。未完成的词书练习可能含本组作答和拼写草稿。文件未加密，不包含录音，请妥善保管。</p>','<div class="info-body"><h3>Export your data</h3><p>This unencrypted file includes word books and plans, lesson results, self-assessments, mistakes, saved words, settings, imported texts, reading positions, bookmarks and excerpts. Unfinished book drills can include drafts. Recordings are excluded. Keep the file private.</p>')+
 button('export',ico('Download',18)+L('保存 JSON 备份','Save JSON backup'),'soft-btn wide')+
 (storage==='invalid'?button('raw',ico('Download',18)+L('保留未识别的原始记录','Save unrecognized records'),'soft-btn wide'):'')+
 L('<h3>从备份恢复</h3><p>选取霓语或旧版词屿导出的 JSON 文件。确认后会替换这台设备上的当前记录。</p>','<h3>Restore a backup</h3><p>Select a NEONLEX or earlier Wordbay backup. Confirming will replace the current records on this device.</p>')+
 '<input type="file" id="restore-file" accept=".json,application/json" hidden>'+button('import',ico('Upload',18)+L('选择备份文件','Choose backup'),'secondary wide')+
 '<div id="restore-feedback" role="alert"></div></div>');
}
function addPanel(id=''){
 editID=id; const w=id?byID[id]:null;
 sheet('add',w?L('编辑词条','Edit entry'):L('添加单词','Add word'),'<form class="edit-form" id="entry-form">'+
 L('<label>英语单词或短语<input name="en" lang="en" placeholder="例如 take a break" autocomplete="off" autocapitalize="off" maxlength="54" required></label>','<label>English word or phrase<input name="en" lang="en" placeholder="e.g. take a break" autocomplete="off" autocapitalize="off" maxlength="54" required></label>')+
 L('<label>中文释义<input name="zh" placeholder="休息一下" maxlength="60" required></label>','<label>English definition<input name="zh" placeholder="pause briefly" maxlength="60" required></label>')+
 L('<label>英文例句 <span>选填</span><textarea name="ex" lang="en" rows="2" placeholder="Let’s take a break." maxlength="190"></textarea></label>','<label>Example <span>optional</span><textarea name="ex" lang="en" rows="2" placeholder="Let’s take a break." maxlength="190"></textarea></label>')+
 L('<label>例句翻译 <span>选填</span><input name="tr" placeholder="我们休息一下吧。" maxlength="190"></label>','<label>Paraphrase <span>optional</span><input name="tr" placeholder="Let’s pause for a moment." maxlength="190"></label>')+
 (w?L('<p class="meta">编辑保留已有进度。如需学习新的义项，请另建词条。</p>','<p class="meta">Edits keep the current progress. Add a new entry to practise a different sense.</p>'):L('<label class="check-row"><input type="checkbox" name="priority" checked>优先安排我的单词</label>','<label class="check-row"><input type="checkbox" name="priority" checked>Prioritize my words</label>'))+
 L('<p class="meta">用含有原词的例句生成填空。没有例句时，用中文释义提示回忆。</p><p id="entry-error" class="input-error" role="alert"></p>','<p class="meta">Include the word once in your example to create a gap. Without an example, the definition is the prompt.</p><p id="entry-error" class="input-error" role="alert"></p>')+
 '<button class="primary wide" type="submit">'+(w?L('保存修改','Save changes'):L('保存到单词本','Save word'))+'</button>'+(w?button('delete-entry',L('删除这个词条','Delete this word'),'plain danger wide',id):'')+'</form>');
 if(w){for(const key of ['en','zh','ex','tr'])$('#entry-form').elements[key].value=englishMode?asEnglish(w[key]):w[key]}
}
