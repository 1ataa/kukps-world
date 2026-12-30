// Minimal pass-through Service Worker for PWA installability (Android Chrome beforeinstallprompt).
// Intentionally does NOT cache lofi.mp3, JS/CSS/HTML, or Supabase/LiveKit API requests
// to prevent stale caches on Safari iOS/iPadOS.

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', () => {
  // Pass-through network-only: browser handles all requests directly without caching.
})
