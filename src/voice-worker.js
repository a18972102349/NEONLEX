/* Offline sentence voice. Runs only in a dedicated, cancellable worker.
   No network functions. Voice weights, phonetic spellings and runtime are passed as bytes. */
(() => {
 'use strict';
 let nn,style;
 let high=false;
 const kokoro={";":1,":":2,",":3,".":4,"!":5,"?":6,"—":9,"…":10,"\"":11,"(":12,")":13,"“":14,"”":15," ":16,"̃":17,"ʣ":18,"ʥ":19,"ʦ":20,"ʨ":21,"ᵝ":22,"ꭧ":23,"A":24,"I":25,"O":31,"Q":33,"S":35,"T":36,"W":39,"Y":41,"ᵊ":42,"a":43,"b":44,"c":45,"d":46,"e":47,"f":48,"h":50,"i":51,"j":52,"k":53,"l":54,"m":55,"n":56,"o":57,"p":58,"q":59,"r":60,"s":61,"t":62,"u":63,"v":64,"w":65,"x":66,"y":67,"z":68,"ɑ":69,"ɐ":70,"ɒ":71,"æ":72,"β":75,"ɔ":76,"ɕ":77,"ç":78,"ɖ":80,"ð":81,"ʤ":82,"ə":83,"ɚ":85,"ɛ":86,"ɜ":87,"ɟ":90,"ɡ":92,"ɥ":99,"ɨ":101,"ɪ":102,"ʝ":103,"ɯ":110,"ɰ":111,"ŋ":112,"ɳ":113,"ɲ":114,"ɴ":115,"ø":116,"ɸ":118,"θ":119,"œ":120,"ɹ":123,"ɾ":125,"ɻ":126,"ʁ":128,"ɽ":129,"ʂ":130,"ʃ":131,"ʈ":132,"ʧ":133,"ʊ":135,"ʋ":136,"ʌ":138,"ɣ":139,"ɤ":140,"χ":142,"ʎ":143,"ʒ":147,"ʔ":148,"ˈ":156,"ˌ":157,"ː":158,"ʰ":162,"ʲ":164,"↓":169,"→":171,"↗":172,"↘":173,"ᵻ":177};
 function highIds(phones){
   let s=phones;
   for(const [from,to] of [['aɪ','I'],['aʊ','W'],['eɪ','A'],['oʊ','O'],['ɔɪ','Y'],['dʒ','ʤ'],['tʃ','ʧ'],['ɐ','ə'],['ɹ̩','ɚ'],['l̩','ᵊl'],['n̩','ᵊn'],['ɫ','l'],['ɝ','ɜɹ'],['g','ɡ']])s=s.replaceAll(from,to);
   const digits=Array.from(s,c=>kokoro[c]).filter(v=>Number.isInteger(v));
   if(!digits.length||digits.length>508)throw Error('length');
   return BigInt64Array.from([0,...digits,0],n=>BigInt(n));
 }
 async function expand(bytes,meta){
   // Pinned compressed inputs and a bounded result. Inflate off the UI thread.
   if(bytes.byteLength!==meta.bytes||meta.size>95000000)throw Error('length');
   const out=new Uint8Array(meta.size);
   let offset=0;
   const append=part=>{out.set(part,offset);offset+=part.length};
   if(typeof DecompressionStream==='function'){
     const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
     for(;;){const {done,value}=await stream.read();if(done)break;append(value)}
   }else{
     const pako=inflateHd(),z=new pako.Inflate({chunkSize:65536,windowBits:31});
     z.onData=append;
     if(!z.push(new Uint8Array(bytes),true)||z.err)throw Error('gzip');
   }
   if(offset!==meta.size)throw Error('incomplete');
   if(self.crypto?.subtle){
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',out));
      if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==meta.sha)throw Error('hash');
   }
   return out.buffer;
 }
 const symbols=Array.from("$;:,.!?¡¿—…\"«»\"\" ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘'̩'ᵻ");
 const alphabet=new Map(symbols.map((ch,i)=>[ch,i]));
 function ids(phones){
   // The model expects sound runs, stress marks and punctuation separated as during training.
   const tokens=phones.match(/[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu)||[];
   const values=Array.from(tokens.join(' '),c=>alphabet.get(c)).filter(n=>n!==undefined);
   if(!values.length||values.length>375)throw Error('length');
   return BigInt64Array.from([0,...values,0],i=>BigInt(i));
 }
 function wave(source){
   const total=source.length;
   if(!total||total>24000*33)throw Error('duration');
   let l=0,r=total-1,peak=0,squares=0;
   while(l<total&&Math.abs(source[l])<.007)l++;
   while(r>l&&Math.abs(source[r])<.007)r--;
   l=Math.max(0,l-1080);r=Math.min(total,r+2250);
   const n=r-l;
   if(n<3200)throw Error('empty');
   for(let i=l;i<r;i++){const v=source[i];peak=Math.max(peak,Math.abs(v));squares+=v*v}
   if(!(peak>.02)||!Number.isFinite(squares))throw Error('silence');
   const gain=Math.min(3,.93/peak,.095/Math.sqrt(squares/n));
   const out=new ArrayBuffer(44+n*2),d=new DataView(out);
   function write(i,k){for(const c of k)d.setUint8(i++,c.charCodeAt(0))}
   const u32=(i,v)=>d.setUint32(i,v,true),u16=(i,v)=>d.setUint16(i,v,true);
   write(0,'RIFF');u32(4,36+n*2);write(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
   u32(24,24000);u32(28,48000);u16(32,2);u16(34,16);write(36,'data');u32(40,n*2);
   for(let j=0;j<n;j++)d.setInt16(44+j*2,source[j+l]*Math.min(1,j/120,(n-j-1)/120)*gain*32767,true);
   return out;
 }
 self.onmessage=async({data})=>{
   const {id,action}=data;
   try{
     if(action==='load'){
        ort.env.logLevel='error';
        ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmBinary=new Uint8Array(data.wasm);
        high=!!data.hd;
        style=new Float32Array(high?await expand(data.style,data.hd[1]):data.style);
        if(style.length!==(high?510:400)*256)throw Error('style');
        let bytes=high?await expand(data.model,data.hd[0]):data.model;
        data.model=null;data.wasm=null;
        nn=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm'],intraOpNumThreads:1,interOpNumThreads:1,graphOptimizationLevel:'all'});
        postMessage({id,ready:true});return;
     }
     if(!nn||action!=='read')throw Error('unavailable');
     const t=high?highIds(data.phones):ids(data.phones);
     const offset=(high?Math.min(509,Math.max(0,t.length-3)):Math.min(399,Math.max(1,data.count)))*256;
     const voice=style.slice(offset,offset+256);
     const x={input_ids:new ort.Tensor('int64',t,[1,t.length]),style:new ort.Tensor('float32',voice,[1,256]),speed:new ort.Tensor('float32',new Float32Array([high?1:.777]),[1])};
     const result=await nn.run(x,['waveform']);
     const raw=wave(result.waveform.data);
     for(const v of [...Object.values(x),result.waveform])v.dispose?.();
     postMessage({id,raw},[raw]);
   }catch(e){postMessage({id,error:String(e.message||e).slice(0,260)})}
 };
})();
