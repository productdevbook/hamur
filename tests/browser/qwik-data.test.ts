import { beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-data", origin: () => server!.origin, output: () => server?.output() ?? "" }

const thrown = (page: Page) =>
  page.problems((entry) => entry.text.includes("thrown") || entry.text.includes("status of 409"))

browserDescribe("qwik · data, state, head and boundaries", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-data", "qwik-data")
  }, 180_000)

  browserTest(
    "a useState write reaches every reader of the key and stays across a navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Count: 1", "Shared count: 1"])
      await page.click("Bump")
      await page.waitForLines(["Count: 2", "Shared count: 2"])
      await page.click("Other")
      await page.waitForLines(["Other page", "Shared count: 2"], ["Data page"])
      await page.waitFor(page.title, (title) => title === "Other page", "the other page's title")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "useFetch's refresh and the router's fetch again, and useCookie's write sets the cookie",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      const first = Number(/Counted: (\d+)/.exec(await page.waitForLines(["Data page"]))?.[1])
      await page.click("Refresh")
      await page.waitForLines([`Counted: ${first + 1}`])
      await page.click("Read the page again")
      await page.waitForLines([`Counted: ${first + 2}`])
      await page.click("Dark")
      await page.waitForLines(["Theme: dark"])
      await page.waitFor(
        () => page.evaluate<string>("decodeURIComponent(document.cookie)"),
        (cookie) => cookie.includes('theme="dark"'),
        "the theme cookie",
      )
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "useHead follows the component's signals in the browser, keeps the server's other tags, and on a navigation keeps the layout's and drops the page's",
    target,
    async (page) => {
      const head = () =>
        page.evaluate<Record<string, string | null>>(`({
          probe: document.querySelector('meta[name="probe"]')?.content ?? null,
          count: document.querySelector('meta[name="count"]')?.content ?? null,
          safe: document.querySelector('meta[name="safe"]')?.content ?? null,
          layout: document.querySelector('meta[name="layout"]')?.content ?? null,
          canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
          lang: document.documentElement.getAttribute("lang"),
          body: document.body.getAttribute("class"),
          title: document.title,
        })`)
      await page.gotoScriptFree("/head")
      await page.waitForLines(["Head page"])
      expect(await page.title()).toBe("Head page · Qwik")
      await page.click("Count 0")
      await page.waitFor(head, (tags) => tags.count === "1", "the count meta")
      await Bun.sleep(200)
      expect(await head()).toEqual({
        probe: "head-meta",
        count: "1",
        safe: "kept",
        layout: "default",
        canonical: "https://example.com/head",
        lang: "en",
        body: "head-body",
        title: "Head page · Qwik",
      })
      await page.click("Other")
      await page.waitForLines(["Other page"], ["Head page"])
      await page.waitFor(
        head,
        (tags) => tags.title === "Other page" && tags.probe === null && tags.canonical === null && tags.count === null,
        "the head page's tags to leave",
      )
      expect((await head()).layout).toBe("default")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "useFetch follows its key when the page renders for another id, and refresh and clear act on the new key",
    target,
    async (page) => {
      const item = async () => /Item: (.+)/.exec(await page.text())?.[1] ?? ""
      await page.gotoScriptFree("/items/1")
      await page.waitFor(item, (text) => /^1 run \d+$/.test(text), "item 1")
      await page.click("Item two")
      const second = await page.waitFor(item, (text) => /^2 run \d+$/.test(text), "item 2")
      const runs = Number(/run (\d+)/.exec(second)?.[1])
      await page.click("Refresh item")
      await page.waitFor(item, (text) => text === `2 run ${runs + 1}`, "item 2 fetched again")
      await page.click("Clear item")
      await page.waitFor(item, (text) => text === "idle", "item 2 cleared")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a page shown again runs its useFetch again rather than showing the entry it left",
    target,
    async (page) => {
      const counted = async () => Number(/Counted: (\d+)/.exec(await page.text())?.[1])
      await page.gotoScriptFree("/")
      const first = await page.waitFor(counted, (value) => value > 0, "the first count")
      await page.click("Other")
      await page.waitForLines(["Other page"], ["Data page"])
      await page.click("Home")
      await page.waitFor(counted, (value) => value > first, "a count fetched again")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "an entry no component follows any more is dropped: a page shown again starts idle",
    target,
    async (page) => {
      await page.gotoScriptFree("/note")
      await page.waitForLines(["Note: idle"])
      await page.click("Load note")
      await page.waitForLines(["Note: loaded note"])
      await page.click("Other")
      await page.waitForLines(["Other page"], ["Note page"])
      await page.back()
      await page.waitForLines(["Note page", "Note: idle"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a component that a plain click reveals before the client started fetches with useFetch",
    target,
    async (page) => {
      await page.gotoScriptFree("/reveal")
      await page.waitForLines(["Reveal page"])
      await page.click("Reveal")
      await page.waitForLines(["Revealed: from the server"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("useCookie follows a change made elsewhere once the client started", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Theme: light"])
    await page.click("Bump")
    await page.waitForLines(["Count: 2"])
    await page.evaluate(`document.cookie = "theme=" + encodeURIComponent(JSON.stringify("blue")) + "; path=/"`)
    await page.click("Reread theme")
    await page.waitForLines(["Theme: blue"])
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a useCookie write made while the started client hands over its value stays, and sets the cookie",
    target,
    async (page) => {
      await page.gotoScriptFree("/theme")
      await page.waitForLines(["Theme: light"])
      await page.click("Expose theme")
      await page.waitFor(() => page.evaluate<boolean>("Boolean(globalThis.themeSignal)"), Boolean, "the theme signal")
      await page.evaluate(`(() => {
        const { get, set } = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")
        Object.defineProperty(document, "cookie", {
          configurable: true,
          get() {
            delete document.cookie
            globalThis.themeSignal.value = "dark"
            return get.call(document)
          },
          set,
        })
        document.getElementById("other-link").dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))
      })()`)
      await page.waitForLines(["Theme: dark"])
      await page.waitFor(
        () => page.evaluate<string>("decodeURIComponent(document.cookie)"),
        (cookie) => cookie.includes('theme="dark"'),
        "the theme cookie",
      )
      expect((await page.text()).split("\n")).toContain("Theme: dark")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "no useState or useCookie write is lost while the client starts, however fast the next one follows",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Count: 1", "Visits: 0", "Size: 1"])
      await page.evaluate(`(async () => {
        for (let n = 0; n < 60; n++) {
          for (const id of ["bump", "visit", "grow"]) document.getElementById(id).click()
          await new Promise((resolve) => setTimeout(resolve, 5))
        }
      })()`)
      await page.waitForLines(["Count: 61", "Shared count: 61", "Visits: 60", "Size: 61"])
      await page.waitFor(
        () => page.evaluate<string>("document.cookie"),
        (cookie) => cookie.includes("visits=60"),
        "the visits cookie",
      )
      await page.click("Other")
      await page.waitForLines(["Other page", "Shared count: 61"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("useState takes the state a reload carried over when the client starts", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.click("Bump")
    await page.click("Grow")
    await page.waitForLines(["Count: 2", "Shared count: 2", "Size: 2"])
    await page.click("Reload with state")
    await page.waitFor(
      async () => page.documents.length,
      (count) => count === 2,
      "the reload",
    )
    await page.waitForLines(["Count: 1", "Shared count: 1", "Size: 1"])
    await Bun.sleep(300)
    await page.evaluate(
      `document.getElementById("other-link").dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))`,
    )
    await page.waitForLines(["Count: 2", "Shared count: 2", "Size: 2"])
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "an ErrorBoundary shows its fallback for a throw after a click, and reset renders the children again",
    target,
    async (page) => {
      await page.gotoScriptFree("/element")
      await page.waitForLines(["Fallback: conflict in the render"])
      await page.click("Break")
      await page.waitForLines(["Fallback: thrown after a click"], ["Break"])
      const resets = await page.evaluate<number>(`document.querySelectorAll("#clicker #element-reset").length`)
      expect(resets).toBe(1)
      await page.evaluate(`document.querySelector("#clicker #element-reset").click()`)
      await page.waitForLines(["Break"], ["Fallback: thrown after a click"])
      expect(page.documents.length).toBe(1)
      expect(thrown(page)).toEqual([])
    },
  )

  browserTest("a page that throws in a browser render shows its route boundary", target, async (page) => {
    await page.gotoScriptFree("/clicked")
    await page.waitForLines(["Clicked page"])
    await page.click("Break the page")
    await page.waitForLines(["Boundary 500 at /clicked", "useError: 500"], ["Clicked page"])
    expect(page.documents.length).toBe(1)
    expect(thrown(page)).toEqual([])
  })

  browserTest(
    "Retry of a route boundary shows the page once it no longer throws, and the boundary again while it does",
    target,
    async (page) => {
      const token = () => page.evaluate<string>(`document.querySelector("#retry-token")?.textContent ?? ""`)
      await page.gotoScriptFree("/retry")
      await page.waitForLines(["Retry page", "useError: none"])
      await page.click("Break the retry page")
      await page.waitForLines(["Retry boundary"], ["Retry page"])
      const first = await page.waitFor(token, Boolean, "the boundary's token")

      await page.click("Retry unmended")
      await page.waitFor(token, (text) => text !== "" && text !== first, "a new boundary after the page threw again")
      await page.waitForLines(["Retry boundary"], ["Retry page"])

      await page.click("Mend and retry")
      await page.waitForLines(["Retry page", "useError: none"], ["Retry boundary"])
      expect(page.documents.length).toBe(1)
      expect(thrown(page)).toEqual([])
    },
  )

  browserTest(
    "a string titleTemplate of a parent route stays in the browser's head across a navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/shell/one")
      await page.waitForLines(["Shell one"])
      expect(await page.title()).toBe("One | Shell")
      await page.click("Go to two")
      await page.waitForLines(["Shell two"], ["Shell one"])
      await page.waitFor(page.title, (title) => title === "Two | Shell", "the title through the parent's template")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
