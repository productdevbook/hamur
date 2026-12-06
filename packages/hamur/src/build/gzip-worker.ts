import { measureFile, type GzipReply, type GzipRequest } from "./gzip-sizes.ts"

declare var self: Worker

self.addEventListener("message", async (event: MessageEvent<GzipRequest>) => {
  const { id, paths } = event.data
  try {
    const sizes = []
    for (const path of paths) sizes.push(await measureFile(path))
    self.postMessage({ id, sizes } satisfies GzipReply)
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies GzipReply)
  }
})
