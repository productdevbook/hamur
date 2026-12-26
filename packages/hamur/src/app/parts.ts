import type { AsyncData } from "./async-data.ts"
import type { reportIslandError } from "./client-error.ts"
import type { Head, HeadDocument, takePageScripts } from "./head.ts"
import type { RouteLocation } from "./location.ts"

/** What an island page's app takes from a module only when that module is on the page. */
interface AppParts {
  commitOnceNavigation(app: import("./app.ts").AppContext, scope?: import("./once.ts").OnceNavigation): void
  head: {
    create(options: { document?: HeadDocument; baseURL?: string }): Head
    scripts: typeof takePageScripts
  }
  asyncData(): AsyncData
  pathTarget(to: string | RouteLocation, named: (name: string) => Error): string
  islandError: typeof reportIslandError
}

const parts: Partial<AppParts> = {}

/** Called by the part's own module as it loads. */
export function providePart<K extends keyof AppParts>(name: K, part: AppParts[K]): void {
  parts[name] = part
}

export const peekPart = <K extends keyof AppParts>(name: K): AppParts[K] | undefined => parts[name]

export function partOf<K extends keyof AppParts>(name: K): AppParts[K] {
  const part = parts[name]
  if (!part)
    throw new Error(
      `This island page did not load "${name}" of the app, as nothing its islands import reads it. Take the app from useApp() (injectApp() in Angular), which loads all of it.`,
    )
  return part as AppParts[K]
}
