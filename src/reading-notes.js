/* Tap in the text, keep this occurrence with its exact sentence, practise
   recalling it, and jump back to the same place. No book text is uploaded. */
function litQuote(c,hide=false){
 return (c.pre?'… ':'')+esc(c.quote.slice(0,c.offset))+(hide?'<span class="lit-blank">_____</span>':'<em>'+esc(c.term)+'</em>')+esc(c.quote.slice(c.offset+c.term.length))+(c.post?'…':'');
}
const litSound=(key,caption)=>button('lit-sound',ico('Volume2',18),'icon-btn sound',key,caption);
function litSavedSound(c){
 const i=lit().cards.indexOf(c);
 if(i<0||!cpLibrary.has(c.book))return litSound(c.quote,L('朗读原句','Play sentence'));
 return button('lit-saved-voice',ico('Volume2',18),'icon-btn sound',String(i),L('朗读完整原句','Play full sentence'));
}
const litCardFor=c=>lit().cards.find(x=>x.book===c.book&&x.page===c.page&&x.offset===c.offset&&x.quote===c.quote&&x.term===c.term);
function litTap(param,el){
 if(!litReady())return;
 const [i,o]=param.split('|').map(Number),s=litCurrent().lines[i],term=el.textContent;
 if(!term||!s||s.slice(o,o+term.length)!==term)return;
 if(term.length>80){litMsg('所选文字过长','Selected word is too long');return}
 try{
   const entry=RL.lookup(term,s,o,litVolume.b.id);
   const phrase=RL.phrase(s,o,term.length,litVolume.b.id);
   media.stop();litFocusToken(el);el.classList.add('live');
   litChosen={i,o,term,entry,phrase,usePhrase:false};
   litGloss();
 }catch(e){el.classList.remove('live');litMsg('本地词表读取失败，请重新打开。','Unable to open the local glossary. Please reopen the app.')}
}
function litSelection(){
 if(!litReady()||!litChosen)return null;
 const c=litChosen,e=c.usePhrase?c.phrase:c.entry;
 const term=c.usePhrase?e.term:c.term;
 const slice=RC.extract(litCurrent().lines[c.i],c.usePhrase?e.offset:c.o,term.length);
 const key=e?.key||RC.norm(term);
 return {book:litVolume.b.id,page:litAt,key:/^[A-Za-zÀ-ÖØ-öø-ÿŒœ'’ʼ -]{1,80}$/.test(key)?key:RC.norm(term),term,quote:slice.text,pre:slice.pre,post:slice.post,offset:slice.offset,
     zh:RC.shorten(e?.zh||'',220),def:RC.shorten(e?.def||'',320)};
}
function litMeaning(x){
 if(!x)return '';
 return '<div class="lit-gloss">'+(!englishMode&&x.zh?'<strong>'+esc(x.zh)+'</strong>':'')+(x.def?'<p lang="en">'+esc(x.def)+'</p>':'')+'</div>';
}
function litSample(){
 if(!litReady()||!litChosen)return null;
 const {i,o,term,entry,usePhrase,phrase}=litChosen;
 const text=litCurrent().lines[i],word=usePhrase?phrase.term:term;
 const offset=usePhrase?phrase.offset:o,group=!usePhrase&&RC.article(text,o,term);
 if(group&&entry)entry.ipa=RC.norm(term)==='a'?'ə':'ən';
 const simple=usePhrase?word:group||entry?.sound?.endsWith('|alt')&&entry.sound||word;
 const found=narrCues().find(x=>x.n===i&&x.start<=o&&o<x.end);
 if(!found)return {simple,group};
 const from=offset-found.start;
 const q={text:found.text,start:from,focus:word};
 const hit=found.take?.clip||vxHit(found.text),book=litVolume.b;
 const stream=book.spoken?WB_AUDIO_BOOK.clip(book,litVolume.pages.slice(0,litAt).reduce((n,p)=>n+p.lines.length,0)+i,found.text):null;
 const sample=hit&&EPS.range(found.text,word,from)?epGroup(q,from,hit):null;
 return {simple,group,hit,stream,sample,found};
}
function litExcerpt(part,el){
 if(!litReady()||modal!=='lit-gloss')return;
 const s=litSample();if(!s)return;
 const hit=s.stream||s.hit;
 if(!hit||part&&!s.sample)return;
 if(!part&&s.hit?.kind==='cast'&&cpReadLine(litSelection(),el,s.hit.id))return;
 const span=part?s.sample.range:null;
 media.play(s.found.text,el,lit().speed||state.prefs.rate,null,0,'',false,{
    custom:()=>hit,initial:()=>span?span[0]:0,until:span?span[1]:0,natural:true,studioOnly:true,clipOnly:true,onFail:epUnavailable
 });
}
function litGloss(){
 if(!litChosen)return;
 const {term,entry,phrase,usePhrase}=litChosen;
 const item=usePhrase?phrase:entry,c=litSelection(),prev=litCardFor(c);
 const e=prev||item;
 const base=!usePhrase&&item?.en&&RC.norm(item.en)!==RC.norm(term)?item.en:'';
 const label=usePhrase?L('短语','Phrase'):item?.pos||'';
 const source=litSample(),play=source?.simple||c.term;
 const inPlace=source?.sample&&(source.group||usePhrase||item?.pos==='name');
 const wordButton=inPlace?iconB('lit-excerpt','Volume2',L('听原文里的读音','Hear in context'),'part','sound'):litSound(play,source?.group?L('听冠词和后面的词','Hear the article in context'):L('朗读单词','Play word'));
 const sentenceButton=source?.hit||source?.stream?iconB('lit-excerpt','Volume2',L('播放原文配音','Play original audio'),'line','sound'):litSound(c.quote,L('朗读原句','Play sentence'));
 const snippet=source?.sample?button('lit-excerpt',ico('AudioLines',17)+'<span>'+L('听原声','In context')+' · <b lang="en">'+esc(source.sample.text)+'</b></span>','ep-snippet','part'):'';
 const other=phrase?(usePhrase?term:phrase.term):'';
 const related=phrase?button('lit-phrase',ico('Layers',16)+'<span>'+L(usePhrase?'查看单词':'连起来读',usePhrase?'Word':'Phrase')+' · <b>'+esc(other)+'</b>'+(!usePhrase&&!englishMode?'　'+esc(phrase.zh):'')+'</span>'+ico('ChevronRight',16),'lit-related'):'';
 const extra=!usePhrase&&item?.second&&item.second!==item.def&&typeof item.second==='string'?'<details class="lit-more"><summary>'+L('另一种用法','Another sense')+'</summary><p>'+esc(item.second)+'</p></details>':'';
 const unknown='<p class="meta">'+L('本地词库暂未收录。可以添加自己的释义。','This word is new to the local dictionary. Add a definition to save it.')+'</p>';
 const edit='<form id="lit-entry" class="lit-editor">'+(englishMode?'':'<label>中文释义<input id="lit-zh" maxlength="220" value="'+esc(e?.zh||'')+'"></label>')+
   '<label>'+L('英文释义','English definition')+'<textarea rows="2" maxlength="320" id="lit-def" lang="en">'+esc(e?.def||'')+'</textarea></label>'+
   '<button class="soft-btn wide" type="submit">'+L('保存释义和原句','Save definition and sentence')+'</button></form>';
 const canSave=e&&(e.zh||e.def);
 sheet('lit-gloss',L('阅读词典','Reading dictionary'),'<div class="lit-entry">'+
 '<div class="lit-word"><h2 lang="en">'+esc(c.term)+'</h2>' +wordButton+'</div>'+
 '<div class="lit-word-meta">'+(base?'<span>← '+esc(base)+'</span>':'')+(label?'<i>'+esc(label)+'</i>':'')+(item?.ipa?'<span>/'+esc(item.ipa)+'/</span>':'')+(item?.context?'<b>'+L('语境提示','In context')+'</b>':'')+'</div>'+
 (canSave?litMeaning(e):unknown)+extra+related+snippet+
 '<div class="lit-quote lit-origin"><div><p lang="en">'+litQuote(c)+'</p>'+button('lit-continue',ico('Headphones',15)+L('从这句接着听','Listen from here'),'lit-continue')+button('sl-book',ico('AudioLines',15)+L('精听这句','Practise line'),'lit-continue sl-open')+'</div>'+sentenceButton+'</div>'+
 (canSave?'<div class="lit-collect">'+
 button('lit-save',ico(prev?'BookmarkCheck':'Bookmark',18)+(prev?L('已收藏','Saved'):L('收藏词和原句','Save with sentence')),prev?'soft-btn':'primary','',prev?L('移除摘词','Remove from saved words'):'',A(!!prev))+
 (entry?.main&&!usePhrase?button('lex-word',L('完整词条','Full entry')+ico('ChevronRight',15),'text-btn',entry.main):'')+
 '</div><details class="lit-more"><summary>'+L('自定这句里的词义','Edit the meaning in this sentence')+'</summary>'+edit+'</details>':edit)+'</div>','lit-dialog lit-word-panel');
}
function litPaintSaved(){
 const words=new Set(lit().cards.map(c=>RC.norm(c.term)));
 for(const el of $$('.lit-token'))el.classList.toggle('starred',lit().mark&&words.has(RC.norm(el.textContent)));
}
function litKeep(custom=false){
 const sel=litSelection();if(!sel)return;
 const cards=lit().cards,old=litCardFor(sel);
 if(custom){
   sel.zh=$('#lit-zh')?.value.trim()??old?.zh??sel.zh;
   sel.def=$('#lit-def').value.trim();
   if(englishMode&&!sel.def||!sel.zh&&!sel.def){litMsg('请填写至少一条释义','Add an English definition first');return}
   if(old)Object.assign(old,sel);
 }
 if(old&&!custom)cards.splice(cards.indexOf(old),1);
 if(!old){
   if(cards.length>=RC.limits.notes){litMsg('摘词已满，请先整理','Your reading list is full');return}
   if(!sel.zh&&!sel.def)return;
   cards.unshift({...sel,level:0,due:today(),time:Date.now(),last:0});
 }
 const ok=persist();litPaintSaved();litGloss();
 if(ok)litMsg(old&&!custom?'已移除摘词':'已存入阅读摘词，可用原句复习',old&&!custom?'Removed from saved words':'Saved for sentence review');
}
let litCardQuery='',litNoteId='',litCardLimit=30,litRecallOnly=false;
function litCards(id='',keep=false){
 if(!keep){litCardQuery='';litNoteId=id;litCardLimit=30;litRecallOnly=false}
 const total=lit().cards.length,due=litDue().length;
 const bar='<div class="lit-notes-top">'+(due&&route!=='novel'?button('lit-quiz',ico('RefreshCcw',18)+L('原句复习 · '+due,'Practise in context · '+due),'primary wide'):'')+
 '<div class="search">'+ico('Search',18)+'<input id="lit-filter-words" type="search" maxlength="90" value="'+esc(litCardQuery)+'" aria-label="'+L('搜索摘词','Find saved words')+'" placeholder="'+L('查找生词、书名或原句','Find a word, book or sentence')+'"></div>'+
 '<div class="lit-pills">'+chip('lit-show-all','',L('全部','All')+' '+total,!litNoteId&&!litRecallOnly)+
 (litLast()&&litPlace(litLast())?chip('lit-show-book',litLast().id,L('本书','This book'),!!litNoteId):'')+
 chip('lit-show-due','',L('待复习','Due')+' '+due,litRecallOnly)+'</div></div>';
 sheet('lit-cards',L('阅读摘词','Saved words'),'<div class="lit-notes">'+(total?bar:'')+'<div id="lit-notes-list">'+litCardsHTML()+'</div></div>','lit-dialog',keep);
}
function litCardsHTML(){
 const term=RC.norm(litCardQuery),cards=lit().cards;
 if(!cards.length)return empty('BookMarked',L('留住第一次读到它的句子','Remember the sentence'),L('点击原文里的英文单词，再点「收藏词和原句」。之后可以在这里遮词回想，或回到当时的段落。','Tap a word in a book, then Save with sentence. Come back here to practise or return to that passage.'),route==='novel'?'close':'lit-library',L('去阅读','Read now'));
 const matches=[];
 for(const [i,c] of cards.entries()){
   if(litNoteId&&litNoteId!==c.book||litRecallOnly&&c.due>today())continue;
   const b=litBook(c.book);
   if(!term||[c.key,c.quote,!englishMode&&c.zh,c.def,b?.en,b?.zh,b?.title].some(k=>RC.norm(k).includes(term)))matches.push(i);
 }
 if(!matches.length)return '<p class="lit-instruction">'+L('没有符合条件的摘词','No matching words')+'</p>';
 return matches.slice(0,litCardLimit).map(i=>{
  const c=cards[i],b=litBook(c.book);
  return '<div class="lit-note"><div class="lit-word"><h3 lang="en">'+esc(c.term)+'</h3>'+litSound(c.term,L('朗读单词','Play word'))+'<small>'+L(c.due<=today()?'待复习':timeText(c.due)+' 复习',c.due<=today()?'Due':'Due '+timeText(c.due))+'</small></div>'+
   litMeaning(c)+'<div class="lit-quote"><p lang="en">'+litQuote(c)+'</p>'+litSavedSound(c)+'</div><div class="lit-source">'+
   (b?button('lit-return',ico('BookOpen',15)+'<span>'+esc(litName(b))+'</span>'+ico('ChevronRight',14),'text-btn',i,L('回到原文','Back to the text')):'<small>'+L('已保留原句','Saved excerpt')+'</small>')+
   iconB('lit-forget','Trash2',L('移除摘词','Remove word'),i)+'</div></div>';
 }).join('')+(matches.length>litCardLimit?button('lit-more',L('再看 30 条','More words'),'soft-btn wide'):'');
}
function litStartQuiz(){
 const queue=litDue().slice(0,10);
 if(!queue.length){litCards();return}
 litQuiz={queue,i:0,correct:0,answer:null};
 go('recollect');
}
function litDrill(){
 if(!litQuiz)return empty('Check',L('复习已完成','All done'),'','back',L('返回','Back'));
 const {queue,i,correct,answer}=litQuiz,c=queue[i],n=queue.length,remain=litDue().length;
 const top='<div class="lit-quiz-top">'+iconB('back','ChevronLeft',L('结束复习','Exit review'))+'<b>'+L('原句复习','Sentence recall')+'</b><span>'+Math.min(n,i+1)+' / '+n+'</span></div><div class="track"><i style="width:'+(i+Number(!!answer))*100/n+'%"></i></div>';
 if(!c)return '<div class="lit-review">'+top+'<div class="surface lit-summary">'+ico('BookOpenCheck',38)+
  '<h1>'+L('这一组练完了','Set complete')+'</h1><p>'+L('独立拼对 '+correct+' / '+n+' 个','Recalled '+correct+' of '+n+' without help')+'</p>'+
  (remain?button('lit-quiz',L('再练一组 · 剩 '+remain,'Keep going · '+remain+' left'),'primary wide'):'<p class="meta">'+L('今日原句复习已完成。','No more words due today.')+'</p>')+
  button('back',L('完成','Done'),'soft-btn wide')+'</div></div>';
 const source=litBook(c.book),wordHint=c.term.includes(' ')?L('短语','phrase'):L('单词','word');
 const hint=L('填入原文中的'+wordHint+'，注意词形。','Type the missing '+wordHint+' as it appeared in the text.');
 const revealed=answer!==null;
 const safeMeaning=englishMode?c.def:c.zh||c.def;
 const clue=safeMeaning&&(!englishMode||!RC.norm(safeMeaning).includes(RC.norm(c.term))&& !RC.norm(safeMeaning).includes(RC.norm(c.key)))?esc(safeMeaning):'';
 return '<div class="lit-review">'+top+'<div class="surface lit-question"><p class="meta">'+esc(source?litName(source):L('我的摘词','Saved words'))+'</p><h1>'+hint+'</h1><p class="lit-cloze" lang="en">'+litQuote(c,!revealed)+'</p>'+
 (revealed?'<div class="lit-result'+(answer.correct?' right':'')+'"><b>'+ico(answer.correct?'CircleCheck':'RotateCcw',18)+(answer.correct?L('拼对了','Correct'):L('再看一遍','Take another look'))+'</b>'+
 (answer.input&&!answer.correct?'<p>'+L('你的答案　','Your answer · ')+esc(answer.input)+'</p>':'')+
 '<div class="lit-word"><h2>'+esc(c.term)+'</h2>'+litSavedSound(c)+'</div>'+litMeaning(c)+'<p class="meta">'+L('下次复习　','Next review · ')+timeText(c.due)+'</p></div>'+
 button('lit-next-note',L(i+1===n?'查看小结':'下一题',i+1===n?'See results':'Next')+ico('ChevronRight',18),'primary wide'):
 '<form id="lit-answer-form">'+(clue?'<p class="lit-clue">'+clue+'</p>':'')+
 '<input id="lit-answer" aria-label="'+hint+'" placeholder="Your answer" type="text" maxlength="90" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="done" lang="en">'+
 '<button type="submit" class="primary wide" disabled id="lit-check">'+L('核对答案','Check')+'</button>'+button('lit-reveal',L('暂时想不起来','Show answer'),'text-btn')+'</form>')+
 '</div><p class="meta">'+L('每次最多 10 题。首次独立答对后按 1、3、7、14、30、60 天复习。答错或查看答案，明天再练。','Up to 10 at a time. Correct recalls return in 1, 3, 7, 14, 30 and 60 days. Missed or revealed answers return tomorrow.')+'</p></div>';
}
function litCheck(show){
 const q=litQuiz;
 if(!q||q.answer||!q.queue[q.i])return;
 const c=q.queue[q.i],input=$('#lit-answer')?.value.trim()||'';
 if(!show&&!input)return;
 const correct=!show&&RC.norm(RC.clean(input))===RC.norm(c.term);
 if(!RC.score(lit(),c,today(),correct))return;
 if(correct)q.correct++;
 q.answer={input,correct};
 persist();render(true);$('[data-a="lit-next-note"]')?.focus({preventScroll:true});
}
function litAction(a,p='',el){
 const [key,sub,line,offset,span]=String(p).split('|');
 switch(a){
  case 'lit-first':litOpen('aesop');break;
  case 'lit-stats':litReport();break;
  case 'lit-library':closePanel();if(route!=='reading')go('reading');else render(true);break;
  case 'lit-filter':litFilter=p;render();break;
  case 'lit-search':{
    const box=$('.lit-search-box');box.hidden=!box.hidden;
    if(!box.hidden)$('#lit-find').focus();
    else{litFind='';$('#lit-find').value='';$('#lit-grid').innerHTML=litGrid()}
    break;
  }
  case 'lit-examples':litExamples(p);break;
  case 'lit-credits':litCredits();break;
  case 'lit-detail':litPreview(p);break;
  case 'lit-import':case 'lit-clear':litImport();break;
  case 'lit-file':{
    if(litBusy)return;
    const form=$('#lit-form');
    if(window.WordbayHost?.chooseBook){
      el.disabled=true;
      window.WordbayHost.chooseBook().then(f=>{if(form.isConnected&&f)return litLoad(f)}).catch(e=>{if(form.isConnected)litBad(e)}).finally(()=>{el.disabled=false});
    }else{$('#lit-file').value='';$('#lit-file').click()}
    break;
  }
  case 'lit-rename':litImport(p);break;
  case 'lit-delete':case 'lit-remove':litRemove(p,a==='lit-remove');break;
  case 'lit-open':litOpen(key,sub===undefined?undefined:Number(sub));break;
  case 'lit-jump':litOpen(key,Number(sub),{line:Number(line),offset:Number(offset),length:Number(span)||1});break;
  case 'lit-exit':back('reading');break;
  case 'lit-index':litIndex(key,sub);break;
  case 'lit-mark':litBookmark();break;
  case 'lit-design':litDesign();break;
  case 'lit-size':litSet('size',p);break;
  case 'lit-pref':litSet(key,sub);break;
  case 'lit-next':case 'lit-prev':litAdvance(a==='lit-next'?1:-1);break;
  case 'lit-token':litTap(p,el);break;
  case 'lit-sound':litSpeak(p,el);break;
  case 'lit-saved-voice':{
    const c=lit().cards[Number(p)];if(c&&!cpReadLine(c,el))litSpeak(c.quote,el);break;
  }
  case 'lit-excerpt':litExcerpt(p==='part',el);break;
  case 'lit-listen':litListen(el);break;
  case 'lit-continue':litContinue();break;
  case 'lit-save':litKeep();break;
  case 'lit-phrase':if(litChosen?.phrase){media.stop();litChosen.usePhrase=!litChosen.usePhrase;litGloss()}break;
  case 'lit-note-list':litCards(litVolume.b.id);break;
  case 'lit-cards':litCards();break;
  case 'lit-show-book':case 'lit-show-all':case 'lit-show-due':
   litNoteId=a==='lit-show-book'?p:'';litRecallOnly=a==='lit-show-due';litCardLimit=30;litCards('',true);break;
  case 'lit-more':litCardLimit+=30;litCards('',true);break;
  case 'lit-forget':{
    const c=lit().cards[Number(p)];if(!c)return;
    sheet('lit-forget',L('移除摘词？','Remove this word?'),'<div class="lit-quote"><p>'+litQuote(c)+'</p></div><div class="lit-row">'+button('lit-cancel',L('取消','Cancel'),'soft-btn')+button('lit-confirm',L('移除摘词和复习记录','Remove word and reviews'),'secondary danger',p)+'</div>');break;
  }
  case 'lit-cancel':litCards('',true);break;
  case 'lit-confirm':lit().cards.splice(Number(p),1);persist();if(litReady())litPaintSaved();else render();litCards('',true);break;
  case 'lit-return':{
    const c=lit().cards[Number(p)];if(c?.book)litOpen(c.book,c.page,c);break;
  }
  case 'lit-quiz':litStartQuiz();break;
  case 'lit-reveal':litCheck(true);break;
  case 'lit-next-note':if(litQuiz?.answer){litQuiz.i++;litQuiz.answer=null;render(true)}break;
 }
}
function litFocusToken(el){
 const old=$('.lit-token[tabindex="0"]');
 if(old&&old!==el)old.tabIndex=-1;
 el.tabIndex=0;el.focus({preventScroll:true});
}
function litHotkey(e){
 if(route==='novel'&&e.target.matches('.lit-token')){
   if(e.key===' '||e.key==='Enter'){e.preventDefault();e.target.click();return}
   if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)&&!e.shiftKey){
     e.preventDefault();
     const list=Array.from(document.querySelectorAll('.lit-token')),from=list.indexOf(e.target);
     const i=e.key==='Home'?0:e.key==='End'?list.length-1:from+(e.key==='ArrowLeft'?-1:1);
     if(list[i]){litFocusToken(list[i]);list[i].scrollIntoView({block:'nearest',inline:'nearest'})}
     return;
   }
 }
 if(e.key==='Escape'){e.preventDefault();back('reading');return}
 if(route==='novel'&&['ArrowLeft','ArrowRight'].includes(e.key)){
   if(e.shiftKey||window.getSelection()?.toString())return;
   e.preventDefault();litAdvance(e.key==='ArrowLeft'?-1:1);
 }
}
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='lit-find'){litFind=t.value;$('#lit-grid').innerHTML=litGrid()}
 if(t.id==='lit-search-text')$('#lit-toc-list').innerHTML=litContentsList(t.value);
 if(t.id==='lit-filter-words'){litCardQuery=t.value;litCardLimit=30;$('#lit-notes-list').innerHTML=litCardsHTML()}
 if(t.id==='lit-answer')$('#lit-check').disabled=!t.value.trim();
});
document.addEventListener('change',e=>{
 if(e.target.id==='lit-file')litLoad(e.target.files[0]);
 if(e.target.id==='lit-marked')litSet('mark',e.target.checked);
});
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!['lit-form','lit-entry','lit-jump','lit-answer-form'].includes(form.id))return;
 e.preventDefault();
 if(form.id==='lit-form')litStore(form);
 if(form.id==='lit-entry')litKeep(true);
 if(form.id==='lit-jump')litOpen(form.dataset.book,Number($('#lit-page').value)-1);
 if(form.id==='lit-answer-form')litCheck(false);
});
