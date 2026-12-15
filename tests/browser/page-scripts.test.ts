import { afterAll, beforeAll, describe, expect } from "bun:test"
import { addPageScripts, COPIED, READ_LOG, type PageScriptLibrary } from "./page-scripts.ts"
import { browserDescribe, browserTest, devFixture, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const LIBRARIES: PageScriptLibrary[] = ["html", "react"]
const TAG = /<script\b[^>]*\bdata-hamur-script\b[^>]*>/g

const waitForLog = (page: Page, log: string[]) =>
  page.waitFor(
    () => page.evaluate<string[]>(READ_LOG),
    (found) => found.length >= log.length,
    `the page script's log ${JSON.stringify(log)}`,
  )

/** Waits for `log`, then long enough for a start or a cleanup too many to show. */
async function expectLog(page: Page, log: string[]): Promise<void> {
  await waitForLog(page, log)
  await Bun.sleep(150)
  expect(await page.evaluate<string[]>(READ_LOG)).toEqual(log)
}

async function expectCopyWorks(page: Page): Promise<void> {
  await page.evaluate(
    `void document.querySelectorAll("button[data-copy]").forEach((button) => { delete button.dataset.copied })`,
  )
  await page.click("Copy")
  await page.waitFor(
    () => page.evaluate<string | null>(COPIED),
    (value) => value === "yes",
    "the page script to take the click",
  )
}

/** Clicks the island until it counts, which is when its runtime, and the swap's with it, is on the page. */
const hydratedIsland = (page: Page) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("counter"); button?.click(); return button?.textContent ?? null; })()`,
      ),
    (text) => text !== null && text !== "Count 0",
    "the island to hydrate",
  )

function started(library: PageScriptLibrary, label: string, mode: "preview" | "dev", config?: string) {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    const run = mode === "dev" ? devFixture : previewFixture
    server = await run(`islands-${library}`, label, (root) => addPageScripts(root, library, config))
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label, origin: () => server!.origin, output: () => server?.output() ?? "" }
  const html = async (path: string) =>
    (await fetch(new URL(path, server!.origin), { headers: { accept: "text/html" } })).text()
  return { target, html }
}

browserDescribe("page scripts", () => {
  for (const library of LIBRARIES)
    for (const mode of ["preview", "dev"] as const)
      describe(`islands-${library} · ${mode}`, () => {
        const { target, html } = started(library, `page-scripts-${library}-${mode}`, mode)

        browserTest(
          "a hydrated page starts its script after hydration, and each navigation runs one cleanup and one start, back and forward too",
          target,
          async (page) => {
            const served = await html("/ps-full")
            expect(served.match(TAG)).toBeNull()
            expect(served.match(/<link rel="modulepreload"[^>]*data-hamur-script/g)).toHaveLength(1)
            await page.goto("/ps-full")
            const log = ["top", "start /ps-full"]
            await expectLog(page, log)
            expect(await page.evaluate("document.documentElement.dataset.pageScript")).toBe("ready")
            await expectCopyWorks(page)

            await page.click("To other")
            await page.waitForPage("Other page", "/ps-other")
            log.push("stop", "start /ps-other")
            await expectLog(page, log)
            await expectCopyWorks(page)
            await page.click("To query")
            log.push("stop", "start /ps-other?tab=2")
            await expectLog(page, log)
            await page.click("To hash")
            await page.waitFor(
              () => page.evaluate<string>("location.hash"),
              (hash) => hash === "#end",
              "the hash",
            )
            await expectLog(page, log)
            await page.click("To plain")
            await page.waitForPage("Plain page", "/ps-plain")
            log.push("stop")
            await expectLog(page, log)
            await page.back()
            await page.waitForPage("Other page", "/ps-other")
            log.push("start /ps-other?tab=2")
            await expectLog(page, log)
            await page.forward()
            await page.waitForPage("Plain page", "/ps-plain")
            log.push("stop")
            await expectLog(page, log)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          },
        )

        browserTest(
          "a page without one loads none, and a navigation to a page with one starts it",
          target,
          async (page) => {
            await page.goto("/ps-plain")
            expect(await page.evaluate<number>(`document.querySelectorAll("[data-hamur-script]").length`)).toBe(0)
            await page.click("To full")
            await page.waitForPage("Full page", "/ps-full")
            await expectLog(page, ["top", "start /ps-full"])
            await expectCopyWorks(page)
            expect(page.problems()).toEqual([])
          },
        )

        browserTest("an ssr: false page starts its script once it rendered", target, async (page) => {
          await page.goto("/ps-spa")
          await expectLog(page, ["top", "start /ps-spa"])
          await expectCopyWorks(page)
          await page.click("To plain")
          await page.waitForPage("Plain page", "/ps-plain")
          await expectLog(page, ["top", "start /ps-spa", "stop"])
          expect(page.problems()).toEqual([])
        })

        if (library === "react") {
          browserTest("a component that mounts later starts its script, once for the page", target, async (page) => {
            await page.goto("/ps-late")
            expect(await page.evaluate<string[]>(READ_LOG)).toEqual([])
            await page.click("Toggle")
            await expectLog(page, ["top", "start /ps-late"])
            await expectCopyWorks(page)
            await page.click("Toggle")
            await page.click("Toggle")
            await expectLog(page, ["top", "start /ps-late"])
            await expectCopyWorks(page)
            expect(page.problems()).toEqual([])
          })

          browserTest(
            "a script only a browser-rendered island names starts on each swap to its page",
            target,
            async (page) => {
              await page.gotoScriptFree("/ps-only")
              const log = ["top", "start /ps-only"]
              await expectLog(page, log)
              await page.click("Swap")
              await page.waitForPage("No script page", "/ps-none")
              log.push("stop")
              await expectLog(page, log)
              await page.click("Swap")
              await page.waitForPage("Only page", "/ps-only")
              log.push("start /ps-only")
              await expectLog(page, log)
              await expectCopyWorks(page)
              expect(page.documents).toHaveLength(1)
              expect(page.problems()).toEqual([])
            },
          )
        }

        browserTest(
          "a script-free page and an island page without an island run the script and the head's function, and name no other module",
          target,
          async (page) => {
            for (const path of ["/ps-static", "/ps-still"]) {
              if (mode === "preview") {
                const served = await html(path)
                expect(served.match(TAG), path).toHaveLength(1)
                expect(served.match(/<script\b[^>]*type="module"/g), path).toHaveLength(1)
                expect(served, path).not.toContain("modulepreload")
              }
              await page.gotoScriptFree(path)
              await expectLog(page, ["top", `start ${path}`])
              await expectCopyWorks(page)
              if (path === "/ps-static")
                expect(await page.evaluate("document.documentElement.dataset.theme")).toBe("stored")
            }
            expect(page.problems()).toEqual([])
          },
        )

        browserTest(
          "an island page runs the script, and a swap runs one cleanup and one start with no document load",
          target,
          async (page) => {
            await page.gotoScriptFree("/ps-island")
            const log = ["top", "start /ps-island"]
            await expectLog(page, log)
            await expectCopyWorks(page)
            await hydratedIsland(page)
            await page.click("Swap")
            await page.waitForPage("Second island page", "/ps-island-b")
            log.push("stop", "start /ps-island-b")
            await expectLog(page, log)
            await expectCopyWorks(page)
            await page.back()
            await page.waitForPage("Island page", "/ps-island")
            log.push("stop", "start /ps-island")
            await expectLog(page, log)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          },
        )

        browserTest("a swap to HTML that forges a page script's tag loads its document", target, async (page) => {
          await page.gotoScriptFree("/ps-island")
          await hydratedIsland(page)
          await page.evaluate(`void (document.querySelector("[data-hamur-swap] a").href = "/ps-visitor")`)
          await page.click("Swap")
          await page.waitFor(
            () => page.evaluate<string | null>(`document.querySelector("h1")?.textContent ?? null`),
            (text) => text === "Visitor page",
            "the visitor's page",
          )
          expect(page.documents.map((url) => new URL(url).pathname)).toEqual(["/ps-island", "/ps-visitor"])
        })
      })
})

browserDescribe("page scripts under a content security policy", () => {
  for (const library of LIBRARIES)
    for (const mode of ["hash", "nonce"])
      describe(`islands-${library} · ${mode}, strictDynamic`, () => {
        const { target, html } = started(
          library,
          `page-scripts-${library}-${mode}`,
          "preview",
          `server: { csp: { mode: "${mode}", strictDynamic: true } }`,
        )

        browserTest(
          "the script runs on every kind of page, after a navigation and after a swap",
          target,
          async (page) => {
            await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
              source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI), true);`,
            })
            const expectClean = async () => expect(await page.evaluate<string[]>("window.__csp")).toEqual([])
            const tag = (await html("/ps-static")).match(TAG)![0]
            expect(tag).toContain(mode === "hash" ? ' integrity="sha384-' : ' nonce="')

            await page.gotoScriptFree("/ps-static")
            await expectLog(page, ["top", "start /ps-static"])
            expect(await page.evaluate("document.documentElement.dataset.theme")).toBe("stored")
            await expectCopyWorks(page)
            await expectClean()

            await page.gotoScriptFree("/ps-island")
            await expectLog(page, ["top", "start /ps-island"])
            await hydratedIsland(page)
            await page.click("Swap")
            await page.waitForPage("Second island page", "/ps-island-b")
            await expectLog(page, ["top", "start /ps-island", "stop", "start /ps-island-b"])
            await expectCopyWorks(page)
            await expectClean()

            await page.goto("/ps-plain")
            await page.click("To full")
            await page.waitForPage("Full page", "/ps-full")
            await expectLog(page, ["top", "start /ps-full"])
            await expectCopyWorks(page)
            await expectClean()
            expect(page.problems()).toEqual([])
          },
        )
      })
})
