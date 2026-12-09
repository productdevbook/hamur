import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, LIBRARIES, libraryDescribe, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const MISMATCH = /mismatch|hydrat/i

browserDescribe("an intercepted route renders over the list", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `groups-${library}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c520`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`groups-${library}`, "c520")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "a click on /photo/1 from /feed keeps #feed and shows #photo-modal, the address bar shows /photo/1 and useRoute() differs by outlet",
        target,
        async (page) => {
          await page.goto("/feed")
          await page.waitForLines(["Feed", "Feed path /feed"], ["Photo modal 1"])
          await Bun.sleep(300)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          await page.evaluate(`(window.__feed = document.getElementById("feed"), true)`)
          await page.click("Open photo 1")
          await page.waitForLines(["Feed", "Feed path /feed", "Photo modal 1"])
          expect(await page.path()).toBe("/photo/1")
          expect(
            await page.evaluate<boolean>(
              `(${library === "html" ? "true" : 'document.getElementById("feed") === window.__feed'}) && Boolean(document.querySelector("#feed #photo-modal"))`,
            ),
          ).toBe(true)
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest("a reload of /photo/1 shows the full page without #feed", target, async (page) => {
        await page.goto("/feed")
        await page.waitForLines(["Feed"])
        await Bun.sleep(300)
        await page.click("Open photo 1")
        await page.waitForLines(["Photo modal 1"])
        await page.session.send("Page.reload", {})
        await page.waitFor(
          () =>
            page.evaluate<boolean>(
              `Boolean(document.querySelector("h1")) && document.querySelector("h1").textContent.trim() === "Photo 1"`,
            ),
          Boolean,
          "the full photo page after a reload",
        )
        expect(
          await page.evaluate<boolean>(`!document.getElementById("feed") && !document.getElementById("photo-modal")`),
        ).toBe(true)
        expect(await page.path()).toBe("/photo/1")
      })

      browserTest("back closes the modal and keeps #feed", target, async (page) => {
        await page.goto("/feed")
        await page.waitForLines(["Feed"])
        await Bun.sleep(300)
        await page.evaluate(`(window.__feed = document.getElementById("feed"), true)`)
        await page.click("Open photo 1")
        await page.waitForLines(["Photo modal 1"])
        await page.back()
        await page.waitForLines(["Feed", "Feed path /feed"], ["Photo modal 1"])
        expect(await page.path()).toBe("/feed")
        expect(
          await page.evaluate<boolean>(
            `(${library === "html" ? "true" : 'document.getElementById("feed") === window.__feed'}) && Boolean(document.getElementById("feed")) && !document.getElementById("photo-modal")`,
          ),
        ).toBe(true)
      })

      browserTest(
        "Link mask renders its target under the mask's address and is not intercepted",
        target,
        async (page) => {
          await page.goto("/feed")
          await page.waitForLines(["Feed"])
          await Bun.sleep(300)
          await page.click("Open photo 2 masked")
          await page.waitForLines(["Photo 2"], ["Feed", "Photo modal 2"])
          expect(await page.path()).toBe("/photo/9")
          expect(page.documents).toHaveLength(1)
          await page.session.send("Page.reload", {})
          await page.waitFor(
            () => page.evaluate<string>(`document.querySelector("h1")?.textContent.trim() ?? ""`),
            (value) => value === "Photo 9",
            "the mask's own page after a reload",
          )
        },
      )
    })
  }
})
