import { orderTabs, type DevtoolsSettings } from "./settings.ts"

export const GROUPS = ["App", "Server", "Performance", "Debug", "Modules"] as const
export type Group = (typeof GROUPS)[number]

/** The sidebar group of each built-in tab; every other tab is under "Modules". */
export const TAB_GROUPS: Record<string, Exclude<Group, "Modules">> = {
  overview: "App",
  pages: "App",
  payload: "App",
  config: "App",
  "server-routes": "Server",
  storage: "Server",
  assets: "Server",
  tasks: "Server",
  authz: "Server",
  timeline: "Performance",
  analyze: "Performance",
  plugins: "Performance",
  modules: "Performance",
  inspect: "Debug",
  terminals: "Debug",
  audit: "Debug",
  seo: "Debug",
}

export const BUILT_IN_MODULE = "devtools"

const groupOf = (tab: { name: string; module: string }): Group =>
  tab.module === BUILT_IN_MODULE && Object.hasOwn(TAB_GROUPS, tab.name) ? TAB_GROUPS[tab.name]! : "Modules"

/** The tabs of `orderTabs` in their groups, the groups in `GROUPS` order; a group with no tab is left out. */
export function groupTabs<T extends { name: string; module: string }>(
  tabs: readonly T[],
  settings: Pick<DevtoolsSettings, "hidden" | "order">,
): Array<{ group: Group; tabs: T[] }> {
  const ordered = orderTabs(tabs, settings)
  return GROUPS.map((group) => ({ group, tabs: ordered.filter((tab) => groupOf(tab) === group) })).filter(
    (entry) => entry.tabs.length > 0,
  )
}
