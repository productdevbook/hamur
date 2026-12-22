import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { cliEnv } from "./utils/cli-env.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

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

test("in hamur dev a handler that lists a page's params has no address and no id in a script, and a guarded page's params no file", async () => {
  const page = (list: string) => `import { ${list} } from "#server";
export const meta = { dynamicParams: false };
export const entries = ${list};
export default (params) => "item " + params.id;`
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/pages/open/[id].ts": page("listOpen"),
      "app/pages/guarded/[id].ts": page("listGuarded"),
      "app/pages/broken/[id].ts": page("listBroken"),
      "app/pages/literal/[id].ts": `  /* the paths */ export const entries = [{ id: "literal-param" }] as const
export default () => "literal-page-marker";`,
      "server/lists.ts": `import { defineHandler } from "hamur/server";
export const listOpen = defineHandler({ method: "GET", handler: () => [{ id: "a" }] });
export const listGuarded = defineHandler({ method: "GET", handler: () => [{ id: "guarded-param" }] });
export const listBroken = defineHandler({ method: "GET", handler: () => { throw new Error("private detail"); } });`,
      "server/index.ts": `export { listBroken, listGuarded, listOpen } from "./lists.ts";`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({ framework: "fake", routeRules: { "/guarded/**": { basicAuth: { username: "admin", password: "a-literal-password" } } } }));`,
  )
  apps.push(app)
  const origin = await startDev(app.root)
  const html = { headers: { accept: "text/html" } }
  const listed = await fetch(`${origin}/open/a`, html)
  expect(listed.status).toBe(200)
  const text = await listed.text()
  expect(text).toContain("item a")
  expect((await fetch(`${origin}/open/zzz`, html)).status).toBe(404)

  const ids = ["listOpen", "listGuarded", "listBroken"].map((name) =>
    new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16),
  )
  for (const id of ids)
    expect((await fetch(`${origin}/_hamur/fn/${id}`, { headers: { accept: "application/json" } })).status).toBe(404)
  const scripts = [...text.matchAll(/(?:src|href)="([^"]+\.m?js[^"]*)"/g)].map((found) => found[1]!)
  expect(scripts.length).toBeGreaterThan(0)
  for (const script of scripts) {
    const code = await (await fetch(new URL(script, origin))).text()
    for (const id of ids) expect(code).not.toContain(id)
    expect(code).not.toContain("guarded-param")
  }

  const literal = await (await fetch(`${origin}/literal/other`, html)).text()
  const sent: string[] = [literal]
  for (const [, script] of literal.matchAll(/(?:src|href)="([^"]+\.m?js[^"]*)"/g)) {
    const code = await (await fetch(new URL(script!, origin))).text()
    sent.push(code)
    const map = code.match(/sourceMappingURL=(?!data:)(\S+)/)?.[1]
    if (map) sent.push(await (await fetch(new URL(map, new URL(script!, origin)))).text())
    for (const [, inline] of code.matchAll(/sourceMappingURL=data:application\/json[^,]*,([A-Za-z0-9+/=]+)/g))
      sent.push(atob(inline!))
  }
  expect(sent.slice(1).join("\n")).toContain("literal-page-marker")
  expect(sent.filter((text) => text.includes("literal-param"))).toEqual([])

  const params = (name: string) => fetch(`${origin}/_hamur/params/dev/${name}.json`)
  expect(await (await params("open-id")).json()).toEqual({ names: ["id"], sets: [["a"]] })
  expect(await (await params("guarded-id")).text()).not.toContain("guarded-param")
  const broken = await params("broken-id")
  expect([broken.status, await broken.text()]).toEqual([
    500,
    "The param sets of the page could not be read; the log has the error.",
  ])
}, 90_000)
