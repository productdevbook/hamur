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

test("hamur dev matches routes on the server: matchRoute answers the app's pages and null for a path without one", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import { matchRoute } from "hamur/app";
export default () => JSON.stringify(["/", "/missing", "/posts/7"].map((path) => matchRoute(path)?.name ?? null));`,
    "app/pages/posts/[id].ts": `export default () => "post";`,
  })
  apps.push(app)
  const origin = await startDev(app.root)
  const html = await (await fetch(origin, { headers: { accept: "text/html" } })).text()
  expect(html).toContain(`["index",null,"posts-id"]`)
}, 90_000)
