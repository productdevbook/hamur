import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const BROWSER = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

const FILES: Record<string, string> = {
  "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
  "app/pages/index.ts": `export default (): string => "<main><h1>home</h1></main>";\n`,
  "app/pages/[type]/index.ts": [
    `import type { PageMeta } from "hamur/app";`,
    `export const meta = { validate: (route) => ["movie", "tv"].includes(String(route.params.type)) } satisfies PageMeta;`,
    `export default (): string => "<main><h1>type page</h1></main>";`,
    ``,
  ].join("\n"),
  "server/proxy.ts": [
    `import { defineHandler } from "hamur/server";`,
    `export const apiIndex = defineHandler({ route: "/api", method: "GET", raw: true, handler: () => new Response("Hamur API", { headers: { "content-type": "text/plain; charset=utf-8" } }) });`,
    ``,
  ].join("\n"),
  "server/index.ts": [
    `import { defineServer } from "hamur/server";`,
    `export { apiIndex } from "./proxy.ts";`,
    `export default defineServer({});`,
    ``,
  ].join("\n"),
}

async function app(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-route-over-page-"))
  roots.push(root)
  for (const [file, content] of Object.entries(FILES)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await linkPackages(root)
  return root
}

async function expectServerRouteWins(get: (path: string, headers: Record<string, string>) => Promise<Response>) {
  for (const accept of [BROWSER, "text/html", "*/*", "application/json"]) {
    const api = await get("/api", { accept })
    expect([accept, api.status, await api.text()]).toEqual([accept, 200, "Hamur API"])
    expect(api.headers.get("vary")?.toLowerCase().includes("accept") ?? false).toBe(false)
  }
  const movie = await get("/movie", { accept: BROWSER })
  expect([movie.status, await movie.text()]).toEqual([200, expect.stringContaining("type page")])
  expect((await get("/nope", { accept: BROWSER })).status).toBe(404)
}

test("a static server route /api answers a browser GET that the dynamic page /:type also matches, in the built handler", async () => {
  const root = await app()
  const hamur = await createContext({ rootDir: root, dev: false })
  await build(hamur)
  await hamur.hooks.callHook("close")
  const mod = await import(join(root, ".output/server/index.mjs"))
  await expectServerRouteWins((path, headers) =>
    mod.default.fetch(new Request(new URL(path, "http://localhost"), { headers })),
  )
}, 90_000)

test("the same answers in hamur dev", async () => {
  const root = await app()
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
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
  const end = Date.now() + 30_000
  while (!output.includes("Local:") && Date.now() < end) await Bun.sleep(100)
  if (!output.includes("Local:")) throw new Error(`the dev server did not start:\n${output}`)
  await expectServerRouteWins((path, headers) => fetch(`${base}${path}`, { headers }))
}, 90_000)
