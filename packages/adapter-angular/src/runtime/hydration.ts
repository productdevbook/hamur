/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** An error of the hydration; `true` when it is a mismatch and was reported, so it goes no further. */
  failed(error: unknown): boolean
}

export const devHydration: { watch?: (root: Element, route: () => string) => HydrationWatch } = {}
