import { afterEach, expect, test } from "bun:test"
import { cp, link, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const MARKER = "dev-handler-marker-7f3a"
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const mock = (answer: string) =>
  `export default (request: Request): Response | undefined => (new URL(request.url).pathname.startsWith("/__mock/skip") ? undefined : new Response("${answer} ${MARKER}"));\n`
const MODULE = `export default defineModule({ meta: { name: "dev-mock" }, setup(options, hamur) { addDevServerHandler({ route: "/__devtools/", handler: () => new Response("module ${MARKER}") }); addWatchFile("./data/watched.json"); } });\n`

async function app(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-handlers-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await Bun.write(join(root, "dev/mock.ts"), mock("config"))
  await Bun.write(join(root, "data/watched.json"), "1")
  await Bun.write(
    join(root, "modules/mock.ts"),
    `import { addDevServerHandler, addWatchFile, defineModule } from "hamur/kit";\n${MODULE}`,
  )
  await writeFile(
    join(root, "hamur.config.ts"),
    `import mock from "./modules/mock.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [mock()], devServer: { handlers: [{ route: "/__mock/", handler: "./dev/mock.ts" }] } }));\n`,
  )
  await linkPackages(root)
  return root
}

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 20_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

test("hamur dev answers a config and a module dev handler before the app, and a watched file restarts it once", async () => {
  const root = await app()
  const port = freePort()
  const base = `http://127.0.0.1:${port}`
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let output = ""

  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    () => output,
    30_000,
  )

  expect(await (await fetch(`${base}/__mock/a`)).text()).toBe(`config ${MARKER}`)
  expect(await (await fetch(`${base}/__devtools/`)).text()).toBe(`module ${MARKER}`)
  expect((await fetch(`${base}/__mock/skip`)).status).toBe(404)
  expect((await fetch(`${base}/__mockery`)).status).toBe(404)
  expect(await (await fetch(`${base}/api/hello`)).json()).toEqual({ hello: "route-1" })
  const foreign = await fetch(`${base}/__mock/a`, { headers: { host: "evil.example" } })
  expect(foreign.status).toBe(403)
  expect(await foreign.text()).not.toContain(MARKER)

  const crossSite = await fetch(`${base}/__mock/a`, {
    method: "POST",
    body: "x",
    headers: { origin: "https://evil.example" },
  })
  expect([crossSite.status, await crossSite.text()]).toEqual([403, "Cross-site request to /__mock/a refused"])
  expect((await fetch(`${base}/__mock/a`, { method: "POST", body: "x", headers: { origin: base } })).status).toBe(200)

  await writeFile(join(root, "data/watched.json"), "2")
  await until(
    async () => output,
    (text) => text.includes("data/watched.json changed; restarting"),
    "the restart",
    () => output,
  )
  await until(
    async () => output.split("Local:").length - 1,
    (count) => count === 2,
    "the second start",
    () => output,
  )
  expect(output.split("data/watched.json changed; restarting").length - 1).toBe(1)
  expect(await (await fetch(`${base}/__mock/a`)).text()).toBe(`config ${MARKER}`)

  await writeFile(join(root, "dev/mock.ts"), mock("edited"))
  await until(
    () => fetch(`${base}/__mock/a`).then((answer) => answer.text()),
    (text) => text.startsWith("edited"),
    "the edited handler",
    () => output,
  )
}, 90_000)

test("hamur build leaves no trace of a dev handler in .output", async () => {
  const root = await app()
  const hamur = await createContext({ rootDir: root, dev: false })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const files = await readdir(join(root, ".output"), { recursive: true, withFileTypes: true })
  let scanned = 0
  for (const file of files) {
    if (!file.isFile()) continue
    const path = join(file.parentPath, file.name)
    const text = await readFile(path, "utf8")
    scanned++
    expect(text.includes(MARKER), `marker in ${path}`).toBe(false)
    expect(text.includes("__mock"), `__mock in ${path}`).toBe(false)
    expect(text.includes("__devtools"), `__devtools in ${path}`).toBe(false)
  }
  expect(scanned).toBeGreaterThan(0)
}, 120_000)

test(
  "a watched file outside the app restarts hamur dev; a sibling in its folder does not",
  () => outsideSave(false),
  90_000,
)

test("a watched file outside the app restarts dev even without an event for its name", () => outsideSave(true), 90_000)

async function outsideSave(alias: boolean) {
  const root = await app()
  const outside = await mkdtemp(join(tmpdir(), "hamur-dev-handlers-outside-"))
  roots.push(outside)
  const watched = join(outside, "watched.txt")
  const save = alias ? join(outside, "alias.txt") : watched
  await writeFile(watched, "1")
  // A directory watch sees a write through a hard link under the link's name only.
  if (alias) await link(watched, save)
  await writeFile(join(outside, "sibling.txt"), "1")
  await Bun.write(
    join(root, "modules/mock.ts"),
    `import { addWatchFile, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "outside" }, setup() { addWatchFile(${JSON.stringify(watched)}); } });\n`,
  )
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    () => output,
    30_000,
  )
  const restarts = () => output.split("\n").filter((line) => line.includes("changed; restarting"))
  await writeFile(join(outside, "sibling.txt"), "2")
  await writeFile(save, "2")
  await until(
    async () => restarts(),
    (lines) => lines.length > 0,
    "the restart",
    () => output,
  )
  expect(restarts()).toHaveLength(1)
  expect(restarts()[0]).toContain("watched.txt")
  expect(restarts().filter((line) => line.includes("sibling.txt"))).toEqual([])
}
