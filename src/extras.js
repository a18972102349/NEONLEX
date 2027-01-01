/* Planning, targeted practice, personal vocabulary and device preferences. */
const getRepairLabels=()=>({gap:L('填空','Gaps'),listen:L('听写','Listen'),choose:L('选义','Meaning'),build:L('组句','Build'),speak:L('跟读','Speak')});
let repairLabels=getRepairLabels();
let repairMode='gap',batchPreview=null,batchText='';
const localTheme=window.matchMedia('(prefers-color-scheme: dark)');
let nativeNight;
function setAppearance(theme=nlPreferences().theme){
 const dark=theme==='dark'||(theme==='system'&&(nativeNight??localTheme.matches));
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.documentElement.dataset.auto=theme==='system'?'yes':'no';
 nlApply(dark);window.WordbayHost?.theme(dark,modal!=='neon'&&modal!=='settings');
 const meta=$('meta[name="theme-color"]');if(meta)meta.content=dark?'#090c18':'#f2f5fd';
}
setAppearance();
localTheme.addEventListener?.('change',()=>setAppearance());
function progressShort(p,main){
 const count=M.faultList(state,words).length;
 const ratio=100*Math.min(1,p.done/p.target);
 return L('<nav class="day-tools" aria-label="学习捷径">','<nav class="day-tools" aria-label="Shortcuts">')+
 button('plan-detail','<i class="donut" style="--progress:'+ratio+'%">'+(ratio===100?ico('Check',13):'')+L('</i><span>今日 <b>','</i><span>Today <b>')+p.done+' / '+p.target+'</b></span>','mini-link','',L('查看今日计划，已完成 ','See today’s plan · Completed ')+p.done+L(' 个，目标 ',' of ')+p.target+L(' 个',''))+
 button('role-pick',ico('MessagesSquare',20)+L('<span>角色对练</span>','<span>Role-play</span>'),'mini-link play-pair',state.lastScene||main.id)+
 button('faults',ico('NotebookPen',20)+L('<span>错题本</span>','<span>Mistakes</span>')+(count?'<b class="fault-count">'+count+'</b>':''),'mini-link tricky')+
 '</nav>';
}
function planDetail(){
 const p=currentPlan(),st=M.stats(state,today()),paused=state.session;
 const pick=paused?paused.picked.filter(id=>!paused.results.some(r=>r.id===id&&r.type==='gap')).map(id=>byID[id]):p.picks;
 const rev=pick.filter(w=>state.memo[w.id]?.due<=today()).length;
 const fresh=pick.filter(w=>!state.memo[w.id]).length,other=pick.length-rev-fresh;
 const group=Object.create(null);
 for(const w of pick){const name=lessonName(w.scene);group[name]=(group[name]||0)+1}
 const arr=(l,n)=>'<div class="stat-row"><span>'+l+'</span><b>'+n+'</b></div>';
 const hint=paused?L('未完成的题目已保留。继续练习时会回到上一步。','Your place is saved. Continue from your last question.'):!p.total?L('所有词都已学过，今天没有到期词。可以挑一段对话，换个角色练习。','You’ve covered these words. Nothing is due today. Try a different role in a conversation.'):p.due.length>rev?L('还有 ','Left · ')+(p.due.length-rev)+L(' 个到期词留在下一组。可以加练，也可以明天继续。',' reviews remain. Start another set or come back tomorrow.'):L('先复习到期词，再用剩下的时间学新词。','Review due words first, then learn new ones.');
 sheet('plan',L('今日计划','Daily plan'),'<div class="info-body day-detail"><div class="row"><h3>'+p.done+' / '+p.target+L(' 个词</h3>',' words</h3>')+button('settings',ico('PencilLine',15)+state.prefs.minutes+L(' 分钟',' min'),'text-btn')+'</div>'+
 '<div class="track"><i style="width:'+Math.min(100,p.done/p.target*100)+'%"></i></div>'+
 L('<p>今天新学 ','<p>Today · New ')+st.fresh.length+L(' 个，复习 ',' · Reviewed ')+st.review.length+L(' 个。',' words.')+(st.extra?L('另外练了 ','Extra practice · ')+st.extra+L(' 次。',' attempts.'):'')+'</p>'+
 '<h3>'+(paused?L('正在学习','In progress'):p.picks.length?L('接下来','Up next'):L('今天的安排已完成','Daily goal reached'))+'</h3>'+
 (pick.length?arr(L('复习 ','Review ')+rev+L(' 个 · 新学 ',' · New ')+fresh+L(' 个','')+(other?L(' · 加练 ',' · Extra ')+other+L(' 个',''):''),pick.length+L(' 个词',' words'))+Object.keys(group).map(n=>arr(esc(n),group[n]+L(' 个',''))).join(''):'')+
 '<p>'+hint+'</p>'+button('start',paused?L('继续学习','Continue'):p.picks.length?L('开始学习','Start learning'):p.total?L('再练一组','Another set'):L('去练听说','Practise speaking'),'primary wide')+'</div>');
}
function faultPage(){
 const counts=M.faultTypes.map(k=>[k,M.faultList(state,words,k).length]);
 const open=M.faultList(state,words);
 if(!open.length)return mainTitle(L('错题本','Mistakes'),'',L('填空、听写、选义、组句和跟读分开记录。','Gaps, dictation, meanings, sentences and shadowing are tracked separately.'))+
 empty('CheckCircle2',L('暂时没有要重练的题','Nothing to retry'),L('独立答对同类题，或在跟读中自评通过后，词条会从这一类移出。','Recall a word without help in the same task or pass your shadowing self-check to remove it.'),'start',L('去学习','Study now'));
 if(!counts.some(([k,n])=>k===repairMode&&n))repairMode=counts.find(p=>p[1])[0];
 const list=M.faultList(state,words,repairMode),n=Math.min(list.length,5);
 return mainTitle(L('错题本','Mistakes'),iconB('fault-info','CircleHelp',L('错题记录规则','About mistakes')),L('还有 ','Left · ')+open.length+L(' 个词可以重练。按题型选择一组。',' words to retry. Choose a task.'))+
 '<div class="filters">'+counts.filter(x=>x[1]).map(([k,c])=>chip('fault-tab',k,repairLabels[k]+' '+c,repairMode===k)).join('')+'</div>'+
 '<div class="repair-banner"><div><h2>'+repairLabels[repairMode]+L('再练</h2><p>先不看答案试一次，或展开清单温习。</p></div>','Practise</h2><p>Try without looking first, or open the list to review.</p></div>')+
 button('repair',ico('RotateCcw',18)+L('重练 ','Retry ')+n+(repairMode==='speak'?L(' 句',' lines'):L(' 题',' items')),'primary',repairMode)+'</div>'+
 '<details class="fault-words surface"><summary>'+ico('BookOpen',19)+L('查看这 ','View ')+list.length+L(' 个词',' words')+ico('ChevronDown',18)+'</summary><div class="word-grid">'+list.map(w=>wordLine(w)).join('')+'</div></details>'+
 L('<p class="meta fault-note">重练只影响错题本。到期复习和第一次答题的记录仍会保留。</p>','<p class="meta fault-note">Retries update this list. First scores and review dates are kept.</p>');
}
function faultInfo(){
 sheet('fault-info',L('错题怎样移出？','How do I clear mistakes?'),L('<div class="info-body"><h3>按题型单独收集</h3><p>填错、选错、用过提示、查看答案，或在跟读时选「还要再练」，都会把词条放进对应的清单。记录只含词条、题型和日期。</p>','<div class="info-body"><h3>Sorted by task</h3><p>Wrong choices, hints, reveals and shadowing marked for more practice add the word here. Only the word, task and date are stored.</p>')+
 L('<h3>下次独立完成</h3><p>下次在同类题中独立答对，或自评能跟读，会从对应的清单移出。在同一组里为纠错安排的重试，不会清除错题。</p>','<h3>Recall it independently</h3><p>A later correct answer without help in the same task or a confident shadowing self-check clears that entry. Retries inside the original set do not clear it.</p>')+
 L('<h3>和复习计划各自记录</h3><p>错题可以随时练。复习计划里的「待巩固」只看上次到期或新词填空的首答。重练答对后，仍会按原日期复习。</p></div>','<h3>Separate schedules</h3><p>Practise mistakes anytime. Tricky words depend on the first due or new-word attempt. Clearing mistakes keeps the next review date.</p></div>'));
}
function batchPanel(){
 batchPreview=null;batchText='';
 sheet('batch',L('批量添加单词','Import words'),L('<div class="batch-form"><p>每行一个词，英文和中文用竖线或制表符分隔。可以直接从表格粘贴。</p>','<div class="batch-form"><p>One word per line. Separate the word and definition with a tab or vertical bar. You can paste from a spreadsheet.</p>')+
 L('<label for="batch-content">单词与释义</label><textarea id="batch-content" maxlength="100000" rows="6" spellcheck="false" autocapitalize="none" placeholder="take a break | 休息一下&#10;cozy | 舒适的 | It’s cozy here. | 这里很舒适。"></textarea>','<label for="batch-content">Words and definitions</label><textarea id="batch-content" maxlength="100000" rows="6" spellcheck="false" autocapitalize="none" placeholder="take a break &#124; pause briefly&#10;cozy &#124; warm and comfortable &#124; It’s cozy here."></textarea>')+
 L('<p class="meta">前两列必填。第三、四列可写英文例句和译文，目标词在例句中需完整出现一次。每批最多 200 行。</p>','<p class="meta">The first two fields are required. Add an example and a paraphrase if you like. Include the target word once. Up to 200 rows.</p>')+
 '<div class="help-row">'+button('batch-sample',L('填入示例','Sample'),'text-btn')+L('<span>还可添加 ','<span>Space for ')+(1000-state.custom.length)+L(' 个</span></div>','</span></div>')+
 L('<label class="check-row"><input id="batch-priority" type="checkbox" checked>优先学习这一批</label><div id="batch-result" aria-live="polite"></div>','<label class="check-row"><input id="batch-priority" type="checkbox" checked>Study these first</label><div id="batch-result" aria-live="polite"></div>')+
 '<div class="panel-footer">'+button('batch-check',L('预览并检查','Preview'),'primary wide')+'</div></div>');
}
function clearPreview(){
 batchPreview=null;$('#batch-result').innerHTML='';
 $('.batch-form .panel-footer').innerHTML=button('batch-check',L('预览并检查','Preview'),'primary wide');
}
function checkBatch(){
 const output=$('#batch-result');
 const input=$('#batch-content').value;
 if(!input.trim()){output.textContent=L('请先填入几行单词。','Enter words first.');$('#batch-content').focus();return}
 try{
 const {items,alerts,repeat}=M.makeBatch(input,words,1000-state.custom.length);
 batchPreview=items;batchText=input;
 output.innerHTML=L('<h3>可添加 ','<h3>Ready · ')+items.length+L(' 个</h3><p class="meta">自动跳过 ','</h3><p class="meta">Skipped ')+repeat+L(' 个重复项，',' duplicates, ')+alerts.length+L(' 行需要修改。</p>',' rows need changes.</p>')+
 (alerts.length?'<div class="input-error">'+alerts.slice(0,6).map(l=>L('第 ','No.  ')+l.row+L(' 行 · ',' · ')+esc(localizedError(l.message))).join('<br>')+(alerts.length>6?L('<br>另有 ','<br>Another ')+(alerts.length-6)+L(' 行需要检查。',' rows to check.'):'')+'</div>':'')+
 '<div class="batch-rows">'+items.map(w=>'<div><b lang="en">'+txt(w.en)+'</b><span>'+esc(gloss(w))+'</span></div>').join('')+'</div>';
 if(items.length)$('.batch-form .panel-footer').innerHTML=button('batch-save',(alerts.length?L('仅添加有效的 ','Add valid entries · '):L('确认添加 ','Add '))+items.length+L(' 个词',' words'),'primary wide');
 output.scrollIntoView({block:'nearest'});
 }catch(e){output.textContent=localizedError(e.message)}
}
function newWordID(){return 'mine_'+Date.now().toString(36)+Math.random().toString(36).slice(2,9)}
function saveBatch(){
 if(!batchPreview?.length||$('#batch-content').value!==batchText)return;
 const n=batchPreview.length;
 state.custom.unshift(...batchPreview.map(w=>({...w,id:newWordID()})));
 if($('#batch-priority').checked)state.prefs.priority='mine';
 batchPreview=null;batchText='';indexWords();persist();closePanel();cleanLibrary();libraryFilter='自建';render(true);
 toast(L('已添加 ','Added ')+n+L(' 个词，可在自建词条中查看。',' words to your personal list.'));
}
function voiceOptions(){
 const available=media.voices(),name=settings.voice;
 return L('<option value="">霓语自然美音 · 推荐</option>','<option value="">NEONLEX US · Recommended</option>')+available.map(v=>'<option value="'+esc(v.voiceURI||v.name||'')+'" '+(name&&name===(v.voiceURI||v.name)?'selected':'')+'>'+esc((englishMode?asEnglish(v.name):v.name)||v.lang)+' · '+esc(v.lang)+(v.localService?L(' · 本机',' · Local'):'')+'</option>').join('');
}
function voiceRow(){
 return '<div class="voice-tools"><div class="row"><div class="select-box">'+ico('Headphones',17)+L('<select id="voice" aria-label="英语朗读声音">','<select id="voice" aria-label="English voice">')+voiceOptions()+'</select>'+ico('ChevronDown',15)+'</div>'+
 button('test-voice',ico('Volume2',19)+L('试听','Test'),'text-btn')+'</div><p id="voice-feedback" class="meta" role="status">'+voiceNote()+'</p></div>';
}
function voiceNote(){
 const rows=media.voices();
 if(settings.voice&&rows.some(v=>(v.voiceURI||v.name)===settings.voice))return L('当前优先使用所选系统声音。切回霓语自然美音，可听整句示范和弱读。','Your selected device voice plays first. Choose NEONLEX US to hear full examples with natural weak forms.');
 return L('内置示范采用合成美音。在词典粘贴自己的句子，可选本机合成。部分设备语音需要联网。','Built-in examples use a synthesized American voice. Use on-device speech for your own sentences. Some device voices need a connection.');
}
function extraAction(a,p,el){
 switch(a){
 case 'plan-detail':planDetail();break;
 case 'faults':go('faults');break;
 case 'fault-info':faultInfo();break;
 case 'fault-tab':repairMode=p;render();break;
 case 'repair':freeStart(p,'faults',M.faultList(state,words,p));break;
 case 'batch':batchPanel();break;
 case 'batch-sample':
   if($('#batch-content').value.trim())return toast(L('请先清空内容，再填入示例。','Clear the field before loading the sample.'));
   $('#batch-content').value=englishMode?"take a break | pause briefly\ncozy | warm and comfortable | It’s cozy here.":"take a break | 休息一下\ncozy | 舒适的 | It’s cozy here. | 这里很舒适。";
   clearPreview();break;
 case 'batch-check':checkBatch();break;
 case 'batch-save':saveBatch();break;
 case 'test-voice':{
   const msg=$('#voice-feedback');
   msg.textContent=L('正在尝试播放英语示范句…','Starting playback…');
   media.play(WordbayEar.lessons[0].line,el,settings.rate,(i,source)=>{
     if(i===0)msg.textContent=L('已开始朗读 · ','Playing · ')+(source==='natural'?L('霓语自然美音','NEONLEX US'):source==='studio'?L('AI 配音','AI recording'):L('系统英语语音','System voice'))+L('。注意听 a little 里轻短的 /ə/。','. Listen for the short /ə/ in a little.');
   },0,settings.voice);
   break
 }
 default:if(a.startsWith('act')||a.startsWith('role-')||a==='partner-zh')roleAction(a,p);
 }
}
document.addEventListener('input',e=>{if(e.target.id==='batch-content')clearPreview()});
document.addEventListener('change',e=>{
 if(e.target.id==='role-scene')rolePicker(e.target.value);
 if(e.target.id==='voice'){media.stop();settings.voice=e.target.value;$('#voice-feedback').textContent=L('点试听可预览当前语音与语速。','Tap Test to hear the current voice and speed.')}
});
(window.WordbayHost?.speech||window.speechSynthesis)?.addEventListener?.('voiceschanged',()=>{
 if(modal!=='settings'||!$('#voice'))return;
 $('#voice').innerHTML=voiceOptions();$('#voice-feedback').textContent=voiceNote();
});
