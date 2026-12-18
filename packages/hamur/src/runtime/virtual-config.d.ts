declare module "#hamur/config" {
  export const app: { baseURL: string }
  export const serviceWorker: "register" | "unregister" | false
}

declare module "#hamur/markdown-prose" {
  export const files: Readonly<Record<string, unknown>>
}

declare module "#hamur/chunk-graph" {
  export function importChunk(specifier: string): Promise<unknown>
}
