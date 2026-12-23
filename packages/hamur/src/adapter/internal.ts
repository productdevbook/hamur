import type { PluginBuilder } from "bun"
import { availableParallelism, totalmem } from "node:os"
import type { AdapterBuildContext } from "./types.ts"

/** A large build needs about 7 GB without workers, so a host with 8 GiB or less starts none. */
export function compilerLimits(cores: number, memory: number) {
  return {
    local: cores < 8 ? 4096 : 512,
    workers: cores < 4 || memory <= 8 * 1024 ** 3 ? 0 : Math.min(4, Math.floor(cores / 2)),
  }
}

/** One setup per bundler pass. A cache hit never reaches the compiler or counts towards worker startup. */
export function createCompiler<I, O>(
  build: PluginBuilder,
  ctx: AdapterBuildContext,
  url: URL,
  compile: (input: I) => O,
): (input: I) => O | Promise<O> {
  // The dev client lives across edits. Only a server rebuild has a bounded pool lifetime in dev.
  if ((ctx.dev && ctx.target !== "server") || ctx.styleMarks || !build.onDispose) return compile
  const { local, workers } = compilerLimits(availableParallelism(), totalmem())
  if (!workers) return compile
  let misses = 0
  const pool = createPool<I, O>(url, workers)
  build.onDispose(pool.dispose)
  return (input) => (++misses <= local ? compile(input) : pool.run(input))
}

type Reply<T> = { value: T } | { error: Error }

interface Job<I, O> {
  input: I
  resolve: (value: O) => void
  reject: (error: unknown) => void
}

/** One request at a time per worker. Only the active inputs are cloned. */
export function createPool<I, O>(url: URL, limit: number) {
  const active = new Map<Worker, Job<I, O>>()
  const idle: Worker[] = []
  const queue: Job<I, O>[] = []
  let stopped: Error | undefined

  function dispose(reason = new Error("Compiler pool closed")) {
    if (stopped) return
    stopped = reason
    for (const [worker, job] of active) {
      worker.terminate()
      job.reject(reason)
    }
    for (const worker of idle) worker.terminate()
    for (const job of queue) job.reject(reason)
    active.clear()
    idle.length = queue.length = 0
  }

  function start() {
    const worker = new Worker(url)
    worker.addEventListener("message", ({ data }: MessageEvent<Reply<O>>) => {
      const job = active.get(worker)
      if (!job) return
      active.delete(worker)
      if ("error" in data) job.reject(Object.assign(new Error(data.error.message), data.error))
      else job.resolve(data.value)
      const next = queue.shift()
      if (next) send(worker, next)
      else idle.push(worker)
    })
    worker.addEventListener("error", (event) => dispose(new Error(event.message)))
    worker.addEventListener("close", () => dispose(new Error("Compiler worker exited")))
    return worker
  }

  function send(worker: Worker, job: Job<I, O>) {
    active.set(worker, job)
    try {
      worker.postMessage(job.input)
    } catch (error) {
      dispose(error instanceof Error ? error : new Error(String(error)))
    }
  }

  function run(input: I) {
    return new Promise<O>((resolve, reject) => {
      if (stopped) return reject(stopped)
      const job = { input, resolve, reject }
      if (active.size >= limit) queue.push(job)
      else send(idle.pop() ?? start(), job)
    })
  }
  return { run, dispose: () => dispose() }
}

declare var self: Worker
/** Structured cloning an Error loses compiler-specific fields such as the source location. */
export function serve<I, O>(compile: (input: I) => O) {
  self.addEventListener("message", ({ data }: MessageEvent<I>) => {
    try {
      self.postMessage({ value: compile(data) } satisfies Reply<O>)
    } catch (cause) {
      const error = cause instanceof Error ? cause : new Error(String(cause))
      self.postMessage({ error: { ...error, name: error.name, message: error.message } } satisfies Reply<O>)
    }
  })
}

// The CLI and the app's adapter can load separate copies of hamur.
export const devComponents = Symbol.for("hamur.dev.serverComponents")

type Output = { contents: string; loader: "ts" | "js" }

/** Only self-contained server results. The source and inline map both count against the limit. */
export class ServerComponents {
  private readonly files = new Map<string, { source: string; options: string; output: Output }>()
  private chars = 0
  private revision = 0

  constructor(private readonly limit = 160 * 1024 * 1024) {}

  delete(path: string) {
    this.revision++
    const file = this.files.get(path)
    if (!file) return
    this.chars -= file.source.length + file.output.contents.length
    this.files.delete(path)
  }

  lookup(path: string, source: string, options: string) {
    const file = this.files.get(path)
    if (file?.source === source && file.options === options) return { output: { ...file.output } }
    if (file) this.delete(path)
    const revision = this.revision
    return {
      save: (output: Output) => {
        // An older unit build can finish after a save or a newer build.
        const size = source.length + output.contents.length
        if (revision !== this.revision || this.files.has(path) || this.chars + size > this.limit) return
        this.files.set(path, { source, options, output: { ...output } })
        this.chars += size
      },
    }
  }
}

export function devServerComponents(ctx: AdapterBuildContext) {
  return (ctx as AdapterBuildContext & { [devComponents]?: ServerComponents })[devComponents]
}
