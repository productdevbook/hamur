import type { BunPlugin } from "bun"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve } from "node:path"
import { createOptimizer, type Diagnostic, type TransformModulesOptions } from "@qwik.dev/core/optimizer"

const ROOT = import.meta.dir
const OUT = join(ROOT, "dist")
const CLIENT_OUT = join(OUT, "client")
const SERVER_OUT = join(OUT, "server")
const BASE = "/build/"
const ENABLED_EXPERIMENTS = new Set(["catchBoundary", "pendingBoundary"])

interface Bar {
  name: string
  pass: boolean
  evidence: string
}
const bars: Bar[] = []
const bar = (name: string, pass: boolean, evidence: string) => {
  bars.push({ name, pass, evidence })
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      ${evidence.replaceAll("\n", "\n      ")}`)
}

const optimizer = await createOptimizer()

const CORE_DIST = /[/\\]@qwik\.dev[/\\]core[/\\]dist[/\\][^/\\]+\.mjs$/
const QWIK_LIBRARY = /[/\\]node_modules[/\\].+\.qwik\.mjs$/
const APP_FILE = /\.(?:tsx|jsx|ts|mts|js|mjs)$/
const SEGMENT = /\.(?:tsx|jsx|ts|mts|js|mjs|mdx)_\w+\.js$/
const NOOP_QRL = /_noopQrl(?:DEV)?\("(s_\w+)"\)/g

interface Segment {
  code: string
  symbol: string
  origin: string
  ctxName: string
}

interface StepRecord {
  replaced: Map<string, number>
  optimized: Set<string>
  segments: Map<string, Segment>
  noopSymbols: Map<string, string>
}

const newRecord = (): StepRecord => ({
  replaced: new Map(),
  optimized: new Set(),
  segments: new Map(),
  noopSymbols: new Map(),
})

const formatDiagnostic = (d: Diagnostic) => {
  const where = d.highlights?.[0] ? `${d.file}(${d.highlights[0].startLine},${d.highlights[0].startCol})` : d.file
  const kind = d.category === "warning" ? "warning" : "error"
  return d.code ? `${where}: ${kind} ${d.code}: ${d.message}` : `${where}: ${kind}: ${d.message}`
}

function qwikPlugin(target: "client" | "server", record: StepRecord, manifestSource: () => string): BunPlugin {
  const isServer = target === "server"
  const strip: Partial<TransformModulesOptions> = isServer
    ? {
        entryStrategy: { type: "hoist" },
        stripCtxName: ["useClient", "useBrowser", "useVisibleTask", "client", "browser", "event$"],
        stripEventHandlers: true,
        regCtxName: ["server"],
      }
    : { entryStrategy: { type: "segment" }, stripCtxName: ["useServer", "server"] }

  return {
    name: "hamur-qwik",
    setup(build) {
      build.onResolve({ filter: /^@qwik\.dev\/core\/build$/ }, () => ({ path: "build", namespace: "hamur-qwik" }))
      build.onResolve({ filter: /^@hamur\/adapter-qwik\/manifest$/ }, () => ({
        path: "manifest",
        namespace: "hamur-qwik",
      }))
      build.onLoad({ filter: /.*/, namespace: "hamur-qwik" }, ({ path }) => ({
        loader: "js",
        contents:
          path === "build"
            ? `export const isServer = ${isServer}, isBrowser = ${!isServer}, isDev = false`
            : manifestSource(),
      }))

      if (!isServer) {
        build.onResolve({ filter: SEGMENT }, ({ path, importer }) => {
          if (!importer) return undefined
          const absolute = resolve(dirname(importer), path)
          return record.segments.has(absolute) ? { path: absolute, namespace: "file" } : undefined
        })
        build.onLoad({ filter: SEGMENT, namespace: "file" }, ({ path }) => {
          const segment = record.segments.get(path)
          return segment ? { contents: segment.code, loader: "js" } : undefined
        })
      }

      build.onLoad({ filter: APP_FILE, namespace: "file" }, async ({ path }) => {
        if (SEGMENT.test(path) || path.endsWith(".d.ts")) return undefined
        const inApp = path.startsWith(join(ROOT, "app") + "/")
        const coreDist = CORE_DIST.test(path)
        const library = QWIK_LIBRARY.test(path)
        if (!inApp && !coreDist && !library) return undefined

        let count = 0
        const code = (await readFile(path, "utf8")).replace(/__EXPERIMENTAL__\.(\w+)/g, (_, name: string) => {
          count++
          return ENABLED_EXPERIMENTS.has(name) ? "true" : "false"
        })
        if (count) record.replaced.set(relative(ROOT, path), count)
        if (!inApp && !library) return { contents: code, loader: "js" }
        if (inApp && !/\.(?:tsx|jsx)$/.test(path) && !/\$[(<]/.test(code)) return { contents: code, loader: "js" }

        const input = relative(ROOT, path).replaceAll("\\", "/")
        const output = await optimizer.transformModules({
          input: [{ path: input, code }],
          srcDir: ROOT,
          rootDir: ROOT,
          transpileTs: true,
          transpileJsx: true,
          explicitExtensions: true,
          preserveFilenames: true,
          minify: "simplify",
          sourceMaps: false,
          mode: "prod",
          isServer,
          ...strip,
        })
        const errors = output.diagnostics.filter((d) => d.category !== "warning")
        for (const warning of output.diagnostics.filter((d) => d.category === "warning"))
          console.warn(formatDiagnostic(warning))
        if (errors.length) throw new Error(errors.map(formatDiagnostic).join("\n"))
        record.optimized.add(input)

        const parent = output.modules.find((module) => module.segment === null)
        if (!parent) throw new Error(`${input}: the optimizer emitted no parent module`)
        for (const module of output.modules) {
          if (!module.segment) continue
          if (isServer) throw new Error(`${input}: the server step (hoist) emitted a segment module ${module.path}`)
          record.segments.set(join(ROOT, module.path), {
            code: module.code,
            symbol: module.segment.name,
            origin: input,
            ctxName: module.segment.ctxName,
          })
        }
        for (const [, symbol] of parent.code.matchAll(NOOP_QRL)) record.noopSymbols.set(symbol!, input)
        return { contents: parent.code, loader: "js" }
      })
    },
  }
}

const manifestHashOf = (mapping: Record<string, string>) =>
  createHash("sha256")
    .update(JSON.stringify(Object.entries(mapping).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))
    .digest("hex")
    .slice(0, 8)

await rm(OUT, { recursive: true, force: true })

const qwikVersion = JSON.parse(await readFile(join(ROOT, "node_modules/@qwik.dev/core/package.json"), "utf8")).version
const optimizerVersion = JSON.parse(
  await readFile(join(ROOT, "node_modules/@qwik.dev/optimizer/package.json"), "utf8"),
).version
console.log(
  `Bun ${Bun.version} (${process.platform}-${process.arch}), @qwik.dev/core ${qwikVersion}, @qwik.dev/optimizer ${optimizerVersion}, optimizer env ${optimizer.sys.env}`,
)

// Client
const client = newRecord()
const clientBuild = await Bun.build({
  entrypoints: [join(ROOT, "app/pages/index.tsx")],
  outdir: CLIENT_OUT,
  target: "browser",
  format: "esm",
  splitting: true,
  minify: true,
  metafile: true,
  naming: { entry: "[name].[ext]", chunk: "[hash].[ext]" },
  conditions: ["browser", "production"],
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [qwikPlugin("client", client, () => "export const manifest = null")],
})
const clientMeta = clientBuild.metafile!
const outputFile = (key: string) => relative(CLIENT_OUT, resolve(CLIENT_OUT, key)).replaceAll("\\", "/")
const clientOutputs = Object.entries(clientMeta.outputs).map(([key, output]) => ({ file: outputFile(key), ...output }))
const chunks = clientOutputs.filter((output) => output.file.endsWith(".js"))
bar(
  "client Bun.build succeeds (browser, splitting, minify, segment strategy)",
  clientBuild.success && client.segments.size > 0,
  `${chunks.length} JS outputs, ${client.segments.size} segment modules served from memory: ${[...client.segments.values()].map((s) => `${s.origin}#${s.symbol}`).join(", ")}`,
)

const clientInputs = Object.keys(clientMeta.inputs)
const qwikInputs = (inputs: string[]) => inputs.filter((p) => /@qwik\.dev[/\\]core[/\\]dist[/\\][^/\\]+\.mjs$/.test(p))
bar(
  "the client graph holds the core's production build only",
  clientInputs.some((p) => p.endsWith("core.prod.qwik.mjs")) &&
    !qwikInputs(clientInputs).some((p) => /[/\\](core\.qwik|server)\.mjs$/.test(p)),
  qwikInputs(clientInputs).join(", "),
)

// Mapping
const mapping: Record<string, string> = {}
const missing: string[] = []
const inGraph = new Set(clientInputs.map((key) => resolve(ROOT, key)))
const dropped = [...client.segments].filter(([path]) => !inGraph.has(path)).map(([, s]) => `${s.origin}#${s.symbol}`)
for (const [path, segment] of client.segments) {
  if (!inGraph.has(path)) continue
  const output = clientOutputs.find((o) => o.exports.includes(segment.symbol))
  if (output) mapping[segment.symbol] = output.file
  else missing.push(`@hamur/adapter-qwik: segment ${segment.symbol} of ${segment.origin} is in no client chunk`)
}
bar(
  "the mapping read from the client metafile's exports names a chunk for every segment in the client graph",
  missing.length === 0 && Object.keys(mapping).length > 0,
  (missing.length
    ? missing.join("\n")
    : Object.entries(mapping)
        .map(([s, f]) => `${s} -> ${f}`)
        .join("\n")) +
    `\nemitted but not in the client graph (their QRL was tree-shaken), so not mapped: ${dropped.join(", ") || "none"}`,
)

const keptNames: string[] = []
for (const [symbol, file] of Object.entries(mapping)) {
  const text = await readFile(join(CLIENT_OUT, file), "utf8")
  if (new RegExp(`\\b${symbol}\\b`).test(text)) keptNames.push(symbol)
}
const minifyKeptExports = keptNames.length === Object.keys(mapping).length && keptNames.length > 0
bar(
  "minify kept the segment export names",
  minifyKeptExports,
  `${keptNames.length} of ${Object.keys(mapping).length} s_<hash> names are exported by name from their chunk`,
)

// Server
const manifest = { manifestHash: manifestHashOf(mapping), mapping }
const server = newRecord()
const serverBuild = await Bun.build({
  entrypoints: [join(ROOT, "server-entry.ts")],
  outdir: SERVER_OUT,
  target: "bun",
  format: "esm",
  metafile: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [qwikPlugin("server", server, () => `export const manifest = ${JSON.stringify(manifest)}`)],
})
const serverInputs = Object.keys(serverBuild.metafile!.inputs)
bar(
  "server Bun.build succeeds (bun, hoist strategy) on the core's production build",
  serverBuild.success &&
    serverInputs.some((p) => p.endsWith("server.prod.mjs")) &&
    !qwikInputs(serverInputs).some((p) => /[/\\](core\.qwik|server)\.mjs$/.test(p)),
  `${serverBuild.outputs.length} output(s); ${qwikInputs(serverInputs).join(", ")}`,
)

const replacedOn = (record: StepRecord, file: string) =>
  [...record.replaced].find(([path]) => path.endsWith(`/@qwik.dev/core/dist/${file}`))?.[1] ?? 0
const optimizedOn = (record: StepRecord, file: string) =>
  [...record.optimized].some((path) => path.endsWith(`/@qwik.dev/core/dist/${file}`))
const clientText = (await Promise.all(chunks.map((c) => readFile(join(CLIENT_OUT, c.file), "utf8")))).join("\n")
const serverText = (await Promise.all(serverBuild.outputs.map((o) => o.text()))).join("\n")
bar(
  "core.prod.qwik.mjs and server.prod.mjs pass through the step with __EXPERIMENTAL__ replaced",
  replacedOn(client, "core.prod.qwik.mjs") > 0 &&
    optimizedOn(client, "core.prod.qwik.mjs") &&
    replacedOn(server, "core.prod.qwik.mjs") > 0 &&
    optimizedOn(server, "core.prod.qwik.mjs") &&
    replacedOn(server, "server.prod.mjs") > 0 &&
    !/__EXPERIMENTAL__\.\w/.test(clientText) &&
    !/__EXPERIMENTAL__\.\w/.test(serverText),
  `client replaced: ${JSON.stringify(Object.fromEntries(client.replaced))}\nserver replaced: ${JSON.stringify(Object.fromEntries(server.replaced))}\n` +
    `optimized (client): ${[...client.optimized].join(", ")}\noptimized (server): ${[...server.optimized].join(", ")}\n` +
    `"__EXPERIMENTAL__.<name>" left in client output: ${/__EXPERIMENTAL__\.\w/.test(clientText)}, in server output: ${/__EXPERIMENTAL__\.\w/.test(serverText)}`,
)

const clientSymbols = new Set([...client.segments.values()].map((s) => s.symbol))
const serverSymbols = new Set(server.noopSymbols.keys())
const onlyClient = [...clientSymbols].filter((s) => !serverSymbols.has(s))
const onlyServer = [...serverSymbols].filter((s) => !clientSymbols.has(s))
const missingInServerBundle = [...serverSymbols].filter((s) => !serverText.includes(`"${s}"`))
bar(
  "the server's _noopQrl symbols are the client's s_<hash> names",
  onlyClient.length === 0 && onlyServer.length === 0 && missingInServerBundle.length === 0 && serverSymbols.size > 0,
  `${serverSymbols.size} server symbols, ${clientSymbols.size} client symbols; only on the client: [${onlyClient.join(", ")}]; only on the server: [${onlyServer.join(", ")}]; missing from the server bundle: [${missingInServerBundle.join(", ")}]`,
)

// Render
const entry = serverBuild.outputs.find((o) => o.kind === "entry-point")!
const { render, versions } = (await import(entry.path)) as {
  render(base: string): Promise<{ html: string; flushes: number }>
  versions: { qwik: string; qwikDom: string }
}
const rendered = await render(BASE)
const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Qwik spike</title></head>
<body>${rendered.html}<script type="module" src="${BASE}index.js"></script></body>
</html>
`
const button = /<button\b[^>]*\bq-e:click="([^"]+)"/.exec(rendered.html)
// qwikloader reads q-e:click as chunk#symbol#capturedIds#otherChunks and imports every chunk it names at once.
const [eventChunk = "", eventSymbol = "", , otherChunks = ""] = (button?.[1] ?? "").split("#")
const namedChunks = [eventChunk, ...otherChunks.split(",").filter(Boolean)]
const appSegments = [...client.segments.values()].filter((s) => s.origin.startsWith("app/"))
const onClick = appSegments.find((s) => s.ctxName === "onClick$")
const componentChunks = appSegments.filter((s) => s.ctxName === "component$").map((s) => mapping[s.symbol]!)
bar(
  "renderToStream (hamur-app, base, inline qwikloader, no preloader) writes the button's q-e:click naming mapped chunks, the onClick$ one among them",
  rendered.html.startsWith("<hamur-app") &&
    rendered.html.includes(`q:base="${BASE}"`) &&
    mapping[eventSymbol] === eventChunk &&
    namedChunks.every((chunk) => Object.values(mapping).includes(chunk)) &&
    !!onClick &&
    namedChunks.includes(mapping[onClick.symbol]!),
  `versions ${JSON.stringify(versions)}; ${rendered.flushes} flush(es); q-e:click="${button?.[1]}": ${eventSymbol} (${[...client.segments.values()].find((s) => s.symbol === eventSymbol)?.origin}) in ${eventChunk}, other chunks [${otherChunks}]; onClick$ ${onClick?.symbol} -> ${onClick ? mapping[onClick.symbol] : "-"}`,
)

const references = [...rendered.html.matchAll(/([\w.-]+\.js)#(s_\w+)/g)].map(([, chunk, symbol]) => ({
  chunk,
  symbol: symbol!,
}))
const unmapped = references.filter(({ chunk, symbol }) => mapping[symbol] !== chunk)
bar(
  "every chunk#symbol the server wrote is in the mapping",
  references.length > 0 && unmapped.length === 0,
  `${references.length} reference(s): ${references.map((r) => `${r.chunk}#${r.symbol}`).join(", ")}${unmapped.length ? `; not mapped: ${unmapped.map((r) => r.symbol).join(", ")}` : ""}`,
)

// Browser
const files = new Map(chunks.map((c) => [c.file, c]))
const httpServer = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === "/") return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } })
    if (pathname.startsWith(BASE) && files.has(pathname.slice(BASE.length)))
      return new Response(Bun.file(join(CLIENT_OUT, pathname.slice(BASE.length))), {
        headers: { "content-type": "text/javascript; charset=utf-8" },
      })
    return new Response("Not found", { status: 404 })
  },
})
const origin = `http://127.0.0.1:${httpServer.port}`

const chromePath =
  process.env.CHROME_PATH ??
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => Bun.file(p).size > 0)
if (!chromePath) throw new Error("no Chrome found; set CHROME_PATH")

