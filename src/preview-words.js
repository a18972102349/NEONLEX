/* Pre-reading, backed by the current page and the learner's real wordbook.
   Opening a suggestion does not change a due date or record a correct answer. */
let lp=null;
function lpBegin(id=''){
 try{
   const v=id?litGet(id):litVolume;if(!v)return;
   const active=!id&&litReady(),page=active?litAt:litPlace(v.b)?.page??0;
   const p=v.pages[page];if(!p)return;
   const list=RC.previewTokens(p,v.b.id,today(),BK,B(),RL.lookup);
   lp={id:v.b.id,pages:v.pages.length,page,active,list,lines:p.lines,filter:false,limit:6,hide:true,opened:new Set()};
   lpRender();
 }catch(e){litMsg('这一节暂时无法预习','Could not open the vocabulary for this section')}
}
function lpQuote(x){
 const excerpt=RC.extract(lp.lines[x.n],x.offset,x.t.length);
 const key=x.key;
 return {book:lp.id,page:lp.page,key,term:x.t,quote:excerpt.text,offset:excerpt.offset,pre:excerpt.pre,post:excerpt.post,
  zh:RC.shorten(x.item.zh,220),def:RC.shorten(x.item.def,320)};
}
function lpSaveButton(row){
 const saved=!!litCardFor(lpQuote(row));
 return button('lp-save',ico(saved?'BookmarkCheck':'Bookmark',16)+L(saved?'已摘录':'摘录原句',saved?'Saved':'Save line'),'lp-save',row.first,'',A(saved));
}
function lpRow(x){
 const quote=lpQuote(x),visible=!lp.hide||lp.opened.has(x.first);
 const crumb=x.due?L('待复习','Due'):x.hard?L('待巩固','Tricky'):x.star?L('词书收藏','Starred'):
  x.inBook?bkCourse(BK.books[B().active]):x.item.context?L('语境词','In context'):x.hits>1?L('本节 '+x.hits+' 次',x.hits+' times'):x.item.pos||'';
 const base=RC.norm(x.t)!==x.key?' <small>← '+esc(x.key)+'</small>':'';
 const tool=button('lp-sound',ico('Volume2',17),'lp-sound',x.first,L('听单词 ','Listen to ')+x.t);
 return '<section class="lp-item" data-lp="'+x.first+'"><div class="lp-title"><span><b lang="en">'+esc(x.t)+'</b>'+base+'</span>'+tool+
 (crumb?'<i>'+esc(crumb)+'</i>':'')+'</div>'+
 '<p class="lp-text" lang="en">'+litQuote(quote)+'</p>'+
 (visible?litMeaning(x.item):button('lp-reveal',ico('Eye',16)+L('揭晓释义','Show meaning'),'lp-reveal',x.first,L('查看释义 ','Show meaning of ')+x.t))+
 '<div class="lp-tools">'+lpSaveButton(x)+button('lp-find',L('定位原文','Find in text')+ico('ChevronRight',15),'lp-locate',x.first)+'</div></section>';
}
function lpRender(keep=false){
 const rows=lp.filter?lp.list.filter(x=>x.inBook):lp.list,active=BK.books[B().active];
 const title=active?bkCourse(active):'';
 const inCount=lp.list.filter(x=>x.inBook).length;
 sheet('lp',L('读前预习','Preview words'),'<div class="lp-sheet"><p class="lp-lead">'+L('按复习日期、当前词书和本节用法选词。读原句猜一猜，再看释义。','Selected using due dates, your wordbook and this passage. Guess a word before you check it.')+'</p>'+
 '<div class="lp-filters">'+(active?'<div>'+chip('lp-filter','0',L('推荐','All')+' '+lp.list.length,!lp.filter)+chip('lp-filter','1',esc(title)+' '+inCount,lp.filter)+'</div>':'<small>'+esc(litPageLabel(lp.page+1,litPlace(litBook(lp.id))?.count||lp.pages))+'</small>')+
 button('lp-hide',ico(lp.hide?'Eye':'EyeOff',16)+L(lp.hide?'全部显示':'遮住释义',lp.hide?'Reveal all':'Hide all'),'lp-toggle','',L('遮住释义','Hide meanings'),A(lp.hide))+'</div>'+
 '<div class="lp-list">'+(rows.length?rows.slice(0,lp.limit).map(lpRow).join(''):'<p class="lp-empty">'+
 (lp.filter?L('本节暂时没有需要预习的本册词。切回推荐看看。','No preview words from this book here. Try All.'):L('这节没有需要预习的词，可以直接读原文。','This passage has no suggested words. Go straight to the text.'))+'</p>')+'</div>'+
 (rows.length>lp.limit?button('lp-more',L('再看 '+Math.min(6,rows.length-lp.limit)+' 词','Show '+Math.min(6,rows.length-lp.limit)+' more')+ico('ChevronDown',16),'soft-btn wide'):'')+
 '<p class="lp-tail">'+L('摘录会把词和原句加入阅读摘词。词书复习日期保持不变。','Saved words and lines go to Reading notes. Your wordbook review dates stay the same.')+'</p>'+
 button('lp-done',ico('BookOpen',17)+L(lp.active?'回到原文':'开始阅读',lp.active?'Back to the text':'Start reading'),'primary wide')+'</div>','lit-dialog lp-panel',keep);
}
function lpAction(a,p,el){
 if(a==='lp-open'){lpBegin(p);return}
 if(!lp||modal!=='lp')return;
 const x=lp.list.find(x=>x.first===Number(p));
 if(a==='lp-filter'){lp.filter=p==='1';lp.limit=6;lpRender();return}
 if(a==='lp-hide'){lp.hide=!lp.hide;lp.opened.clear();lpRender(true);return}
 if(a==='lp-more'){lp.limit+=6;lpRender(true);return}
 if(a==='lp-done'||a==='lp-find'){
   const {id,page,active}=lp,mark=a==='lp-find'&&x?{line:x.n,offset:x.offset,length:x.t.length}:null;
   const same=active&&litReady()&&id===litVolume.b.id&&litAt===page;
   closePanel();
   if(!same||mark)litOpen(id,page,mark,!!(same&&cpVisit));return;
 }
 if(!x)return;
 if(a==='lp-sound'){litSpeak(x.item.sound?.endsWith('|alt')?x.item.sound:x.t,el);return}
 if(a==='lp-reveal'){
   lp.opened.add(x.first);
   const tools=el.closest('.lp-item').querySelector('.lp-save');el.outerHTML=litMeaning(x.item);
   tools?.focus({preventScroll:true});return;
 }
 if(a==='lp-save'){
   const card=lpQuote(x),list=lit().cards,old=litCardFor(card);
   if(old){litMsg('已在阅读摘词中，可在摘词页管理','Already saved. Manage it in Reading notes.');return}
   if(list.length>=RC.limits.notes){litMsg('摘词已满，请先整理','Remove an older note first');return}
   list.unshift({...card,level:0,due:today(),time:Date.now(),last:0});
   if(persist())litMsg('原句已加入阅读摘词','Line added to Reading notes');
   if(litReady())litPaintSaved();
   const host=el.parentElement;el.outerHTML=lpSaveButton(x);host.querySelector('.lp-save')?.focus({preventScroll:true});
 }
}
