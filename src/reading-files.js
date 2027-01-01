/* Text and EPUB are reduced to a chapter title and plain paragraphs. We never
   run book scripts, follow external references, or insert book HTML into the DOM. */
(function(root){
'use strict';
function create(R,inflate){
 const utf8=new TextDecoder('utf-8',{fatal:true});
 const read64=s=>{
   const raw=atob(s),out=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
   return out;
 };
 const base64=buf=>{
   const bytes=new Uint8Array(buf);let out='';
   for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));
   return btoa(out);
 };
 const crcTable=Uint32Array.from({length:256},(_,v)=>{
   for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1;
   return v;
 });
 function checksum(data){
   let c=-1;
   for(let i=0;i<data.length;i++)c=(c>>>8)^crcTable[(c^data[i])&255];
   return ~c>>>0;
 }
 function expand(data,raw=false,max=R.limits.expanded){
   // Some inflate implementations accept a truncated gzip trailer. Verify that
   // the final size and checksum describe exactly one complete member.
   const tail=raw?null:new DataView(data.buffer,data.byteOffset,data.byteLength);
   if(!raw&&(data.length<18||data[0]!==31||data[1]!==139||data[2]!==8||tail.getUint32(data.length-4,true)>max))throw Error('invalid');
   const z=new (inflate().Inflate)({chunkSize:32768,windowBits:raw?-15:31}),parts=[];
   let n=0;
   z.onData=chunk=>{
     n+=chunk.length;if(n>max)throw Error('length');
     parts.push(chunk);
   };
   if(!z.push(data,true)||z.err||!n)throw Error('invalid');
   const buf=new Uint8Array(n);let i=0;
   for(const b of parts){buf.set(b,i);i+=b.length}
   if(tail&&(tail.getUint32(data.length-4,true)!==n||tail.getUint32(data.length-8,true)!==checksum(buf)))throw Error('invalid');
   return buf;
 }
 function unpack(s,max){return utf8.decode(expand(read64(s),false,max))}
 async function encode(chapters){
   const text=JSON.stringify(chapters);
   if(new TextEncoder().encode(text).length>R.limits.expanded)throw Error('length');
   if(typeof CompressionStream==='function'&&typeof Blob.prototype.stream==='function'){
     try{
       const buf=await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
       const code=base64(buf);
       if(code.length<text.length&&unpack(code)===text)return 'g:'+code;
     }catch{}
   }
   return 'z:'+text;
 }
 function decode(data){
   const s=data.slice(2);
   return R.checkChapters(JSON.parse(data.startsWith('g:')?unpack(s):s));
 }
 function checkBook(b){
   const data=decode(b.data);
   if(data.length!==b.chapters||R.paginate(data).words!==b.words)throw Error('invalid');
   return data.reduce((n,[t,p])=>n+t.length+p.reduce((v,s)=>v+s.length,0),0);
 }
 function text(bytes){
   const name=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
   return new TextDecoder(name,{fatal:true}).decode(bytes);
 }
 function zip(buf){
   const v=new DataView(buf),bytes=new Uint8Array(buf),n=bytes.length;
   const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
   let end=n-22;
   for(;end>=Math.max(0,n-65557);end--)if(u32(end)===0x06054b50&&end+22+u16(end+20)===n)break;
   if(end<0||u32(end)!==0x06054b50||u16(end+4)||u16(end+6))throw Error('epub');
   const count=u16(end+10),index=new Map();
   let pos=u32(end+16),total=0;
   if(count>8000||u32(end+12)+pos>end)throw Error('epub');
   for(let i=0;i<count;i++){
     if(u32(pos)!==0x02014b50)throw Error('epub');
     const len=u16(pos+28),key=utf8.decode(bytes.subarray(pos+46,pos+46+len));
     if(!key||key.includes('\\')||key.includes('\0')||key.startsWith('/')||key.split('/').includes('..')||index.has(key))throw Error('epub');
     index.set(key,pos);
     pos+=46+len+u16(pos+30)+u16(pos+32);
     if(pos>end)throw Error('epub');
   }
   return function read(file,limit=4200000){
     if(!index.has(file))throw Error('epub');
     const p=index.get(file),local=u32(p+42),len=u32(p+20),size=u32(p+24),method=u16(p+10);
     if(u16(p+8)&1)throw Error('locked');
     if(size>limit||(total+=size)>11000000)throw Error('length');
     if(u32(local)!==0x04034b50||u16(local+8)!==method)throw Error('epub');
     const at=local+30+u16(local+26)+u16(local+28);
     if(at+len>end)throw Error('epub');
     let data=bytes.subarray(at,at+len);
     if(method===8)data=expand(data,true,size);
     else if(method!==0)throw Error('epub');
     if(size!==data.length)throw Error('epub');
     if(checksum(data)!==u32(p+16))throw Error('epub');
     return text(data);
   };
 }
 function xml(s){
   if(/<!ENTITY\b|<!DOCTYPE[^>]*\[|<\?xml-stylesheet/i.test(s))throw Error('epub');
   s=s.replace(/<!DOCTYPE[^>]*>/ig,'').replace(/&(?:nbsp|ensp|emsp|thinsp);/g,' ').replaceAll('&mdash;','—').replaceAll('&ndash;','–').replaceAll('&rsquo;','’').replaceAll('&lsquo;','‘').replaceAll('&ldquo;','“').replaceAll('&rdquo;','”').replaceAll('&hellip;','…');
   const d=new DOMParser().parseFromString(s,'application/xml');
   if(d.getElementsByTagName('parsererror').length||d.documentElement.localName==='parsererror')throw Error('epub');return d;
 }
 function join(dir,name){
   let s;
   try{s=decodeURIComponent(name.split('#')[0])}catch{throw Error('epub')}
   if(!s||/^(?:\/|.*?:)|\\|\0/.test(s))throw Error('epub');
   const parts=dir?dir.split('/').slice(0,-1):[];
   for(const p of s.split('/')){
     if(!p||p==='.')continue;
     if(p==='..'){if(!parts.length)throw Error('epub');parts.pop()}else parts.push(p);
   }
   return parts.join('/');
 }
 function epub(buffer){
   const read=zip(buffer),many=(d,t)=>[...d.getElementsByTagNameNS('*',t)],first=(d,t)=>d.getElementsByTagNameNS('*',t)[0];
   const ref=first(xml(read('META-INF/container.xml',262144)),'rootfile')?.getAttribute('full-path');
   if(!ref)throw Error('epub');
   const opf=join('',ref),d=xml(read(opf,800000)),spine=first(d,'spine'),meta=first(d,'metadata'),map=new Map();
   if(!spine||!meta)throw Error('epub');
   const title=R.clean(first(meta,'title')?.textContent||''),author=R.clean(first(meta,'creator')?.textContent||'');
   for(const el of many(d,'item')){
     const type=el.getAttribute('media-type')||'';
     if(!['application/xhtml+xml','text/html'].includes(type))continue;
     const prop=el.getAttribute('properties')||'';
     if(/\bnav\b/.test(prop))continue;
     map.set(el.getAttribute('id'),el.getAttribute('href'));
   }
   const chapters=[],seen=new Set();let length=0;
   const sequence=many(spine,'itemref');
   if(sequence.length>2000)throw Error('length');
   for(const ref of sequence){
     const href=map.get(ref.getAttribute('idref'));
     if(!href||ref.getAttribute('linear')==='no')continue;
     const file=join(opf,href);
     if(seen.has(file))continue;seen.add(file);
     const doc=xml(read(file)),body=first(doc,'body');
     if(!body)throw Error('epub');
     for(const tag of ['script','style','link','img','svg','iframe','audio','video','nav','object','form','noscript','template'])for(const node of many(body,tag))node.remove();
     for(const br of many(body,'br'))br.replaceWith(doc.createTextNode(' '));
     let heading='',lines=[],line='';
     const flush=()=>{const s=R.clean(line);line='';if(s){if((length+=s.length)>R.limits.characters)throw Error('length');lines.push(s)}};
     function visit(el,depth=0){
       if(depth>80)throw Error('invalid');
       if(el.nodeType===3||el.nodeType===4){line+=el.nodeValue;return}
       if(el.nodeType!==1)return;
       const name=el.localName.toLowerCase();
       if(!heading&&/^h[1-4]$/.test(name)&&!lines.length&&!line.trim()){heading=R.shorten(R.clean(el.textContent),160);return}
       const block=/^(p|section|header|footer|aside|li|div|h[1-6]|blockquote|address|dt|dd|td|tr|pre|hr)$/.test(name);
       if(block)flush();
       for(const child of el.childNodes)visit(child,depth+1);
       if(block)flush();
     }
     visit(body);flush();
     if(lines.length)chapters.push([heading||R.shorten(R.clean(first(doc,'title')?.textContent||''),150),lines]);
   }
   return {title,author,chapters:R.checkChapters(chapters)};
 }
 async function file(f){
   if(!f||!f.size||f.size>24*1024*1024)throw Error('file');
   const name=f.name||'';
   const data=await f.arrayBuffer();
   if(/\.epub$/i.test(name)||f.type==='application/epub+zip'||(data.byteLength>=4&&new DataView(data).getUint32(0)===0x504b0304))return epub(data);
   if(f.size>R.limits.expanded||/\.(?:pdf|docx?|zip|html?|rtf)$/i.test(name))throw Error('file');
   const s=text(new Uint8Array(data));
   return {title:name.replace(/\.(?:txt|md|text)$/i,''),author:'',text:s,chapters:R.parseText(s)};
 }
 return {file,epub,decode,encode,unpack,checkBook};
}
if(typeof module!=='undefined'&&module.exports)module.exports={create};else root.WordbayFiles={create};
})(globalThis);
