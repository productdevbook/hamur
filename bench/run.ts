import { appendFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { cpus, loadavg, platform, release } from "node:os"
import { join } from "node:path"
import { gzipSync } from "node:zlib"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { linkPackages } from "../tests/utils/app.ts"
import { parseLargeAppArgs } from "./large-app/args.ts"
import { largeAppMarkers, largeAppScenario } from "./large-app/scenario.ts"
import {
  BUDGET_SECONDS,
  CONNECTIONS,
  clientBytes,
  clientJs,
  ENTRY_CLOSURE_FILE,
  floorAppSource,
  generateTree,
  median,
  OHA_IMAGE,
  oha,
  pageSource,
  rowSize,
  startProcess,
  timedRun,
  verdict,
  type ClientBytes,
  type ClientBytesPart,
  type Server,
} from "./lib.ts"

const BENCH = import.meta.dir
const REPO = join(BENCH, "..")
const WORK = join(BENCH, ".work")
const DURATION = 10
const WARMUP = 3
const RUNS = 3
const ROUTES = ["/", "/posts"]

const scenario = process.argv[2] ?? "all"
const latencyOnly = process.argv.includes("--latency")
if (latencyOnly && scenario !== "graphql") throw new Error("--latency only applies to the graphql scenario")
if (
  ![
    "all",
    "frameworks",
    "graphql",
    "observability",
    "react-rounds",
    "i18n",
    "asynccontext",
    "build-scale",
    "client-bytes",
    "large-app",
  ].includes(scenario)
)
  throw new Error(
    `unknown scenario "${scenario}"; use all, frameworks, graphql, observability, react-rounds, i18n, asynccontext, build-scale, client-bytes or large-app`,
  )
const largeApp = scenario === "large-app" ? parseLargeAppArgs(process.argv.slice(3), process.env) : undefined
if (largeApp && "error" in largeApp) {
  console.error(largeApp.error)
  process.exit(2)
}

const pkg = JSON.parse(await readFile(join(BENCH, "package.json"), "utf8")) as {
  devDependencies: Record<string, string>
}

type App = "nuxt" | "hamur" | "hamur-react" | "next" | "vinext" | "tanstack-start" | "astro"
type Config = {
  id: string
  app: App
  group: "vue" | "react"
  runtime: "node" | "bun"
  label: string
  column: string
  output: string
}
const CONFIGS: Config[] = [
  {
    id: "nuxt-node",
    app: "nuxt",
    group: "vue",
    runtime: "node",
    label: "Nuxt, node (default preset)",
    column: "Nuxt {nuxt} (node)",
    output: ".output",
  },
  {
    id: "hamur-bun",
    app: "hamur",
    group: "vue",
    runtime: "bun",
    label: "Hamur, bun preset on Bun",
    column: "Hamur, bun preset, on Bun",
    output: ".output-bun",
  },
  {
    id: "hamur-node",
    app: "hamur",
    group: "vue",
    runtime: "node",
    label: "Hamur, node preset on Node",
    column: "Hamur, node preset, on Node",
    output: ".output-node",
  },
  {
    id: "next-node",
    app: "next",
    group: "react",
    runtime: "node",
    label: "Next.js, next start on Node",
    column: "Next.js {next} (node)",
    output: ".next",
  },
  {
    id: "vinext-node",
    app: "vinext",
    group: "react",
    runtime: "node",
    label: "vinext, vinext start on Node",
    column: "vinext {vinext} (node)",
    output: "dist",
  },
  {
    id: "tanstack-start-node",
    app: "tanstack-start",
    group: "react",
    runtime: "node",
    label: "TanStack Start, Nitro server on Node",
    column: "TanStack Start {tanstack} (node)",
    output: ".output",
  },
  {
    id: "astro-node",
    app: "astro",
    group: "react",
    runtime: "node",
    label: "Astro, @astrojs/node standalone on Node",
    column: "Astro {astro} (node)",
    output: "dist",
  },
  {
    id: "hamur-react-bun",
    app: "hamur-react",
    group: "react",
    runtime: "bun",
    label: "Hamur React, bun preset on Bun",
    column: "Hamur, bun preset, on Bun",
    output: ".output-bun",
  },
  {
    id: "hamur-react-node",
    app: "hamur-react",
    group: "react",
    runtime: "node",
    label: "Hamur React, node preset on Node",
    column: "Hamur, node preset, on Node",
    output: ".output-node",
  },
]
const APPS: App[] = ["nuxt", "hamur", "hamur-react", "next", "vinext", "tanstack-start", "astro"]
const DEPENDENCIES: Record<App, string[]> = {
  nuxt: ["nuxt", "vue"],
  hamur: ["vue"],
  "hamur-react": ["react", "react-dom"],
  next: ["next", "react", "react-dom"],
  vinext: [
    "vinext",
    "vite",
    "@vitejs/plugin-react",
    "@vitejs/plugin-rsc",
    "react-server-dom-webpack",
    "react",
    "react-dom",
  ],
  "tanstack-start": [
    "@tanstack/react-start",
    "@tanstack/react-router",
    "nitro",
    "vite",
    "@vitejs/plugin-react",
    "react",
    "react-dom",
  ],
  astro: ["astro", "@astrojs/node", "@astrojs/react", "react", "react-dom"],
}

const run = (cmd: string[], cwd: string, env: Record<string, string> = {}) => {
  const r = Bun.spawnSync(cmd, { cwd, env: { ...process.env, ...env }, stdout: "pipe", stderr: "pipe" })
  if (r.exitCode !== 0) throw new Error(`${cmd.join(" ")} (cwd ${cwd}) exited ${r.exitCode}\n${r.stdout}\n${r.stderr}`)
  return r.stdout.toString()
}
const duKb = (path: string, ...args: string[]) => Number(run(["du", "-sk", ...args, path], BENCH).split("\t")[0])
const mb = (kb: number) => (kb / 1024).toFixed(1)
const loadNow = () =>
  loadavg()
    .map((v) => v.toFixed(2))
    .join(" ")
const sleep = (ms: number) => Bun.sleep(ms)

function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  return port
}

function startCommand(config: Config, port: number): string[] {
  if (config.app === "next")
    return ["node", "node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"]
  if (config.app === "vinext")
    return ["node", "node_modules/vinext/dist/cli.js", "start", "--port", String(port), "--hostname", "127.0.0.1"]
  if (config.app === "astro") return ["node", "dist/server/entry.mjs"]
  return [config.runtime, join(config.output, "server/index.mjs")]
}

const getRoot = (origin: string) =>
  fetch(`${origin}/`).then(
    async (r) => (await r.arrayBuffer(), r.status === 200),
    () => false,
  )

function startServer(dir: string, config: Config): Promise<Server> {
  const port = freePort()
  return startProcess(dir, startCommand(config, port), port, getRoot)
}

const isHamur = (app: App) => app === "hamur" || app === "hamur-react"

async function prepare(app: App) {
  const dir = join(WORK, `${app}-app`)
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  await cp(join(BENCH, `${app}-app`), dir, { recursive: true })
  const dependencies = Object.fromEntries(DEPENDENCIES[app].map((name) => [name, pkg.devDependencies[name]!]))
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({ name: `bench-${app}-app`, private: true, type: "module", dependencies }, null, 2),
  )
  const t0 = performance.now()
  run(["bun", "install"], dir)
  const installSeconds = (performance.now() - t0) / 1000
  const installKb = duKb(join(dir, "node_modules"))
  if (app === "hamur-react")
    for (const name of ["react", "react-dom"])
      await rm(join(dir, "node_modules", name), { recursive: true, force: true })
  if (isHamur(app)) await linkPackages(dir)
  return { dir, installKb, installSeconds }
}

function buildCommand(app: App, preset?: string): string[] {
  if (app === "nuxt") return ["node", "node_modules/nuxt/bin/nuxt.mjs", "build"]
  if (app === "next") return ["node", "node_modules/next/dist/bin/next", "build"]
  if (app === "vinext" || app === "tanstack-start") return ["node", "node_modules/vite/bin/vite.js", "build"]
  if (app === "astro") return ["node", "node_modules/astro/bin/astro.mjs", "build"]
  return ["bun", join(REPO, "packages/hamur/bin/hamur.ts"), "build", ".", "--preset", preset!]
}

async function clean(dir: string) {
  for (const name of [".output", ".nuxt", ".hamur", ".data", ".next", "dist"])
    await rm(join(dir, name), { recursive: true, force: true })
}

async function timeBuild(app: App, dir: string, preset?: string) {
  const times: number[] = []
  for (let i = 0; i < RUNS; i++) {
    await clean(dir)
    const t0 = performance.now()
    run(buildCommand(app, preset), dir, {
      NODE_ENV: "production",
      NUXT_TELEMETRY_DISABLED: "1",
      NEXT_TELEMETRY_DISABLED: "1",
      ASTRO_TELEMETRY_DISABLED: "1",
    })
    times.push((performance.now() - t0) / 1000)
  }
  return times
}

async function measureClient(origin: string, path = "/") {
  const html = await (await fetch(`${origin}${path}`)).text()
  const files = clientJs(html)
  const isIsland = /<astro-island\b/.test(html)
  let raw = 0
  let gzip = 0
  for (let i = 0; i < files.length; i++) {
    const body = Buffer.from(await (await fetch(new URL(files[i]!, `${origin}/`))).arrayBuffer())
    raw += body.length
    gzip += gzipSync(body, { level: 6 }).length
    if (isIsland) {
      for (const [, specifier] of body.toString("utf8").matchAll(/\bfrom\s*["'](\.[^"']+)["']/g)) {
        const url = new URL(specifier!, new URL(files[i]!, `${origin}/`)).pathname
        if (!files.includes(url)) files.push(url)
      }
    }
  }
  return { files: files.length, raw, gzip }
}

interface OhaResult {
  rps: number
  p99Ms: number
  ok: number
  total: number
  load: string
}

const DOCS = join(REPO, "bench/results.md")
const GQL_START = "<!-- graphql:start -->"
const GQL_END = "<!-- graphql:end -->"
const GQL_PATH = "/api/graphql"
const GQL_ROUNDS = 3
const GQL_COLD_RUNS = 7
const GQL_MISS_RUNS = 1000
const GQL_MISS_WARMUP = 200

