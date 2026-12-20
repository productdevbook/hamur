import { rm } from "node:fs/promises"

/** Deletes the SQLite file of a removed site, which may be gone already. */
export const removeFile = (path: string): Promise<void> => rm(path, { force: true })
