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

// @hamur/vite-compat/diagnostics
declare module "@hamur/vite-compat/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E6601: {
      readonly title: "A Vite plugin uses an API that @hamur/vite-compat does not provide"
      readonly message: "vite plugin {plugin}: {what} is not available in @hamur/vite-compat"
      readonly cause: "A Vite plugin used an API that `@hamur/vite-compat` does not provide."
      readonly fix: "Use another plugin, or write the transform as a Hamur module."
    }
    readonly HAMUR_E6602: {
      readonly title: "A Vite plugin emits an asset with no file extension"
      readonly message: "vite plugin {plugin}: this.emitFile name {name} needs an extension"
      readonly cause: "A Vite plugin called `this.emitFile` with a name that has no file extension."
      readonly fix: "Fix the plugin, or use another."
    }
    readonly HAMUR_E6603: {
      readonly title: "A Vite plugin asks for the file name of an asset that was not emitted"
      readonly message: "vite plugin {plugin}: this.getFileName({ref}) names no emitted file"
      readonly cause: "A Vite plugin called `this.getFileName` for a reference that was not emitted."
      readonly fix: "Fix the plugin, or use another."
    }
    readonly HAMUR_W6604: {
      readonly title: "A Vite plugin's config() returns a key Hamur does not read"
      readonly message: "vite plugin {plugin}: config() returned {key}, which Hamur does not read"
      readonly cause: "A Vite plugin's `config()` returned a key that Hamur does not read. The key has no effect."
      readonly fix: "Nothing to change, or configure Hamur directly."
    }
    readonly HAMUR_W6605: {
      readonly title: "A Vite plugin has a hook that @hamur/vite-compat does not run"
      readonly message: "vite plugin {plugin}: {hook} is not run by @hamur/vite-compat"
      readonly cause: "`@hamur/vite-compat` runs the hooks that map onto Hamur's build; a dev-server, output or chunk hook such as `configureServer` or `renderChunk` is never called."
      readonly fix: "Use another plugin if the hook matters."
    }
    readonly HAMUR_W6606: {
      readonly title: "A Vite plugin resolves every import"
      readonly message: "vite plugin {plugin} resolves every import, so each edit reloads the page. A resolveId hook filter avoids it"
      readonly cause: "A Vite plugin's `resolveId` hook sees every import. On a hot update Bun's dev bundler then ran the imports of an edited module again, a second copy of the UI library among them, so `hamur dev` reloaded the page instead."
      readonly fix: "Update Hamur, or add a filter to the `resolveId` hook."
      readonly retired: true
    }
  }
}
