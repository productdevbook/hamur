import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { TaskRunRecord } from "../packages/hamur/src/kit/index.ts"
import { linkPackages, writeDoorFiles } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, output: () => string) {
  const end = Date.now() + 40_000
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output()}`)
}

const task = (body: string) => `import { defineTask } from "hamur/server";\nexport default defineTask({ ${body} });\n`
const version = (n: number) => `export default () => ({ v: ${n} });\n`

async function start() {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-tasks-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "server/tasks"), { recursive: true })
  await writeFile(
    join(root, "hamur.config.ts"),
    `import devtools from "@hamur/devtools";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [devtools()], tasks: { runOnStart: ["boot"] } }));\n`,
  )
  await writeFile(join(root, "server/tasks/echo.ts"), task("run: (payload: unknown) => payload"))
  await writeFile(join(root, "server/tasks/boot.ts"), task("run: () => 'booted'"))
  await writeFile(join(root, "server/tasks/boom.ts"), task(`run: () => { throw new Error("boom"); }`))
  await writeDoorFiles(root, {
    "/api/ver": version(1),
    "/api/run": `import { runTask } from "hamur/server";\nexport default async () => ({ result: await runTask("echo", { a: 1 }) });\n`,
    "/api/enqueue": `import { enqueue } from "hamur/server";\nexport default async (event: { url: URL }) => {\n  await enqueue("echo", { n: Number(event.url.searchParams.get("n")) }, { delay: Number(event.url.searchParams.get("delay")) });\n  return { queued: true };\n};\n`,
  })
  await linkPackages(root)
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  }
  const output = () => text
  const base = (await until(
    async () => text.match(/Local: (\S+)\/\n/)?.[1],
    (value) => value !== undefined,
    "the dev server",
    output,
  ))!
  const api = `${base}/_hamur/devtools/api/tasks`
  const runs = async () => ((await (await fetch(`${api}/runs`)).json()) as { runs: TaskRunRecord[] }).runs
  const pending = async () => ((await (await fetch(`${api}/pending`)).json()) as { runs: TaskRunRecord[] }).runs
  const cancel = (body: unknown) =>
    fetch(`${api}/cancel`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  return { root, base, api, output, runs, pending, cancel }
}

test("the tasks tab's routes list the runs of the triggers hamur dev can start, pending runs with their start time, and cancel one", async () => {
  const { base, api, output, runs, pending, cancel } = await start()
  await until(
    runs,
    (all) => all.some((run) => run.trigger === "start" && run.status === "done"),
    "the start run",
    output,
  )

  expect(await (await fetch(`${base}/api/run`)).json()).toEqual({ result: { a: 1 } })
  const http = await fetch(`${base}/_hamur/tasks/echo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ payload: { b: 2 } }),
  })
  expect(http.status).toBe(200)
  const failed = await fetch(`${base}/_hamur/tasks/boom`, { method: "POST" })
  expect(failed.ok).toBe(false)
  await fetch(`${base}/api/enqueue?n=1&delay=0`)

  const all = await until(
    runs,
    (list) =>
      ["run", "http", "start", "enqueue"].every((trigger) =>
        list.some((run) => run.trigger === trigger && run.status !== "running" && run.status !== "pending"),
      ),
    "the finished runs",
    output,
  )
  const find = (trigger: string, name: string) => all.find((run) => run.trigger === trigger && run.name === name)!
  expect(find("run", "echo")).toMatchObject({ status: "done", payload: expect.any(String), result: expect.any(String) })
  expect(find("http", "echo")).toMatchObject({ status: "done", payloadSize: expect.any(Number) })
  expect(find("http", "boom")).toMatchObject({ status: "failed", error: { message: "boom" } })
  expect(find("start", "boot")).toMatchObject({ status: "done", result: expect.any(String) })
  expect(find("enqueue", "echo").status).toBe("done")
  expect(all.map((run) => run.createdAt)).toEqual([...all.map((run) => run.createdAt)].sort((a, b) => b - a))

  await fetch(`${base}/api/enqueue?n=2&delay=120`)
  const [waiting] = await until(pending, (list) => list.length === 1, "the delayed run", output)
  expect(waiting).toMatchObject({ name: "echo", trigger: "enqueue", status: "pending" })
  expect(waiting!.startsAt).toBe(waiting!.createdAt + 120_000)

  const noBody = await cancel("[1]")
  expect({ status: noBody.status, body: await noBody.json() }).toEqual({
    status: 400,
    body: { error: "The body must be a JSON object { id }" },
  })
  const missing = await cancel({ id: "nope" })
  expect({ status: missing.status, body: await missing.json() }).toEqual({
    status: 404,
    body: { error: 'No task run "nope"' },
  })
  const settled = find("run", "echo")
  const done = await cancel({ id: settled.id })
  expect({ status: done.status, body: await done.json() }).toEqual({
    status: 409,
    body: { error: `Task run "${settled.id}" is done; only a pending run can be cancelled` },
  })

  expect((await cancel({ id: waiting!.id })).status).toBe(204)
  expect(await pending()).toEqual([])
  const cancelled = (await runs()).find((run) => run.id === waiting!.id)!
  expect(cancelled.status).toBe("cancelled")
  expect(cancelled.startsAt).toBeUndefined()
  const again = await cancel({ id: waiting!.id })
  expect({ status: again.status, body: await again.json() }).toEqual({
    status: 409,
    body: { error: `Task run "${waiting!.id}" is cancelled; only a pending run can be cancelled` },
  })

  const get = await fetch(`${api}/cancel`)
  expect(get.status).toBe(405)
  await get.body?.cancel()
  const cross = await fetch(`${api}/cancel`, {
    method: "POST",
    headers: { origin: "https://evil.example" },
    body: "{}",
  })
  expect(cross.status).toBe(403)
  await cross.body?.cancel()
}, 120_000)

test("a retired generation's pending runs still show, settle and cancel after a hot rebuild", async () => {
  const { root, base, output, runs, pending, cancel } = await start()
  await fetch(`${base}/api/enqueue?n=3&delay=3`)
  await fetch(`${base}/api/enqueue?n=4&delay=120`)
  const held = await until(pending, (list) => list.length === 2, "two delayed runs", output)
  const [soon, late] = held

  await writeDoorFiles(root, { "/api/ver": version(2) })
  await until(
    async () => ((await (await fetch(`${base}/api/ver`)).json()) as { v: number }).v,
    (v) => v === 2,
    "the new generation",
    output,
  )
  expect((await pending()).map((run) => run.id)).toEqual([soon!.id, late!.id])

  const finished = await until(
    runs,
    (list) => list.find((run) => run.id === soon!.id)?.status === "done",
    "the retired generation's run to settle",
    output,
  )
  expect(finished.find((run) => run.id === soon!.id)!.error).toBeUndefined()
  expect((await cancel({ id: late!.id })).status).toBe(204)
  expect((await runs()).find((run) => run.id === late!.id)!.status).toBe("cancelled")
}, 120_000)
