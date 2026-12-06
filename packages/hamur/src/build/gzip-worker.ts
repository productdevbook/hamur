import { keyAndGzip, type GzipInit, type GzipReply, type GzipRequest } from "./gzip-sizes.ts"

declare var self: Worker

const known = new Map<string, number>()

self.addEventListener("message", async (event: MessageEvent<GzipRequest | GzipInit>) => {
  if ("keys" in event.data) {
    for (const [key, size] of Object.entries(event.data.keys)) known.set(key, size)
    return
  }
  const { id, paths } = event.data
  try {
    const results = []
    let gzipped = 0
    for (const path of paths) {
      const { key, gzip, miss } = await keyAndGzip(path, known)
      if (miss) gzipped++
      results.push({ key, gzip })
    }
    self.postMessage({ id, results, gzipped } satisfies GzipReply)
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies GzipReply)
  }
})
