import type { BunPlugin } from "bun"
import { statSync, type BigIntStats } from "node:fs"
import { stat } from "node:fs/promises"
import { realPath } from "../build/paths.ts"

export interface ClientLoads {
  /** Records each file Bun's dev bundler loads; it must be the first plugin, since a plugin that answers a load hides it from the next. */
  plugin: BunPlugin
  /** Makes sure that Bun loads the files it knows among `files` as they are now. */
  expect(files: string[]): Promise<void>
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
  let wakes = 0
  let running = false

  const isLoaded = async (file: string): Promise<boolean> => {
    const info = await stat(file, { bigint: true }).catch(() => undefined)
    return !info || loaded.get(file) === stampOf(info)
  }

  async function run(): Promise<void> {
    let woken: string | undefined
    let unanswered = 0
    while (pending.size) {
      await Bun.sleep(CHECK_MS)
      if (woken !== undefined && (await isLoaded(woken))) {
        wakes++
        unanswered = 0
      }
      for (const [file, since] of pending) {
        const current = await isLoaded(file)
        if (current || wakes - since >= WAKES) pending.delete(file)
        // The bundle no longer imports it.
        if (!current && !pending.has(file)) loaded.delete(file)
      }
      if (unanswered++ === MAX_UNANSWERED) pending.clear()
      if (pending.size) woken = realPath(await wake())
    }
  }

  return {
    plugin: {
      name: "hamur-client-loads",
      setup(build) {
        build.onLoad({ filter: /^(?!.*[\\/]node_modules[\\/])/, namespace: "file" }, ({ path }) => {
          const info = statSync(path, { bigint: true, throwIfNoEntry: false })
          if (info) loaded.set(realPath(path), stampOf(info))
          return undefined
        })
      },
    },
    async expect(files) {
      for (const file of files.map(realPath)) if (loaded.has(file)) pending.set(file, wakes)
      if (running) return
      running = true
      try {
        await run()
      } finally {
        running = false
      }
    },
  }
}
