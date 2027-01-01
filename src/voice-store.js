/* A pack is a concatenation of complete MP3 files, indexed by byte offset.
   Built-in speech never sends the requested text or learning records to a server. */
(function(root){
'use strict';
function printable(text){
 return String(text??'').normalize('NFKC').replace(/[‘’ʼ]/g,"'").replace(/[“”]/g,'"')
   .replace(/[\u2010\u2011\u2212]/g,'-').replace(/\u00ad/g,'').replace(/。/g,'.')
   .replace(/[\s\u200b]+/g,' ').trim();
}
function key(text){return printable(text).toLowerCase()}
function unquote(s){
 const a=s[0],b=s[s.length-1];
 if((a==='"'||a==="'")&&b===a&&s.length>2&&!s.slice(1,-1).includes(a))return s.slice(1,-1).trim();
 return s;
}
function language(text){
 // Keep named letters in "Plan A", "grade A", "A to B" and "A.I.".
 return unquote(printable(text))
   .replace(/\ba litte\b/gi,'a little')
   .replace(/\bA (little|few)\b/gi,(_,v)=>'a '+v.toLowerCase())
   .replace(/(^|[.?!,:;]\s+|["(])A (?=[a-z])(?!to [A-Z]\b|and [A-Z]\b|or [A-Z]\b)/g,'$1a ');
}
function sentences(text){
 const src=printable(text);
 if(!src)return [];
 const out=[],re=/[.!?]+["')\]]*(?=\s|$)/g;
 let part,from=0;
 while((part=re.exec(src))){
   const left=src.slice(from,re.lastIndex).trim();
   if(!left)continue;
   const title=/(?:^|[\s"'(])(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|e\.g|i\.e|[a-z]\.[a-z])\.$/i;
   const next=src.slice(re.lastIndex).trimStart();
   // Keep the full stop in a.m. / U.S. when it also ends the sentence.
   const newClause=/(?:^|\s)(?:[a-z]\.){2,}$/i.test(left)&&/^(?:I|It|He|She|They|We|You|This|That|The|There|A|An|In|At|What|When|How|Can|Could|Do|Did|Will|Would|Then|But|After|Before|My|His|Her|Their|Our|Please)\b/.test(next);
   if(re.lastIndex<src.length&&!newClause&&(title.test(left)||/(?:^|\s)(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/i.test(left)&&/^\d/.test(next)||/[0-9]\.$/.test(left)&&/^\s+[0-9]/.test(src.slice(re.lastIndex))&&left.length<4))continue;
   out.push(left);from=re.lastIndex;
 }
 if(from<src.length&&src.slice(from).trim())out.push(src.slice(from).trim());
 return out;
}
function relaxed(text){
 return unquote(key(text)).replace(/[,;:!?."…–—()[\]]+/g,' ').replace(/\s+/g,' ').trim();
}
function chunks(text,preserve=false){
 const tokens=(preserve?printable(text):language(text)).split(' '),out=[];
 // Leave ordinary sentences intact. Long input is split first at punctuation,
 // then at a clause boundary. An article always travels with the next word.
 while(tokens.length){
   let size=0,n=0,choice=0,weight=-1;
   for(;n<tokens.length;n++){
     const w=tokens[n],after=tokens[n+1]||'';
     if(size+w.length>155&&n>0)break;
     size+=w.length+1;
     if(size<50||/^['"]?(?:mr|mrs|ms|dr|prof|st)\.$/i.test(w)||/^['"]?(?:a|an|the|to|of|for|my|our|your|is|are|can|could|a?nd|or|that|would|should|have|in|on|at|as|with|by|from|little|few)$/i.test(w))continue;
     const score=/[.!?]["']?$/.test(w)&&!/^(?:dr|ms|mr|mrs|prof|st|vs|e\.g|i\.e)\.$/i.test(w)?4:
       /[,;:]["']?$/.test(w)?3:/^(?:but|after|while|before|although|because|if|even|and|when|which|who|where|until|unless|so)$/i.test(after)?2:1;
     if(score>=weight){choice=n+1;weight=score}
   }
   if(n===tokens.length){out.push(tokens.join(' '));break}
   out.push(tokens.splice(0,choice||n||1).join(' '));
 }
 return out.filter(Boolean);
}
function buffer64(s){
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes;
}
function create(packs,env=root,resources=[]){
 const base=packs.length;
 packs=packs.concat(resources);
 const db=new Map(),alias=new Map(),recent=new Map(),inflight=new Map(),cache='wordbay-speech-v1';
 let size=0;
 packs.forEach((p,i)=>{
   let begin=0;
   p.keys?.forEach((name,j)=>{
     const len=p.lengths[j];
     db.set(name,{pack:i,begin,len});
     if(/[.?!]$/.test(name))alias.set(name.slice(0,-1),name);
     begin+=len;
   });
   size+=p.size;
 });
 let simple;
 function recording(text){
   const raw=language(text);
   if(/^A[.!?]?$/.test(raw)&&db.has('a|alt'))return 'a|alt';
   if(/^(US|AM)\.?$/.test(raw)){
     const abbr=raw[0].toLowerCase()+'.'+raw[1].toLowerCase()+'.';
     return db.has(abbr)?abbr:'';
   }
   const q=key(raw),plain=q.replace(/[?!.]+$/,'');
   if(db.has(q))return q;
   if(db.has(plain))return plain;
   if(alias.has(plain))return alias.get(plain);
   if(!q.includes(' ')||q.includes('|'))return '';
   // Only reuse a recording if the words, in order, select exactly one take.
   // Keep apostrophes, hyphens and sentence boundaries meaningful.
   if(/[.!?]["']?\s/.test(q))return '';
   if(!simple){
     simple=new Map();
     for(const name of db.keys()){
       if(!name.includes(' ')||/[.!?]["']?\s/.test(name))continue;
       const k=relaxed(name);
       simple.set(k,simple.has(k)?'':name);
     }
   }
   return simple.get(relaxed(q))||'';
 }
 function locate(text){return db.get(recording(text))}
 function script(input){
   const raw=printable(input),one=recording(raw);
   if(one)return [{text:raw,clip:one}];
   return sentences(raw).flatMap(s=>s.length>380?chunks(s,true).map(text=>({text,clip:recording(text),segment:true})):[{text:s,clip:recording(s)}]);
 }
 const url=p=>new URL('voice/'+p.file,env.location.href).href;
 function remember(p,buf){
   if(recent.size>=6)recent.delete(recent.keys().next().value);
   recent.set(p.file,buf);return buf;
 }
 async function validate(p,r){
   if(!r||!r.ok||r.redirected)throw Error('Voice resource unavailable');
   return verify(p,await r.arrayBuffer());
 }
 async function verify(p,buf){
   if(buf.byteLength!==p.size)throw Error('Voice resource incomplete');
   if(env.crypto?.subtle){
     const sha=await env.crypto.subtle.digest('SHA-256',buf);
     const hex=Array.from(new Uint8Array(sha),v=>v.toString(16).padStart(2,'0')).join('');
     if(hex!==p.sha)throw Error('Voice resource mismatch');
   }
   return buf;
 }
 async function fetchPack(p,useCache=true){
   if(useCache){
     try{
       const copy=await env.caches?.match(url(p),{cacheName:cache});
       if(copy)return remember(p,await validate(p,copy));
     }catch{}
   }
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),14000);
   try{
     const r=await env.fetch(url(p),{mode:'same-origin',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal});
     return remember(p,await validate(p,r));
   }finally{clearTimeout(timer)}
 }
 function load(p){
   if(recent.has(p.file))return Promise.resolve(recent.get(p.file));
   if(!inflight.has(p.file))inflight.set(p.file,fetchPack(p).finally(()=>inflight.delete(p.file)));
   return inflight.get(p.file);
 }
 async function bytes(item){
   const {pack,begin,len}=item,p=packs[pack];
   if(!p||begin<0||len<1||begin+len>p.size)throw Error('No such clip');
   if(env.WordbayHost){
     const data=await env.WordbayHost.clip(p.file,begin,len);
     const raw=buffer64(data);if(raw.length!==len)throw Error('Incomplete clip');return raw.buffer;
   }
   if(!env.WordbayOffline){
     const doc=env.document,id='wb-sound-'+pack;
     let node=doc.getElementById(id);
     // The stand-alone file can become interactive before the parser reaches the last audio block.
     if(doc.readyState==='loading'&&(!node?.firstChild||node.firstChild.length<Math.ceil((begin+len)/3)*4)){
       await new Promise(resolve=>doc.addEventListener('DOMContentLoaded',resolve,{once:true}));
       node=doc.getElementById(id);
     }
     if(!node)throw Error('Missing embedded speech');
     // Read only the base64 units that overlap this clip, even on a large phone file.
     const from=Math.floor(begin/3),to=Math.ceil((begin+len)/3);
     const encoded=node.firstChild?.substringData(from*4,(to-from)*4);
     if(!encoded)throw Error('Missing clip');
     const raw=buffer64(encoded).slice(begin%3,begin%3+len);
     if(raw.length!==len)throw Error('Truncated clip');
     return raw.buffer;
   }
   const packData=await load(p);
   return packData.slice(begin,begin+len);
 }
 // Resource blocks share the same local/embedded/web reader. Native reads
 // stay inside the 128 KiB bound imposed by the Android message bridge.
 async function asset(section,onBlock=()=>{},cancelled=()=>false){
   const {first,count,length}=section;
   const buf=new Uint8Array(length);
   let next=0,offset=0,failed=false;
   function guard(){if(cancelled()||failed)throw Error('cancelled')}
   async function copy(){
     while(next<count){
       guard();
       const pack=base+first+next++,meta=packs[pack],at=offset;
       offset+=meta.size;
       if(env.WordbayOffline&&!env.WordbayHost){
         const block=await load(meta);guard();buf.set(new Uint8Array(block),at);
       }else{
         const step=env.WordbayHost?131072:meta.size;
         for(let i=0;i<meta.size;i+=step){
           guard();
           const part=await bytes({pack,begin:i,len:Math.min(step,meta.size-i)});
           guard();buf.set(new Uint8Array(part),at+i);
         }
         await verify(meta,buf.buffer.slice(at,at+meta.size));
         // Give a WebView without crypto.subtle a chance to repaint.
         if(!env.crypto?.subtle)await new Promise(resolve=>setTimeout(resolve,0));
       }
       guard();onBlock(meta.size);
     }
   }
   try{await Promise.all([copy(),copy(),copy()])}catch(e){failed=true;throw e}
   if(offset!==length)throw Error('Incomplete model');
   return buf.buffer;
 }
 // Several courses can share the same pack. Always deduplicate by physical file.
 function select(texts){
   const ids=new Set();
   if(texts==='model'||texts==='studio'||texts==='hd')resources.forEach((f,i)=>{
     if((f.type==='studio'||f.type==='hd'?f.type:'model')===texts)ids.add(base+i);
   });
   else for(const text of texts){
      const item=db.get(key(text))||locate(text);
      if(item)ids.add(item.pack);
   }
   return [...ids].sort((a,b)=>a-b);
 }
 async function stored(ids=null){
   const group=ids?ids.map(i=>packs[i]):packs,bytes=group.reduce((n,p)=>n+p.size,0);
   if(!env.WordbayOffline)return {count:group.length,bytes};
   try{
     if(!await env.caches.has(cache))return {count:0,bytes:0};
     const bucket=await env.caches.open(cache),keys=new Set((await bucket.keys()).map(req=>req.url));
     const done=group.filter(p=>keys.has(url(p)));
     return {count:done.length,bytes:done.reduce((n,p)=>n+p.size,0)};
   }catch{return {count:0,bytes:0}}
 }
 function weight(ids){return ids?ids.reduce((n,i)=>n+packs[i].size,0):size}
 async function save(onProgress,aborted,ids=null){
   if(!env.WordbayOffline)throw Error('Already local');
   const group=ids?ids.map(i=>packs[i]):packs,total=weight(ids);
   if(!total)throw Error('Empty selection');
   const bucket=await env.caches.open(cache);
   let saved=0,i=0,error;
   async function copy(){
     while(!error&&!aborted()&&i<group.length){
       const p=group[i++];
       try{
         const source=await bucket.match(url(p));
         let ok=false;
         if(source)try{await validate(p,source);ok=true}catch{await bucket.delete(url(p))}
         if(!ok){
            const buf=await load(p);if(aborted())return;
            // Cache only verified bytes, never a response carrying headers or cookies.
            await bucket.put(url(p),new Response(buf,{headers:{'Content-Type':'application/octet-stream','X-Wordbay-Pack':p.sha}}));
         }
         onProgress(saved+=p.size,total);
       }catch(e){error=e}
     }
   }
   await Promise.all([copy(),copy(),copy()]);
   if(error)throw error;
   if(aborted())return false;
   const current=new Set(packs.map(url));
   for(const r of await bucket.keys())if(!current.has(r.url))await bucket.delete(r);
   if((await stored(ids)).count!==group.length)throw Error('Storage full');
   return true;
 }
 async function remove(){
   recent.clear();
   if(env.WordbayOffline)await env.caches.delete(cache);
 }
 return {total:db.size,size,count:packs.length,locate,recording,script,bytes,asset,stored,save,remove,select,weight};
}
const api={key,printable,language,chunks,sentences,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.WordbayVoice=api;
})(globalThis);
