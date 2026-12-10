/** The chunk graph's `routes` key of the app root; a route name never holds `:`, which a page path refuses. */
export const ROOT_RENDER_KEY = "app:root"

/** The chunk graph's `routes` key of a layout. */
export const layoutRenderKey = (name: string): string => `layout:${name}`
