/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** `hydrate` returned: its DOM is compared with the server markup saved before. */
  done(): void
}

export const devHydration: { watch?: (root: Element) => HydrationWatch } = {}
