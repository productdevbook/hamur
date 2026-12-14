import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext, rescanSources } from "./context.ts"

const apps: FakeApp[] = []
const procs: Bun.Subprocess[] = []
afterEach(async () => {
  for (const proc of procs.splice(0)) proc.kill()
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGES = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/bare.ts": `export const meta = { layout: false }; export default () => "<h1>bare</h1>";`,
  "app/layouts/default.ts": `export default () => "<div>LAYOUT</div>";`,
}

async function app(files: Record<string, string>) {
  const created = await createApp({ ...PAGES, ...files })
  apps.push(created)
  return created
}

async function listen(app: FakeApp) {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop(true)
  const proc = Bun.spawn([process.execPath, join(app.root, ".output/server/index.mjs")], {
    cwd: app.root,
    env: { ...process.env, PORT: String(port) },
    stdout: "ignore",
    stderr: "pipe",
  })
  procs.push(proc)
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${port}/`)
      return `http://localhost:${port}`
    } catch {
      await Bun.sleep(50)
    }
  }
  throw new Error(`server did not start: ${await new Response(proc.stderr).text()}`)
}

test("app/app.<ext> renders as the outermost tree entry, with and without a layout, and its chunk is preloaded", async () => {
  const root = await app({ "app/app.ts": `export default () => "<div class=root>ROOT</div>";` })
  const hamur = await createContext({ rootDir: root.root })
  expect(hamur.appRoot).toBe(join(root.root, "app/app.ts"))
  await build(hamur)
  expect(hamur.manifest.root?.js.length).toBe(1)

  const base = await listen(root)
  const home = await (await fetch(`${base}/`)).text()
  expect(home).toContain('<div id="__hamur"><div class=root>ROOT</div><div>LAYOUT</div><h1>home</h1></div>')
  expect(home).toContain(`<link rel="modulepreload" href="${hamur.manifest.root!.js[0]}" fetchpriority="low">`)
  expect(await (await fetch(`${base}/bare`)).text()).toContain(
    '<div id="__hamur"><div class=root>ROOT</div><h1>bare</h1></div>',
  )
})

test("without app/app.<ext> the entries, the manifest and the tree are as before", async () => {
  const plain = await app({})
  const hamur = await createContext({ rootDir: plain.root })
  expect(hamur.appRoot).toBeUndefined()
  for (const target of ["client", "server"] as const) {
    expect(await hamur.vfs.source(`#hamur/${target}-entry`, target)).not.toContain("appRoot")
  }
  await build(hamur)
  expect(Object.hasOwn(hamur.manifest, "root")).toBe(false)
  const base = await listen(plain)
  expect(await (await fetch(`${base}/`)).text()).toContain('<div id="__hamur"><div>LAYOUT</div><h1>home</h1></div>')
})

test("a rescan finds an app root added or removed", async () => {
  const plain = await app({})
  const hamur = await createContext({ rootDir: plain.root })
  await plain.write("app/app.ts", `export default () => "ROOT";`)
  await rescanSources(hamur)
  expect(hamur.appRoot).toBe(join(plain.root, "app/app.ts"))
  expect(await hamur.vfs.source("#hamur/app-root", "client")).toBe(
    `export default () => import(${JSON.stringify(hamur.appRoot)});\n`,
  )
  expect(await hamur.vfs.source("#hamur/client-entry", "client")).toContain(`import appRoot from "#hamur/app-root";`)
  await Bun.file(join(plain.root, "app/app.ts")).delete()
  await rescanSources(hamur)
  expect(hamur.appRoot).toBeUndefined()
  expect(await hamur.vfs.source("#hamur/app-root", "client")).toBe("export default undefined;\n")
})