const tr = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`
const kb = (bytes: number) => bytes / 1024
const fmtN = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })

async function filesOf(dir: string): Promise<string[]> {
  const names = await readdir(dir, { recursive: true, withFileTypes: true })
  return names.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
}

async function serverBytes(dir: string) {
  let raw = 0
  let gzip = 0
  let maps = 0
  let count = 0
  for (const file of await filesOf(join(dir, ".output/server"))) {
    const body = await readFile(file)
    const size = gzipSync(body, { level: 6 }).length
    if (file.endsWith(".map")) {
      maps += size
      continue
    }
    raw += body.length
    gzip += size
    count++
  }
  return { raw, gzip, files: count, maps }
}

async function graphqlScenario(): Promise<string> {
  const log = latencyOnly ? console.error : console.log
  const loadAtStart = loadNow()
  const startedAt = new Date()
  log(`graphql scenario, load at start: ${loadAtStart}`)

  const query = (await readFile(join(BENCH, "hamur-graphql-app/app/graphql/posts.graphql"), "utf8")).trim()
  const requestBody = JSON.stringify({ query })
  const missDocument = await readFile(join(BENCH, "graphql-miss.graphql"), "utf8")
  const sdl = await readFile(join(BENCH, "hamur-graphql-app/server/graphql/schema.graphql"), "utf8")
  for (const file of ["schema.graphql", "data.ts"]) {
    const yogaFile = await readFile(join(BENCH, "graphql-yoga-app", file), "utf8")
    const hamurFile = await readFile(
      join(BENCH, "hamur-graphql-app", file === "data.ts" ? "server/utils/data.ts" : "server/graphql/schema.graphql"),
      "utf8",
    )
    if (yogaFile !== hamurFile) throw new Error(`graphql-yoga-app/${file} differs from the Hamur app's copy`)
  }

  const variants: { id: string; graphql: false | { documents: "any" | "trusted"; introspection: boolean } }[] = [
    { id: "base", graphql: false },
    { id: "any", graphql: { documents: "any", introspection: false } },
    { id: "any-introspection", graphql: { documents: "any", introspection: true } },
    { id: "trusted", graphql: { documents: "trusted", introspection: false } },
    { id: "trusted-introspection", graphql: { documents: "trusted", introspection: true } },
  ]
  const dirs: Record<string, string> = {}
  const bytes: Record<string, Awaited<ReturnType<typeof serverBytes>>> = {}
  for (const variant of variants) {
    const dir = join(WORK, `hamur-graphql-${variant.id}`)
    await rm(dir, { recursive: true, force: true })
    await mkdir(dir, { recursive: true })
    await cp(join(BENCH, "hamur-graphql-app"), dir, { recursive: true })
    if (!variant.graphql) {
      await rm(join(dir, "server/graphql"), { recursive: true, force: true })
      await rm(join(dir, "app/graphql"), { recursive: true, force: true })
    }
    const server = variant.graphql ? `, server: { graphql: ${JSON.stringify(variant.graphql)} }` : ""
    await writeFile(join(dir, "hamur.config.ts"), `export default { framework: "html"${server} };\n`)
    await linkPackages(dir)
    run(buildCommand("hamur", "bun"), dir, { NODE_ENV: "production" })
    bytes[variant.id] = await serverBytes(dir)
    dirs[variant.id] = dir
    log(`${variant.id}: ${bytes[variant.id]!.gzip} bytes gzip in ${bytes[variant.id]!.files} files`)
  }
  const base = bytes.base!.gzip
  const delta = (id: string, from = base) => kb(bytes[id]!.gzip - from)
  const mapsDelta = (id: string) => kb(bytes[id]!.gzip + bytes[id]!.maps - base - bytes.base!.maps)

  const yogaDir = join(WORK, "graphql-yoga-app")
  await rm(yogaDir, { recursive: true, force: true })
  await mkdir(yogaDir, { recursive: true })
  await cp(join(BENCH, "graphql-yoga-app"), yogaDir, { recursive: true })
  const yogaDependencies = Object.fromEntries(
    ["graphql", "graphql-yoga"].map((name) => [name, pkg.devDependencies[name]!]),
  )
  await writeFile(
    join(yogaDir, "package.json"),
    JSON.stringify(
      { name: "bench-graphql-yoga-app", private: true, type: "module", dependencies: yogaDependencies },
      null,
      2,
    ),
  )
  if (!latencyOnly) run(["bun", "install"], yogaDir)

  const post = async (origin: string) => {
    const response = await fetch(`${origin}${GQL_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: requestBody,
    })
    return { status: response.status, text: await response.text() }
  }
  const probeGraphQL = async (origin: string) => {
    try {
      const { status, text } = await post(origin)
      return status === 200 && text.includes('"posts"')
    } catch {
      return false
    }
  }
  const hamurCommand = ["bun", ".output/server/index.mjs"]
  const startHamur = (id: string) => {
    const port = freePort()
    return startProcess(dirs[id]!, hamurCommand, port, probeGraphQL)
  }
  const startBase = () => {
    const port = freePort()
    return startProcess(dirs.base!, hamurCommand, port, getRoot)
  }
  const startYoga = () => {
    const port = freePort()
    return startProcess(yogaDir, ["bun", "server.ts"], port, probeGraphQL)
  }

  const baseColdMs: number[] = []
  const graphqlColdMs: number[] = []
  const firstRequestMs: number[] = []
  for (let i = 0; i < GQL_COLD_RUNS; i++) {
    let server = await startBase()
    baseColdMs.push(server.startMs)
    await server.stop()
    await sleep(300)
    server = await startHamur("any")
    graphqlColdMs.push(server.startMs)
    await server.stop()
    await sleep(300)
    const port = freePort()
    server = await startProcess(dirs.any!, hamurCommand, port, getRoot)
    const t0 = performance.now()
    const first = await post(server.origin)
    firstRequestMs.push(performance.now() - t0)
    if (first.status !== 200) throw new Error(`first GraphQL request answered ${first.status}: ${first.text}`)
    await server.stop()
    await sleep(300)
  }
  const coldDelta = median(graphqlColdMs) - median(baseColdMs)

  const rows: { round: number; load: string; route: string; rps: number; p99Ms: number; ok: number; total: number }[] =
    []
  if (!latencyOnly) {
    const hamur = await startHamur("any")
    const yoga = await startYoga()
    try {
      const plain = await (await fetch(`${hamur.origin}/api/posts`)).text()
      const viaHamur = (await post(hamur.origin)).text
      const viaYoga = (await post(yoga.origin)).text
      if (plain !== viaHamur)
        throw new Error(`/api/posts and the Hamur GraphQL response differ:\n${plain}\n${viaHamur}`)
      if (plain !== viaYoga) throw new Error(`/api/posts and the graphql-yoga response differ:\n${plain}\n${viaYoga}`)
      const postArgs = ["-m", "POST", "-T", "application/json", "-d", requestBody]
      const targets = [
        { route: "hamur /api/posts", url: `${hamur.origin}/api/posts`, extra: [] as string[] },
        { route: "hamur graphql", url: `${hamur.origin}${GQL_PATH}`, extra: postArgs },
        { route: "yoga graphql", url: `${yoga.origin}${GQL_PATH}`, extra: postArgs },
      ]
      for (const target of targets) oha(target.url, WARMUP, target.extra)
      for (let round = 1; round <= GQL_ROUNDS; round++) {
        for (const target of targets) {
          const load = loadNow()
          const r = oha(target.url, DURATION, target.extra)
          rows.push({ round, load, route: target.route, ...r })
          log(
            `${target.route} round ${round}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
          )
        }
      }
    } finally {
      await hamur.stop()
      await yoga.stop()
    }
  }
  const { parse } = await import("../packages/hamur/src/server/graphql/parser.ts")
  const { buildSchema, loadSchema } = await import("../packages/hamur/src/server/graphql/schema.ts")
  const { validate } = await import("../packages/hamur/src/server/graphql/validate.ts")
  const { checkStaticLimits, checkCost } = await import("../packages/hamur/src/server/graphql/limits.ts")
  const { resolveGraphQL } = await import("../packages/hamur/src/config/graphql.ts")
  const config = resolveGraphQL(true, { dev: false, maxBodySize: 1_048_576 })
  if (!config) throw new Error("resolveGraphQL(true) returned false")
  const built = buildSchema([{ file: "schema.graphql", document: parse(sdl) }])
  if (built.errors.length > 0 || !built.compact) throw new Error(`schema errors: ${JSON.stringify(built.errors)}`)
  const schema = loadSchema(built.compact)
  const miss = () => {
    const document = parse(missDocument, { maxTokens: config.limits.tokens as number })
    const errors = validate(schema, document, { suggestions: false, introspection: false })
    const operation = document.definitions.find((definition) => definition.kind === "OperationDefinition")!
    const limits = checkStaticLimits(document, operation as never, config.limits)
    const cost = checkCost(schema, document, operation as never, config.limits, {
      cost: config.cost,
      variables: { first: 20, id: "1", withAuthor: true },
    })
    return errors.length + limits.length + (cost ? 1 : 0)
  }
  if (miss() !== 0) throw new Error("the 3 KB document does not pass validation and limits")
  for (let i = 0; i < GQL_MISS_WARMUP; i++) miss()
  const missMs: number[] = []
  for (let i = 0; i < GQL_MISS_RUNS; i++) {
    const t0 = performance.now()
    miss()
    missMs.push(performance.now() - t0)
  }
  const sortedMiss = [...missMs].sort((a, b) => a - b)

  if (latencyOnly) {
    return JSON.stringify(
      {
        machine: `${cpus().length} logical CPUs (${cpus()[0]!.model}), load at start ${loadAtStart}`,
        bun: Bun.version,
        cacheMissMedianMs: median(missMs),
        cacheMissP95Ms: sortedMiss[Math.floor(GQL_MISS_RUNS * 0.95)],
        coldStartBaseMs: baseColdMs,
        coldStartGraphqlMs: graphqlColdMs,
        coldDeltaMs: coldDelta,
        firstRequestMs,
        firstRequestMedianMs: median(firstRequestMs),
        gzipKB: Object.fromEntries(variants.map((v) => [v.id, kb(bytes[v.id]!.gzip)])),
        overBaseGzipKB: Object.fromEntries(variants.filter((v) => v.id !== "base").map((v) => [v.id, delta(v.id)])),
      },
      null,
      2,
    )
  }

  const of = (route: string) => rows.filter((r) => r.route === route)
  const ratios = Array.from(
    { length: GQL_ROUNDS },
    (_, i) => of("hamur graphql")[i]!.rps / of("hamur /api/posts")[i]!.rps,
  )
  const yogaRatios = Array.from(
    { length: GQL_ROUNDS },
    (_, i) => of("yoga graphql")[i]!.rps / of("hamur /api/posts")[i]!.rps,
  )
  const rpsOf = (route: string) => median(of(route).map((r) => r.rps))
  const p99Of = (route: string) => median(of(route).map((r) => r.p99Ms))

  const yogaVersion = JSON.parse(await readFile(join(yogaDir, "node_modules/graphql-yoga/package.json"), "utf8"))
    .version as string
  const graphqlVersion = JSON.parse(await readFile(join(yogaDir, "node_modules/graphql/package.json"), "utf8"))
    .version as string
  const commit = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const loadAtEnd = loadNow()
  const ok = (value: number, budget: number, atLeast = false) =>
    (atLeast ? value >= budget : value <= budget) ? "within" : "**missed**"

  const anyDelta = delta("any")
  const trustedDelta = delta("trusted")
  const introAny = delta("any-introspection", bytes.any!.gzip)
  const introTrusted = delta("trusted-introspection", bytes.trusted!.gzip)
  const out: string[] = []
  out.push(GQL_START, "")
  out.push("## GraphQL", "")
  out.push(
    `Hamur's built-in GraphQL against its size and speed budget, and against graphql-yoga ${yogaVersion} on \`graphql\` ${graphqlVersion}. \`bench/hamur-graphql-app\` and \`bench/graphql-yoga-app\` hold the same schema (\`User\`, \`Post\`, \`Query.posts\`, \`Query.post\`), the same in-memory resolvers (20 posts, 5 authors) and the same query, \`${query.replace(/\s+/g, " ")}\`. \`/api/posts\` in the Hamur app is a server route that returns the exact JSON of that query's response; the harness checks that all three bodies are byte-for-byte equal before it measures. Regenerate this section alone with \`bun bench/run.ts graphql\`.`,
    "",
  )
  out.push("### Against the budget", "")
  out.push(tr(["What", "Budget", "Measured", "Result"]))
  out.push(tr(["---", "---:", "---:", "---"]))
  out.push(
    tr(['Server gzip, `documents: "any"`, introspection off', "≤ 28 KB", `${fmtN(anyDelta, 1)} KB`, ok(anyDelta, 28)]),
  )
  out.push(
    tr([
      'Server gzip, `documents: "trusted"`, introspection off',
      "≤ 13 KB",
      `${fmtN(trustedDelta, 1)} KB`,
      ok(trustedDelta, 13),
    ]),
  )
  out.push(tr(["Introspection on, added to `any`", "≤ 4 KB", `${fmtN(introAny, 1)} KB`, ok(introAny, 4)]))
  out.push(tr(["Introspection on, added to `trusted`", "≤ 4 KB", `${fmtN(introTrusted, 1)} KB`, ok(introTrusted, 4)]))
  out.push(
    tr([
      "Cached query, req/s against `/api/posts`",
      "≥ 85 %",
      `${fmtN(median(ratios) * 100, 1)} % (rounds: ${ratios.map((r) => fmtN(r * 100, 1)).join(", ")})`,
      ok(median(ratios) * 100, 85, true),
    ]),
  )
  out.push(
    tr([
      "Cache miss of the 3 KB document (parse, validate, limits), median of 1000 on Bun",
      "≤ 0.3 ms",
      `${fmtN(median(missMs), 3)} ms`,
      ok(median(missMs), 0.3),
    ]),
  )
  out.push(
    tr([
      "First GraphQL request after start, over the cold start without GraphQL, median of 7",
      "≤ 15 ms",
      `${fmtN(coldDelta, 1)} ms`,
      ok(coldDelta, 15),
    ]),
  )
  out.push("")
  out.push("### Cached query: Hamur and graphql-yoga", "")
  out.push(tr(["", "Hamur `/api/posts`", "Hamur GraphQL", "graphql-yoga GraphQL"]))
  out.push(tr(["---", "---:", "---:", "---:"]))
  out.push(
    tr([
      "req/s, median of 3",
      fmtN(rpsOf("hamur /api/posts")),
      fmtN(rpsOf("hamur graphql")),
      fmtN(rpsOf("yoga graphql")),
    ]),
  )
  out.push(
    tr([
      "p99 latency (ms), median of 3",
      fmtN(p99Of("hamur /api/posts"), 1),
      fmtN(p99Of("hamur graphql"), 1),
      fmtN(p99Of("yoga graphql"), 1),
    ]),
  )
  out.push(
    tr([
      "req/s as % of `/api/posts` (median of the per-round ratios)",
      "100",
      fmtN(median(ratios) * 100, 1),
      fmtN(median(yogaRatios) * 100, 1),
    ]),
  )
  out.push("")
  out.push("### Server size and start", "")
  out.push(
    tr([
      "",
      "`.output/server` gzip, without source maps (KB)",
      "Raw (KB)",
      "Files",
      "Over the app without GraphQL, gzip (KB)",
      "Same, source maps counted (KB)",
    ]),
  )
  out.push(tr(["---", "---:", "---:", "---:", "---:", "---:"]))
  const labels: Record<string, string> = {
    base: "Without GraphQL (`server.graphql: false`, `server/graphql/` and `app/graphql/` removed)",
    any: '`documents: "any"`, introspection off',
    "any-introspection": '`documents: "any"`, introspection on',
    trusted: '`documents: "trusted"`, introspection off',
    "trusted-introspection": '`documents: "trusted"`, introspection on',
  }
  for (const variant of variants) {
    const b = bytes[variant.id]!
    out.push(
      tr([
        labels[variant.id]!,
        fmtN(kb(b.gzip), 1),
        fmtN(kb(b.raw), 1),
        b.files,
        variant.id === "base" ? "-" : fmtN(delta(variant.id), 1),
        variant.id === "base" ? "-" : fmtN(mapsDelta(variant.id), 1),
      ]),
    )
  }
  out.push("")
  out.push(tr(["", "Median of 7 (ms)", "Runs (ms)"]))
  out.push(tr(["---", "---:", "---"]))
  out.push(
    tr([
      "Cold start without GraphQL, spawn to first 200 on `/`",
      fmtN(median(baseColdMs)),
      baseColdMs.map((v) => fmtN(v)).join(", "),
    ]),
  )
  out.push(
    tr([
      "Cold start with GraphQL, spawn to first 200 from the GraphQL endpoint",
      fmtN(median(graphqlColdMs)),
      graphqlColdMs.map((v) => fmtN(v)).join(", "),
    ]),
  )
  out.push(
    tr([
      "First GraphQL request alone, after `/` already answered",
      fmtN(median(firstRequestMs), 1),
      firstRequestMs.map((v) => fmtN(v, 1)).join(", "),
    ]),
  )
  out.push("")
  out.push("### How the GraphQL numbers were taken", "")
  out.push(
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), Linux. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, graphql-yoga ${yogaVersion}, graphql ${graphqlVersion}, Hamur at commit ${commit} (workspace, not published), oha image \`${OHA_IMAGE}\`.`,
    "- Size: each variant is a copy of `bench/hamur-graphql-app` built with `bun packages/hamur/bin/hamur.ts build . --preset bun`; the number is the sum of every file under `.output/server` except the `.map` source maps (they are not code that runs), each gzipped alone at level 6 (the rule the client JS numbers use), minus the same sum for the app built with `server.graphql: false` and `server/graphql/` and `app/graphql/` removed. The last column of the size table counts the source maps as well, for the reading of the rule that includes them. A KB is 1024 bytes. `server/api/posts.get.ts` and `server/utils/data.ts` stay in all builds.",
    `- Throughput: the Hamur app (bun preset, \`documents: "any"\`, introspection off) and graphql-yoga (\`bun server.ts\`, \`createYoga\` with \`graphiql: false\` and \`logging: false\`, endpoint \`${GQL_PATH}\`) run on Bun at the same time; both are warmed for ${WARMUP} s. Then, ${GQL_ROUNDS} rounds, each round runs \`/api/posts\`, the Hamur GraphQL POST and the yoga GraphQL POST one after another with the settings of the tables above (\`-z ${DURATION}s -c ${CONNECTIONS}\`; the POST adds \`-m POST -T application/json -d '${requestBody.replace(/'/g, "'\\''")}'\`), so the three members of a round share one load window. The ratio is taken inside each round and the table shows the median of the ${GQL_ROUNDS} ratios. The query is sent as a \`query\` string, so after the first request it is served from the document cache.`,
    `- Cache miss: in one Bun process, \`parse\` (with \`limits.tokens\`), \`validate\` (suggestions off, introspection off), \`checkStaticLimits\` (depth, aliases) and \`checkCost\` of the default limits, on the schema loaded with \`loadSchema\` from the compact schema \`buildSchema\` returns, for \`bench/graphql-miss.graphql\` (${fmtN(Buffer.byteLength(missDocument))} bytes, 29 aliases, 2 fragments). ${GQL_MISS_WARMUP} runs warm up, then ${GQL_MISS_RUNS} are timed one by one with \`performance.now()\`; the median is shown, the 95th percentile was ${fmtN(sortedMiss[Math.floor(GQL_MISS_RUNS * 0.95)]!, 3)} ms and the slowest ${fmtN(sortedMiss.at(-1)!, 3)} ms.`,
    "- First request: the cold start with GraphQL is the wall time from spawning `bun .output/server/index.mjs` until the first `POST /api/graphql` answers 200 with the posts (polled every 2 ms); the one without GraphQL is the time until the first `GET /` answers 200, as in the cold start rows above. The difference of the two medians is the budget figure. The last row is the latency of the first GraphQL POST on a server that already answered `GET /`.",
    "- Every figure here moves with machine load, the cache-miss time and the req/s ratio most. Read a result within 10 % of its budget as undecided until it is repeated on a quiet machine; a result far past a budget is a miss at any load.",
    "- graphql-yoga runs on Bun through `Bun.serve({ fetch: yoga })`, as its documentation recommends for Bun. It keeps its defaults (parser and validation caches, introspection allowed); only the GraphiQL page and its logger are off.",
    "",
  )
  out.push("### Every GraphQL throughput run", "")
  out.push(tr(["Server", "Round", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]))
  out.push(tr(["---", "---:", "---", "---:", "---:", "---:"]))
  for (const r of rows)
    out.push(tr([r.route, r.round, r.load, fmtN(r.rps), fmtN(r.p99Ms, 1), `${fmtN(r.ok)} / ${fmtN(r.total)}`]))
  out.push("", GQL_END, "")
  return out.join("\n")
}

