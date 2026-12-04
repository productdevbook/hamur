/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** A recoverable error React reported, with its component stack; `true` when it is reported as a hydration mismatch. */
  failed(error: unknown, componentStack?: string): boolean
}

export const devHydration: { watch?: (root: Element) => HydrationWatch } = {}
