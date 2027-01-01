/* The Cyclone. Resolve the actual paragraph before offering its custom sense.
   A user's own articles and other chapters can have different meanings. */
const ozEdition=cpLibrary.get('oz');
const ozTracks=new Map(ozEdition.rows.map(r=>[r.id,r.at]));
const ozTextIndex=new Map();
for(const group of ozEdition.perf.table){
 const text=group.map(r=>r.text).join(' '),indexes=[];
 let offset=0;
 for(const r of group){
    indexes.push([offset,offset+r.text.length,r.at]);
    ozTextIndex.set(RC.norm(r.text),[[0,r.text.length,r.at]]);
    offset+=r.text.length+1;
 }
 ozTextIndex.set(RC.norm(text),indexes);
}
const ozPhrases=CYCLONE.lessons.map(q=>[q.at,...q.target]).concat(CYCLONE.specific);
function ozLocate(text,offset,book){
 if(book!=='oz')return null;
 const spans=ozTextIndex.get(RC.norm(text));if(!spans)return null;
 const hit=spans.find(([l,r])=>offset>=l&&offset<r);
 return hit?{i:hit[2],start:hit[0],pos:offset-hit[0]}:null;
}
function ozSense(term,line,at,id){
 const part=ozLocate(line,at,id);if(!part)return null;
 const key=RC.norm(term),meaning=CYCLONE.defs[key];if(!Array.isArray(meaning))return null;
 const exact=CYCLONE.specific.find(([i,t])=>i===part.i&&t===key);
 const [zh,def]=exact?exact.slice(2):meaning;
 return {zh,def};
}
function ozExpression(line,at,length,book){
 const part=ozLocate(line,at,book);if(!part)return null;
 const local=RC.norm(ozEdition.rows[part.i].text);
 for(const [i,en,zh,def]of ozPhrases){
   if(i!==part.i||!en.includes(' '))continue;
   const key=RC.norm(en),k=local.lastIndexOf(key,part.pos);
   if(k<0||part.pos+length>k+key.length||!EPS.range(local,key,k))continue;
   const offset=part.start+k;
   return {en,zh,def,key,offset,term:line.slice(offset,offset+en.length)};
 }
 return null;
}
const ozTake=hit=>ozEdition.lessons.get(ozTracks.get(hit?.id));
function ozSpan(hit,text,at){
 const item=ozTake(hit);if(!item||hit.text!==text)return null;
 const x=item.target[0],start=text.indexOf(x);
 return at>=start&&at<start+x.length?{text:x,hit,range:item.span.map(t=>t/1000)}:null;
}
const ozArt=n=>'<span class="oz-picture oz-p'+n+'" aria-hidden="true"></span>';
const ozComplete=()=>epState().ozPractice.filter(x=>x===1).length;
function ozSceneFor(m){
 const v=litGet('oz');if(!v)return 0;
 const groups=v.pages[m.page]?.lines.flatMap(t=>ozEdition.perf.get(t)||[])||[];
 const n=groups[m.i-1]?.at??groups[0]?.at??0;
 return CYCLONE.scenes.reduce((k,item,i)=>item[0]<=n?i:k,0);
}
function ozAbout(){
 const mark=cpMark(),ready=ozComplete(),scene=mark?ozSceneFor(mark):0;
 sheet('cp-about',L('有声原著','Narrated classic'),'<div class="cp-panel oz-intro">'+
 '<div class="oz-card">'+ozArt(scene)+'<div class="oz-caption"><small lang="en">L. FRANK BAUM　·　1900</small><h2 lang="en">The Cyclone</h2><span>'+L('《绿野仙踪》第一章','The Wonderful Wizard of Oz · I')+'</span></div></div>'+
 '<p class="cp-lead">'+L('风从两个方向卷来。多萝西只迟了几步，就和托托一起飞上了天。','Two winds meet over a prairie house. Dorothy, a few steps behind her aunt, is about to take flight with Toto.')+'</p>'+
 '<div class="oz-facts"><span>'+ico('Headphones',16)+cpTime()+'</span><span>'+ico('ListMusic',16)+L('6 个场景','6 scenes')+'</span><span>'+ico('AudioLines',16)+L('77 段配音','77 clips')+'</span></div>'+
 (mark?button('cp-start',ico('Headphones',18)+L('从上次的位置续听','Resume chapter'),'primary wide','resume'):'')+
 button('cp-start',ico('Play',18)+L('从头连听第一章','Play from the beginning'),mark?'text-btn wide':'primary wide','first')+
 cpLaunchers()+button('cp-oz-list',ico('Ear',18)+'<span>'+L('短语精听与听写','Phrase practice')+'</span><span>'+ready+' / 18</span>'+ico('ChevronRight',16),'oz-link')+
 '<small>'+L('AI 配音 · Qwen3-TTS · Aiden','AI narration · Qwen3-TTS · Aiden')+'</small></div>','lit-dialog cp-sheet');
}
function ozMenu(){
 media.stop();
 const m=cpMark(),current=m?ozSceneFor(m):-1;
 sheet('cp-menu',L('选段听读','Choose a scene'),'<div class="cp-panel oz-index">'+
 '<p class="meta">'+L('点场景开始连听。点右侧耳机，精听这一段里的三个短语。','Choose a scene for continuous listening. Use the headphones to practise its three phrases.')+'</p>'+
 CYCLONE.scenes.map(([at,z,e],i)=>'<div class="oz-slot">'+
 button('cp-pick',ozArt(i)+'<span><span>'+epNumber(i)+' · '+esc(L(z,e))+'</span><small>'+cpTimeAt(at)+(i===current?L(' · 上次听到',' · Last played'):'')+'</small></span>','oz-pick',String(at))+
 button('cp-oz-scene',ico('Headphones',19),'oz-practise',String(i),L('精听短语','Phrases')+' · '+L(z,e))+'</div>').join('')+
 (m?button('cp-start',ico('Headphones',16)+L('从上次的位置续听','Resume chapter'),'soft-btn wide','resume'):'')+
 button('cp-about',L('返回章节介绍','About this chapter'),'text-btn wide','oz')+'</div>','lit-dialog cp-sheet');
}
let ozGapAt=-1,ozResolved=false,ozMissed=false;
function ozList(k=null){
 media.stop();
 if(k===null){
   const pending=epState().ozPractice.findIndex(x=>x!==1);
   k=pending<0?0:Math.floor(pending/3);
 }
 if(!Number.isSafeInteger(k)||k<0||k>=6)return;
 const [at,z,e]=CYCLONE.scenes[k],status=epState().ozPractice;
 const slots=CYCLONE.lessons.slice(k*3,k*3+3).map((q,j)=>{
   const n=k*3+j,selected=status[n];
   const tag=selected===1?L('已拼出','Recalled'):selected===2?L('再听一次','Try again'):L('听写','Dictate');
   return '<div class="oz-lesson">'+button('cp-oz-play','<b lang="en">'+esc(q.target[0])+'</b><small>'+esc(L(q.target[1],q.target[2]))+'</small>','oz-focus',String(n))+
   button('cp-oz-gap',ico(selected===1?'Check':selected===2?'Repeat2':'Headphones',16)+L('听写','Dictate'),'oz-type',String(n),tag+' · '+q.target[0])+'</div>';
 }).join('');
 sheet('cp-oz-list',L('短语精听','Phrase practice'),'<div class="cp-panel"><div class="oz-head">'+
 button('cp-oz-scene',ico('ChevronLeft',21),'oz-practise',String((k+5)%6),L('上一节','Previous scene'))+
 '<b>'+epNumber(k)+' · '+esc(L(z,e))+'</b>'+button('cp-oz-scene',ico('ChevronRight',21),'oz-practise',String((k+1)%6),L('下一节','Next scene'))+'</div>'+
 '<div class="oz-hero">'+ozArt(k)+'</div>'+slots+'<p class="meta">'+L('已独立拼出 '+ozComplete()+' / 18 个短语。点短语可慢听、单独循环或录音对比。','Recalled '+ozComplete()+' of 18. Tap a phrase for slow playback, a loop or a recording comparison.')+'</p>'+
 button('cp-pick',ico('Play',19)+L('从这里连听','Start at this scene')+' · '+cpTimeAt(at),'primary wide',String(at))+
 button('cp-menu',L('全部场景','All scenes'),'text-btn wide')+'</div>','lit-dialog cp-sheet');
}
function ozPanelLine(q){
 if(q?.bid!=='oz')return '';
 const v=cpResolve(q);return v?.cn?L('<div class="ep-cn">'+esc(v.cn)+'</div>',''):'';
}
function ozHint(q){
 if(q?.bid!=='oz')return '';
 const v=cpResolve(q),item=v?.lesson;if(!item)return '';
 const extra=[4,26].includes(item.at)?['w1','w2','w3'].map(id=>button('cp-oz-compare',ico('AudioLines',16)+'<span lang="en">'+esc(vxById.get(id).text)+'</span>','sl-other',id)).join(''):'';
 return '<details class="sl-tip"><summary>'+ico('Ear',16)+L('听音提示','Listening tip')+ico('ChevronDown',16)+'</summary><p>'+esc(L(...item.tip))+'</p>'+extra+'</details>';
}
function ozNav(q){
 const info=q.bid==='oz'?cpResolve(q):null;
 const k=info?.lesson?CYCLONE.lessons.indexOf(info.lesson):-1;
 if(k<0||cp.book!=='oz'||route==='listenquiz'||route==='listenbook')return '';
 return '<div class="oz-back">'+button('cp-oz-scene',ico('ListMusic',16)+L('本节短语','Phrases'),'text-btn',String(Math.floor(k/3)))+
 button('cp-oz-gap',ico('Headphones',16)+L('只听写短语','Phrase gap'),'text-btn',String(k))+'</div>';
}
function ozPlay(hit,el,bounds=null){
 if(!hit)return;
 if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));return}
 media.play(hit.text,el,Math.min(epState().rate,1),null,0,'',false,{custom:()=>hit,initial:()=>bounds?bounds[0]/1000:0,until:bounds?bounds[1]/1000:0,natural:true,studio:true,studioOnly:true,clipOnly:true,onFail:epUnavailable});
}
function ozDrill(n){
 const q=CYCLONE.lessons[n];if(!q)return;
 const r=ozEdition.rows[q.at],word=q.target[0],offset=r.text.indexOf(word);
 ozGapAt=n;ozResolved=false;ozMissed=false;media.release();
 const masked=esc(r.text.slice(0,offset))+'<span class="oz-blank">　　　</span>'+esc(r.text.slice(offset+word.length));
 sheet('cp-oz-gap',L('短语听写','Listening gap')+' · '+(n+1)+' / 18','<div class="cp-panel oz-task">'+
 '<div class="oz-line" lang="en">'+masked+'</div><div class="cp-shortcuts">'+
 button('cp-oz-whole',ico('Volume2',17)+L('听本段','Play clip'),'soft-btn',String(n))+
 button('cp-oz-clip',ico('AudioLines',17)+L('只听短语','Phrase only'),'soft-btn',String(n))+'</div>'+
 '<label for="oz-answer">'+L('填入听到的 '+word.split(' ').length+' 个词','Enter the '+word.split(' ').length+' missing words')+'</label>'+
 '<input id="oz-answer" lang="en" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="none" enterkeyhint="done" maxlength="90">'+
 '<div id="oz-feedback" role="status"></div><div id="oz-tools">'+button('cp-oz-check',L('核对','Check'),'primary wide',String(n))+
 button('cp-oz-reveal',L('查看答案','Reveal'),'text-btn wide',String(n))+'</div>'+
 button('cp-oz-scene',L('返回本节短语','Back to phrases'),'text-btn wide',String(Math.floor(n/3)))+'</div>','lit-dialog cp-sheet');
 const input=$('#oz-answer');
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();ozCheck(n,false)}});
 input.addEventListener('input',()=>{if(!ozResolved){input.removeAttribute('aria-invalid');$('#oz-feedback').textContent=''}})
}
function ozCheck(n,reveal){
 if(ozResolved||modal!=='cp-oz-gap'||n!==ozGapAt||cp.book!=='oz')return;
 const q=CYCLONE.lessons[n],input=$('#oz-answer'),box=$('#oz-feedback'),text=input.value.trim();
 if(!reveal&&!text){input.focus();box.textContent=L('先试着写下听到的词。','Type what you hear.');return}
 const right=!reveal&&EPS.match(text,q.target[0]);
 epState().ozPractice[n]=right?1:2;
 if(!right&&!ozMissed)ozMissed=cpAdd(cpNote(q),true);
 persist();
 if(!right&&!reveal){
    input.setAttribute('aria-invalid','true');
    const words=text.toLowerCase().split(/\s+/),target=q.target[0].toLowerCase().split(' ');
    const index=target.findIndex((v,i)=>words[i]!==v);
    box.textContent=index<0?L('多写了词，再听一次。','There are extra words. Listen again.'):L('再听一遍第 '+(index+1)+' 个词。','Listen again for word '+(index+1)+'.');return;
 }
 ozResolved=true;media.stop();input.readOnly=true;input.removeAttribute('aria-invalid');
 $('.oz-blank').textContent=q.target[0];
 box.innerHTML='<strong>'+L(right?'正确':'听到的是',right?'Correct':'What you heard')+'</strong><div lang="en">'+esc(q.target[0])+'</div><p>'+esc(L(...q.tip))+'</p>';
 $('#oz-tools').innerHTML=button('cp-oz-play',ico('Ear',17)+L('听原句与跟读','Study the line'),'soft-btn wide',String(n))+
 button('cp-oz-gap',L('下一处','Next phrase')+ico('ChevronRight',17),'primary wide',String((n+1)%18));
 box.scrollIntoView({block:'nearest'});
}
function ozAction(a,p,el){
 if(cp.book!=='oz')return;
 if(a==='cp-oz-list'){ozList();return}
 if(a==='cp-oz-compare'&&['w1','w2','w3'].includes(p)){ozPlay(vxById.get(p),el);return}
 const n=Number(p);
 if(!Number.isInteger(n)||n<0||n>=18)return;
 const item=CYCLONE.lessons[n],track=ozEdition.rows[item.at].clip;
 if(a==='cp-oz-scene')ozList(n);
 if(a==='cp-oz-play'){
    const q=cpNote(item);if(q)slOpen(q,false,track)
 }
 if(a==='cp-oz-gap')ozDrill(n);
 if(modal!=='cp-oz-gap'||n!==ozGapAt)return;
 if(a==='cp-oz-whole'||a==='cp-oz-clip')ozPlay(track,el,a==='cp-oz-clip'?item.span:null);
 if(a==='cp-oz-check'||a==='cp-oz-reveal')ozCheck(n,a==='cp-oz-reveal');
}
