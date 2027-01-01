/* The hosted delivery may gzip a subset of the immutable voice resources.
   Keep the same verified, uncompressed cache format on every target. */
function wordbayWebTransport(host,table,loadInflater){
 let lib;
 function fallback(bytes,limit){
   lib??=loadInflater();
   const out=new Uint8Array(limit),z=new lib.Inflate({chunkSize:65536,windowBits:31});
   let offset=0;
   z.onData=block=>{
     if(offset+block.byteLength>limit)throw Error('Large speech block');
     out.set(block,offset);offset+=block.byteLength;
   };
   if(!z.push(bytes,true)||z.err||offset!==limit)throw Error('Invalid speech block');
   return out.buffer;
 }
 async function decode(buf,size){
   const bytes=new Uint8Array(buf);
   if(bytes[0]!==31||bytes[1]!==139||bytes[2]!==8||new DataView(buf).getUint32(buf.byteLength-4,true)!==size)throw Error('Unexpected speech format');
   let ds;
   try{ds=new host.DecompressionStream('gzip')}catch{return fallback(bytes,size)}
   if(!host.Blob?.prototype.stream||!host.ReadableStream?.prototype.pipeThrough)return fallback(bytes,size);
   const source=new host.Blob([buf]).stream().pipeThrough(ds).getReader();
   const out=new Uint8Array(size);
   let offset=0;
   try{
     while(true){
       const {done,value}=await source.read();
       if(done)break;
       if(offset+value.byteLength>size)throw Error('Large speech block');
       out.set(value,offset);offset+=value.byteLength;
     }
   }catch(e){try{await source.cancel()}catch{}throw e}
   finally{source.releaseLock()}
   if(offset!==size)throw Error('Truncated speech block');
   return out.buffer;
 }
 return {
   get location(){return host.location},
   get crypto(){return host.crypto},
   get caches(){return host.caches},
   get WordbayOffline(){return host.WordbayOffline},
   async fetch(url,options){
     const response=await host.fetch(url,options);
     const item=table[url.slice(url.lastIndexOf('/')+1)];
     if(!response.ok||response.redirected||!item)return response;
     const [size,packedSize]=item,buf=await response.arrayBuffer();
     // The caller always verifies the original size and SHA-256 before use.
     if(buf.byteLength===size)return {ok:true,arrayBuffer:async()=>buf};
     if(buf.byteLength!==packedSize)throw Error('Truncated download');
     const raw=await decode(buf,size);
     return {ok:true,arrayBuffer:async()=>raw};
   }
 };
}
if(typeof module!=='undefined'&&module.exports)module.exports=wordbayWebTransport;
