/* A chapter owns its takes, scene positions and learning record. The active
   edition is selected by its book ID, independently of a notebook recording. */
function buildEdition(data,slot){
 const perf=WordbayChapter.create(data,vxById,WordbayVoice.printable);
 const rows=[...perf.byTrack.values()];
 const lessons=new Map((data.lessons||[]).map(q=>[q.at,q]));
 return {data,slot,perf,rows,lessons,key:data.book+'-chapter-'+(data.index+1)};
}
const cpLibrary=new Map([
 ['pride',buildEdition(CAST_DATA,'chapter')],
 ['oz',buildEdition(CYCLONE,'cyclone')]
]);
let cp,cpKey,cpVisit=false,cpEdition,cpRows,cpScenes,cpQuestions;
function cpSelect(id){
 const edition=cpLibrary.get(id);if(!edition)return false;
 cpEdition=edition;cp=edition.perf;cpRows=edition.rows;cpKey=edition.key;
 cpScenes=edition.data.scenes;cpQuestions=edition.data.questions;
 return true
}
cpSelect('pride');
const cpHere=()=>litVolume?.b?.id===cp.book&&litCurrent()?.chapter===cp.index;
const cpAvailable=()=>cpHere()&&(cpVisit||vxPrefs.studio&&lit().voice!=='device');
const cpRoles=()=>({N:L('旁白','Narrator'),D:L('班纳特太太','Mrs Bennet'),M:L('班纳特先生','Mr Bennet')});
const cpName=c=>c?cpRoles()[c.role]:'';
const cpTime=(p=cp)=>Math.floor(Math.round(p.seconds)/60)+':'+String(Math.round(p.seconds)%60).padStart(2,'0');
const cpMark=()=>epState().places.find(x=>x.bid===cpKey);
const cpScript=t=>cpAvailable()?cp.get(t):null;
function cpResolve(q){
 const book=cpLibrary.get(q?.bid);
 if(!book)return null;
 const perf=book.perf,found=perf.table[q.index]?.find(x=>x.text===q.text)||perf.match(q.text);
 if(!found)return null;
 return {take:found,lesson:book.lessons.get(found.at),cn:book.data.cn?.[found.at]||''}
}
function cpReadLine(c,el,anchor=''){
 const edition=cpLibrary.get(c?.book);
 if(!edition||!anchor&&(!vxPrefs.studio||lit().voice==='device'))return false;
 const takes=WordbayChapter.passage(edition.perf,RC,c,anchor);
 if(!takes)return false;
 litPlay(el,takes.map(take=>({take,text:take.text})),null,{pauseAfter:i=>takes[i].pause});
 return true;
}
function cpSavedTrack(q){
 if(!(cpVisit&&route==='novel'&&litVolume?.b?.id===q?.bid)&&(!vxPrefs.studio||lit().voice==='device'))return null;
 const row=cpResolve(q);return row&&litBook(q.bid)?row.take.clip:null
}
function cpLink(small=false,id='pride'){
 const edition=cpLibrary.get(id);if(!edition)return '';
 const b=litBook(id);if(!b)return '';
 const isOz=id==='oz',time=cpTime(edition.perf);
 const tag=isOz?L('第一章 · 旋风','Chapter 1 · The Cyclone'):L('第一章 · 分角色朗读','Chapter 1 · Full cast');
 if(small)return button('cp-about',ico('AudioLines',19)+tag+'　'+time+ico('ChevronRight',16),'cp-more',id);
 const state=epState(),resume=state.places.some(x=>x.bid===edition.key),quiz=state[edition.slot];
 const flags=[];
 if(resume)flags.push(L('可续听','Resume'));
 if(quiz?.first!=null)flags.push(L('首轮 ','First ')+quiz.first+'/6');
 else if(quiz?.answers.length)flags.push(L('已答 ','Quiz ')+quiz.answers.length+'/6');
 const status=flags.length?'<span class="cp-status">'+flags.join(' · ')+'</span>':'';
 return button('cp-about','<span class="cp-jacket">'+litCover(b)+'</span><span><small>'+L('有声原著',isOz?'Narrated classic':'Full cast')+' · '+time+'</small><b lang="en">'+esc(b.en)+'</b><span>'+(isOz?L('绿野仙踪 · 第一章','Chapter 1 · The Cyclone'):L('傲慢与偏见 · 第一章','Chapter 1'))+'</span>'+status+'</span>'+ico('Headphones',21),'ep-item cp-feature',id);
}
function cpAbout(){
 media.stop();
 if(cp.book==='oz'){ozAbout();return}
 const b=litBook(cp.book),m=cpMark(),names=cpRoles();
 sheet('cp-about',L('有声原著','Full-cast reading'),'<div class="cp-panel"><div class="cp-title">'+litCover(b)+'<div><small>JANE AUSTEN · 1813</small><h2 lang="en">'+esc(b.en)+'</h2><p>'+L('《傲慢与偏见》第一章','Chapter 1')+' · '+cpTime()+'</p></div></div>'+
 '<p class="cp-lead">'+L('一位富有的单身男子租下了邻近的庄园。班纳特太太为什么非得让丈夫先去拜访他？','A wealthy bachelor has rented a nearby estate. Why is Mrs Bennet so eager for her husband to visit him?')+'</p>'+
 '<div class="cp-cast">'+['N','D','M'].map(k=>'<div><i>'+ico(k==='N'?'BookOpen':'MessageCircle',20)+'</i><b>'+names[k]+'</b><span>'+esc(cp.actors[k])+'</span></div>').join('')+'</div>'+
 '<p class="meta">'+L('三种 AI 声音读完第一章。点词可查释义、练习跟读。支持随时暂停和续听。','Three AI voices read the whole chapter. Tap a word for a definition or to practise a line. Pause and resume at any time.')+'</p>'+
 (m?button('cp-start',ico('Headphones',18)+L('从上次的位置续听','Resume chapter'),'primary wide','resume'):'')+
 button('cp-start',ico('Play',18)+L('从头连听第一章','Play from the beginning'),m?'text-btn wide':'primary wide','first')+
 cpLaunchers()+'<small>Qwen3-TTS · '+cp.byTrack.size+L(' 段原文配音',' recorded passages')+'</small></div>','lit-dialog cp-sheet');
}
function cpReaderTag(){
 if(!cpHere())return '';
 return '<div class="cp-reader">'+ico('AudioLines',17)+'<b>'+(cp.book==='oz'?L('第一章 · 旋风','Ch. 1 · The Cyclone'):L('第一章 · 角色朗读','Chapter 1 · Full cast'))+'</b>'+
 button('cp-about',L('连听','Play all')+' '+cpTime()+ico('ChevronRight',15),'text-btn')+'</div>';
}
function cpStart(resume,ordinal=null){
 const v=litGet(cp.book);if(!v)return;
 const m=resume?cpMark():null;
 const chosen=ordinal==null?null:cpAt(v,ordinal);
 if(ordinal!=null&&!chosen)return;
 let page=chosen?.page??m?.page??0;if(v.pages[page]?.chapter!==cp.index)page=0;
 closePanel();media.release();
 litOpen(cp.book,page,null,true);
 if(!litReady()||!cpHere())return;
 const rows=narrCues(),at=chosen?chosen.i:m&&m.page===page&&rows[m.i-1]?.start===m.start?m.i-1:0;
 narrStart($('[data-a="lit-listen"]'),rows,at);
}
function cpAction(a,p,el){
 cpStudyAction(a,p,el);
 if(a==='cp-about'){if(p&&cpLibrary.has(p))cpSelect(p);cpAbout()}
 if(a.startsWith('cp-oz-'))ozAction(a,p,el);
 if(a==='cp-start')cpStart(p==='resume');
}

