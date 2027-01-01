/* Listening studio. The full sentences, sense groups and focus phrases are
   independent recordings. Pauses in the study view never splice the full recording. */
const EAR=WordbayEar.lessons;
let ear={index:0,mode:'shadow',zh:false,draft:'',checked:false,shown:false,heard:false,part:-1};
const lab=()=>state.lab;
const earRate=()=>String(lab().rate)+'×';
const earNumber=i=>String(i+1).padStart(2,'0');
function labLaunch(book=false){
 const n=lab().done.length,m=lab().missed.length;
 const launch=(a,i,title,caption,style)=>button(a,'<i>'+ico(i,22)+'</i><span><b>'+title+'</b><small>'+caption+'</small></span>'+ico('ChevronRight',16),'lab-link '+style);
 return '<div class="lab-launch'+(book?' lab-book':'')+'">'+
   launch('ear-open','AudioWaveform',L('长句精听','Listen'),n?L('已练 ','Practised ')+n+L(' 句',' lines'):L('弱读连读','Linking'),'studio-listen')+
   launch('pair-open','Ear',L('一词两音','Sounds'),m?L('错音 ','Misses ')+m+L(' 句',' lines'):L('语境辨音','In context'),'studio-pair')+
   launch('ear-radio','BookHeadphones',L('随身听','Audio'),book?L('词书连播','Play books'):L('场景词书','Playlists'),'studio-list')+'</div>'+(book?'':vxLink());
}
function earOpen(i,mode='shadow',start=false){
 if(!EAR[i])return;
 media.release();
 ear={index:i,mode,zh:false,draft:'',checked:false,shown:false,heard:false,part:-1};
 if(lab().last!==i){lab().last=i;persist()}
 if(start)go('ear');else{closePanel();render(true)}
}
function earMenu(){
 const n=lab().done.length;
 const jumps=L('<div class="ear-jumps" role="group" aria-label="跳到精听主题">','<div class="ear-jumps" role="group" aria-label="Jump to a topic">')+(englishMode?englishUnits:WordbayEar.groups).map((name,i)=>button('ear-group',name,i===(ear.index>>3)?'here':'',i,L('跳到','Jump to ')+name+L('练习',' practice'))).join('')+'</div>';
 const rows=(englishMode?englishUnits:WordbayEar.groups).map((label,g)=>{
   const start=g*8;
   return '<h3 data-unit="'+g+'">'+label+L('练习 <span>',' practice <span>')+lab().done.filter(i=>i>=start&&i<start+8).length+' / 8</span></h3>'+EAR.slice(start,start+8).map((x,j)=>{
     const i=j+start,active=ear.index===i;
     const left='<i>'+earNumber(i)+'</i><span lang="en">'+txt(x.key)+'</span>';
     const tag=lab().dictated.includes(i)?L('听写通过','Passed'):lab().done.includes(i)?L('已练','Done'):active?L('当前','Here'):'';
     return button('ear-go',left+'<small>'+tag+'</small>'+ico('ChevronRight',16),'ear-row'+(active?' active':''),i,'',active?'aria-current="true"':'');
   }).join('');
 }).join('');
 sheet('ear-menu',L('精听目录','Listening lessons'),L('<div class="ear-menu"><div class="row"><b>已练 ','<div class="ear-menu"><div class="row"><b>Practised ')+n+' / '+EAR.length+L(' 句</b><span class="meta">听写通过 ',' lines</b><span class="meta">Passed ')+lab().dictated.length+L(' 句</span></div>',' lines</span></div>')+bkTrack(n,EAR.length)+jumps+rows+'</div>');
 panel.querySelector('.ear-row.active')?.scrollIntoView({block:'nearest'});
}
function earWave(i){
 const shape=vxPeak(i);
 return '<div class="ear-wave" aria-hidden="true">'+shape.bars.map(x=>'<span style="height:'+Math.max(8,x)+'%"></span>').join('')+'</div>';
}
function studioBar(title,num,items='ear-menu',label=L('目录','Contents')){
 return '<div class="ear-head">'+iconB('back','ChevronLeft',L('返回','Back'))+'<div><h1>'+title+'</h1><span>'+num+'</span></div>'+
    button(items,ico('List',18)+label,'text-btn')+'</div>';
}
function earSource(){
 const item=EAR[ear.index],deck=vxPeak(ear.index);
 return '<div class="ear-source"><div class="ear-caption">'+button('vx-open',ico('AudioLines',16)+(vxPrefs.studio?L('AI 配音','AI audio'):L('原版美音','Original'))+ico('ChevronDown',13),'vx-ear')+'<span id="ear-status" role="status">'+deck.duration.toFixed(1)+L(' 秒</span></div>',' sec</span></div>')+
 '<div class="ear-player">'+button('ear-play',ico('Play',25,2.2)+ico('Square',21,2.5),'ear-main','line',L('播放或停止完整句子','Play or stop the full sentence'))+earWave(ear.index)+'</div>'+
 '<div class="ear-options">'+button('ear-rate',ico('Gauge',17)+earRate(),'','', L('切换语速，当前 ','Playback speed · ')+earRate())+
 button('ear-loops',ico('Repeat2',17)+(lab().loops>1?lab().loops+L(' 遍','×'):L('单遍','Once')),'','', L('切换每次播放遍数，当前 ','Repetitions · ')+lab().loops+L(' 遍','×'))+
 button('ear-play',ico('Volume1',18)+L('慢听','Slow'),'','slow',L('以 0.75 倍速播放完整句子','Play the sentence at 0.75×'))+'</div></div>';
}
function earType(data=ear,line=EAR[data.index].line,mode='ear'){
 let t=data.checked?WordbayListening.check(line,data.draft):null;
 const message=t?(t.ok?L('整句写对了','Every word correct'):data.shown?L('对照原句','Original sentence'):L('对照听漏的词','Listen for these words')):L('听完后，试着写下整句。','Listen first, then type the whole sentence.');
 const result=t?'<div class="ear-report '+(t.ok?'ok':'')+'" role="status"><div class="row"><strong>'+message+'</strong><span>'+(!data.shown||data.draft.trim()?L('匹配 ','Matched ')+t.matched+' / '+t.count+L(' 词',' words'):'')+'</span></div>'+
   '<p lang="en">'+t.parts.map(([tag,k,v])=>tag==='ok'?txt(k):tag==='extra'?'<del>'+txt(v)+'</del>':tag==='miss'?'<mark>'+txt(k)+'</mark>':'<del>'+txt(v)+'</del> <mark>'+txt(k)+'</mark>').join(' ')+'</p>'+
   (!t.ok&&data.draft.trim()?L('<small>下划线标出要补上的词，删除线标出多写或写错的词。</small>','<small>Underlining shows missing words. Crossed-out words are extra or incorrect.</small>'):'')+'</div>':'';
 const draft='<label class="ear-type" for="' + mode + '-draft">'+(t?L('你的听写','Your dictation'):message)+'</label>'+
   '<textarea id="' + mode + '-draft" lang="en" maxlength="520" rows="3" spellcheck="false" autocorrect="off" autocomplete="off" autocapitalize="off" placeholder="Type what you hear…" '+(data.checked?'readonly':'')+'>'+esc(data.draft)+'</textarea>';
 return '<div class="ear-dictation">'+(data.checked&&data.shown&&!data.draft?result:draft+result)+
   (data.checked?button(mode+'-retry',ico('RotateCcw',16)+L('重新听写','Try again'),'text-btn'):'<p class="meta">'+(mode==='ear'?L('忽略大小写与句末标点。缩写请按原句拼写。','Case and final punctuation are ignored. Keep contractions as spoken.'):L('忽略大小写与句末标点。缩写、数字按原文填写。','Case and final punctuation are ignored. Use the original contractions and numbers.'))+'</p><div class="row">'+button(mode+'-show',L('看原句','Reveal'),'text-btn')+button(mode+'-check',L('核对听写','Check'),'primary tiny','','',data.draft.trim()?'':'disabled')+'</div>')+'</div>';
}
function earPage(){
 const t=ear.index,x=EAR[t],typed=ear.mode==='type',visible=!typed||ear.checked;
 const tabs=L('<div class="ear-tabs" role="group" aria-label="长句练习方式">','<div class="ear-tabs" role="group" aria-label="Listening mode">')+
   button('ear-mode',L('精听跟读','Shadow'),!typed?'active':'','shadow','',A(!typed))+button('ear-mode',L('整句听写','Dictate'),typed?'active':'','type','',A(typed))+button('rd-open',L('粘贴朗读','Read aloud'),'','',L('打开粘贴朗读','Read your own text'))+'</div>';
 const text=visible?'<div class="ear-reading"><div class="ear-focus"><span>'+x.topic+L('练习</span>',' practice</span>')+button('lex-word',ico('BookOpen',16)+txt(x.key)+ico('ChevronRight',14),'text-btn',BK.normalize(x.key),L('查看 ','See ')+x.key+L(' 的霓语双解',' in the dictionary'))+'</div>'+
   '<p lang="en">'+lexLine(x.line,x.key)+'</p>'+
   (englishMode?'':button('ear-zh',ear.zh?esc(x.zh):ico('Eye',16)+L('查看译文','Show caption'),'ear-zh'+(ear.zh?' shown':''),'','',A(ear.zh)))+'</div>':'';
 const parts=visible?L('<div class="ear-parts"><div class="row"><h2>分段跟读</h2>','<div class="ear-parts"><div class="row"><h2>Phrase by phrase</h2>')+button('ear-play',ico('ListMusic',17)+L('逐段播放','Play parts'),'text-btn','parts')+'</div>'+
   x.parts.map((part,i)=>button('ear-play','<i>'+earNumber(i)+'</i><span lang="en">'+emphasize(part,x.key)+'</span>'+ico('Volume2',18),'ear-part',String(i),L('朗读第 ','Play line ')+(i+1)+L(' 段 ',' part ')+part)).join('')+
   '<div class="ear-tip">'+ico('Lightbulb',19)+'<p>'+esc(x.note)+'</p></div>'+
   '<div class="record-area">'+recorderUI()+'</div></div>':
   '<div class="ear-parts ear-blank">'+ico('Ear',32)+L('<h2>先听，再核对</h2><p>先抓住重音，再补上轻轻带过的小词。需要时可以慢听或重复。</p></div>','<h2>Listen before checking</h2><p>Catch the stressed words, then listen for weaker ones. Slow down or repeat as needed.</p></div>');
 const last=t===EAR.length-1;
 return '<div class="studio">'+studioBar(L('长句精听','Listening'),earNumber(t)+' / '+EAR.length)+
   '<div class="ear-canvas"><section class="surface ear-lead">'+tabs+text+earSource()+(typed?earType():'')+'</section>'+
   '<section class="surface ear-detail">'+parts+'</section></div>'+
   '<div class="ear-footer">'+button('ear-prev',ico('ChevronLeft',18)+L('上一句','Previous'),'secondary','','',!t?'disabled':'')+
   button('ear-next',(lab().done.includes(t)?L('已练 · ','Done · '):'')+(last?L('查看目录','Contents'):L('下一句','Next'))+ico(last?'List':'ChevronRight',18),'primary')+'</div></div>';
}
function earTrust(index,typed=false){
 if(route!=='ear'||index!==ear.index)return;
 let changed=false;
 if(!lab().done.includes(index)){lab().done.push(index);changed=true}
 if(typed&&!lab().dictated.includes(index)){lab().dictated.push(index);changed=true}
 if(changed)persist();
}
function playCoach(k,el){
 const i=ear.index,item=EAR[i],all=k==='line'||k==='slow',group=k==='parts';
 const seq=all?[item.line]:group?item.parts:[item.parts[Number(k)]];
 if(!seq[0])return;
 const repeats=k==='slow'?1:lab().loops;
 const list=Array.from({length:repeats},()=>seq).flat();
 const bars=$$('.ear-wave span'),parts=$$('.ear-part'),info=$('#ear-status');
 const title=vxPeak(i).duration.toFixed(1)+L(' 秒',' sec');
 function progress(n){bars.forEach((el,j)=>el.classList.toggle('heard',j/bars.length<n))}
 media.play(list,el,k==='slow'?.75:lab().rate,n=>{
   parts.forEach((x,j)=>x.classList.toggle('active',n>=0&&!all&&(group?j===n%seq.length:j===Number(k))));
   if(n<0){if(info)info.textContent=title;progress(0);return}
   progress(0);
   info.textContent=(all?L('整句','Sentence'):L('第 ','No.  ')+(group?n%seq.length+1:Number(k)+1)+L(' 段',' parts'))+(repeats>1?L(' · 第 ',' · ')+(1+Math.floor(n/seq.length))+L(' 遍','×'):L(' · 播放中',' · Playing'));
 },0,'',false,{natural:true,gap:group?1050:800,progress:all?progress:null,done:()=>{
    if(route!=='ear'||i!==ear.index)return;
    if(all){ear.heard=true;earTrust(i);info.textContent=L('已听完','Finished')}
    if(group)info.textContent=L('已逐段播放','All parts played');
 }});
}
function earAction(a,p,el){
 if(a==='ear-open'){earOpen(p===''?lab().last:Number(p),'shadow',true);return}
 if(a==='ear-radio'||a.startsWith('ear-r-')){radioAction(a,p,el);return}
 if(route!=='ear')return;
 if(a==='ear-play'){playCoach(p,el);return}
 if(media.recording||media.waiting){toast(L('请先结束录音','Finish recording first'));return}
 const i=ear.index;
 switch(a){
 case 'ear-menu':earMenu();return;
 case 'ear-group':{
   const n=Number(p),line=panel.querySelector('[data-unit="'+n+'"]');
   if(line){line.scrollIntoView({block:'start'});line.nextElementSibling?.focus({preventScroll:true})}
   return;
 }
 case 'ear-go':earOpen(Number(p),ear.mode);return;
 case 'ear-prev':if(i)earOpen(i-1,ear.mode);return;
 case 'ear-next':if(i+1<EAR.length)earOpen(i+1,ear.mode);else earMenu();return;
 case 'ear-mode':
   if(p===ear.mode)return;
   media.stop();ear.mode=p;render();return;
 case 'ear-zh':ear.zh=!ear.zh;el.innerHTML=ear.zh?esc(EAR[i].zh):ico('Eye',16)+L('查看译文','Show caption');el.classList.toggle('shown',ear.zh);el.setAttribute('aria-pressed',String(ear.zh));return;
 case 'ear-rate':case 'ear-loops':changeListening(a);return;
 case 'ear-check':case 'ear-show':
   if(a==='ear-check'&&!ear.draft.trim())return;
   media.stop();ear.checked=true;ear.shown=a==='ear-show';
   if(!ear.shown&&WordbayListening.check(EAR[i].line,ear.draft).ok)earTrust(i,true);
   render();$('.ear-report')?.scrollIntoView({block:'nearest'});return;
 case 'ear-retry':
    media.stop();ear.checked=false;ear.shown=false;ear.draft='';render();$('#ear-draft')?.focus();return;
 }
}
function changeListening(k){
 media.stop();
 const which=k.endsWith('rate')?'rate':'loops',vals=which==='rate'?[1,1.15,.75,.85]:[1,2,3];
 lab()[which]=vals[(vals.indexOf(lab()[which])+1)%vals.length];persist();render();$('[data-a="'+k+'"]')?.focus({preventScroll:true});
}
document.addEventListener('input',e=>{
 if(e.target.id==='ear-draft'&&route==='ear'&&!ear.checked){
   ear.draft=e.target.value;const b=$('[data-a="ear-check"]');if(b)b.disabled=!ear.draft.trim();
 }
});
