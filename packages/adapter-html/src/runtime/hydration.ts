/** What `hydration-dev.ts` hands the client runtime in `hamur dev`; a production client never sets it. */
export interface HydrationWatch {
  /** The client's render string of the first page, compared with the server markup saved before. */
  done(client: string): void
}

export const devHydration: {
  watch?: (root: Element, swapClientOnly: (root: Element) => void) => HydrationWatch
  /** `true` in the `hamur dev` client, where `import.meta.dev` is not defined, so `DevOnly` renders what the dev server rendered. */
  devClient?: true
} = {}
