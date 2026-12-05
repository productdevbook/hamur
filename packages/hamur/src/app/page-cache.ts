/** What a connection does when the page goes into the back/forward cache and when it comes back. */
export interface PageClient {
  hide(): void
  show(): void
}

const pageClients = new Set<PageClient>()

const onPageHide = () => {
  for (const client of [...pageClients]) client.hide()
}
const onPageShow = (event: Event) => {
  if (!(event as PageTransitionEvent).persisted) return
  for (const client of [...pageClients]) client.show()
}

/** Calls `hide` of every tracked client on `pagehide` and `show` on `pageshow` with `persisted`; the one listener pair lives while a client is tracked. Returns the untrack function. */
export function trackPage(client: PageClient): () => void {
  if (typeof addEventListener !== "function") return () => {}
  if (!pageClients.size) {
    addEventListener("pagehide", onPageHide)
    addEventListener("pageshow", onPageShow)
  }
  pageClients.add(client)
  return () => {
    if (!pageClients.delete(client) || pageClients.size) return
    removeEventListener("pagehide", onPageHide)
    removeEventListener("pageshow", onPageShow)
  }
}
