/* Sentence practice. Only source references, text and review intervals persist.
   Loop points and both sides of a shadowing attempt live in this sheet only. */
let sl=null;
function slFromBook(){
 if(!litReady()||!litChosen)return;
 const {i,o,term}=litChosen,q=litSelection(),b=litVolume.b;
 const row=narrCues().find(x=>x.n===i&&x.start<=o&&o<x.end);
 if(!row){litMsg('这段文字里没有可朗读的英文','This passage has no spoken English');return}
 const index=litVolume.pages.slice(0,litAt).reduce((sum,p)=>sum+p.lines.length,0)+i;
 const text=row.text;
 // Match the tapped occurrence, even if a phrase crosses a synthesis boundary.
 const offset=litChosen.usePhrase?litChosen.phrase.offset:o;
 let focus=q.term,start=offset-row.start;
 if(!EPS.range(text,focus,start)){focus=term;start=o-row.start}
 if(!EPS.range(text,focus,start)){
   const candidates=[];
   for(let k=text.indexOf(focus);k>=0;k=text.indexOf(focus,k+1))if(EPS.range(text,focus,k))candidates.push(k);
   start=candidates.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start))[0];
 }
 if(!EPS.range(text,focus,start)){litMsg('这句暂不支持拆分，请换一个词','Choose another word in this line');return}
 const base=focus===q.term?q:litChosen.entry;
 slOpen({bid:b.id,page:litAt,n:i,title:RC.shorten(b.title||b.en,115),index,text,start,focus,zh:RC.shorten(base?.zh||'',220),def:RC.shorten(base?.def||'',320)});
}
function slEnd(){
 sl=null;media.release();paintRecorder();
}
function slOpen(q,type=false,recording=null){
 media.release();
 const hit=recording||(q.sid?vxHit(q.text,true):cpSavedTrack(q));
 sl={q,typed:type,hit,at:0,duration:hit?.duration||0,a:0,b:0,stage:'',rate:epState().rate,active:false,paused:false,limited:false,
   d:{draft:'',checked:false,shown:false}};
 slPanel();
}
function slFocus(h){
 const id=h.hit?.id,cues=STUDIO_CUES[id];
 if(!h.duration||!cues?.length)return null;
 const special=ozTake(h.hit);
 if(special&&special.target[0]===h.q.focus)return special.span.map(t=>t/1000);
 const lesson=h.q.sid&&epFind(h.q.sid),exact=lesson?.lines?.[h.q.i]?.span;
 if(exact&&EPS.line(lesson,h.q.i).focus===h.q.focus)return [exact[0]/1000,Math.min(h.duration,exact[1]?exact[1]/1000:h.duration)];
 const words=[...h.q.text.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+(?:['’ʼ][A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+)*/g)];
 const i=words.findIndex(m=>m.index===h.q.start),j=words.findIndex(m=>m.index>=h.q.start+h.q.focus.length);
 if(i<0||words.length!==cues.length)return null;
 const aligned=/^(mini|austen|oz)-/.test(id);
 const a=Math.max(0,cues[i]/1000-(aligned ? .019:.075)),b=j<0?h.duration:Math.min(h.duration,cues[j]/1000+(aligned ? .004:.045));
 return b-a>=.22?[a,b]:null;
}
function slAdvice(q){
 if(q.bid==='oz')return ozHint(q);
 const line=q.sid&&epFind(q.sid)?.lines[q.i];if(!line?.tip)return '';
 const tip=esc(L(...line.tip));
 const pair=line.pair?button('sl-other',ico('AudioLines',16)+'<span>'+L('对照听','Compare')+' · <b lang="en">'+esc(line.pair[1])+'</b></span>','sl-other'):'';
 return '<details class="sl-tip"><summary>'+ico('Ear',16)+L('听音提示','Listening tip')+ico('ChevronDown',16)+'</summary><p>'+tip+'</p>'+pair+'</details>';
}
function slOther(h,el){
 if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));return}
 const pair=h.q.sid&&epFind(h.q.sid)?.lines[h.q.i]?.pair;
 if(!pair)return;
 const [id,focus,start]=pair,hit=vxById.get(id);
 if(!hit)return;
 const e=STORIES.find(e=>e.lines.some(l=>l.id===id));
 if(!e)return;
 const q={sid:e.id,i:e.lines.findIndex(l=>l.id===id),text:hit.text,focus,start};
 const region=slFocus({q,hit,duration:hit.duration});
 if(!region){epUnavailable();return}
 media.play(q.text,el,Math.min(h.rate,1),null,0,'',false,{custom:()=>hit,initial:()=>region[0],until:region[1],natural:true,studio:true,studioOnly:true,clipOnly:true,onFail:epUnavailable});
}
function slPanel(){
 const h=sl;if(!h)return;
 const q=h.q,show=!h.typed||h.d.checked;
 const label=L('跟读','Shadow'),type=L('听写','Dictate');
 const mode='<div class="sl-head"><div class="ep-segments" role="group" aria-label="'+L('练习方式','Practice mode')+'">'+
 button('sl-mode',label,'','shadow','',A(!h.typed))+button('sl-mode',type,'','type','',A(h.typed))+'</div>'+
 (route!=='listenquiz'&&route!=='listenbook'?epSavedButton(q,'practice',true):'')+'</div>';
 const segment=(action,title)=>button('sl-'+action,title,'sl-'+action);
 const bars=h.hit?.bars||[];
 const transport='<div class="sl-deck"><div class="sl-reader"><small id="sl-state" role="status"></small><span id="sl-stamp"></span></div>'+
 '<div class="sl-tools">'+button('sl-play',ico('Play',20),'sl-play','',L('播放原句','Play line'))+
 '<div class="sl-track"><div class="sl-wave" aria-hidden="true">'+bars.map(x=>'<i style="height:'+Math.max(7,x)+'%"></i>').join('')+'</div><span id="sl-span"></span>'+
 '<input type="range" min="0" max="1000" step="1" value="0" id="sl-seek" aria-label="'+L('定位到句中','Seek within the line')+'"></div>'+
 button('sl-rate',h.rate+'×','sl-rate','',L('调整语速','Change speed'))+'</div>'+
 '<div class="sl-marks">'+segment('a',L('起点 A','Set A'))+segment('b',L('终点 B','Set B'))+segment('clear',L('清除','Clear'))+'</div>'+
 '<p class="sl-hint" id="sl-instructions"></p></div>';
 const source=show?'<div class="sl-copy"><p lang="en" class="sl-text">'+epQuote(q,false)+'</p>'+
 (q.sid?L('<div class="ep-cn">'+esc(epFind(q.sid).lines[q.i].cn)+'</div>',''):ozPanelLine(q))+
 (slFocus(h)?button('sl-focus',ico('Repeat2',16)+'<span>'+L('循环听','Repeat')+' <b lang="en">'+esc(q.focus)+'</b></span>','sl-focus'):'')+slAdvice(q)+'</div>':'';
 const task=h.typed?earType(h.d,q.text,'sl'):'<div class="record-area">'+recorderUI(true)+'</div>';
 sheet('sl',L('精听这句','Practise line'),'<div class="sl-body">'+mode+transport+source+task+ozNav(q)+'</div>','lit-dialog ep-dialog sl-panel');
 slPaint();
}
function slTime(t){return (Math.floor(t*10+.0001)/10).toFixed(1)+' s'}
function slClock(h){
 const el=$('#sl-seek');if(!el||sl!==h)return;
 const dur=h.duration,ms=Math.round(dur?h.at/dur*1000:0);
 if(el.value!==String(ms))el.value=ms;
 const stamp=dur?slTime(h.at)+' / '+slTime(dur):'';
 if($('#sl-stamp').textContent!==stamp){
   $('#sl-stamp').textContent=stamp;
   el.setAttribute('aria-valuetext',stamp);
 }
}
function slPaint(){
 const h=sl;if(!h||!$('#sl-state'))return;
 const paused=h.paused,on=h.active&&!paused,dur=h.duration,off=!dur||h.limited;
 const play=$('[data-a="sl-play"]');
 play.innerHTML=ico(on?'Pause':'Play',22);
 play.title=on?L('暂停','Pause'):paused?L('继续','Resume'):L('播放原句','Play line');play.setAttribute('aria-label',play.title);
 $('#sl-state').textContent=paused?L('已暂停','Paused'):h.stage||(h.hit?L('AI 配音','AI audio'):L('听原句','Listen'));
 const a=$('.sl-a'),b=$('.sl-b'),c=$('.sl-clear');
 a.disabled=b.disabled=off;c.disabled=off||(!h.armed&&!h.b);
 a.innerHTML=h.armed?'A · '+slTime(h.a):L('起点 A','Set A');
 b.innerHTML=h.b?'B · '+slTime(h.b):L('终点 B','Set B');
 a.classList.toggle('chosen',!!h.armed);b.classList.toggle('chosen',!!h.b);
 $('.sl-rate').textContent=h.rate+'×';$('#sl-seek').disabled=off;
 const instructions=h.limited?L('当前设备语音支持整句重听，不能截取片段。','This voice supports whole-line replay only.'):!dur?L('先播放一次，音频准备好后可以选段循环。','Play the line once to make loop controls available.'):
 h.b?L('正在使用 A–B 循环。清除后可听整句。','A–B repeat is on. Clear to hear the full sentence.'):
 h.armed?L('把进度条拖到稍后的位置，点「终点 B」。','Move the slider further along and set B.'):
 L('拖动进度条，分别标记 A、B，循环听这一段。','Move the slider and set A and B to repeat one part.');
 $('#sl-instructions').textContent=instructions;
 const span=$('#sl-span');span.hidden=!h.armed||off;
 if(!off){span.style.left=(100*h.a/dur)+'%';span.style.width=(100*((h.b||dur)-h.a)/dur)+'%'}
 slClock(h);
}
function slGo(compare=false){
 const h=sl;if(!h)return;
 if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));return}
 if(!compare&&h.active){
   if(media.hold(!h.paused)){h.paused=!h.paused;slPaint()}else media.stop();
   return;
 }
 media.stop();
 const q=h.q,b=q.bid&&litBook(q.bid),device=!h.hit&&lit().voice==='device',local=!h.hit&&!device&&LOCAL_READER.supported();
 const el=$('[data-a="sl-play"]');
 h.paused=false;h.active=true;h.stage=L('准备中','Preparing');
 if(compare||h.at>=h.duration-.06)h.at=compare?0:h.a;
 const restore=()=>{if(sl===h){h.active=h.paused=false;h.stage='';slPaint()}};
 media.play(q.text,el,h.rate,(i,mode)=>{
   if(sl!==h||i<0)return;
   h.stage=vxMode(mode);h.limited=mode==='device';slPaint();
 },0,device?state.prefs.voice:'',false,{
   studio:h.hit?true:vxPrefs.studio,studioOnly:!!h.hit,natural:!device,deviceOnly:device,clipOnly:!!h.hit||local,local,fixedVoice:true,
   custom:()=>h.hit||b&&WB_AUDIO_BOOK.clip(b,q.index,q.text),
   prepare(i,status){if(h===sl){h.stage=status;slPaint()}},
   initial:dur=>compare?0:h.b&&(h.at<h.a||h.at>=h.b)?h.a:Math.min(h.at,dur-.02),
   region:dur=>!compare&&h.b?[Math.min(h.a,dur),Math.min(h.b,dur)]:null,
   position(time,duration){
     if(sl!==h)return;
     if(duration===null){h.limited=true;slPaint();return}
     if(h.duration!==duration){
       if(h.b&&Math.abs(h.b-h.duration)<.08)h.b=duration;
       h.duration=duration;h.limited=false;slPaint();
     }
     h.at=time;slClock(h);
   },
   cancel:restore,
   done(){
     if(sl!==h)return;
     h.at=0;restore();
     if(compare&&media.hasClip){
       const mine=$('[data-a="sl-compare"]');if(!mine)return;
       h.stage=L('我的录音','My recording');slPaint();media.replay(mine,restore);
     }
   },
   onFail(e){
     if(sl!==h)return;
     restore();
     if(h.hit)epUnavailable(e);else toast(local?LOCAL_READER.errorText(e):L('请检查设备英语语音或离线配音。','Check the system voice or audio on this device.'));
   }
 });
 slPaint();
}
function slSeek(time){
 const h=sl;if(!h||!h.duration)return;
 h.at=Math.max(0,Math.min(h.duration,time));
 if(h.active)media.seek(h.at);
 slClock(h);
}
function slRegion(a,b){
 const h=sl;
 if(b-a<.2){toast(L('终点需比起点晚至少 0.2 秒','Set B at least 0.2 seconds after A'));return}
 h.a=a;h.b=b;h.armed=true;slSeek(a);
 if(!h.active||h.paused)slGo();else slPaint();
}
function slAction(a,t,el){
 if(a==='sl-book'){slFromBook();return}
 const h=sl;if(!h)return;
 switch(a){
 case 'sl-play':slGo();break;
 case 'sl-other':slOther(h,el);break;
 case 'sl-rate':h.rate=epNextRate(h.rate);if(h.active)media.rate(h.rate);slPaint();break;
 case 'sl-a':
   if(h.at>h.duration-.2){toast(L('请把起点往前移一点','Move the start a little earlier'));break}
   h.a=h.at;h.b=0;h.armed=true;slPaint();break;
 case 'sl-b':slRegion(h.a,h.at);break;
 case 'sl-clear':h.a=h.b=0;h.armed=false;slPaint();break;
 case 'sl-focus':{
   const range=slFocus(h);
   if(range){if(h.armed&&h.b&&Math.abs(h.a-range[0])<.01&&Math.abs(h.b-range[1])<.01){h.a=h.b=0;h.armed=false;slPaint()}else slRegion(...range)}
   break;
 }
 case 'sl-mode':
   if(h.typed===(t==='type'))break;
   media.release();h.typed=t==='type';h.at=h.a;slPanel();break;
 case 'sl-retry':media.stop();h.d={draft:'',checked:false,shown:false};h.at=h.a;slPanel();$('#sl-draft')?.focus();break;
 case 'sl-check':
 case 'sl-show':
   if(a==='sl-check'&&!h.d.draft.trim())break;
   media.stop();h.d.shown=a==='sl-show';h.d.checked=true;slPanel();
   $('.sl-panel .ear-report')?.scrollIntoView({block:'nearest'});break;
 case 'sl-compare':if(media.hasClip)slGo(true);break;
 }
}
document.addEventListener('input',event=>{
 const el=event.target;if(!sl||modal!=='sl')return;
 if(el.id==='sl-seek')slSeek(Number(el.value)/1000*sl.duration);
 if(el.id==='sl-draft'&&!sl.d.checked){
   sl.d.draft=el.value;const check=$('[data-a="sl-check"]');if(check)check.disabled=!el.value.trim();
 }
});
