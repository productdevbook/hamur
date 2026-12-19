import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { atLeast } from "../../packages/hamur/src/shared/runtimes.ts"
import { browserDescribe, browserTest, dev, SERVER_TIMEOUT } from "./runner.ts"

const PACKAGE = {
  "package.json": `{ "name": "cycle", "version": "1.0.0", "type": "module" }`,
  "values.js": `import { isNumber } from "./marks.js";\nexport const isKey = (value) => isNumber(value);\n`,
  "marks.js": `import { isKey } from "./values.js";\nexport const isNumber = (value) => typeof value === "number";\nexport { isKey };\n`,
}
const page = (imports: string) =>
  `<script setup>\n${imports}import { isKey } from "cycle/values.js";\n</script>\n\n<template>\n  <h1>Key {{ isKey(1) }}</h1>\n</template>\n`

browserDescribe("hamur dev, a package whose modules import each other", () => {
  let server: Awaited<ReturnType<typeof dev>>
  beforeAll(async () => {
    server = await dev("vue", async (root) => {
      for (const [file, source] of Object.entries(PACKAGE))
        await Bun.write(join(root, "node_modules/cycle", file), source)
      await Bun.write(join(root, "app/pages/cycle.vue"), page(""))
      await Bun.write(join(root, "app/pages/cycle-ordered.vue"), page(`import "cycle/marks.js";\n`))
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "package-cycle", origin: () => server.origin, output: () => server?.output() ?? "" }

  // Bun reads a package's `export { isKey }` of an import once, while the module it comes from may still be loading.
  const fixed = atLeast(Bun.version, "1.5.0")
  browserTest(
    `an import that is exported again inside a circle ${fixed ? "works" : "throws in Bun's dev bundler before 1.5.0"}`,
    target,
    async (page) => {
      if (fixed) {
        await page.goto("/cycle")
        expect(await page.heading()).toBe("Key true")
        expect(page.problems()).toEqual([])
        return
      }
      await page.goto("/")
      await page.evaluate(`void (location.href = "/cycle")`)
      await page.waitFor(
        async () => page.problems().join("\n"),
        (problems) => problems.includes("Cannot read properties of null (reading 'isKey')"),
        "the error of the circle",
      )
    },
  )

  browserTest("importing the module that exports again first avoids it", target, async (page) => {
    await page.goto("/cycle-ordered")
    expect(await page.heading()).toBe("Key true")
    expect(page.problems()).toEqual([])
  })
})
