declare module "#hamur/db/connections" {
  export const connections: Record<string, import("./types.ts").ResolvedConnection>
  export const connectors: import("./runtime/registry.ts").ConnectorLoaders
  export const clients: import("./runtime/registry.ts").ClientLoaders
  export const openable: import("./runtime/opened.ts").Openable
}

declare module "#hamur/db/queue" {
  /** `tasks.queue` when it is `{ driver: "db" }`, its defaults filled. */
  export const queue: import("./runtime/queue.ts").QueueOptions | undefined
}

declare module "#hamur/db/factories" {
  /** The default export of each `server/db/factories` file, by connection and table. */
  export const factories: Record<string, Record<string, unknown>>
}

declare module "#hamur/db/migrations" {
  /** Whether the server applies `migrations` when its plugins run. */
  export const apply: boolean
  export const migrations: Record<string, import("./runtime/migrate.ts").Migration[]>
}

interface ImportMeta {
  /** `true` in the server bundle while the build prerenders. */
  readonly prerender?: boolean
  /** `true` in the bundles of `hamur dev`. */
  readonly dev?: boolean
}
