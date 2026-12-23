/** The modules made at build time: `ui-vite.ts`'s data of the `/ui` pages, from `packages/ui`, and `docs-vite.ts`'s map of the docs pages and the example modules of each. */
declare module 'virtual:docs/hosts' {
  export const hosts: Record<string, string | null>
}

declare module 'virtual:docs/examples' {
  export const registries: Record<
    string,
    () => Promise<{
      examples: Record<string, Record<string, () => Promise<unknown>>>
      styles: string | null
    }>
  >
  export const sources: Record<
    string,
    () => Promise<{ default: Record<string, Record<string, string>>; styles: string | null }>
  >
}

declare module 'virtual:ui/index' {
  export const items: import('./ui-code').UiItem[]
  export const tools: import('./ui-code').ProofTools
  export const themeCount: number
  export const components: Record<string, () => Promise<{ default: import('./ui-code').UiItemData }>>
  export const guides: {
    [K in keyof import('./ui-code').UiGuides]?: () => Promise<{ default: import('./ui-code').UiGuides[K] }>
  }
}

/** The URL of the previews' stylesheet, for a page that links it when it shows one. */
declare module 'virtual:ui/stylesheet' {
  const href: string
  export default href
}

declare module 'virtual:ui/search' {
  export const entries: import('./ui-code').UiSearchEntry[]
}
