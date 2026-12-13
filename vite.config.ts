import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

function hash(input: string): string {
  let value = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    value ^= input.charCodeAt(index)
    value = Math.imul(value, 16777619)
  }
  return (value >>> 0).toString(36)
}

function renderServiceWorker(assets: string[]): string {
  const version = hash(assets.join('|'))
  return `const CACHE='flash-meter-${version}';
const ASSETS=${JSON.stringify(assets.filter((url) => url !== './'))};
function usable(response){
  if(!response||!response.ok) return false;
  if(response.headers.get('content-length')==='0') return false;
  return true;
}
self.addEventListener('install',(event)=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const index=new URL('./index.html', self.registration.scope).href;
    await Promise.all([index, ...ASSETS].map(async(url)=>{
      try{
        const response=await fetch(url);
        if(usable(response)) await cache.put(url,response);
      }catch{/* optional shell file */}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',(event)=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter((key)=>key!==CACHE).map((key)=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',(event)=>{
  const request=event.request;
  if(request.method!=='GET') return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin) return;
  const index=new URL('./index.html', self.registration.scope).href;
  event.respondWith((async()=>{
    try{
      let response=await fetch(request);
      if(!usable(response) && request.mode==='navigate'){
        response=await fetch(index);
      }
      if(usable(response)){
        const cache=await caches.open(CACHE);
        cache.put(request.mode==='navigate'?index:request, response.clone()).catch(()=>{});
        return response;
      }
    }catch{/* fall through to cache */}
    const cached=await caches.match(request);
    if(usable(cached)) return cached;
    if(request.mode==='navigate'){
      const home=await caches.match(index);
      if(usable(home)) return home;
    }
    return new Response('Offline',{status:504});
  })());
});
`
}

function serviceWorker(): Plugin {
  return {
    name: 'flash-meter-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((name) => name !== 'sw.js')
        .map((name) => `./${name}`)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: renderServiceWorker(['./', ...files]),
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
