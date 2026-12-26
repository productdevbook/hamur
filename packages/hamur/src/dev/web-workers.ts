import { mkdir } from "node:fs/promises"
import { isAbsolute, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import type { HamurContext } from "../build/context.ts"
import { envDefines } from "../build/env.ts"
import { realPath } from "../build/paths.ts"
import { publicPath } from "../build/asset-name.ts"
import { devWorkerFile, runWorkerBuild, workerBuildConfig } from "../build/workers.ts"
import { buildLogger } from "../log/index.ts"
import { OVERLAY_CHANNEL } from "../runtime/overlay.ts"

export interface DevWorkers {
  /** Answers `/_hamur/worker/<hash>.js` and its `.map`; undefined for any other request. */
  serve(request: Request): Promise<Response | undefined>
  /** Drops each built worker that read one of `files`; true when there was one, so the page reloads. */
  changed(files: readonly string[]): boolean
}

/** The first module of a dev worker: its uncaught errors and unhandled rejections go to the page's overlay. */
export const WORKER_HOOK = `const channel = new BroadcastChannel(${JSON.stringify(OVERLAY_CHANNEL)});
const post = (message, stack) => channel.postMessage({ message, stack });
const send = (value) => {
  const error = value instanceof Error ? value : new Error(String(value));
  post(error.name + ": " + error.message, error.stack ?? "");
};
addEventListener("error", (event) => {
  if (event.error) return send(event.error);
  const message = String(event.message).replace(/^Uncaught /, "");
  post(message, message + "\\n    at " + event.filename + ":" + event.lineno + ":" + event.colno);
});
addEventListener("unhandledrejection", (event) => send(event.reason));
`

/** Bun writes a bundle's `sources` relative to a root it picks; the overlay reads them as `file:` URLs. */
function fileSources(text: string, inputs: readonly string[], rootDir: string): string {
  const map = JSON.parse(text) as { sources: string[] }
  map.sources = map.sources.map((source) => {
    if (/^[a-z]{2,}:/i.test(source)) return source
    const tail = source.replace(/^(?:\.{1,2}\/)+/, "")
    return pathToFileURL(
      isAbsolute(source) ? source : (inputs.find((input) => input.endsWith(`/${tail}`)) ?? resolve(rootDir, tail)),
    ).href
  })
  return JSON.stringify(map)
}

interface Built {
  code: string
  map?: string
  inputs: Set<string>
}

/**
 * What a first build reads is known only when it ends, so a save made meanwhile may name a file no one knows yet: the
 * saves made during a build are noted, and the build runs again while its inputs hold one.
 */
export function createBuildsUnderSaves() {
  const running = new Set<Set<string>>()
  return {
    saved(files: ReadonlySet<string>): void {
      for (const noted of running) for (const file of files) noted.add(file)
    },
    async run<T extends { inputs: ReadonlySet<string> }>(build: () => Promise<T>): Promise<T> {
      const noted = new Set<string>()
      running.add(noted)
      try {
        for (;;) {
          const result = await build()
          if (![...noted].some((file) => result.inputs.has(file))) return result
          noted.clear()
        }
      } finally {
        running.delete(noted)
      }
    },
  }
}

/** Builds a worker on its first request with the dev client plugins, until a file it read changes. */
export function createDevWorkers(hamur: HamurContext, plugins: Bun.BunPlugin[]): DevWorkers {
  const { build, rootDir, buildDir } = hamur.options
  const prefix = `${publicPath(hamur)}worker/`
  const built = new Map<string, Promise<Built>>()
  /** The files each worker read, or its own file while it builds or after it failed. */
  const reads = new Map<string, Set<string>>()
  const builds = createBuildsUnderSaves()

  const compile = async (hash: string, file: string): Promise<Built> => {
    const client: Bun.BuildConfig = {
      entrypoints: [file],
      define: { ...envDefines(hamur.options, hamur.env, "client"), ...build.define },
      plugins,
      ...(hamur.adapter.jsx ? { jsx: hamur.adapter.jsx } : {}),
    }
    const directory = join(buildDir, "dev", "workers")
    const entry = join(directory, `${hash}.js`)
    await mkdir(directory, { recursive: true })
    await Promise.all([
      Bun.write(join(directory, "hook.js"), WORKER_HOOK),
      Bun.write(entry, `import "./hook.js";\nimport ${JSON.stringify(file)};\n`),
    ])
    const worker = await runWorkerBuild(hamur, workerBuildConfig(hamur, file, client, true, entry), file)
    return {
      code: `${worker.code.replace(/\n*$/, "\n")}//# sourceMappingURL=${hash}.js.map\n`,
      ...(worker.map ? { map: fileSources(worker.map, worker.inputs, rootDir) } : {}),
      inputs: new Set([realPath(file), ...worker.inputs]),
    }
  }

  return {
    async serve(request) {
      if (request.method !== "GET" && request.method !== "HEAD") return undefined
      const { pathname } = new URL(request.url)
      if (!pathname.startsWith(prefix)) return undefined
      const match = /^([0-9a-f]{8})\.js(\.map)?$/.exec(pathname.slice(prefix.length))
      const file = match && devWorkerFile(hamur, match[1]!)
      if (!match || !file) return undefined
      const hash = match[1]!
      let pending = built.get(hash)
      if (!pending) {
        const current = builds.run(() => compile(hash, file))
        built.set(hash, (pending = current))
        reads.set(hash, new Set([realPath(file)]))
        current.then(
          (worker) => {
            if (built.get(hash) === current) reads.set(hash, worker.inputs)
          },
          (error: unknown) => {
            if (built.get(hash) === current) built.delete(hash)
            buildLogger("hamur").error(error instanceof Error ? error.message : String(error))
          },
        )
      }
      const headers = { "cache-control": "no-cache" }
      let worker: Built
      try {
        worker = await pending
      } catch (error) {
        return new Response(error instanceof Error ? error.message : String(error), {
          status: 500,
          headers: { ...headers, "content-type": "text/plain; charset=utf-8" },
        })
      }
      if (match[2] && !worker.map) return new Response("Not found", { status: 404 })
      const body = match[2] ? worker.map! : worker.code
      return new Response(request.method === "HEAD" ? null : body, {
        headers: {
          ...headers,
          "content-type": match[2] ? "application/json; charset=utf-8" : "text/javascript; charset=utf-8",
        },
      })
    },
    changed(files) {
      const changed = new Set(files.map(realPath))
      builds.saved(changed)
      let found = false
      for (const [hash, inputs] of reads) {
        if (![...inputs].some((input) => changed.has(input))) continue
        built.delete(hash)
        reads.delete(hash)
        found = true
      }
      return found
    },
  }
}
