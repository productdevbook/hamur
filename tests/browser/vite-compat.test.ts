import { afterEach, beforeEach, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, SERVER_TIMEOUT, TEST_TIMEOUT } from "./runner.ts"

const FILTERED = `{
  name: "x",
  resolveId: { filter: { id: /^virtual:/ }, handler: (id) => "\\0" + id },
  load: (id) => (id === "\\0virtual:made" ? 'import * as library from "LIBRARY"; export default typeof library;' : null),
}`
/** Each try on a fresh dev server: past 512 files Bun's dev server can read a file as stale and reload the page (oven-sh/bun#48078). */
const TRIES_AFTER_A_FAILURE = 2
/** Without hot updates a reload takes seconds. */
const SHOWN_MS = 20_000
/** `keeps`: an edit of the page leaves the modules it imports alone. */
const PLUGINS = [
  { name: "a transform", plugin: `{ name: "x", transform: () => null }`, keeps: true },
  { name: "a load", plugin: `{ name: "x", load: () => null }`, keeps: true },
  { name: "a filtered resolveId and a load", plugin: FILTERED, keeps: true, made: true },
  { name: "a resolveId without a filter", plugin: `{ name: "x", resolveId: () => null }`, keeps: false },
]
const script = (made?: boolean) =>
  `import { label } from "../utils/label";\n${made ? `import made from "virtual:made";\n` : `const made = "none";\n`}`
const PAGES: Record<string, { file: string; source: (made?: boolean) => string }> = {
  react: {
    file: "counter.tsx",
    source: (made) =>
      `import { useState } from "react";\n${script(made)}\nexport default function Counter() {\n  const [count, setCount] = useState(0);\n  return (\n    <main>\n      <h1>Counter</h1>\n      <p>{\`Label: \${label}, \${made}\`}</p>\n      <button type="button" onClick={() => setCount(count + 1)}>{\`Count \${count}\`}</button>\n    </main>\n  );\n}\n`,
  },
  vue: {
    file: "counter.vue",
    source: (made) =>
      `<script setup lang="ts">\nimport { ref } from "vue";\n${script(made)}\nconst count = ref(0);\n</script>\n\n<template>\n  <main>\n    <h1>Counter</h1>\n    <p>Label: {{ label }}, {{ made }}</p>\n    <button type="button" @click="count++">Count {{ count }}</button>\n  </main>\n</template>\n`,
  },
}
const LABEL = `const page = globalThis as { __labelRuns?: number };\npage.__labelRuns = (page.__labelRuns ?? 0) + 1;\nexport const label = "one";\n`

browserDescribe("dev with a Vite plugin", () => {
  for (const [library, { file, source }] of Object.entries(PAGES))
    for (const { name, plugin, keeps, made } of PLUGINS)
      describe(`conformance-${library}, a plugin with ${name}`, () => {
        let server: Awaited<ReturnType<typeof dev>>
        beforeEach(async () => {
          server = await dev(library, async (root) => {
            const config = await Bun.file(join(root, "hamur.config.ts")).text()
            await Bun.write(
              join(root, "hamur.config.ts"),
              `import { fromVite } from "@hamur/vite-compat"\n${config.replace("{", () => `{\n  modules: [fromVite(${plugin.replace("LIBRARY", library)})],`)}`,
            )
            await Bun.write(join(root, "app/utils/label.ts"), LABEL)
            await Bun.write(join(root, "app/pages", file), source(made))
          })
        }, SERVER_TIMEOUT)
        afterEach(() => server?.stop())
        const target = {
          label: `${library}-vite-${name.replaceAll(" ", "-")}`,
          origin: () => server.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          "the page hydrates, and edits of it and of a module it imports reach it",
          target,
          async (page) => {
            const count = async () => Number(/Count (\d+)/.exec(await page.text())![1])
            const click = async () => {
              const before = await count()
              await page.click(`Count ${before}`)
              await page.waitForText(`Count ${before + 1}`)
            }
            const suffix = made ? "object" : "none"
            await page.goto("/counter")
            await click()
            await page.waitForText(`Label: one, ${suffix}`)

            await editFileAtomically(server.root, join("app/pages", file), (text) =>
              text.replace("<h1>Counter</h1>", "<h1>Edited</h1>"),
            )
            await page.waitFor(
              () => page.heading(),
              (heading) => heading === "Edited",
              "the edited heading",
              SHOWN_MS,
            )
            await page.settle()
            if (keeps) {
              expect(await count()).toBe(1)
              expect(await page.evaluate("window.__labelRuns")).toBe(1)
            }
            await click()

            await editFileAtomically(server.root, "app/utils/label.ts", (text) => text.replace("one", "two"))
            await page.waitForText(`Label: two, ${suffix}`, SHOWN_MS)
            await page.settle()
            await click()
            expect(page.problems()).toEqual([])
          },
          TEST_TIMEOUT,
          TRIES_AFTER_A_FAILURE,
        )
      })
})
