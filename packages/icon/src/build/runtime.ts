import { addAppPlugin, addTemplate, createResolver } from "hamur/kit"
import type { ResolvedIconOptions } from "../options.ts"
import type { IconRuntimeOptions } from "../types.ts"

/** `#hamur/icon/options` and the server app plugin that reads the icon server bundle. */
export function setupRuntime(options: ResolvedIconOptions, prefixes: string[]): void {
  addTemplate({
    filename: "icon/options",
    getContents: () => {
      const runtime: IconRuntimeOptions = {
        prefixes: [...prefixes].sort((a, b) => b.length - a.length || a.localeCompare(b)),
        serverBundle: [...prefixes],
        provider: options.provider,
        iconifyApiEndpoint: options.iconifyApiEndpoint,
        fetchTimeout: options.fetchTimeout,
        ...(options.cssLayer === undefined ? {} : { cssLayer: options.cssLayer }),
        cssSelectorPrefix: options.cssSelectorPrefix,
        cssWherePseudo: options.cssWherePseudo,
      }
      return `export default ${JSON.stringify(runtime)};\n`
    },
  })
  addAppPlugin({ src: createResolver(import.meta.url).resolve("../runtime/server.ts"), mode: "server" })
}
