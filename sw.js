const PREFIX='tochki-midnight-shell-';
const CACHE=PREFIX+'v94-stable-matchmaking-20261229';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-bright.svg','./icon-192.png','./icon-512.png'];
const FINALES=['./Victory.mp3','./Defeat.mp3'];
const localURL=path=>new URL(path,self.registration.scope).href;
const shellURLs=new Set(SHELL.map(localURL));
const audioURLs=new Set(FINALES.map(localURL));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(SHELL.map(path=>new Request(localURL(path),{cache:'reload'})));
    // A missing optional sound must not prevent the game itself from updating.
    await Promise.allSettled(FINALES.map(path=>cache.add(new Request(localURL(path),{cache:'reload'}))));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
async function cachedResponse(request,url){
  const cache=await caches.open(CACHE);
  const response=await cache.match(url);
  if(!response)return fetch(request);
  const range=request.headers.get('range');
  if(!range||!audioURLs.has(url))return response;
  // Mobile media players often read only a byte range of the cached MP3.
  const parts=/^bytes=(\d+)-(\d*)$/i.exec(range);
  if(!parts)return fetch(request);
  const data=await response.blob(),start=Number(parts[1]);
  const end=parts[2]?Math.min(Number(parts[2]),data.size-1):data.size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+data.size}});
  return new Response(data.slice(start,end+1),{status:206,headers:{
    'Content-Type':data.type||'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':'bytes '+start+'-'+end+'/'+data.size
  }});
}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  url.search='';
  if(shellURLs.has(url.href)||audioURLs.has(url.href))event.respondWith(cachedResponse(request,url.href));
});
