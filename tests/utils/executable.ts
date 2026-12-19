import { dirname } from "node:path"
import { freePort } from "./ports.ts"
import { stopProcess, track } from "./processes.ts"

export interface Executable {
  origin: string
  /** From the spawn to the end of the first answer. */
  startMs: number
  /** Resident memory after it; not read on Windows. */
  rssMb: number | undefined
  output(): string
  stop(): Promise<void>
}

async function residentMb(pid: number): Promise<number | undefined> {
  if (process.platform === "win32") return undefined
  const ps = Bun.spawn(["ps", "-o", "rss=", "-p", String(pid)], { stdout: "pipe", stderr: "ignore" })
  return Number((await new Response(ps.stdout).text()).trim()) / 1024
}

/** Starts `file` in its own directory on a free port, waits until it answers `/` and reads its memory. */
export async function startExecutable(file: string): Promise<Executable> {
  const port = freePort()
  const origin = `http://127.0.0.1:${port}`
  const started = performance.now()
  const child = track(
    Bun.spawn([file], {
      cwd: dirname(file),
      env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let text = ""
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) text += decoder.decode(chunk, { stream: true })
  }
  const ended = Promise.all([read(child.stdout), read(child.stderr)])
  const stop = () => stopProcess(child)
  for (;;) {
    const answered = await fetch(origin).then(
      async (response) => {
        await response.arrayBuffer()
        return true
      },
      () => false,
    )
    if (answered) break
    if (child.exitCode !== null || child.signalCode !== null) {
      await ended
      throw new Error(`the executable exited with ${child.exitCode ?? child.signalCode}:\n${text}`)
    }
    if (performance.now() - started > 30_000) {
      await stop()
      throw new Error(`the executable did not answer within 30 s:\n${text}`)
    }
    await Bun.sleep(1)
  }
  const startMs = performance.now() - started
  return { origin, startMs, rssMb: await residentMb(child.pid), output: () => text, stop }
}

/** The calls of `console.warn` that print what Bun's ahead-of-time compiler warned of; another warning may only name the code. */
export const compilerWarnings = (calls: readonly (readonly unknown[])[]): string[] =>
  calls.map((call) => call.join(" ")).filter((line) => line.startsWith("[hamur] HAMUR_W2487 "))

/**
 * Whether `file` holds the `bun` command line, which `BUN_BE_BUN=1` runs in its place. An executable with JavaScript or bytecode
 * does; one compiled ahead of time refuses, so this tells the two apart.
 */
export async function holdsBunCli(file: string): Promise<boolean> {
  const child = track(
    Bun.spawn([file, "-e", "console.log(6 * 7)"], {
      cwd: dirname(file),
      env: { ...process.env, BUN_BE_BUN: "1" },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 30_000,
    }),
  )
  const [out, err] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  if (out.trim() === "42") return true
  if (err.includes("BUN_BE_BUN is set, but this executable doesn't include the Bun command line")) return false
  throw new Error(`BUN_BE_BUN=1 ${file} exited with ${child.exitCode ?? child.signalCode}:\n${out}${err}`)
}

export interface Answer {
  status: number
  type: string | null
  etag: string | null
  body: string
}

/** A 5xx throws with what the process wrote. */
export async function answer(server: Executable, path: string, init?: RequestInit): Promise<Answer> {
  const response = await fetch(new URL(path, server.origin), init)
  const body = await response.text()
  if (response.status >= 500) throw new Error(`${path} answered ${response.status}: ${body}\n${server.output()}`)
  return {
    status: response.status,
    type: response.headers.get("content-type"),
    etag: response.headers.get("etag"),
    body,
  }
}
