import { expect, test } from "bun:test"
import { createPool } from "hamur/adapter/internal"
import { compileComponent, preprocessStyles, type ComponentInput } from "./plugin.ts"

const file = "/app/pages/Example.svelte"
const expand = async () => ({ code: ".a {\n  color: teal;\n}", dependencies: [] })
const pool = () =>
  createPool<ComponentInput, ReturnType<typeof compileComponent>>(new URL("./compile-worker.ts", import.meta.url), 2)

test("Svelte worker output, scoped CSS and inline maps match local compilation on both targets", async () => {
  const workers = pool()
  try {
    for (const source of [
      "<script>let n = $state(1)</script>\r\n<p>ç {n}</p>",
      '<style lang="scss">.a { color: $c; }</style>\r\n<p class="a">ç</p>',
      "<p>{await Promise.resolve(1)}</p>",
    ]) {
      const pre = await preprocessStyles(source, file, expand)
      for (const target of ["client", "server"] as const) {
        const input = { path: file, source, target, rootDir: "/app", svelteAsync: true, preprocessed: pre }
        expect(await workers.run(input)).toEqual(compileComponent(input))
        const dev = { ...input, dev: true }
        if (target === "server") expect(await workers.run(dev)).toEqual(compileComponent(dev))
      }
    }
  } finally {
    workers.dispose()
  }
})

test("worker diagnostics use the original line after a preprocessed style changes length", async () => {
  const source =
    '<style lang="scss">.a { color: $c; }</style>\r\n<script>\r\n  import { $fetch } from "hamur/app";\r\n</script>'
  const pre = await preprocessStyles(source, file, expand)
  const workers = pool()
  try {
    for (const target of ["client", "server"] as const) {
      const input = { path: file, source, target, rootDir: "/app", svelteAsync: false, preprocessed: pre }
      await expect(workers.run(input)).rejects.toMatchObject({
        pluginLocation: { file, line: 3, column: 11, lineText: '  import { $fetch } from "hamur/app";' },
      })
    }
  } finally {
    workers.dispose()
  }
})
