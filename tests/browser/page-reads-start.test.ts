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
export default () => \`<main><h1>Timing</h1>\${Link({ to: "/timed/one", prefetch: false, children: "Plain" })}\${Link({ to: "/timed-after/one", prefetch: false, children: "After middleware" })}\${Link({ to: "/timed-declared/one", prefetch: false, children: "After middleware that says readsWait: false" })}\${Link({ to: "/plain", prefetch: false, children: "Elsewhere" })}</main>\`
`,
  "app/pages/links.ts": `import { Link } from "@hamur/adapter-html"
export const meta = { layout: false }
const hovered = () => ["one", "two", "three"].map((id) => Link({ to: "/hovered/" + id, children: "Hovered " + id })).join("")
export default () => \`<main><h1>Links</h1>\${hovered()}\${Link({ to: "/timed-declared/two", children: "Middleware that says readsWait: false" })}\${Link({ to: "/notes", prefetch: false, children: "Notes" })}</main>\`
`,
  "app/pages/plain.ts": `export const meta = { layout: false }
export default () => \`<main><h1>Elsewhere</h1></main>\`
`,
  "app/pages/hovered/[id].ts": timed(""),
  "server/notes.ts": `import { redirect } from "hamur/app"
import { defineHandler, refresh, setHeader, std } from "hamur/server"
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
export const addNoteAndGo = defineHandler({
  handler(input: { text?: string }) {
    notes.push(String(input.text))
    throw redirect("/notes")
  },
})
`,
  "app/pages/notes.ts": `import { read, useData } from "@hamur/adapter-html"
import { listNotes } from "#server"
export const meta = { layout: false }
export const reads = { notes: read(listNotes, { list: "all" }) }
export default () => \`<main><h1>Notes</h1><p>\${useData(reads).notes.join(", ")}</p></main>\`
`,
  "app/pages/timed/[id].ts": timed(""),
  "app/pages/timed-after/[id].ts": timed(", middleware: async () => {}"),
  "app/pages/timed-declared/[id].ts": `import held from "../../middleware/held.ts"\n${timed(", middleware: held")}`,
  "app/middleware/held.ts": `import { defineRouteMiddleware } from "hamur/app"
export default defineRouteMiddleware(
  async () => {
    while ("holdMiddleware" in globalThis) await new Promise((done) => setTimeout(done, 10))
  },
  { readsWait: false },
)
`,
  // A hook that may change who asks holds the reads back, and costs no request of its own.
  "app/plugins/late.client.ts": `import { definePlugin, refreshData, useCookie } from "hamur/app"
import { addNote, addNoteAndGo, addNoteAndRead } from "#server"
export default definePlugin((app) => {
  Object.assign(globalThis, {
    /** Ends once the browser has told of the change, which drops the data as the write does. */
    setTheme: (value: string) =>
      new Promise<void>((done) => {
        ;(globalThis as unknown as { cookieStore: EventTarget }).cookieStore.addEventListener("change", () => done(), { once: true })
        useCookie("theme", { app }).set(value)
      }),
    save: (text: string) => addNote({ text }).then(() => refreshData()),
    saveAndRead: (text: string) => addNoteAndRead({ text }).then(() => refreshData()),
    saveAndGo: (text: string) => addNoteAndGo({ text }).catch(() => {}),
  })
  if (location.search === "?late") app.hooks.hook("page:beforeNavigate", () => {})
})
`,
}

