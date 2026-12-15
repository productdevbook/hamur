import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { cpus, tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"
import { clientJs, oha, startProcess } from "../bench/lib.ts"
import { loadConfig } from "../packages/hamur/src/config/load.ts"
import { contentType } from "../packages/hamur/src/shared/static.ts"
import { linkPackages } from "../tests/utils/app.ts"
import {
  checkBudget,
  FIXTURES,
  LOAD_FIXTURES,
  NODE_FIXTURES,
  renderReport,
  ROUTES,
  unknownFixture,
  USAGE,
  type BaseInput,
  type Budget,
  type FixtureMetrics,
  type Metrics,
  type Part,
  type Runtime,
  type SizeSet,
  type Timing,
} from "./lib/measurements.ts"

const REPO = join(import.meta.dir, "..")
const TEXT = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/
const IDLE_MS = 1000
const WARMUP_SECONDS = 2
const LOAD_SECONDS = 5
const DEBUG_ID = /(?<=\/\/# debugId=|"debugId":\s*")[0-9A-Fa-f]{32}/g
const COPY_FILTER = /(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/

class UsageError extends Error {}

function parseFlags(args: string[], allowed: string[]): Map<string, string> {
  const flags = new Map<string, string>()
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i]!
    const value = args[i + 1]
    if (!name.startsWith("--") || !allowed.includes(name.slice(2)) || value === undefined) throw new UsageError(USAGE)
    flags.set(name.slice(2), value)
  }
  return flags
}

const need = (flags: Map<string, string>, name: string) =>
  flags.get(name) ??
  (() => {
    throw new UsageError(USAGE)
  })()

function firstLine(text: string): string {
  return (text.split("\n").find((line) => line.trim()) ?? "").trim().slice(0, 300)
}

const hasProc = existsSync("/proc/self/status")

function procKb(pid: number, key: "VmHWM" | "VmRSS"): number | null {
  if (!hasProc) return null
  try {
    const match = new RegExp(`^${key}:\\s+(\\d+) kB`, "m").exec(readFileSync(`/proc/${pid}/status`, "utf8"))
    return match ? Number(match[1]) * 1024 : null
  } catch {
    return null
  }
}

async function filesBelow(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => undefined)
  return (entries ?? [])
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort()
}

