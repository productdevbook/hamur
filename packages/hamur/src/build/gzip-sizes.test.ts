import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { gzipSizes, measureFile } from "./gzip-sizes.ts"

test("pooled sizes equal the main-thread sizes, in order", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-gzip-"))
  try {
    const paths: string[] = []
    for (let i = 0; i < 300; i++) {
      const path = join(dir, `f${i}.txt`)
      await writeFile(path, `file ${i} `.repeat(i * 7))
      paths.push(path)
    }
    const expected = []
    for (const path of paths) expected.push(await measureFile(path))
    expect(await gzipSizes(paths, 0)).toEqual(expected)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a missing file rejects", async () => {
  const paths = Array.from({ length: 300 }, (_, i) => join(tmpdir(), `hamur-gzip-missing-${i}`))
  await expect(gzipSizes(paths, 0)).rejects.toThrow()
})