const profile = await mkdtemp(join(tmpdir(), "qwik-spike-chrome-"))
const chrome = Bun.spawn(
  [
    chromePath,
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    ...(process.getuid?.() === 0 ? ["--no-sandbox"] : []),
    "about:blank",
  ],
  { stdout: "ignore", stderr: "pipe" },
)

let exitCode = 1
try {
  const wsUrl = await (async () => {
    const reader = chrome.stderr.getReader()
    const decoder = new TextDecoder()
    let text = ""
    const deadline = Date.now() + 20_000
    while (Date.now() < deadline) {
      const { value, done } = await reader.read()
      if (done) break
      text += decoder.decode(value)
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(text)
      if (match) {
        reader.releaseLock()
        return match[1]!
      }
    }
    throw new Error(`Chrome did not start:\n${text}`)
  })()

  const ws = new WebSocket(wsUrl)
  await new Promise((done, fail) => {
    ws.onopen = done
    ws.onerror = () => fail(new Error(`cannot connect to ${wsUrl}`))
  })
  let nextId = 0
  const pending = new Map<number, { resolve(v: any): void; reject(e: Error): void }>()
  const listeners: Array<(method: string, params: any) => void> = []
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data))
    if (message.id !== undefined) {
      const waiter = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) waiter?.reject(new Error(`${message.error.message}`))
      else waiter?.resolve(message.result)
    } else for (const listener of listeners) listener(message.method, message.params)
  }
  let sessionId: string | undefined
  const send = <T = any>(method: string, params: object = {}) =>
    new Promise<T>((res, rej) => {
      const id = ++nextId
      pending.set(id, { resolve: res, reject: rej })
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    })
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

  const browserVersion = (await send("Browser.getVersion")).product as string
  const { targetId } = await send("Target.createTarget", { url: "about:blank" })
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId

  const requests: string[] = []
  const problems: string[] = []
  listeners.push((method, params) => {
    if (method === "Network.requestWillBeSent") requests.push(params.request.url)
    else if (method === "Network.responseReceived" && params.response.status >= 400)
      problems.push(`HTTP ${params.response.status} ${params.response.url}`)
    else if (method === "Network.loadingFailed") problems.push(`failed request: ${params.errorText}`)
    else if (method === "Runtime.consoleAPICalled")
      problems.push(`console.${params.type}: ${params.args.map((a: any) => a.value ?? a.description).join(" ")}`)
    else if (method === "Runtime.exceptionThrown")
      problems.push(`exception: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`)
    else if (method === "Log.entryAdded") problems.push(`log ${params.entry.level}: ${params.entry.text}`)
  })
  await send("Network.enable")
  await send("Network.setCacheDisabled", { cacheDisabled: false })
  await send("Runtime.enable")
  await send("Log.enable")
  await send("Page.enable")

  const evaluate = async <T>(expression: string): Promise<T> =>
    (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value
  const loaded = new Promise<void>((done) => listeners.push((method) => method === "Page.loadEventFired" && done()))
  await send("Page.navigate", { url: `${origin}/` })
  await loaded
  await sleep(1000)

  const textBefore = await evaluate<string>(`document.querySelector("#count")?.textContent`)
  const serverText = /<p\b[^>]*\bid="count"[^>]*>([\s\S]*?)<\/p>/
    .exec(rendered.html)?.[1]
    ?.replace(/<!--[\s\S]*?-->/g, "")
  bar(
    "the counter shows the server's text before any interaction",
    textBefore === "Count: 0" && serverText === "Count: 0",
    `browser: ${JSON.stringify(textBefore)}, server HTML: ${JSON.stringify(serverText)}`,
  )

  const segmentChunks = new Set(Object.values(mapping))
  const before = requests.map((u) => new URL(u).pathname)
  const segmentsBefore = before.filter((p) => p.startsWith(BASE) && segmentChunks.has(p.slice(BASE.length)))
  bar(
    "no segment chunk is requested before the click",
    segmentsBefore.length === 0,
    `requests on load: ${before.join(", ")}`,
  )

  const allowed = new Set<string>()
  const visit = (file: string) => {
    if (allowed.has(file)) return
    allowed.add(file)
    for (const imported of files.get(file)?.imports ?? [])
      if (imported.kind === "import-statement") visit(outputFile(imported.path))
  }
  for (const chunk of namedChunks) visit(chunk)

  const clicked = requests.length
  const box = await evaluate<{ x: number; y: number }>(
    `(() => { const r = document.querySelector("button").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`,
  )
  const click = async () => {
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 })
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 })
  }
  const waitForText = async (text: string) => {
    const end = Date.now() + 5000
    while (Date.now() < end) {
      if ((await evaluate<string>(`document.querySelector("#count")?.textContent`)) === text) return true
      await sleep(25)
    }
    return false
  }
  await click()
  const firstClick = await waitForText("Count: 1")
  await sleep(500)
  const afterClick = requests.slice(clicked).map((u) => new URL(u).pathname)
  const outside = afterClick.filter((p) => !p.startsWith(BASE) || !allowed.has(p.slice(BASE.length)))
  bar(
    "the click requests only the handler's chunk (and what it imports)",
    afterClick.includes(BASE + mapping[onClick!.symbol]) &&
      outside.length === 0 &&
      !afterClick.some((p) => componentChunks.includes(p.slice(BASE.length))),
    `after the click: ${afterClick.join(", ") || "nothing"}; allowed (the chunks q-e:click names and their static imports): ${[...allowed].join(", ")}; component$ chunks, none of which may load: ${componentChunks.join(", ")}`,
  )

  const clickedAgain = requests.length
  await click()
  const secondClick = await waitForText("Count: 2")
  await sleep(300)
  bar(
    "the count goes up",
    firstClick && secondClick,
    `after one click ${firstClick ? "Count: 1" : "not Count: 1"}, after two ${secondClick ? "Count: 2" : "not Count: 2"}; second click requested ${requests.length - clickedAgain} file(s)`,
  )
  bar(
    "the console is clean",
    problems.length === 0,
    problems.join("\n") || "no console message, exception or failed request",
  )

  const gz = (bytes: Uint8Array | string) =>
    Bun.gzipSync(typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes).length
  let pageGzip = gz(html)
  const pageParts = [`document ${gz(html)}`]
  for (const path of new Set(before.filter((p) => p.startsWith(BASE)))) {
    const size = gz(await Bun.file(join(CLIENT_OUT, path.slice(BASE.length))).bytes())
    pageGzip += size
    pageParts.push(`${path.slice(BASE.length)} ${size}`)
  }
  let clientGzip = 0
  for (const chunk of chunks) clientGzip += gz(await Bun.file(join(CLIENT_OUT, chunk.file)).bytes())

  console.log(`\n${browserVersion}`)
  console.log(`client JS outputs: ${chunks.length} (${client.segments.size} segments), gzipped ${clientGzip} B in all`)
  console.log(`gzipped bytes of / before any interaction: ${pageGzip} B (${pageParts.join(", ")})`)
  console.log(`minify kept the export names: ${minifyKeptExports ? "yes" : "no"}`)

  const failed = bars.filter((b) => !b.pass)
  console.log(
    failed.length ? `\n${failed.length} bar(s) failed: ${failed.map((b) => b.name).join("; ")}` : "\nevery bar passed",
  )
  exitCode = failed.length ? 1 : 0
  ws.close()
} finally {
  chrome.kill()
  await chrome.exited
  httpServer.stop(true)
  await rm(profile, { recursive: true, force: true })
}
process.exit(exitCode)