async function existingGraphQLSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(GQL_START)
  const end = text.indexOf(GQL_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + GQL_END.length)}\n`
}

const OBS_START = "<!-- observability:start -->"
const OBS_END = "<!-- observability:end -->"
const OBS_ROUNDS = 5

const OBS_PLUGIN = `import { definePlugin } from "hamur/server";

export default definePlugin((server) => {
  server.addSpanExporter({ export: async () => {} });
});
`

const OBS_VARIANTS: { id: string; label: string; server?: string; plugin?: boolean }[] = [
  { id: "reference", label: "Reference: the SSR `/` build of the React table" },
  { id: "defaults", label: "Defaults, a second build of the same app" },
  { id: "request-log", label: "`server.requestLog: true`", server: "requestLog: true" },
  {
    id: "tracing",
    label: "`server.tracing: { sample: 1, otlp: false }` and a no-op exporter",
    server: "tracing: { sample: 1, otlp: false }",
    plugin: true,
  },
]

async function observabilityScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`observability scenario, load at start: ${loadAtStart}`)

  const presets = [
    { preset: "bun", runtime: "bun", title: "bun preset, on Bun" },
    { preset: "node", runtime: "node", title: "node preset, on Node" },
  ]
  const servers: {
    variant: (typeof OBS_VARIANTS)[number]
    preset: (typeof presets)[number]
    server: Server
    runs: OhaResult[]
  }[] = []
  const base = await prepare("hamur-react")
  try {
    for (const variant of OBS_VARIANTS) {
      const dir = join(WORK, `hamur-react-observability-${variant.id}`)
      await rm(dir, { recursive: true, force: true })
      await cp(base.dir, dir, { recursive: true })
      await writeFile(
        join(dir, "hamur.config.ts"),
        `export default { framework: "react"${variant.server ? `, server: { ${variant.server} }` : ""} };\n`,
      )
      if (variant.plugin) {
        await mkdir(join(dir, "server/plugins"), { recursive: true })
        await writeFile(join(dir, "server/plugins/exporter.ts"), OBS_PLUGIN)
      }
      for (const preset of presets) {
        await clean(dir)
        run(buildCommand("hamur-react", preset.preset), dir, { NODE_ENV: "production" })
        await rm(join(dir, `.output-${preset.preset}`), { recursive: true, force: true })
        await cp(join(dir, ".output"), join(dir, `.output-${preset.preset}`), { recursive: true })
        const server = await startProcess(
          dir,
          [preset.runtime, join(`.output-${preset.preset}`, "server/index.mjs")],
          freePort(),
          getRoot,
        )
        servers.push({ variant, preset, server, runs: [] })
      }
    }
    for (const entry of servers) oha(`${entry.server.origin}/`, WARMUP)
    for (let round = 1; round <= OBS_ROUNDS; round++) {
      for (const entry of servers) {
        const load = loadNow()
        const r = oha(`${entry.server.origin}/`, DURATION)
        entry.runs.push({ ...r, load })
        console.log(
          `round ${round} ${entry.variant.id} ${entry.preset.preset}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
        )
      }
    }
  } finally {
    for (const entry of servers) await entry.server.stop()
  }

  const loadAtEnd = loadNow()
  const commit = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const nodeVersion = run(["node", "--version"], REPO).trim()
  const pct = (value: number, base: number) => `${value >= base ? "+" : ""}${fmtN(((value - base) / base) * 100, 1)} %`
  const out: string[] = [OBS_START, "", "## Observability overhead", ""]
  out.push(
    "What the observability features cost on the React app of the tables above (`bench/hamur-react-app`), `GET /` rendered on the server. The defaults row is the build with no `server` key: the logger is on and the rest is off. It is a second build of the same app next to the reference row, which is the same app again, so the gap between those two rows is the run-to-run noise of this run. Regenerate this section alone with `bun bench/run.ts observability`.",
    "",
  )
  const verdicts: string[] = []
  for (const preset of presets) {
    const rows = servers.filter((entry) => entry.preset === preset)
    const reference = rows.find((entry) => entry.variant.id === "reference")!
    const defaults = rows.find((entry) => entry.variant.id === "defaults")!
    const refRps = reference.runs.map((r) => r.rps)
    const defRps = median(defaults.runs.map((r) => r.rps))
    const low = Math.min(...refRps)
    const high = Math.max(...refRps)
    const inside = defRps >= low && defRps <= high
    verdicts.push(
      `${preset.title}: defaults ${fmtN(defRps)} req/s, reference range ${fmtN(low)} to ${fmtN(high)} req/s, ${inside ? "inside" : "**outside**"}`,
    )
    out.push(`### Hamur, ${preset.title}`, "")
    out.push(
      tr([
        "",
        `SSR \`/\`, req/s, median of ${OBS_ROUNDS}`,
        "Lowest to highest req/s",
        "SSR `/`, p99 latency (ms), median",
        "req/s against the reference median",
      ]),
    )
    out.push(tr(["---", "---:", "---:", "---:", "---:"]))
    const refMedian = median(refRps)
    for (const entry of rows) {
      const rps = entry.runs.map((r) => r.rps)
      out.push(
        tr([
          entry.variant.label,
          fmtN(median(rps)),
          `${fmtN(Math.min(...rps))} to ${fmtN(Math.max(...rps))}`,
          fmtN(median(entry.runs.map((r) => r.p99Ms)), 1),
          entry.variant.id === "reference" ? "-" : pct(median(rps), refMedian),
        ]),
      )
    }
    out.push("")
  }
  out.push(
    `- Acceptance: the median of the defaults row sits inside the lowest to highest range of the reference row of the same run. ${verdicts.join("; ")}.`,
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), Linux. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Node ${nodeVersion}, Hamur at commit ${commit} (workspace, not published), oha image \`${OHA_IMAGE}\`.`,
    `- Variants: four builds of \`bench/hamur-react-app\` per preset (\`bun packages/hamur/bin/hamur.ts build . --preset bun\` and \`--preset node\`), each with its own \`hamur.config.ts\`: \`export default { framework: "react" }\` for the reference and the defaults, with \`server: { requestLog: true }\` for the request log, and with \`server: { tracing: { sample: 1, otlp: false } }\` plus a server plugin that calls \`server.addSpanExporter({ export: async () => {} })\` for tracing. With \`sample: 1\` every request makes a request span and its child spans, and each ended span goes to the exporter's queue. The request log writes one line per request to the server's standard output, which the harness sends to \`/dev/null\`.`,
    `- Throughput: all ${servers.length} servers run at the same time. Each is warmed for ${WARMUP} s on \`/\`, then ${OBS_ROUNDS} rounds run one after another (every server once per round, in a fixed order), \`-z ${DURATION}s -c ${CONNECTIONS}\` with the oha image above. Every round visits every variant, so a load spike of the host lands on all of them; the table shows the median of the ${OBS_ROUNDS} rounds and the lowest and highest values.`,
    "- Read it as relative: this is a shared machine and a figure moves with its load. A difference inside the reference row's range is noise.",
    "",
    "### Every observability run",
    "",
    tr(["Server", "Round", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]),
    tr(["---", "---:", "---", "---:", "---:", "---:"]),
  )
  for (let round = 0; round < OBS_ROUNDS; round++) {
    for (const entry of servers) {
      const r = entry.runs[round]!
      out.push(
        tr([
          `${entry.variant.label}, ${entry.preset.preset}`,
          round + 1,
          r.load,
          fmtN(r.rps),
          fmtN(r.p99Ms, 1),
          `${fmtN(r.ok)} / ${fmtN(r.total)}`,
        ]),
      )
    }
  }
  out.push("", OBS_END, "")
  return out.join("\n")
}

