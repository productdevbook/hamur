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
export default () => \`<main><h1>Timing</h1>\${Link({ to: "/timed/one", prefetch: false, children: "Plain" })}\${Link({ to: "/timed-after/one", prefetch: false, children: "After middleware" })}\${Link({ to: "/plain", prefetch: false, children: "Elsewhere" })}</main>\`
`,
  "app/pages/links.ts": `import { Link } from "@hamur/adapter-html"
export const meta = { layout: false }
const hovered = () => ["one", "two", "three"].map((id) => Link({ to: "/hovered/" + id, children: "Hovered " + id })).join("")
export default () => \`<main><h1>Links</h1>\${hovered()}\${Link({ to: "/notes", prefetch: false, children: "Notes" })}</main>\`
`,
  "app/pages/plain.ts": `export const meta = { layout: false }
export default () => \`<main><h1>Elsewhere</h1></main>\`
`,
  "app/pages/hovered/[id].ts": timed(""),
  "server/notes.ts": `import { defineHandler, refresh, setHeader, std } from "hamur/server"
const notes = ["first"]
export const listNotes = defineHandler({
  method: "GET",
  input: std.object({ list: std.string() }),
  handler(_input, { event }) {
    setHeader(event, "cache-control", "private, max-age=60")
    return [...notes]
  },
})
export const addNote = defineHandler({
  handler(input: { text?: string }) {
    notes.push(String(input.text))
    return notes.length
  },
})
export const addNoteAndRead = defineHandler({
  async handler(input: { text?: string }, { event }) {
    notes.push(String(input.text))
    await refresh(event, listNotes, { list: "all" })
    return notes.length
  },
})
`,
  "app/pages/notes.ts": `import { Form, read, useData } from "@hamur/adapter-html"
import { addNote, addNoteAndRead, listNotes } from "#server"
export const meta = { layout: false }
export const reads = { notes: read(listNotes, { list: "all" }) }
export default () => \`<main><h1>Notes</h1><p>\${useData(reads).notes.join(", ")}</p>\${Form({ action: addNote }, '<input name="text" value="second"><button>Save</button>')}\${Form({ action: addNoteAndRead }, '<input name="text" value="third"><button>Save and read</button>')}</main>\`
`,
  "app/pages/timed/[id].ts": timed(""),
  "app/pages/timed-after/[id].ts": timed(", middleware: async () => {}"),
  // A hook that may change who asks holds the reads back, and costs no request of its own.
  "app/plugins/late.client.ts": `import { definePlugin, useCookie } from "hamur/app"
export default definePlugin((app) => {
  Object.assign(globalThis, { setTheme: (value: string) => useCookie("theme", { app }).set(value) })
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

const handlerCalls = (page: Page) => page.requests.filter((url) => url.includes("/_hamur/fn/")).length

const CANCELLED = 5
/** When the second click comes, in milliseconds after the first. */
const DELAYS = [0, 100, 250]

const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1]!

browserDescribe("when the reads of a page start", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-reads-html", "page-reads-start", async (root) => {
      for (const [name, source] of Object.entries(FILES)) await Bun.write(join(root, name), source)
      const door = join(root, "server/index.ts")
      await Bun.write(
        door,
        `${await Bun.file(door).text()}export { addNote, addNoteAndRead, listNotes } from "./notes.ts"\n`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "page-reads-start", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "what a navigation that another one cancels and an unrelated cookie waste",
    target,
    async (page) => {
      const open = async (path: string) => {
        await page.session.send("Network.emulateNetworkConditions", FULL_SPEED)
        await page.goto(path)
        await page.waitForQuiet()
      }
      for (const from of ["/timing", "/timing?late"])
        for (const delay of DELAYS) {
          let wasted = 0
          for (let round = 0; round < CANCELLED; round++) {
            await open(from)
            const before = handlerCalls(page)
            await page.session.send("Network.emulateNetworkConditions", SLOW)
            await page.evaluate(`new Promise((done) => {
              document.querySelector('a[href="/timed/one"]').click()
              setTimeout(() => (document.querySelector('a[href="/plain"]').click(), done()), ${delay})
            })`)
            await page.waitForPage("Elsewhere", "/plain")
            const sent = handlerCalls(page) - before
            expect(sent).toBeLessThanOrEqual(1)
            wasted += sent
          }
          console.log(
            `page reads, cancelled ${delay} ms after the click, cold, ${SLOW.latency} ms latency, reads ${from === "/timing" ? "at the click" : "after the chunk"}: ${wasted} of ${CANCELLED} navigations wasted a request`,
          )
        }

      const hovered = ["one", "two", "three"]
      for (const cookie of [false, true]) {
        let again = 0
        for (const id of hovered) {
          await open("/links")
          const before = handlerCalls(page)
          await page.evaluate(
            `document.querySelector('a[href="/hovered/${id}"]').dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`,
          )
          await page.waitFor(
            async () => handlerCalls(page) - before,
            (sent) => sent === 1,
            "the hover to send the read",
          )
          await page.waitForQuiet()
          if (cookie) await page.evaluate(`setTheme("${id}")`)
          await page.evaluate(`document.querySelector('a[href="/hovered/${id}"]').click()`)
          await page.waitForPage(`Post ${id}`, `/hovered/${id}`)
          again += handlerCalls(page) - before - 1
        }
        console.log(
          `page reads, hovered links whose read the click sent again, ${cookie ? "after an unrelated cookie changed" : "with nothing in between"}: ${again} of ${hovered.length}`,
        )
        expect(again).toBe(cookie ? hovered.length : 0)
      }
      expect(page.problems()).toEqual([])
    },
    180_000,
  )

  browserTest(
    "a save shows the new list past its max-age, and one request does when the handler reads it",
    target,
    async (page) => {
      await page.goto("/links")
      await page.click("Notes")
      await page.waitForLines(["first"])
      const before = handlerCalls(page)
      await page.click("Save")
      await page.waitForLines(["first, second"])
      expect(handlerCalls(page) - before).toBe(2)
      await page.click("Save and read")
      await page.waitForLines(["first, second, third"])
      await page.waitForQuiet()
      expect(handlerCalls(page) - before).toBe(3)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a cold click on a slow phone, with and without route middleware",
    target,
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
