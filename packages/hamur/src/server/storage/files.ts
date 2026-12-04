import { contentType } from "../../shared/static.ts"
import type { Storage } from "./index.ts"

const TEXT = /^(?:text\/|application\/(?:json|javascript|xml)|image\/svg\+xml)|\+(?:json|xml)\b/
const decoder = new TextDecoder()

/** `getItem` parses a `.json` file and gives other text files as text; any other file comes back as its bytes. For a mount of files that were not written by `setItem`. */
export function readFilesAsValues(storage: Storage): Storage {
  const files: Storage = {
    ...storage,
    async getItem<T = unknown>(key: string) {
      const bytes = await storage.getItemRaw(key)
      if (bytes === undefined) return undefined
      if (key.toLowerCase().endsWith(".json")) return JSON.parse(decoder.decode(bytes)) as T
      return (TEXT.test(contentType(key)) ? decoder.decode(bytes) : bytes) as T
    },
    getItems: <T = unknown>(keys: string[]) =>
      Promise.all(keys.map(async (key) => ({ key, value: await files.getItem<T>(key) }))),
  }
  return files
}
