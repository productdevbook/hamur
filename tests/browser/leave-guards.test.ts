import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type Page } from "./runner.ts"

const NOTE = `document.querySelector('[name="k60-note"]')`
const type = (page: Page, value: string) =>
  page.evaluate(
    `(() => { const note = ${NOTE}; note.value = ${JSON.stringify(value)}; note.dispatchEvent(new Event("input", { bubbles: true })); })()`,
  )
const note = (page: Page) => page.evaluate<string | null>(`${NOTE}?.value ?? null`)

const enter = async (page: Page, link: string, heading: string, path: string, value: string) => {
  await page.goto("/about")
  await page.click(link)
  await page.waitForPage(heading, path)
  await type(page, value)
}

/** Enters /k60-dirty and types, then waits until the blocker is armed: it listens for `beforeunload` once it runs and the form is dirty. Qwik's runs once its `shouldBlock` QRL has loaded, after the page shows. */
const enterDirty = async (page: Page) => {
  await enter(page, "K60 dirty page", "K60 dirty", "/k60-dirty", "typed")
  await page.waitFor(
    async () => {
      const { result } = await page.session.send<{ result: { objectId: string } }>("Runtime.evaluate", {
        expression: "window",
      })
      const { listeners } = await page.session.send<{ listeners: { type: string }[] }>(
        "DOMDebugger.getEventListeners",
        { objectId: result.objectId },
      )
      return listeners.some((listener) => listener.type === "beforeunload")
    },
    Boolean,
    "the blocker's beforeunload listener on window",
  )
}

const guardRan = (page: Page) =>
  page.waitFor(
    () => page.text(),
    (value) => /^Guard calls: [1-9]\d*$/m.test(value),
    'the line "Guard calls: <n>" with n above 0 on /k60',
  )

browserDescribe("K60 · leave guards and blockers", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K60 · /k60 · a leave guard returning false keeps the URL and the DOM after a Link click",
      target,
      async (page) => {
        await enter(page, "K60 page", "K60", "/k60", "typed")
        await page.click("K60 leave")
        await guardRan(page)
        expect(await page.path(), "/k60 location.pathname after the guard ran").toBe("/k60")
        expect(await page.heading()).toBe("K60")
        expect(await note(page)).toBe("typed")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K60 · /k60 · a leave guard returning false keeps the URL and the DOM after browser back",
      target,
      async (page) => {
        await enter(page, "K60 page", "K60", "/k60", "typed")
        await page.back()
        await guardRan(page)
        await Bun.sleep(300)
        expect(await page.path(), "/k60 location.pathname after the guard ran").toBe("/k60")
        expect(await page.heading()).toBe("K60")
        expect(await note(page)).toBe("typed")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K60 · /k60-dirty · with a dirty form, a Link click shows the app's dialog and reset() keeps the URL and the DOM",
      target,
      async (page) => {
        await enterDirty(page)
        await page.click("K60 dirty leave")
        await page.waitForText("Unsaved changes. Leave for /about?")
        expect(await page.path()).toBe("/k60-dirty")
        await page.click("Stay")
        await page.waitForNoText("Unsaved changes. Leave for /about?")
        expect(await page.path()).toBe("/k60-dirty")
        expect(await page.heading()).toBe("K60 dirty")
        expect(await note(page)).toBe("typed")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K60 · /k60-dirty · with a dirty form, proceed() navigates to the link's target",
      target,
      async (page) => {
        await enterDirty(page)
        await page.click("K60 dirty leave")
        await page.waitForText("Unsaved changes. Leave for /about?")
        await page.click("Leave")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K60 · /k60-dirty · with a dirty form, browser back shows the dialog and location.pathname is unchanged after reset()",
      target,
      async (page) => {
        await enterDirty(page)
        await page.back()
        await page.waitForText("Unsaved changes. Leave for /about?")
        await page.waitFor(
          () => page.path(),
          (path) => path === "/k60-dirty",
          "location.pathname /k60-dirty while blocked",
        )
        await page.click("Stay")
        await page.waitForNoText("Unsaved changes. Leave for /about?")
        await Bun.sleep(300)
        expect(await page.path()).toBe("/k60-dirty")
        expect(await page.heading()).toBe("K60 dirty")
        expect(await note(page)).toBe("typed")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
