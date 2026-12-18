import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages, writeDoorFiles } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) await stopProcess(proc)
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

const events = (names: string[]) =>
  `import { defineAppEvents } from "hamur/server";\nconst schema = { "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) } };\nexport default defineAppEvents({ ${names.map((name) => `"${name}": schema`).join(", ")} });\n`

test("hamur dev reads a module's addAppEvents file again when it is saved: a listener of the event it gains runs", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-app-events-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  const file = join(root, "shop/events.ts")
  await mkdir(join(root, "shop"), { recursive: true })
  await writeFile(file, events(["shop.shipped"]))
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { addAppEvents, defineModule } from "hamur/kit";\nimport { defineConfig } from ${DEFINE_CONFIG}\nconst shop = defineModule({ meta: { name: "shop" }, setup() { addAppEvents(${JSON.stringify(file)}) } });\nexport default defineConfig(() => ({ framework: "html", use: [shop()] }));\n`,
  )
  await writeDoorFiles(root, {
    "/api/cancel": `import { emitAppEvent } from "hamur/server";\nexport default async () => {\n  await emitAppEvent("shop.cancelled" as never, { orderId: "o1" } as never);\n  return { seen: (globalThis as { cancelled?: unknown }).cancelled ?? null };\n};\n`,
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
  await mkdir(join(root, "server/listeners"), { recursive: true })
  await writeFile(
    join(root, "server/listeners/cancel.ts"),
    `import { defineListener } from "hamur/server";\nexport default defineListener({ on: "shop.cancelled", run: (payload) => { (globalThis as { cancelled?: unknown }).cancelled = payload } });\n`,
  )
  await until(
    async () => text,
    (seen) => seen.includes('"shop.cancelled" is not an app event'),
    "the listener of an undeclared event to fail the rescan",
    output,
  )
  await writeFile(file, events(["shop.shipped", "shop.cancelled"]))
  const answer = await until(
    async () => (await fetch(`${base}/api/cancel`)).json(),
    (body) => JSON.stringify(body) === JSON.stringify({ seen: { orderId: "o1" } }),
    "the listener of the event the module file gained",
    output,
  )
  expect(answer).toEqual({ seen: { orderId: "o1" } })
}, 90_000)
