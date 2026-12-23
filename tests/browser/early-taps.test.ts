import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { hydrationWarnings, openHeld, openPartHeld, tap, text } from "./early-taps.ts"
import {
  browserDescribe,
  browserTest,
  eachPreview,
  pageFile,
  preview,
  previewFixture,
  SERVER_TIMEOUT,
} from "./runner.ts"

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

    // The html fixture's lazy part writes a button and adds no listener to it.
    if (library !== "html")
      browserTest(
        "a tap on a part that waits for its trigger hydrates it and reaches it once",
        target,
        async (page) => {
          const hold = await openHeld(page, "/lazy-hydration")
          await page.click("lazy-count: 2")
          await hold.release()
          await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
          await page.settle()
          expect(await page.text()).not.toContain("lazy-count: 4")
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

    if (library === "angular")
      browserTest(
        "a tap on a part whose hydration started waits for its first render, which gives the part its inputs",
        target,
        async (page) => {
          const { identifier } = await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
            source: `(() => {
              const { setTimeout: later, requestAnimationFrame: frame } = window;
              window.setTimeout = (run, ms = 0, ...args) => later(run, Math.max(ms, 300), ...args);
              window.requestAnimationFrame = (run) => later(() => frame(run), 300);
            })()`,
          })
          try {
            const hold = await openHeld(page, "/lazy-hydration")
            await page.click("lazy-count: 2")
            await hold.release()
            await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
            await page.settle()
            expect(await page.text()).not.toContain("lazy-count: 4")
            expect(page.problems()).toEqual([])
          } finally {
            await page.session.send("Page.removeScriptToEvaluateOnNewDocument", { identifier })
          }
        },
      )

    if (pageFile(library, "early-taps-lazy"))
      browserTest(
        "a button in a part whose code is still loading is answered once the part hydrates, tapped before the page hydrates or after",
        target,
        async (page) => {
          for (const when of ["before", "after"]) {
            const { root } = await preview(library)
            const hold = await openPartHeld(page, "/early-taps-lazy", join(root, ".output/public"), "lazy-part")
            await tap(page, "first")
            if (when === "before") await tap(page, "part")
            await hold.entry()
            await page.waitFor(
              () => text(page, "out"),
              (value) => value === "first: 1",
              "the page around the part",
            )
            if (when === "after") await tap(page, "part")
            await Bun.sleep(500)
            await hold.part()
            await page.waitFor(
              () => text(page, "part"),
              (value) => value === "part: 1",
              `the tap ${when} the page hydrated`,
            )
            await page.settle()
            expect(await text(page, "part")).toBe("part: 1")
          }
          if (library === "react") {
            await page.evaluate(
              `(window.__raw = 0, document.getElementById("raw").addEventListener("click", () => window.__raw++))`,
            )
            await tap(page, "raw")
            expect(await page.evaluate("window.__raw"), "HTML of the app that looks like a boundary").toBe(1)
          }
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

    if (!pageFile(library, "early-taps-late")) return

    browserTest(
      "a button that a streamed document brings late is answered as any other, tapped before hydration or after it",
      target,
      async (page) => {
        const html = await (await fetch(new URL("/early-taps-late", page.origin))).text()
        const streams = html.includes('id="late"')
        const hold = await openHeld(page, "/early-taps-late")
        expect(await text(page, "late")).toBe(streams ? "Late" : null)
        if (streams) await tap(page, "late")
        await tap(page, "first")
        await hold.release()
        const answered = `first: 1, late: ${streams ? 1 : 0}`
        await page.waitFor(
          () => text(page, "out"),
          (value) => value === answered,
          answered,
        )
        await page.settle()
        expect(await text(page, "out")).toBe(answered)

        await page.session.send("Page.navigate", { url: new URL("/early-taps-late", page.origin).href })
        await page.waitFor(
          () => page.evaluate<boolean>(`document.getElementById("first") !== null && !document.getElementById("late")`),
          Boolean,
          "the page without its late part",
        )
        await tap(page, "first")
        await page.waitFor(() => text(page, "late"), Boolean, "the late part")
        await tap(page, "late")
        await page.waitFor(
          () => text(page, "out"),
          (value) => value === "first: 1, late: 1",
          "first: 1, late: 1",
        )
        await page.settle()
        expect(await text(page, "out")).toBe("first: 1, late: 1")
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})

browserDescribe("what a tap given back cannot do", () => {
  eachPreview((library, target) => {
    if (library !== "react") return
    const APIS = ["copy", "open", "picker"]

    browserTest(
      "an API that asks for the visitor's own tap refuses it as the handler sees, and the next tap works as ever",
      target,
      async (page) => {
        await page.session.send("Page.setInterceptFileChooserDialog", { enabled: true })
        let choosers = 0
        page.session.on("Page.fileChooserOpened", () => void choosers++)
        const hold = await openHeld(page, "/early-taps-apis")
        await tap(page, "file")
        await page.waitFor(
          async () => choosers,
          (count) => count === 1,
          "the file input's own chooser before hydration",
        )
        for (const id of APIS) await tap(page, id)
        await page.waitFor(
          () => page.evaluate<boolean>("navigator.userActivation.isActive"),
          (active) => !active,
          "the visitor's activation to end",
        )
        await hold.release()
        await page.waitFor(
          () => text(page, "out"),
          (value) => value!.split(", ").length === APIS.length,
          "each handler to run",
        )
        await page.settle()
        const refused = (await text(page, "out"))!
        expect(refused.split(", ").sort()).toEqual(["copy NotAllowedError", "open null", "picker NotAllowedError"])
        expect(choosers).toBe(1)
        for (const id of APIS) await tap(page, id)
        await page.waitFor(
          () => text(page, "out"),
          (value) => value!.split(", ").length === APIS.length * 2,
          "each handler to run again",
        )
        expect(
          (await text(page, "out"))!
            .slice(refused.length + 2)
            .split(", ")
            .sort(),
        ).toEqual(["copy done", "open done", "picker done"])
        expect(page.problems()).toEqual([])
      },
    )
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
