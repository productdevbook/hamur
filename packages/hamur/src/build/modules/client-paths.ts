import type { VirtualModuleSpec } from "../vfs.ts"
import { clientPaths, scanPublicFiles, pagePatterns, payloadPatterns } from "../client-paths.ts"
import { publicDirs } from "../layers.ts"
import { SYNCED_PATH } from "../../server/synced-state.ts"
import { listsEveryPayload, readsPayloadFiles } from "../payload-files.ts"
import { runtimeName } from "../../presets/index.ts"

const q = JSON.stringify

export default {
  id: "#hamur/client-paths",
  source: (hamur) => {
    const { options } = hamur
    return async () => {
      const { syncedState, fallbackProxy } = options.server
      const paths = clientPaths(
        hamur.serverRoutes,
        await scanPublicFiles(publicDirs(options)),
        hamur.routeRules,
        syncedState ? (syncedState.path ?? SYNCED_PATH) : undefined,
        fallbackProxy !== undefined,
        pagePatterns(hamur.routes),
      )
      if (listsEveryPayload(options)) return `export default ${q({ ...paths, payloads: "all" })};\n`
      if (!readsPayloadFiles(options)) return `export default ${q(paths)};\n`
      const prerender = runtimeName(options.preset) === "static" ? [] : payloadPatterns(hamur.routeRules)
      return `export default ${q({ ...paths, ...(prerender.length ? { prerender } : {}), payloads: true })};\n`
    }
  },
} satisfies VirtualModuleSpec
