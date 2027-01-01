/* Two-way scene rehearsal. No microphone permission is requested by navigation. */
let roleScene='',actor=null;
function rolePicker(id){
 const s=lesson(id);roleScene=s.id;
 const grouped=['日常','旅行','职场','社交'].map(g=>'<optgroup label="'+appLabel(g)+'">'+SCENES.filter(x=>x.group===g).map(x=>'<option value="'+x.id+'" '+(x.id===s.id?'selected':'')+'>'+x.title+'</option>').join('')+'</optgroup>').join('');
 const speakers=s.roles.map((name,k)=>{
  const count=state.roles.includes(s.id+'|'+k);
  return button('act',ico(k?'MessagesSquare':'MessageCircle',23)+'<span><b>'+name+'</b><small>'+(k?L('听对方开场，接着说','Listen and reply'):L('由你先开口','You speak first'))+'</small></span>'+(count?'<i>'+ico('Check',14)+L(' 练过</i>',' Practised</i>'):ico('Play',16)),'role-option side-'+k,k);
 }).join('');
 sheet('roles',L('选一个角色开口','Choose your role'),'<div class="role-picker">'+imageScene(s,'panorama')+
  '<div class="role-choose row"><div class="select-box">'+ico('MapPin',18)+L('<select id="role-scene" aria-label="切换对练场景">','<select id="role-scene" aria-label="Switch scene">')+grouped+'</select>'+ico('ChevronDown',16)+'</div><span class="tag">'+s.level+L(' · 3 轮</span></div>',' · 3 turns</span></div>')+
  '<p>'+s.aim+L('轮到你时先看中文用英语回应，再揭开参考句。</p><div class="role-options">','Read your cue, reply in English and compare with the example.</p><div class="role-options">')+speakers+L('</div><p class="meta">可以直接开口，也可以临时录音回听。每句由你自己判断是否说出来了。</p>','</div><p class="meta">Speak directly or make a temporary recording. Rate your own performance after each line.</p>')+button('go-phrase',ico('Shuffle',17)+L('换条件造句','Change the details'),'text-btn wide',s.id)+'</div>');
}
function startRole(id,k,subset){
 if(![0,1].includes(k))return;
 const s=lesson(id);
 run=null;actor={id:s.id,side:k,order:subset||[0,1,2],idx:0,answers:[],shown:false,translation:false,finished:false};
 state.lastScene=s.id;persist();
 if(route==='role'){media.release();closePanel();render(true)}
 else go('role');
 cuePartner();
}
function cuePartner(){
 if(!actor||actor.finished||route!=='role')return;
 const cue=$('.their-line .sound');
 if(cue&&actor.side===1)media.autoPlay(cue.dataset.p,cue,state.prefs.rate);
}
function partner(s,j,after=false){
 const k=1-actor.side,[line,tr]=s.dialogue[j];
 return '<section class="their-line"><div class="row"><b>'+s.roles[k]+(after?L('的回应',' replies'):'')+'</b>'+
 (englishMode?'':button('partner-zh',ico('Captions',16)+(!englishMode&&actor.translation?L('隐藏中文','Hide caption'):L('看中文','Caption')),'plain','','',A(actor.translation)))+'</div><div class="row-start"><p lang="en">'+txt(line)+'</p>'+audioB(line,'subtle',L('听对方说话','Listen to partner'),k)+'</div>'+
 (!englishMode&&actor.translation?'<p class="cn">'+esc(tr)+'</p>':'')+'</section>';
}
function rolePage(){
 if(!actor)return '';
 const {side,order,idx,answers,shown,finished}=actor,s=lesson(actor.id),count=order.length;
 const head='<div class="focus-header">'+iconB('role-exit','X',L('退出对练','Exit role-play'))+L('<div class="runner"><div class="row"><strong>角色对练</strong><span>','<div class="runner"><div class="row"><strong>Role-play</strong><span>')+(finished?count:idx+1)+' / '+count+'</span></div><div class="track"><i style="width:'+100*answers.length/count+'%"></i></div></div>'+iconB('role-pick','SwitchCamera',L('切换角色','Switch roles'),s.id)+'</div>';
 if(finished){
  const failed=answers.filter(x=>!x.ok);
  const recap='<div class="end-card surface role-recap"><div class="award">'+ico('MessagesSquare',35)+L('</div><h1>对练完成</h1><p class="dim">','</div><h1>Role-play complete</h1><p class="dim">')+s.title+L(' · 你扮演了',' · You played ')+s.roles[side]+'</p>'+
  '<div class="finish-stats"><div><strong>'+(count-failed.length)+' / '+count+L('</strong><span>自评能说出</span></div><div><strong>','</strong><span>Confident</span></div><div><strong>')+failed.length+L('</strong><span>想再练的句子</span></div></div>','</strong><span>Try again</span></div></div>')+
  '<div class="recap-lines">'+answers.map(x=>{const line=s.dialogue[x.pos*2+side][0];return '<div>'+ico(x.ok?'CircleCheck':'RotateCcw',17)+'<span lang="en">'+txt(line)+'</span>'+audioB(line,'subtle',L('再听这句','Replay line'),side)+'</div>'}).join('')+'</div>'+
  (failed.length?button('act-again',L('只练没说顺的 ','Retry ')+failed.length+L(' 句',' lines'),'primary wide'):'')+button('act-swap',L('换成','Play as ')+s.roles[1-side]+L('再来一次',' again'),(failed.length?'secondary':'primary')+' wide')+button('role-story',L('看完整对话','Full dialogue'),'text-btn',s.id)+'</div>';
  return '<div class="focus-layout">'+head+'<div class="focus-mid">'+recap+'</div></div>';
 }
 const seq=order[idx],j=seq*2+side,[line,tr]=s.dialogue[j];
 const isOpener=!side&&seq===0;
 const content='<div class="study-card acting">'+imageScene(s,'role-scene-image')+
 '<div class="row acting-heading"><span>'+s.title+L('</span><b class="tag">你是','</span><b class="tag">You · ')+s.roles[side]+'</b></div>'+
 (isOpener?'<div class="role-opener">'+ico('MessageCircle',19)+L('<span>由你先开口。','<span>You start. ')+s.aim+'</span></div>':partner(s,j-1))+
 '<section class="my-line"><div class="my-turn">'+ico('Mic',17)+L('轮到你了</div><h1>','Your turn</div><h1>')+esc(englishMode?s.cues[j]:tr)+'</h1>'+
 (shown?L('<div class="sample-line"><b>参考表达</b><div class="row-start"><p lang="en">','<div class="sample-line"><b>Example</b><div class="row-start"><p lang="en">')+txt(line)+'</p>'+audioB(line,'subtle',L('听参考表达','Play example'),side)+'</div></div>':L('<p class="meta">试着用英语说出这个意思，措辞可以不同。</p>','<p class="meta">Use your own words. More than one answer can work.</p>'))+
 '</section><div class="record-area">'+recorderUI()+'</div>'+
 (shown&&!side&&seq===2?partner(s,j+1,true):'')+'</div>';
 const footer=shown?button('act-rate',L('还想练','Try again'),'secondary','no')+button('act-rate',L('我能说出来','I can say it'),'primary','yes'):button('act-reveal',ico('Eye',19)+L('对照参考句','Compare'),'primary wide');
 return '<div class="focus-layout">'+head+'<div class="focus-mid">'+content+'</div>'+footerButtons(footer)+'</div>';
}
function roleAction(a,p){
 if(a==='role-pick'){
   if(media.recording||media.waiting)return toast(L('请先结束录音','Finish recording first'));
   rolePicker(p||state.lastScene||activeScene().id);return
 }
 if(a==='act'){startRole(roleScene,Number(p));return}
 if(!actor||route!=='role')return;
 if(a==='role-exit'){actor=null;back();return}
 if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));return}
 const r=actor,s=lesson(r.id);
 switch(a){
 case 'partner-zh': r.translation=!r.translation;media.stop();render();break;
 case 'act-reveal':
   if(r.shown||r.finished)return;
   r.shown=true;media.stop();render();
   $('.sample-line')?.scrollIntoView({block:'nearest'});break;
 case 'act-rate':
   if(!r.shown||r.finished)return;
   media.release();r.answers.push({pos:r.order[r.idx],ok:p==='yes'});r.idx++;r.shown=false;r.translation=false;
   if(r.idx>=r.order.length){
     r.finished=true;M.roleResult(state,r.id,r.side,r.answers.filter(x=>x.ok).length,today(),r.answers.length);persist();
   }
   render(true);cuePartner();break;
 case 'act-again':{
   const left=r.answers.filter(x=>!x.ok).map(x=>x.pos);
   if(left.length)startRole(s.id,r.side,left);break
 }
 case 'act-swap':startRole(s.id,1-r.side);break;
 case 'role-story':{
   actor=null;
   if(trail[trail.length-1]?.route==='lesson'&&trail[trail.length-1]?.lesson===s.id)back();
   else showLesson(s.id);
   break
 }
 }
}
