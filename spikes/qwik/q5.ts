import { rm } from "node:fs/promises"
import { join } from "node:path"
import type { RenderToStreamResult, StreamingOptions } from "@qwik.dev/core/server"
import { bar, sleep, summary } from "./lib/bars.ts"
import { buildClient, buildServer, clientFile } from "./lib/build.ts"
import { launch, type Tab } from "./lib/chrome.ts"
import { ROOT, versionsRead } from "./lib/optimizer.ts"
import type { RenderHooks } from "./q5-server-entry.ts"

const OUT = join(ROOT, "dist/q5")
const BASE = "/build/"
const PAGES = ["/before", "/after", "/pending"] as const
type Page = (typeof PAGES)[number]

await rm(OUT, { recursive: true, force: true })
console.log(await versionsRead())

const client = await buildClient(
  PAGES.map((page) => join(ROOT, `app/q5${page}.tsx`)),
  join(OUT, "client"),
)
const server = await buildServer({
  entry: join(ROOT, "q5-server-entry.ts"),
  outdir: join(OUT, "server"),
  manifest: client.manifest,
})
if (!client.build.success || client.missing.length || !server.build.success)
  throw new Error(`build failed: ${client.missing.join("\n")}`)
const { render } = (await import(join(OUT, "server/index.mjs"))) as {
  render(path: Page, base: string, hooks: RenderHooks, streaming: StreamingOptions): Promise<RenderToStreamResult>
}

// In-order streaming is Qwik's default (auto, 20,000 then 10,000 characters, and a flush when the render waits).
const STREAMING: StreamingOptions = { outOfOrder: true }
// What the adapter's option table said: auto with no sizes, so every write is a network flush.
const AUTO_WITHOUT_SIZES: StreamingOptions = { inOrder: { strategy: "auto" }, outOfOrder: true }

const HEAD = `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><link rel="icon" href="data:,"><title>Qwik boundaries spike</title></head>\n<body>`
const TAIL = `</body>\n</html>\n`

interface Flush {
  at: number
  text: string
}

/** What the adapter's server does: the status is read in onBeforeFirstFlush, then every write streams. */
function respond(
  path: Page,
  streaming: StreamingOptions = STREAMING,
): {
  response: Promise<Response>
  flushes: Flush[]
  result: Promise<RenderToStreamResult>
  caughtAtFirstFlush: () => boolean | undefined
} {
  const encoder = new TextEncoder()
  const flushes: Flush[] = []
  const started = performance.now()
  let caughtAtFirstFlush: boolean | undefined
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (controller = c) })
  let status = 200
  let opened!: () => void
  const first = new Promise<void>((done) => (opened = done))
  const result = render(
    path,
    BASE,
    {
      onBeforeFirstFlush({ hasCaughtError }) {
        caughtAtFirstFlush = hasCaughtError
        if (hasCaughtError) status = 500
        controller.enqueue(encoder.encode(HEAD))
        opened()
      },
      write(chunk) {
        flushes.push({ at: Math.round(performance.now() - started), text: chunk })
        controller.enqueue(encoder.encode(chunk))
      },
    },
    streaming,
  )
  result.then(
    () => {
      opened()
      controller.enqueue(encoder.encode(TAIL))
      controller.close()
    },
    (error) => {
      opened()
      controller.error(error)
    },
  )
  const response = first.then(
    () => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } }),
  )
  return { response, flushes, result, caughtAtFirstFlush: () => caughtAtFirstFlush }
}

const httpServer = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if ((PAGES as readonly string[]).includes(pathname)) return respond(pathname as Page).response
    return clientFile(client, BASE, pathname) ?? new Response("Not found", { status: 404 })
  },
})
const origin = `http://127.0.0.1:${httpServer.port}`

/** Reads a response as it streams, with the time each chunk arrived. */
async function fetchTimed(path: Page): Promise<{ status: number; chunks: Flush[]; html: string }> {
  const started = performance.now()
  const response = await fetch(`${origin}${path}`)
  const chunks: Flush[] = []
  const decoder = new TextDecoder()
  for await (const chunk of response.body!)
    chunks.push({ at: Math.round(performance.now() - started), text: decoder.decode(chunk, { stream: true }) })
  return { status: response.status, chunks, html: chunks.map((c) => c.text).join("") }
}

const has = (text: string, id: string) => new RegExp(`\\bid="${id}"`).test(text)
const timeline = (flushes: Flush[], ids: string[]) =>
  flushes
    .map(
      (f, i) =>
        `#${i + 1} at ${f.at} ms, ${f.text.length} chars${ids
          .filter((id) => has(f.text, id))
          .map((id) => ` [${id}]`)
          .join("")}`,
    )
    .join("; ")

const direct = Object.fromEntries(
  await Promise.all(
    PAGES.map(async (page) => {
      const run = respond(page)
      const result = await run.result
      return [page, { flushes: run.flushes, caughtAtFirstFlush: run.caughtAtFirstFlush(), result }] as const
    }),
  ),
)
const served = Object.fromEntries(await Promise.all(PAGES.map(async (page) => [page, await fetchTimed(page)] as const)))

const ids = ["level", "late", "fallback", "pending-fallback", "value", "count"]

