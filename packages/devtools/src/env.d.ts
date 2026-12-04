declare module "#hamur/devtools/config" {
  /** What the toolbar reads of the `devtools` key and `app.baseURL`. */
  export const baseURL: string
  export const shortcut: string | false
  export const placement: import("./panel/settings.ts").Placement
}

declare module "#hamur/devtools-views" {
  /** One lazy import per module tab, by tab name. */
  export const views: Record<string, () => Promise<{ default: import("hamur/app").DevtoolsApp }>>
}

declare module "#hamur/devtools/apps" {
  /** The registered devtools apps, each entry imported on the first click of its button. */
  export const apps: Array<{
    name: string
    title: string
    icon: string
    load: () => Promise<{ default: import("hamur/app").DevtoolsApp }>
  }>
}
