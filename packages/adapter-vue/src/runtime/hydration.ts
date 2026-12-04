/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** `app.mount` returned: the hydration's warnings are in. */
  done(): void
}

export const devHydration: { watch?: (root: Element) => HydrationWatch } = {}
