import { open, stat } from "node:fs/promises"

/**
 * Writes a file's first byte back over itself: Bun's dev bundler reloads a module only on a write to its file, and a
 * stub embeds lists that live in another file. One byte is enough for the event, so a save of the user's that lands before
 * the write keeps its text and length. False when the file changed while it was read; the watcher reports that save.
 */
export async function rewriteInPlace(file: string, afterRead?: () => Promise<void>): Promise<boolean> {
  const handle = await open(file, "r+")
  try {
    const before = await handle.stat()
    const { bytesRead, buffer } = await handle.read(Buffer.alloc(1), 0, 1, 0)
    await afterRead?.()
    const now = await handle.stat()
    if (now.mtimeMs !== before.mtimeMs || now.size !== before.size) return false
    await handle.write(buffer, 0, bytesRead, 0)
    return true
  } finally {
    await handle.close()
  }
}

const stamp = async (file: string): Promise<string | undefined> => {
  const info = await stat(file, { bigint: true }).catch(() => undefined)
  return info && `${info.mtimeNs}:${info.size}`
}

/**
 * Which file changes the runner has handled. One write reaches the watcher more than once (a `writeFile` truncates and
 * then writes, FSEvents reports late, `catchUp` notices a file the watcher is about to report), and the runner's own
 * rewrites come back as events too; an event for a file whose mtime and size are the ones last taken is a repeat, and
 * the build that took them already holds the file.
 */
export function createSeen() {
  const seen = new Map<string, string>()
  return {
    /** True for a change not taken yet, and takes it. */
    async isNew(file: string): Promise<boolean> {
      const now = await stamp(file)
      if (now === undefined) {
        seen.delete(file)
        return true
      }
      if (seen.get(file) === now) return false
      seen.set(file, now)
      return true
    },
    /** Takes the file as it is now: a rewrite of the runner's, whose build comes after it. */
    async take(file: string): Promise<void> {
      const now = await stamp(file)
      if (now !== undefined) seen.set(file, now)
    },
  }
}
