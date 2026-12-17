import type { AppConfigs } from "./app.ts"
import type { NavigationFailure } from "./router-api.ts"

/** The config of an island page that its entry sets only when it is not the default, so any other entry holds none of it. */
export interface IslandPageConfig {
  /** Config `app.routeAnnouncer`. */
  routeAnnouncer?: AppConfigs["routeAnnouncer"]
  /** `false` (`hamur dev` without `devServer.prefetch`): no link fetches its document before the click. */
  prefetch?: false
  /** Config `app.trailingSlash`. */
  trailingSlash?: string
}

export let islandPageConfig: IslandPageConfig = {}

/** Set by the islands runtime's entry before it starts. */
export function setIslandPageConfig(config: IslandPageConfig): void {
  islandPageConfig = config
}

/** Shows `url` in place and resolves when the swap ends, or returns `undefined` for a URL only a document load can show. */
export type IslandSwap = (url: URL, replace: boolean) => Promise<NavigationFailure | undefined> | undefined

export let islandSwap: IslandSwap | undefined

/** Set by the swap module once it runs. */
export function setIslandSwap(swap: IslandSwap | undefined): void {
  islandSwap = swap
}
