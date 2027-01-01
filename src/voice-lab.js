/* The audition never changes the user's normal playback. Prefer a recorded
   performance when one exists, then use the selected offline voice. */
let vxSample='e01',vxBack='',vxBusy=false;
const vxRows=()=>[
  ['e01','a little'],['w2','Plan A'],['w4','read /iː/'],['w5','read /e/'],['d01-2',L('点咖啡','Coffee')],['e02',L('长句','Long line')]
];
const vxNames=()=>[
 ['Heart',L('温和女声','Warm female')],['Michael',L('沉稳男声','Deep male')],
 ['Bella',L('明亮女声','Bright female')],['Fenrir',L('轻快男声','Lively male')]
];
function vxLink(){
 return button('vx-open','<i>'+ico('AudioLines',20)+'</i><span><b>'+L('声音工作室','Voice studio')+'</b><small>'+
   L('a little 和 Plan A','a little vs. Plan A')+'</small></span><strong>AI</strong>'+ico('ChevronRight',17),'vx-link');
}
function vxSettings(from='settings'){
 return button('vx-open','<i>'+ico('AudioWaveform',21)+'</i><span><b>'+L('朗读与配音','Reading voices')+'</b><small>'+
   (vxPrefs.studio?L('优先 AI 配音','AI recordings first'):L('原版录音','Original recordings'))+' · '+
   (VX_HD.active()?vxNames()[vxStyles.indexOf(vxPrefs.style)][0]:L('本机声音','Local voice'))+'</small></span>'+ico('ChevronRight',17),'vx-link vx-setup',from);
}
function vxOption(a,on,title,help){
 return button(a,'<span><b>'+title+'</b><small>'+help+'</small></span><i aria-hidden="true"></i>','vx-opt','','','role="switch" aria-checked="'+on+'"');
}
function vxPack(){
 if(!LOCAL_READER.supported())return '<p class="vx-info">'+L('这台设备暂不支持本机合成，仍可播放预先配好的声音。','This device supports recordings but not local speech generation.')+'</p>';
 const info=HD_INDEX.bundled?L('已内置','Included'):L('已导入','Imported');
 const intro=L('为自己的文章和其余书页选择声音。英文留在本机，首次合成可能需要一点时间。','Choose a voice for your text and other pages. Generation is local and the first line can take a little longer.');
 const help=L('先保存高清朗读包，再从这里导入 .wbv 文件。也可以继续用内置轻量声音。','Choose your saved .wbv file or use the built-in compact voice.');
 const available=VX_HD.available(),on=VX_HD.active();
 return '<section class="vx-high"><div class="vx-section"><h3>'+L('全文朗读','Text to speech')+'</h3><small>'+
  (available?info+' · Kokoro 82M':wbSize(HD_INDEX.bytes))+'</small></div>'+
  (available?
   vxOption('vx-hd',on,L('高清声音','HD voices'),intro)+
   (VX_HD.failed?'<p class="vx-info">'+L('上次加载高清声音失败，现已使用轻量声音。打开开关可以重试。','The HD load failed. Using compact speech. Switch on to retry.')+'</p>':'')+
   (on?'<div class="vx-voices">'+vxStyles.map((v,i)=>{
      const [name,desc]=vxNames()[i],here=vxPrefs.style===v;
      return button('vx-style','<i>'+ico('Volume2',19)+ico('Square',15)+'</i><span><b>'+name+'</b><small>'+desc+'</small></span>'+(here?ico('Check',16):''),'vx-voice'+(here?' here':''),v,L('选择并试听 ','Select and play ')+name,A(here));
   }).join('')+'</div>':'')+
   (!HD_INDEX.bundled?button('vx-remove',ico('Trash2',15)+L('移除高清包','Remove HD pack'),'text-btn vx-remove'):''):
   '<p class="vx-info">'+help+'</p>'+button('vx-add',ico('FolderOpen',16)+L('导入高清朗读包','Import HD voice pack'),'soft-btn wide','','',vxBusy?'disabled':'')+
   '<input type="file" hidden id="vx-file" accept=".wbv,application/octet-stream">')+
   '<div class="vx-stage" id="vx-stage" role="status">'+(vxBusy?L('正在验证语音包…','Verifying pack…'):on?L('点音色即可切换并试听','Select a voice to hear it'):L('当前使用轻量声音','Using the compact voice'))+'</div></section>';
}
function vxPanel(preserve=true){
 const sample=vxById.get(vxSample)||vxById.get('e01');
 const row=vxRows().map(([key,label])=>chip('vx-sample',key,label,sample.id===key)).join('');
 const demo=(which,name)=>button('vx-demo',ico('Play',15)+ico('Square',14)+name,'vx-demo vx-'+which,which);
 const waveform=sample.bars.map(v=>'<i style="height:'+Math.max(5,v)+'%"></i>').join('');
 const prev=vxBack==='settings'?L('学习设置','Settings'):L('阅读设置','Reading settings');
 sheet('vx',L('声音工作室','Voice studio'),'<div class="vx-pane">'+
   (vxBack?button('vx-back',ico('ChevronLeft',17)+prev,'text-btn vx-return'):'')+
   '<div class="vx-tabs" role="group" aria-label="'+L('试听内容','Select a sample')+'">'+row+'</div>'+
   '<section class="vx-card"><div class="vx-tag"><b>'+ico('AudioLines',17)+(sample.kind==='dialogue'?'Qwen3-TTS':'AI · Studio')+'</b><span id="vx-status" role="status">'+sample.duration.toFixed(1)+' s</span></div>'+
   '<blockquote lang="en">'+txt(sample.text)+'</blockquote><div class="vx-bars" aria-hidden="true">'+waveform+'</div>'+
   '<div class="vx-split">'+demo('ai',L('AI 配音','AI voice'))+demo('classic',L('原版对比','Original'))+'</div></section>'+
   vxOption('vx-ai',vxPrefs.studio,L('优先播放 AI 配音','Play AI recordings first'),L('24 组对话、32 句精听、7 篇听读和 9 本原著开篇已配音。《傲慢与偏见》第一章可分角色连听。其他内容使用原版录音或本机合成。','Includes 24 dialogues, 32 listening lines, 7 stories and 9 book openings, with a full cast for chapter 1 of Pride and Prejudice. Other lines use the audio library or local speech.'))+
   vxPack()+
   '<details class="vx-about"><summary>'+L('声音来源与隐私','Voices and privacy')+'</summary><p>'+
   L('示范音由 AI 生成。场景对话使用 Qwen3-TTS，精听和书籍开篇使用 Sound 生成的语音。所有文件都在播放前制作完成。轻量声音使用 KittenTTS，高清声音使用 Kokoro。','AI recordings use Qwen3-TTS for dialogue and Sound for listening lessons and book openings. The compact and HD engines use KittenTTS and Kokoro respectively.')+
   '</p><p>'+L('声音选项自动保存在这台设备，独立于学习备份。选择系统语音后，文字可能由系统服务商处理。','Voice preferences stay on this device, separate from study backups. A system voice may send text to its provider.')+'</p></details></div>','vx-dialog',preserve);
 const input=$('#vx-file');
 if(input)input.onchange=()=>{if(input.files[0])vxInstall(input.files[0])};
}
async function vxInstall(file){
 if(vxBusy||!file)return;
 vxBusy=true;media.release();vxPanel();
 try{
    await VX_HD.install(file);
    toast(L('已保存高清声音','HD voices saved'));
 }catch(e){
    const message=e.message==='file'?L('文件不匹配，请使用霓语的完整 .wbv 包。','Choose the complete NEONLEX .wbv file.'):e.message==='secure'?L('请在安全浏览器中导入。','Import in a secure browser.'):L('保存失败，请检查浏览器存储空间。','Check available browser storage and try again.');
    toast(message);
 }finally{
    vxBusy=false;
    if(modal==='vx')vxPanel();
 }
}
function vxDemo(el,studio){
 const {text,duration}=vxById.get(vxSample),bars=$$('.vx-bars i'),status=$('#vx-status');
 const progress=f=>bars.forEach((x,i)=>x.classList.toggle('heard',i/bars.length<f));
 media.play(text,el,1,(n,mode)=>{
   progress(0);
   status.textContent=n<0?duration.toFixed(1)+' s':vxMode(mode);
 },0,'',false,{natural:true,clipOnly:true,studio,studioOnly:studio,progress,
   onFail:()=>{status.textContent=L('请联网重试或先保存发音包','Connect or save the voice pack first')}
 });
}
function vxHear(v){
 const el=$$('[data-a="vx-style"]').find(x=>x.dataset.p===v),stage=$('#vx-stage');
 const line='With a little practice, reading aloud can feel as natural as talking to a friend.';
 const show=s=>{if(stage?.isConnected)stage.textContent=s};
 show(L('正在准备试听…','Preparing…'));
 media.play(line,el,1,(i,mode)=>{
   if(i<0){show(L('点音色即可切换并试听','Select a voice to hear it'));return}
   show(mode==='hd'?line:L('高清模型加载失败，正在播放轻量声音。','HD unavailable. Playing the compact voice.'));
 },0,'',false,{local:true,natural:true,clipOnly:true,forceModel:true,
   prepare:(i,m)=>show(m),onFail:e=>show(LOCAL_READER.errorText(e))
 });
}
function vxRefresh(){
 if(route==='ear'||route==='home')render();
}
async function vxAction(a,p,el){
 if(a==='vx-open'){
   vxBack=modal==='settings'||modal==='lit-design'?modal:'';
   vxSample=route==='ear'&&ear.mode==='shadow'?'e'+earNumber(ear.index+1):'e01';
   if(!vxRows().some(([id])=>id===vxSample))vxSample='e01';
   media.stop();vxPanel(false);return;
 }
 if(a==='vx-back'){
   media.stop();if(vxBack==='settings')settingsPanel(true);else litDesign();return;
 }
 if(a==='vx-demo'){vxDemo(el,p==='ai');return}
 if(a==='vx-add'){if(!vxBusy)$('#vx-file')?.click();return}
 if(a==='vx-style'&&el.classList.contains('is-playing')){media.stop();return}
 if(a==='vx-sample'&&vxRows().some(([id])=>id===p)){
   media.stop();vxSample=p;vxPanel();
 }else if(a==='vx-ai'||a==='vx-hd'){
   media.release();
   if(a==='vx-ai')vxPrefs.studio=!vxPrefs.studio;
   else{vxPrefs.hd=!VX_HD.active();VX_HD.retry()}
   vxSave();vxPanel();vxRefresh();
 }else if(a==='vx-style'&&vxStyles.includes(p)&&VX_HD.available()){
   media.stop();vxPrefs.style=p;vxPrefs.hd=true;VX_HD.retry();vxSave();vxPanel();vxHear(p);
 }else if(a==='vx-remove'&&!HD_INDEX.bundled){
   media.stop();sheet('vx-del',L('移除高清声音？','Remove HD voices?'),'<div class="vx-pane"><p>'+L('仅移除这台设备的高清包，学习记录和其他配音会保留。','Only the local HD pack will be removed. All study data and recordings will remain.')+'</p>'+button('vx-confirm',L('确认移除','Remove pack'),'primary wide')+button('vx-cancel',L('保留','Keep'),'text-btn wide')+'</div>');
 }else if(a==='vx-cancel')vxPanel();
 else if(a==='vx-confirm'&&!HD_INDEX.bundled&&modal==='vx-del'){
   media.release();
   try{await VX_HD.remove();toast(L('高清包已移除','HD pack removed'))}
   catch{toast(L('移除失败，请重试','Unable to remove the pack. Try again.'))}
   if(modal==='vx-del')vxPanel();
 }else return;
 if(modal==='vx')$$('[data-a="'+a+'"]').find(x=>x.dataset.p===p)?.focus({preventScroll:true});
}

