import { expect, spyOn, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createMinifiers, minifyEntry } from "./minify.ts"

test("independent chunk builds return each file's code and source map to its caller", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-minify-"))
  const pool = createMinifiers(4)!
  try {
    const jobs = await Promise.all(
      Array.from({ length: 20 }, async (_, i) => {
        const path = join(dir, `chunk-${i}.js`)
        const maps = i % 3 !== 0
        const options = i % 2 === 0 ? true : { identifiers: true }
        await writeFile(
          path,
          i === 0 ? "" : `import { x } from "ext"; export function f(value) { return x(value + ${i}) }`,
        )
        return { path, options, maps, expected: await minifyEntry(path, options, maps) }
      }),
    )
    const local = spyOn(Bun, "build")
    try {
      const results = await Promise.all(jobs.map(({ path, options, maps }) => pool.run(path, options, maps)))
      expect(local).not.toHaveBeenCalled()
      expect(results).toEqual(jobs.map(({ expected }) => expected))
    } finally {
      local.mockRestore()
    }
    const invalid = join(dir, "bad.js")
    await writeFile(invalid, "export const = ;")
    await expect(pool.run(invalid, true, false)).rejects.toThrow("bad.js")
    const first = jobs[0]!
    expect(await pool.run(first.path, first.options, first.maps)).toEqual(first.expected)
  } finally {
    await pool.close()
    await rm(dir, { recursive: true, force: true })
  }
})

test("small machines minify locally", () => {
  expect(createMinifiers(2)).toBeUndefined()
})

test("if process creation fails the build uses the local minifier for the remaining files", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-minify-"))
  const pool = createMinifiers(8)!
  const spawn = spyOn(Bun, "spawn").mockImplementation(() => {
    throw new Error("cannot start a helper")
  })
  try {
    const file = join(dir, "entry.js")
    await writeFile(file, "export const message = 'hello'")
    const expected = await minifyEntry(file, true, false)
    expect(await pool.run(file, true, false)).toEqual(expected)
    expect(await pool.run(file, true, false)).toEqual(expected)
    expect(spawn).toHaveBeenCalledTimes(1)
  } finally {
    spawn.mockRestore()
    await pool.close()
    await rm(dir, { recursive: true, force: true })
  }
})