const CASES = [
  { name: "handlers alone, reads at the click", from: "/timing", to: "/timed/one" },
  { name: "handlers alone, reads after the chunk", from: "/timing?late", to: "/timed/one" },
  { name: "route middleware, reads at the click where they may", from: "/timing", to: "/timed-after/one" },
  { name: "route middleware, reads after the chunk", from: "/timing?late", to: "/timed-after/one" },
  {
    name: "route middleware that says readsWait: false, reads at the click",
    from: "/timing",
    to: "/timed-declared/one",
  },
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
        `${await Bun.file(door).text()}export { addNote, addNoteAndGo, addNoteAndRead, listNotes } from "./notes.ts"\n`,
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
      /** Opens `path` with the code of the navigator there: without it a click that comes first is all that is known of the page. */
      const openStarted = async (path: string) => {
        await open(path)
        await page.click("Elsewhere")
        await page.waitForPage("Elsewhere", "/plain")
        await page.back()
        await page.waitForPage("Timing", "/timing")
        await page.waitForQuiet()
      }
      for (const from of ["/timing", "/timing?late"])
        for (const delay of DELAYS) {
          let wasted = 0
          let cancelled = 0
          for (let round = 0; round < CANCELLED; round++) {
            await openStarted(from)
            const before = handlerCalls(page)
            await page.session.send("Network.emulateNetworkConditions", SLOW)
            const underWay = await page.evaluate<boolean>(`new Promise((done) => {
              document.querySelector('a[href="/timed/one"]').click()
              setTimeout(() => {
                const away = document.querySelector('a[href="/plain"]')
                away?.click()
                done(away !== null)
              }, ${delay})
            })`)
            if (!underWay) {
              await page.waitForPage("Post one", "/timed/one")
              expect(handlerCalls(page) - before).toBe(1)
              continue
            }
            cancelled++
            await page.waitForPage("Elsewhere", "/plain")
            const sent = handlerCalls(page) - before
            if (from === "/timing" && delay > 0) expect(sent).toBe(1)
            else expect(sent).toBeLessThanOrEqual(1)
            wasted += sent
          }
          console.log(
            `page reads, cancelled ${delay} ms after the click, page code cold, ${SLOW.latency} ms latency, reads ${from === "/timing" ? "at the click" : "after the chunk"}: ${wasted} of ${cancelled} cancelled navigations wasted a request, ${CANCELLED - cancelled} had shown their page`,
          )
          if (delay < 250) expect(cancelled).toBe(CANCELLED)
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
          expect(handlerCalls(page) - before).toBe(1)
          await page.evaluate(`document.querySelector('a[href="/hovered/${id}"]').click()`)
          await page.waitForPage(`Post ${id}`, `/hovered/${id}`)
          const sent = handlerCalls(page) - before
          expect(sent).toBeLessThanOrEqual(2)
          if (sent > 1) again++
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
    "middleware that says readsWait: false: the click sends the read before it ended, and nothing after a finished hover",
    target,
    async (page) => {
      await page.goto("/timing")
      await page.waitForQuiet()
      const clicked = handlerCalls(page)
      await page.evaluate(
        `globalThis.holdMiddleware = true; document.querySelector('a[href="/timed-declared/one"]').click()`,
      )
      await page.waitFor(
        async () => handlerCalls(page) - clicked,
        (sent) => sent === 1,
        "the click to send the read",
      )
      expect(await page.evaluate<string>('document.querySelector("h1").textContent')).toBe("Timing")
      await page.evaluate("delete globalThis.holdMiddleware")
      await page.waitForPage("Post one", "/timed-declared/one")
      expect(handlerCalls(page) - clicked).toBe(1)

      await page.goto("/links")
      await page.waitForQuiet()
      const hovered = handlerCalls(page)
      const link = `document.querySelector('a[href="/timed-declared/two"]')`
      await page.evaluate(`${link}.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`)
      await page.waitFor(
        async () => handlerCalls(page) - hovered,
        (sent) => sent === 1,
        "the hover to send the read",
      )
      await page.waitForQuiet()
      await page.evaluate(`${link}.click()`)
      await page.waitForPage("Post two", "/timed-declared/two")
      expect(handlerCalls(page) - hovered).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a save shows the new list past its max-age, and one request does when the handler reads it",
    target,
    async (page) => {
      await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
      await page.goto("/links")
      await page.click("Notes")
      await page.waitForLines(["first"])
      const before = handlerCalls(page)
      await page.evaluate('save("second")')
      await page.waitForLines(["first, second"])
      expect(handlerCalls(page) - before).toBe(2)
      await page.evaluate('saveAndRead("third")')
      await page.waitForLines(["first, second, third"])
      await page.waitForQuiet()
      expect(handlerCalls(page) - before).toBe(3)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a save that redirects to a list shows it with the new entry, inside its max-age",
    target,
    async (page) => {
      await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
      await page.goto("/links")
      await page.click("Notes")
      await page.waitForPage("Notes", "/notes")
      const list = (await page.text()).split("\n").find((line) => line.startsWith("first"))
      expect(list).toBeDefined()
      await page.back()
      await page.waitForPage("Links", "/links")
      const before = handlerCalls(page)
      await page.evaluate('saveAndGo("redirected")')
      await page.waitForPage("Notes", "/notes")
      const next = await page.waitFor(
        () => page.text(),
        (text) => text.includes(", redirected"),
        "the list with the new entry",
      )
      expect(next.split("\n").find((line) => line.startsWith("first"))).toStartWith(list!)
      expect(handlerCalls(page) - before).toBe(2)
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

const FORM_FILES = {
  "app/pages/index.tsx": `import { Link } from "@hamur/adapter-react"
export const meta = { layout: false }
export default () => <main><h1>Home</h1><Link to="/notes" prefetch={false}>Notes</Link></main>
`,
  "app/pages/notes.tsx": `import { Form, read, useData } from "@hamur/adapter-react"
import { addNote, addNoteAndRead, listNotes } from "#server"
export const meta = { layout: false }
export const reads = { notes: read(listNotes, { list: "all" }) }
export default function Notes() {
  const { notes } = useData(reads)
  return (
    <main>
      <h1>Notes</h1>
      <p>{notes.join(", ")}</p>
      <Form action={addNote}><input type="hidden" name="text" value="second" /><button>Save</button></Form>
      <Form action={addNoteAndRead}><input type="hidden" name="text" value="third" /><button>Save and read</button></Form>
    </main>
  )
}
`,
  "server/notes.ts": FILES["server/notes.ts"],
}

browserDescribe("a Form on a page with reads", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-reads-react", "page-reads-form", async (root) => {
      for (const [name, source] of Object.entries(FORM_FILES)) await Bun.write(join(root, name), source)
      const door = join(root, "server/index.ts")
      await Bun.write(
        door,
        `${await Bun.file(door).text()}export { addNote, addNoteAndRead, listNotes } from "./notes.ts"\n`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "page-reads-form", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a submit shows the new list past its max-age, and takes one request when the handler reads it",
    target,
    async (page) => {
      await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
      await page.goto("/")
      await page.click("Notes")
      await page.waitForLines(["first"])
      const before = handlerCalls(page)
      await page.click("Save")
      await page.waitForLines(["first, second"])
      await page.waitForQuiet()
      expect(handlerCalls(page) - before).toBe(2)
      await page.click("Save and read")
      await page.waitForLines(["first, second, third"])
      await page.waitForQuiet()
      expect(handlerCalls(page) - before).toBe(3)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})