// Chapters use a stable global clip number. The current page may be a short
// paragraph on one edition and a whole conversation on the next.
const cpProgress=()=>epState()[cpEdition.slot];
function cpAt(v,ordinal){
 const cue=cpRows[ordinal];
 if(!cue)return null;
 let page=0;
 for(const p of v.pages){
   if(p.chapter!==cp.index)break;
   let i=0;
   for(const [n,line]of p.lines.entries()){
     const group=cp.get(line)||[];
     const j=group.findIndex(x=>x.id===cue.id);
     if(j>=0)return {page,i:i+j,n};
     i+=group.length;
   }
   page++;
 }
 return null;
}
function cpTimeAt(ordinal){
 let t=0;
 for(let i=0;i<ordinal;i++)t+=cpRows[i].clip.duration+cpRows[i].pause/1000;
 t=Math.round(t);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
}
const cpListening=()=>cpProgress()&&cpProgress().at<cpQuestions.length;
function cpNote(question){
 const row=cpRows[question.at],v=litGet(cp.book);
 if(!row||!v)return null;
 const part=cpAt(v,question.at);if(!part)return null;
 const [focus,zh,def]=question.target,text=row.text,start=text.indexOf(focus);
 if(!EPS.range(text,focus,start))return null;
 return {bid:cp.book,page:part.page,n:part.n,index:row.p,title:v.b.en,text,focus,start,zh,def};
}
function cpAdd(note,miss){
 if(!note)return false;
 const saved=EPS.put(epState(),note,today(),miss);
 if(!saved){toast(L('复听本已满，请先移除不再需要的句子','Make room in your listening notebook first'));return false}
 return true;
}
function cpStoreButton(q){
 const note=cpNote(q);if(!note)return '';
 const saved=!!EPS.saved(epState(),note);
 return button('cp-store',ico(saved?'BookmarkCheck':'Bookmark',16)+L(saved?'已存入复听本':'存入复听本',saved?'Saved for review':'Save for review'),'cp-store text-btn',String(cpQuestions.indexOf(q)));
}

