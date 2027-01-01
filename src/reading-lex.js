/* A layered local dictionary for public-domain fiction and imported texts.
   Keep spelling, grammatical lemma and the sense suggested by the sentence separate. */
(function(root){
'use strict';
const contractions={
 "i'm":"I am","i'll":"I will","i've":"I have","i'd":"I would or I had","don't":"do not","can't":"cannot","couldn't":"could not",
 "wouldn't":"would not","shouldn't":"should not","won't":"will not","mustn't":"must not","doesn't":"does not","didn't":"did not",
 "isn't":"is not","aren't":"are not","wasn't":"was not","weren't":"were not","haven't":"have not","hasn't":"has not","hadn't":"had not",
 "let's":"let us","it's":"it is or it has","that's":"that is or that has","who's":"who is or who has","where's":"where is",
 "what's":"what is or what has","how's":"how is","here's":"here is","there's":"there is or there has",
 "he's":"he is or he has","she's":"she is or she has","you're":"you are","we're":"we are","they're":"they are",
 "you've":"you have","we've":"we have","they've":"they have","we'll":"we will","you'll":"you will","she'll":"she will",
 "he'll":"he will","it'll":"it will","they'll":"they will","could've":"could have","should've":"should have","would've":"would have",
 "they'd":"they would or they had","he'd":"he would or he had","she'd":"she would or she had","you'd":"you would or you had","we'd":"we would or we had"
};
const special={
 'saw':['see','看见，见到','noticed something with the eyes'],
 'found':['find','发现，找到','discovered something or came upon it'],
 'rose':['rise','升起，站起身','moved up or got to one’s feet'],
 'left':['leave','离开，留下','went away from a place or allowed something to remain'],
 'felt':['feel','感到，觉得','experienced a feeling or noticed something by touch'],
 'fell':['fall','落下，跌倒','moved down suddenly or lost balance'],
 'told':['tell','告诉，讲述','gave someone information or a story'],
 'heard':['hear','听见，听说','became aware of a sound or received news'],
 'lay':['lie','躺着，位于','rested in a flat position or was situated somewhere'],
 'lost':['lose','失去，丢失','no longer had something or could not find it'],
 'bound':['bind','捆住，束缚','tied or held firmly'],
 'meant':['mean','意思是，意指','intended to express a particular idea'],
 'went':['go','去，走','moved from one place to another'],
 'began':['begin','开始','started doing something']
};
const expressions=[
 ["however little","无论多么少","no matter how little"],
 ["made no answer","没有回答","did not reply"],
 ["no objection to","不反对","no reason to oppose something"],
 ["take possession","接收，开始占有或入住","take control of a place or move into it"],
 ["to be sure","当然，毫无疑问","certainly"],
 ["no occasion for","没有必要","no need for something"],
 ["by themselves","她们自己，单独地","on their own"],
 ["grown up","长大成人的","adult or fully grown"],
 ["on that account","由于那个缘故","for that reason"],
 ["in general","通常，一般来说","usually or in most cases"],
 ["i dare say","我想，大概","I suppose"],
 ["a few lines","几行字，简短的信笺","a short written message"],
 ["good humoured","和善的，脾气好的","cheerful and friendly"],
 ["take delight in","以……为乐","greatly enjoy something"],
 ["get over it","从中恢复过来","recover from it"],
 ["three and twenty","二十三（旧式表达）","an older way of saying twenty-three"],
 ["quick parts","敏捷的才思","intelligence and quick understanding"],
 ["mean understanding","平庸的智力","limited intelligence"],
 ["the business of her life","她一生的头等大事","her main purpose in life"],
 ['a chaise and four','四马拉的轻便马车','a light carriage pulled by four horses'],
 ['give over','停止，不再','stop doing something'],['fall in love with','爱上','begin to love someone'],
 ['depend upon it','请相信这一点','you can be sure of it'],['throw in a good word','顺带美言几句','say something in support of someone'],
 ['once or twice','一两次','on one or two occasions'],['get tired of','对……感到厌倦','to start feeling bored with something'],
 ['tired of','厌倦，腻烦','bored with something that continues for too long'],['out of reach','够不到','too far away to touch or get'],
 ['all in vain','全都白费了','with no success at all'],['in vain','徒劳地','without getting the result you hoped for'],
 ['give up','放弃，停止尝试','to stop trying to do something'],['gave up','放弃了','stopped trying to do something'],
 ['as soon as','一……就……','immediately after something happens'],['as well as','除了……以外还','in addition to'],
 ['as if','好像，仿佛','in a way that makes something seem true'],['at once','马上，同时','immediately or at the same time'],
 ['by the way','顺便说一句','used to introduce a different subject'],['after all','毕竟，终究','used to introduce a reason or a surprising result'],
 ['at last','终于','after a long wait'],['at first','最初','in the beginning'],['no longer','不再','not now, although it used to be true'],
 ['a little','一点儿，稍微','a small amount or to a small degree'],['a few','几个，一些','a small number of things'],
 ['a great deal','大量，很多','a large amount'],['a good deal','很多，相当多','a considerable amount'],
 ['a good fortune','一大笔财产','a substantial amount of money or property'],['in possession of','拥有','having or owning something'],
 ['in want of','需要，缺少','needing or lacking something'],['for the sake of','为了……的缘故','in order to help or benefit someone or something'],
 ['on the contrary','恰恰相反','used to say that the opposite is true'],['of course','当然','as you would expect'],
 ['in spite of','尽管','although something might prevent it'],['as far as','远达；就……而言','up to a point or with regard to something'],
 ['so that','以便，因此','in order that, or with the result that'],['in the midst of','在……的中间','in the middle of a place or event'],
 ['instead of','代替，而没有','in place of something else'],['in front of','在……前面','on the forward side of something'],
 ['on the other hand','另一方面','used to introduce a contrasting point'],['made up his mind','他下定决心','decided firmly what to do'],
 ['made up her mind','她下定决心','decided firmly what to do'],['look after','照顾','to take care of someone or something'],
 ['looked after','照料了','took care of someone or something'],['look for','寻找','to try to find something'],
 ['looked up','抬头看；查找','raised one’s eyes or searched for information'],['look forward to','期待','to feel pleased about a future event'],
 ['peeped into','往里瞥了一眼','looked briefly or secretly inside something'],['out of sight','看不见了','no longer visible'],
 ['to and fro','来回地','back and forth'],['so far','到目前为止','up to this point'],['so as to','为了，以便','in order to'],
 ['turned out','结果是','proved to be the case'],['as long as','只要；长达','provided that, or for the entire time'],
 ['take care of','照看，处理','to be responsible for someone or something'],['as a matter of fact','事实上','used to add or correct a fact'],
 ['at any rate','无论如何，至少','used to return to a point that is certain'],['so much as','甚至，哪怕','even, especially after a negative'],
 ['all at once','突然，同时','suddenly or at the same time'],['one day','有一天','on a particular day in the past or future'],
 ['at the same time','同时','during the same period'],['a long time','很长时间','a long period of time'],
 ['for a moment','片刻','for a short time'],['set off','动身，出发','to begin a journey'],['went on','继续，接着说','continued an activity or continued speaking']
].sort((a,b)=>b[0].length-a[0].length);
function make(R,pack,files,api){
 let index,forms,names;
 function setup(){
   if(index)return;
   const parse=key=>files.unpack(pack[key],5000000).trimEnd().split('\n').map(s=>s.split('\t'));
   const table=key=>new Map(parse(key).map(([k,pos,zh,def])=>[k,{key:k,en:k,zh,def,pos}]));
   const n=table('names'),f=new Map(parse('forms')),i=table('readings');
   names=n;forms=f;index=i;
 }
 function storySense(q,raw,line,start,book){
   const before=R.norm(line.slice(0,start)),after=R.norm(line.slice(start+raw.length)),lower=R.norm(line);
   const noun=/\b(?:a|an|the|his|her|their|my|your|its|our|wooden|red|white|pink|precious|yellow|old|sharp|sweet|beautiful|young|little)$/.test(before);
   const proper=raw[0]!==raw[0]?.toLowerCase();
   function pick(zh,def,pos='n.',key=q){return {zh,def,pos,key,context:true}}
   if(q==='a'||q==='an'){
      if(R.article(line,start,raw))return {...pick('不定冠词，用在单数名词前','an unstressed article before a singular countable noun','art.'),ipa:q==='a'?'ə':'ən'};
      if(raw==='A')return {...pick('字母 A，也可表示编号或等级','the letter A, sometimes used for a label or grade','n.'),ipa:'eɪ'};
   }
   if(q==='little'&&/^(?:girl|boy|child|baby|dog|cat|note|black dog|bed|bird|mouse|rabbit|house|one|red|prince|man|woman|maid|book|thing|door|boat|room|table|sister|brother|people|box)\b/.test(after))return pick('年幼的，小的','young or small in size','adj.');
   if(q==='may'&&!(before.endsWith('in')&&/^[0-9]/.test(after))&&(!proper||/^may\s+(i|we|you|they|he|she|it|this|the|all|there|god)\b/.test(lower))){
     if(/\b(?:you|girls)$/.test(before)&&/^(go|send)\b/.test(after)||proper&&/^(i|we)\b/.test(after))return pick('可以，获准','used to give or ask permission','modal');
     return pick('可能，也许','used to say that something is possible','modal');
   }
   if(q==='that'&&/\b(?:said|knew|heard|replied|says|know|think|truth universally acknowledged|so well fixed in the minds of the surrounding families,|likely)$/.test(before)&&/^(he|she|they|the|a|an|i|it|you|there|we)\b/.test(after))return pick('引出所说、所想或认定的内容','introduces what is said, thought or believed','conj.');
   if(q==='cried'&&(/[!?’”"]/.test(line)&&/(?:[’”"]|,)$/.test(before)||/^(?:he|she|out)\b/.test(after)&&/[!?’”"]/.test(line)))return pick('喊道，大声说','said something in a loud or emotional voice','v.','cry');
   if(q==='returned'&&/^(he|she)\b/.test(after)&&/[’”"]/.test(line))return pick('回答，回应道','said something in reply','v.','return');
   if(q==='little'&&!/\ba$/.test(before)&&/^(?:information|known|did he know|did she know|time|money|hope|doubt|food|water)\b/.test(after))return pick('很少，几乎没有','only a small amount or to a small degree','det.');
   if(q==='his'&&/^lady\b/.test(after)&&book==='pride')return pick('他的，指班纳特先生的','belonging to Mr Bennet here','det.');
   if(book==='pride'){
     if(q==='long'&&proper&&/\bmrs\.?$/.test(before))return pick('朗，班纳特太太的邻居的姓','the surname of a neighbour, Mrs Long','name');
     if(q==='morris'&&proper&&/\bmr\.?$/.test(before))return pick('莫里斯，和宾利谈妥租房事宜的人','the surname of the man who makes the rental agreement with Bingley','name');
     if(q==='park'&&/netherfield$/.test(before))return pick('庄园，地名的一部分','part of the name of a country estate','name');
     if(q==='lady'&&/\bhis$/.test(before))return pick('夫人，妻子','his wife, in this older usage');
     if(q==='lady'&&proper&&/^lucas\b/.test(after))return pick('夫人，用于称呼卢卡斯爵士的妻子','a title for the wife of Sir William Lucas','title');
     if(q==='taken'&&/netherfield|who has taken it/.test(lower))return pick('租下','agreed to rent a house or estate','v.','take');
     if(q==='single'&&/married|my dear, to be sure/.test(lower))return pick('未婚的，单身的','not married','adj.');
     if(q==='must'&&/^be in want/.test(after))return pick('想必，一定','used to present a conclusion as certain','modal');
     if(q==='however'&&/^little known/.test(after))return pick('无论，不管','no matter how','adv.');
     if(q==='views'&&/feelings or/.test(lower))return pick('想法，打算','a person’s plans or opinions');
     if(q==='good'&&/^fortune/.test(after))return pick('相当大的，可观的','large in amount','adj.');
     if(q==='fixed'&&/minds/.test(after))return pick('根深蒂固的','firmly established','adj.');
     if(q==='hearing'&&/^it/.test(after))return pick('听这件事','listening to what is said','v.','hear');
     if(q==='invitation'&&/enough/.test(after))return pick('开口讲下去的许可','a signal that she can go on speaking');
     if(q==='why'&&/^,\s*my dear/.test(after))return pick('哎，唉呀（引出话题）','used to introduce an explanation','interj.');
     if(q==='place'&&/see the$/.test(before))return pick('房产，庄园','the house and grounds being offered for rent');
     if(q==='occasion'&&/\bno$/.test(before))return pick('必要，理由','a need or reason to do something');
     if(q==='party'&&/best of the$/.test(before))return pick('同行的一群人','a group of people going somewhere together');
     if(q==='handsome'&&/jane|girls/.test(lower))return pick('漂亮的，容貌出众的','attractive in appearance','adj.');
     if(q==='share'&&/^of beauty/.test(after))return pick('一份，应有的份额','an amount of something that belongs to someone');
     if(q==='pretend'&&/^to be anything/.test(after))return pick('自称，声称','claim to be something','v.');
     if(q==='engage'&&/^for\b/.test(after))return pick('答应，承诺','promise to do something','v.');
     if(q==='over'&&/^scrupulous/.test(after))return pick('过于，太','to an excessive degree','adv.');
     if(q==='lines'&&/send a few$/.test(before))return pick('几行字，简短的信笺','a short written message');
     if(q==='hearty'&&/^consent/.test(after))return pick('真诚的，衷心的','warm and sincere','adj.');
     if(q==='desire'&&/^you will/.test(after))return pick('希望，要求','ask or wish someone to do something','v.');
     if(q==='humoured'&&/\bgood$/.test(before))return pick('脾气好的，和善的','pleasant and cheerful in manner','adj.');
     if(q==='recommend'&&/^them/.test(after))return pick('使她们讨人喜欢','make them seem attractive or worthy','v.');
     if(q==='like'&&/^other girls/.test(after))return pick('像，和……一样','similar to','prep.');
     if(q==='abuse'&&/^your own children/.test(after))return pick('说坏话，责骂','speak harshly about someone','v.');
     if(q==='poor'&&/^nerves/.test(after))return pick('可怜的，令人同情的','deserving sympathy','adj.');
     if(q==='nerves'&&/old friends/.test(lower))return pick('神经，焦虑的情绪','feelings of anxiety or tension');
     if(q==='mistake'&&/^me\b/.test(after))return pick('误解','understand someone incorrectly','v.');
     if(q==='since'&&/^you will not visit/.test(after))return pick('既然，因为','because','conj.');
     if(q==='quick'&&/^parts/.test(after))return pick('敏捷的，机智的','able to think and understand rapidly','adj.');
     if(q==='develop'&&/her mind was less/.test(lower))return pick('看透，弄明白','uncover and understand','v.');
     if(q==='understanding'&&/\bmean$/.test(before))return pick('理解力，智力','the ability to think and learn');
     if(q==='uncertain'&&/^temper/.test(after))return pick('捉摸不定的，易变的','changing in an unpredictable way','adj.');
     if(q==='business'&&/^of her life/.test(after))return pick('头等大事，主要目标','the main purpose of her life');
     if(q==='news'&&/\bvisiting and$/.test(before))return pick('邻里间的消息、闲谈','reports about people and events in the neighbourhood');
   }
   if(book==='pride'){
     if(q==='let'&&/\bis$/.test(before))return pick('出租，租出去','rented out to someone','v.');
     if(q==='want'&&/\bin$/.test(before)&&/^of\b/.test(after))return pick('需要，缺少','a need for something','n.');
     if(q==='design'&&/settling here|design! nonsense/.test(lower))return pick('意图，目的','what someone intends to achieve','n.');
     if(q==='establishment'&&/daughters|for one of them/.test(lower))return pick('婚后安定而体面的生活','a secure home and social position gained by marriage');
     if(q==='parts'&&/\bquick$/.test(before))return pick('才智，心智','abilities of the mind','n.');
     if(q==='quickness'&&/sisters/.test(lower))return pick('机敏，悟性','the ability to think and understand quickly');
     if(q==='mean'&&/^understanding\b/.test(after))return pick('平庸的，低下的','of poor quality or limited ability','adj.');
     if(q==='information'&&/little information/.test(lower))return pick('学识，见闻','knowledge that someone has acquired');
     if(q==='nerves'&&/she|mention|respect|poor/.test(lower))return pick('神经紧张，情绪不安','worry or emotional sensitivity');
     if(q==='chaise')return pick('旧式轻便马车','a light horse-drawn carriage');
     if(q==='michaelmas')return pick('米迦勒节（9 月 29 日）','a traditional feast on September 29 and one of the English quarter days','name');
     if(q==='bingley')return pick('宾利，租下尼日斐花园的富有青年','the wealthy young man who rents Netherfield Park','name');
     if(q==='netherfield')return pick('尼日斐，宾利租住的庄园','the estate rented by Mr Bingley','name');
     if(q==='lizzy')return pick('伊丽莎白的昵称','a familiar name for Elizabeth Bennet','name');
     if(q==='reserve'&&/caprice/.test(lower))return pick('寡言，矜持','a tendency to keep thoughts and feelings private');
     if(q==='settling'&&/^here\b/.test(after))return pick('在此定居','coming to live here','v.','settle');
   }
   if(proper){
     if(q==='buck'&&book==='wild')return pick('巴克，故事中的大狗','the dog at the centre of The Call of the Wild','name');
     if(q==='silver'&&book==='island')return pick('西尔弗，船上的厨师','Long John Silver, the ship’s cook','name');
     if(q==='mary'&&book==='pride')return pick('玛丽，班纳特家的三女儿','the middle Bennet sister','name');
     if(q==='march'&&after.startsWith('hare'))return pick('三月兔，故事中的角色','part of the name of the March Hare','name');
     if(q==='miss'&&!/^(?:the|an?|my|it|you)\b/.test(after))return pick('小姐，常置于姓氏前','a title used before a woman’s name','title');
     if(q==='mr'||q==='mrs'||q==='dr')return pick(q==='mr'?'先生':q==='mrs'?'夫人':'医生，博士',q==='mr'?'a title for a man':q==='mrs'?'a title for a married woman':'a title for a doctor','title');
   }
   if(q==='bank'&&(/\b(?:river|water|brook|stream|shore|lake|grass|sitting by|swim|boat|sand)\b/.test(lower)||book==='alice'&&before.endsWith('on the')))return pick('河岸，水边的斜坡','the ground along the edge of a river or lake');
   if(q==='bank'&&/\b(?:money|account|cash|deposit|loan|credit)\b/.test(lower))return pick('银行','a place where people keep or borrow money');
   if(q==='close'&&/^(?:by|to|at hand|behind|beside)\b/.test(after))return {...pick('紧靠，离得很近','a short distance away','adv.'),ipa:'kloʊs',sound:'close|alt'};
   if(q==='thought'&&(!noun||/^(?:he|she|alice|i|they|that)\b/.test(after)))return pick('想，认为','had an idea or opinion in mind','v.','think');
   if(q==='beginning'&&after.startsWith('to '))return pick('开始，正要','starting to do or experience something','v.','begin');
   if(q==='reading'&&/\b(was|is|were|are|been|am|kept)$/.test(before))return pick('正在读','looking at written words and understanding them','v.','read');
   if(q==='watch'&&/^(?:the|it|them|him|her|how|me)\b/.test(after)&&!noun)return pick('观看，观察','to look at someone or something for a time','v.');
   if(q==='present'&&/^(?:moment|time|state|situation|condition)\b/.test(after))return pick('现在的，当前的','existing or happening now','adj.');
   if(q==='right'&&/^(?:hand|arm|side|leg|foot|eye|ear|shoulder)\b/.test(after))return pick('右边的','on the side opposite to the left','adj.');
   if(q==='light'&&/^(?:blue|green|pink|yellow|colour|gray|grey)\b/.test(after))return pick('浅色的，淡的','pale in colour','adj.');
   if(q==='kind'&&/^(?:of)\b/.test(after))return pick('种类，类型','a group of things of the same type');
   if(q==='like'&&/\b(look|looked|looks|sound|sounded|sounds|are|am|was|were|is|felt|feel|seemed|seems|just)$/.test(before))return pick('像，如同','similar to someone or something','prep.');
   if(q==='fine'&&/^(bunches|day|weather|looking|morning|house|clothes|fellow|young|fruit|horse|thing|sight)\b/.test(after))return pick('很好的，漂亮的','of very good quality or pleasing to see','adj.');
   if(q==='saw'&&noun)return pick('锯子','a tool with a row of sharp teeth for cutting wood');
   if(q==='rose'&&(noun||/\b(garden|flowers?|petal|thorn|nightingale)\b/.test(lower)&&!/^up\b/.test(after)))return pick('玫瑰','a garden flower with layers of petals and often a sweet smell');
   if(q==='left'&&(/^((hand|side|arm|leg|foot|ear|eye)|of)\b/.test(after)||/\b(turn|turned|the|your|on his|on her)$/.test(before)))return pick('左边的，向左','on the side opposite to the right','adj. / adv.');
   if(q==='left'&&/\b(nothing|no one|nobody|only|little|few|any|anything|was|is|are|were)$/.test(before))return pick('剩下的，留下的','still remaining','adj.');
   if(q==='well'&&/^(water|in the garden)\b/.test(after)||q==='well'&&noun&&/\b(water|deep|bucket|fell)\b/.test(lower))return pick('水井','a deep hole from which water is drawn');
   if(q==='use'&&/\b(the|no|of any|much|little|what)$/.test(before))return {...pick('用途，用处','the purpose or benefit of something'),sound:'use|alt',ipa:'juːs'};
   if(q==='watch'&&(/\b(pocket|time|gold|waistcoat|took out|clock|hour|wrist)\b/.test(lower)&&noun||before.endsWith('pocket')))return pick('手表，怀表','a small clock carried in a pocket or worn on the wrist');
   if(q==='tired'&&/^of\b/.test(after))return pick('感到厌倦的，腻烦的','feeling bored with something that has continued too long','adj.');
   if(q==='fortune'&&/\b(possession|wealth|money|pounds|inherit|large|considerable|family)\b/.test(lower))return pick('一大笔钱，财产','a large amount of money or property');
   if(q==='want'&&before.endsWith('in')&&after.startsWith('of'))return pick('缺乏，需要','the state of needing something');
   if(q==='truth')return pick('事实，真相，真理','something that is true');
   if(q==='single'&&/^(man|woman)\b/.test(after))return pick('未婚的，单身的','not married','adj.');
   if(q==='trained'&&/\b(vine|trellis|plant)\b/.test(lower))return pick('使植物沿支架生长','guided a plant to grow in a particular direction','v.','train');
   if(q==='trouble'&&after.startsWith('was brewing'))return pick('麻烦，祸端','a difficult or dangerous situation');
   if(q==='wind'&&/\b(blow|blew|strong|cold|north|storm|whistl\w*|gust|air|rain|breeze)\b/.test(lower))return pick('风','air moving outside');
   if(q==='found'&&/\b(to|shall|will|can|may|must|could|would)$/.test(before))return pick('创立，建立','to start an organization or town','v.');
   if(q==='felt'&&noun&&after.startsWith('hat'))return pick('毛毡','a thick fabric made by pressing fibres together');
   if(q==='lay'&&/^(the|a|his|her|their|your|my|eggs?)\b/.test(after))return pick('放置，铺设','to put something down carefully','v.');
   if(q==='bound'&&/^for\b/.test(after))return pick('前往……的','travelling towards a place','adj.');
   if(q==='read'&&/\b(had|has|have|yesterday|already|once)$/.test(before))return {...pick('读过（过去式或过去分词）','looked at and understood written words in the past','v.'),sound:'read|alt',ipa:'red'};
   if(own(special,q)){
      const [k,z,d]=special[q];return pick(z,d,'v.',k);
   }
   if(own(contractions,q))return pick('缩写形式 '+contractions[q],'short for '+contractions[q],'abbr.');
   return null;
 }
 function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
 function lookup(raw,line=raw,start=0,book=''){
   const key=R.norm(raw);
   if(!key||key.length>80)return null;
   const q=key.replace(/'s$/,'');
   const sense=storySense(key,raw,line,start,book);
   const basic=api.terms(key).map(api.local).filter(Boolean);
   const proper=raw.charAt(0)!==raw.charAt(0).toLowerCase();
   if(!sense&&(!basic.length||proper||key!==q))setup();
   const name=proper&&names?.get(q);
   const word=sense?api.local(sense.key)||basic[0]:name||basic[0];
   let base=word;
   if(!base){
     setup();
     const form=forms.get(key)||forms.get(q)||q;
     base=index.get(key)||api.local(form)||api.terms(form).map(api.local).find(Boolean)||index.get(form)||names.get(form)||names.get(q);
   }
   const detail=api.novel?.(raw,line,start,book);
   if(!base&&!sense&&!detail)return null;
   const value={...base,...sense,...detail};
   const k=value.key||key;
   if(sense?.ipa===undefined&&sense?.key&&sense.key!==key)delete value.ipa;
   return {raw,key:k,en:name&&!sense?raw.replace(/['’]s$/,''):base?.en||k,zh:value.zh||'',def:value.def||'',pos:({形容词:'adj.',称谓:'title',介词:'prep.',名词:'n.',缩写:'abbr.'})[value.pos]||value.pos||'',ipa:value.ipa||'',
     sound:value.sound||raw,context:!!(sense||detail),more:sense||detail||name?'':value.more||'',second:sense||detail||name?'':value.second||'',
     main:name&&!sense?'':api.local(k)?k:'',word:base};
 }
 function phrase(line,offset,length,book=''){
   const linked=api.expression?.(line,offset,length,book);if(linked)return linked;
   const norm=R.norm(line),shift=line.length-line.trimStart().length;offset-=shift;
   for(const [en,zh,def] of expressions){
     const k=norm.lastIndexOf(en,offset);
     if(en==='a little'&&k>=0&&/^\s+(?:girl|boy|child|baby|dog|cat|note|bird|mouse|rabbit|house|one|red|prince|man|woman|maid|book|thing|door|boat|room|table|sister|brother|people|box)\b/.test(norm.slice(k+en.length)))continue;
     if(k<0||offset+length>k+en.length||/[a-z]/.test(norm[k-1]||'')||/[a-z]/.test(norm[k+en.length]||''))continue;
     return {en,zh,def,key:en,offset:k+shift,term:line.slice(k+shift,k+shift+en.length)};
   }
   return null;
 }
 return {lookup,phrase,setup};
}
if(typeof module!=='undefined'&&module.exports)module.exports={make};else root.WordbayReadLex={make};
})(globalThis);
