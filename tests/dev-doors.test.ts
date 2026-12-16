import { test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const FIXTURE_LOADS = `export { loadIndex } from "./pages/index.ts";\nexport { loadLogBoom } from "./pages/log-boom.ts";\n`

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const REBUILT = /server rebuilt in \d+ ms/g
const fn = (id: string) => `/_hamur/fn/${new Bun.CryptoHasher("sha256").update(id).digest("hex").slice(0, 16)}`
const definition = (mark: string, route = "/v1/a") =>
  `import { defineHandler } from "hamur/server";\n\nexport const a = defineHandler({ method: "GET", route: ${JSON.stringify(route)}, handler: () => "${mark}" });\nexport const added = defineHandler({ method: "GET", route: "/v1/added", handler: () => "added" });\n`
const inLayer = (mark: string) =>
  `import { defineHandler } from "hamur/server";\n\nexport const shared = defineHandler({ method: "GET", handler: () => "${mark}" });\n`
const step = (name: string, value: string) =>
  `import { defineMiddleware } from "hamur/app";\n\nexport const ${name} = defineMiddleware({ server: ({ event, next }) => { event.response.headers.set("x-step", "${value}"); return next(); } });\n`

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  log: () => string,
  ms = 20_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    last = await read().catch(() => undefined)
    if (last !== undefined && done(last)) return last
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${log()}`)
}

test("one save of a definition, a layer's definition, a door and defineServer serves within one rebuild", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-doors-"))
  const app = join(dir, "app")
  const layer = join(dir, "base")
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  let log = ""
  const write = async (root: string, file: string, content: string) => {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  try {
    await cp(join(import.meta.dir, "fixtures/dev-server"), app, { recursive: true })
    await linkPackages(dir)
    await write(
      app,
      "hamur.config.ts",
      `import base from "../base/hamur.config.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [base()] }));\n`,
    )
    await write(
      app,
      "server/index.ts",
      `export { a } from "./q.ts";\nexport { shared } from "#server/base";\n${FIXTURE_LOADS}`,
    )
    await write(app, "server/q.ts", definition("one"))
    await write(
      app,
      "app/pages/door.ts",
      `import { a, shared } from "#server";\n\nexport default (): string => "<p>" + a.url + shared.url + "</p>";\n`,
    )
    await write(app, "server/step.ts", step("stepA", "first"))
    await write(app, "server/step.ts", step("stepA", "first"))
    await write(
      layer,
      "hamur.config.ts",
      'import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n',
    )
    await write(layer, "server/index.ts", `export { shared } from "./q.ts";\n`)
    await write(layer, "server/q.ts", inLayer("layer-one"))
    child = Bun.spawn([process.execPath, CLI, "dev", app, "--port", "0"], {
      env: cliEnv(),
      cwd: app,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const logged = () => log
    const origin = (await until(
      async () => log.match(/Local: (\S+?)\/?\n/)?.[1],
      (url) => url !== undefined,
      "the dev server",
      logged,
    ))!
    const get = async (path: string) => {
      const response = await fetch(`${origin}${path}`, { headers: { accept: "application/json" } })
      return { status: response.status, text: await response.text(), step: response.headers.get("x-step") }
    }
    const rebuilds = () => [...log.matchAll(REBUILT)].length
    const oneRebuild = async (save: () => Promise<void>, read: () => Promise<boolean>, what: string) => {
      await Bun.sleep(1200)
      const before = rebuilds()
      await save()
      await until(read, (done) => done, what, logged)
      await Bun.sleep(1500)
      if (rebuilds() - before !== 1) throw new Error(`${what}: ${rebuilds() - before} rebuilds\n${log}`)
    }

    await until(
      () => get("/v1/a"),
      (answer) => answer.text.includes("one"),
      "the handler",
      logged,
    )
    await oneRebuild(
      () => write(app, "server/q.ts", definition("two")),
      async () => (await get("/v1/a")).text.includes("two"),
      "a handler body",
    )
    await oneRebuild(
      () => write(app, "server/q.ts", definition("two", "/v2/a")),
      async () => (await get("/v2/a")).status === 200 && (await get("/v1/a")).status === 404,
      "a route literal",
    )
    await oneRebuild(
      () => write(layer, "server/q.ts", inLayer("layer-two")),
      async () => (await get(fn("#server/base#shared"))).text.includes("layer-two"),
      "a layer's definition",
    )
    await oneRebuild(
      () =>
        write(
          app,
          "server/index.ts",
          `export { a, added } from "./q.ts";\nexport { shared } from "#server/base";\n${FIXTURE_LOADS}`,
        ),
      async () => (await get("/v1/added")).text.includes("added"),
      "an added export",
    )
    await oneRebuild(
      () =>
        write(
          app,
          "server/index.ts",
          `import { defineServer } from "hamur/server";\nimport { stepA } from "./step.ts";\n\nexport { a, added } from "./q.ts";\nexport { shared } from "#server/base";\n${FIXTURE_LOADS}export default defineServer({ middleware: [stepA] });\n`,
        ),
      async () => (await get("/v1/added")).step === "first",
      "defineServer",
    )
    await oneRebuild(
      () => write(app, "server/step.ts", step("stepA", "second")),
      async () => (await get("/v1/added")).step === "second",
      "a step defineServer lists",
    )
  } finally {
    if (child) await stopProcess(child)
    await rm(dir, { recursive: true, force: true })
  }
}, 120_000)
