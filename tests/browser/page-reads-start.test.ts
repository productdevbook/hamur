import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const ROUNDS = 7
/** A slow phone, as `bench/navigation.ts` has it. */
const SLOW = { offline: false, latency: 150, downloadThroughput: 204_800, uploadThroughput: 96_000 }
const FULL_SPEED = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
const CPU = 4

const timed = (more: string) => `import { param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"
export const meta = { layout: false${more} }
export const reads = { post: read(getPost, { id: param("id") }) }
export default () => \`<main><h1>\${useData(reads).post.title}</h1></main>\`
`

const FILES = {
  "app/pages/timing.ts": `import { Link } from "@hamur/adapter-html"
export const meta = { layout: false }
export default () => \`<main><h1>Timing</h1>\${Link({ to: "/timed/one", prefetch: false, children: "Plain" })}\${Link({ to: "/timed-after/one", prefetch: false, children: "After middleware" })}</main>\`
`,
  "app/pages/timed/[id].ts": timed(""),
  "app/pages/timed-after/[id].ts": timed(", middleware: async () => {}"),
  // A hook that may change who asks holds the reads back, and costs no request of its own.
  "app/plugins/late.client.ts": `import { definePlugin } from "hamur/app"
export default definePlugin((app) => {
  if (location.search === "?late") app.hooks.hook("page:beforeNavigate", () => {})
})
`,
}

const CASES = [
  { name: "handlers alone, reads at the click", from: "/timing", to: "/timed/one" },
  { name: "handlers alone, reads after the chunk", from: "/timing?late", to: "/timed/one" },
  { name: "route middleware, reads at the click where they may", from: "/timing", to: "/timed-after/one" },
  { name: "route middleware, reads after the chunk", from: "/timing?late", to: "/timed-after/one" },
]

/** Milliseconds from the click on the link to `to` until its page is in the document. */
const clickToCommit = (page: Page, to: string) =>
  page.evaluate<number>(`new Promise((done) => {
    const seen = new MutationObserver(() => {
      if (document.querySelector("h1")?.textContent !== "Post one") return
      seen.disconnect()
      done(performance.now() - start)
    })
    seen.observe(document, { subtree: true, childList: true, characterData: true })
    const start = performance.now()
    document.querySelector('a[href="${to}"]').click()
  })`)

const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1]!

browserDescribe("when the reads of a page start", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-reads-html", "page-reads-start", async (root) => {
      for (const [name, source] of Object.entries(FILES)) await Bun.write(join(root, name), source)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "a cold click on a slow phone, with and without route middleware",
    { label: "page-reads-start", origin: () => server!.origin, output: () => server?.output() ?? "" },
    async (page) => {
      const times = CASES.map((): number[] => [])
      for (let round = 0; round <= ROUNDS; round++) {
        for (let at = 0; at < CASES.length; at++) {
          const index = (at + round) % CASES.length
          const { from, to } = CASES[index]!
          await page.session.send("Network.emulateNetworkConditions", FULL_SPEED)
          await page.session.send("Emulation.setCPUThrottlingRate", { rate: 1 })
          await page.goto(from)
          await page.waitFor(
            () => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"),
            Boolean,
            "the client to start",
          )
          await page.waitForQuiet()
          const before = page.requests.length
          await page.session.send("Network.emulateNetworkConditions", SLOW)
          await page.session.send("Emulation.setCPUThrottlingRate", { rate: CPU })
          const time = await clickToCommit(page, to)
          expect(page.requests.slice(before).filter((url) => url.includes("/_hamur/fn/"))).toHaveLength(1)
          if (round > 0) times[index]!.push(time)
        }
      }
      for (const [index, { name }] of CASES.entries())
        console.log(
          `page reads, click to commit, cold, ${SLOW.latency} ms latency, CPU x${CPU}, median of ${ROUNDS}: ${name}: ${median(times[index]!).toFixed(0)} ms`,
        )
      expect(page.problems()).toEqual([])
    },
    180_000,
  )
})
