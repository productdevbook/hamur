import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../../tests/utils/app.ts"
import { run } from "../index.ts"
import { failureText } from "../output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

let app: FakeApp
let server: ReturnType<typeof Bun.serve>
let seen: { path: string; warm: string | null; accept: string | null }[] = []
const origin = () => `http://localhost:${server.port}`

beforeAll(async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  await mkdir(join(app.root, ".output"), { recursive: true })
  await writeFile(
    join(app.root, ".output/hamur.json"),
    JSON.stringify({ preset: "bun", prerendered: ["/", "/about"], isr: ["/news"], cached: ["/api/list", "/news"] }),
  )
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const path = new URL(request.url).pathname
      seen.push({ path, warm: request.headers.get("x-hamur-warm"), accept: request.headers.get("accept") })
      return new Response(path, { status: path === "/boom" ? 500 : 200 })
    },
  })
})
afterAll(async () => {
  void server.stop(true)
  await app.cleanup()
})

async function warm(...args: string[]) {
  seen = []
  const lines: string[] = []
  const errors: string[] = []
  const code = await run(["warm", ...args], {
    out: (line) => void lines.push(line),
    err: (line) => void errors.push(line),
  })
  return { code, lines, errors }
}

test("requests every listed path once with the warm header and prints a summary", async () => {
  const r = await warm(origin(), app.root)
  expect(r.code).toBe(0)
  expect(seen.map((entry) => entry.path).sort()).toEqual(["/", "/about", "/api/list", "/news"])
  expect(seen.every((entry) => entry.warm === "1" && entry.accept === "text/html")).toBe(true)
  expect(r.lines.filter((line) => /^200 \d+ ms \//.test(line))).toHaveLength(4)
  expect(r.lines.at(-1)).toMatch(/^Warmed 4 paths in \d+\.\d s, 0 failed$/)
})

test("--routes replaces the list, skipping blank and comment lines", async () => {
  const file = join(app.root, "routes.txt")
  await writeFile(file, "# list\n/boom\n\n/ok\n")
  const r = await warm(origin(), app.root, "--routes", file)
  expect(seen.map((entry) => entry.path).sort()).toEqual(["/boom", "/ok"])
  expect(r.code).toBe(1)
  expect(r.lines).toContainEqual(expect.stringMatching(/^500 \d+ ms \/boom$/))
  expect(r.lines.at(-1)).toMatch(/^Warmed 2 paths in \d+\.\d s, 1 failed$/)
})

test("a request that fails exits 1", async () => {
  const file = join(app.root, "down.txt")
  await writeFile(file, "/a\n")
  const r = await warm("http://localhost:1", app.root, "--routes", file)
  expect(r.code).toBe(1)
  expect(r.lines[0]).toMatch(/^ERR \d+ ms \/a /)
  expect(r.lines.at(-1)).toMatch(/1 failed$/)
})

test("--concurrency bounds the requests in flight", async () => {
  let active = 0
  let peak = 0
  const slow = Bun.serve({
    port: 0,
    async fetch() {
      peak = Math.max(peak, ++active)
      await Bun.sleep(30)
      active--
      return new Response("ok")
    },
  })
  try {
    const file = join(app.root, "many.txt")
    await writeFile(file, Array.from({ length: 6 }, (_, index) => `/p${index}`).join("\n"))
    const r = await warm(`http://localhost:${slow.port}`, app.root, "--routes", file, "--concurrency", "2")
    expect(r.code).toBe(0)
    expect(peak).toBe(2)
  } finally {
    void slow.stop(true)
  }
})

test("bad input is reported", async () => {
  expect((await warm("example.com", app.root)).errors[0]).toBe(
    `${failureText("HAMUR_E0107", "hamur warm needs an origin such as https://example.com (got example.com)")}`,
  )
  expect((await warm("https://example.com/app", app.root)).code).toBe(2)
  expect((await warm(origin(), app.root, "--concurrency", "0")).errors[0]).toBe(
    `${failureText("HAMUR_E0108", "--concurrency must be a positive integer (got 0)")}`,
  )
})

test("without a build it says so", async () => {
  const bare = await createApp(
    { "app/pages/index.ts": `export default () => "x";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  try {
    expect((await warm(origin(), bare.root)).errors[0]).toBe(`${failureText("HAMUR_E0111", "Run hamur build first")}`)
  } finally {
    await bare.cleanup()
  }
})
