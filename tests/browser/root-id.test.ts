import { beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  scriptsHolding,
  SERVER_TIMEOUT,
  STATEFUL,
} from "./runner.ts"

browserDescribe("app.rootId", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview with app.rootId "app"`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "root-id", (root) =>
          editFile(root, "hamur.config.ts", (source) => source.replace("app: {", 'app: { rootId: "app",')),
        )
      }, SERVER_TIMEOUT)
      const target = { label: `${library}-root-id`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest("K24 · the client hydrates #app and navigates without a reload", target, async (page) => {
        page.rootId = "app"
        await page.goto("/")
        expect(await page.evaluate<boolean>(`document.getElementById("__hamur") === null`)).toBe(true)
        expect((await page.text()).split("\n")).toEqual(expect.arrayContaining(["App root", "Conformance", "Home"]))
        // qwik resumes: no component runs on load.
        if (library === "qwik") expect(await scriptsHolding(page, ["App root"])).toEqual([])
        if (STATEFUL.includes(library)) {
          await page.click("Root count: 0")
          await page.waitForText("Root count: 1")
        }
        await page.click("Root bare")
        await page.waitForPage("Bare", "/bare")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    })
  }
})
