import type { BunPlugin } from "bun"
import { statSync, type BigIntStats } from "node:fs"
import { stat } from "node:fs/promises"
import { realPath } from "../build/paths.ts"

export interface ClientLoads {
  /** Records each file Bun's dev bundler loads; it must be the first plugin, since a plugin that answers a load hides it from the next. */
  plugin: BunPlugin
  has(file: string): boolean
  /** Makes sure that Bun loads the files it knows among `files` as they are now; resolves once Bun sent the update they are in, or gave up on them. */
  expect(files: string[], eager: boolean): Promise<void>
  /** Resolves once Bun's dev bundler has loaded no file for `ms`. */
  quiet(ms: number): Promise<void>
}

const CHECK_MS = 100
/** A wake-up can be held in its turn, and its bundle may load it before the file that waited. */
const WAKES = 3
/** Without `development.hmr`, or with no bundle yet, Bun loads nothing until a page asks. */
const MAX_UNANSWERED = 50

const stampOf = (info: BigIntStats) => `${info.ino}:${info.mtimeNs}:${info.size}`

/**
 * Bun 1.4.5's dev bundler keeps one batch of file changes waiting while it bundles. When a second one comes, the first
 * stays unread until any watched file changes again, so the last save of a burst never reaches the page. `wake` writes a
 * module the bundle holds: that change makes Bun read the batch it kept.
 */
export function createClientLoads(wake: () => Promise<string>, isPage?: (path: string) => boolean): ClientLoads {
  const loaded = new Map<string, string>()
  const pending = new Map<string, number>()
  let lastLoad = -Infinity
  let wakes = 0
  let running: Promise<void> | undefined
  let tick: { file: string; notify: () => void } | undefined

  const isLoaded = async (file: string): Promise<boolean> => {
    const info = await stat(file, { bigint: true }).catch(() => undefined)
    return !info || loaded.get(file) === stampOf(info)
  }

  async function waitForTick(file: string, eager: boolean): Promise<void> {
    for (let checks = 0; checks < MAX_UNANSWERED && !pending.size; checks++) {
      // Subscribe before reading the stamp: the tick can load while stat is pending.
      const { promise, resolve } = Promise.withResolvers<void>()
      if (eager) tick = { file, notify: resolve }
      if (await isLoaded(file)) break
      const timer = setTimeout(resolve, CHECK_MS)
      await promise
      clearTimeout(timer)
    }
    tick = undefined
  }

  async function run(eager: boolean): Promise<void> {
    let woken: string | undefined
    let unanswered = 0
    let read = false
    let first = eager
    while (pending.size) {
      // The client often loaded the save before the watcher delivered its batch.
      if (!first) await Bun.sleep(CHECK_MS)
      if (woken !== undefined && (await isLoaded(woken))) {
        wakes++
        unanswered = 0
      }
      for (const [file, since] of pending) {
        const current = await isLoaded(file)
        if (current) read = true
        if (current || wakes - since >= WAKES) pending.delete(file)
        // The bundle no longer imports it.
        if (!current && !pending.has(file)) loaded.delete(file)
      }
      if (first) {
        first = false
        if (pending.size) continue
      }
      if (unanswered++ >= MAX_UNANSWERED) pending.clear()
      if (pending.size) woken = realPath(await wake())
      else if (read) {
        // A load starts the update; Bun reads the next batch once it sent this one, so the wake's load marks its end.
        read = false
        woken = realPath(await wake())
        await waitForTick(woken, eager)
      }
    }
  }

  return {
    plugin: {
      name: "hamur-client-loads",
      setup(build) {
        build.onLoad({ filter: /^(?!.*[\\/]node_modules[\\/])/, namespace: "file" }, ({ path }) => {
          lastLoad = performance.now()
          const info = statSync(path, { bigint: true, throwIfNoEntry: false })
          if (info) {
            const file = realPath(path)
            loaded.set(file, stampOf(info))
            if (tick?.file === file) tick.notify()
          } else if (loaded.has(path) && isPage?.(path)) {
            // Bun reloads the deleted page before the generated routes stop importing it. Leave the
            // open page to the route reload. A real import in a new document must still fail.
            const message = JSON.stringify("Cannot find page " + path)
            return { loader: "js", contents: `import.meta.__hamurRemovedPage = true; throw new Error(${message});` }
          }
          return undefined
        })
      },
    },
    has: (file) => loaded.has(realPath(file)),
    async quiet(ms) {
      for (let wait = lastLoad + ms - performance.now(); wait > 0; wait = lastLoad + ms - performance.now())
        await Bun.sleep(wait)
    },
    expect(files, eager) {
      for (const file of files.map(realPath)) if (loaded.has(file)) pending.set(file, wakes)
      return (running ??= run(eager).finally(() => (running = undefined)))
    },
  }
}
