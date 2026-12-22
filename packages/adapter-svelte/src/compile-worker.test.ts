import { expect, test } from "bun:test"
import { createPool } from "hamur/adapter/internal"
import { compileSvelte, preprocessStyles, withInlineMap } from "./plugin.ts"

const file = "/app/pages/Example.svelte"
const expand = async () => ({ code: ".a {\n  color: teal;\n}", dependencies: [] })
const pool = () =>
  createPool<Parameters<typeof compileSvelte>, ReturnType<typeof compileSvelte>>(
    new URL("./compile-worker.ts", import.meta.url),
    2,
  )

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
        const input: Parameters<typeof compileSvelte> = [file, pre?.code ?? source, target, false, "/app", true, pre]
        const local = compileSvelte(...input)
        const result = await workers.run(input)
        const shift = local.css && target === "client" ? 1 : 0
        expect(result.css).toEqual(local.css)
        expect(withInlineMap(result.code, result.map, file, source, shift)).toBe(
          withInlineMap(local.code, local.map, file, source, shift),
        )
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
      const input: Parameters<typeof compileSvelte> = [file, pre!.code, target, false, "/app", false, pre]
      await expect(workers.run(input)).rejects.toMatchObject({
        pluginLocation: { file, line: 3, column: 11, lineText: '  import { $fetch } from "hamur/app";' },
      })
    }
  } finally {
    workers.dispose()
  }
})
