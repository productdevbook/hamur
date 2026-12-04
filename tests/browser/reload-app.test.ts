import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { ModuleLibrary } from "../conformance/module-runner.ts"
import { RELOAD_APP_TITLE, reloadAppPage } from "./reload-app-pages.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const prepared = (library: string) => async (root: string) => {
  await editFile(root, "hamur.config.ts", (config) => config.replace("app: {", "app: { restoreState: true,"))
  for (const [path, content] of Object.entries(reloadAppPage(library as ModuleLibrary))) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
}

const cart = (page: Page) => page.evaluate<string>(`document.querySelector('[data-cart="value"]').textContent`)

browserDescribe("reloadApp and app.restoreState", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "reload-app", prepared(library))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-reload-app`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "useState keeps its value after reloadApp({ persistState: true }) and the item is gone",
        target,
        async (page) => {
          await page.goto("/reload-state")
          await page.waitForPage(RELOAD_APP_TITLE, "/reload-state")
          expect(await cart(page)).toBe("cart: empty")
          await page.click("Add milk")
          await page.waitFor(
            () => cart(page),
            (text) => text === "cart: milk",
            "cart: milk",
          )
          const documents = page.documents.length
          await page.click("Reload now")
          await page.waitFor(
            async () => page.documents.length,
            (length) => length === documents + 1,
            "the reload",
          )
          await page.waitFor(
            () => cart(page),
            (text) => text === "cart: milk",
            "cart: milk after the reload",
          )
          expect(await page.evaluate<boolean>(`sessionStorage.getItem("hamur:state") === null`)).toBe(true)
          expect(await page.evaluate<string>(`JSON.parse(sessionStorage.getItem("hamur:reload")).url`)).toBe(
            `${server!.origin}/reload-state`,
          )
        },
      )

      browserTest("two calls within the ttl reload once", target, async (page) => {
        await page.goto("/reload-state")
        await page.waitForPage(RELOAD_APP_TITLE, "/reload-state")
        const documents = page.documents.length
        await page.click("Reload twice")
        await page.waitFor(
          async () => page.documents.length,
          (length) => length === documents + 1,
          "the reload",
        )
        await Bun.sleep(1_500)
        expect(page.documents.length).toBe(documents + 1)
      })
    })
  }
})
