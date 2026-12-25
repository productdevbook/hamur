import type { HamurContext } from "../build/context.ts"
import { envDefines } from "../build/env.ts"
import { realPath } from "../build/paths.ts"
import {
  SERVICE_WORKER_FILE,
  runServiceWorkerBuild,
  serviceWorkerConfig,
  serviceWorkerOf,
  unregisterWorker,
  unregistersServiceWorker,
  writeGeneratedEntry,
} from "../build/service-worker.ts"
import { devServiceWorkerManifest } from "../build/service-worker-types.ts"
import { buildLogger } from "../log/index.ts"
import { stripBase } from "../shared/url.ts"
import { createBuildsUnderSaves, type DevWorkers } from "./web-workers.ts"

interface Built {
  code: string
  inputs: Set<string>
}

/**
 * Answers `<baseURL>sw.js` when the app has `app/sw.ts` or `serviceWorker.generate`. With `serviceWorker.dev` it builds the entry on the first request
 * and keeps the text until a file the build read changes; without it, the unregistering worker.
 */
export function createDevServiceWorker(hamur: HamurContext, plugins: Bun.BunPlugin[]): DevWorkers {
  const { build, serviceWorker, app } = hamur.options
  let built: Promise<Built> | undefined
  let reads = new Set<string>()
  const builds = createBuildsUnderSaves()

  const compile = async (entry: string): Promise<Built> => {
    await writeGeneratedEntry(hamur)
    const client: Bun.BuildConfig = {
      entrypoints: [entry],
      define: { ...envDefines(hamur.options, hamur.env, "client"), ...build.define },
      plugins,
      ...(hamur.adapter.jsx ? { jsx: hamur.adapter.jsx } : {}),
    }
    const worker = await runServiceWorkerBuild(
      hamur,
      serviceWorkerConfig(hamur, entry, client, false, devServiceWorkerManifest(hamur)),
      entry,
    )
    return { code: worker.code, inputs: new Set([realPath(entry), ...worker.inputs]) }
  }

  return {
    async serve(request) {
      if (request.method !== "GET" && request.method !== "HEAD") return undefined
      if (stripBase(new URL(request.url).pathname, app.baseURL) !== `/${SERVICE_WORKER_FILE}`) return undefined
      const entry = serviceWorkerOf(hamur)
      const unregisters = unregistersServiceWorker(hamur)
      if (entry === undefined && !unregisters) return undefined
      const headers = { "cache-control": "no-cache", "content-type": "text/javascript; charset=utf-8" }
      const answer = (body: string, status = 200) =>
        new Response(request.method === "HEAD" ? null : body, {
          status,
          headers: status === 200 ? headers : { ...headers, "content-type": "text/plain; charset=utf-8" },
        })
      if (entry === undefined || !serviceWorker.dev) return answer(unregisterWorker(hamur))
      if (!built) {
        const current = builds.run(() => compile(entry))
        built = current
        reads = new Set([realPath(entry)])
        current.then(
          (worker) => {
            if (built === current) reads = worker.inputs
          },
          (error: unknown) => {
            if (built === current) built = undefined
            buildLogger("hamur").error(error instanceof Error ? error.message : String(error))
          },
        )
      }
      try {
        return answer((await built).code)
      } catch (error) {
        return answer(error instanceof Error ? error.message : String(error), 500)
      }
    },
    changed(files) {
      const changed = new Set(files.map(realPath))
      builds.saved(changed)
      if (![...reads].some((input) => changed.has(input))) return false
      built = undefined
      reads = new Set()
      return true
    },
  }
}