/* Word highlights follow the recorded MP3's approximate alignment. No hidden
   answer is revealed. A generated line retains sentence highlighting only. */
let vxCursor=null;
function vxClear(){
 if(!vxCursor)return;
 cancelAnimationFrame(vxCursor.handle);
 vxCursor.word?.classList.remove('vx-current');
 globalThis.CSS?.highlights?.delete('wordbay-cue');
 vxCursor=null;
}
function vxFollow(item,player,el){
 vxClear();
 const times=STUDIO_CUES[item?.id];
 if(!times||!player||!el||!times.length)return;
 let box=null;
 if(el.matches('[data-a="lit-listen"]'))box=$('.lit-reading');
 else if(el.matches('[data-a="ep-preview"]'))box=$('.ep-quote p');
 else if(el.matches('[data-a="ep-play"]'))box=$('.ep-playing .ep-en');
 else if(el.matches('[data-a="sl-play"]'))box=$('.sl-text');
 else if(el.matches('[data-a="ear-play"]'))box=$('.ear-reading p');
 else if(el.matches('[data-a="vx-demo"]'))box=$('.vx-card blockquote');
 else if(el.closest('.conversation'))box=el.closest('.line')?.querySelector('.spoken-line')||$('.line.active .spoken-line');
 if(!box?.isConnected||vxNorm(box.textContent)!==vxNorm(item.text))return;
 const chunks=[],walker=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);
 const token=/[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+(?:['’ʼ][A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+)*/g;
 while(walker.nextNode()){
   const text=walker.currentNode;
   for(const m of text.data.matchAll(token))chunks.push([text,m.index,m[0].length]);
 }
 if(chunks.length!==times.length)return;
 const cursor=vxCursor={handle:0,word:null,index:-1};
 function frame(){
   if(vxCursor!==cursor)return;
   if(!box.isConnected||player.ended){vxClear();return}
   const ms=player.currentTime*1000;
   let i=0;
   while(i+1<times.length&&times[i+1]<=ms)i++;
   if(i!==cursor.index){
     cursor.index=i;
     const [node,index,size]=chunks[i];
     cursor.word?.classList.remove('vx-current');
     if(globalThis.CSS?.highlights&&typeof Highlight==='function'){
        const r=new Range();r.setStart(node,index);r.setEnd(node,index+size);
        CSS.highlights.set('wordbay-cue',new Highlight(r));
     }else{
        cursor.word=node.parentElement?.closest('.lit-token,.lx-token,.ep-token,em');
        cursor.word?.classList.add('vx-current');
     }
     const container=box.closest('#lit-viewport,.ep-lines');
     if(container){
        const r=node.parentElement.getBoundingClientRect(),edge=container.getBoundingClientRect();
        const margin=container.id==='lit-viewport'?48:3;
        if(r.bottom>edge.bottom-4||r.top<edge.top+margin)container.scrollTop+=r.top-edge.top-margin-12;
     }
   }
   if(!player.paused)cursor.handle=requestAnimationFrame(frame);
 }
 frame();
 return frame;
}
