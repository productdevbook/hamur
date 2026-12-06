import { rm } from "node:fs/promises"
import { join } from "node:path"
import { bar, sleep, summary } from "./lib/bars.ts"
import { buildClient, buildServer, clientFile, documentOf } from "./lib/build.ts"
import { launch } from "./lib/chrome.ts"
import { ROOT, versionsRead } from "./lib/optimizer.ts"

const OUT = join(ROOT, "dist/q4")
const BASE = "/build/"
const UPDATE_MS = 5000

await rm(OUT, { recursive: true, force: true })
console.log(await versionsRead())

const client = await buildClient([join(ROOT, "app/q4/client.ts"), join(ROOT, "app/q4/root.tsx")], join(OUT, "client"))
const server = await buildServer({
  entry: join(ROOT, "q4-server-entry.ts"),
  outdir: join(OUT, "server"),
  manifest: client.manifest,
})
if (!client.build.success || client.missing.length || !server.build.success)
  throw new Error(`build failed: ${client.missing.join("\n")}`)
const { render } = (await import(join(OUT, "server/index.mjs"))) as {
  render(path: string, base: string): Promise<string>
}

const pageA = await render("/a", BASE)
const documentListeners = [...pageA.matchAll(/\bq-d:([\w-]+)="([^"]+)"/g)].map(([, name, value]) => ({ name, value }))
const registered = [...pageA.matchAll(/_qwikEv[^<]*/g)].map(([text]) => text).join(" ")
bar(
  'useOnDocument("hamur-update", …) is written as a document listener that qwikloader registers',
  documentListeners.length === 1 && registered.includes(`d:${documentListeners[0]!.name}`),
  `attributes: ${documentListeners.map(({ name, value }) => `q-d:${name}="${value}"`).join(" ") || "none"}; event registration: ${registered || "none"}`,
)

const httpServer = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === "/a" || pathname === "/b")
      return new Response(documentOf(await render(pathname, BASE), "Qwik update spike"), {
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    return clientFile(client, BASE, pathname) ?? new Response("Not found", { status: 404 })
  },
})
const origin = `http://127.0.0.1:${httpServer.port}`

interface View {
  layouts: string[]
  page: string | null
  count: string | null
  sameButton: boolean
}
const VIEW = `({
  layouts: [...document.querySelectorAll("[data-layout]")].map((e) => e.getAttribute("data-layout")),
  page: document.querySelector("[data-page]")?.getAttribute("data-page") ?? null,
  count: document.querySelector("#shell-count")?.textContent ?? null,
  sameButton: document.querySelector("#shell-count")?.__spikeMark === true,
})`
const update = (path: string) =>
  `Promise.race([import(${JSON.stringify(`${BASE}client.js`)}).then((m) => m.update(${JSON.stringify(path)})), new Promise((done) => setTimeout(() => done("no answer within ${UPDATE_MS} ms"), ${UPDATE_MS}))])`
const show = (view: View) =>
  `layouts ${view.layouts.join(" > ")}, page ${view.page}, ${JSON.stringify(view.count)}${view.sameButton ? ", the same button element" : ""}`

let exitCode = 1
const browser = await launch()
try {
  const tab = await browser.tab()
  await tab.goto(`${origin}/a`)
  await sleep(500)
  const onLoad = tab.requests.map((u) => new URL(u).pathname)
  const first = await tab.evaluate<View>(VIEW)
  const paused = await tab.evaluate<string | null>(`document.querySelector("hamur-app")?.getAttribute("q:container")`)
  const answer = await tab.evaluate<unknown>(update("/b"))
  const afterFirst = await tab.evaluate<View>(VIEW)
  bar(
    "on a paused container (no event yet), the hamur-update CustomEvent on document reaches the handler through qwikloader, which writes the store and re-renders",
    paused === "paused" &&
      first.page === "a" &&
      afterFirst.page === "b" &&
      afterFirst.layouts.join() === "shell,blog" &&
      (answer as { inDom?: string })?.inDom === "b",
    `before: q:container="${paused}", ${show(first)}, requests on load ${onLoad.join(", ")}; done(${JSON.stringify(answer)}); after: ${show(afterFirst)}`,
  )

  await tab.goto(`${origin}/a`)
  await sleep(500)
  for (let i = 0; i < 3; i++) await tab.click("#shell-count")
  const counted = await tab.waitFor(`document.querySelector("#shell-count")?.textContent === "Shell count: 3"`)
  await tab.evaluate(`document.querySelector("#shell-count").__spikeMark = true`)
  const before = await tab.evaluate<View>(VIEW)
  const requested = tab.requests.length
  const toB = await tab.evaluate<{ path?: string; inDom?: string } | string>(update("/b"))
  const onB = await tab.evaluate<View>(VIEW)
  const toBRequests = tab.requests.slice(requested).map((u) => new URL(u).pathname)
  bar(
    "_waitUntilRendered resolves after the new page is in the DOM",
    typeof toB === "object" && toB.inDom === "b" && toB.path === "/b",
    `done(${JSON.stringify(toB)}): the page in the DOM when _waitUntilRendered(_getDomContainer(element)) resolved`,
  )
  bar(
    "a navigation to a page with another layout updates the DOM and the kept layout's counter keeps its count",
    counted &&
      before.count === "Shell count: 3" &&
      onB.layouts.join() === "shell,blog" &&
      onB.page === "b" &&
      onB.count === "Shell count: 3" &&
      onB.sameButton,
    `before: ${show(before)}; after /b: ${show(onB)}; requests for the update: ${toBRequests.join(", ")}`,
  )

  await tab.click("#shell-count")
  const four = await tab.waitFor(`document.querySelector("#shell-count")?.textContent === "Shell count: 4"`)
  const toA = await tab.evaluate<unknown>(update("/a"))
  const onA = await tab.evaluate<View>(VIEW)
  bar(
    "the kept layout still counts after the update, and a navigation back keeps the count",
    four && onA.layouts.join() === "shell,docs" && onA.page === "a" && onA.count === "Shell count: 4" && onA.sameButton,
    `after one more click ${four ? "Shell count: 4" : "not 4"}; done(${JSON.stringify(toA)}); after /a: ${show(onA)}`,
  )
  bar(
    "the console is clean",
    tab.problems.length === 0,
    tab.problems.join("\n") || "no console message, exception or failed request",
  )
  console.log(`\n${browser.version}`)
  exitCode = summary()
} finally {
  await browser.close()
  httpServer.stop(true)
}
process.exit(exitCode)
