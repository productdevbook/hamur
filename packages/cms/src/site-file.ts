import { access, rm } from "node:fs/promises"

/** Whether something stands at `path`, where a connection would make an empty file. */
export async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch (error) {
    if (["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return false
    throw error
  }
}

/** Deletes the SQLite file of a removed site, which may be gone already. */
export const removeFile = (path: string): Promise<void> => rm(path, { force: true })
