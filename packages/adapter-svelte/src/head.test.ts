import { describe, expect, test } from "bun:test"
import { join } from "node:path"

describe("useHead in the browser", () => {
  test("an entry lives as long as its component, also when the component throws after it", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/head-client.ts")], {
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out)
    expect(result.order).toEqual({ title: "Page", live: 2 })
    expect(result.patched).toBe("Changed")
    expect(result.afterDispose).toEqual({ live: 0, title: null })
    expect(result.thrown).toEqual({ caught: "boom", live: 0, title: null })
  })
})
