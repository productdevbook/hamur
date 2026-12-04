import { precache } from "#hamur/service-worker"

declare const self: ServiceWorkerGlobalScope

precache()

self.addEventListener("push", (event) => {
  const { title, body, url } = event.data?.json() ?? { title: "Todo" }
  event.waitUntil(self.registration.showNotification(title, { body, data: { url: url ?? "/" } }))
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow(event.notification.data.url))
})
