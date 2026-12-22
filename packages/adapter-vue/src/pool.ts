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