async function existingObservabilitySection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(OBS_START)
  const end = text.indexOf(OBS_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + OBS_END.length)}\n`
}

const RR_START = "<!-- react-rounds:start -->"
const RR_END = "<!-- react-rounds:end -->"
const RR_RECORD_START = "<!-- react-rounds-record:start -->"
const RR_RECORD_END = "<!-- react-rounds-record:end -->"
const RR_ROUNDS = 5
const RR_ROUTE = "/posts"

async function reactRoundsScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`react-rounds scenario, load at start: ${loadAtStart}`)

  const entries = ["astro-node", "hamur-react-bun", "hamur-react-node"].map((id) => ({
    config: CONFIGS.find((c) => c.id === id)!,
    server: undefined as Server | undefined,
    runs: [] as OhaResult[],
  }))
  const astro = entries[0]!
  const hamurBun = entries[1]!
  const prepared = {} as Record<string, Awaited<ReturnType<typeof prepare>>>
  try {
    for (const app of ["astro", "hamur-react"] as const) {
      prepared[app] = await prepare(app)
      const { dir } = prepared[app]
      if (isHamur(app)) {
        for (const preset of ["bun", "node"]) {
          await clean(dir)
          run(buildCommand(app, preset), dir, { NODE_ENV: "production" })
          await rm(join(dir, `.output-${preset}`), { recursive: true, force: true })
          await cp(join(dir, ".output"), join(dir, `.output-${preset}`), { recursive: true })
        }
      } else {
        await clean(dir)
        run(buildCommand(app), dir, { NODE_ENV: "production", ASTRO_TELEMETRY_DISABLED: "1" })
      }
    }
    for (const entry of entries) entry.server = await startServer(prepared[entry.config.app]!.dir, entry.config)
    const html = await (await fetch(`${astro.server!.origin}${RR_ROUTE}`)).text()
    if (!html.includes("<h2>Post 20</h2>")) throw new Error("Astro /posts did not server-render the posts")
    for (const entry of entries) oha(`${entry.server!.origin}${RR_ROUTE}`, WARMUP)
    for (let round = 1; round <= RR_ROUNDS; round++) {
      for (const entry of entries) {
        const load = loadNow()
        const r = oha(`${entry.server!.origin}${RR_ROUTE}`, DURATION)
        entry.runs.push({ ...r, load })
        console.log(
          `round ${round} ${entry.config.id}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
        )
      }
    }
  } finally {
    for (const entry of entries) await entry.server?.stop()
  }

  const loadAtEnd = loadNow()
  const rev = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const dirty = run(["git", "status", "--porcelain", "--untracked-files=no"], REPO).trim() !== ""
  const commit = dirty ? `${rev}-dirty` : rev
  const nodeVersion = run(["node", "--version"], REPO).trim()
  const astroVersion = pkg.devDependencies.astro
  const ohaText = process.env.BENCH_OHA
    ? `native oha binary \`${process.env.BENCH_OHA}\` (\`${run([process.env.BENCH_OHA, "--version"], REPO).trim()}\`)`
    : `oha image \`${OHA_IMAGE}\``
  const ratios = Array.from({ length: RR_ROUNDS }, (_, i) => hamurBun.runs[i]!.rps / astro.runs[i]!.rps)
  const out: string[] = [RR_START, "", "### After: the last react-rounds run", ""]
  out.push(
    "Written by `bun bench/run.ts react-rounds`; a rerun replaces this part only, and the Before record, the changes and the profile around it stay.",
    "",
    tr([
      "Server",
      `SSR \`${RR_ROUTE}\`, req/s, median of ${RR_ROUNDS}`,
      "Lowest req/s",
      "Highest req/s",
      "p99 latency (ms), median",
    ]),
    tr(["---", "---:", "---:", "---:", "---:"]),
  )
  for (const entry of entries) {
    const rps = entry.runs.map((r) => r.rps)
    out.push(
      tr([
        entry.config.label,
        fmtN(median(rps)),
        fmtN(Math.min(...rps)),
        fmtN(Math.max(...rps)),
        fmtN(median(entry.runs.map((r) => r.p99Ms)), 1),
      ]),
    )
  }
  out.push(
    "",
    tr(["Round", "Astro req/s", "Hamur bun req/s", "Hamur node req/s", "Hamur bun / Astro"]),
    tr(["---:", "---:", "---:", "---:", "---:"]),
  )
  for (let i = 0; i < RR_ROUNDS; i++)
    out.push(tr([i + 1, ...entries.map((e) => fmtN(e.runs[i]!.rps)), fmtN(ratios[i]!, 3)]))
  out.push(tr(["Median", "", "", "", fmtN(median(ratios), 3)]), "")
  out.push(
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Node ${nodeVersion}, Astro ${astroVersion}, Hamur at commit ${commit} (workspace, not published), oha: ${ohaText}.`,
    `- Servers: the Astro app (\`bench/astro-app\`, \`@astrojs/node\` standalone on Node) and the Hamur React app (\`bench/hamur-react-app\`) built with \`--preset bun\` and \`--preset node\`, started the way the React table starts them. All ${entries.length} run at the same time.`,
    `- Throughput: each server is warmed for ${WARMUP} s on \`${RR_ROUTE}\`, then ${RR_ROUNDS} rounds run one after another (every server once per round, in the order of the table), \`-z ${DURATION}s -c ${CONNECTIONS}\` with the oha above. The ratio is Hamur bun preset over Astro inside one round; the table shows the median of the ${RR_ROUNDS} rounds and the lowest and highest values.`,
    "- Read it as relative: this is a shared machine and a figure moves with its load. oha runs on the same host as the servers.",
    "",
    "#### Every react-rounds run (After)",
    "",
    tr(["Server", "Round", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]),
    tr(["---", "---:", "---", "---:", "---:", "---:"]),
  )
  for (let round = 0; round < RR_ROUNDS; round++) {
    for (const entry of entries) {
      const r = entry.runs[round]!
      out.push(
        tr([entry.config.label, round + 1, r.load, fmtN(r.rps), fmtN(r.p99Ms, 1), `${fmtN(r.ok)} / ${fmtN(r.total)}`]),
      )
    }
  }
  out.push("", RR_END, "")
  return out.join("\n")
}

async function existingReactRoundsSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const recordStart = text.indexOf(RR_RECORD_START)
  const recordEnd = text.indexOf(RR_RECORD_END)
  if (recordStart !== -1 && recordEnd !== -1) return `${text.slice(recordStart, recordEnd + RR_RECORD_END.length)}\n`
  const start = text.indexOf(RR_START)
  const end = text.indexOf(RR_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + RR_END.length)}\n`
}

const I18N_START = "<!-- i18n:start -->"
const I18N_END = "<!-- i18n:end -->"
const I18N_STAGES_END = "<!-- i18n-stages:end -->"
const I18N_ROUNDS = 5
const I18N_CODES = ["en", "fr", "de", "es", "ar", "ja"]

function i18nMessages(code: string): string {
  const messages: Record<string, unknown> = {
    nav: { home: `Home ${code}`, posts: `Posts ${code}` },
    posts: {
      title: `Posts (${code})`,
      count: "{count, plural, =0 {No posts} one {# post} other {# posts}}",
      updated: "Updated {at, date, medium}",
    },
    footer: { rights: `All rights reserved (${code})`, contact: "Write to {name}" },
  }
  for (let i = 0; i < 20; i++)
    messages[`filler${i}`] = `A sentence of about ten words that fills the ${code} catalog, number ${i}.`
  return JSON.stringify(messages, null, 2)
}

function i18nConfig(codes: string[]): string {
  return `import i18n from "@hamur/i18n";
export default {
  framework: "react",
  modules: [i18n],
  i18n: { locales: ${JSON.stringify(codes)}, defaultLocale: "en", baseUrl: "https://bench.example" },
};
`
}

async function i18nApp(base: string, name: string, codes: string[]): Promise<string> {
  const dir = join(WORK, `hamur-react-i18n-${name}`)
  await rm(dir, { recursive: true, force: true })
  await cp(base, dir, { recursive: true })
  await writeFile(join(dir, "hamur.config.ts"), i18nConfig(codes))
  await mkdir(join(dir, "locales"), { recursive: true })
  for (const code of codes) await writeFile(join(dir, "locales", `${code}.json`), i18nMessages(code))
  const page = join(dir, "app/pages/posts.tsx")
  const source = await readFile(page, "utf8")
  const next = source
    .replace(
      'import { useData } from "@hamur/adapter-react";',
      'import { useData } from "@hamur/adapter-react";\nimport { useI18n } from "@hamur/i18n/react";',
    )
    .replace("const posts = useData", "const { t } = useI18n();\n  const posts = useData")
    .replace("<h1>Posts</h1>", '<h1>{t("posts.title")}</h1>')
  if (next === source || !next.includes('t("posts.title")'))
    throw new Error("the i18n bench could not patch app/pages/posts.tsx")
  await writeFile(page, next)
  return dir
}

async function buildFor(dir: string, preset: string) {
  await clean(dir)
  run(buildCommand("hamur-react", preset), dir, { NODE_ENV: "production" })
  await rm(join(dir, `.output-${preset}`), { recursive: true, force: true })
  await cp(join(dir, ".output"), join(dir, `.output-${preset}`), { recursive: true })
}

async function i18nScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`i18n scenario, load at start: ${loadAtStart}`)

  const presets = [
    { preset: "bun", runtime: "bun", title: "bun preset, on Bun" },
    { preset: "node", runtime: "node", title: "node preset, on Node" },
  ]
  const base = await prepare("hamur-react")
  const plainDir = join(WORK, "hamur-react-i18n-plain")
  await rm(plainDir, { recursive: true, force: true })
  await cp(base.dir, plainDir, { recursive: true })
  const twoDir = await i18nApp(base.dir, "2", I18N_CODES.slice(0, 2))
  const sixDir = await i18nApp(base.dir, "6", I18N_CODES)

  type Row = {
    id: string
    label: string
    path: string
    preset: (typeof presets)[number]
    server: Server
    runs: OhaResult[]
  }
  const rows: Row[] = []
  const servers: Server[] = []
  let bytes: { label: string; client: Awaited<ReturnType<typeof measureClient>> }[] = []
  try {
    for (const preset of presets) {
      await buildFor(plainDir, preset.preset)
      await buildFor(twoDir, preset.preset)
      const start = async (dir: string) => {
        const server = await startProcess(
          dir,
          [preset.runtime, join(`.output-${preset.preset}`, "server/index.mjs")],
          freePort(),
          getRoot,
        )
        servers.push(server)
        return server
      }
      const plain = await start(plainDir)
      const two = await start(twoDir)
      rows.push({ id: "plain", label: "Without the module, `/posts`", path: "/posts", preset, server: plain, runs: [] })
      rows.push({
        id: "default",
        label: "With the module, 2 locales, `/posts` (default locale)",
        path: "/posts",
        preset,
        server: two,
        runs: [],
      })
      rows.push({
        id: "fr",
        label: "With the module, 2 locales, `/fr/posts`",
        path: "/fr/posts",
        preset,
        server: two,
        runs: [],
      })
    }
    for (const row of rows) {
      const html = await (await fetch(`${row.server.origin}${row.path}`)).text()
      if (!html.includes("<h2>Post 20</h2>")) throw new Error(`${row.path} did not server-render the posts`)
    }
    await buildFor(sixDir, "bun")
    const six = await startProcess(sixDir, ["bun", join(".output-bun", "server/index.mjs")], freePort(), getRoot)
    servers.push(six)
    const plainServer = rows[0]!.server
    const twoServer = rows[1]!.server
    bytes = [
      { label: "Without the module, `/posts`", client: await measureClient(plainServer.origin, "/posts") },
      { label: "With the module, 2 locales, `/fr/posts`", client: await measureClient(twoServer.origin, "/fr/posts") },
      { label: "With the module, 6 locales, `/fr/posts`", client: await measureClient(six.origin, "/fr/posts") },
    ]
    for (const row of rows) oha(`${row.server.origin}${row.path}`, WARMUP)
    for (let round = 1; round <= I18N_ROUNDS; round++) {
      for (const row of rows) {
        const load = loadNow()
        const r = oha(`${row.server.origin}${row.path}`, DURATION)
        row.runs.push({ ...r, load })
        console.log(
          `round ${round} ${row.id} ${row.preset.preset}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
        )
      }
    }
  } finally {
    for (const server of servers) await server.stop()
  }

  const loadAtEnd = loadNow()
  const rev = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const dirty = run(["git", "status", "--porcelain", "--untracked-files=no"], REPO).trim() !== ""
  const commit = dirty ? `${rev}-dirty` : rev
  const nodeVersion = run(["node", "--version"], REPO).trim()
  const ohaText = process.env.BENCH_OHA
    ? `native oha binary \`${process.env.BENCH_OHA}\` (\`${run([process.env.BENCH_OHA, "--version"], REPO).trim()}\`)`
    : `oha image \`${OHA_IMAGE}\``
  const pct = (value: number, reference: number) =>
    `${value >= reference ? "+" : ""}${fmtN(((value - reference) / reference) * 100, 1)} %`
  const out: string[] = [I18N_START, "", "## i18n overhead", ""]
  out.push(
    'What `@hamur/i18n` costs on the React app of the tables above (`bench/hamur-react-app`): `/posts` without the module against `/fr/posts` with it, both rendered on the server, and the client bytes of the localized page with 2 and with 6 locales. The numbers are information only; no target is set and nothing in the code was changed for them. A difference beyond the lowest to highest range is explained under "Where the difference comes from" after this section. Regenerate this section alone with `bun bench/run.ts i18n`.',
    "",
  )
  for (const preset of presets) {
    const set = rows.filter((row) => row.preset === preset)
    const reference = set.find((row) => row.id === "plain")!
    const refRps = reference.runs.map((r) => r.rps)
    const refMedian = median(refRps)
    out.push(`### Hamur, ${preset.title}`, "")
    out.push(
      tr([
        "",
        `SSR, req/s, median of ${I18N_ROUNDS}`,
        "Lowest to highest req/s",
        "p99 latency (ms), median",
        "req/s against the reference median",
      ]),
    )
    out.push(tr(["---", "---:", "---:", "---:", "---:"]))
    for (const row of set) {
      const rps = row.runs.map((r) => r.rps)
      out.push(
        tr([
          row.label,
          fmtN(median(rps)),
          `${fmtN(Math.min(...rps))} to ${fmtN(Math.max(...rps))}`,
          fmtN(median(row.runs.map((r) => r.p99Ms)), 1),
          row.id === "plain" ? "-" : pct(median(rps), refMedian),
        ]),
      )
    }
    out.push("")
  }
  out.push(
    "### Client bytes",
    "",
    tr(["", "Client JS, gzip (KB)", "Client JS, raw (KB)", "Files"]),
    tr(["---", "---:", "---:", "---:"]),
  )
  for (const entry of bytes)
    out.push(tr([entry.label, fmtN(entry.client.gzip / 1024, 2), fmtN(entry.client.raw / 1024, 2), entry.client.files]))
  out.push(
    "",
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Node ${nodeVersion}, Hamur at commit ${commit} (workspace, not published), oha: ${ohaText}.`,
    `- Apps: \`bench/hamur-react-app\` three times. The plain copy is untouched. The i18n copies add \`modules: [i18n]\` (imported from \`@hamur/i18n\`), \`i18n: { locales: [...], defaultLocale: "en", baseUrl: "https://bench.example" }\` (the first 2 of \`${I18N_CODES.join(", ")}\`, or all 6), a \`locales/<code>.json\` of 26 messages per locale (a plural, a date argument and 20 plain sentences) and a \`posts.tsx\` that renders its heading with \`useI18n().t("posts.title")\`. Built with \`bun packages/hamur/bin/hamur.ts build . --preset bun\` and \`--preset node\`; the 6-locale build is for the byte count only.`,
    `- Throughput: the ${rows.length} servers of the table run at the same time; each is warmed for ${WARMUP} s, then ${I18N_ROUNDS} rounds run one after another (every row once per round), \`-z ${DURATION}s -c ${CONNECTIONS}\` with the oha above. Every response was checked to contain \`<h2>Post 20</h2>\` before the runs. A difference between rows that lies inside the reference row's lowest to highest range is noise.`,
    "- Client bytes: the `src` of every `<script>` and the `href` of every `modulepreload` link in the HTML of the page, each fetched once and gzipped at level 6, as in the tables above. The server writes a `modulepreload` for the page's locale chunk, so that chunk is counted; the chunks of the other locales are not fetched.",
    "",
    "### Every i18n run",
    "",
    tr(["Server", "Round", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]),
    tr(["---", "---:", "---", "---:", "---:", "---:"]),
  )
  for (let round = 0; round < I18N_ROUNDS; round++) {
    for (const row of rows) {
      const r = row.runs[round]!
      out.push(
        tr([
          `${row.label}, ${row.preset.preset}`,
          round + 1,
          r.load,
          fmtN(r.rps),
          fmtN(r.p99Ms, 1),
          `${fmtN(r.ok)} / ${fmtN(r.total)}`,
        ]),
      )
    }
  }
  out.push("", I18N_END, "")
  return out.join("\n")
}

