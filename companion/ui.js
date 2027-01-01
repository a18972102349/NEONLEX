'use strict';
const $=id=>document.getElementById(id),buttons=[...document.querySelectorAll('button')];
const token=document.querySelector('[name=session]').content;
const audio=new Audio(),msg=$('message'),progress=document.querySelector('progress');
const tr=(cn,en)=>english?en:cn;
let english=false,data=null,seq=0,frame=0,on=-1,blob='',running=false,speed=1,active=false,poll=0,bars=[],full=false,alertTime=0,changed=false,lastVersion=-1,nowRow=-1,closed=false;
const live=()=>['working','load','check','stopping'].includes(data?.phase);
const fmt=n=>(n<10?'0':'')+n;
const time=n=>fmt(Math.floor(n/60))+':'+fmt(Math.floor(n%60));
let samples=['A little practice every day can make a big difference.','I read a little every morning.','I read this story last night.','Plan A is to catch the train at nine.'];
const texts=[...document.querySelectorAll('[data-en]')];
texts.forEach(e=>e.dataset.zh=e.textContent);
const fields=[...document.querySelectorAll('[data-placeholder]')];
fields.forEach(e=>e.dataset.zh=e.placeholder);
const quickNames=['Heart','Michael','Bella','Fenrir'];
let fast=false,selected=['Aiden','Heart'];
function setMode(value){
  if(live())return;
  const picked=document.querySelector('[name=voice]:checked');
  if(picked)selected[+fast]=picked.value;
  fast=!!value;
  document.querySelectorAll('[name=voice]').forEach(r=>r.checked=r.value===selected[+fast]);
  modeLabels();
}
function modeLabels(){
  $('engines').hidden=!data?.fast;
  $('engines').setAttribute('aria-label',tr('选择配音方式','Recording engine'));
  $('fast').setAttribute('aria-pressed',String(fast));$('express').setAttribute('aria-pressed',String(!fast));
  $('quickVoices').hidden=!fast;$('largeVoices').hidden=fast;
  $('modelName').textContent=fast?'Kokoro 82M':'Qwen3-TTS 0.6B';
  $('modeHelp').textContent=fast?tr('适合快速试听和长文。英文在本机处理，遇到生僻拼写可换大模型。','Quick offline audio for long passages. Switch to Expressive for unfamiliar spellings.'):tr('适合对话和故事。首次载入和长文配音可能需要几分钟，建议先试两句。','For stories and dialogue. Model loading and synthesis can take several minutes. Start with two lines.');
  $('limit').textContent=fast?'9000':'3000';
  const n=fast?120:60;
  $('limitNote').textContent=tr('自动分句，最多 '+n+' 段','Up to '+n+' passages');
  $('length').classList.toggle('over',$('text').value.length>(fast?9000:3000));
}
$('fast').onclick=()=>setMode(true);$('express').onclick=()=>setMode(false);
function translate(){
  document.documentElement.lang=english?'en':'zh-CN';
  document.title=tr('霓语 · 电脑配音','NEONLEX · Voice studio');
  $('brand').firstChild.nodeValue=tr('霓语 ','');
  $('lang').textContent=tr('English','中文');
  texts.forEach(e=>e.textContent=english?e.dataset.en:e.dataset.zh);
  fields.forEach(e=>e.placeholder=english?e.dataset.placeholder:e.dataset.zh);
  $('position').setAttribute('aria-label',tr('播放进度','Playback position'));
  $('tracks').setAttribute('aria-label',tr('试听列表','Clips'));
  $('tracks').dataset.hint=tr('生成后可以逐句试听，单独重配不满意的句子。','Your clips will appear here. Listen or retake any line.');
  modeLabels();playback();draw(true);
}
function notify(m){
 const el=$('alert');el.textContent=m;el.hidden=false;clearTimeout(alertTime);alertTime=setTimeout(()=>el.hidden=true,5400);
}
const fault=code=>({
  length:fast?tr('请输入 1 至 9000 个字符，最多 120 段。','Use up to 9,000 characters in 120 passages.'):tr('请填写 1 至 3000 个字符，分成不超过 60 个短段。','Use up to 3,000 characters and 60 short passages.'),
  english:tr('请只填英文。检查是否有不含英文的段落。','Use English text in every passage.'),
  line:tr('请输入一段合适长度的英文，可简化标点或缩短朗读稿。','Use one short English passage. Check punctuation or shorten it.'),
  conflict:tr('这段配音刚刚更新，请刷新后重试。','This take has changed. Refresh before editing.'),
  input:tr('请检查输入内容。','Check your input.'),
  busy:tr('正在配音，请稍候。','A recording is in progress.')
})[code]||tr('本机服务暂时不可用，请重新打开配音工具。','Reopen NEONLEX Studio to reconnect.');
async function api(path,obj,binary=false){
 const r=await fetch('/'+path,{method:obj?'POST':'GET',headers:{'X-Wordbay':token,'Content-Type':'application/json'},body:obj?JSON.stringify(obj):undefined,cache:'no-store'});
 if(!r.ok)throw Error(fault((await r.json()).error));
 return binary?await r.blob():await r.json();
}
function promptText(){
 const d=data;
 if(!d)return tr('准备就绪','Ready');
 const part=(d.cursor+1)+' / '+d.total;
 const duration=time(d.seconds||0);
 const issues=d.lines.filter(x=>x.review).length;
 return ({
   empty:tr('输入英文并选择一个声音。','Enter English text and choose a voice.'),
   load:tr('正在准备本机模型，首次加载需要一点时间。','Preparing the local model. First use takes longer.')+' · '+duration,
   working:tr('正在配音','Recording')+' · '+part+' · '+duration,
   check:tr('正在复核并重读','Checking and retaking')+' · '+part+' · '+duration,
   stopping:tr('等当前一组完成后停止。','Stopping after the current batch.'),
   partial:tr('这段已配好。点「继续配音」生成剩下的内容。','Clip ready. Resume to record the remaining lines.'),
   stopped:tr('已暂停。可以继续配音。','Stopped. Resume to finish.'),
   ready:tr('用时 ','Time ')+duration+' · '+(issues?tr('配音完成，有 '+issues+' 段建议复听。','Done. Review '+issues+' flagged clips.'):tr('配音完成。建议导出前再听一遍。','Done. Listen once before exporting.')),
   failed:tr('模型暂时无法合成，试试较短的句子或重新启动。','Synthesis failed. Try shorter lines or restart.'),
   pronunciation:tr('第 '+(d.cursor+1)+' 段有读音不确定的内容'+(d.word?'「'+d.word+'」':'')+'。点这段的「改读法」或切换大模型。','Check the spelling in clip '+(d.cursor+1)+(d.word?' ('+d.word+')':'')+' via Pronunciation or switch to Expressive.'),
   memory:tr('显存不足，请退出占用显卡的应用后重试。','Free some GPU memory and retry.'),
   missing:tr('没有找到语音模型，请检查模型文件夹。','The model files are missing.')
 })[d.phase]||'';
}
function draw(force=false){
 const d=data,busy=live(),all=!!d?.total&&d.total===d.count;
 msg.textContent=promptText();progress.value=d?.total?d.count/d.total:0;
 $('device').textContent=d?.device||'';$('source').textContent=d?.title?d.voice+' · '+d.count+' / '+d.total:'NEONLEX Studio';
 $('length').textContent=$('text').value.length;
 $('play').disabled=!d?.count;$('stop').hidden=!busy;$('stop').disabled=d?.phase==='stopping';
 $('resume').hidden=busy||!d?.total||all||d.phase==='pronunciation';$('clear').disabled=busy||!d?.total;
 ['create','text','title','file','example','fast','express'].forEach(id=>$(id).disabled=busy);
 document.querySelectorAll('[name=voice]').forEach(r=>r.disabled=busy);
 modeLabels();['book','wav','mp3'].forEach(id=>$(id).disabled=!all||busy);
 if(!d||(!force&&lastVersion===d.version&&nowRow===(busy?d.cursor:-1)))return;
 lastVersion=d.version;nowRow=busy?d.cursor:-1;
 const list=$('tracks'),prev=list.scrollTop;
 list.replaceChildren();
 d.lines.forEach((row,i)=>{
   const block=document.createElement('div'),b=document.createElement('button'),badge=document.createElement('b'),words=document.createElement('span'),v=document.createElement('small'),redo=document.createElement('button');
   block.className='track';block.classList.toggle('hot',i===on);
   b.className='listen';b.disabled=!row.seconds;badge.textContent=fmt(i+1);
   words.textContent=row.text;words.lang='en';
   const suffix=row.review?tr(' · 建议复听',' · Review'):row.verified?tr(' · 已核对文本',' · Text checked'):'';
   const adjusted=row.say?tr(' · 已改读法',' · Adjusted'):'';
   v.textContent=i===nowRow?tr('正在生成…','Recording…'):row.seconds?row.seconds.toFixed(1)+' s'+adjusted+suffix:tr('等待配音','Waiting');
   if(row.review)v.className='rev';
   words.append(v);b.append(badge,words);b.onclick=()=>play(i,false);
   redo.textContent=tr('重配','Retake');redo.className='redo';redo.disabled=busy||!row.seconds;
   redo.setAttribute('aria-label',tr('重配第 '+(i+1)+' 段','Retake clip '+(i+1)));
   redo.onclick=()=>run('redo',{line:i,version:d.version});
   const actions=document.createElement('div'),edit=document.createElement('button');
   actions.className='take-tools';edit.className='edit';edit.type='button';edit.disabled=busy;
   edit.textContent=tr('改读法','Edit');edit.title=tr('修改发音','Pronunciation');
   edit.setAttribute('aria-label',tr('改读法 · 第 '+(i+1)+' 段','Edit pronunciation for clip '+(i+1)));
   edit.onclick=()=>openEdit(i);actions.append(edit);if(row.seconds)actions.append(redo);
   block.classList.toggle('unclear',d.phase==='pronunciation'&&d.cursor===i);
   block.append(b,actions);list.append(block);
 });
 list.scrollTop=prev;
 if(d.phase==='pronunciation')list.querySelector('.unclear')?.scrollIntoView({block:'nearest'});
}
let editing=null;
function openEdit(i){
 if(!data||live()||!data.lines[i])return;
 silence();
 const row=data.lines[i],quick=quickNames.includes(data.voice);
 editing={i,version:data.version};
 $('original').textContent=fmt(i+1)+' · '+row.text;
 $('spoken').maxLength=quick?280:158;$('spoken').value=row.say||row.text;
 clearEditError();$('revert').hidden=!row.undo;
 $('correct').showModal();$('spoken').focus();
}
function clearEditError(){
 $('edit-error').textContent='';$('spoken').removeAttribute('aria-invalid');
}
$('spoken').addEventListener('input',clearEditError);
$('correct').addEventListener('close',()=>{editing=null});
$('cancel-edit').onclick=()=>$('correct').close();
$('reset-reading').onclick=()=>{if(editing){clearEditError();$('spoken').value=data.lines[editing.i].text;$('spoken').focus()}};
async function submitEdit(undo){
 if(!editing)return;
 const {i,version}=editing,say=$('spoken').value.trim();
 if(!undo&&!say){$('spoken').setAttribute('aria-invalid','true');$('edit-error').textContent=fault('line');$('spoken').focus();return}
 try{
  $('apply-edit').disabled=$('revert').disabled=true;
  const result=await api(undo?'undo':'redo',{line:i,version,...(undo?{}:{say})});
  $('correct').close();data=result;draw(true);schedule();
  if(undo)notify(tr('已恢复上次的配音','Previous take restored'));
 }catch(e){if(editing?.version===version&&editing.i===i&&($('spoken').value.trim()===say||undo))$('edit-error').textContent=e.message}
 finally{$('apply-edit').disabled=$('revert').disabled=false}
}
$('apply-edit').onclick=()=>submitEdit(false);
$('revert').onclick=()=>submitEdit(true);
async function refresh(){
 if(closed||running)return;
 running=true;
 try{
  const d=await api('status');
  if(!data){
     $('engines').hidden=!d.fast;
     if(d.total){fast=quickNames.includes(d.voice);selected[+fast]=d.voice}
     else if(d.fast&&!$('text').value.trim())setMode(true);
  }
  if(!data&&d.total){
     $('title').value=d.title;$('text').value=d.lines.map(x=>x.text).join('\n');
     const match=[...document.querySelectorAll('[name=voice]')].find(x=>x.value===d.voice);if(match)match.checked=true;
  }
  data=d;modeLabels();draw();
 }catch(e){msg.textContent=e.message}
 finally{running=false;schedule()}
}
function schedule(){
 clearTimeout(poll);
 if(!closed&&live())poll=setTimeout(refresh,1100);
}
async function run(path,obj={}){
 if(closed)return;
 clearTimeout(poll);
 if(path!=='stop')silence();
 try{
   const d=await api(path,obj);
   if(path==='exit'){closed=true;silence();document.body.replaceChildren();const p=document.createElement('main');p.textContent=tr('已退出配音工具，可以关闭这个页面了。','Studio closed. You may close this tab.');document.body.append(p);return}
   data=d;draw(true);schedule();
 }catch(e){notify(e.message);schedule()}
}
function waveform(){
 const c=$('wave'),ctx=c.getContext('2d'),w=c.width,h=c.height;
 const t=audio.duration?audio.currentTime/audio.duration:0;
 ctx.clearRect(0,0,w,h);
 const n=bars.length||66;
 for(let i=0;i<n;i++){
    const height=bars.length?Math.max(6,bars[i]*h):Math.min(78,14+Math.abs(Math.sin(i*.32)*Math.sin(i*.11))*67);
    ctx.fillStyle=!bars.length?'#75c1b680':i<n*t?'#ffefc3':'#87d9ca';
    ctx.fillRect(i*w/n,(h-height)*.5,w/n*.54,height);
 }
}
async function trace(raw,token){
 const ctx=new AudioContext();
 try{
    const buf=await ctx.decodeAudioData(await raw.arrayBuffer());
    if(token!==seq)return;
    const y=buf.getChannelData(0),step=Math.floor(y.length/66);
    const a=Array.from({length:66},(_,i)=>{
       let p=0;for(let j=i*step;j<(i+1)*step;j++)p+=y[j]*y[j];
       return Math.cbrt(p/(step||1));
    });
    const peak=Math.max(.0001,...a);bars=a.map(x=>x/peak*.94);waveform();
 }finally{ctx.close().catch(()=>{})}
}
function playback(){
 const pause=active&&!audio.paused;
 $('playicon').setAttribute('d',pause?'M5 3H9V19H5ZM13 3H17V19H13Z':'M6 3L19 11L6 19Z');
 $('play').setAttribute('aria-label',pause?tr('暂停','Pause'):tr('播放','Play'));
}
function silence(){
 ++seq;active=false;on=-1;audio.pause();audio.removeAttribute('src');audio.load();
 if(blob)URL.revokeObjectURL(blob);blob='';bars=[];waveform();$('line').textContent='';$('time').textContent='00:00';
 $('position').disabled=true;$('position').value=0;
 document.querySelectorAll('.track.hot').forEach(x=>x.classList.remove('hot'));playback();
}
async function play(i,all){
 if(!data?.lines[i]?.seconds)return;
 if(i===on&&!all&&active){if(audio.paused)audio.play().catch(()=>{});else audio.pause();return}
 silence();on=i;full=all;active=true;
 const version=seq;
 try{
    const raw=await api('clip/'+i,null,true);
    if(seq!==version)return;
    blob=URL.createObjectURL(raw);audio.src=blob;audio.playbackRate=speed;
    $('position').disabled=false;$('line').textContent=data.lines[i].text;
    const row=$('tracks').children[i];row?.classList.add('hot');
    if(row&&$('tracks').scrollHeight>$('tracks').clientHeight)$('tracks').scrollTop=row.offsetTop-$('tracks').children[0].offsetTop;
    trace(raw,version).catch(()=>{});await audio.play();
 }catch(e){if(version===seq){silence();notify(tr('播放失败，请重试。','Playback failed. Try again.'))}}
}
audio.onplay=audio.onpause=playback;
audio.onended=()=>{const n=on+1;if(full&&data?.lines[n]?.seconds)play(n,true);else silence()};
audio.ontimeupdate=()=>{
 if(!active||!audio.duration)return;
 $('time').textContent=time(Math.floor(audio.currentTime))+' / '+time(Math.ceil(audio.duration));
 $('position').value=audio.currentTime/audio.duration*1000;waveform();
};
$('position').oninput=e=>{if(audio.duration)audio.currentTime=audio.duration*Number(e.target.value)/1000};
$('play').onclick=()=>{if(active){if(audio.paused)audio.play().catch(()=>{});else audio.pause()}else play(data.lines.findIndex(x=>x.seconds),true)};
$('speed').onclick=()=>{const rates=[1,1.2,.75,.9];speed=rates[(rates.indexOf(speed)+1)%rates.length];audio.playbackRate=speed;$('speed').textContent=speed+'×'};
$('lang').onclick=()=>{english=!english;translate()};
$('example').onclick=()=>{
 if($('text').value.trim()&&!confirm(tr('替换输入框里的英文？','Replace the text in the editor?')))return;
 $('title').value='A Little Practice';$('text').value=samples.join('\n');draw();
};
$('text').oninput=()=>{$('length').textContent=$('text').value.length;modeLabels()};
$('file').onclick=()=>{$('upload').value='';$('upload').click()};
$('upload').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 if(f.size>38000)return notify(fault('length'));
 const text=await f.text();if(text.length>9000)return notify(fault('length'));
 if($('text').value.trim()&&!confirm(tr('替换输入框里的英文？','Replace the text in the editor?')))return;
 $('text').value=text;$('title').value=f.name.replace(/\.[^.]+$/,'').slice(0,100);draw();
};
$('create').onclick=()=>{
 const text=$('text').value;
 if(!text.trim()||text.length>(fast?9000:3000)){$('text').focus();notify(fault('length'));return}
 if(data?.count&&!confirm(tr('开始新配音会替换当前结果。已经导出了吗？','Replace current audio? Export it first if you need it.')))return;
 run('generate',{text,title:$('title').value,voice:document.querySelector('[name=voice]:checked').value});
};
$('stop').onclick=()=>run('stop');
$('resume').onclick=()=>run('continue');
$('clear').onclick=()=>{if(confirm(tr('清空当前配音和输入内容？','Remove current audio and text?'))){$('text').value='';$('title').value='';run('clear')}};
$('quit').onclick=()=>{if((!data?.total&&!$('text').value)||confirm(tr('退出将清空本次配音，已导出的文件会保留。确定退出？','Quit and clear in-memory audio? Your exports will remain.')))run('exit')};
for(const name of ['wav','mp3','book'])$(name).onclick=async()=>{
 try{
    const result=await api(name,null,true);
    const a=document.createElement('a'),s=URL.createObjectURL(result);
    a.download=(data.title.replace(/[\\/:*?"<>|.]/g,' ').trim().slice(0,60)||'NEONLEX')+'.'+(name==='book'?'wba':name);
    a.href=s;a.click();setTimeout(()=>URL.revokeObjectURL(s),30000);
 }catch(e){notify(e.message)}
};
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!live()){$('create').click();e.preventDefault()}
});
window.addEventListener('pagehide',silence);
translate();waveform();refresh();
