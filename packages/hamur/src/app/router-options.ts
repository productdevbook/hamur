import type { ResolvedRoute } from "../adapter/types.ts"
import type { ScrollAction, ScrollPosition } from "./scroll.ts"

/** The default export of `app/router.options.ts`; the files of the layers merge, the app's key winning. */
export interface RouterOptions {
  /** Called on every navigation in place of the default scroll; `saved` is the position stored for a back or forward, else `undefined`. */
  scrollBehavior?(
    to: ResolvedRoute,
    from: ResolvedRoute,
    saved: ScrollPosition | undefined,
  ): ScrollAction | Promise<ScrollAction>
}

export function defineRouterOptions(options: RouterOptions): RouterOptions {
  return options
}