async function existingI18nSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(I18N_START)
  const end = text.indexOf(I18N_END)
  if (start === -1 || end === -1) return ""
  const stages = text.indexOf(I18N_STAGES_END)
  const last = stages > end ? stages + I18N_STAGES_END.length : end + I18N_END.length
  return `${text.slice(start, last)}\n`
}

const AC_START = "<!-- asynccontext:start -->"
const AC_END = "<!-- asynccontext:end -->"
const AC_ROUNDS = 7
const AC_ROUTE = "/api/hello"
const AC_HELLO = `import { defineHandler } from "hamur/server";

export const hello = defineHandler({ route: "/api/hello", method: "GET", handler: () => ({ hello: "world" }) });
`
const AC_VARIANTS = [
  { id: "on", label: "`server.asyncContext: true` (the default)", config: `export default { framework: "vue" };\n` },
  {
    id: "off",
    label: "`server.asyncContext: false`",
    config: `export default { framework: "vue", server: { asyncContext: false } };\n`,
  },
]

/** The bun preset `/api/hello` with the request context on and off, in alternating runs. */
async function asyncContextScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`asynccontext scenario, load at start: ${loadAtStart}`)
  const base = await prepare("hamur")
  const entries: { variant: (typeof AC_VARIANTS)[number]; server: Server; runs: OhaResult[] }[] = []
  try {
    for (const variant of AC_VARIANTS) {
      const dir = join(WORK, `hamur-asynccontext-${variant.id}`)
      await rm(dir, { recursive: true, force: true })
      await cp(base.dir, dir, { recursive: true })
      await writeFile(join(dir, "hamur.config.ts"), variant.config)
      await writeFile(join(dir, "server/hello.ts"), AC_HELLO)
      await appendFile(join(dir, "server/index.ts"), `export { hello } from "./hello.ts";\n`)
      await clean(dir)
      run(buildCommand("hamur", "bun"), dir, { NODE_ENV: "production" })
      const probe = (origin: string) =>
        fetch(`${origin}${AC_ROUTE}`).then(
          async (r) => (await r.arrayBuffer(), r.status === 200),
          () => false,
        )
      entries.push({
        variant,
        server: await startProcess(dir, ["bun", join(".output", "server/index.mjs")], freePort(), probe),
        runs: [],
      })
    }
    for (const entry of entries) oha(`${entry.server.origin}${AC_ROUTE}`, WARMUP)
    for (let round = 1; round <= AC_ROUNDS; round++) {
      const order = round % 2 === 1 ? entries : [...entries].reverse()
      for (const entry of order) {
        const load = loadNow()
        const r = oha(`${entry.server.origin}${AC_ROUTE}`, DURATION)
        entry.runs.push({ ...r, load })
        console.log(
          `round ${round} ${entry.variant.id}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
        )
      }
    }
  } finally {
    for (const entry of entries) await entry.server.stop()
  }

  const loadAtEnd = loadNow()
  const commit = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const [on, off] = entries as [(typeof entries)[number], (typeof entries)[number]]
  const rpsOf = (entry: (typeof entries)[number]) => entry.runs.map((r) => r.rps)
  const onMedian = median(rpsOf(on))
  const offMedian = median(rpsOf(off))
  const spread = Math.max(...rpsOf(off)) - Math.min(...rpsOf(off))
  const loss = offMedian - onMedian
  const flip = loss > spread
  const noisy = spread / offMedian > 0.1
  const out: string[] = [AC_START, "", "## Request context overhead", ""]
  out.push(
    `What the request context costs: the bun preset \`GET ${AC_ROUTE}\` of \`bench/hamur-app\` (a server route that returns \`{ hello: "world" }\`), built once with \`server.asyncContext: true\` and once with \`false\`. Regenerate this section alone with \`bun bench/run.ts asynccontext\`.`,
    "",
    tr([
      "",
      `req/s, median of ${AC_ROUNDS}`,
      "Lowest to highest req/s",
      "p99 latency (ms), median",
      "req/s against the off median",
    ]),
    tr(["---", "---:", "---:", "---:", "---:"]),
  )
  for (const entry of entries) {
    const rps = rpsOf(entry)
    const delta = ((median(rps) - offMedian) / offMedian) * 100
    out.push(
      tr([
        entry.variant.label,
        fmtN(median(rps)),
        `${fmtN(Math.min(...rps))} to ${fmtN(Math.max(...rps))}`,
        fmtN(median(entry.runs.map((r) => r.p99Ms)), 1),
        entry === off ? "-" : `${delta >= 0 ? "+" : ""}${fmtN(delta, 1)} %`,
      ]),
    )
  }
  out.push(
    "",
    `- Verdict: the run-to-run spread is the off build's highest minus lowest run, ${fmtN(spread)} req/s; the on median is ${fmtN(Math.abs(loss))} req/s ${loss > 0 ? "below" : "above"} the off median. ${flip ? "**The loss is beyond the spread: the default becomes `false`.**" : noisy ? `The spread is ${fmtN((spread / offMedian) * 100, 0)} % of the off median, so this run is too noisy to call: the result is inconclusive under load and the default stays \`true\`; repeat it on a quiet machine.` : "The loss is inside the spread: the default stays `true`."}`,
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Hamur at commit ${commit} (workspace, not published), oha image \`${OHA_IMAGE}\`.`,
    `- Method: both servers run at the same time (\`bun .output/server/index.mjs\`, \`bun packages/hamur/bin/hamur.ts build . --preset bun\`). Each is warmed for ${WARMUP} s, then ${AC_ROUNDS} rounds run one after another, each round running both builds once, \`-z ${DURATION}s -c ${CONNECTIONS}\`; odd rounds start with the on build and even rounds with the off build, so the two alternate and a load spike lands on both.`,
    "",
    "### Every request context run",
    "",
    tr(["Build", "Round", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]),
    tr(["---", "---:", "---", "---:", "---:", "---:"]),
  )
  for (let round = 0; round < AC_ROUNDS; round++) {
    for (const entry of entries) {
      const r = entry.runs[round]!
      out.push(
        tr([entry.variant.id, round + 1, r.load, fmtN(r.rps), fmtN(r.p99Ms, 1), `${fmtN(r.ok)} / ${fmtN(r.total)}`]),
      )
    }
  }
  out.push("", AC_END, "")
  return out.join("\n")
}

const BC_START = "<!-- bun-compile:start -->"
const BC_END = "<!-- bun-compile:end -->"

async function existingBunCompileSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(BC_START)
  const end = text.indexOf(BC_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + BC_END.length)}\n`
}

async function existingAsyncContextSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(AC_START)
  const end = text.indexOf(AC_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + AC_END.length)}\n`
}

const BS_START = "<!-- build-scale:start -->"
const BS_END = "<!-- build-scale:end -->"
const BS_SIZES = (process.env.SIZES ?? "1000,5000,10000").split(",").map(Number)
const BS_RUNS = Number(process.env.RUNS ?? 3)

interface OutStats {
  files: number
  kb: number
  gzipKb: number
}

function clientJsStats(dir: string): OutStats {
  const stats = { files: 0, kb: 0, gzipKb: 0 }
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const path = join(d, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (path.endsWith(".js")) {
        const buf = readFileSync(path)
        stats.files++
        stats.kb += buf.length / 1024
        stats.gzipKb += gzipSync(buf).length / 1024
      }
    }
  }
  walk(dir)
  return stats
}

interface ScaleRow {
  n: number
  label: string
  cold: number[]
  second: number
  rssMb: number | null
  out: OutStats
}

async function measureRow(
  n: number,
  label: string,
  dir: string,
  clean: string[],
  steps: string[][],
  outDir: () => string,
): Promise<ScaleRow> {
  const cold: number[] = []
  let rssMb: number | null = null
  const pass = () => {
    let seconds = 0
    for (const step of steps) {
      const r = timedRun(step, dir)
      seconds += r.seconds
      if (r.rssMb !== null) rssMb = Math.max(rssMb ?? 0, r.rssMb)
    }
    return seconds
  }
  for (let i = 0; i < BS_RUNS; i++) {
    for (const name of clean) await rm(join(dir, name), { recursive: true, force: true })
    cold.push(pass())
  }
  const second = pass()
  const row = { n, label, cold, second, rssMb, out: clientJsStats(outDir()) }
  console.log(`${fmtN(n)} ${label}: ${fmtN(median(cold), 2)} s`)
  return row
}