const unsized = respond("/before", AUTO_WITHOUT_SIZES)
const unsizedResult = await unsized.result
bar(
  'reading: with inOrder { strategy: "auto" } and no sizes every write is a network flush, so onBeforeFirstFlush runs before the boundary catches',
  unsizedResult.flushes > 100 && unsized.caughtAtFirstFlush() === false && unsizedResult.hasCaughtError === true,
  `/before: ${unsizedResult.flushes} flushes for ${unsized.flushes.reduce((n, f) => n + f.text.length, 0)} characters, the first ${JSON.stringify(unsized.flushes[0]?.text)}; onBeforeFirstFlush hasCaughtError ${unsized.caughtAtFirstFlush()}, result.hasCaughtError ${unsizedResult.hasCaughtError}`,
)
const evidence = (page: Page) =>
  `server writes: ${timeline(direct[page]!.flushes, ids)}\nonBeforeFirstFlush hasCaughtError ${direct[page]!.caughtAtFirstFlush}, result.hasCaughtError ${direct[page]!.result.hasCaughtError}, flushes ${direct[page]!.result.flushes}\nHTTP ${served[page]!.status}: ${timeline(served[page]!.chunks, ids)}`

const before = direct["/before"]!
bar(
  "Catch: a throw before the first flush gives the fallback's HTML and status 500 through onBeforeFirstFlush",
  before.caughtAtFirstFlush === true &&
    served["/before"]!.status === 500 &&
    has(served["/before"]!.html, "fallback") &&
    served["/before"]!.html.includes("qErr("),
  evidence("/before"),
)

const after = direct["/after"]!
const firstAfter = after.flushes[0]
const fallbackAt = after.flushes.findIndex((f) => has(f.text, "fallback"))
bar(
  "Catch: a throw after the first flush is swapped in (status already sent)",
  after.caughtAtFirstFlush === false &&
    after.result.hasCaughtError === true &&
    served["/after"]!.status === 200 &&
    !!firstAfter &&
    !has(firstAfter.text, "fallback") &&
    fallbackAt > 0 &&
    after.flushes[fallbackAt]!.text.includes("qErr(") &&
    after.flushes[fallbackAt]!.at >= 250,
  evidence("/after"),
)

const pending = direct["/pending"]!
const firstPending = pending.flushes[0]
const valueAt = pending.flushes.findIndex((f) => has(f.text, "value") || f.text.includes("Value: 42"))
bar(
  "Pending: a 500 ms value shows the fallback in the first flush and the value after it",
  !!firstPending &&
    has(firstPending.text, "pending-fallback") &&
    !firstPending.text.includes("Value: 42") &&
    valueAt > 0 &&
    pending.flushes[valueAt]!.at >= 450 &&
    firstPending.at < 450,
  evidence("/pending"),
)

interface View {
  fallback: string | null
  level: boolean
  late: boolean
  pendingFallback: boolean
  value: string | null
  count: string | null
}
// Qwik keeps a caught level and a settled fallback in the DOM and hides them (display: none), so the view reads what is visible.
const VIEW = `(() => {
  const visible = (selector) => { const e = document.querySelector(selector); return e && e.checkVisibility() ? e : null }
  return {
    fallback: visible("#fallback")?.textContent ?? null,
    level: !!visible("#level"),
    late: !!visible("#late"),
    pendingFallback: !!visible("#pending-fallback"),
    value: visible("#value")?.textContent ?? null,
    count: visible("#count")?.textContent ?? null,
  }
})()`

async function resumes(
  tab: Tab,
  path: Page,
  status = 200,
): Promise<{ view: View; counted: boolean; problems: string[]; expected: string[] }> {
  const from = tab.problems.length
  // A 500 document is reported by Chrome itself, twice; anything else is a problem.
  const isExpected = (problem: string) =>
    status !== 200 &&
    (problem === `HTTP ${status} ${origin}${path}` ||
      problem.startsWith(`log error: Failed to load resource: the server responded with a status of ${status}`))
  await tab.goto(`${origin}${path}`)
  await sleep(800)
  const view = await tab.evaluate<View>(VIEW)
  await tab.click("#count")
  const counted = await tab.waitFor(`document.querySelector("#count")?.textContent === "Count: 1"`)
  await sleep(300)
  const problems = tab.problems.slice(from)
  return { view, counted, problems: problems.filter((p) => !isExpected(p)), expected: problems.filter(isExpected) }
}

let exitCode = 1
const browser = await launch()
try {
  const tab = await browser.tab()
  const show = (r: Awaited<ReturnType<typeof resumes>>) =>
    `${JSON.stringify(r.view)}; the counter ${r.counted ? "counts" : "does not count"}; console: ${r.problems.join(" | ") || "clean"}${r.expected.length ? ` (Chrome's own report of the 500: ${r.expected.join(" | ")})` : ""}`
  const onBefore = await resumes(tab, "/before", 500)
  const onAfter = await resumes(tab, "/after")
  bar(
    "both Catch pages resume clean: the fallback stays, the level is gone, a counter beside it counts, no console output",
    [onBefore, onAfter].every(
      (r) => r.view.fallback !== null && !r.view.level && !r.view.late && r.counted && r.problems.length === 0,
    ),
    `/before: ${show(onBefore)}\n/after: ${show(onAfter)}`,
  )
  const onPending = await resumes(tab, "/pending")
  bar(
    "the Pending page ends with the value and without the fallback, and resumes clean",
    onPending.view.value === "Value: 42" &&
      !onPending.view.pendingFallback &&
      onPending.counted &&
      onPending.problems.length === 0,
    show(onPending),
  )
  console.log(`\n${browser.version}`)
  exitCode = summary()
} finally {
  await browser.close()
  httpServer.stop(true)
}
process.exit(exitCode)
