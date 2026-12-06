import {catalog} from './templates.mjs';
const version = 'sky-resume-studio-pages-3';
const scope = self.registration.scope;
const required = ['./', 'index.html', 'studio.css', 'paper.css', 'studio.mjs', 'document.mjs', 'store.mjs',
  'canvas.mjs', 'outline.mjs', 'assistant.mjs', 'controller.mjs', 'files.mjs', 'icons.mjs', 'templates.mjs', 'curated-templates.mjs',
  'curated.css', 'gallery.mjs', 'career-memory.mjs', 'career-handoff.mjs'];
const optional = ['../assets/sky-brand-mark.png', '../assets/logo_sky_zhiyi.png', 'vendor/docx.js', 'vendor/fflate.mjs', 'vendor/pdf.mjs', 'vendor/pdf.worker.mjs','vendor/noto-serif/font.css',
  ...Object.values(catalog).map(template => 'template-thumbnails/' + template.slug + '.png')];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(required.map(path => new URL(path, scope)));
    await Promise.allSettled(optional.map(path => cache.add(new URL(path, scope))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('sky-resume-studio-') && key !== version) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    try {
      const response = await fetch(event.request);
      if (response.ok && response.type === 'basic') await cache.put(event.request, response.clone());
      return response;
    } catch {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') return await cache.match(new URL('./', scope));
      return Response.error();
    }
  })());
});
