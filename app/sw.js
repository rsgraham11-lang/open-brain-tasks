// Retire the legacy offline shell without touching the secure site's cache.
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await caches.delete("open-brain-tasks-v1");
    await self.registration.unregister();
  })());
});
