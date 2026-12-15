import type { BunPlugin } from "bun"
import { statSync, type BigIntStats } from "node:fs"
import { stat } from "node:fs/promises"
import { basename } from "node:path"
import { realPath } from "../build/paths.ts"
import { DEV_TICK_FILE } from "../runtime/hot-updates.ts"

export interface ClientLoads {
  /** Records each file Bun's dev bundler loads; it must be the first plugin, since a plugin that answers a load hides it from the next. */
  plugin: BunPlugin
  /** Makes sure that Bun loads the files it knows among `files` as they are now; resolves once Bun sent the update they are in, or gave up on them. */
  expect(files: string[]): Promise<void>
  /** Resolves once Bun's dev bundler has loaded no file for `ms`. */
  quiet(ms: number): Promise<void>
  /** Whether Bun's dev bundler loaded a file after `time` (`performance.now()`), other than the wake-up. */
  loadedSince(time: number): boolean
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
export function createClientLoads(wake: () => Promise<string>): ClientLoads {
  const loaded = new Map<string, string>()
  const pending = new Map<string, number>()
  let lastLoad = -Infinity
  let lastChange = -Infinity
  let wakes = 0
  let running: Promise<void> | undefined

  const isLoaded = async (file: string): Promise<boolean> => {
    const info = await stat(file, { bigint: true }).catch(() => undefined)
    return !info || loaded.get(file) === stampOf(info)
  }

  async function run(): Promise<void> {
    let woken: string | undefined
    let unanswered = 0
    let read = false
    while (pending.size) {
      await Bun.sleep(CHECK_MS)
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
      if (unanswered++ >= MAX_UNANSWERED) pending.clear()
      if (pending.size) woken = realPath(await wake())
      else if (read) {
        // A load starts the update; Bun reads the next batch once it sent this one, so the wake's load marks its end.
        read = false
        woken = realPath(await wake())
        for (let checks = 0; checks < MAX_UNANSWERED && !pending.size && !(await isLoaded(woken)); checks++)
          await Bun.sleep(CHECK_MS)
      }
    }
  }

  return {
    plugin: {
      name: "hamur-client-loads",
      setup(build) {
        build.onLoad({ filter: /^(?!.*[\\/]node_modules[\\/])/, namespace: "file" }, ({ path }) => {
          lastLoad = performance.now()
          if (basename(path) !== DEV_TICK_FILE) lastChange = lastLoad
          const info = statSync(path, { bigint: true, throwIfNoEntry: false })
          if (info) loaded.set(realPath(path), stampOf(info))
          return undefined
        })
      },
    },
    async quiet(ms) {
      for (let wait = lastLoad + ms - performance.now(); wait > 0; wait = lastLoad + ms - performance.now())
        await Bun.sleep(wait)
    },
    loadedSince: (time) => lastChange > time,
    expect(files) {
      for (const file of files.map(realPath)) if (loaded.has(file)) pending.set(file, wakes)
      return (running ??= run().finally(() => (running = undefined)))
    },
  }
}
