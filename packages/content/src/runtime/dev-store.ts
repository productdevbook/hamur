import { readFile, stat } from "node:fs/promises"
import type { ContentEntry } from "../types.ts"

/** `hamur dev`: a collection's entries read from the file the dev index writes, again only after the file changed. */
export function devChunk(file: string): () => Promise<{ default: ContentEntry[] }> {
  let last: { version: string; entries: Promise<ContentEntry[]> } | undefined
  return async () => {
    const info = await stat(file)
    const version = `${info.mtimeMs}:${info.size}:${info.ino}`
    if (last?.version !== version) {
      const entries = readFile(file, "utf8").then((text) => JSON.parse(text) as ContentEntry[])
      last = { version, entries }
      entries.catch(() => {
        if (last?.entries === entries) last = undefined
      })
    }
    return { default: await last.entries }
  }
}
