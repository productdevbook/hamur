import { baseURL, precache } from "#hamur/service-worker"

declare const self: ServiceWorkerGlobalScope

const IMAGES = "images-v1"

// Registered before precache(), which answers every other same-origin GET; stopping the event keeps a second respondWith from throwing.
self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== location.origin) return

  if (request.destination === "image") {
    event.stopImmediatePropagation()
    event.respondWith(staleWhileRevalidate(event, request))
  } else if (url.pathname.startsWith(`${baseURL}api/`)) {
    event.stopImmediatePropagation()
    event.respondWith(networkFirst(request))
  }
})

precache()

async function staleWhileRevalidate(event: FetchEvent, request: Request): Promise<Response> {
  const cache = await caches.open(IMAGES)
  const cached = await cache.match(request)
  const fresh = fetch(request).then((response) => {
    if (response.ok) void cache.put(request, response.clone())
    return response
  })
  if (cached) {
    event.waitUntil(fresh.catch(() => undefined))
    return cached
  }
  return fresh
}

async function networkFirst(request: Request): Promise<Response> {
  try {
    return await fetch(request)
  } catch (error) {
    const cached = await caches.match(request)
    if (cached) return cached
    throw error
  }
}
