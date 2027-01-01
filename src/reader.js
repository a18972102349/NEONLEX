/* Shared by dictionary search and the scene notebook. A pasted paragraph stays
   in this view. Captions are only shown for recognised local recordings. */
const phrasePool=TALK.filter(w=>w.key.includes(' '));
const isPassage=q=>typeof q==='string'&&q.length<=380&&/[a-z]['’a-z\u2010\u2011-]*[,.?!]?\s+(?:[“‘"']?[a-z])/i.test(q)&&!/[<>{}|\u4e00-\u9fff]/.test(q);
function passageKey(q){return WordbayVoice.key(q).replace(/[.?!]+$/,'')}
let captionIndex;
function lookupCaption(text){
 if(!captionIndex){
   const map=new Map();
   const put=(line,zh,k='',coach=-1)=>{
     if(!line||!zh)return;
     const key=passageKey(line);
     if(!map.has(key))map.set(key,{line,zh,k,coach});
   };
   EAR.forEach((x,i)=>put(x.line,x.zh,lexNormalize(x.key),i));
   for(const w of TALK){put(w.en,w.zh,w.key);put(w.ex,w.tr,w.key)}
   for(const x of SCENES){
     for(const [en,zh] of x.dialogue)put(en,zh);
     put(x.model,x.translation);
   }
   for(const w of BASE){
     put(w.ex,w.tr);
     for(const x of [w,w.transfer,w.checkpoint])if(x?.gap)put(x.gap.replace('_',w.en),x.gtr);
   }
   for(const w of BK.entries){
     put(w.ex,w.tr,w.key);put(w.pair?.en,w.pair?.zh,w.key);
     for(const x of w.hearing?.examples||[])put(x.en,x.zh,w.key);
     put(w.usage?.en,w.usage?.zh,w.key);
   }
   for(const x of sentenceBank().sentences)put(x.en,x.zh);
   captionIndex=map;
 }
 return captionIndex.get(passageKey(text));
}
function passagePhrases(text){
 const q=WordbayVoice.key(text);
 const list=[];
 for(const w of phrasePool){
   for(let at=q.indexOf(w.key);at>=0;at=q.indexOf(w.key,at+1)){
     if(/[a-z'-]/.test(q[at-1]||'')||/[a-z'-]/.test(q[at+w.key.length]||''))continue;
     list.push([at,w]);break;
   }
 }
 return list.sort((a,b)=>a[0]-b[0]||a[1].key.length-b[1].key.length).map(row=>row[1]).slice(0,5);
}
function passageModel(input){
 const raw=WordbayVoice.printable(input);
 const text=raw.replace(/\ba litte\b/gi,m=>m[0]+' little');
 const rows=VOICE.script(text).filter(row=>/[a-z0-9]/i.test(row.text));
 for(const x of rows){
   const hit=x.clip&&lookupCaption(x.clip);
   if(hit){x.caption=hit.zh;x.target=hit.k;x.coach=hit.coach}
 }
 return {text,rows,corrected:text!==raw,known:rows.filter(x=>x.clip).length};
}
// Tuning is local to the current input, down to a single occurrence of a word.
// An embedded course recording is always played intact.
function passageTuners(rows){
 const fields=[],terms=new Set();
 rows.forEach((line,i)=>{
   if(line.clip)return;
   let words;
   try{words=WordbayProsody.tokens(line.text)}catch{return}
   words.forEach(({word,k},j)=>{
     if(!BK.valid(k)||!BK.index[k].hearing||/^(?:the|an|of|to|from|for|and)$/.test(k))return;
     const w=BK.index[k],label=words.slice(Math.max(0,j-2),j).map(t=>t.word).join(' '),tail=words.slice(j+1,j+3).map(t=>t.word).join(' ');
     const before=j>2?'… ':'',after=j+3<words.length?' …':'';
     const text=before+(label?label+' ':'')+word+(tail?' '+tail:'')+after;
     const options=w.hearing.examples.map((x,n)=>'<option value="'+n+'">'+esc(x.label)+' /'+esc(x.sound)+'/</option>').join('');
     fields.push('<label class="lx-tune-row"><span lang="en">'+before+(label?txt(label)+' ':'')+'<b>'+txt(word)+'</b>'+(tail?' '+txt(tail):'')+after+'</span>'+
       '<span class="select-box"><select class="lx-pron" data-at="'+j+'" data-line="'+i+'" data-term="'+esc(k)+L('" aria-label="第 ','" aria-label="No.  ')+(i+1)+L(' 句中 ',' · ')+esc(text)+L(' 的读音"><option value="">按语境</option>',' sound"><option value="">Automatic</option>')+options+'</select>'+ico('ChevronDown',14)+'</span></label>');
     terms.add(k);
   });
 });
 if(!fields.length)return '';
 return '<details class="lx-tune"><summary>'+ico('SlidersHorizontal',16)+L('<b>选择读音</b><small lang="en">','<b>Pronunciation</b><small lang="en">')+txt([...terms].slice(0,3).join(' · '))+(terms.size>3?' …':'')+'</small>'+ico('ChevronDown',16)+'</summary>'+
  fields.join('')+L('<p>仅调整本次本机合成。改动后点上方按钮重听。</p></details>','<p>These choices affect local synthesis for this text only. Tap play to hear the change.</p></details>');
}
function readChoices(box){
 const result={};
 for(const input of box.querySelectorAll('.lx-pron')){
    const {line,at,term}=input.dataset;
    if(!input.value||!BK.valid(term))continue;
    const read=BK.index[term].hearing?.examples[Number(input.value)];
    if(!read)continue;
    if(!result[line])result[line]={};
    result[line][at]={term,sound:read.sound};
 }
 return result;
}
document.addEventListener('change',e=>{
 const t=e.target;
 if(!t.matches('.lx-pron'))return;
 media.stop();
 const box=t.closest('.lx-reader'),hint=box.querySelector('.lx-reader-info');
 const count=box.querySelectorAll('.lx-pron');
 const n=Array.from(count).filter(x=>x.value).length;
 t.classList.toggle('adjusted',!!t.value);
 hint.textContent=n?L('已指定 ','Changed ')+n+L(' 处读音，点「本机合成」重听。',' sounds. Play on-device audio again.'):L('已恢复按语境朗读。','Automatic pronunciation restored.');
});
function passageBox(query,hidden=false,studio=false){
 if(!studio&&!isPassage(query))return '';
 const {text,rows,corrected,known}=passageModel(query);
 const key=passageKey(text),exact=talkIndex.has(key)||talkIndex.has(lexNormalize(text));
 if(!rows.length||!studio&&exact&&(!corrected||key==='a little'))return '';
 const clause=rows.some(x=>x.segment);
 const parts=passagePhrases(text).filter(w=>w.key!==key);
 const multi=rows.length>1,whole=known===rows.length;
 const weak=/\ba little\b/i.test(text);
 const letter=/\b(?:plan|grade|letter|group|option|team|class|vitamin|an) a\b(?! (?:little|few)\b)/i.test(text)&&/\bA\b/.test(text);
 const samples=parts.map(w=>'<div>'+button('lex-word','<b lang="en">'+txt(w.en)+'</b>'+
   (hidden?'':'<span>'+esc(gloss(w))+'</span>'),'lx-snippet',w.key)+
   audioB(w.en,'subtle',L('听表达 ','Play phrase ')+w.en)+'</div>').join('');
 const note=weak?(letter?L('字母 A 读 /eɪ/，a little 里的冠词轻读 /ə/。连起来听，重音落在 little 的第一音节。','The letter A is /eɪ/. In a little the article is /ə/. Stress the first syllable of little.'):L('冠词 a 通常轻读 /ə/，和 little 连起来。重音在 little 的第一音节。','Link the weak article /ə/ to little. Stress the first syllable of little.')):'';
 const single=rows.length===1?rows[0]:null;
 const coach=single?.coach>=0?single.coach:-1;
 const tap=coach>=0?button('ear-open',L('分段跟读','Phrase by phrase')+ico('ChevronRight',15),'text-btn',coach):'';
 const local=!whole&&LOCAL_READER.supported();
 const primary=local?'lex-local':'lex-speak';
 const controls=button(primary,ico('Volume2',18)+(whole?(multi?L('连续听','Play all'):L('听原句','Listen')):local?L('本机合成','On-device voice'):known?L('逐句朗读','Read aloud'):L('用设备朗读','Device voice')),'soft-btn tiny',text,local?L('在本机合成并朗读完整内容','Read the full text on this device'):L('朗读完整内容','Play full text'))+
   button(local?'lex-local-slow':'lex-slow',ico('Gauge',17)+L('慢听','Slow'),'text-btn',text,L('以 0.75 倍速朗读','Play at 0.75×'))+tap+
   (local?button('lex-speak',L('设备语音','Device voice'),'text-btn lx-system',text,L('用设备声音朗读，部分声音需联网','Use a system voice. Some voices need a connection.')):'');
 const name=whole?L('自然美音','US English'):local?L('本机朗读','On device'):known?L('自然美音与设备语音','US English and device audio'):L('设备语音','Device voice');
 const content=rows.map((x,i)=>{
   const mark=/\ba little\b/i.test(x.text)?'a little':x.target;
   const listen=multi?button(x.clip?'lex-speak':primary,ico('Volume2',19),'icon-btn sound subtle lx-one-sound',x.text,L('朗读第 ','Play line ')+(i+1)+L(' 句',' lines'),'data-single="'+i+'"'):'';
   return '<div class="lx-sentence">'+listen+'<p class="lx-passage" lang="en">'+lexLine(x.text,mark||'',true)+'</p>'+
    (!englishMode&&!hidden&&x.caption?'<p class="lx-caption">'+esc(x.caption)+'</p>':'')+'</div>';
 }).join('');
 return '<section class="surface lx-reader'+(multi?' lx-multi':'')+'"><div class="row"><h3>'+ico('TextQuote',17)+(clause?L('分段精听','By phrase'):multi?L('逐句精听','By sentence'):L('整句查词','Sentence lookup'))+'</h3><span>'+name+'</span></div>'+
  (corrected?L('<p class="lx-rewrite">建议拼写 <b lang="en">a little</b>，下方按建议朗读</p>','<p class="lx-rewrite">Suggested spelling · <b lang="en">a little</b>. Playback follows this suggestion.</p>'):'')+
  content+'<div class="lx-listen">'+controls+'</div>'+
  '<p class="lx-reader-info" role="status">'+(whole?(multi?L('共 ','Total · ')+rows.length+(clause?L(' 段，长句已按意群分开。',' parts. Long sentences are split into phrases.'):L(' 句。单独点喇叭可以重听一句。',' sentences. Replay one at a time with the speaker.')):L('轻点句中单词查义。','Tap a word to look it up.')):local?((window.WordbayOffline?L('本机语音约 ','Local voice · about ')+Math.ceil(LOCAL_READER.size/1e6)+L(' MB，可在设置里保存。',' MB. Save it in Settings. '):L('首次合成需要一点时间。','The first reading may take a moment. '))+L('文字留在本机，点单词查义。设备语音可能需联网。','On-device synthesis keeps text local. Tap words for definitions. System voices may need a connection.')):L('轻点单词查义。未收录的句子由设备朗读，有些系统声音需要联网。','Tap a word for its meaning. Your device reads unrecorded lines. Some voices need a connection.'))+'</p>'+
  (local?passageTuners(rows):'')+
  (samples?'<div class="lx-snippets">'+samples+'</div>':'')+
  (note?'<div class="note lx-note">'+ico('Lightbulb',17)+'<div>'+note+'</div></div>':'')+
  (single?.target&&!exact&&localKey(single.target)&&coach<0?button('lex-word',ico('BookA',17)+L('查看 ','See ')+txt(localKey(single.target).en)+L(' 的用法',' in context')+ico('ChevronRight',15),'text-btn lx-reader-entry',single.target):'')+'</section>';
}
function speakPassage(text,el,slow,local=false,onComplete=null){
 const box=el.closest('.lx-reader'),tip=box.querySelector('.lx-reader-info');
 const view=Array.from(box.querySelectorAll('.lx-sentence'));
 const solo=el.hasAttribute('data-single')?Number(el.dataset.single):-1;
 const {rows,known}=passageModel(text),clip=known===rows.length;
 const label=clip?L('自然美音','US English'):local?L('本机朗读','On device'):known?L('逐句朗读','Read aloud'):L('设备语音','Device voice');
 const edits=local?readChoices(box):{};
 const note=box.hasAttribute('data-blind')?L('可以慢听或重听。','Slow down or replay.'):L('轻点句中单词查义。','Tap a word to look it up.');
 const studio=route==='reader',bar=box.querySelector('.rd-bar');
 let scrolled=-1,supplemented=false;
 function mark(i,words){
   const pos=i<0?-1:solo>=0?solo:i;
   if(pos>=0)box.dataset.cursor=pos;
   for(const [j,line] of view.entries())line.classList.toggle('reading',j===pos);
   const count=view.length>1?L('第 ','No.  ')+(pos+1)+' / '+view.length+L(' 句 · ',' sentences · '):'';
   tip.textContent=i<0?note:count+words;
   if(studio&&bar&&i>=0&&view.length>1&&scrolled!==pos&&view[pos]){
     scrolled=pos;
     const rect=view[pos].getBoundingClientRect(),top=bar.offsetHeight+26;
     if(rect.top<top||rect.bottom>window.innerHeight-22)window.scrollBy({top:rect.top-top,behavior:'instant'});
   }
   if(el.classList.contains('lx-one-sound'))return;
   if(i>=0&&!el.dataset.restore){
     el.dataset.restore=el.innerHTML;
     el.dataset.caption=el.getAttribute('aria-label')||'';
     el.innerHTML=ico('Square',16)+L('停止','Stop');
     el.setAttribute('aria-label',L('停止朗读','Stop playback'));
   }else if(i<0&&el.dataset.restore){
     el.innerHTML=el.dataset.restore;delete el.dataset.restore;
     el.setAttribute('aria-label',el.dataset.caption);delete el.dataset.caption;
   }
 }
 media.play(rows.map(x=>x.text),el,slow?.75:state.prefs.rate,(i,mode)=>{
   mark(i,vxMode(mode)+L(' · 正在朗读',' · Playing'));
 },0,clip||local?'':state.prefs.voice,false,{local,natural:true,clipOnly:clip||local,gap:510,pronunciation:i=>edits[solo>=0?solo:i],
   prepare(i,step){mark(i,step+L('，再点一次可停止。','. Tap again to stop.'))},
   supplement:clip||local?()=>{supplemented=true}:null,
   done(){tip.textContent=(supplemented?L('本机合成补读','Local voice'):label)+L(' · 已读完',' · Finished');onComplete?.()},
   onFail(error){
    tip.textContent=local||supplemented?LOCAL_READER.errorText(error):clip?L('示范音暂不可用。请联网后重试，或在设置保存发音包。','Audio unavailable. Reconnect or save the audio in Settings.'):L('无法使用设备语音。请检查系统英文语音或切换声音。','Device voice unavailable. Check your English voices or choose a different one.');
 }});
}
document.addEventListener('input',e=>{
 if(e.target.id==='bk-search'||e.target.id==='search'){
   if(document.querySelector('.lx-reader .is-playing'))media.stop();
 }
},true);

