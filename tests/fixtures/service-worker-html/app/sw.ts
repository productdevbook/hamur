import { reply } from "./sw/reply"

interface Event {
  waitUntil(promise: Promise<unknown>): void
  respondWith?(response: Response): void
  request?: Request
}

const worker = self as unknown as {
  skipWaiting(): Promise<void>
  clients: { claim(): Promise<void> }
  addEventListener(type: string, listener: (event: Event) => void): void
}

worker.addEventListener("install", (event) => event.waitUntil(worker.skipWaiting()))
worker.addEventListener("activate", (event) => event.waitUntil(worker.clients.claim()))
worker.addEventListener("fetch", (event) => {
  const path = new URL(event.request!.url).pathname
  if (path === "/__sw-ping") event.respondWith!(new Response(reply(path)))
})
