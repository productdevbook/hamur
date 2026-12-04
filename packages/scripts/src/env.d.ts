declare module "#hamur/scripts/registry" {
  const registry: Record<string, [import("./types.ts").ScriptRegistryEntry, import("./types.ts").ScriptConfigTrigger]>
  export default registry
}

declare module "#hamur/scripts/options" {
  const options: {
    globals: Record<string, import("./types.ts").ScriptConfigTrigger | null>
    defaults: import("./types.ts").ScriptDefaultOptions
    debug: boolean
    bundled: Record<string, string>
  }
  export default options
}

declare module "#hamur/scripts/bundled" {
  const bundled: Record<string, import("./types.ts").BundledScript>
  export default bundled
}

declare module "#hamur/scripts/proxy" {
  const proxy: { vendors: Record<string, import("./server/proxy.ts").ProxyVendor> }
  export default proxy
}
