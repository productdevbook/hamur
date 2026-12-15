import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createDevProcesses,
  createLineRing,
  createLineSplitter,
  type DevProcesses,
  type DevProcessEvent,
  type DevProcessSpec,
} from "./processes.ts"

const roots: string[] = []
const runners: DevProcesses[] = []
afterEach(async () => {
  for (const runner of runners.splice(0)) await runner.close()
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const encode = (text: string) => new TextEncoder().encode(text)

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

async function until<T>(
  read: () => T | Promise<T>,
  done: (value: T) => boolean,
  what: string,
  ms = 10_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    last = await read()
    if (done(last)) return last
    await Bun.sleep(25)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}`)
}

function runner(specs: Array<Partial<DevProcessSpec> & { name: string; args: string[] }>, grace?: number) {
  const printed: string[] = []
  const events: DevProcessEvent[] = []
  const full = specs.map((spec): DevProcessSpec => ({
    command: process.execPath,
    cwd: tmpdir(),
    env: {},
    module: "test",
    ...spec,
  }))
  const processes = createDevProcesses(
    full,
    {
      line: (name, line) => printed.push(`[${name}] ${line}`),
      info: (message) => printed.push(`info ${message}`),
      error: (message) => printed.push(`error ${message}`),
      push: (event) => events.push(event),
    },
    grace,
  )
  runners.push(processes)
  return { processes, printed, events }
}

test("the line ring keeps the newest 1000 lines, oldest first", () => {
  const ring = createLineRing<number>()
  for (let index = 0; index < 1500; index++) ring.push(index)
  const items = ring.items()
  expect(items).toHaveLength(1000)
  expect(items[0]).toBe(500)
  expect(items.at(-1)).toBe(1499)
  const small = createLineRing<string>(3)
  for (const item of ["a", "b"]) small.push(item)
  expect(small.items()).toEqual(["a", "b"])
})

test("the splitter joins a line split across chunks and inside a UTF-8 character, drops \\r and flushes the last partial line", () => {
  const lines: string[] = []
  const splitter = createLineSplitter((line) => lines.push(line))
  const bytes = encode("ğ")
  splitter.write(encode("one\ntw"))
  splitter.write(encode("o\r\nthree "))
  splitter.write(bytes.slice(0, 1))
  splitter.write(bytes.slice(1))
  splitter.write(encode("\n\nlast"))
  expect(lines).toEqual(["one", "two", "three ğ", ""])
  splitter.end()
  expect(lines).toEqual(["one", "two", "three ğ", "", "last"])
})

test("a line without a newline is cut at the limit", () => {
  const lines: string[] = []
  const splitter = createLineSplitter((line) => lines.push(line), 4)
  splitter.write(encode("abcdefghij"))
  splitter.end()
  expect(lines).toEqual(["abcd", "efgh", "ij"])
})

test("a process's stdout and stderr lines are printed, pushed and kept with stderr marked; its exit is logged", async () => {
  const { processes, printed, events } = runner([
    { name: "echo", args: ["-e", `console.log("out 1"); console.error("err 1"); process.stdout.write("out 2")`] },
  ])
  processes.start()
  processes.start()
  await until(
    () => processes.list()[0]!.status,
    (status) => status === "exited",
    "the exit",
  )
  const [row] = processes.list()
  expect(row!.code).toBe(0)
  expect([...row!.lines].sort()).toEqual(["err 1", "out 1", "out 2"])
  expect(row!.stderr.map((index) => row!.lines[index])).toEqual(["err 1"])
  expect(printed).toContain("[echo] out 2")
  expect(printed.at(-1)).toBe("info dev process echo exited with code 0")
  expect(events[0]).toEqual({ name: "echo", status: "running" })
  expect(events).toContainEqual({ name: "echo", line: "err 1", stderr: true })
  expect(events.at(-1)).toEqual({ name: "echo", status: "exited", code: 0 })
  expect(events.filter((event) => event.status === "running")).toHaveLength(1)
})

test("of 1100 printed lines the newest 1000 are kept", async () => {
  const { processes } = runner([
    { name: "many", args: ["-e", `for (let i = 0; i < 1100; i++) console.log("line " + i)`] },
  ])
  processes.start()
  await until(
    () => processes.list()[0]!.status,
    (status) => status === "exited",
    "the exit",
  )
  const { lines } = processes.list()[0]!
  expect(lines).toHaveLength(1000)
  expect(lines[0]).toBe("line 100")
  expect(lines.at(-1)).toBe("line 1099")
})

test("a missing command fails with its message and status failed, and restart tries again", async () => {
  const { processes, printed, events } = runner([{ name: "gone", command: "hamur-no-such-command-870", args: [] }])
  processes.start()
  await until(
    () => processes.list()[0]!.status,
    (status) => status === "failed",
    "the failure",
  )
  expect(printed.find((line) => line.startsWith("error dev process gone could not start: "))).toBeDefined()
  expect(events).toContainEqual({ name: "gone", status: "failed" })
  expect(await processes.restart("gone")).toBe(true)
  await until(
    () => printed.filter((line) => line.startsWith("error dev process gone")).length,
    (count) => count === 2,
    "the second failure",
  )
  expect(processes.list()[0]!.status).toBe("failed")
  expect(await processes.restart("other")).toBe(false)
  expect(await processes.kill("__proto__")).toBe(false)
})

test("concurrent restarts leave one child; kill stops it with SIGKILL after the grace when SIGTERM is ignored; close spawns nothing again", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-processes-"))
  roots.push(root)
  const pids = join(root, "pids")
  const script = `require("node:fs").appendFileSync(${JSON.stringify(pids)}, process.pid + "\\n"); process.on("SIGTERM", () => {}); console.log("up"); setInterval(() => {}, 1000);`
  const { processes, events } = runner([{ name: "stubborn", args: ["-e", script] }], 300)
  processes.start()
  const read = async () => (await readFile(pids, "utf8").catch(() => "")).split("\n").filter(Boolean).map(Number)
  const first = await until(read, (list) => list.length === 1, "the first pid")
  await Promise.all([processes.restart("stubborn"), processes.restart("stubborn"), processes.restart("stubborn")])
  expect(events.filter((event) => event.status === "running")).toHaveLength(4)
  expect(events.filter((event) => event.status === "exited")).toHaveLength(3)
  expect(alive(first[0]!)).toBe(false)
  // A child killed while it starts never writes its pid, so only the newest one is waited for.
  const started = await until(read, (list) => list.length > 1 && alive(list.at(-1)!), "the newest child")
  await Bun.sleep(300)
  expect((await read()).filter(alive)).toEqual([started.at(-1)!])
  expect(processes.list()[0]!.status).toBe("running")
  expect(await processes.kill("stubborn")).toBe(true)
  expect(alive(started.at(-1)!)).toBe(false)
  expect(processes.list()[0]!.status).toBe("exited")
  const count = (await read()).length
  expect(await processes.restart("stubborn")).toBe(true)
  const restarted = await until(read, (list) => list.length === count + 1, "the restart after kill")
  await processes.close()
  expect(alive(restarted.at(-1)!)).toBe(false)
  expect(await processes.restart("stubborn")).toBe(true)
  await Bun.sleep(300)
  expect((await read()).length).toBe(count + 1)
  expect(processes.list()[0]!.status).toBe("exited")
})

test("restart and kill before start do nothing, so start leaves exactly one child", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-processes-"))
  roots.push(root)
  const pids = join(root, "pids")
  const script = `require("node:fs").appendFileSync(${JSON.stringify(pids)}, process.pid + "\\n"); setInterval(() => {}, 1000);`
  const { processes, events } = runner([{ name: "early", args: ["-e", script] }])
  expect(await processes.restart("early")).toBe(true)
  expect(await processes.kill("early")).toBe(true)
  expect(events).toEqual([])
  processes.start()
  const read = async () => (await readFile(pids, "utf8").catch(() => "")).split("\n").filter(Boolean).map(Number)
  const [pid] = await until(read, (list) => list.length === 1, "the child")
  await Bun.sleep(300)
  expect(await read()).toEqual([pid!])
  expect(events.filter((event) => event.status === "running")).toHaveLength(1)
  await processes.kill("early")
  expect(alive(pid!)).toBe(false)
})

test.skipIf(process.platform === "win32")(
  "kill and restart reach a grandchild of sh -c, even one that ignores SIGTERM (skipped on Windows: the shell is sh and echo $! is not a Windows pid)",
  async () => {
    const shell = `trap "" TERM; sleep 30 & echo "grandchild $!"; wait`
    const { processes } = runner([{ name: "shell", command: "sh", args: ["-c", shell] }], 300)
    processes.start()
    const grandchild = async () =>
      Number(
        (await until(
          () => processes.list()[0]!.lines.findLast((line) => line.startsWith("grandchild ")),
          (line) => line !== undefined,
          "the grandchild",
        ))!.split(" ")[1],
      )
    const first = await grandchild()
    expect(alive(first)).toBe(true)
    const lines = processes.list()[0]!.lines.length
    expect(await processes.restart("shell")).toBe(true)
    await until(
      async () => alive(first),
      (live) => !live,
      "the first grandchild to end",
    )
    const second = Number(
      (await until(
        () =>
          processes
            .list()[0]!
            .lines.slice(lines)
            .find((line) => line.startsWith("grandchild ")),
        (line) => line !== undefined,
        "the second grandchild",
      ))!.split(" ")[1],
    )
    expect(second).not.toBe(first)
    expect(await processes.kill("shell")).toBe(true)
    await until(
      async () => alive(second),
      (live) => !live,
      "the second grandchild to end",
    )
    expect(processes.list()[0]!.status).toBe("exited")
  },
)
