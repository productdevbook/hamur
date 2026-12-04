/** What `startDevProcess` recorded; `cwd` is absolute. */
export interface DevProcessSpec {
  readonly name: string
  readonly command: string
  readonly args: readonly string[]
  readonly cwd: string
  readonly env: Readonly<Record<string, string>>
  readonly module: string
}

export type DevProcessStatus = "running" | "exited" | "failed"

/** One row of `api/processes`; `stderr` holds the indexes of `lines` that came from stderr. */
export interface DevProcessInfo {
  name: string
  module: string
  command: string
  args: string[]
  status: DevProcessStatus
  code?: number
  lines: string[]
  stderr: number[]
}

/** The data of a `devtools:process` push. */
export interface DevProcessEvent {
  name: string
  line?: string
  stderr?: true
  status?: DevProcessStatus
  code?: number
}

export const PROCESS_LINES = 1000
export const KILL_GRACE_MS = 3000
/** A line without a newline is cut here, so a process that never prints one cannot grow the runner's memory. */
export const MAX_LINE = 64 * 1024

export interface LineRing<T> {
  push(item: T): void
  /** Oldest first. */
  items(): T[]
}

export function createLineRing<T>(size = PROCESS_LINES): LineRing<T> {
  const slots: T[] = []
  let next = 0
  return {
    push(item) {
      if (slots.length < size) slots.push(item)
      else slots[next] = item
      next = (next + 1) % size
    },
    items: () => (slots.length < size ? slots.slice() : [...slots.slice(next), ...slots.slice(0, next)]),
  }
}

/** Turns chunks of bytes into whole lines: a line split across chunks or inside a UTF-8 character comes out once, `\r\n` as `\n`. */
export function createLineSplitter(
  onLine: (line: string) => void,
  max = MAX_LINE,
): { write(chunk: Uint8Array): void; end(): void } {
  const decoder = new TextDecoder()
  let partial = ""
  const take = (text: string) => {
    partial += text
    let newline = partial.indexOf("\n")
    while (newline >= 0) {
      onLine(partial.slice(0, newline).replace(/\r$/, ""))
      partial = partial.slice(newline + 1)
      newline = partial.indexOf("\n")
    }
    while (partial.length > max) {
      onLine(partial.slice(0, max))
      partial = partial.slice(max)
    }
  }
  return {
    write: (chunk) => take(decoder.decode(chunk, { stream: true })),
    end() {
      take(decoder.decode())
      if (partial !== "") onLine(partial.replace(/\r$/, ""))
      partial = ""
    },
  }
}

export interface DevProcessOutput {
  /** A line the process printed. */
  line(name: string, line: string): void
  info(message: string): void
  error(message: string): void
  push(event: DevProcessEvent): void
}

export interface DevProcesses {
  /** Spawns every process once; later calls do nothing. */
  start(): void
  list(): DevProcessInfo[]
  /** `false` for a name no `startDevProcess` call registered; before `start` it does nothing. */
  restart(name: string): Promise<boolean>
  kill(name: string): Promise<boolean>
  /** Stops every process and spawns none again. */
  close(): Promise<void>
  /** `SIGKILL` to every live child, for an exit that cannot wait. */
  killNow(): void
}