// A personal text remains in this textarea and the ephemeral player. No
// search history, browser storage or course statistics receive pasted content.
const readerLimit=2400;
function readerPage(){
 return '<div class="studio rd-studio"><div class="ear-head">'+iconB('back','ChevronLeft',L('返回','Back'))+
   L('<div><h1>粘贴朗读</h1></div><div id="rd-switch">','<div><h1>Read aloud</h1></div><div id="rd-switch">')+button('rd-clear',ico('X',16)+L('清空','Clear'),'text-btn')+'</div></div>'+
   L('<div id="rd-editor"><section class="surface rd-panel"><div class="row"><label for="rd-input">输入英文</label>','<div id="rd-editor"><section class="surface rd-panel"><div class="row"><label for="rd-input">Enter English</label>')+
   button('rd-demo',ico('TextQuote',16)+L('试试例文','Try a sample'),'text-btn')+'</div>'+
   '<textarea id="rd-input" lang="en" rows="7" autocomplete="off" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Paste a sentence or paragraph here…"></textarea>'+
   L('<div class="row rd-metric"><span>整段播放 · 逐句重听 · 点词查义</span><span id="rd-size">0 / 2400</span></div>','<div class="row rd-metric"><span>Play a passage, repeat lines and look up words</span><span id="rd-size">0 / 2400</span></div>')+
   '<p id="rd-warn" role="alert"></p>'+
   button('rd-go',ico('AudioLines',19)+L('进入精听','Start listening'),'primary wide','','','disabled')+'</section>'+
   '<div class="note rd-note">'+ico('Info',18)+L('<div>本机合成时，文字留在设备上。退出此页后，霓语不会保存原文。选用设备语音时，系统可能需要联网。</div></div></div>','<div>On-device synthesis keeps text here. This page forgets your passage when you leave. Some system voices require a connection.</div></div></div>')+
   '<div id="rd-preview"></div></div>';
}
function rdMeasure(check=false){
 const field=$('#rd-input');if(!field)return;
 const s=field.value.trim(),total=field.value.length;
 const problem=total>readerLimit?L('超过 ','Over ')+(total-readerLimit)+L(' 个字符。请分成两段，不会截掉结尾。',' characters. Please split the text so the ending is kept.'):
    !/[a-z]/i.test(s)?L('请输入英文句子。','Enter an English sentence.'):/[<>{}|\u3400-\u9fff]/.test(s)?L('请只贴英文正文，去掉中文、竖线或代码符号。','Paste plain English text without vertical bars or code.'):
    /\S{381}/.test(s)?L('单个词过长，请检查空格。','Check the spaces around long words.'):'';
 $('#rd-size').textContent=total+' / '+readerLimit;
 $('#rd-warn').textContent=check||total>readerLimit?problem:'';
 $('[data-a="rd-go"]').disabled=!s||total>readerLimit;
 return !problem;
}
function rdStart(value=''){
 if(route!=='reader')go('reader');
 const field=$('#rd-input');field.value=value;
 rdMeasure();
 if(!value)field.focus({preventScroll:true});
}
function rdAction(a,param,el){
 if(a.startsWith('rd-pr-')){rdPracticeAction(a,param,el);return}
 if(a==='rd-open'){rdStart();return}
 if(route!=='reader')return;
 const field=$('#rd-input'),out=$('#rd-preview'),input=$('#rd-editor'),toggle=$('#rd-switch');
 if(a==='rd-edit'){
    media.stop();out.innerHTML='';input.hidden=false;
    toggle.innerHTML=button('rd-clear',ico('X',16)+L('清空','Clear'),'text-btn');
    window.scrollTo(0,0);field.focus({preventScroll:true});rdMeasure();return;
 }
 if(a==='rd-clear'){field.value='';rdMeasure();field.focus();return}
 if(a==='rd-demo'){
   field.value=[EAR[0].line,EAR[31].line].join('\n');rdMeasure();return;
 }
 if(a!=='rd-go'||!rdMeasure(true))return;
 const v=passageBox(field.value.trim(),false,true);if(!v)return;
 input.hidden=true;out.innerHTML=v;
 toggle.innerHTML=rdBarActions();
 const box=out.querySelector('.lx-reader'),row=box.querySelector('.lx-sentence');
 const bar=document.createElement('div');bar.className='rd-bar';
 bar.append(box.querySelector('.lx-listen'),box.querySelector('.lx-reader-info'));
 box.insertBefore(bar,row);
 window.scrollTo(0,0);bar.querySelector('button')?.focus({preventScroll:true});
}
document.addEventListener('input',e=>{if(e.target.id==='rd-input')rdMeasure()});
// Only a paste initiated inside one of the two search fields can open the
// long reader. Never request system clipboard access.
document.addEventListener('paste',e=>{
 const field=e.target;
 if(e.defaultPrevented||!['search','bk-search'].includes(field.id))return;
 const raw=e.clipboardData?.getData('text/plain');if(!raw)return;
 const text=field.value.slice(0,field.selectionStart)+raw+field.value.slice(field.selectionEnd);
 if(text.length<=380||!/[a-z]/i.test(text))return;
 e.preventDefault();rdStart(text);
});
/* A pasted passage has no entry in the study ledger. Keep practice state
   attached to this preview so navigating away also discards every draft. */
