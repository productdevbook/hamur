import { expect, test } from "bun:test"
import { dirname } from "node:path"

test("the import graph of @hamur/content/query reaches no node:, bun or server module", async () => {
  const seen = new Set<string>()
  const bad: string[] = []
  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return
    seen.add(file)
    for (const { path: specifier } of new Bun.Transpiler({ loader: "ts" }).scanImports(await Bun.file(file).text())) {
      if (/^(node:|bun:|bun$|hamur\/server|hamur\/kit|#hamur\/content\/store)/.test(specifier))
        bad.push(`${file}: ${specifier}`)
      else if (specifier.startsWith(".")) await visit(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  await visit(Bun.resolveSync("@hamur/content/query", import.meta.dir))
  expect(seen.size).toBeGreaterThan(3)
  expect(bad).toEqual([])
})