const cpLaunchers=()=>'<div class="cp-shortcuts">'+button('cp-menu',ico('ListMusic',17)+L('选段听读','Scenes'),'soft-btn')+
 button('cp-quiz',ico('BookOpen',17)+(cpListening()?L('继续答题','Resume quiz'):cpProgress()?L('回看小结','See recap'):L('读后六问','Take quiz')),'soft-btn')+'</div>';
function cpMenu(){
 if(cp.book==='oz'){ozMenu();return}
 const mark=cpMark();
 sheet('cp-menu',L('选段听读','Choose a scene'),'<div class="cp-panel"><p class="meta">'+
 L('从所选片段连听到第一章末尾。时间按原速标注。','Listen from any scene to the end of chapter 1. Times refer to normal speed.')+
 '</p><div class="cp-choices">'+cpScenes.map(([at,zh,en],i)=>{
    const v=cpRows[at];
    return button('cp-pick','<span class="cp-num">'+epNumber(i)+'</span><span><b>'+esc(L(zh,en))+'</b><span lang="en">'+esc(v.text.slice(0,48)+(v.text.length>48?'…':''))+'</span></span><time>'+cpTimeAt(at)+'</time>','cp-choice',String(at));
 }).join('')+'</div>'+(mark?button('cp-start',ico('Headphones',16)+L('从上次的位置续听','Resume chapter'),'soft-btn wide','resume'):'')+
 button('cp-about',L('返回章节介绍','About this chapter'),'text-btn wide')+'</div>','lit-dialog cp-sheet');
}
const cpBilingual=([en,zh])=>'<span lang="en">'+esc(en)+'</span>'+L('<small>'+esc(zh)+'</small>','');
function cpQuiz(first=false){
 const prior=cpProgress();
 if(!prior||first){
    epState()[cpEdition.slot]={at:0,answers:[],round:prior?.first!=null?Math.min(999999,prior.round+1):0,first:prior?.first??null};persist();
 }
 const cpRound=cpProgress();
 const {at,answers}=cpRound,q=cpQuestions[at],index=answers[at],answered=index!=null,ok=answered&&index===q?.key;
 let body='';
 if(!q){
   const weak=cpQuestions.filter((item,i)=>answers[i]!==item.key);
   body='<div class="cp-wrapup"><span>'+(cp.book==='oz'?'THE CYCLONE':'PRIDE AND PREJUDICE')+' · 01</span><h2>'+L('读后回顾','Chapter recap')+'　'+(cpQuestions.length-weak.length)+' / '+cpQuestions.length+'</h2><p class="cp-first">'+L('首轮 ','First try ')+cpRound.first+' / '+cpQuestions.length+'</p><p>'+
     (weak.length?L('从这些线索再听一遍。','Listen again for these details.'):cp.book==='oz'?L('六题全部答对。再听一遍，留意风声和多萝西的心情怎样变化。','All six correct. Listen for how the wind and Dorothy’s mood change.'):L('你抓住了关键情节。再听一次，留意班纳特先生的语气。','You caught the main details. Listen again for Mr Bennet’s tone.'))+'</p></div>'+
   (weak.length?weak:[cpQuestions[4]]).map(w=>button('cp-evidence',ico('Volume2',18)+'<span>'+cpBilingual(w.q)+'</span>','cp-revisit',String(cpQuestions.indexOf(w)))).join('')+
   button('cp-menu',ico('Headphones',17)+L('选段回听','Listen by scene'),'primary wide')+
   button('cp-again',L('再试一次','Try again'),'text-btn wide');
 }else{
   const takes=q.evidence.map(i=>cpRows[i]);
   body='<div class="cp-meter" aria-hidden="true">'+cpQuestions.map((v,i)=>'<i class="'+(i===at?'now':i>at?'':answers[i]===v.key?'yes':'no')+'"></i>').join('')+'</div>'+
   '<div class="cp-task"><b>'+cpBilingual(q.q)+'</b></div>'+
   '<div class="cp-answers">'+q.options.map((item,i)=>{
     const correct=i===q.key,missed=i===index&&!correct;
     const label=String.fromCharCode(65+i),mark=answered&&(correct||missed)?ico(correct?'Check':'X',18):label;
     const tag=answered&&(correct||missed)?'<span class="cp-sr">'+(correct?L('正确答案','Correct answer'):L('你的选择','Your choice'))+'</span>':'';
     const inner='<i>'+mark+'</i><span>'+tag+cpBilingual(item)+'</span>';
     return answered?'<div class="cp-answer '+(correct?'correct':missed?'wrong':'')+'">'+inner+'</div>':button('cp-answer',inner,'cp-answer',at+'|'+i);
   }).join('')+'</div>'+
   (answered?'<div class="cp-evidence" role="status"><strong>'+(ok?L('答对了','Correct'):L('回到原文','Check the passage'))+'</strong><p>'+esc(L(q.why[1],q.why[0]))+'</p>'+
      button('cp-evidence',ico('Volume2',18)+'<span lang="en">'+esc(takes.map(t=>t.text).join(' '))+'</span>','cp-quote',String(at))+cpStoreButton(q)+'</div>'+
      button('cp-next',L(at===cpQuestions.length-1?'查看回顾':'下一题',at===cpQuestions.length-1?'See recap':'Next question')+ico('ArrowRight',17),'primary wide',String(at)):
      button('cp-evidence',ico('Headphones',17)+L('听相关原声','Hear the passage'),'soft-btn wide',String(at)));
 }
 media.stop();
 sheet('cp-quiz',L('读后六问','Chapter quiz')+(q?' · '+(at+1)+' / '+cpQuestions.length:''),'<div class="cp-panel cp-exercise">'+body+'</div>','lit-dialog cp-sheet');
}
function cpEvidence(n,el){
 const q=cpQuestions[n];if(!q||modal!=='cp-quiz')return;
 const set=q.evidence.map(i=>cpRows[i]);
 media.play(set.map(v=>v.text),el,epState().rate,null,0,'',false,{
   custom:i=>set[i]?.clip,natural:true,studioOnly:true,clipOnly:true,onFail:epUnavailable,pauseAfter:()=>200
 });
}
function cpStudyAction(a,p,el){
 const cpRound=cpProgress();
 if(a==='cp-store'&&modal==='cp-quiz'&&cpRound?.at===Number(p)&&cpQuestions[Number(p)]){
   const q=cpQuestions[Number(p)],note=cpNote(q);
   if(note&&!EPS.saved(epState(),note)&&cpAdd(note,false)){persist();el.outerHTML=cpStoreButton(q);$('.cp-store')?.focus({preventScroll:true})}
 }
 if(a==='cp-menu')cpMenu();
 if(a==='cp-pick')cpStart(false,Number(p));
 if(a==='cp-quiz')cpQuiz();
 if(a==='cp-again')cpQuiz(true);
 if(a==='cp-evidence')cpEvidence(Number(p),el);
 if(a==='cp-answer'&&cpListening()){
   const [at,i]=p.split('|').map(Number);
   if(at!==cpRound.at||cpRound.answers.length!==at||!cpQuestions[at]?.options[i])return;
   cpRound.answers.push(i);
   if(i!==cpQuestions[at].key)cpAdd(cpNote(cpQuestions[at]),true);
   if(cpRound.answers.length===cpQuestions.length&&cpRound.first===null)cpRound.first=cpRound.answers.filter((v,n)=>v===cpQuestions[n].key).length;
   persist();cpQuiz();
 }
 if(a==='cp-next'&&cpListening()&&cpRound.at===Number(p)&&cpRound.answers.length===cpRound.at+1){
   cpRound.at++;persist();cpQuiz();
 }
}
