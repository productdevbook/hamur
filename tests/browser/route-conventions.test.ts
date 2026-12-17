import { expect } from "bun:test"
import { browserDescribe, browserTest, eachPreview, type ConsoleEntry, type Page, type Target } from "./runner.ts"

const MISMATCH = /mismatch|hydrat/i
const expected = (entry: ConsoleEntry) =>
  entry.text.includes("Failed to load resource") || /^(Hamur)?Error: (K61|Not Found|Page Not Found)/.test(entry.text)
const post = (target: Target, path: string) => fetch(new URL(path, target.origin()), { method: "POST" })
const k62Loads = async (target: Target) =>
  ((await (await fetch(new URL("/api/k-gate", target.origin()))).json()) as { k62Loads: number }).k62Loads
const signIn = (page: Page) => page.evaluate(`document.cookie = "k78=ok; path=/"`)

const BOUNDARY = ["K61 dash nav", "K61 dash boundary 500", "K61 retry"]

browserDescribe("K61 · route boundaries, not-found components and pending components", () => {
  eachPreview((_library, target) => {
    for (const [path, link, fixedLine] of [
      ["/dash/broken", "K61 broken", "K61 broken ok"],
      ["/dash/render-broken", "K61 render broken", "K61 render ok"],
    ] as const) {
      browserTest(
        `K61 · ${path} · a direct load keeps dash.error inside dash after hydration`,
        target,
        async (page) => {
          await post(target, "/api/k61-break")
          await page.goto(path)
          await page.waitForLines(BOUNDARY)
          await Bun.sleep(300)
          expect((await page.text()).split("\n"), `${path} after hydration`).toEqual(expect.arrayContaining(BOUNDARY))
          expect((await page.text()).split("\n"), `${path} after hydration`).not.toContain(fixedLine)
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          expect(page.problems(expected)).toEqual([])
        },
      )

      browserTest(
        `K61 · /k61-nav → ${path} · a client navigation shows dash.error inside dash, and K61 retry shows the page once the cause is fixed`,
        target,
        async (page) => {
          await post(target, "/api/k61-break")
          await page.goto("/k61-nav")
          await page.click(link)
          await page.waitForLines(BOUNDARY, ["K61 nav"])
          expect(await page.path(), `${path} location.pathname`).toBe(path)
          try {
            await post(target, "/api/k61-fix")
            await page.click("K61 retry")
            await page.waitForLines(["K61 dash nav", fixedLine], ["K61 dash boundary 500", "K61 retry"])
            expect(await page.path(), `${path} location.pathname after K61 retry`).toBe(path)
          } finally {
            await post(target, "/api/k61-break")
          }
          expect(page.documents).toHaveLength(1)
          expect(page.problems(expected)).toEqual([])
        },
      )
    }

    browserTest(
      "K61 · /dash/broken → / → /dash/broken · the default layout shows the error while the page does",
      target,
      async (page) => {
        await post(target, "/api/k61-break")
        await page.goto("/dash/broken")
        await page.waitForLines(["K61 layout error 500", ...BOUNDARY])
        await page.click("Root home")
        await page.waitForPage("Home", "/")
        await page.waitForNoText("K61 layout error 500")
        await page.back()
        await page.waitForLines(["K61 layout error 500", ...BOUNDARY])
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K61 · /k61-nav → /shop/7 · a client navigation shows shop/_not-found inside the shop page",
      target,
      async (page) => {
        await page.goto("/k61-nav")
        await page.click("K61 shop")
        await page.waitForLines(["K61 shop nav", "K61 shop not found 404"], ["K61 nav", "K61 product"])
        expect(await page.path()).toBe("/shop/7")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K61 · /k61-nav → /dash/redirects · a redirect() thrown by the load is followed to /about, not caught by dash.error",
      target,
      async (page) => {
        await page.goto("/k61-nav")
        await page.click("K61 redirects")
        await page.waitForPage("About", "/about")
        expect((await page.text()).split("\n")).not.toContain("K61 dash nav")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K61 · /k61-nav → /dash/fatal · a fatal error thrown by the load shows the app error page, not dash.error",
      target,
      async (page) => {
        await page.goto("/k61-nav")
        await page.click("K61 fatal")
        await page.waitForLines(["Conformance error page"], ["K61 nav", "K61 dash nav", "K61 dash boundary 500"])
        expect(await page.path()).toBe("/dash/fatal")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K61 · /k61-nav → /slow · slow.pending shows after about 1 s and the page after about 2 s, with no document request",
      target,
      async (page) => {
        await page.goto("/k61-nav")
        await Bun.sleep(300)
        await page.click("K61 slow")
        const started = Date.now()
        await page.waitForLines(["K61 pending"], ["K61 nav", "K61 slow"], 10_000)
        const pendingAt = Date.now() - started
        // real clock: the pending delay (1 s) is the behaviour under test; a lower bound cannot fail on a slow runner, and the wait above ends the test at ten times it
        expect(pendingAt, "/slow: ms until #pending").toBeGreaterThan(700)
        expect(
          await page.evaluate<boolean>(
            `document.querySelector("#pending") !== null && document.querySelector("#slow") === null`,
          ),
        ).toBe(true)
        await page.waitForLines(["K61 slow"], ["K61 pending"], 20_000)
        const slowAt = Date.now() - started
        // real clock: the load takes 2 s; a lower bound cannot fail on a slow runner, and the wait above ends the test at ten times it
        expect(slowAt, "/slow: ms until #slow").toBeGreaterThan(1800)
        expect(await page.path()).toBe("/slow")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )
  })
})

browserDescribe("K62 · group layouts and breaking out of them", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K62 · /k62-nav → /settings · signed out, a click with no hover redirects the client navigation to /login through the group's middleware, and the group's load is not called",
      target,
      async (page) => {
        await page.goto("/k62-nav")
        const before = await k62Loads(target)
        await page.evaluate(
          `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === "K62 settings").click()`,
        )
        await page.waitForPage("Login", "/login")
        await Bun.sleep(300)
        expect(await k62Loads(target), "k62Loads after /k62-nav → /settings signed out, no hover").toBe(before)
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K62 · /k62-nav → /settings · signed out, the hover prefetch of the Link runs the group's load once (middleware does not run for a prefetch), and the redirected navigation runs it no more",
      target,
      async (page) => {
        await page.goto("/k62-nav")
        const before = await k62Loads(target)
        await page.click("K62 settings")
        await page.waitForPage("Login", "/login")
        await page.waitFor(
          () => k62Loads(target),
          (loads) => loads >= before + 1,
          "the hover prefetch's group load",
        )
        await Bun.sleep(300)
        expect(await k62Loads(target), "k62Loads after /k62-nav → /settings signed out, hover and click").toBe(
          before + 1,
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K62 · /k62-nav → /settings · signed in, a client navigation renders the group layout around the page and runs the group's load once",
      target,
      async (page) => {
        await page.goto("/k62-nav")
        await signIn(page)
        const before = await k62Loads(target)
        await page.click("K62 settings")
        await page.waitForLines(["K62 group layout", "K62 Settings", "K62 groups: app"], ["K62 nav"])
        expect(await page.path()).toBe("/settings")
        expect(await k62Loads(target), "k62Loads after /k62-nav → /settings signed in").toBe(before + 1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K62 · /settings/print · meta.parents: false renders without the group layout on a load and after a client navigation, and the group's load does not run",
      target,
      async (page) => {
        const before = await k62Loads(target)
        await page.goto("/settings/print")
        await page.waitForPage("K62 Print", "/settings/print")
        expect((await page.text()).split("\n"), "/settings/print after hydration").not.toContain("K62 group layout")
        expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
        await page.goto("/k62-nav")
        await page.click("K62 print")
        await page.waitForPage("K62 Print", "/settings/print")
        expect((await page.text()).split("\n"), "/settings/print after /k62-nav → K62 print").not.toContain(
          "K62 group layout",
        )
        expect(await k62Loads(target), "k62Loads after /settings/print twice").toBe(before)
        expect(page.documents).toHaveLength(2)
        expect(page.problems(expected)).toEqual([])
      },
    )
  })
})

browserDescribe("K63 · param matchers, meta.validate and meta.params", () => {
  eachPreview((_library, target) => {
    browserTest(
      "K63 · /k63-nav → /items/12, /items/abc · a client navigation picks items/[id=integer] for digits and items/[slug] otherwise",
      target,
      async (page) => {
        await page.goto("/k63-nav")
        await page.click("K63 integer")
        await page.waitForLines(["K63 integer item", "K63 id: 12"], ["K63 slug item"])
        expect(await page.path()).toBe("/items/12")
        await page.back()
        await page.waitForPage("K63 nav", "/k63-nav")
        await page.click("K63 slug")
        await page.waitForLines(["K63 slug item", "K63 slug: abc"], ["K63 integer item"])
        expect(await page.path()).toBe("/items/abc")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K63 · /handbook → /tr/handbook → /handbook · a link goes to the page with its optional param and back without it",
      target,
      async (page) => {
        await page.goto("/handbook")
        await page.waitForText("Language: none")
        await page.click("Handbook tr")
        await page.waitForText("Language: tr")
        expect(await page.path()).toBe("/tr/handbook")
        await page.click("Handbook plain")
        await page.waitForText("Language: none")
        expect(await page.path()).toBe("/handbook")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    browserTest(
      "K63 · /k63-nav → /k63-validate/12, /k63-params/12 · accepted params reach the page, meta.params coerced to a number",
      target,
      async (page) => {
        await page.goto("/k63-nav")
        await page.click("K63 validate ok")
        await page.waitForText("K63 validated id: 12")
        await page.back()
        await page.waitForPage("K63 nav", "/k63-nav")
        await page.click("K63 params ok")
        await page.waitForText("K63 typed id: number 12")
        expect(page.documents).toHaveLength(1)
        expect(page.problems(expected)).toEqual([])
      },
    )

    for (const [path, link] of [
      ["/k63-validate/abc", "K63 validate refused"],
      ["/k63-params/abc", "K63 params refused"],
    ] as const) {
      browserTest(
        `K63 · /k63-nav → ${path} · a refused param shows the app error page with 404 after a client navigation`,
        target,
        async (page) => {
          await page.goto("/k63-nav")
          await page.click(link)
          await page.waitForLines(
            ["Conformance error page"],
            ["K63 nav", "K63 validated id: abc", "K63 typed id: string abc"],
          )
          expect(await page.path(), `${path} location.pathname`).toBe(path)
          expect(
            (await page.text()).split("\n").some((line) => line.startsWith("404 ")),
            `${path}: a line "404 <message>"`,
          ).toBe(true)
          expect(page.documents).toHaveLength(1)
          expect(page.problems(expected)).toEqual([])
        },
      )
    }
  })
})
