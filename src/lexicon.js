/* NEONLEX bilingual learner dictionary. All entries and examples are local. */
const talkIndex=new Map(TALK.map(x=>[x.key,x]));
const otherForms=new Map();
for(const w of TALK)for(const term of w.variants||[]){
 const words=otherForms.get(term)||[];words.push(w.key);otherForms.set(term,words);
}
const localKey=key=>talkIndex.get(key)||(BK.valid(key)?BK.index[key]:null);
function lexNormalize(q){
 const clean=BK.normalize(q).replace(/^[“"'(]+|[“”"'.,!？?！。…）)]+$/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/^(wi[ -]?fi)$/.test(clean))return 'wi-fi';
 return clean;
}
function lexTerms(text){
 const q=lexNormalize(text);
 if(!q)return [];
 const parts=BK.forms(q);
 if(talkIndex.has(q))parts.unshift(q);
 parts.push(...(otherForms.get(q)||[]));
 return [...new Set(parts)];
}
const shortForms={"i'm":"be","it's":"be","you're":"be","we're":"be","i'd":"would","i'll":"will","you'll":"will","i've":"have","we've":"have","don't":"do","doesn't":"do","didn't":"do","can't":"can","won't":"will","isn't":"be","aren't":"be","let's":"let","there's":"be","that's":"be","couldn't":"could","wouldn't":"would",
 "they're":"be","he's":"be","she's":"be","here's":"be","what's":"be","who's":"be","where's":"be","when's":"be","how's":"be",
 "we'll":"will","they'll":"will","he'll":"will","she'll":"will","it'll":"will","you've":"have","they've":"have","haven't":"have","hasn't":"have","hadn't":"have",
 "we'd":"would","you'd":"would","they'd":"would","he'd":"would","she'd":"would","shouldn't":"should","mustn't":"must","wasn't":"be","weren't":"be",
 "could've":"could","should've":"should","would've":"would","might've":"might","cannot":"can"};
function lexToken(word){
 const key=lexNormalize(word);
 const k=lexTerms(key)[0]||shortForms[key]||lexTerms(key.replace(/'s$/,''))[0];
 return k&&localKey(k)?button('lex-word',txt(word),'lx-token'+(word.length<3?' lx-short-'+word.length:''),k,L('查词 ','Look up ')+word):txt(word);
}
function lexLine(text,target='',linkTarget=false){
 // Leave the focus expression intact, including spaces, and never put a button inside a button.
 function show(line){
   const bits=line.split(/([a-zA-ZÀ-ÖØ-öø-ÿ]+(?:['’ʼ\u2010\u2011\-][a-zA-ZÀ-ÖØ-öø-ÿ]+)*)/);
   return bits.map((w,i)=>{
     if(!(i%2))return txt(w);
     const node=lexToken(w),suffix=(bits[i+1]||'').match(/^[.,;:!?…)”’"\]]{1,3}/)?.[0];
     if(!suffix||w.length>18)return node;
     bits[i+1]=bits[i+1].slice(suffix.length);
     return '<span class="lx-join">'+node+txt(suffix)+'</span>';
   }).join('');
 }
 const pos=target?M.locate(text,target)[0]??-1:-1;
 if(pos<0)return show(text);
 const middle='<em>'+(linkTarget?show:txt)(text.slice(pos,pos+target.length))+'</em>',rest=text.slice(pos+target.length);
 const suffix=target.length<=18&&!target.includes(' ')&&rest.match(/^[.,;:!?…)”’"\]]{1,3}/)?.[0];
 return show(text.slice(0,pos))+(suffix?'<span class="lx-join">'+middle+txt(suffix)+'</span>'+show(rest.slice(suffix.length)):middle+show(rest));
}
function lexCaption(en){
 const links=lexTerms(en);
 if(!links.length)return '';
 return button('lex-word',ico('BookA',19)+L('<span>霓语双解</span><small>英文释义与用法</small>','<span>Dictionary</span><small>Definitions & usage</small>')+ico('ChevronRight',17),'lx-jump',links[0]);
}
function lexSound(w,alt=false){
 const r=alt?w.reading:null;
 return audioB(alt?w.key+'|alt':w.en,alt?'subtle':'',L('朗读 ','Play ')+w.en+(r?L(' 的另一读音 /',' alternate sound /')+r.sound+'/':''));
}
function lexSense(n,pos,zh,en,extra=''){
 return '<div class="lx-sense"><div><i>'+n+'</i><span>'+esc(partOfSpeech(pos))+'</span><strong>'+esc(englishMode?'':zh)+'</strong></div>'+
 (en?'<p lang="en">'+lexLine(en)+'</p>':'')+extra+'</div>';
}
function lexExample(en,zh,target,cls=''){
 if(!en)return '';
 const sound=VOICE.locate(en)?audioB(en,'subtle',L('听示范 · ','Play · ')+en):'';
 return '<div class="lx-example '+cls+'"><div><p lang="en">'+lexLine(en,target)+'</p>'+(englishMode?'':'<p class="cn">'+esc(zh)+'</p>')+'</div>'+sound+'</div>';
}
function lexSoundRow(w){
 const r=w.reading;
 if(!r)return '';
 return '<div class="bk-alt-sound lx-alt"><div><span>'+esc(partOfSpeech(r.tag))+'</span> <b lang="en">/'+esc(r.sound)+'/</b> '+esc(readingClue(w))+'</div>'+lexSound(w,true)+'</div>';
}
function lexHeading(w,star){
 return '<div class="bk-term-head"><div class="'+wordTitleClass(w)+'"><h1 lang="en">'+txt(w.en)+'</h1>'+lexSound(w)+'</div>'+star+'</div>'+
 L('<p class="ipa" lang="en-US">美 &nbsp;/','<p class="ipa" lang="en-US">US &nbsp;/')+esc(w.ipa)+'/</p>';
}
function lexRelated(w){
 const q=w.key;
 const set=phrasePool.filter(x=>x.key!==q&&x.key.split(' ').includes(q));
 const relation={
   'as':['like','as long as','as soon as','as well as'],'if':['whether','if you have time'],
   "can't":['can','cannot','could',"couldn't"],"i'd":['would','had','would like'],"don't":['do',"doesn't","didn't"],"it's":['its','it','is','has'],
   'a little':['a few','little','a bit','a little more'],'a few':['a little','few','a couple of'],
   'in time':['on time','time'],'on time':['in time','time'],'be used to':['used to','use'],'used to':['be used to','use'],
   'little':['a little','few','a little bit'],'few':['a few','little'],'a':['a little','an','a few','a cup of'],
   'a little more':['a little','a little more time','a little more slowly']
 };
 const items=[...new Set([w.pair?.other,...(relation[q]||[]),...set.map(x=>x.key)])].filter(k=>k&&localKey(k)).slice(0,5);
 return items.length?L('<div class="lx-rel"><span>一起学</span>','<div class="lx-rel"><span>Related</span>')+items.map(k=>button('lex-word',txt(localKey(k).en),'soft-btn tiny',k)).join('')+'</div>':'';
}
function lexNuance(w){
 if(!w.nearby)return '';
 return w.nearby.map(({keys,note})=>{
   const head=keys.join(' / ');
   const line=k=>{
     const t=BK.index[k],u=t.usage;
     const word=button('lex-word','<b lang="en">'+txt(t.en)+'</b>'+ico('ChevronRight',14),'text-btn',t.key);
     return '<div class="lx-near-example"><div>'+(k===w.key?'<b lang="en">'+txt(t.en)+'</b>':word)+
       '<p lang="en">'+emphasize(u.en,t.en)+'</p><small>'+esc(englishMode?t.def:u.zh)+'</small></div>'+audioB(u.en,'subtle',L('听搭配 ','Play phrase ')+u.en)+'</div>';
   };
   return L('<details class="lx-near"><summary><span>辨析</span><b lang="en">','<details class="lx-near"><summary><span>Compare</span><b lang="en">')+txt(head)+'</b>'+ico('ChevronDown',17)+'</summary>'+
    (englishMode?'':'<p>'+esc(note)+'</p>')+keys.map(line).join('')+'</details>';
 }).join('');
}
function lexTip(w){
 const info=englishMode?(w.coach>=0?EN_TEXT.cues[w.coach]:''):lexNotes[w.key]||w.note;
 return info?'<div class="note lx-note">'+ico('Lightbulb',18)+'<div>'+esc(info)+'</div></div>':'';
}
let exampleBank;
function sentenceBank(){
 return exampleBank||=WordbayExamples.index(BK,TALK,BASE,SCENES,EAR,PATTERNS,M);
}
function lexAudioExamples(w,long){
 const all=sentenceBank().examples(w.key),first=all[0];
 if(!first)return lexExample(w.ex,w.tr,w.en);
 const one=x=>lexExample(x.en,x.zh,w.en);
 const top=one(first);
 if(all.length===1||!long)return top;
 const more=all.slice(1,5);
 return top+'<details class="lx-usage"><summary>'+ico('BookOpen',16)+L('<b>更多例句</b><small>','<b>More examples</b><small>')+more.length+L(' 句</small>',' lines</small>')+ico('ChevronDown',16)+'</summary>'+
   more.map(one).join('')+'</details>';
}
// A short, ungraded round, kept only inside the current dictionary trail.
function lxShuffle(list){return M.shuffled(list,Math.floor(Math.random()*0xffffffff))}
function lxRound(w,again,first){
 const all=w.senses.map((_,i)=>i);
 const order=lxShuffle(again||all);
 if(order.includes(first))order.unshift(order.splice(order.indexOf(first),1)[0]);
 return {order,answers:[],pos:0,choices:lxShuffle(all),retry:!!again};
}
function lxQuestion(w,r){
 const {order,answers,pos,choices,retry}=r,list=w.senses;
 const n=order[pos],q=list[n],pick=answers[pos],done=pick!==undefined,ok=pick===n;
 const wrong=order.filter((x,i)=>answers[i]!==undefined&&answers[i]!==x);
 const end=pos===order.length-1;
 const head='<div class="lx-check-head"><b>'+(retry?L('错句重练','Retry misses'):L('句中选义','Meaning in context'))+'</b><span>'+(pos+1)+' / '+order.length+'</span></div>';
 const prompt='<div class="lx-check-line"><p lang="en">'+lexLine(q.en,w.key)+'</p>'+audioB(q.en,'subtle',L('听这一句 · ','Play · ')+q.en)+'</div>';
 const options='<div class="lx-check-options">'+choices.map(i=>
   button('lex-pick',esc(englishMode?list[i].gloss:list[i].cn)+(done&&i===n?ico('Check',17):done&&i===pick?ico('X',17):''),
   done?(i===n?'hit':i===pick?'miss':''):'',i,'',done?'disabled':'')).join('')+'</div>';
 const next=button(end?(wrong.length?'lex-wrong':'lex-again'):'lex-next',end?(wrong.length?L('重练 ','Retry ')+wrong.length+L(' 句',' lines'):L('再练一轮','Another round')):L('下一句','Next'), 'soft-btn tiny');
 const answer=done?'<div class="lx-check-feedback" tabindex="-1" role="status">'+
   '<strong class="'+(ok?'good':'amend')+'">'+(ok?L('答对了','Correct'):L('这里是「','Here it means “')+esc(englishMode?q.gloss:q.cn)+L('」','”'))+'</strong>'+
   '<b lang="en">'+txt(q.focus)+'</b><p lang="en">'+lexLine(q.gloss)+'</p>'+(englishMode?'':'<p>'+esc(q.zh)+'</p>')+
   '<div class="lx-check-footer"><span>'+(end?L('本轮答对 ','Correct ')+(order.length-wrong.length)+' / '+order.length:'')+'</span>'+next+'</div></div>':
   L('<div class="lx-check-meta">选出画线词在句中的意思</div>','<div class="lx-check-meta">Choose the meaning of the highlighted word</div>');
 return '<div class="lx-round" data-round="'+esc(JSON.stringify(r))+'">'+head+prompt+(done?options+answer:answer+options)+'</div>';
}
function lxMeanings(w){
 if(!w.senses)return '';
 const lines=w.senses.map(q=>'<div class="lx-check-item"><p><b lang="en">'+txt(q.focus)+'</b>'+(englishMode?'':' · '+esc(q.cn))+'</p>'+
   '<p lang="en">'+lexLine(q.gloss)+'</p>'+lexExample(q.en,q.zh,q.focus)+'</div>').join('');
 const options=BK.senseKeys.slice().sort().map(k=>k===w.key?'<b aria-current="true">'+txt(w.en)+'</b>':button('lex-usage',txt(BK.index[k].en),'',k)).join('');
 return '<details class="lx-check" data-key="'+w.key+'"><summary>'+ico('BookOpen',17)+L('<b>一词多义</b><span>','<b>Word senses</b><span>')+w.senses.length+L(' 种用法</span>',' senses</span>')+ico('ChevronDown',16)+'</summary>'+
   lxQuestion(w,lxRound(w))+
   L('<details class="lx-index"><summary>对照全部用法','<details class="lx-index"><summary>Compare all senses')+ico('ChevronDown',15)+'</summary>'+lines+'</details>'+
   L('<details class="lx-picker"><summary>换个词练习 <small>','<details class="lx-picker"><summary>Try another word <small>')+BK.senseKeys.length+L(' 词</small>',' words</small>')+ico('ChevronDown',15)+'</summary><div>'+options+'</div></details></details>';
}
function lxAlign(detail){
 const area=detail?.closest('.sheet-scroll');
 if(!area)return;
 area.scrollTop+=detail.getBoundingClientRect().top-area.getBoundingClientRect().top-10;
}
function lxEnter(key,first){
 if(!BK.valid(key)||!BK.index[key].senses)return;
 lexOpen(key);
 const detail=panel.querySelector('.lx-check');
 if(!detail)return;
 const w=BK.index[key];
 if(w.senses[first])detail.querySelector('.lx-round').outerHTML=lxQuestion(w,lxRound(w,null,first));
 detail.open=true;lxAlign(detail);detail.querySelector('summary').focus({preventScroll:true});
}
function lxChoose(a,k,el){
 const box=el.closest('.lx-check'),body=el.closest('.lx-round');
 if(!body||!box||!box.contains(body)||!box.isConnected)return;
 const w=BK.index[box.dataset.key];
 let r=JSON.parse(body.dataset.round);
 const pending=r.answers.length===r.pos;
 if(a==='lex-pick'){
   if(!pending||!r.choices.includes(Number(k)))return;
   r.answers.push(Number(k));
 }else{
   if(pending)return;
   if(a==='lex-next'&&r.pos+1<r.order.length){r.pos++;r.choices=lxShuffle(r.choices)}
   else if(a==='lex-again')r=lxRound(w);
   else if(a==='lex-wrong'){
     const wrong=r.order.filter((x,i)=>r.answers[i]!==x);
     if(!wrong.length)return;
     r=lxRound(w,wrong);
   }else return;
   media.stop();
 }
 body.outerHTML=lxQuestion(w,r);
 const feedback=box.querySelector('.lx-check-feedback');
 if(feedback){
   feedback.focus({preventScroll:true});
   feedback.scrollIntoView({block:'nearest'});
 }else{
   lxAlign(box);box.querySelector('.lx-check-line .sound')?.focus({preventScroll:true});
 }
}
function lexMain(w,showStar=true,long=false,omitExample=false){
 let secondary='';
 if(w.more){
   const split=w.more.indexOf(' ');
   secondary=lexSense(2,w.more.slice(0,split),w.more.slice(split+1),w.second);
 }
 const ex=omitExample?'':lexAudioExamples(w,long);
 const practice=long&&ex&&!['cards','recap','run','role','ear','radio','pairs','reader','novel','recollect'].includes(route)?
   button('bk-cloze',ico('PenLine',15)+L('例句填空','Example gap'),'text-btn bk-try',w.key,L('用 ','Practise ')+w.en+L(' 练例句填空',' in context')):'';
 const phrase=w.usage&&(!w.ex||BK.normalize(w.usage.en)!==BK.normalize(w.ex))?lexExample(w.usage.en,w.usage.zh,w.en,'lx-combo'):'';
 return '<div class="bk-details lx-body">'+lexHeading(w,showStar?bkStar(w.key):'')+
   '<div class="lx-senses">'+lexSense(1,w.pos,w.zh,w.def)+secondary+'</div>'+
   lexSoundRow(w)+pairDictionary(w)+(w.alt?L('<p class="bk-alt">另一种拼写 <b lang="en">','<p class="bk-alt">Also spelled <b lang="en">')+esc(w.alt)+'</b></p>':'')+
   (long?lxMeanings(w):'')+
   ((ex||phrase)?L('<div class="row lx-usage-head"><h3 class="lx-label">搭配与例句</h3>','<div class="row lx-usage-head"><h3 class="lx-label">Phrases and examples</h3>')+practice+'</div>'+phrase+ex:'')+
   lexTip(w)+bkCompare(w)+lexNuance(w)+bkForms(w)+lexRelated(w)+(long?litExplore(w.en):'')+'</div>';
}
function lexPhraseStar(w){
 const active=state.lab.stars.includes(w.key);
 return button('lex-star',ico('Bookmark',21),'icon-btn star '+(active?'on':''),w.key,active?L('取消收藏','Unsave word'):w.supplement?L('收藏词条','Save word'):L('收藏表达','Save expression'),A(active));
}
function lexPhrase(w){
 const little=w.key==='a little';
 const focus=Number.isInteger(w.coach)&&w.coach>=0;
 const extra=little?lexSense(2,L('程度','Degree'),L('稍微，有点','slightly'),'to a small degree, often before an adjective or adverb',lexExample('The sleeves are a little tight.',L('这件衣服的袖子有点紧。','These sleeves are slightly tight.'),w.en)):'';
 const coach=focus&&!['cards','run','role','recap','ear','radio','reader','novel','recollect'].includes(route)?
   button('ear-open',ico('AudioLines',19)+L('精听整句与意群','Practise the sentence')+ico('ChevronRight',17),'lx-jump',w.coach):'';
 return '<div class="bk-details lx-body">'+lexHeading(w,lexPhraseStar(w))+
  '<div class="lx-senses">'+lexSense(1,little?L('数量','Amount'):w.pos,little?L('一点儿，少量','a small amount'):w.zh,little?'a small amount of something that you cannot count separately':w.def,lexExample(w.ex,w.tr,w.en))+extra+'</div>'+
   lexTip(w)+(little?pairDictionary(BK.index.a,L('轻读 a 和字母 A','Weak a and the letter A')):'')+coach+(little?button('lex-usage',ico('BookOpen',17)+L('辨一辨 little 的 5 种用法','Five senses of little')+ico('ChevronRight',16),'lx-jump','little'):'')+bkForms(w)+lexRelated(w)+litExplore(w.en)+'</div>';
}
let lexTrail=[];
function lexOpen(k,restore=false){
 const w=localKey(k);if(!w)return;
 const stack=restore?lexTrail:panel.open&&modal==='lex'?lexTrail.slice(-9):[];
 const view=()=>[panel.querySelector('.sheet-scroll').scrollTop,[...panel.querySelectorAll('details')].map(x=>x.open),panel.querySelector('.lx-round')?.dataset.round];
 if(!restore&&panel.open){
   if(modal==='word'||modal==='bk-word'){
     const id=modal==='word'?panel.querySelector('.lex-top [data-a=star]')?.dataset.p:panel.querySelector('[data-a=bk-known]')?.dataset.p;
     if(id)stack.push([modal,id,...view()]);
   }else if(modal==='lex'&&panel.dataset.lex!==k)stack.push(['lex',panel.dataset.lex,...view()]);
 }
 lexTrail=stack;media.stop();
 const back=stack.length?button('lex-back',ico('ChevronLeft',17)+L('返回上一词条','Previous entry'),'text-btn lx-return'):'';
 sheet('lex',L('霓语双解','Dictionary'),back+'<div class="word-detail bk-word-detail">'+(talkIndex.has(k)?lexPhrase(w):lexMain(w,true,true))+'</div>');
 panel.dataset.lex=k;
}
function lexAction(a,k,el){
 if(a==='lex-local'||a==='lex-local-slow'){speakPassage(k,el,a==='lex-local-slow',true);return}
 if(a==='lex-speak'||a==='lex-slow'){speakPassage(k,el,a==='lex-slow');return}
 if(a==='lex-sample'){
   const box=$('#bk-search')||$('#search');
   if(box){box.value=EAR[0].line;box.dispatchEvent(new Event('input',{bubbles:true}));$('.lx-reader')?.scrollIntoView({block:'nearest'})}
   return;
 }
 if(a==='lex-usage'){lxEnter(k);return}
 if(['lex-pick','lex-wrong','lex-again','lex-next'].includes(a)){lxChoose(a,k,el);return}
 if(a==='lex-word'){
   // Keep the same sentence first if a familiar example led to this entry.
   const line=el.closest('p[lang=en],.lx-passage')?.textContent.trim();
   const ix=line&&BK.valid(k)?BK.index[k].senses?.findIndex(x=>BK.normalize(x.en)===BK.normalize(line)):-1;
   if(ix>=0)lxEnter(k,ix);else lexOpen(k);
   return;
 }
 if(a==='lex-star'&&talkIndex.has(k)){
   state.lab.stars=toggle(state.lab.stars,k);persist();el.outerHTML=lexPhraseStar(talkIndex.get(k));
   if(route==='browse')updateBookList();
   if(route==='library'&&$('#shelf-search'))$('#shelf-search').innerHTML=libraryBookSearch();
   return;
 }
 if(a==='lex-back'){
   const prev=lexTrail.pop();
   if(!prev){closePanel();return}
   const [from,id,y,expanded,round]=prev;media.stop();
   if(from==='word')openWord(id);else if(from==='bk-word')bkWordSheet(id);else lexOpen(id,true);
   panel.querySelectorAll('details').forEach((x,i)=>{if(expanded?.[i])x.open=true});
   const box=panel.querySelector('.lx-round');
   if(round&&box&&BK.valid(id)&&BK.index[id].senses)box.outerHTML=lxQuestion(BK.index[id],JSON.parse(round));
   panel.querySelector('.sheet-scroll').scrollTop=y;return;
 }
}
function lexTypo(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 const n=a.length,m=b.length;let i=0;
 while(i<n&&a[i]===b[i])i++;
 if(i===n&&n===m)return false;
 if(n===m)return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
 return a.slice(i+(n>m?1:0))===b.slice(i+(m>n?1:0));
}
function lexMatches(query,stars=false,hidden=false){
 const q=lexNormalize(query),seen=state.lab.stars;
 if(!q&&!stars)return '';
 const supplement=!stars?litDictionaryHit(query.trim(),hidden):'';
 const base=otherForms.get(q);
 let rows=TALK.filter(w=>(!stars||seen.includes(w.key))&&(!q||w.key===q||base?.includes(w.key)||w.key.startsWith(q+' ')||q.length>2&&w.key.includes(q)||gloss(w).toLowerCase().includes(q)));
 let typo=false;
 if(!rows.length&&q.length>=5&&/^[a-z' -]+$/.test(q)){
   rows=TALK.filter(w=>(!stars||seen.includes(w.key))&&lexTypo(q,w.key));typo=!!rows.length;
 }
 if(supplement&&(typo||!rows.length))return supplement;
 if(!rows.length||q.length===1&&BK.valid(q)||(!stars&&BK.valid(q)))return '';
 rows.sort((a,b)=>Number(b.key===q)-Number(a.key===q)||Number(b.key.startsWith(q))-Number(a.key.startsWith(q))||a.key.length-b.key.length);
 const max=stars?rows.length:8;
 return supplement+'<section class="lx-hits"><h3>'+(typo?L('你可能想查','Did you mean'):base&&!talkIndex.has(q)?txt(q)+L(' 的原形',' base form'):stars?L('收藏的词与表达','Saved words and phrases'):L('霓语双解 · 词与表达','Words and phrases'))+'</h3>'+
   rows.slice(0,max).map(w=>'<div class="bk-word">'+audioB(w.en,'subtle',L('朗读 ','Play ')+w.en)+
     button('lex-word','<strong lang="en">'+txt(w.en)+'</strong><small>'+(hidden?L('点击查看释义','Show meaning'):esc(gloss(w)))+'</small>','bk-entry',w.key)+lexPhraseStar(w)+'</div>').join('')+'</section>';
}
function lexSuggestions(){
 return L('<div class="lx-quick"><span>试试</span>','<div class="lx-quick"><span>Try</span>')+['a little','read','record','look forward to'].map(k=>button('lex-word',k,'soft-btn tiny',k)).join('')+button('lex-usage',ico('BookOpen',15)+L('一词多义','Word senses'),'soft-btn tiny','get')+button('lex-sample',ico('TextQuote',15)+L('整句查词','Sentence lookup'),'soft-btn tiny')+button('rd-open',ico('Volume2',15)+L('粘贴朗读','Read aloud'),'soft-btn tiny')+'</div>';
}
