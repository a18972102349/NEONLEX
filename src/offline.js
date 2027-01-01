/* Compiled into the hosted build only. Reassemble the static lesson from build-time
   template segments, the original CSS and the inline program. Never take a DOM
   snapshot, copy a live response or interpolate stored progress into the cache. */
(function(){
'use strict';
const parts=__WB_STATIC_SHELL__,version='__WB_BUILD__';
const run=document.currentScript,style=document.getElementById('wordbay-style');
const root=new URL('./',location.href).href,js=root+'wordbay-worker.js',entry=root+'wordbay-local-copy',cache='wordbay-lessons-v1';
const active=reg=>reg&&reg.scope===root&&reg.active?.scriptURL===js;
const belongs=reg=>reg&&reg.scope===root&&[reg.active,reg.waiting,reg.installing].filter(Boolean).every(w=>w.scriptURL===js);
function supported(){
 try{return /^https?:$/.test(location.protocol)&&window.isSecureContext&&navigator.serviceWorker&&window.caches&&run&&style}
 catch{return false}
}
async function status(){
 if(!supported())return 'unsupported';
 try{
   const reg=await navigator.serviceWorker.getRegistration(root);
   if(reg&&!belongs(reg))return 'unsupported';
   const file=await caches.match(entry,{cacheName:cache});
   if(!active(reg)||!file)return 'empty';
   return file.headers.get('X-Wordbay-Version')===version?'ready':'old';
 }catch{return 'unsupported'}
}
async function persistLessons(){
 if(!supported())throw Error();
 const sw=navigator.serviceWorker,previous=await sw.getRegistration(root);
 if(previous&&!belongs(previous))throw Error('A different worker is in use');
 const reg=await sw.register(js,{scope:root,updateViaCache:'none'});
 if(!belongs(reg))throw Error();
 let timeout;
 try{
   const ready=await Promise.race([sw.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Worker activation timed out')),18000)})]);
   if(!active(ready))throw Error();
 }finally{clearTimeout(timeout)}
 const html=[parts[0],style.textContent,parts[1],run.textContent,parts[2]].join('');
 if(!html.includes('wordbay-style')||html.length<500000)throw Error();
 // Only this exact boot script and WebAssembly in the local voice worker may run.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(run.textContent));
 const sig=btoa(String.fromCharCode(...new Uint8Array(digest)));
 const bucket=await caches.open(cache);
 await bucket.put(entry,new Response(html,{headers:{
   'Content-Type':'text/html; charset=UTF-8','Content-Language':'zh-CN',
   'X-Wordbay-Version':version,'Referrer-Policy':'no-referrer',
   'Content-Security-Policy':"default-src 'none'; script-src 'sha256-"+sig+"' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src 'self' data:; media-src blob: data:; manifest-src 'self'; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; object-src 'none'"
 }}));
 if(await status()!=='ready')throw Error('Local verification failed');
}
async function removeLessons(){
 if(!supported())throw Error();
 const reg=await navigator.serviceWorker.getRegistration(root);
 if(belongs(reg))await reg.unregister();
 await caches.delete(cache);
}
window.WordbayOffline={status,save:persistLessons,remove:removeLessons};
})();
