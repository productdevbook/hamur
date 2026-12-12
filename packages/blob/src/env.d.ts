declare module "#hamur/blob/config" {
  type Resolved = import("./types.ts").ResolvedBlobDriver
  export const config: Resolved | null
  export const prerender: Resolved | null
  /** The preset of a build; null under `hamur dev`. */
  export const preset: string | null
  /** The request body limit of the run in bytes: `server.maxRequestBodySize`, or 100 MB on cloudflare (Free and Pro). */
  export const bodyLimit: number
  export const drivers: Partial<
    Record<import("./table.ts").BlobDriverName, () => Promise<{ default: import("./runtime/driver.ts").OpenDriver }>>
  >
}

interface ImportMeta {
  readonly prerender?: boolean
}
