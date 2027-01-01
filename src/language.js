function languageSetting(){
 return '<label class="pref-row english-toggle"><span><b>'+L('英英模式 · English only','English only')+'</b><small>'+L('界面、释义和练习全部切换为英文。随时可以切回来。','Use English for menus, definitions and exercises. Turn off to return to bilingual mode.')+'</small></span><input id="english-only" type="checkbox" role="switch" '+(settings.englishOnly?'checked':'')+'></label>';
}
/* UI language is a view over one course. Persistent IDs, settings groups,
   line offsets, answer keys and learner content keep their original values. */
const labelsEN={全部:'All',基础教育:'School',大学考试:'University',出国考试:'Abroad',日常:'Daily',旅行:'Travel',职场:'Work',社交:'Social',已读:'Read',收藏:'Saved',已学:'Studied',待巩固:'Tricky',自建:'My words',今天:'Today',明天:'Tomorrow',今日学习:'Today',单词学习:'Study',今日英语:'Daily English',计划复习:'Review',学习单词:'Study',场景:'Scene',新词:'New',精听:'Listening',辨音:'Sounds',双解:'Dictionary',辨析:'Contrast',词书:'Book',对话:'Dialogue'};
const wordClassesEN={短语:'phrase',表达:'expression',名词:'n.',形容词:'adj.',副词:'adv.',介词:'prep.',动词:'v.',代词:'pron.',连词:'conj.',称谓:'title',缩写:'short form',短语动词:'phrasal verb',介词短语:'prep. phrase',形容词短语:'adj. phrase',名词短语:'noun phrase',自建:'personal',字母:'letter',强读:'strong',弱读:'weak',也读:'also',动词dive的过去式:'past of dive',过去式和过去分词:'past tense and participle',元音音素前常读:'before a vowel',动词wind的过去式和过去分词:'past of wind','used to 中':'in used to'};
const appLabel=t=>englishMode?(labelsEN[t]||t):t;
const partOfSpeech=t=>englishMode?(wordClassesEN[t]||t):t;
const hanText=t=>/[\u3400-\u9fff]/.test(t||'');
const asEnglish=t=>t&&!hanText(t)?t:'';
const nowLabel=(n,t=today())=>englishMode?(n<t?'Overdue':n===t?'Today':n===t+1?'Tomorrow':timeText(n)):M.pretty(n,t);
const shortBookName=b=>['Primary','Junior','Senior','CET-4','CET-6','TEM-8','IELTS','TOEFL'][b.i];
const englishTopics=['Class time','Greetings','My family','Counting','Colors and shapes','Animals','Fruit and vegetables','Food','At the table','My body','Clothes','At home','Daily actions','Hobbies','Sports','Weather and seasons','Days of the week','Months and holidays','Nature','In town','Travel','Directions','Shopping','Our world','People','Questions','Small useful words','Helping verbs','Things I can do','My day','Sizes','Feelings','Health','Time','Classroom objects','Exploring'];
const bookDescriptions=[
 '36 themes from the classroom to everyday life.',
 'Common verbs, school life and short reading tasks.',
 'Core vocabulary for reading and writing.',
 'Campus life, work and basic academic vocabulary.',
 'Advanced words and academic reading.',
 'Challenging words for English majors and core university vocabulary.',
 'Education, the environment, society and academic language.',
 'Natural science, university lectures and campus life.'
];
const englishUnits=['Weak forms','Linking','Phrasing','Long sentences'];
const originals=new WeakMap();
function langFields(target,version){
 if(!originals.has(target))originals.set(target,Object.fromEntries(Object.keys(version).map(k=>[k,target[k]])));
 Object.assign(target,englishMode?version:originals.get(target));
}
function dictionaryCue(w){
 const native=w?.def||EN_TEXT.items[w?.id];
 if(native)return native;
 const original=asEnglish(w?.zh);
 if(original)return original;
 const key=lexTerms(w?.en||'')[0],match=key&&localKey(key);
 return match?.def||(w?.ex&&asEnglish(w.ex)?w.ex.replace(new RegExp('(?:^|\\b)'+w.en.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&')+'\\b','ig'),'…'):'')||'Personal word · use the audio cue';
}
function gloss(w){return englishMode?dictionaryCue(w):w?.zh||''}
function readingClue(w){
 if(!englishMode)return w.reading?.gloss||'';
 return EN_TEXT.pairs[w.key]?.[1]||asEnglish(w.second)||'';
}
function cueLine(w){
 return englishMode?dictionaryCue(w):w.tr||w.zh;
}
function titleInMode(t){
 if(!englishMode)return t;
 if(!hanText(t))return t;
 return labelsEN[t]||SCENES.find(s=>originals.get(s)?.title===t)?.en||'Practice';
}
function syncLocale(){
 englishMode=state.prefs.englishOnly===true;
 document.documentElement.lang=L('zh-CN','en');
 $('.skip').textContent=L('跳至学习内容','Skip to main content');
 window.WordbayHost?.language?.(englishMode);
 for(const s of SCENES){
   langFields(s,EN_TEXT.course[s.id]);
   const pat=PATTERNS[s.id],p=EN_TEXT.patterns[s.id];
   const old=originals.get(pat)||pat;
   langFields(pat,{zh:p.ask,tr:p.ask,note:p.tip,columns:old.columns.map((c,j)=>({title:p.names[j],options:c.options.map(([,en])=>[en,en])}))});
 }
 for(const b of BK.catalog){
   const title=['Primary English','Junior English','Senior English','College English 4','College English 6','English Majors 8','IELTS','TOEFL'][b.i];
   langFields(b,{short:shortBookName(b),title,description:bookDescriptions[b.i],...(b.i===0?{topics:englishTopics}:{})});
 }
 for(const [i,row] of Object.values(WordbayPlacement.sets).flat().entries())langFields(row,EN_TEXT.placement[i]);
 for(const [i,item] of EAR.entries())langFields(item,{topic:englishUnits[i>>3],note:EN_TEXT.cues[i]});
 for(const [key,labels] of Object.entries(EN_TEXT.pairs)){
   const h=BK.index[key].hearing,[one,two]=h.examples;
   langFields(one,{label:labels[0]});langFields(two,{label:labels[1]});
   const note=key==='a'?'In “A little more time” the article is light /ə/, even with a capital letter. Plan A uses the letter name /eɪ/.':
     'Listen for /'+one.sound+'/ in the first example ('+labels[0]+') and /'+two.sound+'/ in the second ('+labels[1]+'). Repeat each one in its phrase.';
   langFields(h,{note});
 }
 passage.zh=false;passage.translated=[];ear.zh=false;
 exampleBank=null;captionIndex=null;
 modes=modeLabels();tabs=tabLabels();bookChoices=getBookChoices();bkFilters=getBookFilters();repairLabels=getRepairLabels();
}

function testCue(w){
 const meaning=dictionaryCue(w);
 const names=new Set([w.key,w.alt,w.en].filter(Boolean).map(RC.norm));
 return RC.split(meaning).map((part,i)=>i%2&&names.has(RC.norm(part))?'…':part).join('');
}
function localizedError(reason){
 if(!englishMode||!hanText(reason))return reason;
 return ({
 '一次最多粘贴 10 万个字符，请分批添加。':'Paste up to 100,000 characters at a time.',
 '每次最多导入 200 行，请分批添加。':'Import up to 200 lines at once.',
 '请分别填写英文、中文。例句与译文选填。':'Enter the word and definition in separate fields. An example and note are optional.',
 '已达到自建词条容量':'Your personal word list is full.',
 '请填写英文单词或短语和简短释义':'Enter a word or phrase and a short definition.',
 '英文中请使用单个空格':'Use one space between words.',
 '请让目标词在例句中独立出现一次，去掉下划线':'Use the complete word once in the example, without underscores.',
 '例句中要包含完整的目标词，或留空':'Use the complete target word in the example or leave it blank.'
 })[reason]||'Check this entry and try again.';
}
function englishLicense(){return EN_TEXT.notice}
