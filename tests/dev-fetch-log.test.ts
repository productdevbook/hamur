import { afterEach, expect, test } from "bun:test"
import { appendFile, cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const roots: string[] = []
const procs: Bun.Subprocess[] = []

afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

async function until<T>(
  read: () => Promise<T>,
  done: (value: T) => boolean,
  what: string,
  output: () => string,
  ms = 20_000,
): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output()}`)
}

const PAGE = `import { loadTwice } from "#server";
import { read } from "hamur/app";
export const reads = { twice: read(loadTwice) };
export default (): string => "<main><h1>Twice</h1></main>";
`

const loadTwice = (url: string) => `import { $fetch, defineHandler } from "hamur/server";
export const loadTwice = defineHandler({
  method: "GET",
  async handler() {
    await $fetch(${JSON.stringify(url)});
    await $fetch(${JSON.stringify(url)});
    return {};
  },
});
`

async function start(options: {
  devServer?: string
  routeRules?: string
  url?: string
  handler?: string
}): Promise<{ base: string; output: () => string }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-dev-fetch-log-"))
  roots.push(root)
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await writeFile(join(root, "app/pages/twice.ts"), PAGE)
  await writeFile(join(root, "server/pages/twice.ts"), loadTwice(options.url ?? "/api/hello"))
  await appendFile(join(root, "server/index.ts"), `export { loadTwice } from "./pages/twice.ts";\n`)
  if (options.handler) {
    await writeFile(join(root, "server/api/fn.ts"), options.handler)
    await appendFile(join(root, "server/index.ts"), `export { apiFn } from "./api/fn.ts";\n`)
  }
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", devServer: ${options.devServer ?? "{}"}, routeRules: ${options.routeRules ?? "{}"} }));\n`,
  )
  await linkPackages(root)
  const port = freePort()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port), "--host", "127.0.0.1"], {
    cwd: root,
    env: process.env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(proc)
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  }
  const output = () => text
  await until(
    async () => text,
    (value) => value.includes("Local:"),
    "the dev server",
    output,
    30_000,
  )
  return { base: `http://127.0.0.1:${port}`, output }
}

const get = (base: string, path: string) =>
  fetch(`${base}${path}`, { headers: { accept: "text/html" } }).then((response) => response.text())

const lines = (output: string) => output.split("\n").map((line) => line.replace(/\x1b\[[0-9;]*m/g, ""))

test("a read that fetches /api/hello twice prints one request line and two indented fetch lines under it", async () => {
  const { base, output } = await start({})
  await get(base, "/twice")
  const printed = await until(
    async () => lines(output()),
    (all) => all.filter((line) => line.includes("↳")).length >= 2,
    "the fetch lines",
    output,
  )
  const at = printed.findIndex((line) => /^\[hamur\] GET \/twice 200 [\d.]+ms$/.test(line))
  expect(at).toBeGreaterThanOrEqual(0)
  expect(printed[at + 1]).toMatch(/^ {2}↳ GET \/api\/hello 200 [\d.]+ms \(in-process\)$/)
  expect(printed[at + 2]).toMatch(/^ {2}↳ GET \/api\/hello 200 [\d.]+ms \(in-process\)$/)
  expect(printed.filter((line) => line.startsWith("[hamur] GET /api/hello"))).toEqual([])
  expect(printed.filter((line) => line.startsWith("[hamur] GET /twice"))).toHaveLength(1)
}, 60_000)

test("logFetches false prints no fetch line", async () => {
  const { base, output } = await start({ devServer: "{ logFetches: false }" })
  await get(base, "/twice")
  await until(
    async () => lines(output()),
    (all) => all.some((line) => line.startsWith("[hamur] GET /twice 200")),
    "the request line",
    output,
  )
  await Bun.sleep(500)
  expect(output()).not.toContain("↳")
}, 60_000)

test("fullUrl prints the whole URL with its query, the default drops the query", async () => {
  const full = await start({ devServer: "{ logFetches: { fullUrl: true } }", url: "/api/hello?x=1" })
  await get(full.base, "/twice")
  await until(
    async () => lines(full.output()),
    (all) => all.some((line) => line.includes("↳")),
    "the fetch line",
    full.output,
  )
  expect(lines(full.output()).find((line) => line.includes("↳"))).toContain(`↳ GET ${full.base}/api/hello?x=1 200`)
  const short = await start({ url: "/api/hello?x=1" })
  await get(short.base, "/twice")
  await until(
    async () => lines(short.output()),
    (all) => all.some((line) => line.includes("↳")),
    "the fetch line",
    short.output,
  )
  expect(lines(short.output()).find((line) => line.includes("↳"))).toMatch(/↳ GET \/api\/hello 200 /)
}, 90_000)

test("a route-rule cache adds cache miss, cache hit and cache stale to the fetch line", async () => {
  const { base, output } = await start({
    routeRules: `{ "/api/hello": { cache: { maxAge: 1, swr: true } } }`,
    devServer: "{}",
  })
  const marked = () => lines(output()).filter((line) => line.includes("↳") && /cache (miss|hit|stale)\)/.test(line))
  await get(base, "/twice")
  await until(
    async () => marked(),
    (all) => all.length >= 2,
    "the first request's fetch lines",
    output,
  )
  await get(base, "/twice")
  await until(
    async () => marked(),
    (all) => all.length >= 4,
    "the second request's fetch lines",
    output,
  )
  await Bun.sleep(1500)
  await get(base, "/twice")
  await until(
    async () => marked(),
    (all) => all.length >= 6,
    "the third request's fetch lines",
    output,
  )
  const states = marked().map((line) => line.match(/cache (miss|hit|stale)\)/)![1])
  expect(states.slice(0, 4)).toEqual(["miss", "hit", "hit", "hit"])
  expect(states[4]).toBe("stale")
}, 90_000)

test("a defineHandler GET cache says cache miss, then cache hit", async () => {
  const handler = `import { defineHandler } from "hamur/server";

export const apiFn = defineHandler({
  route: "/api/fn",
  method: "GET",
  cache: { maxAge: 60 },
  handler() {
    return { n: 1 };
  },
});
`
  const { base, output } = await start({ url: "/api/fn", handler })
  const marked = () => lines(output()).filter((line) => line.includes("↳") && /cache (miss|hit|stale)\)/.test(line))
  await get(base, "/twice")
  await until(
    async () => marked(),
    (all) => all.length >= 2,
    "the first request's fetch lines",
    output,
  )
  await get(base, "/twice")
  await until(
    async () => marked(),
    (all) => all.length >= 4,
    "the second request's fetch lines",
    output,
  )
  expect(marked().map((line) => line.match(/cache (miss|hit|stale)\)/)![1])).toEqual(["miss", "hit", "hit", "hit"])
}, 90_000)
