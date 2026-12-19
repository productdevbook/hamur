import { readFile, stat } from "node:fs/promises"
import type { LoadedChunk } from "./generated.ts"

/** `hamur dev`: a collection's entries read from the file the dev index writes, again only after the file changed. */
export function devChunk(file: string): () => Promise<LoadedChunk> {
  let last: { version: string; chunk: Promise<LoadedChunk> } | undefined
  return async () => {
    const info = await stat(file)
    const version = `${info.mtimeMs}:${info.size}:${info.ino}`
    if (last?.version !== version) {
      const chunk = readFile(file, "utf8").then((text) => JSON.parse(text) as LoadedChunk)
      last = { version, chunk }
      chunk.catch(() => {
        if (last?.chunk === chunk) last = undefined
      })
    }
    return last.chunk
  }
}
