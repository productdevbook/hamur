interface ImportMeta {
  readonly dev?: boolean
}

declare module "#hamur/image/options" {
  const options: import("./types.ts").ImageRuntimeOptions
  export default options
}

declare module "#hamur/image/sources" {
  const sources: import("./types.ts").ImageSources
  export default sources
}

declare module "#hamur/image/providers" {
  const providers: Record<string, import("./types.ts").ImageProvider>
  export default providers
}

declare module "#hamur/image/endpoint" {
  const endpoint: import("./types.ts").ImageEndpointOptions
  export default endpoint
  export const useBlob: (() => import("./types.ts").ImageBlobStore) | undefined
  export const stores: ReadonlyArray<{ prefix: string; store: () => import("./types.ts").ImageBlobStore }>
}
