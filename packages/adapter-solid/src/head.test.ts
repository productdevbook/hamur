import { describe, expect, test } from "bun:test"
import { join } from "node:path"

describe("useHead in the browser", () => {
  test("an entry lives as long as its component owner, which an Errored keeps while it shows its fallback", async () => {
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
    expect(result.afterDispose).toEqual({ live: 0, title: null })
    expect(result.thrown).toEqual({ live: 1, title: "Thrower" })
    expect(result.thrownGone).toEqual({ live: 0, title: null })
    expect(result.patched).toBe("two")
    expect(result.live).toBe(0)
    expect(result.final).toBeNull()
  })
})
