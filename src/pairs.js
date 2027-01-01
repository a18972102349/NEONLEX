/* One spelling in two spoken contexts. Outcomes live outside both SRS queues. */
let paired=null;
const pairCounts=()=>({good:lab().heard.length,bad:lab().missed.length,total:BK.hearingTerms.length*2});
const pairWord=k=>BK.valid(k)&&BK.index[k].hearing?BK.index[k]:null;
function pairText(word,index){
 const row=word.hearing.examples[index],second=word.hearing.examples[index?0:1],s=row.sound,t=second.sound;
 // Emphasize the sound that changed, including the position of a moved stress mark.
 let a=0,b=0;
 while(s[a]===t[a]&&a<Math.min(s.length,t.length))a++;
 while(b<Math.min(s.length,t.length)-a&&s[s.length-1-b]===t[t.length-1-b])b++;
 if(a+b>=s.length){a=Math.max(0,a-1);b=Math.max(0,b-1)}
 return '<span lang="en-US" class="pair-ipa">/'+esc(s.slice(0,a))+'<strong>'+esc(s.slice(a,s.length-b))+'</strong>'+esc(s.slice(s.length-b))+'/</span>';
}
function pairExample(w,i,active=false){
 const x=w.hearing.examples[i];
 return '<div class="pair-line'+(active?' selected':'')+'" data-cue="'+w.key+'~'+i+'"><div>'+
   '<div class="pair-key"><b>'+esc(x.label)+'</b>'+pairText(w,i)+'</div>'+
   '<p lang="en">'+lexLine(x.en,w.key)+'</p>'+(englishMode?'':'<p class="cn">'+esc(x.zh)+'</p>')+'</div>'+
   button('pair-say',ico('Volume2',20),'icon-btn sound subtle',w.key+'~'+i,L('听例句 ','Play example ')+x.en)+'</div>';
}
function pairCompare(w,picked=-1){
 return L('<div class="pair-lines"><div class="pair-caption"><b>两种读法</b>','<div class="pair-lines"><div class="pair-caption"><b>Two pronunciations</b>')+
   button('pair-say',ico('AudioLines',17)+L('对比连听','Play both'),'text-btn',w.key+'~both',L('依次播放两句','Play both sentences in order'))+'</div>'+
   w.hearing.examples.map((_,i)=>pairExample(w,i,picked===i)).join('')+
   '<div class="ear-tip">'+ico('Lightbulb',17)+'<p>'+esc(w.hearing.note)+'</p></div></div>';
}
function pairDictionary(w,title=L('例句辨音','Test your ear')){
 if(!w.hearing)return '';
 const count=[0,1].filter(n=>lab().heard.includes(w.key+'~'+n)).length;
 const start=!['cards','run','role','recap','ear','radio','pairs','reader'].includes(route);
 return '<details class="pair-dict"><summary>'+ico('Ear',18)+'<span>'+esc(title)+L('</span><small>对比两种读法</small>','</span><small>Compare sounds</small>')+ico('ChevronDown',17)+'</summary>'+
   pairCompare(w)+(start?button('pair-open',ico('Headphones',16)+(count?L('再练一组','Another set'):L('从这个词开始听辨','Practise this word'))+ico('ChevronRight',15),'text-btn pair-jump',w.key):'')+'</details>';
}
function pairSpeak(p,el){
 const [k,which]=p.split('~'),w=pairWord(k);if(!w)return;
 const seq=which==='both'?[0,1]:[Number(which)];
 if(seq.some(x=>!w.hearing.examples[x]))return;
 const group=el.closest('.pair-lines');
 media.play(seq.map(i=>w.hearing.examples[i].en),el,lab().rate,i=>{
   for(const line of group.querySelectorAll('[data-cue]'))line.classList.toggle('saying',i>=0&&line.dataset.cue===w.key+'~'+seq[i]);
 },0,'',false,{natural:true,clipOnly:true,gap:850,onFail:()=>toast(L('示范音暂不可用，请联网后重试或先保存发音包。','Audio unavailable. Reconnect or save a voice pack first.'))});
}
function pairStart(mode='',first=''){
 const prior=route==='pairs'&&paired&&!pairNow()&&mode!=='mistakes'&&!first?new Set(paired.items.filter(q=>q.answer===-1).map(q=>q.key)):null;
 const terms=prior?BK.hearingTerms.filter(k=>!prior.has(k)):BK.hearingTerms;
 const ids=WordbayListening.hearingSet(terms,lab(),{onlyMiss:mode==='mistakes',first});
 if(!ids.length){toast(L('目前没有待重听的题目','No missed sounds to replay'));return}
 paired={mode,items:ids.map(id=>{
   const [key,val]=id.split('~');
   return {id,key,side:Number(val),heard:false,answer:null,order:Math.random()<.5?[1,0]:[0,1]};
 }),i:0};
 if(route==='pairs'){closePanel();media.stop();render(true)}else go('pairs');
 pairListen($('#pair-main'));
}
function pairNow(){return paired?.items[paired.i]}
function pairListen(el,slow=false){
 const q=pairNow();if(!q||!el)return;
 const prompt=pairWord(q.key).hearing.examples[q.side],message=$('#pair-status');
 media.play(prompt.en,el,slow?.75:lab().rate,i=>{
   if(i<0){if(message)message.textContent=q.heard?L('已听完，可以重听','Finished. Replay anytime.'):L('点播放，听完整句','Play the full sentence');return}
   if(message)message.textContent=slow?L('慢速播放中','Playing slowly'):L('正在播放例句','Playing example');
 },0,'',false,{natural:true,clipOnly:true,done(){
   if(route!=='pairs'||q!==pairNow())return;
   q.heard=true;message.textContent=L('听到的是哪一种读法？','Which sound did you hear?');
   for(const b of $$('.pair-answer'))b.disabled=false;
 },onFail(){
   if(route!=='pairs'||q!==pairNow())return;
   message.textContent=L('示范音暂不可用，请联网后重试。也可以直接看对比，不计成绩。','Audio unavailable. Reconnect and retry, or compare without scoring.');
 }});
}
function pairChoices(w,q){
 return '<div class="pair-answers">'+q.order.map((i,n)=>{
   const answer=w.hearing.examples[i];
   return button('pair-answer','<i>'+(n?'B':'A')+'</i><span>'+esc(answer.label)+'</span>'+pairText(w,i),'pair-answer',i,'',q.heard?'':'disabled');
 }).join('')+'</div>';
}
function pairResult(w,q){
 const skip=q.answer===-1,correct=q.answer===q.side;
 const top=skip?L('这次先听对比','Compare first'):correct?L('听对了','Correct'):L('再听听差别','Hear the difference');
 const sub=skip?L('本题不计成绩','Unscored'):correct?L('句中读作 /','In this sentence /')+w.hearing.examples[q.side].sound+'/':L('你选了“','You chose “')+w.hearing.examples[q.answer].label+L('”，这一句是“','”. Here it means “')+w.hearing.examples[q.side].label+'”。';
 return '<div class="pair-note'+(correct?' good':'')+'" role="status">'+ico(correct?'CircleCheck':'Ear',21)+
    '<div><b>'+esc(top)+'</b><p>'+esc(sub)+'</p></div></div>'+pairCompare(w,q.side)+
    '<div class="pair-next">'+button('pair-next',(paired.i+1===paired.items.length?L('查看本组结果','Results'):L('继续听下一句','Next'))+ico('ChevronRight',17),'primary')+'</div>';
}
function pairEnd(){
 const list=paired.items,good=list.filter(q=>q.answer===q.side).length,skip=list.filter(q=>q.answer===-1).length;
 const wrong=list.length-good-skip,{bad}=pairCounts();
 return '<div class="surface pair-end"><div class="pair-trophy">'+ico('Headphones',32)+L('</div><h2>本组听辨完成</h2>','</div><h2>Listening set complete</h2>')+
   L('<p class="meta">答对 ','<p class="meta">Correct ')+good+L(' 句 · 听错 ',' · Missed ')+wrong+L(' 句',' lines')+(skip?L(' · 只看对比 ',' · Compared ')+skip+L(' 句',' lines'):'')+'</p>'+
   '<div class="pair-review">'+list.map(q=>{
     const w=pairWord(q.key),good=q.answer===q.side,pass=q.answer===-1;
     return button('lex-word','<span lang="en">'+esc(w.en)+'</span>'+pairText(w,q.side)+
       '<b class="'+(good?'yes':'')+'">'+(pass?L('已查看','Seen'):good?L('听对了','Correct'):L('待重听','Retry'))+'</b>'+ico('ChevronRight',14),'',q.key);
   }).join('')+'</div><div class="pair-controls">'+
   (bad?button('pair-retry',ico('Repeat2',17)+L('只练错音 · ','Misses · ')+bad,'secondary'):'')+
   button('pair-open',L('下一组','Next')+ico('ChevronRight',17),'primary')+'</div></div>';
}
function pairPage(){
 const q=pairNow(),progress=pairCounts();
 const bar=studioBar(L('一词两音','Two sounds'),q?(paired.i+1)+' / '+paired.items.length:'','pair-menu',L('选词','Words'));
 if(!q)return '<div class="studio pair-quiz">'+bar+pairEnd()+'</div>';
 const w=pairWord(q.key),done=q.answer!==null;
 const title=w.key==='august'?'august':w.en;
 const play='<div class="pair-play">'+button('pair-play',ico('Play',24)+ico('Square',21),'ear-main','',L('播放或停止例句','Play or stop the example'),'id="pair-main"')+
   L('<div><b>听句子，辨读音</b><span id="pair-status" role="status">','<div><b>Listen for the sound</b><span id="pair-status" role="status">')+(q.heard?L('听到的是哪一种读法？','Which sound did you hear?'):L('点播放，听完整句','Play the full sentence'))+'</span></div>'+
   button('pair-slow',ico('Volume1',18)+L('慢听','Slow'),'text-btn','',L('以 0.75 倍速播放例句','Play the example at 0.75×'))+'</div>';
 return '<div class="studio pair-quiz">'+bar+bkTrack(paired.i+Number(done),paired.items.length)+
  '<section class="surface pair-question'+(done?' answered':'')+'">'+
  '<div class="pair-topline"><small>'+ico('Ear',16)+(paired.mode==='mistakes'?L('错音重听','Review misses'):L('语境辨音','In context'))+'</small>'+
  (done?button('lex-word',L('查词','Look up')+ico('BookA',16),'text-btn',q.key):'')+'</div>'+
  '<h2 lang="en">'+esc(title)+'</h2>'+
  (done?pairResult(w,q):play+pairChoices(w,q)+button('pair-answer',L('先看对比，不计成绩','Compare without scoring'),'text-btn pair-skip',-1))+
  '</section>'+(!done?L('<div class="pair-summary"><span>已听对 ','<div class="pair-summary"><span>Correct ')+progress.good+' / '+progress.total+L(' 句</span>',' lines</span>')+
  (progress.bad?button('pair-retry',ico('Repeat2',17)+L('只练错音 · ','Misses · ')+progress.bad,'text-btn'):L('<span>每词两句</span>','<span>Two examples</span>'))+'</div>':'')+'</div>';
}
function pairMenu(){
 const stat=pairCounts();
 const make=k=>{
   const w=pairWord(k),keys=[k+'~0',k+'~1'],wrong=keys.some(id=>lab().missed.includes(id)),done=keys.filter(id=>lab().heard.includes(id)).length;
   return button('pair-open','<b lang="en">'+esc(w.en)+'</b><small>'+(wrong?L('待重听','Retry'):done?L('听对 ','Correct ')+done+' / 2':'')+'</small>'+ico('ChevronRight',15),'pair-menu-item',k);
 };
 sheet('pair-list',L('选择起始词','Choose a starting word'),L('<div class="pair-library"><div class="pair-caption"><b>已听对 ','<div class="pair-library"><div class="pair-caption"><b>Correct ')+stat.good+' / '+stat.total+L(' 句</b>',' lines</b>')+
   (stat.bad?button('pair-retry',ico('Repeat2',16)+L('只练错音 · ','Misses · ')+stat.bad,'text-btn'):'<span>'+BK.hearingTerms.length+L(' 组</span>',' sets</span>'))+
   '</div>'+bkTrack(stat.good,stat.total)+'<label for="pair-filter" class="pair-search">'+ico('Search',19)+
   L('<input id="pair-filter" placeholder="搜索单词" aria-label="搜索辨音词" type="search" autocomplete="off" autocapitalize="off" spellcheck="false"></label>','<input id="pair-filter" placeholder="Find a word" aria-label="Search sounds" type="search" autocomplete="off" autocapitalize="off" spellcheck="false"></label>')+
   '<div id="pair-terms">'+BK.hearingTerms.map(make).join('')+L('</div><p id="pair-empty" hidden>本组没有这个词，试试 read 或 live。</p></div>','</div><p id="pair-empty" hidden>No match. Try read or live.</p></div>'));
}
document.addEventListener('input',e=>{
 if(e.target.id!=='pair-filter')return;
 const query=lexNormalize(e.target.value);let count=0;
 for(const row of $$('.pair-menu-item')){
   row.hidden=!row.dataset.p.includes(query);if(!row.hidden)count++;
 }
 $('#pair-empty').hidden=!!count;
});
function pairAction(a,p,el){
 if(a==='pair-say'){pairSpeak(p,el);return}
 if(a==='pair-open'){pairStart('',p);return}
 if(route!=='pairs'||!paired)return;
 if(a==='pair-menu'){pairMenu();return}
 if(a==='pair-retry'){pairStart('mistakes');return}
 const q=pairNow();if(!q)return;
 if(a==='pair-play'||a==='pair-slow'){pairListen(el,a==='pair-slow');return}
 if(a==='pair-answer'){
   const i=Number(p);if(q.answer!==null||![-1,0,1].includes(i)||(i!==-1&&!q.heard))return;
   media.stop();q.answer=i;
   if(i>=0){WordbayListening.heardAnswer(lab(),q.id,i===q.side);persist()}
   render(true);return;
 }
 if(a==='pair-next'&&q.answer!==null){
   media.stop();paired.i++;render(true);
   if(pairNow())pairListen($('#pair-main'));
 }
}
