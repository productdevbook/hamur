import { afterAll, beforeAll, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  eachPreview,
  pageFile,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

/** Opens `path` with the client entry held, so the page is painted and nothing of it hydrates until `release`. */
async function openHeld(page: Page, path: string): Promise<{ release(): Promise<void> }> {
  const html = await (await fetch(new URL(path, page.origin))).text()
  const entry = html.match(/<script type="module" src="([^"]+)"/)![1]!
  const hold = await page.holdRequests(new URL(entry, page.origin).pathname)
  await page.session.send("Page.navigate", { url: new URL(path, page.origin).href })
  await page.waitFor(
    async () => hold.held(),
    (count) => count > 0,
    "the request of the client entry",
  )
  await page.waitFor(
    () => page.evaluate<boolean>(`document.readyState !== "loading"`),
    Boolean,
    `the document of ${path}`,
  )
  return hold
}

async function tap(page: Page, id: string): Promise<void> {
  const box = await page.evaluate<{ x: number; y: number }>(
    `(() => { const rect = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`,
  )
  const press = { ...box, button: "left", clickCount: 1 } as const
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...box })
  await page.session.send("Input.dispatchMouseEvent", { type: "mousePressed", buttons: 1, ...press })
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseReleased", buttons: 0, ...press })
}

const text = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent.trim() ?? null`)
const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

browserDescribe("taps before hydration", () => {
  eachPreview((library, target) => {
    if (!pageFile(library, "early-taps")) return

    browserTest(
      "buttons, a checkbox, a text field, a select and a form used before hydration are answered once, in order, after it",
      target,
      async (page) => {
        const hold = await openHeld(page, "/early-taps")
        await tap(page, "count")
        await tap(page, "count")
        await tap(page, "press")
        await tap(page, "check")
        await tap(page, "text")
        await page.session.send("Input.insertText", { text: "ab" })
        await tap(page, "add")
        await tap(page, "text")
        await page.session.send("Input.insertText", { text: "c" })
        await page.evaluate(
          `(() => { const select = document.getElementById("pick"); select.value = "b"; for (const type of ["input", "change"]) select.dispatchEvent(new Event(type, { bubbles: true })); })()`,
        )
        await tap(page, "q")
        await page.session.send("Input.insertText", { text: "zz" })
        await tap(page, "send-button")
        expect(await text(page, "out")).toBe(
          "count: 0, presses: 0, checked: false/0, text: , added: -, pick: a, sent: -/0",
        )
        await hold.release()
        const answered = "count: 1, presses: 1, checked: true/1, text: abc, added: ab, pick: b, sent: zz/1"
        await page.waitFor(
          () => text(page, "out"),
          (value) => value === answered,
          answered,
        )
        await page.settle()
        expect(await text(page, "out")).toBe(answered)
        expect(
          await page.evaluate<unknown[]>(
            `[document.getElementById("check").checked, document.getElementById("text").value, document.getElementById("pick").value, document.getElementById("q").value, location.search]`,
          ),
        ).toEqual([true, "abc", "b", "zz", ""])
        await tap(page, "count")
        await page.waitFor(
          () => text(page, "out"),
          (value) => value!.startsWith("count: 2,"),
          "a tap after hydration to count once",
        )
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a summary, a form with an action and a link do not wait for hydration", target, async (page) => {
      await openHeld(page, "/early-taps")
      await tap(page, "summary")
      expect(await page.evaluate<boolean>(`document.getElementById("details").open`)).toBe(true)
      for (const id of ["native-button", "link"]) {
        await tap(page, id)
        await page.waitFor(
          () => page.evaluate<string>("location.pathname"),
          (path) => path === "/about",
          `the document /about after a tap on #${id}`,
        )
        if (id === "native-button") await openHeld(page, "/early-taps")
      }
    })

    browserTest("a tap on a part that waits for its trigger hydrates it and reaches it once", target, async (page) => {
      const hold = await openHeld(page, "/lazy-hydration")
      await page.click("lazy-count: 2")
      await hold.release()
      await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
      await page.settle()
      expect(await page.text()).not.toContain("lazy-count: 4")
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })
  })
})

for (const library of ["react", "preact", "vue", "svelte", "solid", "html"])
  browserDescribe(`taps before an island hydrates · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `islands-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: `islands-${library}`, origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest("a load and an idle island each answer one tap", target, async (page) => {
      const hold = await openHeld(page, "/directives")
      await tap(page, "eager")
      await tap(page, "eager")
      await tap(page, "idle")
      expect([await text(page, "eager"), await text(page, "idle")]).toEqual(["eager 0", "idle 0"])
      await hold.release()
      for (const id of ["eager", "idle"])
        await page.waitFor(
          () => text(page, id),
          (value) => value === `${id} 1`,
          `the tap on the ${id} island`,
        )
      await page.waitForQuiet()
      expect([await text(page, "eager"), await text(page, "idle")]).toEqual(["eager 1", "idle 1"])
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })
  })
