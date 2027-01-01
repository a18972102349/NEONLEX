/* Run with Node.js 20+ only. All local assets, including vector glyphs, are already present. */
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const compact=process.argv[2]==='--site';
const base=__dirname,src=path.join(base,'src'),dist=path.join(base,compact?'build':'dist');
const read=f=>fs.readFileSync(path.join(src,f),'utf8').replace(/\r\n/g,'\n');
const data=(f,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(src,'assets',f)).toString('base64');
const core=require('./src/memory.js'),scenes=require('./src/scenes.js');
const words=core.parseWords(read('words.txt'),read('transfer.txt'));
if (words.length!==192||new Set(words.map(w=>w.id)).size!==words.length||scenes.length!==24)throw Error('Unexpected content shape');
const patterns=core.parsePatterns(read('patterns.txt'),scenes);
const bookData=require('./src/book-data.cjs')();
const css=(read('style.css')+'\n'+read('polish.css')+'\n'+read('night.css')+'\n'+read('books.css')+'\n'+read('lexicon.css')+'\n'+read('listening.css')+'\n'+read('pairs.css')+'\n'+read('reading.css')+'\n'+read('voice.css')+'\n'+read('stories.css')+'\n'+read('chapter.css')+'\n'+read('preview-words.css')+'\n'+read('neon.css')+'\n'+read('station.css')+'\n'+read('prism.css')).replace(/asset\(([a-z]+)\)/g,(_,k)=>'url("'+data(k+'.webp','image/webp')+'")');
const glyphs=read('assets/lucide.json');
const packs=JSON.parse(read('voice-index.json'));
const studio=JSON.parse(read('studio-index.json'));
const hd=require('./src/hd-data.cjs')(!compact&&process.argv.length>2);
const local=JSON.parse(read('local-model.json')),allAssets=packs.concat(local.blocks,studio.blocks,hd.index.blocks);
const clips=new Set(),spans=studio.blocks.map(()=>0);
for(const [id,text,kind,k,offset,len,duration,bars] of studio.tracks){
 if(!id||clips.has(id)||!text||!['coach','dialogue','story','cast'].includes(kind)||!studio.blocks[k]||offset!==spans[k]||!Number.isInteger(len)||len<=0||duration<100||bars.length!==56||bars.some(n=>n<1||n>100))throw Error('Invalid studio track '+id);
 clips.add(id);spans[k]+=len;
}
if(spans.some((n,i)=>n!==studio.blocks[i].size)||clips.size!==390)throw Error('Incomplete studio');
const stories=JSON.parse(read('stories.json')),cues=JSON.parse(read('studio-cues.json'));
const cast=JSON.parse(read('chapter.json'));
const cyclone=JSON.parse(read('cyclone.json'));
const castLookup=new Map(studio.tracks.map(([id,text,kind,b,o,n,ms])=>[id,{text,duration:ms/1000}]));
for(const [production,size] of [[cast,73],[cyclone,77]]){
 const scriptBook=JSON.parse(read('classics/'+production.book+'.json'))[production.index][1];
 const performance=require('./src/chapter-core.js').create(production,castLookup,s=>s);
 if(performance.byTrack.size!==size||scriptBook.length!==performance.table.length||scriptBook.some((p,i)=>performance.table[i].map(x=>x.text).join(' ')!==p)||production.parts.some(([id])=>!cues[id]?.length))throw Error('Incomplete chapter '+production.book);
}
if(cyclone.lessons.length!==18||cyclone.cn.length!==77||cyclone.gaps.length!==77||cyclone.questions.length!==6)throw Error('Cyclone exercises missing');
const shortLines=stories.flatMap(x=>x.lines);
if(stories.length!==7||shortLines.length!==35||new Set(shortLines.map(x=>x.id)).size!==35)throw Error('Story count');
for(const {id,en,target} of shortLines){
 const track=studio.tracks.find(x=>x[0]===id);
 if(!track||track[1]!==en||!cues[id]?.length||!en.includes(target[0]))throw Error('Incomplete story '+id);
}
// Use every lossless size reduction to fit both narrated chapters.
let index=0;
for(const name of ['wasm','model','style','phones']){
 const s=local.assets[name];
 if(!s||s.first!==index||!Number.isSafeInteger(s.count)||s.count<1||s.length!==local.blocks.slice(index,index+s.count).reduce((n,p)=>n+p.size,0))throw Error('Missing voice resource '+name);
 index+=s.count;
}
if(index!==local.blocks.length||new Set(allAssets.map(p=>p.file)).size!==allAssets.length)throw Error('Duplicate or incomplete assets');
const packPath=p=>path.join(base,'dist','voice',p.file);
const packBytes=p=>p.type==='hd'?hd.parts.get(p.file):fs.readFileSync(packPath(p));
const packed=Object.create(null);
if(compact)fs.mkdirSync(path.join(dist,'voice'),{recursive:true});
for(const [i,p] of allAssets.entries()){
 if(i<packs.length){
 if(!/^s\d{4}-[a-f0-9]{12}\.bin$/.test(p.file)||p.keys.length!==p.lengths.length||p.lengths.reduce((a,b)=>a+b,0)!==p.size||p.lengths.some(v=>!Number.isInteger(v)||v<1||v>131072))throw Error('Invalid voice pack metadata');
 }else if(!/^s[789]\d{3}-[a-f0-9]{12}\.bin$/.test(p.file)||!p.file.includes(p.sha.slice(0,12))||p.size<=0||p.size>393216)throw Error('Invalid local model block');
 const raw=packBytes(p);
 if(raw.length!==p.size||createHash('sha256').update(raw).digest('hex')!==p.sha)throw Error('Voice pack check failed '+p.file);
 if(compact){
   // Compress any smaller wire representation after verifying it is reversible.
   // The media decoder always receives the original bytes.
   const z=require('node:zlib');
   const encoded=z.gzipSync(raw,{level:9});
   const target=path.join(dist,'voice',p.file);
   if(encoded.length<raw.length){
     if(!z.gunzipSync(encoded).equals(raw))throw Error('Non-reversible asset '+p.file);
     packed[p.file]=[raw.length,encoded.length];
     fs.writeFileSync(target,encoded);
   }else fs.copyFileSync(packPath(p),target);
 }
}
const inline=s=>JSON.stringify(s).replaceAll('<','\\u003c');
// Plain JSON remains easy to inspect locally. On the private site, compress
// large dictionaries and voice keys separately to limit transient memory.
const payload=obj=>{
 const plain=inline(obj);
 if(!compact||plain.length<20000)return plain;
 const enc=require('node:zlib').gzipSync(Buffer.from(plain),{level:9}).toString('base64');
 return enc.length+24<plain.length?'WB_JSON("'+enc+'")':plain;
};
const worker=read('assets/ort-worker.min.txt')+'\nconst inflateHd=()=>('+read('assets/pako-inflate.txt')+');\n'+read('voice-worker.js');
const readingSounds=read('classics/speech.tsv').trim();
if(readingSounds.split('\n').some(row=>!/^[a-z]+(?:['-][a-z]+)*\t[\p{L}ˈˌː ]{1,90}$/u.test(row)))throw Error('Invalid reading pronunciation');
const attribution=['classics/SOURCES.md','classics/WORDNET-LICENSE.txt','assets/LUCIDE-LICENSE.txt','assets/Apache-2.0.txt','assets/ORT-MIT.txt','assets/ORT-Notices.txt'].map(read).join('\n\n');
const environment=compact?'wordbayWebTransport(globalThis,'+inline(packed)+',WB_INFLATE)':'globalThis';
const scripts=['memory.js','scenes.js','placement.js','book-core.js','ear-data.js','voice-store.js','phonetics.js','listen-core.js','context-index.js','reading-core.js','reading-files.js','reading-lex.js','story-core.js','chapter-core.js'].map(read).join('\n')+
  '\n(function(){\n"use strict";\n/*\n'+read('assets/LUCIDE-LICENSE.txt')+'\n*/\nconst GLYPHS='+glyphs+';\n'+
  'const LIT_SOUNDS='+inline(readingSounds)+',LOCAL_FILES='+inline(local)+',LOCAL_WORKER='+inline(worker)+';\n'+
  (compact?read('web-transport.js')+'\n':'')+
  'let wbInflater;const WB_INFLATE=()=>wbInflater??=('+read('assets/pako-inflate.txt')+');\n'+
  'function WB_JSON(encoded){const b=atob(encoded),a=new Uint8Array(b.length);for(let j=0;j<a.length;j++)a[j]=b.charCodeAt(j);return JSON.parse(new TextDecoder().decode(WB_INFLATE().ungzip(a)))}\n'+
  'const CAST_DATA='+payload(cast)+',CYCLONE='+payload(cyclone)+';\n'+
  'const STORIES='+payload(stories)+',EPS=globalThis.WordbayStories;\n'+
  'const STUDIO_DATA='+payload(studio)+',STUDIO_CUES='+read('studio-cues.json')+',HD_INDEX='+inline(hd.index)+',WB_CREDITS='+payload(attribution)+';\n'+
  'const PRESS='+inline(require('./src/reading-data.cjs')())+';\n'+
  'const RC=globalThis.WordbayReading,RF=globalThis.WordbayFiles.create(RC,WB_INFLATE);\n'+
  'const VOICE=globalThis.WordbayVoice.create('+payload(packs)+','+environment+',LOCAL_FILES.blocks.concat(STUDIO_DATA.blocks,HD_INDEX.blocks));\n'+
  'const BK=globalThis.WordbayBooks.create('+payload(bookData)+');\n'+
  'const EAR_PEAKS='+read('ear-peaks.json')+';\n'+
  'const lexNotes='+payload(Object.fromEntries(read('shelf/notes.tsv').trimEnd().split('\n').map(s=>s.split('\t'))))+';\n'+
  'const TALK='+payload(require('./src/talk-data.cjs')(words))+';\n'+
  'const EN_TEXT='+payload(require('./src/language-data.cjs')(scenes,words,bookData))+';\n'+
  'const BASE='+payload(words)+';\nconst PATTERNS='+payload(patterns)+';\n'+
  'const LOGO='+JSON.stringify(data('icon-192.png','image/png'))+';\n'+
  ['illustrations.js','speech-quality.js','local-speech.js','buffer-audio.js','media.js','app.js','neon.js','pages.js','learn.js','role.js','phrases.js','sampler.js','extras.js','lexicon.js','reader.js','books.js','book-learn.js','book-actions.js','ear.js','radio.js','pairs.js','audio-book.js','reading.js','reading-room.js','reading-notes.js','language.js','voice-lab.js','narrator.js','chapter.js','cyclone.js','preview-words.js','stories.js','sentence-lab.js','actions.js'].map(read).join('\n\n')+'\n})();';
if(/<\/script/i.test(scripts))throw Error('Unexpected closing script');
// Check the entire concatenated program before replacing a working preview.
new (require('node:vm').Script)(scripts,{filename:'wordbay-inline.js'});
const html=read('index.html').replace('@@CSS@@',()=>css).replace('@@LOGIC@@',()=>scripts).replaceAll('@@ICON@@',data('icon-192.png','image/png'));
fs.mkdirSync(dist,{recursive:true});
for(const name of ['icon-192.png','icon-512.png'])fs.copyFileSync(path.join(src,'assets',name),path.join(dist,name));
const manifest={id:'./',name:'霓语 NEONLEX',short_name:'霓语',description:'AI 配音、英文原著、双解词典、分级背词和长句精听',start_url:'./',scope:'./',display:'standalone',theme_color:'#090c18',background_color:'#090c18',lang:'zh-CN',icons:[192,512].map(s=>({src:'icon-'+s+'.png',sizes:s+'x'+s,type:'image/png',purpose:'any'}))};
fs.writeFileSync(path.join(dist,'app.webmanifest'),JSON.stringify(manifest));
// Explicit offline storage for the hosted origin. The single file and Android
// host already contain the lessons and do not register a web service worker.
const shell=read('index.html').replaceAll('@@ICON@@',data('icon-192.png','image/png'))
 .replace('@@MANIFEST@@','<link rel="manifest" href="./app.webmanifest">')
 .replace('<style>@@CSS@@','<style id="wordbay-style">@@CSS@@')
 .replace('<script>\n@@LOGIC@@\n</script>','<script id="wordbay-code">@@LOGIC@@</script>')
 .split(/@@CSS@@|@@LOGIC@@/);
if(shell.length!==3||!shell[1].endsWith('id="wordbay-code">'))throw Error('Unexpected page template');
const source=read('offline.js'),sw=read('wordbay-worker.js');
const revision=createHash('sha256').update(html+source+sw).digest('hex').slice(0,16);
const boot=source.replace('__WB_BUILD__',revision).replace('__WB_STATIC_SHELL__',()=>JSON.stringify(shell).replaceAll('<','\\u003c'));
if(/<\/script/i.test(boot))throw Error('Unexpected offline source');
const published=[shell[0],css,shell[1],boot,'\n',scripts,shell[2]].join('');
new (require('node:vm').Script)(boot+'\n'+scripts,{filename:'wordbay-hosted.js'});
new (require('node:vm').Script)(sw,{filename:'wordbay-worker.js'});
fs.writeFileSync(path.join(dist,'wordbay-worker.js'),sw);
// The optional bundle is embedded only in the file or the APK. Never
// replace a working web preview with pages that refer to unserved HD blocks.
if(!hd.index.bundled)fs.writeFileSync(path.join(dist,'index.html'),published);
const single=html.replace('@@MANIFEST@@','');
if(compact){
 const remaining=new Set(allAssets.map(p=>'voice/'+p.file).concat('app.webmanifest','icon-192.png','icon-512.png','index.html','wordbay-worker.js'));
 let size=0,tar=4096;
 for(const file of fs.readdirSync(dist,{recursive:true,withFileTypes:true})){
   const name=path.join(file.parentPath||file.path,file.name),rel=path.relative(dist,name).split(path.sep).join('/');
   if(file.isDirectory()&&rel==='voice')continue;
   if(!file.isFile()||!remaining.delete(rel))throw Error('Unexpected web output '+rel);
   const n=fs.statSync(name).size;
   size+=n;tar+=512+Math.ceil(n/512)*512;
 }
 if(remaining.size||tar>=256*1024*1024)throw Error('Review hosted files or archive size '+tar+' (shell '+Buffer.byteLength(published)+')');
 console.log('Compact web build: '+Object.keys(packed).length+' losslessly encoded blocks, '+size+' bytes, estimated TAR '+tar);
}else if(process.argv[2]){
 const f=path.resolve(process.argv[2]);
 if(process.argv[3]==='android')fs.writeFileSync(f,single);
 else{
   const idx=single.lastIndexOf('</body>');
   fs.writeFileSync(f,single.slice(0,idx));
   // Stream one voice pack at a time. The Android host reads the same assets from its APK.
   allAssets.forEach((p,i)=>fs.appendFileSync(f,'<script type="application/octet-stream" id="wb-sound-'+i+'">'+packBytes(p).toString('base64')+'</script>\n'));
   fs.appendFileSync(f,single.slice(idx));
 }
}
console.log('NEONLEX: '+bookData.entries.length+' headwords across 8 volumes, '+words.length+' contextual entries, '+scenes.length+' dialogues, '+Buffer.byteLength(single)+' text bytes, '+packs.length+' voice packs and '+local.blocks.length+' local synthesis files, '+clips.size+' studio tracks, HD '+hd.index.bundled+'. Build '+createHash('sha256').update(single).digest('hex').slice(0,10));
