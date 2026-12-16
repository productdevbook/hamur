import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const NOTICE =
  "server.http2 and server.http3 apply to the built server; hamur dev serves HTTP/1.1 (try them with hamur preview and devServer.https)"
const FILES = {
  "app/pages/index.ts": `export default () => "home";`,
  "/api/ping": `export default () => ({ ok: true });`,
}

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function appWith(server: string): Promise<FakeApp> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", server: ${server} }));`,
  )
  apps.push(app)
  return app
}

function run(args: string[], root: string) {
  const child = Bun.spawn([process.execPath, CLI, ...args], {
    cwd: root,
    env: { ...process.env, NO_COLOR: "1", HAMUR_HTTP2: "", HAMUR_HTTP3: "", HAMUR_SSL_KEY: "", HAMUR_SSL_CERT: "" },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  let log = ""
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  }
  stops.push(async () => {
    await stopProcess(child)
  })
  return { child, log: () => log }
}

async function until(check: () => boolean, what: () => string): Promise<void> {
  const deadline = Date.now() + 60_000
  while (!check()) {
    if (Date.now() > deadline) throw new Error(what())
    await Bun.sleep(50)
  }
}

for (const [name, server, notice] of [
  ["server.http2", "{ http2: true }", true],
  ["server.http3", "{ http3: true }", true],
  ["neither", "{ http2: false }", false],
] as const) {
  test(`hamur dev with ${name} ${notice ? "says once that it serves HTTP/1.1" : "says nothing"} and serves HTTP/1.1`, async () => {
    const app = await appWith(server)
    const dev = run(["dev", app.root, "--port", "0"], app.root)
    await until(
      () => /Local: \S+\n/.test(dev.log()),
      () => `the dev server did not start:\n${dev.log()}`,
    )
    if (notice)
      await until(
        () => dev.log().includes(NOTICE),
        () => `no notice:\n${dev.log()}`,
      )
    await Bun.sleep(500)
    expect(dev.log().split(NOTICE).length - 1).toBe(notice ? 1 : 0)
    const origin = dev.log().match(/Local: (\S+?)\/?\n/)![1]!
    expect(origin.startsWith("http://")).toBe(true)
    expect((await fetch(`${origin}/api/ping`)).status).toBe(200)
  }, 120_000)
}

test("hamur preview of a bun build with server.http3 stops with HAMUR_E2084 until devServer.https is set, then sends alt-svc", async () => {
  const app = await appWith("{ http3: true }")
  const built = run(["build", app.root], app.root)
  expect(await built.child.exited, built.log()).toBe(0)

  const refused = run(["preview", app.root, "--port", "0", "--host", "127.0.0.1"], app.root)
  expect(await refused.child.exited).not.toBe(0)
  expect(refused.log()).toContain("HAMUR_E2084 HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT")

  await app.write(
    "hamur.config.ts",
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", server: { http3: true }, devServer: { https: true } }));`,
  )
  const served = run(["preview", app.root, "--port", "0", "--host", "127.0.0.1"], app.root)
  await until(
    () => /Local: https:\/\/\S+\n/.test(served.log()),
    () => `preview did not start over https:\n${served.log()}`,
  )
  const url = served.log().match(/Local: (https:\/\/\S+)\n/)![1]!
  const response = await fetch(new URL("/api/ping", url), { tls: { rejectUnauthorized: false } })
  expect(response.status).toBe(200)
  expect(response.headers.get("alt-svc")).toBe(`h3=":${new URL(url).port}"; ma=86400`)
}, 240_000)
