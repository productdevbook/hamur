/** The modules `ui-vite.ts` makes from `packages/ui`: the data of the `/ui` pages, computed at build time. */
declare module 'virtual:ui/index' {
  export const items: import('./ui-code').UiItem[]
  export const tools: import('./ui-code').ProofTools
  export const themeCount: number
  export const components: Record<string, () => Promise<{ default: import('./ui-code').UiItemData }>>
  export const guides: {
    [K in keyof import('./ui-code').UiGuides]?: () => Promise<{ default: import('./ui-code').UiGuides[K] }>
  }
}

declare module 'virtual:ui/search' {
  export const entries: import('./ui-code').UiSearchEntry[]
}
