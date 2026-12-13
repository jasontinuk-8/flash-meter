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
const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',(event)=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await Promise.all(ASSETS.map(async(url)=>{
      try{
        const response=await fetch(url);
        if(response.ok) await cache.put(url,response);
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
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok){
        const cache=await caches.open(CACHE);
        cache.put(request,response.clone()).catch(()=>{});
      }
      return response;
    }catch(error){
      const cached=await caches.match(request);
      if(cached) return cached;
      if(request.mode==='navigate'){
        const home=await caches.match('./')||await caches.match('./index.html');
        if(home) return home;
      }
      throw error;
    }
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
