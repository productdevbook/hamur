/** What an island's render runs in on the server: the record of its page, which a `Link` it renders marks. */
export interface IslandLinkScope {
  run<R>(store: { linked?: boolean }, fn: () => R): R
  getStore(): { linked?: boolean } | undefined
}

let scope: IslandLinkScope | undefined

/** The server installs it once, from its async context; the browser never does. */
export function setIslandScope(next: IslandLinkScope | undefined): void {
  scope = next
}

export function islandScope(): IslandLinkScope | undefined {
  return scope
}

const watchers = new WeakMap<object, (to: unknown) => void>()

/** Called for each `Link` that resolves a target on `app`, so the browser can say which link plugin does not run on an island page. */
export function watchIslandLinks(app: object, watch: (to: unknown) => void): void {
  watchers.set(app, watch)
}

/** Every adapter's `Link`, through `resolveLinkTarget`: inside an island's render on the server it marks the island page as linked. */
export function noteIslandLink(app: object | null | undefined, to: unknown): void {
  const page = scope?.getStore()
  if (page) page.linked = true
  else if (app) watchers.get(app)?.(to)
}
