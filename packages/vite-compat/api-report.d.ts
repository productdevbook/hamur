// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/vite-compat
declare module "@hamur/vite-compat" {
  interface ViteConfigEnv {
    command: "serve" | "build"
    mode: string
    isSsrBuild?: boolean
    isPreview?: boolean
  }
  export interface VitePluginLike {
    name: string
    enforce?: "pre" | "post"
    apply?: "serve" | "build" | ((this: void, config: any, env: ViteConfigEnv) => boolean)
    config?: unknown
    configResolved?: unknown
    buildStart?: unknown
    resolveId?: unknown
    load?: unknown
    transform?: unknown
    buildEnd?: unknown
    closeBundle?: unknown
    configureServer?: unknown
    configurePreviewServer?: unknown
    transformIndexHtml?: unknown
    handleHotUpdate?: unknown
    hotUpdate?: unknown
    options?: unknown
    outputOptions?: unknown
    renderStart?: unknown
    renderChunk?: unknown
    generateBundle?: unknown
    writeBundle?: unknown
    augmentChunkHash?: unknown
    banner?: unknown
    footer?: unknown
    intro?: unknown
    outro?: unknown
    moduleParsed?: unknown
    resolveDynamicImport?: unknown
    resolveFileUrl?: unknown
    resolveImportMeta?: unknown
    renderDynamicImport?: unknown
    shouldTransformCachedModule?: unknown
    watchChange?: unknown
    closeWatcher?: unknown
  }
  export type VitePluginOption =
    VitePluginLike | false | null | undefined | VitePluginOption[] | Promise<VitePluginOption>
  export function fromVite(plugin: VitePluginOption): ModuleUse
}
