/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** An error the root boundary caught; Solid's own hydration mismatch error is reported. */
  failed(error: unknown): void
  /** `hydrate` returned; `remount` renders the root again on the client, for a mismatch Solid only warned about. */
  done(remount: () => void): void
}

export const devHydration: { watch?: (root: Element) => HydrationWatch } = {}
