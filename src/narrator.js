/* The reader owns one cancellable playback session. A cue index refers to
   text offsets in the book, independent of the voice or playback speed. */
let narr=null;
const narrSpeed=()=>lit().speed||state.prefs.rate||1;
function narrCues(){
 return litCurrent().lines.flatMap((s,n)=>{
   const parts=litScript(s);
   return RC.cues(s,parts).map((x,i)=>({...x,n,take:parts[i].role?parts[i]:null}));
 }).filter(x=>/[a-z0-9]/i.test(x.text));
}
function narrExtra(){
 return vxSettings('lit-design')+vxOption('narr-keep',vxPrefs.keep,L('连听本章','Play to chapter end'),L('听完一节自动翻到下一节，章末停止。','Advance automatically until the end of this chapter.'));
}
function narrAction(a,p,el){
 if(a==='narr-keep'){
   vxPrefs.keep=!vxPrefs.keep;vxSave();
   el.setAttribute('aria-checked',String(vxPrefs.keep));return;
 }
 const h=narr;
 if(!h||!h.active())return;
 const step=a==='narr-next'?1:a==='narr-prev'?-1:0;
 if(step){h.move(step);return}
 if(a==='narr-hold'){
    if(h.paused){
      if(h.held&&media.hold(false)){h.paused=h.held=false;h.paint();return}
      h.jump(h.current);return;
    }
    h.paused=true;
    h.held=media.hold(true);
    if(!h.held){h.silent=true;media.stop();h.silent=false}
    h.paint();return;
 }
 if(a==='narr-loop'){
   h.loop=!h.loop;h.paint();
   if(h.gap&&!h.paused)h.jump(h.current);
   return;
 }
 if(a==='narr-gap'){
   vxPrefs.gap=(vxPrefs.gap+1)%3;vxSave();h.paint();
   toast([L('连贯朗读','Continuous reading'),L('每句留白 2 秒','Two seconds to practise'),L('留出等长时间跟读','Repeat aloud for the length of each line')][vxPrefs.gap]);
   return;
 }
 if(a==='narr-rate'){
   const rates=[.75,.9,1,1.2];
   lit().speed=rates[(rates.indexOf(narrSpeed())+1)%rates.length];persist();
   media.rate(narrSpeed());h.paint();
   if(!h.paused&&h.mode==='device')h.jump(h.current);
   return;
 }
 if(a==='narr-stop')h.stop();
}
function narrStart(el,all,start){
 const viewport=$('#lit-viewport'),tip=$('#lit-audio-text'),dock=$('.lit-dock'),page=litAt,book=litVolume.b.id;
 if(!el||!viewport||!dock||!all.length)return;
 if(narr)narr.stop();
 media.stop();
 const h=narr={book,page,paused:false,held:false,silent:false,current:start,loop:false,gap:false,mode:'',hint:'',skipped:start>0,full:start===0};
 h.active=()=>narr===h&&litReady()&&litVolume.b.id===book&&litAt===page&&viewport.isConnected;
 const ctl=document.createElement('div');
 ctl.className='narr-strip';ctl.setAttribute('role','group');ctl.setAttribute('aria-label',L('朗读控制','Audio controls'));
 const act=(name,i,label,cls='')=>button('narr-'+name,i?'':ico('Square',17),cls,'',label);
 ctl.innerHTML='<div class="narr-progress" aria-hidden="true"><i></i></div><div class="narr-buttons">'+
   act('rate',true,L('朗读语速','Playback speed'))+act('prev',true,L('上一句','Previous line'))+
   act('hold',true,L('暂停','Pause'),'narr-main')+act('next',true,L('下一句','Next line'))+
   act('loop',true,L('单句循环','Repeat line'))+act('gap',true,L('跟读留白','Shadowing gap'))+'</div>';
 dock.append(ctl);dock.classList.add('narr-open');
 const key=k=>ctl.querySelector('[data-a="narr-'+k+'"]');
 const progress=ctl.querySelector('.narr-progress i');
 const total=all.length;
 const sourceBook=litVolume.b,cast=all.every(x=>x.take),through=cast&&cpVisit;
 const baseLine=sourceBook.spoken?litVolume.pages.slice(0,page).reduce((n,p)=>n+p.lines.length,0):0;
 function set(k,text,label,on){
   const node=key(k);node.innerHTML=text;node.setAttribute('title',label);node.setAttribute('aria-label',label);
   if(on!==undefined)node.setAttribute('aria-pressed',String(on));
 }
 function top(){
   el.innerHTML=ico('Square',14)+L('停止','Stop');el.classList.add('narr-stop');
   tip.textContent=(h.paused?L('已暂停','Paused'):h.gap?L('请跟读','Your turn'):h.hint||(h.mode?(cast&&h.mode==='studio'?cpName(all[h.current].take):vxMode(h.mode)):L('准备中','Preparing')))+' · '+(cast?(all[h.current].take.at+1)+'/'+cpRows.length:(h.current+1)+'/'+total);
   tip.title=tip.textContent;
 }
 h.paint=()=>{
   if(!h.active())return;
   top();
   set('prev',ico('ChevronLeft',24),L('上一句','Previous line'));key('prev').disabled=h.current===0&&(!through||all[0].take.at===0);
   set('next',ico('ChevronRight',24),L('下一句','Next line'));key('next').disabled=h.current===total-1&&(!through||all[h.current].take.at===cpRows.length-1);
   set('hold',ico(h.paused?'Play':'Pause',21),h.paused?L('继续播放','Resume'):L('暂停','Pause'));
   set('rate',narrSpeed()+'×',L('语速 ','Speed ')+narrSpeed()+'×');
   set('loop',ico('Repeat2',18)+'<span>'+L('单句','Loop')+'</span>',L('单句循环','Repeat this line'),h.loop);
   const label=[L('跟读','Echo'),'2 s',L('等长','1:1')][vxPrefs.gap];
   set('gap',ico('Mic',17)+'<span>'+label+'</span>',L('跟读留白','Shadowing gap')+' · '+label,!!vxPrefs.gap);
   ctl.classList.toggle('narr-now',h.gap&&!h.paused);
 };
 function highlight(pos){
   const x=all[pos];if(!x||!h.active())return;
   const cue=$('[data-lit-cue="'+x.n+'|'+x.start+'"]');
   if(!cue)return;
   $('.lit-reading')?.classList.remove('lit-reading');cue.classList.add('lit-reading');
   const r=cue.getBoundingClientRect(),outer=viewport.getBoundingClientRect(),margin=($('.lit-audio')?.offsetHeight||0)+17;
   if(r.top<outer.top+margin||r.bottom>outer.bottom-12)viewport.scrollTop+=r.top-outer.top-margin;
 }
 function clear(){
   if(narr!==h)return;
   narr=null;
   viewport.querySelector('.lit-reading')?.classList.remove('lit-reading');
   ctl.remove();dock.classList.remove('narr-open');
   el.innerHTML=ico('Headphones',16)+'<span>'+L('朗读本节','Listen')+'</span>';el.classList.remove('narr-stop');
   tip.textContent=litWords(litCurrent()?.n||0);tip.removeAttribute('title');
 }
 h.stop=()=>{h.silent=true;media.stop();clear()};
 h.move=step=>{
   const target=h.current+step;
   if(target>=0&&target<total)h.jump(target);
   else if(through)cpStart(false,all[h.current].take.at+step);
 };
 h.jump=pos=>{
   if(!h.active()||pos<0||pos>=total)return;
   if(pos>h.current)h.skipped=true;
   h.silent=true;media.stop();h.silent=false;
   h.paused=h.held=h.gap=false;h.hint=h.mode='';h.current=pos;progress.style.width='0%';
   h.paint();highlight(pos);
   litPlay(el,all.slice(pos),(x,i,mode)=>{
     if(i<0){if(!h.silent)clear();return}
     if(!h.active())return;
     h.current=pos+i;h.hint='';h.mode=mode;h.gap=false;
     EPS.remember(state.stories,book,page,h.current,all[h.current].start);
     if(cast)EPS.remember(state.stories,cpKey,page,h.current+1,all[h.current].start);
     persist();
     progress.style.width='0%';highlight(h.current);h.paint();
   },{
     custom(i){const row=all[pos+i];return WB_AUDIO_BOOK.clip(sourceBook,baseLine+row.n,row.text)},
     nextIndex(i){return h.loop?i:i+1},
     prepare(i,s){
       if(!h.active())return;
       h.current=pos+i;h.hint=s;h.gap=false;h.paint();
     },
     progress(f){if(h.active())progress.style.width=(100*f).toFixed(1)+'%'},
     pauseAfter(i,ms){
       progress.style.width='100%';
       if(vxPrefs.gap){
          h.gap=true;h.paint();
          return vxPrefs.gap===1?2000:Math.min(18000,Math.max(1300,ms));
       }
       if(cast&&!h.loop)return all[pos+i].take.pause;
       return h.loop?640:all[pos+i+1]?.n===all[pos+i]?.n?300:480;
     },
     done(){
       if(!litReady()||page!==litAt||litVolume.b.id!==book||!viewport.isConnected||panel.open)return;
       const chapterEnd=litVolume.pages[page+1]?.chapter!==litCurrent().chapter;
       EPS.remember(state.stories,book,page,0,0);
       if(cast)EPS.remember(state.stories,cpKey,page+1,chapterEnd?0:1,0);
       if(through&&chapterEnd&&!h.skipped)RC.complete(lit(),book,litVolume,page,today());
       persist();
       if((!through&&!vxPrefs.keep)||chapterEnd){
         tip.textContent=L('已听完','Finished');
         if(cast&&chapterEnd)viewport.querySelector('.cp-shortcuts')?.scrollIntoView({block:'nearest'});
         return;
       }
       // Do not award reading credit for a skipped section.
       if(!h.skipped)RC.complete(lit(),book,litVolume,page,today());
       litOpen(book,page+1,null,through);
       if(litReady()&&litAt===page+1&&!panel.open)litListen($('[data-a="lit-listen"]'));
     }
   });
   if(!media.active&&h.active())clear();
 };
 h.jump(start);
}
