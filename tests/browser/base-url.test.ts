import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  pageFile,
  previewChanged,
  SERVER_TIMEOUT,
} from "./runner.ts"

browserDescribe("app.baseURL", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview with app.baseURL "/base/"`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        process.env.SITE = "From env"
        try {
          server = await previewChanged(
            library,
            "base-url",
            async (root) => {
              await editFile(
                root,
                "hamur.config.ts",
                (source) =>
                  `import { env } from "hamur"\n${source
                    .replace("app: {", 'app: { baseURL: "/base/",')
                    .replace(
                      'runtimeConfig: { public: { site: "Conformance", theme: "dark" } }',
                      'runtimeConfig: { public: { site: env("SITE"), theme: "dark" } }',
                    )}`,
              )
              await Bun.write(
                join(root, "app/env.ts"),
                `import { defineEnv } from "hamur"\nexport default defineEnv({ SITE: { public: true, default: "Conformance" } })\n`,
              )
            },
            ["app-info", "blog"],
          )
        } finally {
          delete process.env.SITE
        }
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-base-url`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest("K26 · a Link under /base/ navigates without a document request", target, async (page) => {
        await page.goto("/base/")
        await page.waitForPage("Home", "/base/")
        await page.click("About")
        await page.waitForPage("About", "/base/about")
        await page.click("Home")
        await page.waitForPage("Home", "/base/")
        await page.click("Root bare")
        await page.waitForPage("Bare", "/base/bare")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "K26 · a Link to a named route renders /base/blog/c after hydration and after a client navigation",
        target,
        async (page) => {
          const href = () =>
            page.evaluate<string | null>(
              `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === "Blog c")?.getAttribute("href") ?? null`,
            )
          await page.goto("/base/blog/a")
          await page.waitForPage("Post: a", "/base/blog/a")
          expect(await href()).toBe("/base/blog/c")
          await page.click("Blog b")
          await page.waitForPage("Post: b", "/base/blog/b")
          expect(await href()).toBe("/base/blog/c")
          await page.click("Blog c")
          await page.waitForPage("Post: c", "/base/blog/c")
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      if (pageFile(library, "app-info")) {
        browserTest(
          'useRuntimeConfig() shows the public value env("SITE") read at start and the base URL after hydration, without a mismatch',
          target,
          async (page) => {
            await page.goto("/base/app-info")
            const lines = (await page.text()).split("\n")
            expect(lines).toContain("Runtime config: From env")
            expect(lines).toContain("Base URL: /base/")
            expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
            expect(page.problems()).toEqual([])
          },
        )
      }
    })
  }
})