async function existingBuildScaleSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(BS_START)
  const end = text.indexOf(BS_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + BS_END.length)}\n`
}

async function buildScaleScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`build-scale scenario, load at start: ${loadAtStart}`)
  const root = join(WORK, "scale")
  const hamurBin = ["bun", join(REPO, "packages/hamur/bin/hamur.ts")]
  const floorScript = join(BENCH, "scale-floor.ts")
  const phasesScript = join(BENCH, "scale-phases.ts")
  const viteDeps = ["vite", "@vitejs/plugin-react", "react", "react-dom"]
  const rows: ScaleRow[] = []
  const phaseRows: { n: number; context: number[]; client: number[]; server: number[]; secondTotal: number }[] = []
  let viteSkipped: string | null = pkg.devDependencies.vite ? null : "skipped: vite not installed"
  const floorOnePlugin = new Map<number, number>()
  const hamurPhases = new Map<number, number>()

  for (const n of BS_SIZES) {
    const floorDir = join(root, `floor-${n}`)
    await rm(floorDir, { recursive: true, force: true })
    await mkdir(join(floorDir, "src"), { recursive: true })
    await writeFile(
      join(floorDir, "package.json"),
      JSON.stringify(
        {
          name: `scale-floor-${n}`,
          private: true,
          type: "module",
          dependencies: Object.fromEntries(viteDeps.map((name) => [name, pkg.devDependencies[name]!])),
        },
        null,
        2,
      ),
    )
    await writeFile(
      join(floorDir, "index.html"),
      `<!doctype html><html><head><meta charset="utf-8"><title>scale</title></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n`,
    )
    await writeFile(
      join(floorDir, "vite.config.ts"),
      `import react from "@vitejs/plugin-react";\nimport { defineConfig } from "vite";\nexport default defineConfig({ plugins: [react()], logLevel: "warn" });\n`,
    )
    await writeFile(join(floorDir, "src/App.tsx"), floorAppSource(n))
    await writeFile(
      join(floorDir, "src/main.tsx"),
      `import { hydrateRoot } from "react-dom/client";\nimport { App } from "./App";\nhydrateRoot(document.getElementById("root")!, <App />);\n`,
    )
    await writeFile(
      join(floorDir, "src/entry-server.tsx"),
      `import { renderToString } from "react-dom/server";\nimport { App } from "./App";\nexport const render = () => renderToString(<App />);\n`,
    )
    await generateTree(join(floorDir, "src/tree"), n)
    const installed = Bun.spawnSync(["bun", "install"], { cwd: floorDir, stdout: "pipe", stderr: "pipe" })
    if (installed.exitCode !== 0)
      throw new Error(`bun install (cwd ${floorDir}) exited ${installed.exitCode}\n${installed.stderr}`)
    const viteJs = join(floorDir, "node_modules/vite/bin/vite.js")

    const floor = (label: string, mode: "client" | "ssr", plugins: number) =>
      measureRow(
        n,
        label,
        floorDir,
        ["floor-dist", "floor-dist-server"],
        [["bun", floorScript, floorDir, mode, String(plugins)]],
        () => join(floorDir, "floor-dist"),
      )
    rows.push(await floor("Floor, client", "client", 0))
    rows.push(await floor("Floor, client and server", "ssr", 0))
    const one = await floor("Floor, client and server, 1 no-op `onLoad` on `.tsx`", "ssr", 1)
    rows.push(one)
    floorOnePlugin.set(n, median(one.cold))
    rows.push(await floor("Floor, client and server, 6 no-op `onLoad` on `.tsx`", "ssr", 6))

    const hamurDir = join(root, `hamur-${n}`)
    await rm(hamurDir, { recursive: true, force: true })
    await mkdir(join(hamurDir, "app/pages"), { recursive: true })
    await writeFile(
      join(hamurDir, "package.json"),
      JSON.stringify(
        {
          name: `scale-hamur-${n}`,
          private: true,
          type: "module",
          dependencies: Object.fromEntries(["react", "react-dom"].map((name) => [name, pkg.devDependencies[name]!])),
        },
        null,
        2,
      ),
    )
    await writeFile(join(hamurDir, "hamur.config.ts"), `export default { framework: "react" };\n`)
    await writeFile(join(hamurDir, "app/pages/index.tsx"), pageSource(n))
    await generateTree(join(hamurDir, "app/tree"), n)
    run(["bun", "install"], hamurDir)
    for (const name of ["react", "react-dom"])
      await rm(join(hamurDir, "node_modules", name), { recursive: true, force: true })
    await linkPackages(hamurDir)

    const cleanHamur = async () => {
      for (const name of [".output", ".hamur"]) await rm(join(hamurDir, name), { recursive: true, force: true })
    }
    const phase = { n, context: [] as number[], client: [] as number[], server: [] as number[], secondTotal: 0 }
    let phasesRss: number | null = null
    let clientDir = ""
    const phasesOnce = () => {
      const r = timedRun(["bun", phasesScript, hamurDir], REPO)
      if (r.rssMb !== null) phasesRss = Math.max(phasesRss ?? 0, r.rssMb)
      const out = JSON.parse(r.stdout.trim().split("\n").at(-1)!) as {
        context: number
        client: number
        server: number
        clientDir: string
      }
      clientDir = out.clientDir
      return out
    }
    for (let i = 0; i < BS_RUNS; i++) {
      await cleanHamur()
      const out = phasesOnce()
      phase.context.push(out.context)
      phase.client.push(out.client)
      phase.server.push(out.server)
    }
    const again = phasesOnce()
    phase.secondTotal = again.context + again.client + again.server
    const totals = phase.context.map((c, i) => c + phase.client[i]! + phase.server[i]!)
    hamurPhases.set(n, median(totals))
    phaseRows.push(phase)
    rows.push({
      n,
      label: "Hamur, `createContext` + `buildClient` + `buildServer` (one process)",
      cold: totals,
      second: phase.secondTotal,
      rssMb: phasesRss,
      out: clientJsStats(clientDir),
    })
    console.log(`${fmtN(n)} Hamur phases: ${fmtN(median(totals), 2)} s`)

    rows.push(
      await measureRow(
        n,
        "Hamur, `hamur build --preset bun`",
        hamurDir,
        [".output", ".hamur"],
        [[...hamurBin, "build", ".", "--preset", "bun"]],
        () => join(hamurDir, ".output/public"),
      ),
    )

    if (!viteSkipped && !(await Bun.file(viteJs).exists())) viteSkipped = "skipped: vite not installed"
    if (!viteSkipped) {
      const vite = ["node", viteJs]
      const viteClean = ["dist", "dist-server", "node_modules/.vite"]
      rows.push(
        await measureRow(n, "Vite 8, client (information only)", floorDir, viteClean, [[...vite, "build"]], () =>
          join(floorDir, "dist"),
        ),
      )
      rows.push(
        await measureRow(
          n,
          "Vite 8, client and `--ssr` (information only)",
          floorDir,
          viteClean,
          [
            [...vite, "build"],
            [...vite, "build", "--ssr", "src/entry-server.tsx", "--outDir", "dist-server"],
          ],
          () => join(floorDir, "dist"),
        ),
      )
    }
  }

  const loadAtEnd = loadNow()
  const nodeVersion = Bun.spawnSync(["node", "--version"], { stdout: "pipe" }).stdout.toString().trim()
  const commit = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const out: string[] = [BS_START, "", "## Build scale", ""]
  out.push(
    `What a Hamur build costs over the build floor: the same generated tree of N React components (a binary tree, every tenth with \`useState\` and a button) built by plain \`Bun.build\` and by Hamur. Regenerate this section alone with \`bun bench/run.ts build-scale\`; \`SIZES\` and \`RUNS\` override the sizes and the number of cold runs.`,
    "",
    tr([
      "Components",
      "Build",
      `Cold, median of ${BS_RUNS} (runs)`,
      "Second run",
      "Peak RSS",
      "Client JS files",
      "Client JS raw / gzip",
    ]),
    tr(["---:", "---", "---", "---:", "---:", "---:", "---"]),
  )
  for (const r of rows)
    out.push(
      tr([
        fmtN(r.n),
        r.label,
        `${fmtN(median(r.cold), 2)} s (${r.cold.map((s) => fmtN(s, 2)).join(", ")})`,
        `${fmtN(r.second, 2)} s`,
        r.rssMb === null ? "n/a" : `${fmtN(r.rssMb)} MB`,
        r.out.files,
        `${fmtN(r.out.kb)} KB / ${fmtN(r.out.gzipKb)} KB`,
      ]),
    )
  if (viteSkipped) out.push("", `Vite 8 rows ${viteSkipped}.`)
  out.push(
    "",
    "### Hamur phases, in one process",
    "",
    "The three phases of a build, timed inside one process (no prerender, no preset output).",
    "",
    tr(["Components", "createContext, median (runs)", "buildClient, median (runs)", "buildServer, median (runs)"]),
    tr(["---:", "---", "---", "---"]),
  )
  const cell = (xs: number[]) => `${fmtN(median(xs), 2)} s (${xs.map((s) => fmtN(s, 2)).join(", ")})`
  for (const p of phaseRows) out.push(tr([fmtN(p.n), cell(p.context), cell(p.client), cell(p.server)]))
  const biggest = Math.max(...BS_SIZES)
  const over = hamurPhases.get(biggest)! - floorOnePlugin.get(biggest)!
  const line = verdict(biggest, over, BUDGET_SECONDS)
  out.push(
    "",
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Node ${nodeVersion}, React ${pkg.devDependencies.react}, Vite ${pkg.devDependencies.vite ?? "n/a"}, Hamur at commit ${commit} (workspace, not published).`,
    `- Method: every cold run removes the output and cache directories first; "second run" is one more run with them left. The floor with 1 no-op \`onLoad\` is the reference: one plugin callback per \`.tsx\` file that reads the file and returns \`undefined\`. Peak RSS is \`/usr/bin/time -f %M\` where it exists (the largest of the build's processes). Client JS gzip sums each file gzipped alone. The Vite rows are information only.`,
    "",
    line,
    "",
    BS_END,
    "",
  )
  if (viteSkipped) console.log(`Vite 8 rows ${viteSkipped}`)
  console.log(line)
  return out.join("\n")
}

const CB_START = "<!-- client-bytes:start -->"
const CB_END = "<!-- client-bytes:end -->"
const CB_SIZES = (process.env.SIZES ?? "1000").split(",").map(Number)
const CB_FIXTURES = ["html", "preact", "react", "solid", "svelte", "vue"]
const CB_RUNTIME_ROW_BYTES = 2048

async function existingLargeAppSections(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  let kept = ""
  for (const framework of ["react", "vue"]) {
    const { start, end } = largeAppMarkers(framework)
    const from = text.indexOf(start)
    const to = text.indexOf(end)
    if (from !== -1 && to !== -1) kept += `\n${text.slice(from, to + end.length)}\n`
  }
  return kept
}

async function existingClientBytesSection(): Promise<string> {
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(CB_START)
  const end = text.indexOf(CB_END)
  return start === -1 || end === -1 ? "" : `${text.slice(start, end + CB_END.length)}\n`
}

async function hamurClientBytes(dir: string): Promise<ClientBytes> {
  const clean = async () => {
    for (const name of [".output", ".hamur"]) await rm(join(dir, name), { recursive: true, force: true })
  }
  const written = join(dir, "client-written")
  await rm(written, { recursive: true, force: true })
  await clean()
  run(["bun", join(REPO, "packages/hamur/bin/hamur.ts"), "build", ".", "--preset", "bun"], dir, {
    NODE_ENV: "production",
  })
  await cp(join(dir, ".output/public/_hamur"), written, { recursive: true })
  await clean()
  const mapped = run(["bun", join(BENCH, "client-bytes-build.ts"), dir], REPO, { NODE_ENV: "production" })
    .trim()
    .split("\n")
    .at(-1)!
  const closure = JSON.parse(await readFile(join(mapped, ENTRY_CLOSURE_FILE), "utf8")) as string[]
  return clientBytes(written, mapped, dir, new Set(closure))
}

async function floorClientBytes(dir: string): Promise<ClientBytes> {
  const floorScript = join(BENCH, "scale-floor.ts")
  run(["bun", floorScript, dir, "client", "0"], dir)
  run(["bun", floorScript, dir, "client", "0", "maps"], dir)
  return clientBytes(join(dir, "floor-dist"), join(dir, "floor-dist-maps"), dir)
}

const rowsOf = (bytes: ClientBytesPart, pick: (key: string) => boolean) =>
  Buffer.concat([...bytes.rows].filter(([key]) => pick(key)).map(([, value]) => value))
const kbCell = (n: number) => fmtN(kb(n), 1)
const signed = (n: number) => (n < 0 ? "-" : "") + fmtN(Math.abs(kb(n)), 1)

