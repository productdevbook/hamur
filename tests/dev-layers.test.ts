import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { replaceFile } from "../packages/hamur/src/server/storage/replace-file.ts"
import { doorFiles, linkPackages, writeDoorFiles } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let dir: string
let base: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let origin: string
let output = ""

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 20_000): Promise<T> {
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

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

const route = (value: string) => `export default () => ({ layer: "${value}" });\n`

const layerPage = (text: string) =>
  `export default function FromLayer(): string {\n  return "<main><h1>${text}</h1></main>";\n}\n`

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-dev-layers-"))
  const app = join(dir, "app")
  base = join(dir, "base")
  await cp(join(import.meta.dir, "fixtures/dev-server"), app, { recursive: true })
  await writeFile(
    join(app, "hamur.config.ts"),
    `import { fs } from "hamur/storage";\nimport base from "../base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [base()], storage: { files: fs({ base: ".data" }) } }));\n`,
  )
  await writeDoorFiles(app, {
    "POST /api/store": `import { useStorage } from "hamur/server";\n\nexport default async () => {\n  await useStorage("files").setItem("probe", { cwd: process.cwd() });\n  return { ok: true };\n};\n`,
  })
  await mkdir(base, { recursive: true })
  await writeFile(
    join(base, "hamur.config.ts"),
    'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n',
  )
  await writeDoorFiles(base, { "/api/layer": route("layer-1") })
  await mkdir(join(base, "app/pages"), { recursive: true })
  await writeFile(join(base, "app/pages/from-layer.ts"), layerPage("layer page 1"))
  await linkPackages(dir)
  proc = Bun.spawn([process.execPath, CLI, "dev", app, "--port", "0"], {
    env: cliEnv(),
    cwd: app,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  origin = (await until(
    async () => output.match(/Local: (\S+)\/\n/)?.[1],
    (url) => url !== undefined,
    "the dev server",
  ))!
}, 30_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await rm(dir, { recursive: true, force: true })
})

const status = (path: string) => fetch(`${origin}${path}`).then((response) => response.status)
const json = async (path: string) => (await fetch(`${origin}${path}`)).json()

test("editing a server route in a layer outside the app applies without a restart", async () => {
  expect(await json("/api/layer")).toEqual({ layer: "layer-1" })
  const pid = proc.pid
  await writeFile(
    join(base, "server/handlers/route_api_layer.ts"),
    doorFiles({ "/api/layer": route("layer-2") })["server/handlers/route_api_layer.ts"]!,
  )
  await until(
    () => json("/api/layer"),
    (body) => (body as { layer: string }).layer === "layer-2",
    "the edited layer route",
  )
  expect(proc.pid).toBe(pid)
  expect(proc.exitCode).toBeNull()
}, 30_000)

test("adding and removing a server route in a layer outside the app applies without a restart", async () => {
  const door = await readFile(join(base, "server/index.ts"), "utf8")
  expect(await status("/api/added")).toBe(404)
  await writeDoorFiles(base, { "/api/added": route("added") })
  await until(
    () => status("/api/added"),
    (code) => code === 200,
    "the added layer route",
  )
  await writeFile(join(base, "server/index.ts"), door)
  await rm(join(base, "server/handlers/route_api_added.ts"))
  await until(
    () => status("/api/added"),
    (code) => code === 404,
    "the removed layer route",
  )
  expect(proc.exitCode).toBeNull()
}, 30_000)

test("saving a page in a layer outside the app by write and rename updates the client bundle each time", async () => {
  const file = join(base, "app/pages/from-layer.ts")
  await clientBundle(origin, "layer page 1")
  for (const text of ["layer page 2", "layer page 3"]) {
    await writeFile(`${file}.tmp`, layerPage(text))
    await replaceFile(`${file}.tmp`, file, layerPage(text))
    await clientBundle(origin, text)
    expect(await (await fetch(`${origin}/from-layer`, { headers: { accept: "text/html" } })).text()).toContain(text)
  }
}, 30_000)

test("the client bundle's entry module id names a module the bundle defines", async () => {
  const { source: body } = await clientBundle(origin, "main: ")
  const main = body.match(/\n\s*main: ("[^"]+")/)?.[1]
  expect(main).toBeString()
  expect({ main, defined: body.includes(`\n  ${main}: [`) }).toEqual({ main, defined: true })
})

test("server code runs with the app folder as its cwd: an fs mount with base .data writes under the app", async () => {
  const response = await fetch(`${origin}/api/store`, { method: "POST" })
  expect(await response.json()).toEqual({ ok: true })
  expect(await readdir(join(dir, "app/.data"))).toEqual(["probe.data"])
  expect(await readdir(dir)).not.toContain(".data")
})
