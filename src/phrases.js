/* Guided transfer into a new utterance, with hidden samples and a pocket phrase book. */
let revealedPhrases=[];
function phraseKeyInfo(key){
 const [id,i]=key.split('|'),scene=lesson(id);
 return {scene,line:M.phrase(scene,PATTERNS,+i)};
}
function sentenceBookmark(key,wordsOnly=false){
 const on=state.phrases.includes(key);
 return button('save-sentence',ico(on?'BookmarkCheck':'Bookmark',18)+(wordsOnly?'':on?L('已收藏','Saved'):L('收藏句子','Saved sentences')),
  wordsOnly?'icon-btn star '+(on?'on':''):'text-btn',key,on?L('取消收藏这句','Unsave sentence'):L('收藏这句','Save sentence'),A(on));
}
function phraseSlots(s){
 const n=passage.variant,patterns=PATTERNS[s.id],sel=[Math.floor(n/3),n%3];
 return '<div class="phrase-slots">'+patterns.columns.map((col,j)=>
    '<fieldset><legend>'+esc(col.title)+'</legend><div>'+col.options.map(([ch],k)=>chip('vary-slot',j+'|'+k,esc(ch),sel[j]===k)).join('')+'</div></fieldset>'
 ).join('')+'</div>';
}
function spokenTask(s){
 const slots=Number.isInteger(passage.variant)&&passage.variant>=0,now=M.phrase(s,PATTERNS,passage.variant);
 return '<div class="speak-task"><div class="row"><h2>'+(slots?L('换条件造句','Change the details'):L('换你来说','Your turn'))+'</h2>'+
  button('custom-talk',ico(slots?'RotateCcw':'Shuffle',17)+(slots?L('回到原题','Original'):L('换个条件','Change details')),'text-btn')+'</div>'+
  (slots?phraseSlots(s):'')+
  '<p class="task-desc">'+esc(passage.model?now.tr:now.zh)+'</p>'+
  (passage.model?'<div class="model"><div class="row-start"><p lang="en">'+txt(now.en)+'</p>'+audioB(now.en,'subtle',L('播放参考表达','Play example'))+'</div><p>'+esc(now.note)+'</p>'+
    '<div class="row">'+button('model',ico('EyeOff',16)+L('再试一次','Try again'),'text-btn')+sentenceBookmark(now.key)+'</div></div>':
    button('model',ico('Eye',17)+L('看看参考表达','Show example'),'text-btn'))+
  '<div class="record-area">'+recorderUI()+'</div></div>';
}
function replacePhrase(s,action='',param=''){
 const box=$('#speak-task');if(!box)return;
 box.innerHTML=spokenTask(s);
 const next=[...box.querySelectorAll('button')].find(b=>b.dataset.a===action&&b.dataset.p===param);
 next?.focus({preventScroll:true});
 const row=box.querySelector('.model')||box.querySelector('.task-desc');
 if(row&&row.getBoundingClientRect().bottom>innerHeight-100)row.scrollIntoView({block:'center'});
}
function goPhrase(id,key=''){
 closePanel();media.release();
 if(route!=='lesson'||currentLesson!==id)showLesson(id);
 const code=key?key.split('|')[1]:'0';
 passage.variant=code==='base'?undefined:Number(code);passage.model=false;
 replacePhrase(lesson(id));$('#speak-task').scrollIntoView({block:'start'});
}
function showSavedLines(keep=false){
 if(!keep)revealedPhrases=[];
 const rows=state.phrases.map(key=>{
  const {scene,line}=phraseKeyInfo(key),show=revealedPhrases.includes(key);
  return '<article class="pocket-line"><div class="row"><div class="tag">'+scene.title+'</div>'+sentenceBookmark(key,true)+'</div>'+
   '<p>'+esc(line.tr)+'</p>'+
   (show?'<div class="row-start"><p lang="en">'+txt(line.en)+'</p>'+audioB(line.en,'subtle',L('听参考句','Play sentence'))+'</div>':'')+
   '<div class="row">'+button('show-sentence',ico(show?'EyeOff':'Eye',16)+(show?L('收起英文','Hide example'):L('对照英文','Show example')),'text-btn',key)+button('practice-line',ico('Mic',17)+L('开口练','Speak'),'text-btn',key)+'</div></article>';
 }).join('');
 sheet('sentences',L('收藏句子','Saved sentences'),rows?L('<p class="meta">先读中文，用自己的话说一遍，再对照英文。</p>','<p class="meta">Read the cue and say it in your own words before opening the example.</p>')+rows:
   empty('TextQuote',L('把想说的话留下来','Keep a useful sentence'),L('在场景的「换你来说」里，选好条件，打开参考表达后即可收藏。','Open Your turn in a scene, choose the details and reveal the example to save it.'),'go-phrase',L('试试换条件造句','Try a new sentence')),'pocket',keep);
}
function phraseAction(a,p,el){
 const sc=lesson(currentLesson);
 switch(a){
 case 'saved-lines':showSavedLines();return;
 case 'show-sentence':revealedPhrases=toggle(revealedPhrases,p);showSavedLines(true);return;
 case 'practice-line':goPhrase(p.split('|')[0],p);return;
 case 'go-phrase':goPhrase(p||activeScene().id);return;
 case 'save-sentence':{
   const exists=state.phrases.includes(p);
   state.phrases=exists?state.phrases.filter(x=>x!==p):[p,...state.phrases];persist();
   if(modal==='sentences'){
     showSavedLines(true);const n=$('[data-a="saved-lines"] b');if(n)n.textContent=String(state.phrases.length);
   }else{el.outerHTML=sentenceBookmark(p);if(!exists)toast(L('已收进「单词本 · 收藏句子」','Saved to Words · Sentences'))}
   return;
 }
 case 'model':
   if(media.recording||media.waiting)return toast(L('请先结束录音','Finish recording first'));
   media.stop();passage.model=!passage.model;replacePhrase(sc,a,p);return;
 case 'custom-talk':
 case 'vary-slot':{
   if(media.recording||media.waiting)return toast(L('请先结束录音','Finish recording first'));
   if(a==='custom-talk')passage.variant=passage.variant==null?0:undefined;
   else {
    const [j,k]=p.split('|').map(Number),prev=passage.variant,n=j===0?3*k+prev%3:Math.floor(prev/3)*3+k;
    if(n===prev)return;
    passage.variant=n;
   }
   passage.model=false;media.release();replacePhrase(sc,a,p);return;
 }
 }
}
