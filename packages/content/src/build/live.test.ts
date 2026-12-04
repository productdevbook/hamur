import { expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { LoadedContentConfig } from "../types.ts"
import { liveModule } from "./live.ts"

const loader = { loadCollection: () => ({ entries: [] }), loadEntry: () => undefined }

test("#hamur/content/live imports content.config.ts and exports its live collections and every collection name", () => {
  const config: LoadedContentConfig = {
    collections: { blog: { type: "page", source: "blog/*.md" } },
    live: { posts: { live: true, loader } },
  }
  expect(liveModule("/app/content.config.ts", config)).toBe(
    [
      'import config from "/app/content.config.ts";',
      "",
      'export const names = ["blog","posts"];',
      "export default {",
      '  "posts": config.collections["posts"],',
      "};",
      "",
    ].join("\n"),
  )
})

test("without a live collection the module imports nothing", () => {
  expect(
    liveModule("/app/content.config.ts", { collections: { blog: { type: "page", source: "blog/*.md" } }, live: {} }),
  ).toBe(['export const names = ["blog"];', "export default {};", ""].join("\n"))
})

test("the definers content.config.ts gets in the server bundle reach no build module, no node: and no bun import", async () => {
  const seen = new Set<string>()
  const bad: string[] = []
  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return
    seen.add(file)
    for (const { path: specifier } of new Bun.Transpiler({ loader: "ts" }).scanImports(await readFile(file, "utf8"))) {
      if (/^(node:|bun:|bun$|hamur\/kit)|\/(module|config)\.ts$|\/build\//.test(specifier))
        bad.push(`${file}: ${specifier}`)
      else if (specifier.startsWith(".")) await visit(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  await visit(join(import.meta.dir, "../server-config.ts"))
  expect(bad).toEqual([])
})
