/* Reader viewport. It scrolls independently of the sheet and shell. */
function litGet(id){
 if(litVolume?.b.id===id)return litVolume;
 const b=litBook(id);if(!b)return null;
 const data=b.title?RF.decode(b.data):JSON.parse(RF.unpack(PRESS.books[id]));
 return {b,...RC.paginate(data)};
}
const litTitle=(v,n)=>v.toc[n].title||v.b.title||L('第 '+(n+1)+' 章','Chapter '+(n+1));
const litCurrent=()=>litVolume?.pages[litAt];
const litReady=()=>route==='novel'&&litVolume&&litCurrent();
const litMark=()=>lit().marks.find(x=>x.id===litVolume.b.id&&x.page===litAt);
function litLeave(){
 clearTimeout(litSaveTimer);
 const el=$('#lit-viewport');
 if(!litReady()||!el)return;
 if(litTrack(el))persist();
}
function litTrack(view){
 const position=litPlace(litVolume.b);
 if(!position||position.page!==litAt||view.scrollHeight===view.clientHeight)return false;
 const value=RC.clamp(Math.round(view.scrollTop/Math.max(1,view.scrollHeight-view.clientHeight)*1000),0,1000);
 if(value===position.scroll)return false;
 position.scroll=value;position.time=Date.now();return true;
}
function litOpen(id,page,mark=null,performance=false){
 try{
   const v=litGet(id);if(!v)return;
   const old=litPlace(v.b);
   if(litReady()){litLeave();closePanel();media.release()}
   const prepared=cpSelect(id);
   cpVisit=!!performance&&prepared;
   litVolume=v;
   litAt=RC.clamp(Number.isInteger(page)?page:old?.page||0,0,v.pages.length-1);
   litMarker=mark;
   RC.updatePosition(lit(),id,v,litAt,page===undefined&&old?old.scroll/1000:0);
   persist();
   if(route==='novel')render(true);else go('novel');
 }catch(e){litBad(e)}
}
function litAdvance(step){
 if(!litReady()||step===-1&&!litAt)return;
 const id=litVolume.b.id;
 if(step===1){
  RC.complete(lit(),id,litVolume,litAt,today());
  if(litAt+1>=litVolume.pages.length){
   persist();
   const p=litPlace(litVolume.b),left=p.count-p.read.length;
   sheet('lit-end',L(left?'已读到末尾':'读完了！',left?'End of the text':'Book finished'),
    '<div class="lit-finish">'+litCover(litVolume.b)+'<h2>'+esc(litName(litVolume.b))+'</h2><p>'+
    (left?L('还有 '+left+' 节未读，从第一处继续吧。',left+' sections left. Pick up at the first gap.'):litWords(litVolume.words)+' · '+litChapters(litVolume.b))+
    '</p>'+(left?button('lit-open',L('补读跳过的小节','Read missing sections'),'primary wide',id+'|'+litVolume.pages.findIndex((_,i)=>!p.read.includes(i))):'')+
    button('lit-exit',L('返回书架','Back to library'),left?'soft-btn wide':'primary wide')+'</div>');
   return;
  }
 }
 litOpen(id,litAt+step);
}
function litLine(s,i,saved){
 const parts=RC.cues(s,litScript(s));
 return '<p data-lit-line="'+i+'">'+parts.map(({start,end})=>{
   let at=start;
   const passage=RC.split(s.slice(start,end)).map((w,j)=>{
     const off=at;at+=w.length;
     if(!(j%2))return esc(w);
     const marked=lit().mark&&saved.has(RC.norm(w));
     const selected=litMarker&&litMarker.line===i&&litMarker.offset<off+w.length&&off<litMarker.offset+(litMarker.length||1);
     return '<span role="button" tabindex="-1" class="lit-token'+(marked?' starred':'')+(selected?' returning':'')+'" data-a="lit-token" data-p="'+i+'|'+off+'">'+esc(w)+'</span>';
   }).join('');
   return '<span data-lit-cue="'+i+'|'+start+'">'+passage+'</span>';
 }).join('')+'</p>';
}
function litFlag(){
 const on=!!litMark();
 return button('lit-mark',ico(on?'BookmarkCheck':'Bookmark',21),'icon-btn lit-flag'+(on?' marked':''),'',L(on?'移除书签':'添加书签',on?'Remove bookmark':'Add bookmark'),A(on));
}
function litNovel(){
 if(!litVolume)return empty('Book',L('请先选择读物','Choose a book'),'', 'lit-exit',L('返回书架','Library'));
 const v=litVolume,b=v.b,p=litCurrent(),h=litTitle(v,p.chapter),start=v.toc[p.chapter].start===litAt;
 const saved=new Set(lit().cards.map(c=>RC.norm(c.term)));
 if(litMarker?.quote){
   const idx=p.lines.findIndex(s=>s.includes(litMarker.quote));
   if(idx>=0)litMarker={line:idx,offset:p.lines[idx].indexOf(litMarker.quote)+litMarker.offset,length:litMarker.term.length};
 }
 const progress=100*(litAt+1)/v.pages.length;
 const end=litAt===v.pages.length-1;
 return '<div class="lit-reader" data-paper="'+lit().theme+'"><div class="lit-top"><div>'+
  iconB('lit-exit','ChevronLeft',L('返回','Back'))+
  button('lit-index','<b>'+esc(b.title||b.en)+'</b><small>'+esc(h)+ico('ChevronDown',12)+'</small>','lit-top-title',b.id,L('查看目录','Table of contents'))+
  button('lit-design','Aa','icon-btn lit-aa','',L('阅读设置','Reading settings'))+litFlag()+'</div></div>'+
  '<div id="lit-viewport" tabindex="0" aria-label="'+L('英文正文','Book text')+'"><article id="lit-prose" lang="en" data-font="'+lit().face+'" style="--lit-font:'+lit().size+'px;--lit-space:'+lit().leading+'">'+
  (start?'<header><small>'+(b.collection?L('故事','STORY'):L('章节','CHAPTER'))+' '+String(p.chapter+1).padStart(2,'0')+'</small><h1>'+esc(h)+'</h1></header>':'')+
  cpReaderTag()+'<div class="lit-audio">'+button('lit-listen',ico('Headphones',16)+'<span>'+L('朗读本节','Listen')+'</span>','lit-play')+
  '<span id="lit-audio-text" role="status">'+litWords(p.n)+'</span>'+button('lp-open',ico('BookOpen',16)+L('预习','Preview'),'lit-play lp-button','',L('预习这节的词','Preview words'))+button('lit-note-list',ico('BookMarked',16)+L('摘词','Words'),'lit-play')+'</div>'+
  p.lines.map((s,i)=>litLine(s,i,saved)).join('')+
  (cpHere()&&v.pages[litAt+1]?.chapter!==cp.index?cpLaunchers():'')+
  '<div class="lit-end-rule" aria-hidden="true">◆</div></article></div>'+
  '<div class="lit-dock"><div class="lit-progress"><i style="width:'+progress+'%"></i></div><div class="lit-toolbar">'+
  button('lit-index',ico('List',19)+L('目录','Contents'),'lit-index-btn',b.id)+
  button('lit-prev',ico('ChevronLeft',20),'icon-btn','',L('上一节','Previous section'),litAt===0?'disabled':'')+
  button('lit-index',litPageLabel(litAt+1,v.pages.length),'lit-num',b.id,L('跳到指定小节','Jump to a section'))+
  button('lit-next',L(end?'读完本节':'下一节',end?'Finish':'Next')+ico(end?'Check':'ChevronRight',17),'lit-next')+'</div></div></div>';
}
function litMount(){
 const view=$('#lit-viewport');if(!view)return;
 const first=$('.lit-token.returning')||$('.lit-token');if(first)first.tabIndex=0;
 const restore=litPlace(litVolume.b).scroll;
 view.scrollTop=(view.scrollHeight-view.clientHeight)*restore/1000;
 if(litMarker){
   const mark=$('.lit-token.returning')||$('p[data-lit-line="'+litMarker.line+'"]');
   if(mark)view.scrollTop+=mark.getBoundingClientRect().top-view.getBoundingClientRect().top-view.clientHeight*.36;
   litMarker=null;
 }
 view.addEventListener('scroll',()=>{
   if(!view.isConnected||!litReady())return;
   clearTimeout(litSaveTimer);
   litSaveTimer=setTimeout(()=>{if(view.isConnected&&litReady()&&litTrack(view))persist()},380);
 },{passive:true});
}
function litBookmark(){
 const old=litMark(),marks=lit().marks;
 if(old)marks.splice(marks.indexOf(old),1);
 else{
   if(marks.length>=RC.limits.marks){litMsg('书签已满，请先整理书签','Remove an older bookmark first');return}
   const box=$('#lit-viewport').getBoundingClientRect();
   const visible=$$('#lit-prose p').find(el=>el.getBoundingClientRect().bottom>box.top+26);
   const i=Number(visible?.dataset.litLine)||0;
   marks.unshift({id:litVolume.b.id,page:litAt,time:Date.now(),quote:RC.shorten(litCurrent().lines[i],135)});
 }
 persist();$('.lit-flag').outerHTML=litFlag();
 litMsg(old?'已移除书签':'已添加书签，可在目录里查看',old?'Bookmark removed':'Saved in Contents → Bookmarks');
}
let litContents=null;
function litIndex(id,tab='toc'){
 const v=litGet(id);if(!v)return;
 litContents={v,tab};
 const marks=lit().marks.filter(m=>m.id===id);
 const page=litPlace(v.b)?.page||0;
 sheet('lit-index',esc(litName(v.b)),'<div class="lit-toc"><div class="lit-toc-top"><div class="lit-pills">'+chip('lit-index',id,L('目录','Contents'),tab==='toc')+chip('lit-index',id+'|marks',L('书签','Bookmarks')+' '+marks.length,tab==='marks')+chip('lit-index',id+'|find',L('搜全文','Find'),tab==='find')+'</div>'+
 (tab==='find'?'<div class="search">'+ico('Search',16)+'<input id="lit-search-text" type="search" maxlength="100" placeholder="'+L('输入原文里的词或短语','Find a word or phrase')+'" aria-label="'+L('查找书内文字','Find text')+'"></div>':
 '<form id="lit-jump" data-book="'+id+'"><label>'+L('跳至小节','Section')+' <input id="lit-page" type="number" inputmode="numeric" min="1" max="'+v.pages.length+'" value="'+(page+1)+'" required> / '+v.pages.length+'</label><button type="submit" class="text-btn">'+L('前往','Go')+ico('ChevronRight',15)+'</button></form>')+'</div><div id="lit-toc-list">'+litContentsList()+'</div></div>','lit-dialog');
 if(tab==='find')$('#lit-search-text')?.focus();
 else if(tab==='toc'){
   const active=$('.lit-chapter.current'),box=panel.querySelector('.sheet-scroll');
   if(active&&box&&active.offsetTop>box.clientHeight*.65)box.scrollTop=active.offsetTop-box.clientHeight*.45;
 }
}
function litContentsList(q=''){
 if(!litContents)return '';
 const {v,tab}=litContents,{b}=v,id=b.id,pos=litPlace(b),page=pos?.page||0;
 const hint=s=>'<p class="lit-instruction">'+s+'</p>';
 const row=(html,i,idx='',l=0,length=1)=>button('lit-jump',html+ico('ChevronRight',16),'lit-bookmark',id+'|'+i+'|'+idx+'|'+l+'|'+length);
 if(tab==='marks'){
   return lit().marks.filter(m=>m.id===id).map(m=>{
     const part=m.quote.replace(/…$/,''),line=v.pages[m.page]?.lines.findIndex(s=>s.startsWith(part));
     return row('<span><small>'+litPageLabel(m.page+1,v.pages.length)+'</small>'+esc(m.quote)+'</span>',m.page,Math.max(0,line||0));
   }).join('')||hint(L('阅读时点右上角的书签，就能从这里回去。','Tap the bookmark at the top of the reader to return here later.'));
 }
 if(tab==='find'){
   const key=RC.norm(q);if(!key)return hint(L('在整本书中查找，结果按原文顺序排列。','Search the entire book. Results appear in reading order.'));
   const list=[];let total=0;
   for(const [i,p] of v.pages.entries())for(const [j,s] of p.lines.entries()){
     const k=RC.norm(s).indexOf(key);if(k<0)continue;
     total++;if(list.length>=50)continue;
     list.push(row('<span><small>'+litPageLabel(i+1,v.pages.length)+'</small>'+litSnippet(s,k,k+key.length)+'</span>',i,j,k,key.length));
   }
   return hint(L(total?'找到 '+total+' 个段落'+(total>50?'，显示前 50 个':''):'未找到匹配文字',total?total+' matching paragraphs'+(total>50?' · First 50 shown':''):'No matches'))+list.join('');
 }
 const seen=new Set(pos?.read||[]);
 return v.toc.map((x,i)=>{
   const on=page>=x.start&&page<x.end;
   let read=0;for(let j=x.start;j<x.end;j++)if(seen.has(j))read++;
   return button('lit-open','<i>'+(read===x.end-x.start?ico('Check',17):i+1)+'</i><span lang="en">'+esc(litTitle(v,i))+'</span><small>'+litCount(x.words)+'</small>','lit-chapter'+(on?' current':''),id+'|'+x.start);
 }).join('');
}
function litDesign(){
 const r=lit();
 const choice=(k,arr)=>'<div class="lit-settings-row">'+arr.map(([id,s])=>chip('lit-pref',k+'|'+id,s,r[k]===id)).join('')+'</div>';
 sheet('lit-design',L('阅读设置','Reading settings'),'<div class="lit-design"><div class="lit-fontline">'+button('lit-size','A−','soft-btn tiny','-1',L('缩小字号','Smaller text'),r.size===17?'disabled':'')+'<span>'+L('字号','Text size')+' · '+r.size+'</span>'+button('lit-size','A+','soft-btn tiny','1',L('增大字号','Larger text'),r.size===30?'disabled':'')+'</div>'+
 choice('face',[['serif',L('衬线','Serif')],['sans',L('无衬线','Sans')]])+
 choice('leading',[[1.55,L('紧凑','Tight')],[1.78,L('适中','Regular')],[2,L('宽松','Loose')]])+
 choice('theme',[['auto',L('跟随','Auto')],['white',L('纯白','White')],['paper',L('暖纸','Sepia')],['night',L('夜读','Dark')]])+
 '<label class="pref-row">'+L('标出已收藏的单词','Highlight saved words')+'<input id="lit-marked" type="checkbox" role="switch" '+(r.mark?'checked':'')+'></label>'+
  '<div class="lit-voice-prefs"><b>'+L('朗读语速','Reading speed')+'</b>'+choice('speed',[[0,L('跟随','Auto')],[.75,'0.75×'],[.9,'0.9×'],[1,'1×'],[1.2,'1.2×']])+
  (LOCAL_READER.supported()?choice('voice',[['auto',L('优先本机合成','On-device')],['device',L('设备语音','System voice')]]):'')+
  '<small>'+((r.voice==='device'||!LOCAL_READER.supported())?L('朗读时将使用系统的英语语音。部分语音需要联网，文字可能交给语音提供商处理。','Reading uses your system voice. Some voices send text to their provider over the internet.'):L('本机合成只在这台设备上处理英文。','On-device speech keeps your text on this device.'))+'</small></div>'+
 narrExtra()+'<p class="meta">'+L('点词查义，或用方向键选词、回车查义。想只看英文，可在首页设置中开启「英英模式」。','Tap a word for its definition. On a keyboard, select with the arrow keys and press Enter.')+'</p></div>','lit-dialog',true);
}
function litSet(k,v){
 const r=lit();litLeave();
 if(k==='size')r.size=RC.clamp(r.size+Number(v),17,30);
 if(k==='leading'||k==='speed')r[k]=Number(v);
 if(k==='face'||k==='theme'||k==='mark'||k==='voice')r[k]=v;
 if(k==='voice'&&v==='device')cpVisit=false;
 persist();render();litDesign();
}
function litPlay(el,rows,onLine,control={}){
 const lines=rows.filter(x=>/[a-z0-9]/i.test(x.text));
 if(!lines.length){litMsg('没有可朗读的英文','No English text to read');return}
 const cast=lines.every(x=>x.take),device=!cast&&lit().voice==='device';
 const local=!cast&&!device&&LOCAL_READER.supported();
 const tip=$('#lit-audio-text');
 const mark=(i,mode)=>{if(onLine)onLine(lines[i],i,mode)};
 const speed=lit().speed||state.prefs.rate;
 media.play(lines.map(x=>x.text),el,speed,mark,0,device?state.prefs.voice:'',false,{
   local,clipOnly:local||cast,studioOnly:cast,natural:!device,deviceOnly:device,fixedVoice:true,
   pauseAfter(i){return lines[i+1]?.n===lines[i].n?300:480},
   prepare(i,stage){if(onLine&&tip&&tip.isConnected)tip.textContent=stage},
   onFail(e){if(cast){epUnavailable(e);return}const msg=local?LOCAL_READER.errorText(e):L('检查设备的英语语音设置后重试。','Check the English voice settings on your device.');toast(msg)},
   ...control,
   custom:i=>lines[i]?.take?.clip||control.custom?.(i)
 });
}
function litListen(el,begin){
 if(!el||!litReady())return;
 if(narr&&!begin){narr.stop();return}
 const all=narrCues();
 if(!all.length){litMsg('没有可朗读的英文','No English text to read');return}
 const start=begin?Math.max(0,all.findIndex(x=>x.n===begin.i&&x.start<=begin.o&&begin.o<x.end)):EPS.position(state.stories,litVolume.b.id,litAt,all);
 narrStart(el,all,start);
}
function litContinue(){
 const begin=litChosen;
 if(!begin||!litReady())return;
 closePanel();litListen($('[data-a="lit-listen"]'),begin);
}
function litSpeak(text,el){
 if(!text)return;
 litPlay(el,text.endsWith('|alt')?[{text}]:VOICE.script(text),null,text.endsWith('|alt')?{natural:true,deviceOnly:false,local:false,clipOnly:true}:{});
}
