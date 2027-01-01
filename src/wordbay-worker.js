/* Opt-in, static lesson fallback. Never saves network responses, identity or navigation history. */
'use strict';
const root=self.registration.scope;
const name='wordbay-lessons-v1',lesson=new URL('wordbay-local-copy',root).href;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 // Never intercept authentication, assets, third-party links, query strings or subroutes.
 if(req.method!=='GET'||req.mode!=='navigate'||![root,root+'index.html'].includes(req.url))return;
 event.respondWith((async()=>{
   // Even an error response (e.g. 401/403 or an authentication redirect) takes priority.
   try{return await fetch(req)}
   catch(error){
     const local=await caches.match(lesson,{cacheName:name});
     if(local&&local.headers.get('X-Wordbay-Version'))return local;
     throw error;
   }
 })());
});
