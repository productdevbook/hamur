import { spawn } from "node:child_process"

export interface TestProcess {
  readonly pid: number | undefined
  /** What the process wrote to stdout and stderr so far. */
  output(): string
  /** The exit code once the process exited, else `null`. */
  exitCode(): number | null
  exited: Promise<number>
  /** `SIGTERM`, then `SIGKILL` after 5 s, to the process and the processes it started; resolves once it exited. */
  stop(): Promise<void>
}

export interface StartProcessOptions {
  cwd: string
  env: Record<string, string | undefined>
  /** Written to stdin, which is then closed; without it stdin is ignored. */
  input?: string
}

const KILL_AFTER_MS = 5_000
const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"] as const
const interrupts = new Set<() => void>()
let armed = false

function runInterrupts(): void {
  for (const cleanup of [...interrupts]) {
    try {
      cleanup()
    } catch {}
  }
  interrupts.clear()
}

const onSignal = (signal: NodeJS.Signals) => {
  runInterrupts()
  disarm(true)
  // The default action comes back once no listener is left, so the run still ends with this signal.
  process.kill(process.pid, signal)
}
const signalHandlers = new Map(SIGNALS.map((signal) => [signal, () => onSignal(signal)] as const))

function disarm(always = false): void {
  if (!armed || (!always && interrupts.size)) return
  armed = false
  for (const [signal, handler] of signalHandlers) process.off(signal, handler)
  process.off("exit", runInterrupts)
}

/**
 * Runs `cleanup` (synchronous) if this process is interrupted or exits before the returned function is called: a Ctrl-C of
 * `bun test` must not leave a server process or a temp dir behind. The handlers exist only while a cleanup is registered.
 */
export function onInterrupt(cleanup: () => void): () => void {
  interrupts.add(cleanup)
  if (!armed) {
    armed = true
    for (const [signal, handler] of signalHandlers) process.on(signal, handler)
    process.on("exit", runInterrupts)
  }
  return () => {
    interrupts.delete(cleanup)
    disarm()
  }
}

export function startProcess(command: string, args: string[], { cwd, env, input }: StartProcessOptions): TestProcess {
  // Its own process group, so a stop reaches what it started too (`hamur dev` runs the dev server in a child of its own).
  const child = spawn(command, args, {
    cwd,
    env,
    detached: true,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  })
  let text = ""
  let code: number | null = null
  child.stdout!.setEncoding("utf8").on("data", (chunk: string) => (text += chunk))
  child.stderr!.setEncoding("utf8").on("data", (chunk: string) => (text += chunk))
  const exited = new Promise<number>((done) => {
    child.once("error", (error) => {
      text += `${error.message}\n`
      code ??= 1
      done(code)
    })
    child.once("exit", (exit, signal) => {
      code = exit ?? (signal ? 128 : 1)
      done(code)
    })
  })
  if (input !== undefined) child.stdin!.end(input)
  const signal = (name: NodeJS.Signals) => {
    if (child.pid === undefined) return
    try {
      process.kill(-child.pid, name)
    } catch {
      child.kill(name)
    }
  }
  const forget = onInterrupt(() => signal("SIGKILL"))
  let stopping: Promise<void> | undefined
  return {
    pid: child.pid,
    output: () => text,
    exitCode: () => code,
    exited,
    stop: () =>
      (stopping ??= (async () => {
        signal("SIGTERM")
        let timer: ReturnType<typeof setTimeout> | undefined
        const killed = new Promise<void>((done) => {
          timer = setTimeout(() => {
            signal("SIGKILL")
            done()
          }, KILL_AFTER_MS)
        })
        try {
          await Promise.race([exited, killed])
          await exited
        } finally {
          clearTimeout(timer)
          forget()
        }
      })()),
  }
}
