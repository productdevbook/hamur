/** The chunk graph's `routes` key of the app root; a route name never holds `:`, which a page path refuses. */
export const ROOT_RENDER_KEY = "app:root"

/** The chunk graph's `routes` key of a layout. */
export const layoutRenderKey = (name: string): string => `layout:${name}`

/** The chunk graph's `routes` keys of a page's levels: each record of its matched chain, the app root, then its layout when it has one. */
export const renderKeys = (chain: ReadonlyArray<{ name: string }>, layout?: string): string[] => [
  ...chain.map((record) => record.name),
  ROOT_RENDER_KEY,
  ...(layout === undefined ? [] : [layoutRenderKey(layout)]),
]
