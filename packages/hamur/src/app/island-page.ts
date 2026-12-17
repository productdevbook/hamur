import type { AppConfigs } from "./app.ts"

/** The config of an island page that its entry sets only when it is not the default, so any other entry holds none of it. */
export interface IslandPageConfig {
  /** Config `app.routeAnnouncer`. */
  routeAnnouncer?: AppConfigs["routeAnnouncer"]
}

export let islandPageConfig: IslandPageConfig = {}

/** Set by the islands runtime's entry before it starts. */
export function setIslandPageConfig(config: IslandPageConfig): void {
  islandPageConfig = config
}
