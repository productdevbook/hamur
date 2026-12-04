import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const LOADER = '<div id="__hamur_loader"><p>Loading the app</p></div>'

browserDescribe("the SPA loading template", () => {
  for (const library of ["react", "svelte", "html"]) {
    for (const location of ["body", "within"] as const) {
      describe(`conformance-${library} · spaLoader.location "${location}"`, () => {
        let server: Awaited<ReturnType<typeof previewChanged>> | undefined
        beforeAll(async () => {
          server = await previewChanged(library, `spa-loader-${location}`, async (root) => {
            await Bun.write(join(root, "app/spa-loading-template.html"), "<p>Loading the app</p>")
            await editFile(root, "hamur.config.ts", (source) =>
              source
                .replace("app: {", `app: { spaLoader: { location: "${location}" },`)
                .replace("routeRules: {", 'routeRules: { "/about": { ssr: false },'),
            )
          })
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-spa-loader-${location}`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          "the shell holds the loader and the client removes it after the first mount",
          target,
          async (page) => {
            const html = await (await fetch(new URL("/about", server!.origin))).text()
            expect(html).toContain(
              location === "within"
                ? `<div id="__hamur">${LOADER}</div>`
                : `</div>${LOADER}<script type="application/json" id="__hamur_payload">`,
            )
            await page.goto("/about")
            await page.waitForPage("About", "/about")
            await page.waitFor(
              () => page.evaluate<boolean>(`document.getElementById("__hamur_loader") === null`),
              (gone) => gone,
              "the loader removed",
            )
            expect((await page.text()).split("\n")).not.toContain("Loading the app")
            expect(page.problems()).toEqual([])
          },
        )
      })
    }
  }
})
