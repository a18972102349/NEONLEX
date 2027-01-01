/* Listen with the phone open. Hearing a word never changes its recall grade. */
let radio=null,radioTimer=0;
function radioBuckets(){
 const s=B(),known=new Set(s.known);
 const active=s.active?BK.books[s.active]:null;
 const queue=(id)=>{
   const p=BK.plan(s,id,today()),pool=BK.order(id,p.pref);
   if(!p.sum.left&&!p.due.length)return pool.slice(0,20);
   return [...new Set([...p.due,...pool.filter(k=>!known.has(k)&&!s.memo[k])])].slice(0,20);
 };
 const rows=[];
 if(route==='browse'){
    const first=bookView.page*20,subset=bookListKeys().slice(first,first+20);
    if(subset.length)rows.push({name:L('当前词表 · 第 ','Current set · ')+(bookView.page+1)+L(' 组',' sets'),id:bookView.id,keys:subset,type:'page'});
 }
 if(active){
   const keys=queue(active.id);
   if(keys.length)rows.push({name:bkCourse(active)+(BK.plan(s,active.id,today()).rest?L(' · 计划',' · Plan'):L(' · 回顾',' · Review')),id:active.id,keys,type:'plan'});
 }
 const scene=activeScene(),sceneWords=inScene(scene.id).filter(w=>w.en&&w.ex);
 const saved=[...s.stars.map(k=>BK.index[k]),...lab().stars.map(k=>talkIndex.get(k)),...state.stars.map(id=>byID[id])].filter(Boolean);
 const weak=BK.all.filter(k=>BK.cat(s,k,today(),known)==='weak'||(!known.has(k)&&s.memo[k]?.i===0));
 const due=BK.reviews(s,today());
 rows.push({name:scene.title+L(' · 场景',' · Scenes'),type:'scene',items:sceneWords,id:''},
  {name:L('我的收藏','Saved words'),type:'stars',items:saved,id:''},{name:L('词书错词','Book mistakes'),type:'weak',keys:weak,id:''},{name:L('到期复习','Due review'),type:'due',keys:due,id:''});
 for(const b of BK.catalog)rows.push({name:bkCourse(b),id:b.id,type:'book',keys:BK.order(b.id,BK.prefs(s,b.id))});
 return rows.map(r=>({...r,items:r.items||r.keys.map(k=>BK.index[k])}));
}
function radioChoose(groups,source,part,offset=0){
 const group=groups[source];if(!group||!group.items.length)return;
 const pages=Math.ceil(group.items.length/20);
 if(part===undefined){
   const index=group.type==='book'?Math.max(0,group.keys.indexOf(lab().positions[group.id])):0;
   part=Math.floor(index/20);offset=index%20;
 }
 if(!Number.isInteger(part)||part<0||part>=pages)return;
 const list=group.items.slice(part*20,(part+1)*20);
 if(!list.length||!Number.isInteger(offset)||offset<0||offset>=list.length)return;
 radioStop();media.stop();
 radio={groups,source,group,pages,part,list,index:offset,reveal:false,playing:false,complete:false,step:0};
 if(route==='radio'){closePanel();render(true)}else go('radio');
}
function radioProgress(r){
 if(r.group.type!=='book')return;
 const id=r.group.id,k=r.list[r.index].key;
 if(lab().positions[id]!==k){lab().positions[id]=k;persist()}
}
function radioJumpRows(q){
 const r=radio,items=r.group.items;
 const input=lexNormalize(q),hits=WordbayListening.findListening(items,input,r.part);
 if(!hits.length)return L('<p class="radio-nohit" role="status">没有找到。输入 1 到 ','<p class="radio-nohit" role="status">No result. Enter a number from 1 to ')+r.pages+L(' 的组号，或试试英文单词。</p>',' or search for a word.</p>');
 return hits.map(pos=>{
   const page=Math.floor(pos/20),start=page*20,first=items[start],last=items[Math.min(start+19,items.length-1)];
   const playing=page===r.part,word=items[pos];
   const description=input&&!/^\d+$/.test(input)?esc(word.en):esc(first.en)+(last!==first?' <span aria-hidden="true">→</span> '+esc(last.en):'');
   return button('ear-r-jump',L('<i>第 ','<i>No.  ')+(page+1)+L(' 组</i><span lang="en">',' sets</i><span lang="en">')+description+'</span>'+ico(playing?'CircleCheck':'ChevronRight',16),
     'ear-row radio-jump'+(playing?' active':''),pos,'',playing?'aria-current="true"':'');
 }).join('');
}
function radioGroups(){
 const r=radio;
 sheet('radio-groups',L('跳到其他组','Jump to a set'),'<div class="ear-menu"><div class="row"><b>'+esc(r.group.name)+L('</b><span class="meta">共 ','</b><span class="meta">Total · ')+r.pages+L(' 组</span></div>',' sets</span></div>')+
  '<label class="radio-query" for="radio-jump">'+ico('Search',18)+
  L('<input type="search" id="radio-jump" placeholder="输入组号或英文单词" aria-label="输入组号或英文单词" autocomplete="off" autocapitalize="off" spellcheck="false"></label>','<input type="search" id="radio-jump" placeholder="Set number or word" aria-label="Set number or word" autocomplete="off" autocapitalize="off" spellcheck="false"></label>')+
  '<div id="radio-matches">'+radioJumpRows('')+'</div>'+
  '<div class="radio-edges">'+button('ear-r-page',L('第一组','First'),'text-btn',0)+button('ear-r-page',L('最后一组','Last'),'text-btn',r.pages-1)+'</div></div>');
}
document.addEventListener('input',e=>{
 if(e.target.id==='radio-jump'&&radio&&modal==='radio-groups')$('#radio-matches').innerHTML=radioJumpRows(e.target.value);
});
document.addEventListener('keydown',e=>{
 if(e.target.id==='radio-jump'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#radio-matches button')?.click()}
});
function radioMenu(){
 const r=radio;
 const group=(x,i)=>{
   const on=i===r.source,pos=x.type==='book'?x.keys.indexOf(lab().positions[x.id]):-1;
   const note=pos>=0?L('续听第 ','Resume · ')+(Math.floor(pos/20)+1)+L(' 组',' sets'):x.items.length?countText(x.items.length)+L(' 词',' words'):L('暂无','Empty');
   return button('ear-r-select',(x.id?cover(BK.books[x.id]):'<i>'+ico({scene:'Compass',stars:'Bookmark',weak:'NotebookPen',due:'CalendarDays'}[x.type]||'BookOpen',18)+'</i>')+
     '<span>'+esc(x.name)+'</span><small>'+note+'</small>'+ico(on?'CircleCheck':'ChevronRight',17),
     'ear-row radio-row'+(on?' active':''),i,'',(!x.items.length?'disabled ':'')+A(on));
 };
 const first=r.groups.findIndex(x=>x.type==='book');
 sheet('radio-menu',L('选择听单','Playlists'),L('<div class="ear-menu"><p class="meta">每组最多 20 个词。计划里优先听到期词，整本词书可跳组、查找和续听。切换听单会保留学习计划。</p>','<div class="ear-menu"><p class="meta">Up to 20 words per set. Due reviews come first. Search, jump between sets or resume a book. Switching playlists keeps your study plan.</p>')+
   r.groups.slice(0,first).map(group).join('')+L('<h3>听整本词书</h3>','<h3>Full word books</h3>')+r.groups.slice(first).map((x,i)=>group(x,i+first)).join('')+'</div>');
}
function radioMark(w){
 if(w.id)return star(w);
 if(talkIndex.has(w.key))return lexPhraseStar(w);
 return bkStar(w.key);
}
function radioPhrase(w){
 if(w.ex)return [w.ex,w.tr];
 if(w.key&&BK.valid(w.key)){
   const first=sentenceBank().examples(w.key)[0];
   if(first)return [first.en,first.zh];
 }
 if(w.pair)return [w.pair.en,w.pair.zh];
 if(w.usage)return [w.usage.en,w.usage.zh];
 return [];
}
function radioPage(){
 const r=radio,w=r.list[r.index],b=BK.books[r.group.id],pref=lab(),q=r.group.name;
 const shown=r.reveal||pref.side==='both',front=shown||pref.side==='front';
 const [sentence,translation]=radioPhrase(w),has=sentence&&VOICE.locate(sentence);
 const face=front?'<div class="'+wordTitleClass(w)+'"><h2 lang="en">'+txt(w.en)+'</h2></div><p class="ipa" lang="en">'+(w.ipa?'/'+esc(w.ipa)+'/':'')+'</p>':
   '<div class="radio-blind">'+ico('AudioLines',40)+L('<p>先听声音，想想是哪个词</p></div>','<p>Listen and recall the word</p></div>');
 const glossLine=shown?'<div class="radio-gloss"><span>'+esc(partOfSpeech(w.pos))+'</span> '+esc(gloss(w))+'</div>':'';
 const line=shown&&sentence?'<div class="radio-line"><p lang="en">'+lexLine(sentence,w.en)+'</p>'+(englishMode?'':'<small>'+esc(translation)+'</small>')+'</div>':'';
 const side=({front:L('遮住释义','Hide meanings'),listen:L('先盲听','Audio first'),both:L('词义同看','Show both')})[pref.side];
 const note=pref.examples?(has?L('单词后播放例句或搭配','Play an example or phrase after each word'):L('本条播放单词读音','Only this word has audio')):L('只听单词','Words only');
 const title=r.complete?L('本组听完了','Set finished'):esc(q);
 const jump=r.pages>1?button('ear-r-groups',L('第 ','No.  ')+(r.part+1)+' / '+r.pages+L(' 组 ',' sets ')+ico('ChevronDown',15),'radio-groups','',L('跳转听单分组，当前第 ','Jump to set · Current ')+(r.part+1)+L(' 组',' sets')):'';
 const dict=lexTerms(w.en)[0];
 const reveal=shown?(dict?button('lex-word',ico('BookA',17)+L('霓语双解','Dictionary'),'text-btn',dict):''):button('ear-r-reveal',ico('Eye',17)+L('揭晓词义','Reveal'),'soft-btn tiny');
 const nextPart=r.complete&&r.part+1<r.pages;
 return '<div class="studio radio-shell">'+studioBar(L('随身听','Audio'),(r.index+1)+' / '+r.list.length,'ear-r-menu',L('听单','Playlist'))+
   '<div class="surface radio-player"><div class="radio-top">'+(b?cover(b):'<i>'+ico('BookHeadphones',23)+'</i>')+
   '<div><b>'+title+'</b>'+jump+'<span id="radio-caption" aria-live="polite">'+note+'</span></div>'+radioMark(w)+'</div>'+
   '<div class="radio-display">'+face+glossLine+line+'<div class="radio-reveal">'+reveal+'</div></div>'+
   '<div class="radio-track">'+bkTrack(r.complete?r.list.length:r.index,r.list.length)+'</div>'+
   '<div class="radio-controls">'+button('ear-r-prev',ico('SkipForward',22),'icon-btn prev','',L('上一个词','Previous word'),r.index?'':'disabled')+
      button('ear-r-play',ico(r.playing?'Pause':r.complete?'RotateCcw':'Play',28),'ear-main','',''+(r.playing?L('暂停','Pause'):r.complete?L('再听一遍','Replay'):L('开始连播','Play all')))+
      button('ear-r-next',ico('SkipForward',22),'icon-btn','',L('下一个词','Next word'),r.index+1<r.list.length?'':'disabled')+'</div>'+
   '<div class="ear-options radio-options">'+button('ear-r-rate',ico('Gauge',17)+earRate(),'','',L('切换速度，当前 ','Change speed · ')+earRate())+
   button('ear-r-loops',ico('Repeat2',16)+pref.loops+L(' 遍','×'))+button('ear-r-side',ico('Eye',16)+side)+'</div></div>'+
   '<div class="radio-more">'+button('ear-r-example',ico(pref.examples?'CircleCheck':'Circle',18)+L('连听配套句子','Play example audio'),pref.examples?'brand-text':'','','',A(pref.examples))+
   (nextPart?button('ear-r-page',L('下一组','Next')+ico('ChevronRight',17),'text-btn',r.part+1):button('ear-r-list',L('本组词表','Words in this set')+ico('List',17),'text-btn'))+'</div>'+
   L('<p class="radio-hint">请保持页面在前台。离开页面会暂停，听词不会改变复习时间。</p></div>','<p class="radio-hint">Keep this page open. Playback pauses when you leave. Listening alone keeps your review dates unchanged.</p></div>');
}
function radioStop(){
 clearTimeout(radioTimer);
 if(!radio)return;
 radio.playing=false;
 if(route==='radio'){
   const el=$('[data-a="ear-r-play"]');
   if(el){el.innerHTML=ico('Play',28);el.setAttribute('aria-label',L('继续播放','Resume'));el.title=L('继续播放','Resume')}
 }
}
function radioStart(){
 const r=radio;if(!r||route!=='radio'||panel.open||document.hidden)return;
 media.stop();clearTimeout(radioTimer);
 if(r.complete){r.complete=false;r.index=0;r.reveal=false;r.step=0}
 r.playing=true;render();
 const w=r.list[r.index],[sample]=radioPhrase(w),items=[w.en];
 if(lab().examples&&sample&&VOICE.locate(sample))items.push(sample);
 const all=Array.from({length:lab().loops},()=>items).flat();
 if(r.step>=all.length)r.step=0;
 const base=r.step;
 const buttonEl=$('[data-a="ear-r-play"]');
 media.play(all.slice(base),buttonEl,lab().rate,n=>{
   if(n<0||r!==radio||route!=='radio')return;
   r.step=n+base;
   radioProgress(r);
   const isLine=r.step%items.length!==0;
   $('#radio-caption').textContent=(isLine?L('例句或搭配','Example or phrase'):L('单词','Word'))+L(' · 第 ',' · ')+(1+Math.floor(r.step/items.length))+L(' 遍','×');
 },0,undefined,false,{gap:780,cancel:radioStop,done:()=>{
    if(route!=='radio'||radio!==r||!r.playing)return;
    r.step=0;
    if(r.index+1===r.list.length){r.playing=false;r.complete=true;render();return}
    radioTimer=setTimeout(()=>{
       if(r!==radio||!r.playing||route!=='radio'||panel.open||document.hidden){radioStop();return}
       r.index++;r.reveal=false;radioStart();
    },1250);
 }});
}
function radioAction(a,p){
 if(a==='ear-radio'){
   const groups=radioBuckets();
   const scene=groups.findIndex(x=>x.type==='scene');
   radioChoose(groups,route==='home'&&B().mode!=='book'&&scene>=0?scene:0);return;
 }
 if(route!=='radio'||!radio)return;
 const r=radio,was=r.playing;
 if(a==='ear-r-reveal'){
   r.reveal=true;
   const tmp=document.createElement('template');tmp.innerHTML=radioPage();
   $('.radio-display').replaceWith(tmp.content.querySelector('.radio-display'));return;
 }
 radioStop();media.stop();
 switch(a){
 case 'ear-r-menu':radioMenu();return;
 case 'ear-r-select':radioChoose(r.groups,Number(p));return;
 case 'ear-r-groups':radioGroups();return;
 case 'ear-r-jump':radioChoose(r.groups,r.source,Math.floor(Number(p)/20),Number(p)%20);return;
 case 'ear-r-page':radioChoose(r.groups,r.source,Number(p));return;
 case 'ear-r-list':
   sheet('radio-list',L('本组词表','Words in this set'),'<div class="ear-menu">'+r.list.map((w,i)=>button('ear-r-item','<i>'+earNumber(i)+'</i><span lang="en">'+txt(w.en)+'</span>'+ico('Play',16),'ear-row'+(r.index===i?' active':''),i)).join('')+'</div>');return;
 case 'ear-r-item':closePanel();r.index=Number(p);r.step=0;r.complete=r.reveal=false;radioStart();return;
 case 'ear-r-rate':case 'ear-r-loops':changeListening(a);break;
 case 'ear-r-example':lab().examples=!lab().examples;r.step=0;persist();break;
 case 'ear-r-side':lab().side={front:'listen',listen:'both',both:'front'}[lab().side];r.reveal=false;persist();break;
 case 'ear-r-play':if(!was)radioStart();else render();return;
 case 'ear-r-prev':case 'ear-r-next':
    r.index=Math.max(0,Math.min(r.list.length-1,r.index+(a.endsWith('prev')?-1:1)));
    r.reveal=r.complete=false;r.step=0;break;
 }
 if(was)radioStart();else render();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)radioStop()});
window.addEventListener('pagehide',radioStop);
