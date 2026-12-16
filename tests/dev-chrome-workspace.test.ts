import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const WELL_KNOWN = "/.well-known/appspecific/com.chrome.devtools.json"
const dirs: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function scratch(config: string, layer = false): Promise<{ dir: string; app: string }> {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "hamur-dev-chrome-")))
  dirs.push(dir)
  const app = layer ? join(dir, "app") : dir
  await cp(join(import.meta.dir, "fixtures/dev-server"), app, { recursive: true })
  if (layer) {
    await mkdir(join(dir, "base"), { recursive: true })
    await writeFile(
      join(dir, "base/hamur.config.ts"),
      'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n',
    )
  }
  await writeFile(join(app, "hamur.config.ts"), config)
  await linkPackages(dir)
  return { dir, app }
}

async function start(app: string): Promise<{ origin: string; stop: () => Promise<void> }> {
  const proc = Bun.spawn([process.execPath, CLI, "dev", app, "--port", "0", "--host", "127.0.0.1"], {
    env: cliEnv(),
    cwd: app,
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
  const end = Date.now() + 30_000
  let origin: string | undefined
  while (Date.now() < end && !origin) {
    origin = text.match(/Local: (\S+)\/\n/)?.[1]
    if (!origin) await Bun.sleep(100)
  }
  if (!origin) throw new Error(`The dev server did not start\n${text}`)
  return {
    origin,
    stop: async () => {
      await stopProcess(proc)
    },
  }
}

const config = (devServer: string, extra = "") =>
  `${extra.includes("base()") ? 'import base from "../base/hamur.config.ts";\n' : ""}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: ${devServer}${extra} }));\n`

test("by default the dev server answers the workspace file with the root and a uuid that survives a restart", async () => {
  const { dir, app } = await scratch(config("{}"))
  const first = await start(app)
  const response = await fetch(`${first.origin}${WELL_KNOWN}`)
  expect(response.status).toBe(200)
  const body = (await response.json()) as { workspace: { root: string; uuid: string } }
  expect(body.workspace.root).toBe(dir)
  expect(body.workspace.uuid).toMatch(/^[0-9a-f-]{36}$/)
  await first.stop()
  const second = await start(app)
  expect(await (await fetch(`${second.origin}${WELL_KNOWN}`)).json()).toEqual(body)
  await second.stop()
}, 90_000)

test("chromeWorkspace false answers 404", async () => {
  const { app } = await scratch(config("{ chromeWorkspace: false }"))
  const server = await start(app)
  expect((await fetch(`${server.origin}${WELL_KNOWN}`)).status).toBe(404)
}, 60_000)

test("the root is the common directory when a layer sits outside the app", async () => {
  const { dir, app } = await scratch(config("{}", `, use: [base()]`), true)
  const server = await start(app)
  const body = (await (await fetch(`${server.origin}${WELL_KNOWN}`)).json()) as { workspace: { root: string } }
  expect(body.workspace.root).toBe(dir)
}, 60_000)

test("built output answers 404", async () => {
  const app = await buildFixture("dev-server", { framework: "html" })
  try {
    expect((await app.fetch(WELL_KNOWN)).status).toBe(404)
  } finally {
    await app.close()
  }
}, 60_000)

test("invalid chromeWorkspace is reported", async () => {
  const { validateConfig } = await import("../packages/hamur/src/config/validate.ts")
  expect(validateConfig({ devServer: { chromeWorkspace: 1 } } as never)).toEqual([
    `devServer.chromeWorkspace must be a boolean (got 1)`,
  ])
})
