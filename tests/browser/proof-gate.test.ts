import { expect } from "bun:test"
import { browserDescribe, browserTest, doorId, eachPreview, type Page } from "./runner.ts"

interface Gate {
  k77Reads: number
  k77Marks: string[]
  k78Rows: number
}

const gate = async (page: Page) => (await fetch(new URL("/api/k-gate", page.origin))).json() as Promise<Gate>
const functions = (page: Page, from: number) =>
  page.requests.slice(from).filter((url) => new URL(url).pathname.startsWith("/_hamur/fn/"))
const atPath = (page: Page, path: string) =>
  page.waitFor(
    () => page.path(),
    (found) => found === path,
    `the path ${path}`,
  )
const hover = async (page: Page, text: string) => {
  const point = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = [...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)}).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point })
}
const heldClick = async (page: Page, text: string, hold: number) => {
  const point = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = [...document.querySelectorAll("a")].find((node) => node.textContent.trim() === ${JSON.stringify(text)}).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  const press = { ...point, button: "left", clickCount: 1 }
  await page.session.send("Input.dispatchMouseEvent", { type: "mousePressed", ...press, buttons: 1 })
  await Bun.sleep(hold)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...press, buttons: 0 })
}
const clickLinks = (page: Page, ...texts: string[]) =>
  page.evaluate(
    `for (const text of ${JSON.stringify(texts)}) [...document.querySelectorAll("a")].find((node) => node.textContent.trim() === text).click()`,
  )
/** Ends once the browser has told of the change, which drops the data of the reads. */
const EXPIRE = `new Promise((done) => {
  cookieStore.addEventListener("change", () => done(true), { once: true })
  document.cookie = "k78=; Max-Age=0; path=/"
})`

