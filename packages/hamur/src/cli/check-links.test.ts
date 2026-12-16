import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const bin = join(import.meta.dir, "../../bin/hamur.ts")
const apps: FakeApp[] = []

async function hamur(...args: string[]) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code, all: `${stdout}\n${stderr}` }
}

async function app(config: string): Promise<FakeApp> {
  const created = await createApp(
    {
      "app/pages/index.ts": `export default () => '<a href="/a">a</a>';`,
      "app/pages/a.ts": `export default () => '<a href="/missing">gone</a>';`,
    },
    config,
  )
  apps.push(created)
  return created
}

afterAll(() => Promise.all(apps.map((created) => created.cleanup())))

let failing: FakeApp
let built: Awaited<ReturnType<typeof hamur>>

beforeAll(async () => {
  failing = await app(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  built = await hamur("build", failing.root, "--check-links")
}, 120_000)

test("hamur build --check-links reports a broken link in the core's format and fails under prerender.failOnError", () => {
  expect(built.code).toBe(1)
  expect(built.all).toContain("link checker: 1 finding on 1 page")
  expect(built.all).toContain("error    broken            link to /missing answers 404")
  expect(built.all).toContain("HAMUR_E1436 link checker found 1 error (prerender.failOnError)")
})

test("the check pass writes no page into .output/public", async () => {
  const files = await readdir(join(failing.root, ".output/public"), { recursive: true }).catch(() => [] as string[])
  expect(files.map(String).filter((name) => name.endsWith(".html"))).toEqual([])
})

test("prerender.failOnError: false reports the finding and exits 0", async () => {
  const lenient = await app(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { failOnError: false } }));`,
  )
  const r = await hamur("build", lenient.root, "--check-links")
  expect(r.code).toBe(0)
  expect(r.all).toContain("link to /missing answers 404")
}, 120_000)

test("a build without the flag runs no link check", async () => {
  const plain = await app(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  const r = await hamur("build", plain.root)
  expect(r.code).toBe(0)
  expect(r.all).not.toContain("link checker")
}, 120_000)

test("hamur generate refuses --check-links", async () => {
  const r = await hamur("generate", failing.root, "--check-links")
  expect(r.code).toBe(2)
  expect(r.stderr).toContain("--check-links is a hamur build flag; hamur generate checks links while it prerenders")
})
