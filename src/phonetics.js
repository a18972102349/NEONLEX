/* Offline text-to-phoneme front end for short passages. The entries here are model
   inputs, not the IPA shown in the learner's dictionary. Unknowns fail explicitly. */
(function(root){
'use strict';
const initial='ABCDEFGHIJKLMNOPQRSTUVWXYZ',names='ˈeɪ bˈiː sˈiː dˈiː ˈiː ˈɛf dʒˈiː ˈeɪtʃ ˈaɪ dʒˈeɪ kˈeɪ ˈɛl ˈɛm ˈɛn ˈoʊ pˈiː kjˈuː ˈɑːɹ ˈɛs tˈiː jˈuː vˈiː dˈʌbəljˌuː ˈɛks wˈaɪ zˈiː'.split(' ');
const letter=s=>Array.from(s.toUpperCase(),c=>names[initial.indexOf(c)]).join(' ');
const small='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const decade='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function cardinal(x){
 if(x<20)return [small[x]];
 if(x<100)return [decade[Math.floor(x/10)],...(x%10?cardinal(x%10):[])];
 for(const [n,s] of [[1e9,'billion'],[1e6,'million'],[1e3,'thousand'],[100,'hundred']]){
   if(x>=n)return [...cardinal(Math.floor(x/n)),s,...(x%n?cardinal(x%n):[])];
 }
}
const order={one:'first',two:'second',three:'third',five:'fifth',eight:'eighth',nine:'ninth',twelve:'twelfth'};
function number(t,year=false){
 const out=[],cash=t.startsWith('$'),percent=t.endsWith('%');
 const raw=t.replace(/[$,%]/g,''),rank=/(st|nd|rd|th)$/i.test(raw);
 const [left,right]=raw.replace(/(st|nd|rd|th)$/i,'').split(/[.:]/),n=+left;
 if(raw.includes(':')){
   if(n>23||+right>=60)return null;
   out.push(...cardinal(n));
   if(+right===0)out.push("o'clock");
   else {if(+right<10)out.push('oh');out.push(...cardinal(+right))}
 }else{
   if(n>9999999999||/^0\d/.test(left))out.push(...Array.from(left,x=>small[+x]));
   else if(!cash&&!percent&&!rank&&!right&&!t.includes(',')&&(n>=1100&&n<=1999||n>=2010&&n<=2099&&year)){
     out.push(...cardinal(Math.floor(n/100)));
     if(n%100===0)out.push('hundred');
     else{if(n%100<10)out.push('oh');out.push(...cardinal(n%100))}
   }else out.push(...cardinal(n));
   if(rank){
     const s=out.pop();out.push(order[s]||(s.endsWith('y')?s.slice(0,-1)+'ieth':s+'th'));
   }
   if(cash&&right&&right.length===2){
     if(n===0&&+right>0)out.length=0;
     else out.push(n===1?'dollar':'dollars');
     if(+right>0)out.push(...(n?['and']:[]),...cardinal(+right),+right===1?'cent':'cents');
   }else{
     if(right)out.push('point',...Array.from(right,x=>small[+x]));
     if(cash)out.push(n===1&&!right?'dollar':'dollars');
   }
   if(percent)out.push('percent');
 }
 return out;
}
const common=new Map(Object.entries({
 "it's":"ɪts","let's":"lˈɛts","we're":"wɪɹ","he's":"hiːz","she's":"ʃiːz","that's":"ðæts","there's":"ðɛɹz","they're":"ðɛɹ","i'm":"aɪm","i'll":"aɪl","i've":"aɪv","i'd":"aɪd","you'll":"juːl","you're":"jʊɹ","we'll":"wiːl","we've":"wiːv","we'd":"wiːd","they'll":"ðeɪl","they've":"ðeɪv","he'll":"hiːl","she'll":"ʃiːl","don't":"dˈoʊnt","won't":"wˈoʊnt","didn't":"dˈɪdənt","can't":"kˈænt","shouldn't":"ʃˈʊdənt","wouldn't":"wˈʊdənt","couldn't":"kˈʊdənt","doesn't":"dˈʌzənt","wasn't":"wˈʌzənt","isn't":"ˈɪzənt","could've":"kˈʊdəv","would've":"wˈʊdəv","should've":"ʃˈʊdəv","o'clock":"əklˈɑːk",
 yet:'jˈɛt',ms:'mɪz',mr:'mˈɪstɚ',mrs:'mˈɪsɪz',dr:'dˈɑːktɚ',prof:'pɹəfˈɛsɚ',oh:'ˈoʊ',cents:'sˈɛnts',ielts:'ˈaɪɛlts',toefl:'tˈoʊfəl',okay:'oʊkˈeɪ',ok:'oʊkˈeɪ',ai:'ˌeɪ ˈaɪ',chatgpt:'tʃˈæt dʒˌiː pˌiː tˈiː',app:'ˈæp',apps:'ˈæps',online:'ˌɑːnlˈaɪn',offline:'ˌɔːflˈaɪn',email:'ˈiːmeɪl',blog:'blˈɑːɡ',podcast:'pˈɑːdkˌæst',podcasts:'pˈɑːdkˌæsts',smartphone:'smˈɑːɹtfˌoʊn',wechat:'wˈiːtʃˌæt',shenzhen:'ʃˌɛndʒˈɛn',guangzhou:'ɡwˌɑːŋdʒˈoʊ',be:'biː',here:'hˈɪɹ',cafe:'kæfˈeɪ',latte:'lˈɑːtˌeɪ',caffeine:'kæfˈiːn',today:'tədˈeɪ',into:'ˈɪntuː',another:'ənˈʌðɚ',maybe:'mˈeɪbi',enough:'ɪnˈʌf',want:'wˈɑːnt',does:'dʌz',bought:'bˈɔːt',learned:'lˈɜːɹnd',thought:'θˈɔːt',asked:'ˈæskt',every:'ˈɛvɹi',hello:'həlˈoʊ',again:'əɡˈɛn',being:'bˈiːɪŋ',already:'ɔːlɹˈɛdi',busy:'bˈɪzi',understand:'ˌʌndɚstˈænd',evening:'ˈiːvnɪŋ',alone:'əlˈoʊn'
}));
const base=new Map(Object.entries({
 i:'ˈaɪ',my:'maɪ',your:'jʊɹ',you:'juː',our:'aʊɚ',he:'hiː',she:'ʃiː',it:'ɪt',if:'ɪf',is:'ɪz',this:'ðɪs',that:'ðæt',are:'ɑːɹ',we:'wiː',they:'ðeɪ',their:'ðɛɹ',there:'ðɛɹ',some:'səm',been:'bɪn',me:'miː',his:'hɪz',her:'hɚ',him:'hɪm',them:'ðəm',us:'ˌʌs',when:'wɛn',what:'wʌt',will:'wɪl',did:'dɪd',at:'ət',from:'fɹəm',with:'wɪð',or:'ɔːɹ',on:'ɑːn',in:'ɪn',before:'bɪfˈɔːɹ',as:'əz',by:'baɪ',but:'bət',than:'ðən',could:'kˌʊd',would:'wˌʊd',should:'ʃˌʊd',was:'wəz',were:'wɚ',do:'duː',has:'hæz',have:'hæv',had:'hæd',under:'ˈʌndɚ'
}));
const full=new Map(Object.entries({of:'ˈɑːv',to:'tˈuː',for:'fˈɔːɹ',an:'ˈæn',and:'ˈænd',from:'fɹˈʌm',am:'ˈæm',can:'kˈæn',at:'ˈæt',some:'sˈʌm',as:'ˈæz',was:'wˈʌz',were:'wˈɜːɹ',them:'ðˈɛm',her:'hˈɜːɹ',are:'ˈɑːɹ',the:'ðˈiː'}));
const short=new Map(Object.entries({of:'əv',to:'tə',for:'fɚ',an:'ən',and:'ənd',am:'æm',can:'kən'}));
const unstressed=/^(?:a|an|the|to|of|and|or|for|at|little|few|with|as|have|has|if|by|your|my|its|can|are|must|is|would|could|should|do|very|from|was|on|no|so|there|i|we|he|you|she|they|in|this|that|plan|letter|grade)$/;
const aux=/^(?:can|will|would|could|may|must|should|might|shall|do|does|did|don't|doesn't|won't|not|can't|didn't|couldn't|wouldn't|shouldn't|please|let's|to|i'll|we'll)$/;
const determiner=/^(?:a|an|the|one|any|each|every|my|our|his|her|their|your|its|no|another|some|this|that|good|bad|new|last|best|worst|great|common|first|second|third|old)$/;
const subject=/^(?:i|we|they|you|please|always|never|often|sometimes|usually|just|only|also|still)$/;
const vowel=/^[ˈˌ]*[ɑɐɒæɔəɘɚɛɜɝɞɤɪʊʌaeiou]/;
const firstVowel=/[ɑɐɒæɔəɘɚɛɜɝɞɤɪʊʌaeiou]/;
const headVerb=new Map(Object.entries({
 remit:['ɹˈiːmɪt','ɹɪmˈɪt'],record:['ɹˈɛkɚd','ɹɪkˈɔːɹd'],present:['pɹˈɛzənt','pɹɪzˈɛnt'],object:['ˈɑːbdʒɛkt','əbdʒˈɛkt'],use:['jˈuːs','jˈuːz'],increase:['ˈɪŋkɹiːs','ɪnkɹˈiːs'],decrease:['dˈiːkɹiːs','dɪkɹˈiːs'],project:['pɹˈɑːdʒɛkt','pɹədʒˈɛkt'],conduct:['kˈɑːndʌkt','kəndˈʌkt'],contract:['kˈɑːntɹækt','kəntɹˈækt'],produce:['pɹˈoʊduːs','pɹədˈuːs'],address:['ˈædɹɛs','ədɹˈɛs'],subject:['sˈʌbdʒɛkt','səbdʒˈɛkt'],progress:['pɹˈɑːɡɹɛs','pɹəɡɹˈɛs'],export:['ˈɛkspɔːɹt','ɪkspˈɔːɹt'],import:['ˈɪmpɔːɹt','ɪmpˈɔːɹt'],perfect:['pˈɜːɹfɪkt','pɚfˈɛkt'],permit:['pˈɜːɹmɪt','pɚmˈɪt'],conflict:['kˈɑːnflɪkt','kənflˈɪkt'],graduate:['ɡɹˈædʒuət','ɡɹˈædʒuˌeɪt'],excuse:['ɪkskjˈuːs','ɪkskjˈuːz'],update:['ˈʌpdeɪt','ʌpdˈeɪt'],download:['dˈaʊnlˌoʊd','daʊnlˈoʊd'],transfer:['tɹˈænsfɜːɹ','tɹænsfˈɜːɹ'],separate:['sˈɛpɚət','sˈɛpɚˌeɪt'],desert:['dˈɛzɚt','dɪzˈɜːɹt'],refuse:['ɹˈɛfjuːs','ɹɪfjˈuːz'],estimate:['ˈɛstəmət','ˈɛstəmˌeɪt'],suspect:['sˈʌspɛkt','səspˈɛkt'],survey:['sˈɜːɹveɪ','sɚvˈeɪ'],resume:['ɹˈɛzʊmˌeɪ','ɹɪzˈuːm']
}));
function unreadable(word){
 const e=new Error('unknown');
 e.word=word.slice(0,26);
 throw e;
}
const capitals=/^(?:US|USA|UK|AM|PM|EU|AI|USB|UAE|UN|UPI|FBI|CIA|DNA|RNA|CET|BBC|ABC|CNN|API|CPU|GPU|PDF|ATM|VIP|GPS|CD|DVD|TV|ID|FAQ|DIY|GPA|CV|CEO|CFO|CTO|NYC|HR|PC|IT|PR|MBA|WTO|NBA|NFL|NHS|UCLA|MIT|UFO|ICU|KFC|SAT|GRE|VR|AR|ASAP|HTML|URL|SMS|HSH|PPS|PS|QED|DD|MD|LLD|VD|MP|HMS)$/;
function tokens(input){
 const line=input.normalize('NFKC').replace(/[’ʼ‘]/g,"'").replace(/[‐‑−]/g,'-').replace(/\ba litte\b/gi,'a little')
   // Preserve the book text. Interpret typeset currency, fractions, names
   // and nautical coordinates only when preparing speech.
   .replace(/£\s*(\d+(?:,\d{3})*(?:\.\d+)?)/g,(_,n)=>n+(Number(n)===1?' pound':' pounds'))
   .replace(/(\d*)1⁄2\b/g,(_,n)=>n?n+' and a half':'one half')
   .replace(/(\d+)°(?:\s*(\d+)′\s*(\d+)′′?)?/g,(_,a,b,c)=>a+(+a===1?' degree':' degrees')+(b?' '+b+(+b===1?' minute':' minutes')+' '+c+(+c===1?' second':' seconds'):''))
   .replace(/[Œœ]/g,'oe').replace(/[Ææ]/g,'ae').normalize('NFD').replace(/[\u0300-\u036f]+/g,'')
   .replace(/[⸺⸻]+/g,', ')
   .replace(/\b(\d{1,2}):00\s*([ap])\.?m\b\.?/gi,(_,h,p)=>h+' '+p.toUpperCase()+'M')
   .replace(/\b(\d{1,2})\s*([ap])\.?m\b\.?/gi,(_,h,p)=>h+' '+p.toUpperCase()+'M')
   .replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.(?=\s*\d)/gi,(_,s)=>({jan:'January',feb:'February',mar:'March',apr:'April',jun:'June',jul:'July',aug:'August',sep:'September',sept:'September',oct:'October',nov:'November',dec:'December'})[s.toLowerCase()])
   .replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+([123]?\d)\b(?!:\d)/gi,(_,month,n)=>{
     const num=Number(n);
     if(!num||num>31)return month+' '+n;
     const tail=num>=11&&num<=13?'th':({1:'st',2:'nd',3:'rd'})[num%10]||'th';
     return month+' '+num+tail;
   })
   .replace(/\b(?:i\.e|e\.g)\./gi,t=>t.toLowerCase()==='e.g.'?' for example ':' that is ')
   .replace(/\b(?:[A-Za-z]\.){2,}/g,t=>t.replaceAll('.','').toUpperCase())
   .replace(/\b(mr|mrs|ms|dr|prof)\./gi,'$1').replace(/\bvs\./gi,'versus').replace(/\bSt\.\s+(?=[A-Z])/g,'Saint ')
   .replace(/\b(CET|TEM)[- ]?([468])\b/gi,(_,a,b)=>a.toUpperCase()+' '+b)
   .replace(/\b(caf)é/gi,'$1e').replace(/\b(r)ésumé/gi,'$1esume').replaceAll('&',' and ').replaceAll('。','.')
   .replace(/(\d)\s*[-–]\s*(?=\d)/g,'$1 to ').replace(/\.{2,}|[—–]|--/g,', ')
   .replace(/-(?=[^a-z]|$)|(^|[^a-z])-/gi,'$1 ');
 const result=[];
 const list=line.match(/\$?\d+(?:,\d{3})*(?:\.\d+|:\d{2})?(?:st|nd|rd|th|%)?|[a-z]+(?:['-][a-z]+)*|[^\s]/gi)||[];
 for(const t of list){
   if(/^[.!,;:?]$/.test(t)){
     if(result.length)result[result.length-1].punct=t;
   }else if(/^[a-z]/i.test(t))result.push({word:t,k:t.toLowerCase(),punct:''});
   else if(/^[\d$]/.test(t)){
     if(t==='$')unreadable(t);
     const last=result[result.length-1]?.k||'';
     const year=/^(?:in|since|by|until|to|of|around|before|during|after|year|from|early|late|mid|january|february|march|april|may|june|july|august|september|october|november|december)$/.test(last)||
       result.slice(-3).some(x=>/^(?:january|february|march|april|may|june|july|august|september|october|november|december)$/.test(x.k));
     const words=number(t,year);
     if(!words)unreadable(t);
     for(const word of words)result.push({word,k:word,punct:''});
   }else if(!/^['"“”()\[\]]$/.test(t))unreadable(t);
   if(result.length>120)throw Error('length');
 }
 if(!result.length)throw Error('length');
 return result;
}
// Align display phrases with the spoken words. A tokenizer may expand 7:05
// into three words or change an ordinal, so character offsets are insufficient.
// A dynamic program favors punctuation and clauses, then shorter breath groups.
function groups(input){
 const source=String(input||'').trim().replace(/\s+/g,' '),raw=source.split(' '),n=raw.length;
 if(source.length>380||n<8||n>120)return [];
 const w=raw.map(x=>x.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g,''));
 const before=/^(?:and|or|yet|but|so|when|what|which|who|where|how|as|because|if|although|since|while|until|unless|before|after|once|then|whether|whenever|that|though|whereas|without|instead)$/;
 const prep=/^(?:in|on|at|for|with|by|to|into|from|about|during|through|between|around|near|under|along|across|among|above|over|behind|every|each|toward|towards|next|last|while)$/;
 const link=/^(?:i|he|she|it|we|you|they|i'm|he's|she's|you've|i've|i'll|we're|they're|we'll|its|his|her|their|our|whose|these|those|much|an|some|any|not|no|just|only|still|really|more|few|such|many|new|old|very|quite|rather|even|either|both|than|each|every|most|this|that|there|could|would|should|can|shall|will|may|might|must|is|are|was|were|am|be|been|being|have|has|had|do|did|does|don't|didn't|can't|won't|hadn't|hasn't|haven't|isn't|wasn't|couldn't|wouldn't|going|please|went|keep|look|make|made|give|gave|take|took|got|get|need|needs|want|wanted|enough)$/;
 const job=i=>{
   if(i===n)return 0;
   const a=w[i-1],b=w[i],c=w[i-2]||'',d=w[i+1]||'';
   if(!a||!b||/^(?:mr|mrs|ms|prof|dr|st|e\.g|i\.e)$/.test(a))return Infinity;
   if(/[,;:?!]["'”’)]*$/.test(raw[i-1])||/\w\.[)"'”’]*$/.test(raw[i-1])&&!/^(?:[a-z]\.){2,}$/i.test(raw[i-1]))return -10;
   if(a==='a'&&/^(?:little|litte|few)$/.test(b)||a==='the'||a==='an'||a==='a'&&raw[i-1]!=='A')return Infinity;
   if(/^(?:plan|option|grade|letter|part|team|class|group|vitamin|point|section|answer|gate|route|number|size|line|type)$/.test(a)&&/^[a-z0-9]$/.test(b))return Infinity;
   if(a==='little'&&c==='a'&&!before.test(b)&&!prep.test(b)||a==='more'&&c==='little'&&!before.test(b))return Infinity;
   if(a==='lot'&&b==='of'||a==='lots'&&b==='of'||a==='of'||b==='of'&&/^(?:one|some|many|all|most|rest|part|bit|couple|plenty|enough|kind|sort|two|three)$/.test(a))return Infinity;
   if((/\d/.test(raw[i-1])&&/^(?:[ap]\.?m|dollars?|cents?|percent|hundred|thousand|million|pounds?|years?|days?|miles?|hours?|minutes?)$/.test(b))||
      (/^(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|may|june|july|august|september|october|november|december)$/.test(a)&&/^\d/.test(b)))return Infinity;
   if(/^(?:a|an|the|my|your|his|her|our|their|any|this|these|those)$/.test(a)&&!(a==='a'&&raw[i-1]==='A'&&i>1))return Infinity;
   if(/^(?:am|is|are|was|were|she|he|we|it|you|i|they)$/.test(a))return 15;
   if((c==='as'&&b==='as')||a==='used'&&b==='to'||a==='going'&&b==='to'||a==='even'&&/^(?:though|if|when)$/.test(b))return Infinity;
   if((a==='as'||a==='than')&&b==='soon'||a==='to'&&b!=='the')return 12;
   if(before.test(a)||prep.test(a))return 9;
   if(b==='as'&&d==='soon')return -7;
   if(before.test(b)||b==='even'&&/^(?:if|though)$/.test(d))return -6;
   if(link.test(a))return 7;
   if(prep.test(b))return -3;
   if(/^(?:a|an|the)$/.test(b)&&/^(?:saw|like|had|read|met|sent|show|call|speaks?|pay|watch|plan|learn|use|speak|find|try|got|put|told|take|have|gave)$/.test(a))return 3;
   if(/^(?:i|he|she|we|you|they|it|i'm|we're|they're)$/.test(b))return -3;
   if(/^(?:up|out|off|back|down|away|too)$/.test(b))return 5;
   return 0;
 };
 const cost=Array(n+1).fill(Infinity),prev=Array(n+1).fill(-1);
 cost[0]=0;
 for(let i=2;i<=n;i++){
   const seam=job(i);
   if(seam===Infinity)continue;
   for(let a=Math.max(0,i-12);a<=i-2;a++){
     if(!a&&i===n||!Number.isFinite(cost[a]))continue;
     const span=i-a,score=cost[a]+4+(span-5.5)**2*.52+seam;
     if(score<cost[i]){prev[i]=a;cost[i]=score}
   }
 }
 if(prev[n]<0)return [];
 const spans=[];
 for(let k=n;k>0;k=prev[k])spans.unshift(raw.slice(prev[k],k).join(' '));
 try{
   const whole=tokens(source),result=[];
   let from=0;
   for(const text of spans){
     const batch=tokens(text),to=from+batch.length;
     if(!batch.length||batch.some(({word},j)=>whole[from+j]?.word!==word))return [];
     result.push({text,from,to});from=to;
   }
   return from===whole.length?result:[];
 }catch{return []}
}

// A chosen dictionary pronunciation applies to one token only. This preserves
// the weak article even when "Plan A" occurs in the same sentence.
function marked(sound){
 let p=sound.replaceAll('ɝː','ɜːɹ').replaceAll('ɝ','ɜːɹ').replaceAll('ər','ɚ').replaceAll('r','ɹ')
   .replaceAll('ɚɹ','ɚ').replaceAll('ɜːɹɹ','ɜːɹ').replaceAll('eɪ','A').replaceAll('e','ɛ').replaceAll('A','eɪ');
 p=p.replace(/([ˈˌ])([^ɑɐɒæɔəɘɚɛɜɝɪʊʌaeiouˌˈ ]+)([ɑɐɒæɔəɘɚɛɜɝɪʊʌaeiou])/g,'$2$1$3');
 if(!p.includes('ˈ')&&!/^(?:ə|ən|kən|tə|ənd|əv|fɚ|fɹəm)$/.test(p))p=p.replace(firstVowel,'ˈ$&');
 return p;
}
function create(source,book=null,extra=''){
 // Import both pronunciations directly from the learner dictionary. The
 // following pairs contrast a verb with a noun or adjective. Pairs whose
 // senses have the same part of speech use a separate context rule below.
 const verbForms=new Map(headVerb);
 if(book){
   const more='transport contrast attribute house abuse abstract appropriate associate advocate deliberate moderate compound convict construct console contest converse defect digest extract frequent incline insult rebel reject entrance misuse reuse alternate aggregate affiliate approximate articulate buffet combine compact compress consort consummate convert coordinate delegate diffuse duplicate elaborate escort exploit imprint incense intimate overestimate overflow protest refund supplement torment transplant upgrade upload upset absent discount discharge ferment intrigue mouth';
   for(const k of more.split(' ')){
     const entry=book.index[k],tag=entry?.reading?.tag;
     if(!tag)continue;
     const [main,alt]=entry.hearing.examples.map(x=>marked(x.sound));
     verbForms.set(k,tag==='v.'?[main,alt]:[alt,main]);
   }
 }
 const subjectPronoun=/^(?:i|we|they|you|he|she|it|who|everyone|someone|anyone|nobody|there)$/;
 const modifier=/^(?:always|also|never|ever|rarely|already|recently|just|only|still|often|again|really|not|usually|sometimes|hardly|yet|once|perhaps|even|actually|finally)$/;
 const auxiliary=/^(?:have|has|had|haven't|hasn't|hadn't|is|are|was|were|been|being|am|be|i've|you've|they've|we've|he's|she's|it's|i'd|we'd|you'd|he'd|she'd|they'd|there's|who's)$/;
 const determiners=/^(?:some|all|my|your|his|her|their|our|this|these|that|those|every|either|an|a|the|what|whose|another|its|one|two|less|fewer|more|both|several|many|no|any|such|much)$/;
 const pluralSubject=/^(?!his$|this$|is$|has$|does$|was$|as$|yes$|us$|its$|class$|less$|news$|business$|always$|sometimes$|plus$|perhaps$)[a-z]{2,}[^s]s$/;
 const beforeNoun=/^(?:school|police|fresh|national|cold|new|old|world|huge|vinyl|title|safety|free|general|weekly|academic|gaming|game|quiet|current|medical|main|private|escaped|social|business|steep|political|public|government|large|personal|international|historical|permanent|beautiful|annual|news|dangerous|recent|famous|bad|good|criminal|local|legal|daring|big|early|latest|popular|online|angry|job|price|warm|high|low|financial|daily|long|small|wide|using|extensive|limited|great|direct)$/;
 const nounEnd=/^(?:is|was|of|will|went|had|has|seems|looks|took|got|feels|might|can|costs|became|arrived|lasted|came|gave|happened|matters|begins|starts|goes|moves|needs|helps|allows|remains|includes)$/;
 const predicative=/^(?:appropriate|perfect|absent|separate|articulate|moderate|diffuse|upset|intimate|abstract|deliberate|frequent|elaborate|approximate|present|compact|consummate|alternate)$/;
 const linking=/^(?:seems?|seemed|be|being|become|became|am|is|are|was|were|been|looks?|feel|feels|felt|sounds?|so|very|quite|rather|extremely|really|too|more|most|absolutely|almost|how|still|completely)$/;
 const lex=new Map();
 for(const line of source.split('\n')){
   const n=line.indexOf('\t');
   if(n>0&&n<line.length-1)lex.set(line.slice(0,n),line.slice(n+1).trim());
 }
 // Extra words occur in the reader. Do not change the verified voice bundle
 // or let a supplemental spelling override a previously taught pronunciation.
 const literary=new Map(extra.trim().split('\n').filter(Boolean).map(s=>s.split('\t')));
 function basic(w){
   if(common.has(w))return common.get(w);
   if(base.has(w))return base.get(w);
   const ph=lex.get(w)||literary.get(w);
   if(ph){
     // CMU spellings sometimes lack a lexical stress for monosyllables.
     if(!ph.includes('ˈ')&&!ph.includes('ˌ'))return ph.replace(firstVowel,'ˈ$&');
     return ph;
   }
   if(w.length===1&&/[a-z]/.test(w))return letter(w);
   if(w.includes('-'))return w.split('-').map(basic).join(' ');
   if(w.endsWith("'s")){
     const stem=basic(w.slice(0,-2));
     return stem+(/[szʃʒ]$/.test(stem)?'ɪz':/[ptkfθ]$/.test(stem)?'s':'z');
   }
   if(/'(ve|ll|d)$/.test(w)){
     const [stem,post]=w.split("'");
     return basic(stem)+({ve:'v',ll:'l',d:'d'})[post];
   }
   return unreadable(w);
 }
 function plan(input,edits={},range=null){
   const items=tokens(input);
   const words=items.map(t=>t.k);
   const allUpper=!/[a-z]/.test(input);
   function choose(i){
     const {k,word,punct}=items[i],p=words[i-1]||'',q=words[i+1]||'',p2=words[i-2]||'',q2=words[i+2]||'';
     const start=!i||!!items[i-1]?.punct,final=!q||!!punct;
     if(edits[i]?.term===k&&edits[i].sound)return marked(edits[i].sound);
     const vb=aux.test(p)||subject.test(p)||start;
     if(k==='a'){
       if(/^(?:little|few)$/.test(q))return 'ə';
       const label=/^(?:option|group|part|team|plan|class|type|vitamin|grade|category|section|room|platform|route|form|case|test|model|letter|number|capital|choice|item|point|list|chapter|answer|gate|station|version|level|line|size|channel|table|an)$/.test(p);
       const span=/^(?:to|and|or|through|versus|vs)$/.test(q)&&/^[b-z]$/.test(q2);
       const quoted=/\b(?:pronounce|say|spell|called|wrote|read|draw|write)\s+["'“]A["'”]/.test(input)&&word==='A'&&/^(?:pronounce|say|spell|called|wrote|read|draw|write)$/.test(p);
       if(!start&&label&&word==='A'||span||quoted||final&&word==='A'||p==='an'&&word==='A')return 'ˈeɪ';
       return 'ə';
     }
     if(k==='i')return 'ˈaɪ';
     if(k.length===1)return letter(k);
     if(k==='am'&&word==='AM'&&/^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty)$/.test(p))return letter('AM');
     if(capitals.test(word)&&(!allUpper||!/^(US|AM|IT|UN|ASAP|SAT|ID)$/.test(word))||/^(CET|TEM)$/.test(word))return letter(word);
     if(k==='the'){
       if(final)return full.get(k);
       return vowel.test(items[i+1].ph)?'ði':'ðə';
     }
     if(full.has(k)&&final)return full.get(k);
     if(k==='can'&&(q==='of'||/^(?:empty|tin|soda|metal|beer|trash|aluminum|full|garbage|a|the|his|my|your|our|their|every|each|another)$/.test(p)))return 'kˈæn';
     if(k==='to'&&!final&&vowel.test(items[i+1].ph))return 'tu';
     if(short.has(k))return short.get(k);
     if(k==='read'){
       // Past time markers belong to their own clause. An inverted
       // auxiliary also matters: "Did you read?" vs "Have you read?".
       const cut=/^(?:but|although|because|and|while|before|when|since|until|except|which|who|that)$/;
       let lo=i,hi=i;
       while(lo>0&&i-lo<10&&!items[lo-1].punct&&!cut.test(words[lo-1])&&words[lo-1]!=='read')lo--;
       while(hi+1<words.length&&hi-i<15&&!items[hi].punct&&!cut.test(words[hi+1])&&words[hi+1]!=='read')hi++;
       const part=words.slice(lo,hi+1).join(' ');
       // A fronted past-time phrase can sit just before a comma.
       const intro=items[lo-1]?.punct===','?words.slice(Math.max(0,lo-9),lo).join(' '):'';
       const pastIntro=/\b(?:yesterday(?: morning| afternoon| evening)?|ago|last (?:week|month|year|night|time|spring|summer|autumn|fall|winter|friday|monday|tuesday|wednesday|thursday|saturday|sunday)|this morning|back then|when (?:i|we|you|they|he|she) (?:was|were) (?:little|young|younger|a child|a student)|in (?:nineteen|twenty|two thousand)(?: [a-z]+){0,3})$/.test(intro);
       const time=/\b(?:yesterday|ago|previously|earlier|recently|last (?:week|month|year|night|time|summer|winter|friday|monday|tuesday|wednesday|thursday|saturday|sunday)|this morning|back then|in (?:nineteen|twenty|two thousand))\b/.test(part)||
         !start&&q==='when'&&/^(?:i|we|he|she|they|you)$/.test(q2)&&/^(?:was|were)$/.test(words[i+3]);
       let j=i-1;
       while(j>=lo&&modifier.test(words[j]))j--;
       const before=words[j]||'',inverted=j>lo&&(subjectPronoun.test(before)||aux.test(words[j-1])&&/^[A-Z]/.test(items[j]?.word));
       if(start||aux.test(before)||/^(?:you'll|she'll|he'll|they'll|it'll)$/.test(before)||inverted&&aux.test(words[j-1]))return 'ɹˈiːd';
       const perfect=auxiliary.test(before)||inverted&&auxiliary.test(words[j-1])||
         /^(?:have|has|had|haven't|hasn't|hadn't|was|were)$/.test(words[lo])&&i-lo<5;
       const prefix=words.slice(lo,i);
       // Inversion also works with a noun phrase ("Can the new student read?").
       if(!perfect&&prefix.length<7&&prefix.some(w=>aux.test(w)&&w!=='to'))return 'ɹˈiːd';
       const singular=!pluralSubject.test(before)&&!modifier.test(before)&&!subjectPronoun.test(before)&&
         (determiners.test(words[j-1])||determiners.test(words[j-2])&&!/^(?:to|can|could|would|will|should)$/.test(words[j-1]));
       const past=time||pastIntro||perfect||singular&&/^(?:a|an|the|his|her|its|this|that|out|all|my|their|our|us|me)$/.test(q)||/^(?:he|she|it|just|already)$/.test(p);
       return past?'ɹˈɛd':'ɹˈiːd';
     }
     if(k==='live'){
       const stream=/^(?:are|is|were|was)$/.test(p2)&&/^(?:we|they|you|it|this|that|he|she)$/.test(p)||/^(?:music|concert|onstage|stream|sports|audience|television|show|video|chat|fish|animals?|band|event|events|concerts|radio|tv|broadcast|performance|coverage|streaming|interview|wire|entertainment|debate|theater|theatre|updates|commentary|demonstration|news|recording|online)$/.test(q)||
         /^(?:go|goes|went|going|watch|watched|broadcast|perform|performed|is|we're|are|was|were|it's|coming|filmed|stream|streaming|sing|play|a|the)$/.test(p)||p==='now'&&!/^(?:in|at|on|with|near|alone|abroad)$/.test(q)||
         q==='on'&&/^(?:camera|air|tv|radio|television|youtube)$/.test(q2);
       return stream?'lˈaɪv':'lˈɪv';
     }
     if(k==='lives')return /^(?:he|she|who|it|everyone|nobody|friend|sister|brother|uncle|mother|father)$/.test(p)||/^(?:in|with|alone|near|at|abroad|there|next|on)$/.test(q)&&!determiner.test(p)?'lˈɪvz':'lˈaɪvz';
     if(k==='close'){
       const near=/^(?:to|together|friends?|enough|by|family|relative|relatives|relationship|attention|watch|look|call|contact|match|range|upstairs|connection|behind|nearby|proximity|scrutiny|supervision|inspection|collaboration|relations|ties|cooperation|examination|association|quarters)$/.test(q)||
         /^(?:very|quite|so|too|how|pretty|a|an|really|relatively|remain|remained|keep|stay|stayed|came|are|is|was|were|be|being|feel|get|getting|got|come|sitting|stood|sit|stand|move|moved)$/.test(p)||
         final&&words.slice(Math.max(0,i-4),i-1).some(w=>/^(?:keep|kept|hold|held|hug|hugged|stay|stayed)$/.test(w))&&!/^(?:doors?|stores?|shops?|windows?|book|gate|eyes)$/.test(p);
       return near?'klˈoʊs':'klˈoʊz';
     }
     if(k==='used'){
       const passive=/^(?:was|were|is|are|am|be|been|being|it's|that's)$/.test(p);
       const familiar=/(?:ing)$/.test(q2)||/^(?:the|a|an|this|that|it|our|my|her|his|your|their|cold|life|hard|loud|early)$/.test(q2);
       return q==='to'&&(!passive||familiar)?'jˈuːst':'jˈuːzd';
     }
     if(k==='uses')return !determiner.test(p)&&q!=='of'?'jˈuːzɪz':'jˈuːsɪz';
     if(k==='wind')return /^(?:up|down|around|through|along|your|their|a|the|it)$/.test(q)&&!determiner.test(p)||aux.test(p)||subject.test(p)?'wˈaɪnd':'wˈɪnd';
     if(k==='lead')return /^(?:pipe|pipes|weight|pencil|poisoning|paint|metal|battery|content|oxide|dust)$/.test(q)||/^(?:pencil|contains|molten|made|pure)$/.test(p)||p==='of'&&p2==='made'?'lˈɛd':'lˈiːd';
     if(k==='minute')return /^(?:detail|details|amount|amounts|change|changes|particles|difference|differences|quantities|fraction)$/.test(q)?'maɪnˈuːt':'mˈɪnɪt';
     if(k==='tear')return vb||/^(?:up|off|apart|down|open|the|a|it)$/.test(q)?'tˈɛɹ':'tˈɪɹ';
     if(k==='bow')return /^(?:take|takes|taking|took|gave|give|deep|low|little|slight|small|respectful|formal|courtly|graceful|polite)$/.test(p)||/^(?:take|takes|taking|took|give|gave|made|make)$/.test(p2)||/^(?:down|politely|deeply|to|before|our|your|his|her|their|my)$/.test(q)||vb&&!/^(?:and|tie|ties|string|arrow|arrows)$/.test(q)?'bˈaʊ':'bˈoʊ';
     if(k==='wound'){
       const path=/^(?:roads?|paths?|rivers?|streams?|routes?|lanes?|trails?|canals?|lines?|tracks?|railways?|highways?|staircases?|steps?|creeks?)$/.test(p);
       const turn=/^(?:around|round|up|down|through|back|it|the|a|her|his|my|our|its|their|your)$/.test(q)||path&&/^(?:between|along|across|toward|towards|past|over|into|out|to)$/.test(q);
       const injury=determiner.test(p)||/^(?:deep|open|small|minor|serious|bad|painful|fresh|gunshot|bullet|bleeding|infected|stab|severe|fatal|large)$/.test(p);
       return turn&&!injury&&!aux.test(p)?'wˈaʊnd':'wˈuːnd';
     }
     if(k==='row')return /^(?:over|with|about|between|broke|erupted)$/.test(q)&&!/^(?:front|back|next|same|long|in)$/.test(p)||/^(?:angry|bitter|heated|big|terrible|public|political|loud|diplomatic)$/.test(p)?'ɹˈaʊ':'ɹˈoʊ';
     if(k==='sow')return /^(?:a|the|my|her|our|young|mother|pregnant|old)$/.test(p)||/^(?:ate|eats|fed|gave|piglets|weighs)$/.test(q)?'sˈaʊ':'sˈoʊ';
     if(k==='dove')return !determiner.test(p)&&(/^(?:into|off|deep|under|for|in|down|across|through|from|headfirst)$/.test(q)||subjectPronoun.test(p))?'dˈoʊv':'dˈʌv';
     if(k==='august')return word==='august'&&/^(?:company|occasion|assembly|audience|gathering|body|institution|guests|tradition|presence|person)$/.test(q)?'ɔːɡˈʌst':'ˈɔːɡəst';
     if(k==='aged')return /^(?:person|man|men|woman|women|mother|father|aunt|uncle|relative|parents|parent|people|grandmother|grandfather|couple|neighbor|king)$/.test(q)||p==='the'&&final?'ˈeɪdʒɪd':'ˈeɪdʒd';
     if(k==='sewer')return /^(?:skilled|expert|experienced|talented|excellent|beginning|good|amateur|professional|home)$/.test(p)?'sˈoʊɚ':'sˈuːɚ';
     if(k==='beloved')return /^(?:is|was|were|are|be|being|been|so|widely|much|deeply)$/.test(p)||q==='by'?'bɪlˈʌvd':'bɪlˈʌvɪd';
     if(k==='content')return /^(?:be|seem|quite|feel|seemed|looked|felt|was|is|very)$/.test(p)||q==='with'?'kəntˈɛnt':'kˈɑːntɛnt';
     if(k==='learned')return /^(?:man|woman|professor|scholar|society|journal)$/.test(q)?'lˈɜːɹnɪd':'lˈɜːɹnd';
     if(verbForms.has(k)){
       // Work from strong cues (a determiner, an auxiliary, a subject)
       // to weaker ones such as a plural noun before the target.
       const pick=flag=>verbForms.get(k)[flag?1:0];
       if(k==='progress'&&p==='to'&&/^(?:key|keys|barrier|barriers|obstacle|obstacles|impediment|threat|path|road)$/.test(p2))return pick(false);
       if(k==='suspect'&&/^(?:police|authorities|detectives|investigators)$/.test(p)&&q&&!nounEnd.test(q))return pick(true);
       if(k==='conduct'&&/^(?:unbecoming|disorder|standards|rules|policy)$/.test(q))return pick(false);
       if(k==='conflict'&&/^(?:avoidance|resolution|management|prevention|zone|areas?|between)$/.test(q))return pick(false);
       if(/'s$/.test(p)&&!/^(?:he|she|it|who|what|there|where|why|when|how)'s$/.test(p))return pick(false);
       if(determiners.test(p2)&&/(?:ous|ful|less|ant|ent|ive|ary|able|ible|al)$/.test(p)&&
         (final||/^(?:for|of|to|against|from|in|with|on|that)$/.test(q)))return pick(false);
       if(k==='mouth'&&/^(?:saw|watched|see|watch)$/.test(p2)&&/^(?:him|her|them|me|us)$/.test(p))return pick(true);
       if(k==='object'&&q==='to'&&!determiner.test(p))return pick(true);
       if(k==='produce'&&/^(?:fresh|organic|local|farm|seasonal|dairy)$/.test(p))return pick(false);
       if(k==='record'&&/^(?:break|broke|set|world|vinyl|track|criminal|medical|personal|school|clean|national|straight)$/.test(p))return pick(false);
       if(k==='use'&&/^(?:in|into|daily|out|public|private|full|easy|proper|general|frequent|for|make|of|on|effective|common|good|better|practical|widespread|drug|pesticide|marijuana|steroid|contraceptive|water|energy|indoor|outdoor|personal|professional|commercial|everyday|domestic|regular|phone|internet|alcohol|tobacco|computer|language|medical|multiple|extensive)$/.test(p)&&
         !(determiners.test(q)||/^(?:it|us|them|me|him|you|itself)$/.test(q)))return pick(false);
       if(k==='address'&&/^(?:home|office|postal|mailing|email|street|permanent|ip|web|new|correct|current|billing|return|shipping)$/.test(p))return pick(false);
       if(k==='refuse'&&(/^(?:collects?|collected|dispose|sort|removing|removes|gathered)$/.test(p)||/^(?:collection|collector|truck|bin|dump|disposal)$/.test(q)))return pick(false);
       if(predicative.test(k)&&(linking.test(p)||/^(?:to|of|from|with|for)$/.test(q)&&/^(?:get|got|become|go)$/.test(p)))return pick(false);
       if(!start&&(determiners.test(p)||determiner.test(p)))return pick(false);
       if(!start&&(aux.test(p)||/^(?:you'll|they'll|he'll|she'll|mustn't|let|help|helped|dare|to|might|may|should|must|can't|cannot)$/.test(p)))return pick(true);
       if(nounEnd.test(q)&&!aux.test(p)||/^(?:of|as|for|at|after|before|under|without|into|about|through|between|by|from|during|like|with|on|per|in)$/.test(p))return pick(false);
       if(!start&&(subject.test(p)||pluralSubject.test(p)||p==='who'||modifier.test(p)&&aux.test(p2)||subjectPronoun.test(p)&&aux.test(p2)))return pick(true);
       if(beforeNoun.test(p))return pick(false);
       if(!start&&/^(?:make|made|set|gets|got|receive|need|take|paid|see|do|view|find|our|their)$/.test(p)&&!determiners.test(q))return pick(false);
       if(k==='record'&&/^(?:shop|store|holder|player|label|time|number|sales|collection|breaking|deal|company|high|low|industry|producer)$/.test(q))return pick(false);
       if(k==='perfect'&&/^(?:for|day|example|solution|time|weather|place|match|choice|plan|gift|score|condition|timing|opportunity)$/.test(q))return pick(false);
       if(k==='use')return pick(true);
       if(k==='refuse'&&q==='to')return pick(true);
       if(k==='resume'&&/^(?:work|study|classes|normal|talks)$/.test(q))return pick(true);
       if(determiners.test(q)||/^(?:me|them|it|us|him|her|myself|themselves|ourselves|money|data|yourself|you|someone|everyone)$/.test(q))return pick(true);
       return pick(start&&!final&&!predicative.test(k)&&!nounEnd.test(q));
     }
     return basic(k);
   }
   const from=range?range.from:0,to=range?range.to:items.length;
   if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||from>=to||to>items.length)throw Error('length');
   // Determine word sounds from the entire sentence before taking a phrase.
   // A name outside the requested phrase must not block a known phrase.
   for(let i=items.length-1;i>=0;i--){
     try{items[i].ph=choose(i)}
     catch(e){
       if((i>=from&&i<to)||e.message!=='unknown')throw e;
       items[i].ph='';
     }
   }
   const focus=items.slice(from,to);
   if(to<items.length&&!focus[focus.length-1].punct)focus[focus.length-1]={...focus[focus.length-1],punct:','};
   return {items:focus,sections:split(focus)};
 }
 return {plan,count:lex.size};
}
function split(items){
 const result=[];
 let start=0;
 while(start<items.length){
   let n=0,pos=start,rank=-1,boundary=start;
   while(pos<items.length){
     const row=items[pos],cost=row.ph.length+3+(row.punct?2:0);
     if(n+cost>240&&pos>start)break;
     n+=cost;pos++;
     if(/[.!?]/.test(row.punct))break;
     if(n<88||unstressed.test(row.k))continue;
     const conjunction=/^(?:because|after|although|if|when|until|and|which|as|but|or|while|yet|unless|before|that|since|who|where|so)$/;
     const score=row.punct?3:conjunction.test(items[pos]?.k)?2:1;
     if(score>=rank){boundary=pos;rank=score}
   }
   if(pos<items.length&&boundary>start&&!/[.!?]/.test(items[pos-1].punct))pos=boundary;
   const batch=items.slice(start,pos);
   const count=batch.map(t=>t.word).join(' ').length;
   let phones=batch.map(t=>t.ph+t.punct).join(' ');
   if(!/[.,;!?:]$/.test(phones)&&items.length>1)phones+=pos<items.length?',':'.';
   if(phones.length>310||result.length>=8)throw Error('length');
   result.push({phones,count});start=pos;
 }
 return result;
}
const api={create,number,tokens,marked,groups};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayProsody=api;
})(globalThis);
