interface ImportMeta {
  readonly dev?: boolean
  readonly server?: boolean
  readonly hot?: unknown
}

declare module "#hamur/icon/options" {
  const options: import("./types.ts").IconRuntimeOptions
  export default options
}

declare module "#hamur/icon/endpoint" {
  const endpoint: import("./types.ts").IconEndpointOptions
  export default endpoint
}

declare module "#hamur/icon/client" {
  const client: import("./types.ts").IconPayload
  export default client
}

declare module "#hamur/icon/classes.css" {}
