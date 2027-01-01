/* All answers are temporary and discarded on closing. */
const sampler=globalThis.WordbayPlacement;
let trial=null;
function sampleOpen(){
 trial=null;
 sheet('sampler',L('6 题选课','Find a level'),L('<section class="sampler"><h3>你现在最想用英语做什么？</h3><p class="meta">选一个方向，做 3 道理解题和 3 道拼写题。根据作答推荐起点，随时可以退出。</p>','<section class="sampler"><h3>Where will you use English?</h3><p class="meta">Pick a topic and answer three meaning and three spelling questions. Get a suggested start, or leave at any time.</p>')+
 '<div class="sample-goals">'+[['日常','cafe',L('点餐、购物','Food and shopping')],['旅行','rail',L('出行、住宿','Trips and hotels')],['职场','desk',L('面试、协作','Interviews and teamwork')],['社交','meetup',L('结识朋友','Meeting people')]].map(([g,id,title])=>button('sample-track',imageScene(lesson(id))+'<span><b>'+appLabel(g)+'</b><small>'+title+'</small></span>','sample-goal',g)).join('')+'</div>'+
 L('<p class="meta">小测仅用于选课，不评定英语等级。答案不写入学习记录。</p></section>','<p class="meta">This short quiz suggests a lesson. Your scores are not saved or treated as a level test.</p></section>'),'sample-panel');
}
function sampleFocus(){
 const node=$('#sample-heading');
 if(node)node.focus({preventScroll:true});
}
function sampleButtons(){
 const usable=trial.draft!==null&&String(trial.draft).trim()!=='';
 return '<div class="row sample-actions">'+button('sample-next',L('还不会','Skip'),'plain','skip')+
 button('sample-next',trial.answers.length===5?L('看选课建议','See suggestion'):L('下一题','Next'),'primary','commit','',usable?'':'disabled')+'</div>';
}
function sampleStep(){
 const n=trial.answers.length,item=sampler.sets[trial.group][n],read=item.type==='read';
 const track='<div class="track">'+[0,1,2,3,4,5].map(j=>'<i class="'+(j<=n?'covered':'')+'"></i>').join('')+'</div>';
 const task=read?'<div class="sample-answers">'+item.options.map((option,j)=>button('sample-option','<span class="key">'+'ABC'[j]+'</span><span>'+esc(option)+'</span>','answer',j,'',A(false))).join('')+'</div>':
 L('<form id="sample-form"><label for="sample-input">填完整单词 · 首字母 <b lang="en">','<form id="sample-form"><label for="sample-input">First letter · <b lang="en">')+item.key[0]+L('</b> · 共 ','</b> · ')+item.key.length+L(' 个字母</label>',' letters</label>')+
 L('<input type="text" id="sample-input" maxlength="42" autocorrect="off" autocapitalize="none" spellcheck="false" autocomplete="off" enterkeyhint="done" placeholder="输入完整的单词" lang="en"></form>','<input type="text" id="sample-input" maxlength="42" autocorrect="off" autocapitalize="none" spellcheck="false" autocomplete="off" enterkeyhint="done" placeholder="Type the whole word" lang="en"></form>');
 sheet('sampler',appLabel(trial.group)+' · '+(n+1)+' / 6','<section class="sampler question">'+track+
  '<h3 id="sample-heading" tabindex="-1">'+(read?L('读懂句意','Read for meaning'):L('补全单词','Spell a word'))+'</h3><p class="sample-en" lang="en">'+txt(item.line).replace('_','<span class="sample-blank" role="img" aria-label="blank"></span>')+'</p><p class="sample-ask">'+esc(item.ask)+'</p>'+task+sampleButtons()+'</section>','sample-panel');
 sampleFocus();
}
function sampleDetail(r){
 const all=sampler.sets[trial.group];
 return L('<details class="sample-review"><summary>核对这 6 道题</summary>','<details class="sample-review"><summary>Check all 6 answers</summary>')+all.map((item,j)=>{
   const v=trial.answers[j],read=item.type==='read',ok=r.scores[j];
   const line=read?item.line:item.line.replace('_',item.key);
   return '<article><div class="row"><b class="'+(ok?'yes':'check')+'">'+(j+1)+' · '+(ok?L('答对了','Correct'):v===null?L('还不会','Skip'):L('再看看','Take a look'))+'</b>'+audioB(line,'subtle',L('朗读第 ','Play line ')+(j+1)+L(' 句',' lines'))+'</div>'+
     '<p lang="en">'+txt(line)+'</p><p>'+esc(item.ask)+'</p>'+
     (!ok&&v!=null?L('<p class="meta">你的答案　','<p class="meta">Your answer · ')+esc(read?item.options[v]:v)+'</p>':'')+
     L('<p><b>目标答案　','<p><b>Target · ')+esc(read?item.options[item.key]:item.key)+'</b></p><p class="meta">'+esc(item.why)+'</p></article>';
 }).join('')+'</details>';
}
function sampleEnd(){
 const r=sampler.result(trial.group,trial.answers,SCENES,words,state.memo);
 trial.recommend=r;
 const sc=lesson(r.scene),title=r.complete?L('试试角色对练','Try role-play'):L('建议从这课开始','Start with this scene');
 const matched=sampler.sets[trial.group].find((item,j)=>!r.scores[j]&&item.scene===sc.id);
 const strategy=r.strategy==='test'?L('直接填空','Direct recall'):L('循序练习','Guided');
 const intro=r.complete?L('这类场景的词都学过了。试着把它们用在一段对话里。','You have seen every word in this topic. Try them in a conversation.'):
  matched?(matched.type==='spell'?L('这课包含刚才没拼出的词，先看例句，再从记忆里写出来。','This lesson includes a word you missed. Read an example, then spell it from memory.'):L('刚才有一道理解题和这课相关。结合对话再看一次。','One of the questions came from this scene. Try it in the full dialogue.')):
  r.strategy==='test'?L('这 6 题都答对了。可以先直接填空，卡住时再用提示。','All six correct. Try direct recall and use hints if needed.'):L('优先挑出本方向还有新词的场景，先看例句，再自己填空。','Start with a scene that still has new words. Read examples before trying the gaps.');
 const note=L('采用后优先安排「','Prioritize “')+sc.title+L('」的新词，方向设为「','” for new words. Topic · “')+appLabel(trial.group)+L('」，新词采用「','”. Method · “')+strategy+L('」。','”.')+(state.session?L('当前练习保留，从下一组生效。','Changes start after the current set.'):L('到期复习仍然优先。','Due reviews still come first.'));
 sheet('sampler',L('选课建议','Suggested lesson'),'<section class="sampler result"><h3 id="sample-heading" tabindex="-1">'+title+'</h3>'+
   '<div class="sample-result">'+imageScene(sc)+'<div><b>'+esc(sc.title)+'</b><p class="meta">'+appLabel(sc.group)+' · '+sc.level+'</p></div></div>'+
   L('<div class="sample-scores"><span>句意理解　<b>','<div class="sample-scores"><span>Meaning · <b>')+r.read+L(' / 3</b></span><span>补全单词　<b>',' / 3</b></span><span>Spelling · <b>')+r.spell+' / 3</b></span></div>'+
   '<p>'+esc(intro)+'</p>'+(r.complete?'':'<p class="meta">'+esc(note)+'</p>')+
   button('sample-use',r.complete?L('选一个角色','Choose a role'):L('采用建议','Apply'),'primary wide')+
   '<div class="row">'+button('sample-browse',L('先看这课','Preview'),'text-btn')+button('sampler',L('重选方向','Another topic'),'plain')+'</div>'+sampleDetail(r)+'</section>','sample-panel');
 sampleFocus();
}
function sampleAction(a,p){
 if(a==='sampler'){sampleOpen();return}
 if(modal!=='sampler')return;
 if(a==='sample-track'&&Array.isArray(sampler.sets[p])){trial={group:p,answers:[],draft:null};sampleStep();return}
 if(!trial)return;
 const r=trial.recommend;
 if(r){
   if(a==='sample-browse'){showLesson(r.scene);return}
   if(a==='sample-use'){
     if(r.complete){closePanel();rolePicker(r.scene);return}
     state.prefs.group=trial.group;state.prefs.priority=r.scene;state.prefs.strategy=r.strategy;
     const wait=!!state.session;persist();closePanel();go('home',false);
     toast(storage!=='ok'?warning:wait?L('已设置，从下一组开始生效','Saved for the next set'):L('已设置，优先学「','Prioritizing new words from “')+lesson(r.scene).title+L('」的新词','”'));
   }
   return;
 }
 if(a==='sample-option'){
   trial.draft=Number(p);
   $$('#panel .sample-answers button').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.p===p)));
   $('#panel [data-p="commit"]').disabled=false;
 }
 if(a==='sample-next'){
   if(p!=='skip'&&(trial.draft===null||String(trial.draft).trim()===''))return;
   trial.answers.push(p==='skip'?null:trial.draft);
   trial.draft=null;
   if(trial.answers.length===6)sampleEnd();else sampleStep();
 }
}
