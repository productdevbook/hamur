import { afterEach, beforeAll } from "bun:test"
import { readdir, rm } from "node:fs/promises"
import { join } from "node:path"

const SKIPPED = new Set(["node_modules", "generated", ".hamur"])

interface Tree {
  files: Map<string, string>
  dirs: Set<string>
}

async function readTree(root: string): Promise<Tree> {
  const tree: Tree = { files: new Map(), dirs: new Set() }
  const walk = async (rel: string): Promise<void> => {
    for (const entry of await readdir(join(root, rel), { withFileTypes: true })) {
      if (SKIPPED.has(entry.name)) continue
      const path = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        tree.dirs.add(path)
        await walk(path)
      } else if (entry.isFile()) tree.files.set(path, await Bun.file(join(root, path)).text())
    }
  }
  await walk("")
  return tree
}

/**
 * Returns a shared fixture to what its `beforeAll` left, so a test that timed out or failed cannot leave a file for the next one.
 * Register it after the fixture's own `beforeAll`; `regenerate` runs only when something was put back.
 */
export function restoreFixtureAfterEach(root: () => string, regenerate?: () => Promise<unknown>): void {
  let before: Tree
  beforeAll(async () => {
    before = await readTree(root())
  })
  afterEach(async () => {
    const dir = root()
    const now = await readTree(dir)
    let restored = false
    for (const path of now.dirs) {
      if (before.dirs.has(path)) continue
      await rm(join(dir, path), { recursive: true, force: true })
      restored = true
    }
    for (const path of now.files.keys()) {
      if (before.files.has(path)) continue
      await rm(join(dir, path), { force: true })
      restored = true
    }
    for (const [path, text] of before.files) {
      if (now.files.get(path) === text) continue
      await Bun.write(join(dir, path), text)
      restored = true
    }
    if (restored) await regenerate?.()
  })
}