function rdBarActions(){
 return button('rd-pr-start',ico('Mic',17)+L('逐句练习','Sentence practice'),'text-btn')+
    button('rd-edit',ico('PenLine',16)+L('编辑','Edit'),'text-btn');
}
function rdStartPractice(){
 const out=$('#rd-preview'),source=out?.querySelector('.lx-reader');
 if(!source||$('#rd-practice'))return;
 const {rows}=passageModel($('#rd-input').value.trim());
 if(!rows.length)return;
 media.stop();
 const panel=document.createElement('div');panel.id='rd-practice';
 const i=Math.min(rows.length-1,Number(source.dataset.cursor)||0);
 // Keep the highlighter and the pronunciation overrides in the full view.
 panel.lesson={rows,cursor:i,source,drafts:new Map(),mode:'speak'};
 out.hidden=true;out.after(panel);
 $('#rd-switch').innerHTML=button('rd-pr-exit',ico('BookOpen',17)+L('看全文','Full text'),'text-btn');
 $('.rd-studio .ear-head h1').textContent=L('逐句练习','Sentence practice');
 rdDraw(panel,true);
}
function rdBackToText(){
 const panel=$('#rd-practice');if(!panel)return false;
 const {source,cursor}=panel.lesson;
 if(media.waiting||media.recording)media.release();else media.discard();
 panel.remove();source.dataset.cursor=cursor;
 $('#rd-preview').hidden=false;$('#rd-switch').innerHTML=rdBarActions();
 $('.rd-studio .ear-head h1').textContent=L('粘贴朗读','Read aloud');
 const head=source.querySelector('.lx-reader-info');
 head.textContent=L('已回到第 ','Returned to line ')+(cursor+1)+L(' 句。点喇叭可以重听。','. Tap the speaker to replay.');
 const line=source.querySelectorAll('.lx-sentence')[cursor];
 if(line){
    line.scrollIntoView({block:'center',behavior:'instant'});
    (line.querySelector('button.lx-one-sound')||source.querySelector('.lx-listen button'))?.focus({preventScroll:true});
 }
 return true;
}
function rdPracticeChoices(panel){
 const {source,cursor}=panel.lesson;
 for(const input of panel.querySelectorAll('.lx-pron')){
   const old=source.querySelector('.lx-pron[data-line="'+cursor+'"][data-at="'+input.dataset.at+'"]');
   if(!old||input.dataset.term!==old.dataset.term)continue;
   input.setAttribute('aria-label',old.getAttribute('aria-label'));
   input.value=old.value;input.classList.toggle('adjusted',!!old.value);
   input.addEventListener('change',()=>{old.value=input.value;old.classList.toggle('adjusted',!!old.value)});
 }
}
function rdPhrases(panel,x){
 const lesson=x.clip&&EAR.find(row=>VOICE.recording(row.line)===x.clip);
 const builtin=!!lesson;
 const spans=lesson?lesson.parts.map(text=>({text})):LOCAL_READER.supported()?WordbayProsody.groups(x.text):[];
 if(spans.length<2)return '';
 panel.lesson.phrases={spans,builtin};
 const speed=panel.lesson.slow||false;
 const intro=builtin?L('课程示范音，点任一段重听。','Recorded example. Tap a phrase to hear it again.'):L('本机按整句读音分段合成，点任一段重听。','Phrasing is based on the full sentence. Tap to replay.');
 const html=spans.map((q,j)=>button('rd-pr-part','<i>'+earNumber(j)+'</i><span lang="en">'+
  emphasize(q.text,/\ba little\b/i.test(q.text)?'a little':lesson?.key||'')+'</span>'+ico('Volume2',18),
  'ear-part',j,L('播放或停止第 ','Play or stop part ')+(j+1)+L(' 段 ',' part ')+q.text)).join('');
 return '<details class="rd-phrases"><summary>'+ico('AudioLines',18)+L('<b>分段跟读</b><span>','<b>Phrase by phrase</b><span>')+(builtin?L('原句','Original'):L('自动','Auto'))+' · '+spans.length+L(' 段</span>',' parts</span>')+ico('ChevronDown',16)+'</summary>'+
   '<div class="rd-phrase-bar">'+button('rd-pr-chain',ico('Play',15)+L('逐段跟读','Shadow phrases'),'soft-btn tiny','',L('逐段播放，每段后留时间跟读','Play each phrase with a pause to repeat'))+
    button('rd-pr-pace',ico('Gauge',16)+L('0.75× 慢听','Slow 0.75×'),'text-btn','',L('分段跟读慢速','Slow shadowing'),A(speed))+'</div>'+
   '<p class="rd-phrase-status" role="status">'+intro+'</p>'+html+'</details>';
}
function rdPlayPhrases(panel,el,param){
 const {phrases,rows,cursor,slow}=panel.lesson;if(!phrases)return;
 const {spans,builtin}=phrases;
 const box=panel.querySelector('.rd-phrases');if(!box?.open)return;
 const all=el.dataset.a==='rd-pr-chain',j=Number(param),chosen=all?spans:[spans[j]];
 if(!chosen[0])return;
 const full=rows[cursor].text,edits=readChoices(panel)[0]||{};
 const tip=box.querySelector('.rd-phrase-status'),buttons=Array.from(box.querySelectorAll('.ear-part'));
 const label=n=>L('第 ','No.  ')+(all?n+1:j+1)+' / '+spans.length+L(' 段',' parts');
 const reset=()=>{
   for(const b of buttons)b.classList.remove('active','echo');
   if(all){el.innerHTML=ico('Play',15)+L('逐段跟读','Shadow phrases');el.setAttribute('aria-label',L('逐段播放，每段后留时间跟读','Play each phrase with a pause to repeat'))}
 };
 function mark(i,echo=false){
   if(i<0){reset();tip.textContent=L('点任一段重听，或再跟读一次。','Tap any phrase to replay or repeat it again.');return}
   if(all){
     el.innerHTML=ico('Square',15)+L('停止','Stop');
     el.setAttribute('aria-label',L('停止逐段跟读','Stop shadowing'));
   }
   buttons.forEach((b,k)=>{
     const on=k===(all?i:j);
     b.classList.toggle('active',on);b.classList.toggle('echo',on&&echo);
   });
 }
 function play(i){
   mark(i);if(i<0)return;
   tip.textContent=label(i)+L(' · 正在朗读',' · Playing');
   if(all){
     const b=buttons[i],rect=b.getBoundingClientRect();
     if(rect.bottom>innerHeight-22||rect.top<75)b.scrollIntoView({block:'center',behavior:'instant'});
   }
 }
 media.play(chosen.map(t=>t.text),el,slow?.75:state.prefs.rate,play,0,'',false,{
   local:!builtin,clipOnly:true,natural:true,
   ranges:builtin?null:chosen,sourceText:full,pronunciation:()=>edits,
   prepare(i,step){mark(i);tip.textContent=label(i)+' · '+step},
   pauseAfter(i,elapsed){
     const ms=Math.max(1300,Math.min(8500,Math.round(elapsed)+520));
     mark(i,true);tip.textContent=label(i)+L(' · 轮到你了，约 ',' · Your turn, about ')+Math.round(ms/1000)+L(' 秒',' sec');
     return ms;
   },
   done(){tip.textContent=all?L('跟读最后一段，再试着连起来说。','Repeat the last part, then say it all together.'):L('可以跟着说一遍，再点同一段重听。','Repeat it aloud. Tap the same phrase to replay.')},
   onFail(error){
     tip.textContent=builtin?L('这段示范音暂不可用。请联网后重试，或保存精听发音包。','Audio unavailable. Reconnect or save the listening pack.'):LOCAL_READER.errorText(error);
   }
 });
}
function rdDraw(panel,top=false){
 const {rows,cursor:i,mode,drafts}=panel.lesson,x=rows[i],typing=mode==='type',total=rows.length;
 if(!drafts.has(i))drafts.set(i,{checked:false,shown:false,draft:''});
 const d=drafts.get(i),hidden=typing&&!d.checked,last=i===total-1;
 // Use a real single-sentence player, including model choices and the
 // same fallback behavior as the full reader. No text in the blind view.
 panel.innerHTML=passageBox(x.text,false,true);
 const box=panel.querySelector('.lx-reader'),line=box.querySelector('.lx-sentence');
 box.classList.add('rd-stage');
 const nav=total===1?L('<span>第 1 / 1 句</span>','<span>1 / 1</span>'):L('<span class="select-box"><select data-rd-jump aria-label="跳到指定句子">','<span class="select-box"><select data-rd-jump aria-label="Jump to a line">')+
   rows.map((v,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+L('>第 ','>No.  ')+(j+1)+' / '+total+L(' 句</option>',' lines</option>')).join('')+'</select>'+ico('ChevronDown',16)+'</span>';
 const row=box.querySelector('.row'),voice=row.querySelector('span');
 row.innerHTML=nav;row.append(voice);
 row.insertAdjacentHTML('afterend',L('<div class="ear-tabs" role="group" aria-label="逐句练习方式">','<div class="ear-tabs" role="group" aria-label="Sentence practice mode">')+
   button('rd-pr-mode',ico('Mic',16)+L('跟读','Speak'),!typing?'active':'','speak','',A(!typing))+
   button('rd-pr-mode',ico('PenLine',16)+L('听写','Listen'),typing?'active':'','type','',A(typing))+'</div>');
 for(const item of box.querySelectorAll('.lx-snippets,.lx-note,.lx-reader-entry,[data-a="ear-open"]'))item.remove();
 const tip=box.querySelector('.lx-reader-info'),controls=box.querySelector('.lx-listen');
 if(hidden){
   line.remove();box.setAttribute('data-blind','');
   controls.insertAdjacentHTML('beforebegin','<div class="rd-blank">'+ico('Ear',20)+L('先听一遍，试着抓住重音</div>','Listen for the stressed words</div>'));
   const custom=box.querySelector('.lx-tune');if(custom)custom.hidden=true;
 }
 rdPracticeChoices(panel);
 tip.textContent=(x.clip?'':LOCAL_READER.supported()?L('本机合成不上传原文。','On-device synthesis keeps the text local. '):L('设备语音可能需联网。','System voices may need a connection. '))+
    (hidden?L('可以慢听或重听。','Slow down or replay.'):L('点句中单词可查义。','Tap a word to look it up.'));
 if(typing){
   tip.insertAdjacentHTML('afterend',earType(d,x.text,'rd-pr'));
 }else{
   box.insertAdjacentHTML('beforeend',rdPhrases(panel,x)+'<div class="record-area">'+recorderUI()+'</div>');
   const section=box.querySelector('.rd-phrases');
   section?.addEventListener('toggle',()=>{
      if(!section.open&&section.querySelector('.is-playing'))media.stop();
   });
 }
 const hint=typing?L('只核对这一句，听写结果不会计入课程成绩。','Checks just this line. Course scores stay the same.'):L('录好后，连听示范和自己的声音。','Record yourself, then compare with the example.');
 panel.insertAdjacentHTML('beforeend','<div class="ear-footer">'+
  button('rd-pr-prev',ico('ChevronLeft',18)+L('上一句','Previous'),'secondary','','',!i?'disabled':'')+
  button(last?'rd-pr-exit':'rd-pr-next',last?L('回到全文','Full text'):L('下一句','Next')+ico('ChevronRight',18),'primary')+'</div>'+
  '<p class="meta rd-help">'+hint+'</p>');
 if(top){
    window.scrollTo(0,0);
    box.querySelector('.ear-tabs button.active')?.focus({preventScroll:true});
 }
}
function rdMove(panel,i){
 const r=panel.lesson;if(!r.rows[i]||r.cursor===i)return;
 if(media.recording||media.waiting){
   const select=panel.querySelector('[data-rd-jump]');if(select)select.value=String(r.cursor);
   toast(L('请先结束录音','Finish recording first'));return;
 }
 media.discard();r.cursor=i;rdDraw(panel,true);
}
function rdPracticeAction(a,param,el){
 if(route!=='reader')return;
 if(a==='rd-pr-start'){rdStartPractice();return}
 const panel=$('#rd-practice');if(!panel)return;
 if(a==='rd-pr-exit'){rdBackToText();return}
 if(media.waiting||media.recording){toast(L('请先结束录音','Finish recording first'));return}
 const r=panel.lesson,i=r.cursor,d=r.drafts.get(i);
 if(a==='rd-pr-next'||a==='rd-pr-prev'){rdMove(panel,i+(a==='rd-pr-next'?1:-1));return}
 if(a==='rd-pr-mode'){
   if(r.mode===param)return;
   media.stop();r.mode=param;rdDraw(panel,true);return;
 }
 if(r.mode==='speak'&&(a==='rd-pr-chain'||a==='rd-pr-part')){rdPlayPhrases(panel,el,param);return}
 if(a==='rd-pr-pace'){
   media.stop();r.slow=!r.slow;el.setAttribute('aria-pressed',String(r.slow));
   const tip=panel.querySelector('.rd-phrase-status');
   if(tip)tip.textContent=r.slow?L('分段播放已设为 0.75 倍速。','Phrase speed set to 0.75×.'):L('已恢复到你的常用语速。','Usual speed restored.');return;
 }
 if(a==='rd-pr-compare'&&media.hasClip){
   const {text,clip}=r.rows[i];
   speakPassage(text,el,false,!clip&&LOCAL_READER.supported(),()=>{
     if(!el.isConnected||!media.hasClip)return;
     const tip=panel.querySelector('.lx-reader-info'),label=el.innerHTML;
     el.innerHTML=ico('Square',17)+L('停止回听','Stop playback');tip.textContent=L('正在回听你的录音','Playing your recording');
     media.replay(el,()=>{el.innerHTML=label;tip.textContent=L('留意重音、停顿和轻读的小词。','Listen for stress, pauses and weak forms.')});
   });return;
 }
 if(r.mode!=='type')return;
 if(a==='rd-pr-retry'){
   media.stop();d.checked=false;d.shown=false;d.draft='';rdDraw(panel);$('#rd-pr-draft')?.focus();return;
 }
 if(a==='rd-pr-show'||a==='rd-pr-check'){
   if(a==='rd-pr-check'&&!d.draft.trim())return;
   media.stop();d.checked=true;d.shown=a==='rd-pr-show';rdDraw(panel);
   panel.querySelector('.ear-report')?.scrollIntoView({block:'nearest'});
 }
}
document.addEventListener('change',e=>{
 if(!e.target.matches('select[data-rd-jump]'))return;
 const panel=e.target.closest('#rd-practice');
 if(panel)rdMove(panel,Number(e.target.value));
});
document.addEventListener('input',e=>{
 if(e.target.id!=='rd-pr-draft')return;
 const panel=e.target.closest('#rd-practice');if(!panel)return;
 const r=panel.lesson,d=r.drafts.get(r.cursor);
 if(!d||d.checked)return;
 d.draft=e.target.value;panel.querySelector('[data-a=rd-pr-check]').disabled=!d.draft.trim();
});
