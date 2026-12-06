import { readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { bar, gzipSize as gz, sleep, summary } from "./lib/bars.ts"
import { buildClient, buildServer } from "./lib/build.ts"
import { launch } from "./lib/chrome.ts"
import { ROOT, type StepRecord, versionsRead } from "./lib/optimizer.ts"

const OUT = join(ROOT, "dist/q1")
const CLIENT_OUT = join(OUT, "client")
const SERVER_OUT = join(OUT, "server")
const BASE = "/build/"

await rm(OUT, { recursive: true, force: true })
console.log(await versionsRead())

// Client
const clientBuild = await buildClient([join(ROOT, "app/pages/index.tsx")], CLIENT_OUT)
const { record: client, chunks, inputs: clientInputs, mapping, missing, dropped, outputFile } = clientBuild
bar(
  "client Bun.build succeeds (browser, splitting, minify, segment strategy)",
  clientBuild.build.success && client.segments.size > 0,
  `${chunks.length} JS outputs, ${client.segments.size} segment modules served from memory: ${[...client.segments.values()].map((s) => `${s.origin}#${s.symbol}`).join(", ")}`,
)

const qwikInputs = (inputs: string[]) => inputs.filter((p) => /@qwik\.dev[/\\]core[/\\]dist[/\\][^/\\]+\.mjs$/.test(p))
bar(
  "the client graph holds the core's production build only",
  clientInputs.some((p) => p.endsWith("core.prod.qwik.mjs")) &&
    !qwikInputs(clientInputs).some((p) => /[/\\](core\.qwik|server)\.mjs$/.test(p)),
  qwikInputs(clientInputs).join(", "),
)

// Mapping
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
const { build: serverBuild, record: server } = await buildServer({
  entry: join(ROOT, "server-entry.ts"),
  outdir: SERVER_OUT,
  manifest: clientBuild.manifest,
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

let exitCode = 1
const browser = await launch()
try {
  const tab = await browser.tab()
  const { requests, problems } = tab
  const evaluate = tab.evaluate
  await tab.goto(`${origin}/`)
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
  const waitForText = (text: string) =>
    tab.waitFor(`document.querySelector("#count")?.textContent === ${JSON.stringify(text)}`)
  await tab.click("button")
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
  await tab.click("button")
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

  let pageGzip = gz(html)
  const pageParts = [`document ${gz(html)}`]
  for (const path of new Set(before.filter((p) => p.startsWith(BASE)))) {
    const size = gz(await Bun.file(join(CLIENT_OUT, path.slice(BASE.length))).bytes())
    pageGzip += size
    pageParts.push(`${path.slice(BASE.length)} ${size}`)
  }
  let clientGzip = 0
  for (const chunk of chunks) clientGzip += gz(await Bun.file(join(CLIENT_OUT, chunk.file)).bytes())

  console.log(`\n${browser.version}`)
  console.log(`client JS outputs: ${chunks.length} (${client.segments.size} segments), gzipped ${clientGzip} B in all`)
  console.log(`gzipped bytes of / before any interaction: ${pageGzip} B (${pageParts.join(", ")})`)
  console.log(`minify kept the export names: ${minifyKeptExports ? "yes" : "no"}`)
  exitCode = summary()
} finally {
  await browser.close()
  httpServer.stop(true)
}
process.exit(exitCode)