function scaleTable(hamur: ClientBytes, floor: ClientBytes): string[] {
  const names = (bytes: ClientBytes, prefix: string) =>
    [...bytes.rows.keys()].filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length))
  const own = (bytes: ClientBytes, key: string) => bytes.rows.get(key) ?? Buffer.alloc(0)
  const table: { label: string; hamur: Buffer; entry: Buffer; floor: Buffer }[] = []
  const entryOwn = (key: string) => hamur.entry.rows.get(key) ?? Buffer.alloc(0)
  const line = (label: string, key: string) =>
    table.push({ label, hamur: own(hamur, key), entry: entryOwn(key), floor: own(floor, key) })
  for (const name of [...new Set([...names(hamur, "package:"), ...names(floor, "package:")])].sort())
    line(`\`${name}\``, `package:${name}`)
  const runtime = names(hamur, "runtime:").sort(
    (a, b) => own(hamur, `runtime:${b}`).length - own(hamur, `runtime:${a}`).length,
  )
  const large = runtime.filter((name) => own(hamur, `runtime:${name}`).length >= CB_RUNTIME_ROW_BYTES)
  const small = runtime.filter((name) => !large.includes(name))
  for (const name of large) line(`Hamur runtime \`${name}\``, `runtime:${name}`)
  if (small.length)
    table.push({
      label: `other runtime modules (${small.length})`,
      hamur: Buffer.concat(small.map((name) => own(hamur, `runtime:${name}`))),
      entry: Buffer.concat(small.map((name) => entryOwn(`runtime:${name}`))),
      floor: Buffer.alloc(0),
    })
  for (const name of names(hamur, "adapter:").sort()) line(`adapter \`${name}\``, `adapter:${name}`)
  line("app tree", "app")
  if (own(hamur, "other").length || own(floor, "other").length) line("other inputs", "other")
  line("glue", "glue")
  const out = [
    tr([
      "Row",
      "Hamur raw KB",
      "Hamur gzip KB",
      "Entry closure raw KB",
      "Entry closure gzip KB",
      "Floor raw KB",
      "Floor gzip KB",
      "Δ entry closure raw KB",
      "Δ entry closure gzip KB",
    ]),
    tr(["---", "---:", "---:", "---:", "---:", "---:", "---:", "---:", "---:"]),
  ]
  const cells = (
    label: string,
    h: { raw: number; gzip: number },
    e: { raw: number; gzip: number },
    f: { raw: number; gzip: number },
    bold = false,
  ) => {
    const row = [
      label,
      kbCell(h.raw),
      kbCell(h.gzip),
      kbCell(e.raw),
      kbCell(e.gzip),
      kbCell(f.raw),
      kbCell(f.gzip),
      signed(e.raw - f.raw),
      signed(e.gzip - f.gzip),
    ]
    return tr(bold ? row.map((cell) => `**${cell}**`) : row)
  }
  for (const row of table) out.push(cells(row.label, rowSize(row.hamur), rowSize(row.entry), rowSize(row.floor)))
  out.push(cells("client JS, each file gzipped alone", hamur, hamur.entry, floor.entry, true))
  return out
}

