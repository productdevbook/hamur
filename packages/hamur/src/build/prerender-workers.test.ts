import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, sep } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { HamurConfig } from "../config/types.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { prerenderWorkers } from "./prerender.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function app(files: Record<string, string>, config: string) {
  const created = await createApp(files, config)
  apps.push(created)
  return created
}

async function quietBuild(root: string, overrides: HamurConfig = {}): Promise<number> {
  const { warn, error } = console
  console.warn = () => {}
  console.error = () => {}
  const start = performance.now()
  try {
    await build(await createContext({ rootDir: root, overrides }))
    return performance.now() - start
  } finally {
    console.warn = warn
    console.error = error
  }
}

async function publicFiles(root: string): Promise<Map<string, string>> {
  const dir = join(root, ".output/public")
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const files = new Map<string, string>()
  for (const entry of entries.map((found) => join(found.parentPath, found.name)).sort()) {
    files.set(relative(dir, entry).split(sep).join("/"), Buffer.from(await Bun.file(entry).bytes()).toString("base64"))
  }
  return files
}

const PAGES = 500

test('prerender.workers "auto" leaves one core to the main thread and is at least 1', () => {
  expect(prerenderWorkers(3)).toBe(3)
  expect(prerenderWorkers("auto")).toBe(Math.max(1, navigator.hardwareConcurrency - 1))
})

test("500 crawled pages and a binary answer built with workers: 4 write the .output/public of workers: 1, byte for byte", async () => {
  const { root } = await app(
    {
      "app/pages/index.ts": `export default () => '<h1>home</h1><a href="/p/0">0</a><a href="/data.bin">bin</a>';`,
      "app/pages/p/[id].ts": `export default ({ id }) => {
  const n = Number(id);
  const links = Array.from({ length: 10 }, (_, i) => n * 10 + i + 1).filter((m) => m < ${PAGES}).map((m) => \`<a href="/p/\${m}">\${m}</a>\`).join("");
  return \`<h1>Page \${n}</h1>\${links}\`;
};`,
      "/data.bin": `export default (event) => { event.response.headers.set("content-type", "application/octet-stream"); return new Uint8Array([0, 255, 1, 254, 128]); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
  )
  const one = await quietBuild(root)
  const single = await publicFiles(root)
  const four = await quietBuild(root, { prerender: { workers: 4 } })
  const several = await publicFiles(root)
  console.log(`${PAGES} pages: ${Math.round(one)} ms with 1 worker, ${Math.round(four)} ms with 4`)
  expect([...single.keys()].filter((name) => /^p\/\d+\/index\.html$/.test(name)).length).toBe(PAGES)
  expect(single.get("data.bin")).toBe(Buffer.from([0, 255, 1, 254, 128]).toString("base64"))
  expect([...several.keys()]).toEqual([...single.keys()])
  expect(several).toEqual(single)
}, 600_000)

test("a page error in a worker fails the build with the page path, as with one worker", async () => {
  const { root } = await app(
    {
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "app/pages/broken.ts": `export default () => { throw new Error("broken"); };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/about", "/broken", "/missing"], workers: 2 } }));`,
  )
  await expect(quietBuild(root)).rejects.toThrow("Prerender failed for 2 routes:\n  /broken: 500\n  /missing: 404")
}, 180_000)

test("a worker that dies fails the build naming the path it held", async () => {
  const { root } = await app(
    {
      "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
      "app/pages/die.ts": `export default () => { if (!Bun.isMainThread) process.exit(3); return "<h1>alive</h1>"; };`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/about", "/die"], workers: 2, concurrency: 1 } }));`,
  )
  await expect(quietBuild(root)).rejects.toThrow(/^Prerender worker [12] exited with code 3 while rendering \/die$/)
}, 180_000)

test("a server plugin starts once per worker, and once with one worker", async () => {
  const logs = await mkdtemp(join(tmpdir(), "hamur-c758-"))
  const routes = ["a", "b", "c", "d", "e", "f"]
  const starts = async (workers: number) => {
    const log = join(logs, `starts-${workers}.log`)
    const { root } = await app(
      {
        ...Object.fromEntries(
          routes.map((name) => [`app/pages/${name}.ts`, `export default () => "<h1>${name}</h1>";`]),
        ),
        "plugin count": `import { appendFileSync } from "node:fs";\nexport default () => { appendFileSync(${JSON.stringify(log)}, "start\\n"); };`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ${JSON.stringify(routes.map((name) => `/${name}`))}, workers: ${workers}, concurrency: 1 } }));`,
    )
    await quietBuild(root)
    return (await Bun.file(log).text()).trim().split("\n").length
  }
  try {
    expect(await starts(3)).toBe(3)
    expect(await starts(1)).toBe(1)
  } finally {
    await rm(logs, { recursive: true, force: true })
  }
}, 300_000)

test('under server.csp.mode "nonce" the redirect component and 404.html keep their bodies, with one worker and with two', async () => {
  for (const workers of [1, 2]) {
    const { root } = await app(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
        "app/redirect.ts": `export default ({ from, to }) => '<meta http-equiv="refresh" content="0; url=' + to + '"><p id="r">' + from + " " + to + "</p>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", server: { csp: { mode: "nonce" } }, routeRules: { "/old": { redirect: { to: "/about", status: 301 } } }, prerender: { routes: ["/old"], failOnError: false, workers: ${workers} } }));`,
    )
    await quietBuild(root)
    const out = (path: string) => Bun.file(join(root, ".output/public", path))
    expect(await out("old/index.html").text(), `workers: ${workers}`).toContain('<p id="r">/old /about</p>')
    expect((await out("404.html").text()).length, `workers: ${workers}`).toBeGreaterThan(0)
  }
}, 300_000)