async function sourceFiles(dir: string, prefix = ""): Promise<string[]> {
  const out: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`
    if (COPY_FILTER.test(path)) continue
    if (entry.isDirectory()) out.push(...(await sourceFiles(join(dir, entry.name), `${path}/`)))
    else if (entry.isFile()) out.push(path)
  }
  return out
}

async function sourceHash(dir: string): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256")
  for (const file of (await sourceFiles(dir)).sort()) {
    const bytes = await readFile(join(dir, file))
    hasher.update(`${file}\0${bytes.length}\0`)
    hasher.update(bytes)
  }
  return hasher.digest("hex")
}

function sized(path: string, bytes: Uint8Array<ArrayBuffer>): { raw: number; gzip: number; brotli: number } {
  const brotli = brotliCompressSync(bytes, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_MODE]: TEXT.test(contentType(path))
        ? constants.BROTLI_MODE_TEXT
        : constants.BROTLI_MODE_GENERIC,
      [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
    },
  })
  return { raw: bytes.length, gzip: Bun.gzipSync(bytes, { level: 9 }).length, brotli: brotli.length }
}

function sumSizes(entries: { path: string; bytes: Uint8Array<ArrayBuffer> }[]): SizeSet {
  const total: SizeSet = { files: entries.length, raw: 0, gzip: 0, brotli: 0 }
  for (const { path, bytes } of entries) {
    const one = sized(path, bytes)
    total.raw += one.raw
    total.gzip += one.gzip
    total.brotli += one.brotli
  }
  return total
}

async function readAll(files: string[], copy: string) {
  const needle = basename(copy)
  const fixed = `${needle.slice(0, -6)}XXXXXX`
  return Promise.all(
    files.map(async (path) => {
      const bytes = new Uint8Array(await readFile(path))
      const text = Buffer.from(bytes).toString("latin1")
      const scrubbed = text.replaceAll(needle, fixed).replace(DEBUG_ID, "0".repeat(32))
      return { path, bytes: scrubbed === text ? bytes : new Uint8Array(Buffer.from(scrubbed, "latin1")) }
    }),
  )
}

async function assetsDir(root: string): Promise<string> {
  try {
    const config = await loadConfig({ rootDir: root })
    return config.app.buildAssetsDir.replace(/^\/+|\/+$/g, "")
  } catch {
    return "_hamur"
  }
}

async function buildOnce(root: string, preset: string): Promise<{ ms: number; rss: number | null; failure?: string }> {
  await rm(join(root, ".output"), { recursive: true, force: true })
  await rm(join(root, ".hamur"), { recursive: true, force: true })
  const t0 = performance.now()
  const child = Bun.spawn(["bun", join(REPO, "packages/hamur/bin/hamur.ts"), "build", ".", "--preset", preset], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production", SOURCE_DATE_EPOCH: process.env.SOURCE_DATE_EPOCH ?? "0" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const stdout = new Response(child.stdout).text()
  const stderr = new Response(child.stderr).text()
  let rss = procKb(child.pid, "VmHWM")
  while (child.exitCode === null) {
    await Bun.sleep(20)
    rss = procKb(child.pid, "VmHWM") ?? rss
  }
  const code = await child.exited
  const ms = performance.now() - t0
  if (code !== 0)
    return {
      ms,
      rss,
      failure: `hamur build --preset ${preset} exited ${code}: ${firstLine(await stderr) || firstLine(await stdout)}`,
    }
  return { ms, rss }
}

const getRoot = (origin: string) =>
  fetch(`${origin}/`).then(
    async (r) => (await r.arrayBuffer(), r.status === 200),
    () => false,
  )

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  return port
}

async function measureFixture(
  name: string,
  root: string,
  options: { runs: number; skipLoad: boolean },
): Promise<FixtureMetrics> {
  const source = await sourceHash(join(root, name))
  const result: FixtureMetrics = { source, errors: [] }
  const dir = await mkdtemp(join(tmpdir(), `hamur-measure-${name}-`))
  try {
    await cp(join(root, name), dir, { recursive: true, filter: (path) => !COPY_FILTER.test(path) })
    await linkPackages(dir)

    const build: Timing = { ms: [], rss: [] }
    for (let i = 0; i < options.runs; i++) {
      const one = await buildOnce(dir, "bun")
      if (one.failure) {
        result.errors.push(`${name}: ${one.failure}`)
        return result
      }
      build.ms.push(one.ms)
      build.rss.push(one.rss)
    }
    result.build = build

    const output = join(dir, ".output")
    const clientRoot = join(output, "public", await assetsDir(dir))
    const clientFiles = (await filesBelow(clientRoot)).filter((file) => !/\.(map|gz|br|zst)$/.test(file))
    const serverFiles = (await filesBelow(join(output, "server"))).filter((file) => !file.endsWith(".map"))
    const sizes = {
      client: sumSizes(await readAll(clientFiles, dir)),
      server: sumSizes(await readAll(serverFiles, dir)),
    } as Record<Part, SizeSet>

    if (process.env.HAMUR_MEASURE_KEEP)
      await cp(join(output, "server"), join(process.env.HAMUR_MEASURE_KEEP, name, "server"), { recursive: true })

    const runtimes: Runtime[] = NODE_FIXTURES.includes(name) ? ["bun", "node"] : ["bun"]
    result.start = {}
    for (const runtime of runtimes) {
      if (runtime === "node") {
        const one = await buildOnce(dir, "node")
        if (one.failure) {
          result.errors.push(`${name}: ${one.failure}`)
          break
        }
      }
      const timing: Timing = { ms: [], rss: [] }
      let failed = false
      for (let i = 0; i < options.runs + 2; i++) {
        let server: Awaited<ReturnType<typeof startProcess>>
        try {
          const port = freePort()
          server = await startProcess(dir, [runtime, ".output/server/index.mjs"], port, getRoot)
        } catch (error) {
          result.errors.push(`${name} on ${runtime}: ${firstLine((error as Error).message)}`)
          failed = true
          break
        }
        try {
          await Bun.sleep(IDLE_MS)
          timing.ms.push(server.startMs)
          timing.rss.push(procKb(server.pid, "VmRSS"))
          if (runtime === "bun" && i === 0) sizes.initial = await initialSizes(server.origin)
        } catch (error) {
          result.errors.push(`${name} on ${runtime}: ${firstLine((error as Error).message)}`)
          failed = true
        } finally {
          await server.stop()
        }
        if (failed) break
      }
      if (!failed) result.start[runtime] = timing
      if (!failed && !options.skipLoad && LOAD_FIXTURES.includes(name))
        await loadRoutes(name, dir, runtime, options.runs, result)
      if (runtime === "bun") {
        if (sizes.initial) result.sizes = sizes
        else if (!result.errors.some((error) => error.startsWith(`${name} on bun`)))
          result.errors.push(`${name} on bun: the first start did not give the initial JS`)
      }
    }
    return result
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function initialSizes(origin: string): Promise<SizeSet> {
  const html = await (await fetch(`${origin}/`, { headers: { accept: "text/html" } })).text()
  const entries: { path: string; bytes: Uint8Array<ArrayBuffer> }[] = []
  for (const url of clientJs(html)) {
    const target = new URL(url, `${origin}/`)
    if (target.origin !== origin) continue
    const response = await fetch(target, { headers: { "accept-encoding": "identity" } })
    if (!response.ok) throw new Error(`GET ${target.pathname} answered ${response.status}`)
    entries.push({ path: target.pathname, bytes: new Uint8Array(await response.arrayBuffer()) })
  }
  return sumSizes(entries)
}

async function loadRoutes(
  name: string,
  dir: string,
  runtime: Runtime,
  runs: number,
  result: FixtureMetrics,
): Promise<void> {
  let server: Awaited<ReturnType<typeof startProcess>> | undefined
  try {
    server = await startProcess(dir, [runtime, ".output/server/index.mjs"], freePort(), getRoot)
    const load: Record<string, number[]> = {}
    for (const route of ROUTES) {
      const url = `${server.origin}${route}`
      oha(url, WARMUP_SECONDS)
      const values: number[] = []
      for (let i = 0; i < runs; i++) {
        const one = oha(url, LOAD_SECONDS)
        if (one.ok !== one.total) {
          result.errors.push(
            `${name} on ${runtime}: GET ${route} answered ${(one.total - one.ok).toLocaleString("en-US")} of ${one.total.toLocaleString("en-US")} requests with a status other than 200`,
          )
          values.length = 0
          break
        }
        values.push(one.rps)
      }
      if (values.length) load[route] = values
    }
    ;(result.load ??= {})[runtime] = load
  } catch (error) {
    result.errors.push(`${name} on ${runtime}: ${firstLine((error as Error).message)}`)
  } finally {
    await server?.stop()
  }
}

function gitSha(): string {
  const r = Bun.spawnSync(["git", "rev-parse", "HEAD"], { cwd: REPO, stdout: "pipe", stderr: "pipe" })
  return r.exitCode === 0 ? r.stdout.toString().trim() : "unknown"
}

function nodeVersion(): string {
  try {
    const r = Bun.spawnSync(["node", "--version"], { stdout: "pipe", stderr: "pipe" })
    return r.exitCode === 0 ? r.stdout.toString().trim() : "unavailable"
  } catch {
    return "unavailable"
  }
}

async function run(args: string[]): Promise<void> {
  const flags = parseFlags(args, ["out", "fixtures-root", "fixtures", "runs", "skip"])
  const out = resolve(need(flags, "out"))
  const root = resolve(flags.get("fixtures-root") ?? join(REPO, "tests/fixtures"))
  const names = flags.get("fixtures") ? flags.get("fixtures")!.split(",") : [...FIXTURES]
  const runs = flags.has("runs") ? Number(flags.get("runs")) : 3
  if (!Number.isInteger(runs) || runs < 1) throw new UsageError(USAGE)
  const skip = flags.get("skip")
  if (skip !== undefined && skip !== "rps") throw new UsageError(USAGE)
  for (const name of names)
    if (!(FIXTURES as readonly string[]).includes(name)) throw new UsageError(unknownFixture(name))

  if (!hasProc)
    console.error("measure: RSS needs /proc/<pid>/status, which darwin does not have; RSS values are left empty")

  const metrics: Metrics = {
    version: 1,
    sha: process.env.HAMUR_MEASURE_SHA || process.env.GITHUB_SHA || gitSha(),
    runner: { cpus: cpus().length, cpu: cpus()[0]?.model ?? "unknown", bun: Bun.version, node: nodeVersion() },
    fixtures: {},
  }
  for (const name of names)
    metrics.fixtures[name] = await measureFixture(name, root, { runs, skipLoad: skip === "rps" })
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, `${JSON.stringify(metrics, null, 2)}\n`)
}

async function report(args: string[]): Promise<void> {
  const flags = parseFlags(args, ["head", "base", "pr-base", "out"])
  const head = JSON.parse(await readFile(need(flags, "head"), "utf8")) as Metrics
  const out = need(flags, "out")
  let base: BaseInput | undefined
  if (flags.has("base")) {
    const parsed = JSON.parse(await readFile(flags.get("base")!, "utf8")) as Metrics
    base =
      (parsed.version as number) === 1
        ? { metrics: parsed }
        : { unreadable: { sha: parsed.sha, version: parsed.version } }
  }
  await mkdir(dirname(resolve(out)), { recursive: true })
  await writeFile(out, renderReport({ head, base, prBase: flags.get("pr-base") }))
}

async function budget(args: string[]): Promise<number> {
  const flags = parseFlags(args, ["metrics", "budget"])
  const file = need(flags, "budget")
  const metrics = JSON.parse(await readFile(need(flags, "metrics"), "utf8")) as Metrics
  const limits = JSON.parse(await readFile(file, "utf8")) as Budget
  const result = checkBudget(metrics, limits, file)
  const text = result.lines.join("\n")
  if (result.code === 0) process.stdout.write(`${text}\n`)
  else process.stderr.write(`${text}\n`)
  return result.code
}

if (import.meta.main) {
  const [command, ...args] = process.argv.slice(2)
  try {
    if (command === "run") await run(args)
    else if (command === "report") await report(args)
    else if (command === "budget") process.exitCode = await budget(args)
    else throw new UsageError(USAGE)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(error.message)
    process.exitCode = 2
  }
}