async function clientBytesScenario(): Promise<string> {
  const loadAtStart = loadNow()
  const startedAt = new Date()
  console.log(`client-bytes scenario, load at start: ${loadAtStart}`)
  const root = join(WORK, "client-bytes")
  const sections: string[] = []
  const install = async (dir: string, name: string) => {
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify(
        {
          name,
          private: true,
          type: "module",
          dependencies: Object.fromEntries(["react", "react-dom"].map((dep) => [dep, pkg.devDependencies[dep]!])),
        },
        null,
        2,
      ),
    )
    run(["bun", "install"], dir)
  }

  for (const n of CB_SIZES) {
    console.log(`N = ${fmtN(n)}: floor`)
    const floorDir = join(root, `floor-${n}`)
    await rm(floorDir, { recursive: true, force: true })
    await mkdir(join(floorDir, "src"), { recursive: true })
    await writeFile(join(floorDir, "src/App.tsx"), floorAppSource(n))
    await writeFile(
      join(floorDir, "src/main.tsx"),
      `import { hydrateRoot } from "react-dom/client";\nimport { App } from "./App";\nhydrateRoot(document.getElementById("root")!, <App />);\n`,
    )
    await generateTree(join(floorDir, "src/tree"), n)
    await install(floorDir, `client-bytes-floor-${n}`)
    const floor = await floorClientBytes(floorDir)

    console.log(`N = ${fmtN(n)}: Hamur`)
    const hamurDir = join(root, `hamur-${n}`)
    await rm(hamurDir, { recursive: true, force: true })
    await mkdir(join(hamurDir, "app/pages"), { recursive: true })
    await writeFile(join(hamurDir, "hamur.config.ts"), `export default { framework: "react" };\n`)
    await writeFile(join(hamurDir, "app/pages/index.tsx"), pageSource(n))
    await generateTree(join(hamurDir, "app/tree"), n)
    await install(hamurDir, `client-bytes-hamur-${n}`)
    for (const name of ["react", "react-dom"])
      await rm(join(hamurDir, "node_modules", name), { recursive: true, force: true })
    await linkPackages(hamurDir)
    const hamur = await hamurClientBytes(hamurDir)
    sections.push(
      `### The scale app at N = ${fmtN(n)}`,
      "",
      `Hamur wrote ${hamur.files} client JS files (${fmtN(hamur.raw)} bytes raw), ${hamur.entry.files} of them in the entry closure (${fmtN(hamur.entry.raw)} bytes); the floor wrote ${floor.files} (${fmtN(floor.raw)} bytes), all of it its entry. The raw bytes of the rows add up to each total to the byte, for the written files and for the entry closure.`,
      "",
      ...scaleTable(hamur, floor),
      "",
    )
  }

  const fixtureRows: string[] = []
  const cell = (bytes: Buffer) => {
    const size = rowSize(bytes)
    return `${kbCell(size.raw)} / ${kbCell(size.gzip)}`
  }
  for (const name of CB_FIXTURES) {
    console.log(`conformance-${name}`)
    const dir = join(root, `conformance-${name}`)
    await rm(dir, { recursive: true, force: true })
    await cp(join(REPO, "tests/fixtures", `conformance-${name}`), dir, {
      recursive: true,
      filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(dir)
    const bytes = await hamurClientBytes(dir)
    fixtureRows.push(
      tr([
        `conformance-${name}`,
        bytes.files,
        `${kbCell(bytes.raw)} / ${kbCell(bytes.gzip)}`,
        `${kbCell(bytes.entry.raw)} / ${kbCell(bytes.entry.gzip)}`,
        cell(rowsOf(bytes, (key) => key.startsWith("package:"))),
        cell(rowsOf(bytes, (key) => key.startsWith("runtime:"))),
        cell(rowsOf(bytes, (key) => key.startsWith("adapter:"))),
        cell(rowsOf(bytes, (key) => key === "app")),
        cell(rowsOf(bytes, (key) => key === "glue" || key === "other")),
      ]),
    )
  }

  const nodeVersion = Bun.spawnSync(["node", "--version"], { stdout: "pipe" }).stdout.toString().trim()
  const commit = run(["git", "rev-parse", "--short", "HEAD"], REPO).trim()
  const out = [
    CB_START,
    "",
    "## Client bytes",
    "",
    `Where the written client JS of a Hamur build comes from, by input. Information only: no row is a target. The floor is the same generated tree of React components built by plain \`Bun.build\` without Hamur. Each client is built twice, as \`hamur build --preset bun\` writes it and with \`build.sourcemap: "external"\`; each byte of a written file goes to the input whose source map segment covers it (a segment covers the bytes up to the next segment of its line), through the maps \`stableChunks\` composes after \`minifyFile\`. Glue is every byte no segment claims: the newlines, and what Bun writes between inputs (imports, exports, helpers). A row's gzip compresses that row's bytes concatenated, so the gzip rows do not add up to the gzip of the files. Each build is split in two: the entry closure, the files reached from the client entry and from the route chunk of \`/\` through \`import-statement\` edges of the client metafile (what a first load of \`/\` imports), and on demand, every other file (lazy route chunks, and the feature chunks a page asks for at run time). The written columns hold both; the Δ columns compare the entry closure with the floor. Regenerate this section alone with \`bun bench/run.ts client-bytes\`; \`SIZES\` overrides the size of the scale app (default 1,000).`,
    "",
    ...sections,
    "### The conformance fixtures",
    "",
    "One row per fixture, each cell raw / gzip KB. Entry closure is the part of the written files a first load of `/` imports; the other columns split all written files. Libraries are the packages under `node_modules`; glue holds the bytes no input claims.",
    "",
    tr(["Fixture", "Files", "Written", "Entry closure", "Libraries", "Hamur runtime", "Adapter", "App", "Glue"]),
    tr(["---", "---:", "---:", "---:", "---:", "---:", "---:", "---:", "---:"]),
    ...fixtureRows,
    "",
    `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), ${platform()} ${release()}. Load average (1, 5, 15 min) at start of this scenario: ${loadAtStart}; at end: ${loadNow()}. Run on ${startedAt.toISOString().slice(0, 10)}. Bun ${Bun.version}, Node ${nodeVersion}, React ${pkg.devDependencies.react}, Hamur at commit ${commit} (workspace, not published).`,
    "",
    CB_END,
    "",
  ]
  return out.join("\n")
}

if (largeApp && !("error" in largeApp)) {
  const section = await largeAppScenario(largeApp)
  if (section === undefined) process.exit(0)
  const { start, end } = largeAppMarkers(largeApp.framework)
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const from = text.indexOf(start)
  const to = text.indexOf(end)
  const next =
    from === -1 || to === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, from)}${section.replace(/\n$/, "")}${text.slice(to + end.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "client-bytes") {
  const section = await clientBytesScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(CB_START)
  const end = text.indexOf(CB_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + CB_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "build-scale") {
  const section = await buildScaleScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(BS_START)
  const end = text.indexOf(BS_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + BS_END.length)}`
  await writeFile(DOCS, next)
  process.exit(0)
}

if (scenario === "asynccontext") {
  const section = await asyncContextScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(AC_START)
  const end = text.indexOf(AC_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + AC_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "i18n") {
  const section = await i18nScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(I18N_START)
  const end = text.indexOf(I18N_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + I18N_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "react-rounds") {
  const section = await reactRoundsScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(RR_START)
  const end = text.indexOf(RR_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + RR_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "observability") {
  const section = await observabilityScenario()
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(OBS_START)
  const end = text.indexOf(OBS_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + OBS_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

if (scenario === "graphql") {
  const section = await graphqlScenario()
  if (latencyOnly) {
    console.log(section)
    process.exit(0)
  }
  const text = await readFile(DOCS, "utf8").catch(() => "")
  const start = text.indexOf(GQL_START)
  const end = text.indexOf(GQL_END)
  const next =
    start === -1 || end === -1
      ? `${text.replace(/\n*$/, "\n")}\n${section}`
      : `${text.slice(0, start)}${section.replace(/\n$/, "")}${text.slice(end + GQL_END.length)}`
  await writeFile(DOCS, next)
  console.log(section)
  process.exit(0)
}

const results: Record<string, any> = {}
const startedAt = new Date()
const loadAtStart = loadNow()
console.log(`load at start: ${loadAtStart}`)

const prepared = {} as Record<App, Awaited<ReturnType<typeof prepare>>>
for (const app of APPS) prepared[app] = await prepare(app)
const sourceKb = (adapter: string) =>
  duKb(join(REPO, "packages/hamur"), "--exclude=node_modules") +
  duKb(join(REPO, `packages/${adapter}`), "--exclude=node_modules")
const linkedSourceKb = { hamur: sourceKb("adapter-vue"), "hamur-react": sourceKb("adapter-react") }

const buildTimes: Record<string, number[]> = {}
for (const app of APPS) {
  const { dir } = prepared[app]
  if (isHamur(app)) {
    for (const preset of ["bun", "node"]) {
      buildTimes[`${app}-${preset}`] = await timeBuild(app, dir, preset)
      await rm(join(dir, `.output-${preset}`), { recursive: true, force: true })
      await cp(join(dir, ".output"), join(dir, `.output-${preset}`), { recursive: true })
    }
  } else {
    buildTimes[app] = await timeBuild(app, dir)
  }
}

for (const config of CONFIGS) {
  const { dir } = prepared[config.app]
  const entry: Record<string, any> = { config }
  const cold: number[] = []
  for (let i = 0; i < RUNS; i++) {
    const server = await startServer(dir, config)
    cold.push(server.startMs)
    if (i === 0) entry.client = await measureClient(server.origin)
    await server.stop()
    await sleep(300)
  }
  entry.coldStartMs = cold
  entry.throughput = {} as Record<string, OhaResult[]>
  const server = await startServer(dir, config)
  try {
    if (config.app === "tanstack-start") {
      const html = await (await fetch(`${server.origin}/posts`)).text()
      if (!html.includes("<h2>Post 20</h2>")) throw new Error("TanStack Start /posts did not server-render the posts")
    }
    if (config.app === "astro") {
      const html = await (await fetch(`${server.origin}/posts`)).text()
      if (!html.includes("<h2>Post 20</h2>")) throw new Error("Astro /posts did not server-render the posts")
    }
    for (const route of ROUTES) {
      oha(`${server.origin}${route}`, WARMUP)
      const runs: OhaResult[] = []
      for (let i = 0; i < RUNS; i++) {
        const load = loadNow()
        const r = oha(`${server.origin}${route}`, DURATION)
        runs.push({ ...r, load })
        console.log(
          `${config.id} ${route} run ${i + 1}: ${r.rps.toFixed(0)} req/s, p99 ${r.p99Ms.toFixed(1)} ms, ${r.ok}/${r.total} ok, load before ${load}`,
        )
      }
      entry.throughput[route] = runs
    }
  } finally {
    await server.stop()
  }
  results[config.id] = entry
}

const loadAtEnd = loadNow()
await writeFile(join(WORK, "results.json"), JSON.stringify({ results, buildTimes, prepared, linkedSourceKb }, null, 2))

const med = (xs: number[]) => median(xs)
const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })
const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`

const installed = async (app: App, name: string) =>
  JSON.parse(await readFile(join(prepared[app].dir, "node_modules", name, "package.json"), "utf8")).version as string
const versions = {
  bun: Bun.version,
  node: run(["node", "--version"], REPO).trim(),
  nuxt: await installed("nuxt", "nuxt"),
  vue: await installed("nuxt", "vue"),
  next: await installed("next", "next"),
  vinext: await installed("vinext", "vinext"),
  vite: await installed("vinext", "vite"),
  tanstack: await installed("tanstack-start", "@tanstack/react-start"),
  tanstackRouter: await installed("tanstack-start", "@tanstack/react-router"),
  nitro: await installed("tanstack-start", "nitro"),
  tanstackVite: await installed("tanstack-start", "vite"),
  astro: await installed("astro", "astro"),
  astroNode: await installed("astro", "@astrojs/node"),
  astroReact: await installed("astro", "@astrojs/react"),
  react: await installed("next", "react"),
  commit: run(["git", "rev-parse", "--short", "HEAD"], REPO).trim(),
}

const lines: string[] = []
lines.push("# Benchmarks against Nuxt, Next.js, vinext, TanStack Start, Astro and graphql-yoga", "")
lines.push(
  "Hamur is measured against Nuxt with a small Vue app and against Next.js, vinext, TanStack Start and Astro with the same small app in React. Each app has an index page with a counter, a `/posts` page that renders 20 posts from a server route, and a default layout with navigation. Its built-in GraphQL is measured against its size and speed budget and against graphql-yoga, in the last section. Regenerate with `bun bench/run.ts` (`bun bench/run.ts frameworks` or `bun bench/run.ts graphql` runs one part and keeps the others). The observability section is written only by `bun bench/run.ts observability`; the other runs keep it.",
  "",
  "**These numbers come from a shared machine** (other builds may run on it). The load average is recorded before every run; read the figures as relative, not absolute, and repeat them on a quiet machine before quoting them. Nothing here is copied from another project's announcements; every figure comes from `bench/run.ts`.",
  "",
)

const groups = [
  { group: "vue" as const, title: "Vue: Hamur and Nuxt" },
  { group: "react" as const, title: "React: Hamur, Next.js, vinext, TanStack Start and Astro" },
]
lines.push("## Results", "")
for (const { group, title } of groups) {
  const configs = CONFIGS.filter((c) => c.group === group)
  const colsOf = (f: (config: Config) => string) => configs.map(f)
  const head = (c: Config) =>
    c.column
      .replace("{nuxt}", versions.nuxt)
      .replace("{next}", versions.next)
      .replace("{vinext}", versions.vinext)
      .replace("{tanstack}", versions.tanstack)
      .replace("{astro}", versions.astro)
  const installCell = (c: Config) => {
    const { installKb } = prepared[c.app]
    return isHamur(c.app)
      ? `${mb(installKb)} (+ ${mb(linkedSourceKb[c.app as "hamur" | "hamur-react"])} linked source)`
      : mb(installKb)
  }
  const buildKey = (c: Config) => (isHamur(c.app) ? c.id : c.app)
  lines.push(`### ${title}`, "")
  lines.push(row(["", ...configs.map(head)]))
  lines.push(row(["---", ...configs.map(() => "---:")]))
  lines.push(row(["Install size, `node_modules` (MB)", ...colsOf(installCell)]))
  lines.push(row(["Production build, median of 3 (s)", ...colsOf((c) => fmt(med(buildTimes[buildKey(c)]!), 2))]))
  lines.push(
    row(["Cold start to first 200 on `/`, median of 3 (ms)", ...colsOf((c) => fmt(med(results[c.id].coldStartMs)))]),
  )
  for (const route of ROUTES) {
    lines.push(
      row([
        `SSR \`${route}\`, req/s, median of 3`,
        ...colsOf((c) => fmt(med(results[c.id].throughput[route].map((r: OhaResult) => r.rps)))),
      ]),
    )
    lines.push(
      row([
        `SSR \`${route}\`, p99 latency (ms), median of 3`,
        ...colsOf((c) => fmt(med(results[c.id].throughput[route].map((r: OhaResult) => r.p99Ms)), 1)),
      ]),
    )
  }
  lines.push(
    row([
      "Client JS for `/`, gzip (KB)",
      ...colsOf((c) => `${fmt(results[c.id].client.gzip / 1024, 1)} (${results[c.id].client.files} files)`),
    ]),
  )
  lines.push(row(["Client JS for `/`, raw (KB)", ...colsOf((c) => fmt(results[c.id].client.raw / 1024, 1))]))
  lines.push("")
}

lines.push("## What ran", "")
lines.push(
  `- Machine: ${cpus().length} logical CPUs (${cpus()[0]!.model}), Linux. Load average (1, 5, 15 min) at start of the run: ${loadAtStart}; at end: ${loadAtEnd}. Run on ${startedAt.toISOString().slice(0, 10)}.`,
  `- Versions: Nuxt ${versions.nuxt}, Vue ${versions.vue}, Next.js ${versions.next}, vinext ${versions.vinext}, TanStack Start ${versions.tanstack} (with @tanstack/react-router ${versions.tanstackRouter}, Nitro ${versions.nitro} and Vite ${versions.tanstackVite}), Astro ${versions.astro} (with @astrojs/node ${versions.astroNode} and @astrojs/react ${versions.astroReact}), Vite ${versions.vite} (vinext), React ${versions.react}, Bun ${versions.bun}, Node ${versions.node}, Hamur at commit ${versions.commit} (workspace, not published), oha image \`${OHA_IMAGE}\`. Exact versions of every opponent package are pinned in \`bench/package.json\`.`,
  "- Every app is installed with `bun install` into a fresh copy under `bench/.work/` (the copy gets a `package.json` built from `bench/package.json`). Nuxt depends on `nuxt` and `vue`; Next.js on `next`, `react` and `react-dom`; vinext on `vinext`, `vite`, `@vitejs/plugin-react`, `@vitejs/plugin-rsc`, `react-server-dom-webpack`, `react` and `react-dom` (the packages vinext's README lists for the App Router; `next` is not installed); TanStack Start on `@tanstack/react-start`, `@tanstack/react-router`, `nitro`, `vite`, `@vitejs/plugin-react`, `react` and `react-dom` (the packages its Vite setup and its deployment guide list for a Node server); Astro on `astro`, `@astrojs/node`, `@astrojs/react`, `react` and `react-dom`. The Hamur Vue app depends on `vue`, the Hamur React app on `react` and `react-dom`; both get `hamur` and the adapters symlinked from the workspace with `linkPackages` (`tests/utils/app.ts`), so their source size is listed next to the install size instead of inside it.",
  "- The Hamur React copy is installed with `react` and `react-dom` so the install size counts them, and then those two folders are replaced by the workspace's copies, so the adapter and the app share one React instance at run time.",
  "- Install size is `du -sk node_modules` straight after the install (symlinks not followed).",
  "- Build: Nuxt `node node_modules/nuxt/bin/nuxt.mjs build` (node preset, telemetry off); Next.js `node node_modules/next/dist/bin/next build` (Turbopack, the default of this version; telemetry off); vinext `node node_modules/vite/bin/vite.js build` (what `vinext build` aliases); TanStack Start the same `vite build` with `tanstackStart()`, `nitro()` and `viteReact()` in `vite.config.mjs`, which writes `.output/`; Astro `node node_modules/astro/bin/astro.mjs build` (telemetry off through `ASTRO_TELEMETRY_DISABLED`), which writes `dist/`; Hamur `bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`. Each build starts from a clean tree (no `.nuxt`, `.next`, `dist`, `.hamur`, `.output`). Median of 3.",
  "- Cold start: wall time from spawning the production server until the first `GET /` returns 200 (polled every 2 ms, full body read). Median of 3 fresh processes. Nuxt runs `node .output/server/index.mjs`, Hamur's bun preset `bun .output-bun/server/index.mjs` and its node preset `node .output-node/server/index.mjs`, Next.js `node node_modules/next/dist/bin/next start -p <port> -H 127.0.0.1`, vinext `node node_modules/vinext/dist/cli.js start --port <port> --hostname 127.0.0.1`, TanStack Start `node .output/server/index.mjs` (the Nitro server its deployment guide gives for Node), Astro `node dist/server/entry.mjs` (the standalone server of `@astrojs/node`, host and port from `HOST` and `PORT`).",
  '- Next.js and vinext pages carry `export const dynamic = "force-dynamic"`: without it Next.js prerenders both pages at build time and the benchmark would measure static files, not SSR. `/posts` calls the `GET` handler of the app\'s own `app/api/posts/route.js` in process, the way `useFetch` in Nuxt and `fetch` in a Hamur loader reach their server route without leaving the process. Next.js and vinext are server components; only the counter and the layout header are client components.',
  "- TanStack Start renders every request on the server (its default `ssr: true`; nothing is prerendered and no route sets `ssr: false`); the harness checks that `/posts` answers with `Post 20` in the HTML. `/posts` has a route loader that calls a `createServerFn` whose handler calls the `GET` handler in `src/posts.js`; the same handler also backs the server route `/api/posts` (`createFileRoute` with `server.handlers`). TanStack Start's own build has no production server: its deployment guide uses Nitro for Node, so the app runs on the Nitro node server (`nitro` with the `nitro/vite` plugin), the server Nuxt also builds on. All components are client-hydrated React (no server components), so its client JS includes React, TanStack Router and the Start client; the `/posts` data is also serialised into the HTML for hydration. `nitro` is pinned to its newest `latest` release, a beta older than two weeks; the guide names a nightly build.",
  "- Astro runs with `output: \"server\"` and `@astrojs/node` in `standalone` mode, so every request is rendered on the server (nothing is prerendered); the harness checks that `/posts` answers with `<h2>Post 20</h2>` in the HTML. `src/pages/posts.astro` calls the `GET` handler of the app's own endpoint `src/pages/api/posts.js` in process. The layout and the navigation are plain `.astro` markup and send no JavaScript. Client JS counts the island's `component-url` and `renderer-url` from the `<astro-island>` tag and the modules they import statically; Astro's own island bootstrap is an inline `<script>`, which the rule leaves out (about 2 KB gzipped). **Astro hydrates islands only**: the counter on `/` is the one React island (`client:load`), so its client JS is React plus that counter and is not comparable one to one with the full-hydration frameworks above, which also ship their router and hydrate the layout header; the other React apps additionally hydrate a layout counter that the Astro app does not have.",
  `- Throughput: \`docker run --rm --network host ${OHA_IMAGE} -z ${DURATION}s -c ${CONNECTIONS} --no-tui\` against \`127.0.0.1\`, after a ${WARMUP} s warm-up on the same route and the same process. Three runs per route and server; the table shows the median req/s and the median p99. The last table lists how many responses were 200. oha sends no \`Accept-Encoding\`, so no server compresses. oha runs on the same host as the server, so both compete for CPU.`,
  '- Client JS: the `src` of every `<script>` (except `nomodule` ones, which modern browsers skip) and the `href` of every `<link rel="modulepreload">` and `<link rel="preload" as="script">` in the HTML served for `/`, each fetched once and gzipped at level 6. Inline scripts, JSON and flight payload scripts and `prefetch` links are not counted.',
  "",
)

lines.push("## Every throughput run", "")
lines.push(row(["Server", "Route", "Run", "Load before (1/5/15 min)", "req/s", "p99 (ms)", "200 / total"]))
lines.push(row(["---", "---", "---:", "---", "---:", "---:", "---:"]))
for (const config of CONFIGS) {
  for (const route of ROUTES) {
    ;(results[config.id].throughput[route] as OhaResult[]).forEach((r, i) => {
      lines.push(
        row([
          config.label,
          `\`${route}\``,
          i + 1,
          r.load,
          fmt(r.rps),
          fmt(r.p99Ms, 1),
          `${fmt(r.ok)} / ${fmt(r.total)}`,
        ]),
      )
    })
  }
}
lines.push("")
const graphqlSection = scenario === "all" ? await graphqlScenario() : await existingGraphQLSection()
const observabilitySection = await existingObservabilitySection()
const reactRoundsSection = await existingReactRoundsSection()
const i18nSection = await existingI18nSection()
const asyncContextSection = await existingAsyncContextSection()
const bunCompileSection = await existingBunCompileSection()
const buildScaleSection = await existingBuildScaleSection()
const clientBytesSection = await existingClientBytesSection()
const largeAppSections = await existingLargeAppSections()
await writeFile(
  DOCS,
  lines.join("\n") +
    (graphqlSection ? `\n${graphqlSection}` : "") +
    (observabilitySection ? `\n${observabilitySection}` : "") +
    (reactRoundsSection ? `\n${reactRoundsSection}` : "") +
    (i18nSection ? `\n${i18nSection}` : "") +
    (asyncContextSection ? `\n${asyncContextSection}` : "") +
    (bunCompileSection ? `\n${bunCompileSection}` : "") +
    (buildScaleSection ? `\n${buildScaleSection}` : "") +
    (clientBytesSection ? `\n${clientBytesSection}` : "") +
    largeAppSections,
)
console.log(lines.join("\n"))
