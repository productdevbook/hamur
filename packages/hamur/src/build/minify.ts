import { devNull } from "node:os"
import { join, resolve } from "node:path"

type Minify = Bun.BuildConfig["minify"]

export interface SourceMapFile {
  file?: string
  sources: string[]
  sourcesContent?: Array<string | null>
  names?: string[]
  mappings: string
  debugId?: string
}

type Result = { code: string; map?: SourceMapFile }

export async function minifyEntry(file: string, minify: Minify, maps: boolean): Promise<Result> {
  const result = await Bun.build({
    entrypoints: [file],
    minify,
    external: ["*"],
    format: "esm",
    target: "browser",
    sourcemap: maps ? "external" : "none",
    throw: false,
  })
  const output = result.outputs.find((artifact) => artifact.kind === "entry-point")
  if (!result.success || !output)
    throw new Error(`The client chunk ${file} did not minify:\n${result.logs.map(String).join("\n")}`)
  const map = result.outputs.find((artifact) => artifact.kind === "sourcemap")
  return { code: await output.text(), ...(map ? { map: JSON.parse(await map.text()) as SourceMapFile } : {}) }
}

export interface MinifyJob {
  id: number
  file: string
  minify: Minify
  maps: boolean
}

export interface MinifyReply {
  id: number
  result?: Result
}

const worker = join(import.meta.dir, "minify-worker.ts")

function start() {
  const pending = new Map<number, (result?: Result) => void>()
  let stopped = false
  let next = 0
  function stop() {
    stopped = true
    for (const done of pending.values()) done()
    pending.clear()
  }
  // The parent has already loaded the app environment. Do not run bunfig preloads again.
  const child = Bun.spawn([process.execPath, `--config=${devNull}`, "--no-env-file", worker], {
    stdio: ["ignore", "ignore", "ignore"],
    ipc({ id, result }: MinifyReply) {
      pending.get(id)?.(result)
      pending.delete(id)
    },
    onDisconnect: stop,
    onExit: stop,
  })
  return {
    child,
    run(file: string, minify: Minify, maps: boolean) {
      if (stopped) return undefined
      const id = next++
      return new Promise<Result | undefined>((done) => {
        pending.set(id, done)
        try {
          child.send({ id, file: resolve(file), minify, maps } satisfies MinifyJob)
        } catch {
          pending.delete(id)
          done(undefined)
        }
      })
    },
  }
}

// Bun.build shares a bundler across threads. Independent processes can minify several chunks at once.
export function createMinifiers(cores: number) {
  const count = Math.min(4, Math.floor(cores / 2))
  if (count < 2) return undefined
  const helpers: ReturnType<typeof start>[] = []
  let next = 0
  let limit = count
  return {
    async run(file: string, minify: Minify, maps: boolean) {
      if (helpers.length < limit) {
        try {
          helpers.push(start())
        } catch {
          limit = helpers.length
        }
      }
      if (!helpers.length) return minifyEntry(file, minify, maps)
      const helper = helpers[next++ % helpers.length]!
      // A failed helper or build gets the ordinary in-process path and diagnostics.
      return (await helper.run(file, minify, maps)) ?? minifyEntry(file, minify, maps)
    },
    async close() {
      await Promise.all(
        helpers.map(({ child }) => {
          if (child.exitCode === null) child.kill()
          return child.exited
        }),
      )
    },
  }
}
