/** What an island's render runs in on the server: the record of its page, which a `Link` it renders marks. */
export interface IslandLinkScope {
  run<R>(store: { linked?: boolean }, fn: () => R): R
  getStore(): { linked?: boolean } | undefined
}

export const APP_PATH = /^\/(?![/\\])/

type LinkNote = (app: object | null | undefined, to: unknown, external: boolean | undefined) => void

/** Called by `resolveLinkTarget` for every link; none is installed on a page that has no island. */
export let linkNote: LinkNote | undefined

export const noteLinksWith = (next: LinkNote | undefined): void => {
  linkNote = next
}

export const isAppLink = (to: unknown, external: boolean | undefined): boolean =>
  !external && (typeof to !== "string" || APP_PATH.test(to))

/** The `file` of each client plugin registered with `islands.links`, set by the islands entry of an app that has one. */
export let linkPlugins: readonly string[] = []

export const setLinkPlugins = (files: readonly string[]): void => {
  linkPlugins = files
}

let scope: IslandLinkScope | undefined

/** The server installs it once, from its async context: a `Link` an island's own render resolves marks its page as linked. */
export function setIslandScope(next: IslandLinkScope | undefined): void {
  scope = next
  noteLinksWith(
    next &&
      ((_app, to, external) => {
        const page = isAppLink(to, external) ? next.getStore() : undefined
        if (page) page.linked = true
      }),
  )
}

export function islandScope(): IslandLinkScope | undefined {
  return scope
}
