/** Gives the href of an app path on an island page, whose document holds no route table. */
export type IslandHref = (path: string) => string

export let islandPageHref: IslandHref | undefined

/** Set by the islands' app: what `navigateTo` navigates with on an island page. */
export function setIslandTarget(href: IslandHref | undefined): void {
  islandPageHref = href
}

/** The error of `navigate` of `useRouter()` where islands run and nothing navigates. */
export let islandNavigateError: string | undefined

export function setIslandNavigateError(message: string | undefined): void {
  islandNavigateError = message
}