browserDescribe("the proof gate", () => {
  eachPreview((library, target) => {
    const stateful = library !== "html"

    browserTest(
      "a parent's read is kept across its children, and a child that left is read again with the parent's data it needs",
      target,
      async (page) => {
        await page.goto("/k77/child")
        const before = (await gate(page)).k77Reads
        const from = page.requests.length
        await page.click("K77 other")
        await atPath(page, "/k77/other")
        await page.click("K77 child")
        await atPath(page, "/k77/child")
        await page.settle()
        const reads = functions(page, from).map((url) => new URL(url).pathname)
        expect(reads).toEqual([`/_hamur/fn/${doorId("k77Chained")}`])
        expect((await gate(page)).k77Reads).toBe(before + 1)
      },
    )

    browserTest("a superseded navigation aborts the signal of its read", target, async (page) => {
      await page.goto("/k77-nav")
      const before = (await gate(page)).k77Marks.length
      await page.click("K77 signal go")
      await page.waitFor(
        async () => (await gate(page)).k77Marks.length,
        (count) => count > before,
        "the read to start",
      )
      await page.click("About")
      await atPath(page, "/about")
      await page.waitFor(
        async () => (await gate(page)).k77Marks.length,
        (count) => count >= before + 2,
        "the read to end",
      )
      expect((await gate(page)).k77Marks.slice(before)).toEqual(["started", "aborted"])
    })

    if (stateful)
      browserTest(
        "a navigation superseded before it reaches the hover's read still aborts it",
        target,
        async (page) => {
          await page.goto("/k77-nav")
          // A page Qwik resumed prefetches no data before its first navigation.
          if (library === "qwik") {
            await page.click("About")
            await page.waitForPage("About", "/about")
            await page.evaluate("history.back()")
            await page.waitForPage("K77 nav", "/k77-nav")
            await page.settle()
          }
          const before = (await gate(page)).k77Marks.length
          await hover(page, "K77 signal go")
          await page.waitFor(
            async () => (await gate(page)).k77Marks.length,
            (count) => count > before,
            "the hover's read to start",
          )
          await clickLinks(page, "K77 signal go", "About")
          await atPath(page, "/about")
          await page.waitFor(
            async () => (await gate(page)).k77Marks.length,
            (count) => count >= before + 2,
            "the read to end",
          )
          expect((await gate(page)).k77Marks.slice(before)).toEqual(["started", "aborted"])
        },
      )

    if (stateful)
      browserTest("signing out refreshes the page, whose guarded read refuses at once", target, async (page) => {
        await page.goto("/k78")
        await page.click("Sign in")
        await page.waitFor(
          () => page.evaluate<string>("document.cookie"),
          (cookie) => cookie.includes("k78=ok"),
          "the session",
        )
        await page.settle()
        await page.click("Chain a")
        await page.waitForLines(["K78 chain a"])
        await page.click("Sign out")
        await page.waitForText("401 Sign in first")
        expect(await page.text()).not.toContain("k78-secret-row")
      })

    browserTest(
      "a session that expires under a parent on screen: the next navigation asks the parent's and the child's handler again, and both refuse",
      target,
      async (page) => {
        await page.goto("/k78")
        await page.click("Sign in")
        await page.waitFor(
          () => page.evaluate<string>("document.cookie"),
          (cookie) => cookie.includes("k78=ok"),
          "the session",
        )
        await page.settle()
        await page.click("Chain a")
        await page.waitForLines(["K78 chain a"])
        await page.settle()
        const kept = page.requests.length
        await page.click("Chain b")
        await page.waitForLines(["K78 chain b"])
        await page.settle()
        const child = functions(page, kept).at(-1)!.split("?")[0]
        await page.click("Chain a")
        await page.waitForLines(["K78 chain a"])
        await page.settle()
        const rows = (await gate(page)).k78Rows
        await page.evaluate(EXPIRE)
        const from = page.requests.length
        await hover(page, "Chain b")
        if (stateful)
          await page.waitFor(
            async () => functions(page, from).length,
            (count) => count === 2,
            "the hover's reads",
          )
        await page.settle()
        await heldClick(page, "Chain b", 300)
        await page.waitForText("401 Sign in first")
        await page.settle()
        expect(await page.text()).not.toContain("K78 chain b")
        const parent = new URL(`/_hamur/fn/${doorId("loadK78Chain")}`, page.origin).href
        expect(
          functions(page, from)
            .map((url) => url.split("?")[0]!)
            .sort(),
        ).toEqual([child, child, parent, parent].sort())
        expect((await gate(page)).k78Rows).toBe(rows)
      },
    )

    if (!stateful) {
      browserTest(
        "html: signing out is a document post that keeps the page; the next navigation is refused",
        target,
        async (page) => {
          await page.goto("/k78")
          await page.click("Sign in")
          await page.waitFor(
            () => page.evaluate<string>("document.cookie"),
            (cookie) => cookie.includes("k78=ok"),
            "the session",
          )
          await page.goto("/k78-chain/a")
          await page.click("Sign out")
          await page.waitFor(
            () => page.evaluate<string>("document.cookie"),
            (cookie) => !cookie.includes("k78=ok"),
            "the session to end",
          )
          await page.settle()
          await page.click("Chain b")
          await page.waitForText("401 Sign in first")
        },
      )

      browserTest(
        "html: a form is a document post, the page renders the answer in one response with no stub call",
        target,
        async (page) => {
          await page.goto("/k76")
          const from = page.requests.length
          const documents = page.documents.length
          await page.click("Save")
          await page.waitForText("Failure: 422 Name is required")
          expect(functions(page, from)).toEqual([])
          expect(page.documents).toHaveLength(documents + 1)

          await page.goto("/k71")
          const notes = async () => Number((await page.text()).match(/^Notes: (\d+)$/m)![1])
          const before = await notes()
          const marked = page.requests.length
          await page.click("Add fresh note")
          await page.waitForText(`Notes: ${before + 1}`)
          expect(functions(page, marked)).toEqual([])
        },
      )
    }
  })
})
