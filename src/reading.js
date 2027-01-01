/* NEONLEX Reader. The nine public texts stay compressed until opened. Only the
   current text and one compact lookup table are kept in memory. */
const RL=globalThis.WordbayReadLex.make(RC,PRESS,RF,{terms:lexTerms,local:localKey,novel:ozSense,expression:ozExpression});
const lit=()=>state.reading;
const litCatalog=()=>[...lit().books,...PRESS.catalog];
const litBook=id=>litCatalog().find(b=>b.id===id);
const litLast=()=>litBook(lit().last)||litBook('alice');
const litName=b=>b?.title||L(b?.zh,b?.en)||L('未命名读物','Untitled');
const litCount=n=>Number(n||0).toLocaleString('en-US');
const litPageLabel=(n,t)=>L('第 '+n+' / '+t+' 节',n+' / '+t);
const litPlace=b=>lit().places[b.id];
const litStats=()=>lit().history[today()]||{words:0,pages:0,cards:0,correct:0};
const litDue=()=>RC.due(lit(),today());
const litMsg=(zh,en)=>toast(L(zh,en));
const litWords=n=>litCount(n)+L(' 词',n===1?' word':' words');
const litChapters=b=>b.chapters+(b.collection?L(' 篇',' stories'):b.chapters===1?L(' 章',' chapter'):L(' 章',' chapters'));
const litKind=b=>b.spoken?L('配音读物','Audio book'):b.title?L('我的读物','My book'):L(b.genre,b.tag);
const litDetail=b=>[b.level,litChapters(b),litWords(b.words)].filter(Boolean).join(' · ');
let litFind='',litFilter='all',litVolume=null,litAt=0,litInput=null,litBusy=false,litSaveTimer=0,litChosen=null,litQuiz=null,litMarker=null;
function litReset(){
 cpVisit=false;
 WB_AUDIO_BOOK.release();
 clearTimeout(litSaveTimer);litFind='';litFilter='all';litVolume=null;litAt=0;litInput=null;litBusy=false;litChosen=null;litQuiz=null;litMarker=null;
}
function litDismiss(){
 lp=null;
 litContents=null;
 litInput=null;litChosen=null;litBusy=false;
 $('.lit-token.live')?.classList.remove('live');
}
function litCover(b){
 if(b.title){
   const h=Array.from(b.id).reduce((x,y)=>x+y.charCodeAt(0)*19,0)%354;
   return '<span class="lit-cover lit-personal" style="--hue:'+h+'" aria-hidden="true"><b>'+esc(RC.shorten(b.title,36))+'</b>'+ico('BookOpen',22)+'</span>';
 }
 return '<span class="lit-cover lit-art" style="--x:'+((b.cover%3)*50)+'%;--y:'+(Math.floor(b.cover/3)*50)+'%" aria-hidden="true"></span>';
}
function litShortTitle(b){return b.title||L(b.zh,({alice:'Alice in Wonderland',oz:'The Wizard of Oz',wilde:'Children’s Stories',holmes:'Sherlock Holmes'})[b.id]||b.en)}
function litLaunch(bookHome=false){
 const b=litLast(),p=litPlace(b),due=litDue().length;
 return '<div class="lit-launch'+(bookHome?' lit-launch-wide':'')+'">'+
  button('nav',litCover(b)+'<span><b>'+L('英文阅读','Read in English')+'</b><small>'+esc(litShortTitle(b))+(p?' · '+RC.progress(p)+'%':' · '+b.level)+'</small></span>'+ico('BookOpen',20),'lit-go','reading')+
  (due?button('lit-quiz',ico('RefreshCcw',16)+L('复习 '+due,'Review '+due),'soft-btn tiny'):'')+'</div>';
}
function litNotesLink(){
 return lit().cards.length?button('lit-cards',ico('BookMarked',19)+L('阅读摘词','Reading words')+' <b>'+lit().cards.length+'</b>'+ico('ChevronRight',17),'saved-shortcut'):'';
}
function litStatsLink(){
 const h=litStats();
 return button('lit-stats',ico('BookText',20)+'<span>'+L('今日阅读','Reading today')+'　<b>'+litWords(h.words)+'</b></span><small>'+L('原句复习 ','Recall ')+h.cards+'</small>'+ico('ChevronRight',18),'lit-stats-link');
}
function litReport(){
 const lib=lit(),d=today(),week=Array.from({length:7},(_,i)=>lib.history[d-6+i]||{}),sum=k=>week.reduce((n,day)=>n+(day[k]||0),0);
 const peak=Math.max(1,...week.map(x=>x.words||0));
 const days=Object.values(lib.history).filter(x=>x.pages>0).length,finished=Object.values(lib.places).filter(x=>x.done).length;
 sheet('lit-stats',L('阅读足迹','Reading activity'),'<div class="lit-report"><p class="meta">'+L('近 7 天','Last 7 days')+'</p><h2>'+litWords(sum('words'))+'</h2>'+
  '<div class="bars">'+week.map((h,i)=>'<div class="bar-col '+(i===6?'today':'')+'"><strong>'+litCount(h.words)+'</strong><div><span style="height:'+100*(h.words||0)/peak+'%"></span></div><b>'+(i===6?L('今天','Today'):cnDay(d-6+i))+'</b></div>').join('')+'</div>'+
  [[L('读完的小节','Sections this week'),sum('pages')],[L('原句复习','Words reviewed'),sum('cards')],[L('独立拼对','Recalled unaided'),sum('correct')],[L('近一年阅读天数','Reading days in the past year'),days],[L('读完的书','Books finished'),finished]].map(([s,n])=>'<div class="stat-row"><span>'+s+'</span><b>'+n+'</b></div>').join('')+
  '<p class="meta">'+L('点“下一节”或“读完本节”后才计入阅读量。同一节重读不重复计数。跳过的内容可以从目录补读。','Moving to the next section or finishing the last one counts its words once. Revisit gaps from the contents page.')+'</p>'+
  button('lit-library',ico('BookOpen',18)+L('打开书架','Open library'),'primary wide','reading')+'</div>');
}
function litHero(b){
 const p=litPlace(b),words=litStats().words,due=litDue().length;
 const head=p?(p.done?L('已读完','Finished'):L('上次读到','Continue')):L('从这里开始','A good first read');
 const detail=p?litPageLabel(p.page+1,p.count)+' · '+RC.progress(p)+'%':litDetail(b);
 return '<div class="lit-overview"><section class="lit-hero"><aside class="nl-literary" aria-hidden="true">'+litCover(b)+'</aside><div><small>'+ico(p?'Bookmark':'BookOpen',16)+head+'</small><h2>'+esc(b.title||b.en)+'</h2>'+
 '<p>'+esc(detail)+'</p>'+button('lit-open',L(p?.done?'重新读':p?'继续阅读':'开始阅读',p?.done?'Read again':p?'Continue':'Start reading'),'lit-start',b.id+(p?.done?'|0':''))+'</div>'+
 button('lit-detail',litCover(b),'lit-hero-cover',b.id,litName(b))+'</section>'+
 '<div class="lit-snapshot">'+
 button('lit-stats',ico('ChartColumn',22)+'<span><b>'+litCount(words)+'</b><small>'+L('今日词数','Words today')+'</small></span>','lit-meter')+
 button('lit-cards',ico('BookMarked',22)+'<span><b>'+lit().cards.length+'</b><small>'+L('阅读摘词','Saved words')+'</small></span>','lit-meter')+
 button(due?'lit-quiz':'lit-cards',ico('RefreshCcw',20)+'<span><b>'+due+'</b><small>'+L('原句复习','Due today')+'</small></span>','lit-meter'+(due?' has-due':''))+'</div></div>';
}
function litTile(b){
 const p=litPlace(b);
 return button('lit-detail','<span class="lit-jacket">'+litCover(b)+(p?'<span class="lit-completion">'+(p.done?ico('Check',14):'')+RC.progress(p)+'%</span>':'')+'</span><b>'+esc(litName(b))+'</b><small>'+esc(b.level?b.level+' · '+litKind(b):litWords(b.words))+'</small>','lit-tile',b.id,litName(b)+' · '+b.author+' · '+litDetail(b));
}
function litSnippet(s,k,end){
 // Keep the first and last visible word intact in a search result.
 let a=Math.max(0,k-48),z=Math.min(s.length,end+61);
 while(a>0&&a>k-75&&!/\s/.test(s[a-1]))a--;
 while(z<s.length&&z<end+92&&!/\s/.test(s[z]))z++;
 return (a?'… ':'')+esc(s.slice(a,k))+'<em>'+esc(s.slice(k,end))+'</em>'+esc(s.slice(end,z).trimEnd())+(z<s.length?'…':'');
}
function litExplore(query,shelf=false){
 const q=RC.clean(query).trim();
 if(!/^[A-Za-zÀ-ÖØ-öø-ÿŒœ][A-Za-zÀ-ÖØ-öø-ÿŒœ'’ʼ -]{0,88}$/.test(q))return '';
 if(!['home','books','browse','library','reading','novel','scenes','lesson','progress'].includes(route))return '';
 return button('lit-examples',ico('BookOpen',19)+'<span>'+L(shelf?'在正文中查找':'在书中看用法',shelf?'Search in books':'Find in books')+' <b lang="en">'+esc(q)+'</b></span>'+ico('ChevronRight',17),'lit-explore',q);
}
function litDictionaryHit(q,hidden){
 if(q.length<3||q.length>80||!/^[A-Za-zÀ-ÖØ-öø-ÿŒœ'’ʼ]+$/.test(q)||lexTerms(q).length)return '';
 const entry=RL.lookup(q);
 if(!entry||entry.main)return '';
 const form=RC.norm(entry.en)!==RC.norm(q)?'<span lang="en"> → '+esc(entry.en)+'</span>':'';
 return '<section class="surface lit-dict-hit"><div class="row"><h3>'+L('阅读词典','Reading glossary')+'</h3>'+litSound(q,L('朗读单词','Play word'))+'</div>'+
 '<h2 lang="en">'+esc(q)+form+'</h2>'+(hidden?'<details><summary>'+L('点击查看释义','Show meaning')+'</summary>'+litMeaning(entry)+'</details>':litMeaning(entry))+
 litExplore(q)+'</section>';
}
async function litExamples(term){
 if(!term||term.length>100)return;
 media.stop();
 const books=litCatalog().filter(b=>route!=='reading'||litFilter==='all'||(litFilter==='started'?!!litPlace(b):litFilter==='mine'?!!b.title:!b.title));
 sheet('lit-examples',L('书中用法','In the books'),'<div class="lit-results"><h2 lang="en">'+esc(term)+'</h2><p id="lit-result-count" role="status" class="lit-instruction">'+L('正在查找原句…','Finding passages…')+'</p><div id="lit-passages"></div></div>','lit-dialog');
 const host=$('#lit-passages'),status=$('#lit-result-count');
 let n=0,matches=0,shown=0,failed=0;
 for(const b of books){
   // Yield before each book. Dismissing the sheet cancels the search.
   await new Promise(resolve=>setTimeout(resolve,0));
   if(!host.isConnected)return;
   try{
     const v=litGet(b.id);
     const {count,list}=RC.examples(v,term);
     if(count){
       n++;matches+=count;shown+=list.length;
       const head='<h3>'+esc(litName(b))+' <small>· '+litCount(count)+'</small></h3>';
       const rows=list.map(({i,j,k,end,text:s})=>{
         return button('lit-jump','<span><small>'+esc(litTitle(v,v.pages[i].chapter))+' · '+litPageLabel(i+1,v.pages.length)+'</small><span lang="en">'+litSnippet(s,k,end)+'</span></span>'+ico('ChevronRight',16),'lit-bookmark',b.id+'|'+i+'|'+j+'|'+k+'|'+(end-k));
       }).join('');
       host.insertAdjacentHTML('beforeend','<section>'+head+rows+'</section>');
     }
   }catch{failed++}
 }
 if(!host.isConnected)return;
 status.textContent=(!matches?L('没有找到完全匹配的原文。试试不同词形。','No exact match. Try a different form of the word.'):
   L(n+' 本书中有 '+litCount(matches)+' 个段落。'+(shown<matches?'每本列出前 3 段。':'')+'点原句前往书中。',litCount(matches)+(matches===1?' passage':' passages')+' in '+n+(n===1?' book. ':' books. ')+(shown<matches?'First 3 per book. ':'')+'Tap to read in context.'))+
   (failed?L('有 '+failed+' 本书暂时无法读取。','Could not open '+failed+' titles.'):'');
 status.dataset.done='yes';
}
function litGrid(){
 const more=litExplore(litFind,true);
 const term=RC.norm(litFind);
 const list=litCatalog().filter(b=>litFilter==='all'||(litFilter==='mine'?!!b.title:litFilter==='started'?litPlace(b):!b.title)).filter(b=>!term||[b.title,b.en,b.zh,b.author,b.level,b.genre,b.tag].some(s=>RC.norm(s).includes(term)));
 if(litFilter==='started')list.sort((a,b)=>litPlace(b).time-litPlace(a).time);
 if(!list.length)return term?more||empty('Search',L('没找到这本书','No matches'),L('试试书名、作者或难度。','Try a title, author or level.')):litFilter==='started'?empty('BookOpen',L('还没有阅读记录','Nothing started yet'),L('从一个短故事开始，进度会自动保留。','Try a short story. Your place will be saved.'),'lit-first',L('读一篇寓言','Read a fable')):empty('FolderOpen',L('添加你自己的读物','Bring your own books'),L('粘贴英文段落，或从本机导入 TXT 和 EPUB。','Paste English text or import a TXT or EPUB file.'),'lit-import',L('添加读物','Add a book'));
 return more+'<div class="lit-grid">'+list.map(litTile).join('')+'</div>';
}
function litShelf(){
 return mainTitle(L('英文阅读','Reading'),button('lit-import',ico('Plus',19)+L('添加读物','Add a book'),'soft-btn tiny'))+
 litHero(litLast())+epLaunch(true)+'<div class="lit-tools"><div class="lit-pills">'+[['all',L('书架','All')],['started',L('在读','Recent')],['classic',L('名著','Classics')],['mine',L('我的','Mine')]].map(([id,name])=>chip('lit-filter',id,name,id===litFilter)).join('')+'</div>'+iconB('lit-search','Search',L('查找读物','Find a book'))+'</div>'+
 '<div class="search lit-search-box" '+(!litFind?'hidden':'')+'>'+ico('Search',18)+'<input type="search" id="lit-find" value="'+esc(litFind)+'" maxlength="100" placeholder="'+L('书名、作者、单词或短语','Title, author, word or phrase')+'" aria-label="'+L('查找读物','Find a book')+'"></div>'+
 '<div id="lit-grid">'+litGrid()+'</div><p class="lit-credit">'+L('点单词查义，收藏原句后可以回到书中复习。难度为估计值。','Tap a word to look it up. Save it to practise in the original sentence. Levels are approximate.')+' '+button('lit-credits',L('文本来源','Editions'),'text-btn')+'</p>';
}
function litCredits(){
 sheet('lit-credits',L('原著与词典','Books & glossary'),'<div class="info-body"><p>'+L('选用 Standard Ebooks 整理的美国公版英文文本，编辑内容按 CC0 发布。保留故事正文和章节，略去出版说明、脚注和插图。书封为霓语原创插画。','These public-domain English texts use Standard Ebooks editions with CC0 editorial work. We present the main texts and chapters without illustrations, endnotes or publishing matter. The cover art was created for NEONLEX.')+'</p>'+
 PRESS.catalog.map(b=>'<h3 lang="en">'+esc(b.en)+'</h3><p>'+esc(b.author)+' · '+esc(b.year)+' · '+litChapters(b)+'</p>').join('')+
 '<p>'+L('阅读词典结合霓语双解、ECDICT、WordNet 3.0 和专名、古拼写注释。多义词请结合原句判断。','This glossary uses NEONLEX, ECDICT, WordNet 3.0 and editorial notes on names and historical spellings. Check the sense against the sentence.')+'</p>'+button('bk-notice',L('完整许可','All licenses'),'text-btn')+'</div>');
}
function litPreview(id){
 const b=litBook(id);if(!b)return;
 const p=litPlace(b),marks=lit().marks.filter(m=>m.id===id).length;
 sheet('lit-detail',L('读物详情','About the book'),'<div class="lit-detail"><div class="lit-coverline">'+litCover(b)+'<section><h2>'+esc(b.title||b.en)+'</h2><p>'+esc([!englishMode&&b.zh,b.author].filter(Boolean).join(' · '))+'</p><small>'+litDetail(b)+'</small></section></div>'+
 cpLink(true,id)+
 (b.spoken?'<div id="spoken-info" class="vx-book-ready"></div>':'')+
 (b.title?'':'<p class="lit-blurb">'+esc(L(b.description,b.intro))+'</p>')+
 (p?'<div class="lit-place"><small>'+litPageLabel(p.page+1,p.count)+'</small><b>'+RC.progress(p)+'%</b></div><div class="track"><i style="width:'+100*p.read.length/p.count+'%"></i></div>':'')+
 '<div class="lit-row">'+button('lit-open',ico('BookOpen',18)+L(p?'继续阅读':'开始阅读',p?'Continue':'Read now'),'primary wide',id)+button('lit-index',ico('List',18)+L('目录','Contents')+(marks?' · '+marks:''),'soft-btn',id)+'</div>'+
 button('lp-open',ico('BookMarked',17)+L('先预习这一节的词','Preview this section’s words')+ico('ChevronRight',17),'lp-open',id)+
 (b.title?'<div class="lit-row">'+button('lit-rename',ico('PencilLine',17)+L('编辑书名','Edit details'),'text-btn',b.id)+button('lit-delete',ico('Trash2',17)+L('移除读物','Remove book'),'text-btn danger',b.id)+'</div>':'')+'</div>');
 if(b.spoken)WB_AUDIO_BOOK.status(b);
}
function litBad(e){
 const map={length:L('内容太长。请分成较短的文本再导入。','This text is too long. Split it into smaller files.'),
 capacity:L('读物已达本机容量上限。可先备份再移除旧读物。','Your library is full. Back up your data and remove an older import.'),
 locked:L('此 EPUB 已加密，无法读取。','This EPUB is encrypted and cannot be read.'),
 chapters:L('没有可读章节，或章节超过 900。','No readable chapters, or more than 900 chapters.'),
 file:L('请选择 24 MB 以内的 TXT、MD、EPUB 或 WBA。','Choose a TXT, MD, EPUB or WBA up to 24 MB.'),
 audioBook:L('配音文件不完整或格式不兼容。请从霓语电脑配音工具重新导出。','Invalid audio book. Export it again from NEONLEX Studio.'),
 speechSpace:L('配音未保存。请检查设备空间和浏览器的本地存储权限。','Audio not saved. Check local storage space and browser permissions.'),
 epub:L('无法解析这本 EPUB，请确认文件完整且未加密。','This EPUB could not be parsed. Check that it is complete and unencrypted.')};
 const detail=map[e?.message]||L('未能读到英文正文。请检查内容和文件编码。','No English text found. Check the text and file encoding.');
 const err=$('#lit-error');if(err)err.textContent=detail;else toast(detail);
}
function litImport(id=''){
 const b=litBook(id),existing=b?.title;
 litInput=null;litBusy=false;
 sheet('lit-add',existing?L('编辑读物','Edit book'):L('添加读物','Add a book'),
 '<form class="lit-form" id="lit-form" data-id="'+esc(existing?id:'')+'">'+
 (existing?'':'<input type="file" id="lit-file" hidden accept=".txt,.md,.text,.epub,.wba,text/plain,text/markdown,application/epub+zip">'+button('lit-file',ico('FolderOpen',23)+L('选择文件或配音读物','Choose a file or audio book'),'lit-upload')+'<p class="meta" id="lit-file-info" role="status">'+L('支持 TXT、MD、未加密 EPUB 和霓语配音读物（.wba），上限 24 MB。也可直接粘贴英文。','TXT, MD, unencrypted EPUB and NEONLEX audio books (.wba) up to 24 MB. Or paste text below.')+'</p>')+
 '<label>'+L('书名或文章标题','Title')+'<input id="lit-title" maxlength="100" value="'+esc(existing||'')+'" placeholder="'+L('可留空，自动取首行','Optional, defaults to the first line')+'"></label>'+
 '<label>'+L('作者','Author')+'<input id="lit-author" maxlength="76" placeholder="'+L('选填','Optional')+'" value="'+esc(b?.author||'')+'"></label>'+
 (existing?'':'<label id="lit-text-label">'+L('英文正文','English text')+'<textarea id="lit-text" rows="6" spellcheck="false" autocapitalize="off" placeholder="'+L('粘贴英文文章，可用 Chapter 1 或 # 标题分章。','Paste text here. Use Chapter 1 or # headings.')+'"></textarea></label><p class="meta">'+L('仅保存在本机，也会随学习备份一起导出。每本不超过 150 万字符。','Saved on this device and included in your backups. Up to 1.5 million characters per book.')+'</p>')+
 '<div id="lit-error" class="input-error" role="alert"></div><button type="submit" id="lit-submit" class="primary wide">'+(existing?L('保存','Save'):L('加入书架','Add to library'))+'</button></form>','lit-dialog');
}
async function litLoad(f){
 if(!f||litBusy)return;
 const form=$('#lit-form'),btn=$('#lit-submit'),info=$('#lit-file-info');
 if(!form)return;
 litBusy=true;btn.disabled=true;$('#lit-error').textContent='';
 const old=info.textContent;info.textContent=L('正在读取…','Opening…');
 try{
   const data=await (/\.wba$/i.test(f.name)?WB_AUDIO_BOOK.file(f):RF.file(f));
   if(!form.isConnected)return;
   litInput=data;
   $('#lit-title').value=RC.shorten(data.title||f.name||'',100);$('#lit-author').value=RC.shorten(data.author,76);
   $('#lit-text').value=data.text||'';$('#lit-text-label').hidden=!data.text;
   info.innerHTML=(data.audio?'<div class="vx-book-ready">'+ico('Headphones',16)+L('已读取配音。添加相同正文时会更新本机声音，保持原有进度。请另存 .wba 文件，学习备份仅包含正文。','Audio ready. Adding identical text updates the voice and keeps your place. Save your .wba separately. Backups include text only.')+'</div>':'')+'<b>'+esc(f.name||'EPUB')+'</b> · '+litChapters({chapters:data.chapters.length})+' · '+litWords(RC.paginate(data.chapters).words)+' '+button('lit-clear',L('清除','Clear'),'text-btn');
 }catch(e){if(form.isConnected){info.textContent=old;litBad(e)}}
 finally{if(form.isConnected){btn.disabled=false;litBusy=false}}
}
async function litStore(form){
 if(litBusy)return;
 const id=form.dataset.id,old=litBook(id),author=RC.shorten(RC.clean($('#lit-author').value),76);
 let title=RC.shorten(RC.clean($('#lit-title').value),100);
 if(id&&old?.title){
  old.title=title||old.title;old.author=author;persist();render();litPreview(id);return;
 }
 litBusy=true;const btn=$('#lit-submit');btn.disabled=true;
 try{
   const chapters=litInput&&!litInput.text?litInput.chapters:RC.parseText($('#lit-text').value);
   const view=RC.paginate(chapters),data=await RF.encode(chapters);
   if(!form.isConnected)return;
   title=title||RC.shorten(chapters[0][0]||chapters[0][1][0],52);
   const list=lit().books;
   const found=list.find(b=>b.data===data);
   const audio=litInput?.audio;
   if(found&&audio){
     await WB_AUDIO_BOOK.save(found,audio);persist();
     if(!form.isConnected)return;
     closePanel();render();litPreview(found.id);litMsg('配音已更新','Recording updated');return;
   }
   if(found){litPreview(found.id);litMsg('这本书已在书架上','Already in your library');return}
   if(list.length>=RC.limits.books||list.reduce((n,b)=>n+b.data.length,data.length)>RC.limits.compressed)throw Error('capacity');
   const b={title,author,data,time:Date.now(),words:view.words,chapters:chapters.length,id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,9)};
   if(list.reduce((n,t)=>n+RF.checkBook(t),RF.checkBook(b))>RC.limits.expanded*2)throw Error('capacity');
   if(audio){
     await WB_AUDIO_BOOK.save(b,audio);
     if(!form.isConnected){await WB_AUDIO_BOOK.erase(b.id);return}
   }
   list.unshift(b);
   if(!persist()){
     list.shift();if(audio)WB_AUDIO_BOOK.erase(b.id);$('#lit-error').textContent=warning||L('无法保存，请先导出备份。','Cannot save. Export a backup first.');return;
   }
   litFilter='all';litFind='';closePanel();render(true);litPreview(b.id);
 }catch(e){if(form.isConnected)litBad(e)}
 finally{if(form.isConnected){litBusy=false;btn.disabled=false}}
}
function litRemove(id,confirmed=false){
 const b=litBook(id);if(!b?.title)return;
 if(!confirmed){
   sheet('lit-delete',L('移除这本书？','Remove this book?'),'<p class="lit-blurb">'+esc(b.title)+'</p><p>'+L('此书正文、书签和阅读位置将一并移除。摘词和原句仍会保留。','The text, bookmarks and position will be removed. Saved words and their sentences will stay.')+'</p><div class="lit-row">'+button('lit-detail',L('取消','Cancel'),'soft-btn',id)+button('lit-remove',L('确认移除','Remove book'),'secondary danger',id)+'</div>');return;
 }
 const next={...lit(),places:{...lit().places},cards:lit().cards.map(c=>({...c}))};
 if(!RC.removeBook(next,id))return;
 const before=lit(),prior=state.stories.places;state.reading=next;
 state.stories.places=prior.filter(v=>v.bid!==id);
 if(!persist()){state.reading=before;state.stories.places=prior;return}
 if(b.spoken)WB_AUDIO_BOOK.erase(id);
 if(litVolume?.b.id===id)litVolume=null;
 closePanel();render();litMsg('读物已移除','Book removed');
}
