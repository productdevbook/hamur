import { expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture } from "./utils/app.ts"

async function clientJsFiles(minChunkSize: number): Promise<number> {
  const app = await buildFixture("conformance-react", { config: { build: { minChunkSize } } })
  try {
    return (await readdir(join(app.root, ".output/public/_hamur"))).filter((file) => /^[0-9a-f]{16}\.js$/.test(file))
      .length
  } finally {
    await app.close()
  }
}

test("minChunkSize 16384 never adds client JS files to the conformance-react build", async () => {
  const n = await clientJsFiles(0)
  const m = await clientJsFiles(16384)
  console.log(`conformance-react client JS files: ${n} default, ${m} with minChunkSize 16384`)
  expect(n).toBeGreaterThan(0)
  expect(m).toBeLessThanOrEqual(n)
}, 240_000)
