/* The UTF-8 editing sources are self-contained. No data requests during build or use. */
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'shelf',f),'utf8').replace(/\r\n/g,'\n').trimEnd();
function bookData(){
 const index=new Map();
 const entries=read('entries.tsv').split('\n').map((line,i)=>{
   const [en,ipa,pos,zh,second='',forms='',...extra]=line.split('\t'),key=en.toLowerCase();
   if(extra.length||!/^[a-z]+$/i.test(en)||!ipa||!pos||!/[\u4e00-\u9fff]/.test(zh)||index.has(key)||!forms.match(/^(?:[a-z]+\/[a-z]+\/[a-z]+\/[a-z]+)?$/))throw Error('Malformed entry '+en);
   index.set(key,i);return [en,ipa,pos,zh,second,forms];
 });
 const used=new Set();
 const catalog=JSON.parse(read('catalog.json')).map(b=>{
   if(!b.words||b.count!==b.words.length||new Set(b.words).size!==b.count)throw Error('Invalid volume '+b.title);
   return {...b,words:b.words.map(w=>{
     if(!index.has(w))throw Error('Missing '+w+' in '+b.title);
     used.add(w);return index.get(w);
   })};
 });
 if(catalog.length!==8||new Set(catalog.map(b=>b.id)).size!==8||used.size!==entries.length)throw Error('Invalid catalog');
 for(const line of read('examples.tsv').split('\n')){
   const [w,ex,tr,...more]=line.split('\t'),row=entries[index.get(w)];
   if(more.length||!row||row[6]||!ex||!tr||!new RegExp('\\b'+w+'\\b','i').test(ex))throw Error('Invalid example '+w);
   row.push(ex,tr);
 }
 if(catalog.some(b=>b.words.slice(0,b.id==='primary'?b.count:80).some(i=>!entries[i][6])))throw Error('Missing opening examples');
 const indexed=(source,validate)=>{
   const seen=new Set();
   return read(source).split('\n').map(line=>{
     const [key,...value]=line.split('\t');
     if(!index.has(key.toLowerCase())||seen.has(key.toLowerCase())||!validate(value))throw Error('Invalid '+source+' entry '+key);
     seen.add(key.toLowerCase());return [index.get(key.toLowerCase()),...value];
   });
 };
 const definitions=indexed('definitions.tsv',([en,alt,example,tr,...more])=>!more.length&&en&&example&&/[\u4e00-\u9fff]/.test(tr)&&!/[\u4e00-\u9fff<>]/.test(en+alt+example));
 if(definitions.length!==entries.length)throw Error('Missing bilingual dictionary entries');
 for(const [i,en,alt,example,tr] of definitions){
   const row=entries[i];
   if(!!row[4]!==!!alt||!new RegExp('\\b'+row[0]+'\\b','i').test(example))throw Error('Unmatched teaching sense '+row[0]);
 }
 const spellings=new Set();
 const inflections=indexed('inflections.tsv',([pl,alt,more,...rest])=>{
   if(rest.length||!(pl||alt||more)||![pl,alt,...(more||'').split(' ')].every(x=>!x||/^[a-z]+$/.test(x)))return false;
   if(alt){if(spellings.has(alt)||index.has(alt))return false;spellings.add(alt)}
   return true;
 });
 const readings=indexed('readings.tsv',([tag,sound,gloss,...rest])=>!rest.length&&tag&&sound&&!/[0-9/]/.test(sound)&&/[\u4e00-\u9fff]/.test(gloss));
 const hearing=indexed('hearing.tsv',([a,b,p,x,q,y,note,...extra])=>!extra.length&&[a,b,x,y,note].every(v=>/[\u4e00-\u9fff]/.test(v))&&a!==b&&p&&q&&p!==q);
 if(hearing.length!==readings.length)throw Error('Missing pronunciation pairs');
 for(const [i,[n,a,b,p,x,q,y,note]] of hearing.entries()){
   const word=entries[n][0],match=new RegExp('\\b'+word+'\\b','i');
   if(n!==readings[i][0]||!match.test(p)||!match.test(q)||readings[i][2]===entries[n][1])throw Error('Reading pair mismatch '+word);
 }
 const paired=new Set();
 const contrasts=read('contrasts.tsv').split('\n').map(line=>{
   const [a,b,p,z,q,y,...extra]=line.split('\t');
   for(const [key,phrase,zh] of [[a,p,z],[b,q,y]]){
     if(extra.length||!index.has(key)||paired.has(key)||!phrase||!zh||!/[\u4e00-\u9fff]/.test(zh)||!new RegExp('\\b'+key+'\\b','i').test(phrase))throw Error('Invalid usage pair '+key);
     paired.add(key);
   }
   return [index.get(a),index.get(b),p,z,q,y];
 });
 const topics=new Set();
 const nuances=read('nuances.tsv').split('\n').map(line=>{
   const [head,note,...extra]=line.split('\t'),keys=head.split(' ');
   const id=keys.slice().sort().join(' ');
   if(extra.length||topics.has(id)||keys.length<2||new Set(keys).size!==keys.length||!/[\u4e00-\u9fff]/.test(note)||keys.some(k=>!index.has(k)||!note.includes(k)))throw Error('Invalid word comparison '+head);
   topics.add(id);return [keys,note];
 });
 const groups=new Map(),senses=read('usage-senses.tsv').split('\n').map(line=>{
   const [key,focus,cn,gloss,en,zh,...rest]=line.split('\t'),n=index.get(key);
   if(n===undefined||rest.length||!focus||!en||!en.includes(focus)||!new RegExp('\\b'+key+'\\b','i').test(focus)||
     ![cn,zh].every(t=>t&&/[\u4e00-\u9fff]/.test(t))||!gloss||/[<>\u4e00-\u9fff]/.test(en+gloss)){
     throw Error('Invalid sense '+key);
   }
   if(!groups.has(n))groups.set(n,[]);
   const group=groups.get(n);
   if(group.some(t=>t.cn===cn||t.en===en||t.focus===focus))throw Error('Ambiguous sense '+key);
   group.push({cn,en,focus});
   return [n,focus,cn,gloss,en,zh];
 });
 for(const [n,list] of groups)if(list.length<2||list.length>6)throw Error('Invalid number of choices for '+entries[n][0]);
 const sentences=new Set();
 const contexts=read('contexts.tsv').split('\n').map(line=>{
   const [en,zh,...rest]=line.split('\t'),key=en.toLowerCase();
   if(rest.length||!/^[A-Z][A-Za-z.,' :?!-]+[.?!]$/.test(en)||en.length>155||!zh||!/[\u4e00-\u9fff]/.test(zh)||/[<>]/.test(zh)||sentences.has(key))throw Error('Invalid learner sentence '+line);
   sentences.add(key);return [en,zh];
 });
 return {catalog,entries,definitions,inflections,readings,hearing,contrasts,nuances,contexts,senses,notice:read('NOTICE.txt')};
}
module.exports=bookData;
