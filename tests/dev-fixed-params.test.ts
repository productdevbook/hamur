import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { cliEnv } from "./utils/cli-env.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function startDev(root: string): Promise<string> {
  const child = Bun.spawn([process.execPath, CLI, "dev", root, "--port", "0"], {
    env: cliEnv(),
    cwd: root,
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
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const origin = log.match(/Local: (\S+?)\/?\n/)?.[1]
    if (origin) return origin
    await Bun.sleep(50)
  }
  throw new Error(`the dev server did not start:\n${log}`)
}

test("hamur dev answers 404 for a param that the entries of a dynamicParams = false page do not list, and the browser's params file", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/pages/p/[id].ts": `export default (params) => "item " + params.id;`,
    "app/pages/p/[id].load.ts": `export const entries = () => [{ id: "a" }];
export const dynamicParams = false;`,
  })
  apps.push(app)
  const origin = await startDev(app.root)
  const html = { headers: { accept: "text/html" } }
  const listed = await fetch(`${origin}/p/a`, html)
  expect(listed.status).toBe(200)
  expect(await listed.text()).toContain("item a")
  const unlisted = await fetch(`${origin}/p/zzz`, html)
  expect(unlisted.status).toBe(404)
  expect(await unlisted.text()).not.toContain("item zzz")
  const file = await fetch(`${origin}/_hamur/params/dev/p-id.json`)
  expect(file.headers.get("cache-control")).toBe("no-store")
  expect(await file.json()).toEqual({ names: ["id"], sets: [["a"]] })
}, 90_000)
