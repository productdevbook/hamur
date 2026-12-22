import type { VirtualModuleSpec } from "../vfs.ts"
import { clientPaths, scanPublicFiles, pagePatterns, payloadPatterns, withoutGuardedFiles } from "../client-paths.ts"
import { guardedApart } from "../guarded-apart.ts"
import { publicDirs } from "../layers.ts"
import { SYNCED_PATH } from "../../server/synced-state.ts"
import { listsEveryPayload, readsPayloadFiles } from "../payload-files.ts"
import { runtimeName } from "../../presets/index.ts"
import { discoversLazily } from "../route-manifest.ts"
import { assetsPath } from "../asset-name.ts"

const q = JSON.stringify

export default {
  id: "#hamur/client-paths",
  source: (hamur) => {
    const { options } = hamur
    return async () => {
      const { syncedState, fallbackProxy } = options.server
      const pages = pagePatterns(hamur.routes)
      const listOf = (files: string[]) =>
        clientPaths(
          hamur.serverRoutes,
          files,
          hamur.routeRules,
          syncedState ? (syncedState.path ?? SYNCED_PATH) : undefined,
          fallbackProxy !== undefined,
          pages,
        )
      const files = await scanPublicFiles(publicDirs(options))
      const apart = guardedApart(hamur)
      const beside = `/${assetsPath(hamur)}x.js`
      // hamur dev keeps every name: its link check reports a path that nothing in the list answers
      const named = options.dev
        ? files
        : withoutGuardedFiles(
            files,
            (path) => apart.path(path, beside),
            { pages, paths: listOf([]), caseSensitive: options.app.caseSensitive },
            discoversLazily(hamur),
          )
      const paths = listOf(named)
      if (listsEveryPayload(options)) return `export default ${q({ ...paths, payloads: "all" })};\n`
      if (!readsPayloadFiles(options)) return `export default ${q(paths)};\n`
      const prerender =
        runtimeName(options.preset) === "static" ? [] : payloadPatterns(hamur.routeRules, options.app.caseSensitive)
      return `export default ${q({ ...paths, ...(prerender.length ? { prerender } : {}), payloads: true })};\n`
    }
  },
} satisfies VirtualModuleSpec
