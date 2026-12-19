import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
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

  browserTest("an import that is exported again inside a circle works", target, async (page) => {
    await page.goto("/cycle")
    expect(await page.heading()).toBe("Key true")
    expect(page.problems()).toEqual([])
  })

  browserTest("importing the module that exports again first avoids it", target, async (page) => {
    await page.goto("/cycle-ordered")
    expect(await page.heading()).toBe("Key true")
    expect(page.problems()).toEqual([])
  })
})
