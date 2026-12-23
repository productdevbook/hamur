import { expect, test } from "bun:test"
import { dirname, join, relative } from "node:path"

const SRC = import.meta.dir

/** What an app's server bundle loads: the plugin, the door, the adapters, the rasterisers and the templates. */
const ENTRIES = [
  "runtime/plugin.ts",
  "server/door.ts",
  "raster/bun.ts",
  "raster/cloudflare.ts",
  "template.ts",
  "templates/Default.ts",
  ...new Bun.Glob("adapters/*.ts").scanSync(SRC),
]

test("no file the server side loads imports hamur/kit, which only runs at build", async () => {
  const transpiler = new Bun.Transpiler({ loader: "ts" })
  const seen = new Set<string>()
  const queue = ENTRIES.map((entry) => join(SRC, entry))
  const found: string[] = []
  for (const file of queue) {
    if (seen.has(file)) continue
    seen.add(file)
    for (const { path } of transpiler.scanImports(await Bun.file(file).text())) {
      if (path.startsWith(".")) queue.push(join(dirname(file), path))
      else if (path === "hamur/kit") found.push(relative(SRC, file))
    }
  }
  expect(seen.size).toBeGreaterThan(ENTRIES.length)
  expect(found).toEqual([])
})
