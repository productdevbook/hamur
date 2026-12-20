import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { ModuleLibrary } from "../conformance/module-runner.ts"
import { appUpdatePage } from "./app-update-pages.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  rebuild,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const prepared = (library: string, reloadOnNavigate: boolean) => async (root: string) => {
  await editFile(root, "hamur.config.ts", (config) =>
    config.replace("app: {", `app: { update: { pollInterval: false, reloadOnNavigate: ${reloadOnNavigate} },`),
  )
  for (const [path, content] of Object.entries(appUpdatePage(library as ModuleLibrary))) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
}

const state = (page: Page) => page.evaluate<string>(`document.querySelector('[data-update="state"]').textContent`)

/** Another build: another heading on the page, so the client chunk, the manifest and the build id change. */
async function deploy(
  library: string,
  server: Awaited<ReturnType<typeof previewChanged>>,
  title: string,
): Promise<void> {
  for (const [path, content] of Object.entries(appUpdatePage(library as ModuleLibrary, title)))
    await writeFile(join(server.root, path), content)
  await rebuild(server, `conformance-${library}`)
}

for (const reloadOnNavigate of [true, false]) {
  browserDescribe(`K125 · useAppUpdate, app.update.reloadOnNavigate ${reloadOnNavigate}`, () => {
    for (const library of LIBRARIES) {
      describe(`conformance-${library} · preview`, () => {
        let server: Awaited<ReturnType<typeof previewChanged>> | undefined
        beforeAll(async () => {
          server = await previewChanged(library, `app-update-${reloadOnNavigate}`, prepared(library, reloadOnNavigate))
        }, SERVER_TIMEOUT)
        afterAll(() => server?.stop())
        const target = {
          label: `${library}-app-update-${reloadOnNavigate}`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          reloadOnNavigate
            ? "after a rebuild check() resolves true and the next Link click is a full document load"
            : "after a rebuild check() resolves true, a third build is an update again and the next Link click stays a client navigation",
          target,
          async (page) => {
            await page.goto("/app-update")
            await page.waitForPage("App update", "/app-update")
            expect(await state(page)).toBe("available: false · build: none")
            const version = (await (await fetch(`${server!.origin}/_version.json`)).json()) as {
              buildId: string
              time: number
            }
            expect(version.buildId).toMatch(/^[0-9a-f]{16}$/)
            expect((await fetch(`${server!.origin}/_version.json`)).headers.get("cache-control")).toBe("no-cache")

            await deploy(library, server!, "App update next")
            await page.evaluate<void>("window.__beforeUpdate = true")
            await page.click("Check")
            await page.waitFor(
              () => state(page),
              (text) => text.startsWith("available: true · build: ") && !text.endsWith("none"),
              "available: true",
            )
            const second = await state(page)
            expect(second.endsWith(version.buildId)).toBe(false)

            if (!reloadOnNavigate) {
              await deploy(library, server!, "App update third")
              await page.click("Check")
              await page.waitFor(
                () => state(page),
                (text) => text.startsWith("available: true · build: ") && text !== second,
                "the build id of the third build",
              )
            }

            const documents = page.documents.length
            await page.click("About")
            await page.waitForPage("About", "/about")
            if (reloadOnNavigate) {
              expect(page.documents.length).toBe(documents + 1)
              expect(await page.evaluate<boolean>("window.__beforeUpdate === undefined")).toBe(true)
            } else {
              expect(page.documents.length).toBe(documents)
              expect(await page.evaluate<boolean>("window.__beforeUpdate === true")).toBe(true)
            }
          },
        )
      })
    }
  })
}
