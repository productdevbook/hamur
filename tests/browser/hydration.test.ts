import { beforeAll, expect, test } from "bun:test"
import { createPage, hasBrowser } from "../../packages/hamur/src/test/index.ts"
import {
  browserDescribe,
  browserTest,
  caughtBeforeFirstByte,
  eachPreview,
  pageFile,
  pageIncludes,
  preview,
  scriptsHolding,
  SERVER_TIMEOUT,
  TEST_TIMEOUT,
} from "./runner.ts"

browserDescribe("hydration", () => {
  eachPreview((library, target) => {
    test.skipIf(!hasBrowser())(
      "K13 · / hydrates with a clean console",
      async () => {
        const page = await createPage(new URL("/", target.origin()).href)
        try {
          expect(await page.text("h1")).toBe("Home")
          expect(page.problems()).toEqual([])
        } finally {
          await page.close()
        }
      },
      TEST_TIMEOUT,
    )

    if (library === "qwik") {
      browserTest(
        "K13 · qwik: / resumes with a clean console: no component runs on load, so no script holds the render code of the page or the app root, and a Link click navigates without a document request",
        target,
        async (page) => {
          await page.goto("/")
          expect(await page.heading()).toBe("Home")
          expect(await scriptsHolding(page, ["View a", "App root"])).toEqual([])
          await page.click("About")
          await page.waitForPage("About", "/about")
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (library === "angular" && pageFile(library, "static")) {
      test.skipIf(!hasBrowser())(
        "/static, a script-free page, has no script and loads without a hydration error",
        async () => {
          const page = await createPage(new URL("/static", target.origin()).href, { wait: "load" })
          try {
            expect(await page.evaluate<boolean>("document.querySelector('script') === null")).toBe(true)
            expect(page.problems()).toEqual([])
          } finally {
            await page.close()
          }
        },
        TEST_TIMEOUT,
      )
    }

    if (pageFile(library, "boundary")) {
      browserTest(
        "K16 · /boundary keeps the ErrorBoundary fallback after hydration, without a mismatch",
        target,
        async (page) => {
          await page.goto("/boundary")
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Boundary")
          expect(lines).toContain("Caught: Internal Server Error")
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(caughtBeforeFirstByte(library))).toEqual([])
        },
      )
    }

    if (pageFile(library, "async-error")) {
      browserTest(
        "K35 · /async-error keeps the masked useAsyncData error after hydration, without a mismatch",
        target,
        async (page) => {
          await page.goto("/async-error")
          await Bun.sleep(300)
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Async error")
          expect(lines).toContain("Error: Internal Server Error (500)")
          expect(await page.evaluate("document.documentElement.outerHTML.includes('k35-secret')")).toBe(false)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "boundary-async")) {
      browserTest(
        "K22 · /boundary-async keeps the server's fallback for a late error after hydration, without a mismatch",
        target,
        async (page) => {
          await page.goto("/boundary-async")
          await page.evaluate("new Promise((resolve) => setTimeout(resolve, 300))")
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Async boundary")
          expect(lines).toContain("Caught: Internal Server Error")
          expect(lines).not.toContain("Late thrower")
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "boundary-late")) {
      browserTest(
        "K23 · /boundary-late hydrates into the server's fallback for an error thrown after the streamed shell",
        target,
        async (page) => {
          await page.goto("/boundary-late")
          await page.waitForText("Caught: Internal Server Error")
          await Bun.sleep(300)
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Late boundary")
          expect(lines).toContain("Caught: Internal Server Error")
          expect(lines).not.toContain("Loaded")
          expect(lines).not.toContain("Loading")
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageIncludes(library, "async", "window.marker")) {
      browserTest(
        "K17 · /async runs its unkeyed useHead script once and keeps one copy in the head",
        target,
        async (page) => {
          await page.goto("/async")
          await page.waitForText("Async: from-api")
          expect(await page.evaluate("window.marker")).toBe(1)
          expect(
            await page.evaluate(
              `[...document.head.querySelectorAll("script")].filter((node) => node.textContent.includes("window.marker=1")).length`,
            ),
          ).toBe(1)
          expect(page.problems()).toEqual([])
        },
      )
    }

    browserTest(
      "K36 · /setup-throw hydrates the error page with its status, without a mismatch",
      target,
      async (page) => {
        await page.goto("/setup-throw")
        await page.waitForLines(["Conformance error page", "418 setup teapot"], ["Setup throw"])
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(
          page.problems(
            (entry) =>
              entry.text.startsWith("Failed to load resource") &&
              entry.url === new URL("/setup-throw", target.origin()).href,
          ),
        ).toEqual([])
      },
    )

    browserTest(
      "K37 · a direct load of /cookie-ssr sets the k37 cookie and hydrates without a mismatch",
      target,
      async (page) => {
        await page.goto("/cookie-ssr")
        await page.waitForText("OK: true")
        expect(await page.evaluate("document.cookie.split('; ')")).toContain("k37=v1")
        expect(
          await page.evaluate(`fetch("/api/whoami").then((response) => response.json()).then((body) => body.cookie)`),
        ).toContain("k37=v1")
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K58 · /request shows the browser's host and the server's accept-language after hydration, without a mismatch",
      target,
      async (page) => {
        await page.session.send("Network.setExtraHTTPHeaders", { headers: { "accept-language": "tr-TR" } })
        await page.goto("/request")
        await Bun.sleep(300)
        const host = (await page.evaluate("location.host")) as string
        const lines = (await page.text()).split("\n")
        expect(lines).toContain(`Host: ${host}`)
        expect(
          lines.filter((line) => line.startsWith("Language: ")),
          "/request: the Language line after hydration",
        ).toEqual(["Language: tr-TR"])
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K58 · /gone/x keeps its own markup after hydration on the document's 404, without a mismatch",
      target,
      async (page) => {
        await page.goto("/gone/x")
        await Bun.sleep(300)
        expect((await page.text()).split("\n")).toContain("Gone")
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(
          page.problems(
            (entry) =>
              entry.text.startsWith("Failed to load resource") &&
              entry.url === new URL("/gone/x", target.origin()).href,
          ),
        ).toEqual([])
      },
    )

    browserTest(
      "K58 · /response hydrates and keeps the cookie its component set, without a mismatch",
      target,
      async (page) => {
        await page.goto("/response")
        await Bun.sleep(300)
        expect((await page.text()).split("\n")).toContain("Response")
        expect(await page.evaluate("document.cookie.split('; ')")).toContain("c321=1")
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K19 · the parent page, which has no reads, has no data in useMatches() after hydration",
      target,
      async (page) => {
        for (const path of ["/nested/child", "/nested"]) {
          await page.goto(path)
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Parent")
          expect(lines).toContain("Parent data: null")
          if (path === "/nested/child") expect(lines).toContain("Child")
        }
        expect(page.problems()).toEqual([])
      },
    )

    if (pageFile(library, "app-info")) {
      browserTest(
        "K27 · /app-info keeps the app:adapter output and runtimeConfig.public after hydration, without a mismatch",
        target,
        async (page) => {
          await page.goto("/app-info")
          const lines = (await page.text()).split("\n")
          expect(lines).toContain("Adapter hook: ran")
          expect(lines).toContain("Theme: dark")
          if (library === "vue") expect(lines).toContain("Vue plugin: installed")
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (pageFile(library, "app-info")) {
      browserTest("K30 · /app-info?tab=1 keeps Full path: /app-info?tab=1 after hydration", target, async (page) => {
        await page.goto("/app-info?tab=1")
        expect((await page.text()).split("\n")).toContain("Full path: /app-info?tab=1")
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      })
    }

    if (library !== "html" && pageFile(library, "hydrated")) {
      browserTest("/hydrated enables its button after hydration, without a mismatch", target, async (page) => {
        await page.goto("/hydrated")
        await page.waitForLines(["Hydrated", "Ready"])
        await page.evaluate(
          "new Promise((resolve) => { const check = () => (document.querySelector('button').disabled ? setTimeout(check, 20) : resolve(true)); check(); })",
        )
        expect(await page.evaluate("document.querySelector('button').disabled")).toBe(false)
        expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      })
    }

    for (const name of ["ids", "ids-data"]) {
      if (library === "html" || !pageFile(library, name)) continue
      browserTest(
        `/${name} keeps its ids from the server HTML through hydration, without a mismatch`,
        target,
        async (page) => {
          await page.goto(`/${name}`)
          await page.waitForLines(["Ids"])
          const served = await page.evaluate(
            'fetch(location.pathname).then((response) => response.text()).then((html) => JSON.stringify([...html.matchAll(/<input\\b[^>]*\\bid="([^"]+)"/g)].map((match) => match[1])))',
          )
          const hydrated = await page.evaluate(
            "JSON.stringify([...document.querySelectorAll('input')].map((input) => input.id))",
          )
          const labels = await page.evaluate(
            "JSON.stringify([...document.querySelectorAll('label')].map((label) => label.htmlFor))",
          )
          expect(hydrated).toBe(served)
          expect(labels).toBe(served)
          expect(JSON.parse(String(served))).toHaveLength(2)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    }

    browserTest("K11 · /spa mounts on the client", target, async (page) => {
      await page.goto("/spa")
      await page.waitForPage("SPA", "/spa")
      expect(page.problems()).toEqual([])
    })
  })
})

browserDescribe("conformance-angular · preview", () => {
  let server: Awaited<ReturnType<typeof preview>> | undefined
  const target = { label: "angular-preview", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => void (server = await preview("angular")), SERVER_TIMEOUT)

  browserTest(
    "K13 · / hydrates with no console error and no NG0507, keeps the server <h1> and replays a click made before hydration once",
    target,
    async (page) => {
      const held: string[] = []
      let released = false
      page.session.on("Fetch.requestPaused", ({ requestId }: { requestId: string }) => {
        if (released) void page.session.send("Fetch.continueRequest", { requestId }).catch(() => {})
        else held.push(requestId)
      })
      await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*/_hamur/*.js*" }] })
      await page.session.send("Page.navigate", { url: new URL("/", target.origin()).href })
      await page.waitFor(
        () => page.evaluate<boolean>(`Boolean(document.querySelector("#__hamur > hamur-app h1"))`),
        Boolean,
        "the server <h1>",
      )
      await page.evaluate(`(window.__serverH1 = document.querySelector("#__hamur h1"), true)`)
      await page.click("Root count: 0")
      await Bun.sleep(200)
      expect((await page.text()).split("\n")).toContain("Root count: 0")

      released = true
      for (const requestId of held.splice(0)) await page.session.send("Fetch.continueRequest", { requestId })
      await page.waitForText("Root count: 1")
      await page.settle()
      await Bun.sleep(300)
      expect((await page.text()).split("\n")).toContain("Root count: 1")
      expect(await page.evaluate(`document.querySelector("#__hamur h1") === window.__serverH1`)).toBe(true)
      await page.click("Root count: 1")
      await page.waitForText("Root count: 2")
      expect(page.console.filter((entry) => /NG0?5\d\d/.test(entry.text))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("K10 · a click on a link in /nested shows the child without a document request", target, async (page) => {
    await page.goto("/nested")
    await page.waitForText("Parent")
    await page.click("Child")
    await page.waitFor(
      async () => [(await page.text()).split("\n").filter((line) => line === "Child").length, await page.path()],
      ([children, path]) => children === 2 && path === "/nested/child",
      "the child page",
    )
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})
