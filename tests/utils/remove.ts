import { rmSync } from "node:fs"
import { rm } from "node:fs/promises"

const HELD = new Set(["EBUSY", "EPERM", "ENOTEMPTY"])
const ATTEMPTS = 10
const STEP_MS = 100

export interface RemoveIo {
  remove(dir: string): Promise<void>
  wait(ms: number): Promise<void>
}

const FILE_IO: RemoveIo = {
  remove: (dir) => rm(dir, { recursive: true, force: true }),
  wait: (ms) => Bun.sleep(ms),
}

/** Windows never deletes a native addon that this process has loaded, however long one waits: the run leaves its directory behind. */
const keepsAddon = (dir: string): boolean => {
  if (process.platform !== "win32") return false
  try {
    return !new Bun.Glob("**/*.node").scanSync({ cwd: dir, dot: true }).next().done
  } catch {
    return false
  }
}

const held = (error: unknown) => HELD.has((error as NodeJS.ErrnoException).code ?? "")

/** Removes `dir`; Windows refuses while a process that is still ending holds a file in it, so a refusal is tried again for a few seconds. */
export async function removeDirectory(dir: string, io: RemoveIo = FILE_IO): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await io.remove(dir)
    } catch (error) {
      if (held(error) && attempt === ATTEMPTS && keepsAddon(dir)) return
      if (!held(error) || attempt === ATTEMPTS) throw error
      await io.wait(STEP_MS * attempt)
    }
  }
}

export function removeDirectorySync(dir: string): void {
  for (let attempt = 1; ; attempt++) {
    try {
      return rmSync(dir, { recursive: true, force: true })
    } catch (error) {
      if (held(error) && attempt === ATTEMPTS && keepsAddon(dir)) return
      if (!held(error) || attempt === ATTEMPTS) throw error
      Bun.sleepSync(STEP_MS * attempt)
    }
  }
}
