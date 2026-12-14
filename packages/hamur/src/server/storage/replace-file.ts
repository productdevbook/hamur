import { renameSync, rmSync, writeFileSync } from "node:fs"

export interface ReplaceIo {
  rename(from: string, to: string): void
  write(file: string, contents: string | Uint8Array): void
  remove(file: string): void
  wait(ms: number): Promise<void>
}

const FILE_IO: ReplaceIo = {
  rename: renameSync,
  write: (file, contents) => writeFileSync(file, contents),
  remove: (file) => rmSync(file, { force: true }),
  wait: (ms) => new Promise((done) => setTimeout(done, ms)),
}

const HELD = new Set(["EPERM", "EACCES", "EBUSY"])
const RETRY_MS = [5, 10, 20, 40]

/**
 * Moves `from` onto `to`, which holds `contents`. Windows refuses to replace a file another process has open, as Bun's dev
 * server or a storage watcher has: there the rename is tried again for 75 ms, then `contents` is written in place and `from` removed.
 */
export async function replaceFile(
  from: string,
  to: string,
  contents: string | Uint8Array,
  platform: NodeJS.Platform = process.platform,
  io: ReplaceIo = FILE_IO,
): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      io.rename(from, to)
      return
    } catch (error) {
      const held = platform === "win32" && HELD.has((error as NodeJS.ErrnoException).code ?? "")
      if (!held) throw error
      if (attempt === RETRY_MS.length) break
      await io.wait(RETRY_MS[attempt]!)
    }
  }
  io.write(to, contents)
  io.remove(from)
}
