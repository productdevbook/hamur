declare module "#hamur/config" {
  export const app: { baseURL: string }
  export const serviceWorker: "register" | "unregister" | false
}

declare module "#hamur/chunk-graph" {
  export function importChunk(specifier: string, from?: string): Promise<unknown>
  export function readParts(keys: readonly string[]): void
}
