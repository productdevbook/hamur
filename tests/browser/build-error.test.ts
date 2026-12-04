import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, pageFile, SERVER_TIMEOUT } from "./runner.ts"

const BROKEN = "const oops = ;"
const RECOVER_MS = 5_000

const breakPage = (source: string) =>
  /<script[^>]*>/.test(source) ? source.replace(/<script[^>]*>/, (tag) => `${tag}\n${BROKEN}`) : `${BROKEN}\n${source}`

browserDescribe("build error on a document request", () => {
  for (const library of ["react", "svelte", "vue"]) {
    describe(`conformance-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-build-error`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a reload during a build error shows Bun's overlay; saving the fix hydrates the page without a reload by the test",
        target,
        async (page) => {
          const file = join("app/pages", pageFile(library, "index")!)
          const good = await Bun.file(join(server.root, file)).text()
          await page.goto("/")

          await editFileAtomically(server.root, file, breakPage)
          await page.waitFor(
            () => fetch(`${server.origin}/_hamur/shell`).then((response) => response.status),
            (status) => status === 500,
            "the failed client build",
          )
          await page.session.send("Page.reload", {})
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                `document.readyState === "complete" && document.title.includes("Build Failed") && getComputedStyle(document.querySelector("bun-hmr")).display === "block"`,
              ),
            Boolean,
            "Bun's build-error overlay",
          )
          expect(page.console.filter((entry) => entry.text.includes("appendChild"))).toEqual([])

          const documents = page.documents.length
          // The navigator stamps history.state right before it hydrates; the stamp of the first load survives the reloads.
          await page.evaluate(`history.replaceState(null, "")`)
          await Bun.write(join(server.root, file), good)
          const fixedAt = Date.now()
          const left = () => Math.max(1, RECOVER_MS - (Date.now() - fixedAt))
          await page.waitFor(
            () => page.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.hamurKey)`),
            Boolean,
            "the hydrated page after the fix",
            left(),
          )
          await page.click("Root count: 0")
          await page.waitForText("Root count: 1", left())
          expect(page.documents.length).toBeGreaterThan(documents)
          expect(page.console.filter((entry) => entry.text.includes("appendChild"))).toEqual([])
        },
      )
    })
  }
})
