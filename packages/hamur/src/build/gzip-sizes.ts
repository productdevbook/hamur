export interface FileSize {
  size: number
  gzip: number
}

export type GzipRequest = { id: number; paths: string[] }
export type GzipReply = { id: number; sizes?: FileSize[]; error?: string }

/** Below this many files, starting workers costs more than measuring on the main thread. */
const POOL_THRESHOLD = 256
const BATCH = 128
const MAX_WORKERS = 16
const WORKER_URL = new URL("./gzip-worker.ts", import.meta.url).href

export async function measureFile(path: string): Promise<FileSize> {
  const bytes = await Bun.file(path).bytes()
  return { size: bytes.length, gzip: Bun.gzipSync(bytes).length }
}

/** The size and gzip size of each path, in the order given; spread over workers when there are many files. */
export async function gzipSizes(paths: string[], threshold = POOL_THRESHOLD): Promise<FileSize[]> {
  const count = Math.min(navigator.hardwareConcurrency || 1, MAX_WORKERS, Math.ceil(paths.length / BATCH))
  if (paths.length < threshold || count < 2) {
    const sizes: FileSize[] = []
    for (const path of paths) sizes.push(await measureFile(path))
    return sizes
  }
  const sizes: FileSize[] = new Array(paths.length)
  const workers: Worker[] = []
  try {
    await new Promise<void>((resolve, reject) => {
      let next = 0
      let pending = 0
      const give = (worker: Worker) => {
        if (next >= paths.length) {
          if (pending === 0) resolve()
          return
        }
        const id = next
        next = Math.min(next + BATCH, paths.length)
        pending++
        worker.postMessage({ id, paths: paths.slice(id, next) } satisfies GzipRequest)
      }
      for (let index = 0; index < count; index++) {
        const worker = new Worker(WORKER_URL)
        workers.push(worker)
        worker.addEventListener("message", (event: MessageEvent<GzipReply>) => {
          const { id, sizes: batch, error } = event.data
          if (error !== undefined || !batch) return reject(new Error(error))
          pending--
          for (let i = 0; i < batch.length; i++) sizes[id + i] = batch[i]!
          give(worker)
        })
        worker.addEventListener("error", (event: ErrorEvent) => reject(new Error(event.message)))
        give(worker)
      }
    })
  } finally {
    for (const worker of workers) worker.terminate()
  }
  return sizes
}