interface Entry {
  spec: DevProcessSpec
  ring: LineRing<{ text: string; stderr: boolean }>
  status: DevProcessStatus
  code?: number
  child?: Bun.Subprocess<"ignore", "pipe", "pipe">
  /** The process group of the last child, kept until no member is left: a grandchild may outlive the child. */
  group?: number
  done?: Promise<void>
  queue: Promise<void>
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const groupAlive = (group: number): boolean => {
  try {
    process.kill(-group, 0)
    return true
  } catch {
    return false
  }
}

/** Signals the whole group, so `sh -c "watcher"` takes its watcher along; the child alone when the group is gone. */
function signalGroup(group: number, child: Bun.Subprocess | undefined, signal: "SIGTERM" | "SIGKILL"): void {
  try {
    process.kill(-group, signal)
  } catch {
    try {
      child?.kill(signal)
    } catch {}
  }
}

/** The runner's dev processes. Restart and kill of one process run one after another, so two children of one name never live at once. */
export function createDevProcesses(
  specs: readonly DevProcessSpec[],
  output: DevProcessOutput,
  grace = KILL_GRACE_MS,
): DevProcesses {
  const entries = new Map<string, Entry>(
    specs.map((spec) => [spec.name, { spec, ring: createLineRing(), status: "exited", queue: Promise.resolve() }]),
  )
  let started = false
  let closed = false

  const enqueue = (entry: Entry, work: () => Promise<void> | void): Promise<void> => {
    const run = entry.queue.then(work)
    entry.queue = run.catch(() => {})
    return run
  }

  async function read(entry: Entry, stream: ReadableStream<Uint8Array>, stderr: boolean): Promise<void> {
    const { name } = entry.spec
    const splitter = createLineSplitter((text) => {
      entry.ring.push({ text, stderr })
      output.line(name, text)
      output.push(stderr ? { name, line: text, stderr: true } : { name, line: text })
    })
    const reader = stream.getReader()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        splitter.write(value)
      }
    } catch {
    } finally {
      splitter.end()
      reader.releaseLock()
    }
  }

  async function spawn(entry: Entry): Promise<void> {
    await stop(entry)
    if (closed) return
    const { name, command, args, cwd, env } = entry.spec
    let child: Bun.Subprocess<"ignore", "pipe", "pipe">
    try {
      child = Bun.spawn([command, ...args], {
        cwd,
        env: { ...process.env, ...env },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        detached: true,
      })
    } catch (error) {
      entry.status = "failed"
      delete entry.code
      output.error(`dev process ${name} could not start: ${messageOf(error)}`)
      output.push({ name, status: "failed" })
      return
    }
    entry.child = child
    entry.group = child.pid
    entry.status = "running"
    delete entry.code
    output.push({ name, status: "running" })
    const streams = Promise.all([read(entry, child.stdout, false), read(entry, child.stderr, true)])
    entry.done = (async () => {
      let code: number
      try {
        code = await child.exited
      } catch (error) {
        if (entry.child !== child) return
        entry.child = undefined
        entry.status = "failed"
        output.error(`dev process ${name} could not start: ${messageOf(error)}`)
        output.push({ name, status: "failed" })
        return
      }
      // A grandchild may hold the pipes open after the process itself exited.
      await Promise.race([streams, Bun.sleep(200)])
      if (entry.child !== child) return
      entry.child = undefined
      entry.status = "exited"
      entry.code = code
      output.info(`dev process ${name} exited with code ${code}`)
      output.push({ name, status: "exited", code })
    })()
  }

  /** `SIGTERM` to the group, `SIGKILL` to what is left of it after the grace; resolves once the child has exited and no member is left. */
  async function stop(entry: Entry): Promise<void> {
    const { child, group, done } = entry
    if (group === undefined) return
    signalGroup(group, child, "SIGTERM")
    const deadline = Date.now() + grace
    const killed = (async () => {
      while (
        Date.now() < deadline &&
        ((child && child.exitCode === null && child.signalCode === null) || groupAlive(group))
      )
        await Bun.sleep(25)
      if ((child && child.exitCode === null && child.signalCode === null) || groupAlive(group))
        signalGroup(group, child, "SIGKILL")
    })()
    try {
      await killed
      if (child) await done
    } finally {
      if (entry.group === group) entry.group = undefined
    }
  }

  return {
    start() {
      if (started || closed) return
      started = true
      for (const entry of entries.values()) {
        entry.status = "running"
        void enqueue(entry, () => spawn(entry))
      }
    },
    list: () =>
      [...entries.values()].map(({ spec, ring, status, code }) => {
        const kept = ring.items()
        const stderr = kept.flatMap((line, index) => (line.stderr ? [index] : []))
        return {
          name: spec.name,
          module: spec.module,
          command: spec.command,
          args: [...spec.args],
          status,
          ...(code === undefined ? {} : { code }),
          lines: kept.map((line) => line.text),
          stderr,
        }
      }),
    async restart(name) {
      const entry = entries.get(name)
      if (!entry) return false
      if (started) await enqueue(entry, () => spawn(entry))
      return true
    },
    async kill(name) {
      const entry = entries.get(name)
      if (!entry) return false
      if (started) await enqueue(entry, () => stop(entry))
      return true
    },
    async close() {
      closed = true
      await Promise.all([...entries.values()].map((entry) => enqueue(entry, () => stop(entry))))
    },
    killNow() {
      closed = true
      for (const { child, group } of entries.values()) if (group !== undefined) signalGroup(group, child, "SIGKILL")
    },
  }
}
