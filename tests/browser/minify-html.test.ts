import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("build.minifyHtml", () => {
  let started: Awaited<ReturnType<typeof previewChanged>> | undefined
  const target = { label: "minify-html", origin: () => started!.origin, output: () => started?.output() ?? "" }

  beforeAll(async () => {
    started = await previewChanged("react", "minify-html-on", (root) =>
      editFile(root, "hamur.config.ts", (config) =>
        config.replace('framework: "react",', 'framework: "react", build: { minifyHtml: true },'),
      ),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => started?.stop())

  browserTest("conformance-react hydrates / with the key on and logs no mismatch", target, async (page) => {
    await page.goto("/")
    expect(await page.heading()).toBe("Home")
    expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
    expect(page.problems()).toEqual([])
  })
})
